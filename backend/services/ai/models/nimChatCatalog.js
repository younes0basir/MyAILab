const { HttpError } = require("../../../lib/errors");
const { listOrchestratorModels } = require("../orchestrator/nvidiaIntegrateClient");
const { resolveInvokableModels } = require("./nimInvokableModels");

const CATALOG_TTL_MS = 60 * 60 * 1000;

/** @typedef {'router' | 'context' | 'planner' | 'chat' | 'code' | 'synthesis'} AgentModelRole */

/** @type {AgentModelRole[]} */
const AGENT_ROLES = ["planner", "code", "chat", "synthesis", "router", "context"];

/** @typedef {{ id: string, owned_by?: string, created?: number }} NvidiaCatalogModel */

const NON_CHAT_BLOCKLIST =
  /embed|guard|reward|vlm|vision|deplot|diffusion|fuyu|starcoder|codegemma|recurrent|nv-embed|nemoretriever|content-safety|topic-control|translate|nemotron-parse|deplot|fuyu-8b|riva-translate|yi-large|\/yi-/i;

const ENV_OVERRIDE = {
  router: "NVIDIA_AGENT_ROUTER_MODEL",
  context: "NVIDIA_AGENT_CONTEXT_MODEL",
  planner: "NVIDIA_AGENT_PLANNER_MODEL",
  chat: "NVIDIA_AGENT_CHAT_MODEL",
  code: "NVIDIA_AGENT_CODE_MODEL",
  synthesis: "NVIDIA_AGENT_SYNTHESIS_MODEL",
};

/**
 * @typedef {object} CatalogCache
 * @property {NvidiaCatalogModel[]} models
 * @property {Set<string>} ids
 * @property {number} fetchedAt
 */

/** @type {CatalogCache | null} */
let catalogCache = null;

/** @type {{ map: Record<AgentModelRole, string>, resolvedAt: number } | null} */
let agentModelCache = null;

/**
 * @param {string} modelId
 */
function isBlocked(modelId) {
  if (/meta\/muse-glimmer/i.test(modelId)) return false;
  if (/glimmer/i.test(modelId) && !/muse-glimmer/i.test(modelId)) return true;
  return NON_CHAT_BLOCKLIST.test(modelId);
}

/**
 * Chat-completions-capable ids from the NVIDIA catalog (API returns ids only).
 * @param {string} modelId
 */
function isChatCapable(modelId) {
  if (isBlocked(modelId)) return false;
  return /instruct|chatqa|reasoning|dbrx|mistral-large|mixtral|nemotron|deepseek-v|gemma-.*-it|jamba|phi-3|granite-3|sea-lion|llama3|llama-3|zamba|muse-glimmer|muse_glimmer/i.test(
    modelId,
  );
}

/**
 * @param {string} modelId
 */
function isCodeCapable(modelId) {
  if (isBlocked(modelId)) return false;
  return /code|coder|codestral|starcoder|codellama|granite.*code/i.test(modelId);
}

/**
 * @param {string} modelId
 */
function sizeHint(modelId) {
  const matches = [...modelId.matchAll(/(\d+(?:\.\d+)?)\s*b\b/gi)];
  if (matches.length === 0) return 0;
  return Math.max(...matches.map((match) => Number(match[1]) || 0));
}

/**
 * @param {string} modelId
 */
function scoreRouter(modelId) {
  if (!isChatCapable(modelId)) return -1e9;
  const size = sizeHint(modelId);
  if (size > 0 && size <= 13) return 2000 - size;
  if (/nano|mini|small|7b|8b|9b|12b/i.test(modelId)) return 1500 - size;
  return 400 - size;
}

/**
 * @param {string} modelId
 */
function scoreContext(modelId) {
  if (!isChatCapable(modelId)) return -1e9;
  const size = sizeHint(modelId);
  if (size >= 8 && size <= 51) return 1800 + size;
  if (/nano|12b|nemo/i.test(modelId)) return 1600;
  return 900 + size * 0.5;
}

/**
 * @param {string} modelId
 */
function scorePlanner(modelId) {
  if (!isChatCapable(modelId)) return -1e9;
  const size = sizeHint(modelId);
  let score = size * 10;
  if (/ultra|super|large|mixtral|120b|340b|550b|253b|70b/i.test(modelId)) score += 5000;
  if (size >= 70) score += 3000;
  if (size > 0 && size <= 13) score -= 2000;
  return score;
}

/**
 * @param {string} modelId
 */
function scoreChat(modelId) {
  if (!isChatCapable(modelId)) return -1e9;
  if (/meta\/muse-glimmer/i.test(modelId)) return 9600;
  if (isCodeCapable(modelId)) return 500;
  const size = sizeHint(modelId);
  let score = 3000;
  if (size >= 40 && size <= 80) score += 6000;
  else if (size >= 81 && size <= 200) score += 7000;
  else if (size >= 8 && size <= 39) score += 3500 + size * 10;
  else if (size > 200) score += 1500;
  if (/instruct|chatqa/i.test(modelId)) score += 400;
  if (size > 0 && size <= 7) score -= 500;
  return score;
}

/**
 * @param {string} modelId
 */
function scoreCode(modelId) {
  if (isCodeCapable(modelId)) return 5000 + sizeHint(modelId);
  if (isChatCapable(modelId)) return 1000 + sizeHint(modelId) * 0.2;
  return -1e9;
}

/**
 * @param {string} modelId
 */
function scoreSynthesis(modelId) {
  if (!isChatCapable(modelId)) return -1e9;
  if (isCodeCapable(modelId)) return 800;
  const size = sizeHint(modelId);
  let score = 2500 + size * 6;
  if (/large|70b|51b|120b|340b/i.test(modelId)) score += 800;
  return score;
}

/** @type {Record<AgentModelRole, (id: string) => number>} */
const ROLE_SCORERS = {
  router: scoreRouter,
  context: scoreContext,
  planner: scorePlanner,
  chat: scoreChat,
  code: scoreCode,
  synthesis: scoreSynthesis,
};

function readOverride(role) {
  const envName = ENV_OVERRIDE[role];
  if (!envName) return "";
  const value = process.env[envName];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * @param {AgentModelRole} role
 */
function validateOverride(role, modelId, catalogIds) {
  if (!modelId) return null;
  if (!catalogIds.has(modelId)) {
    throw new HttpError(
      400,
      `Model "${modelId}" is not in your NVIDIA GET /v1/models catalog.`,
      "NIM_MODEL_NOT_IN_CATALOG",
    );
  }
  return modelId;
}

/**
 * Load model ids from NVIDIA integrate GET /v1/models (cached).
 * @returns {Promise<Set<string>>}
 */
async function refreshCatalog(force = false) {
  const cache = await loadCatalog(force);
  return cache.ids;
}

/**
 * @returns {Promise<CatalogCache>}
 */
async function loadCatalog(force = false) {
  const now = Date.now();
  if (!force && catalogCache && now - catalogCache.fetchedAt < CATALOG_TTL_MS) {
    return catalogCache;
  }

  const payload = await listOrchestratorModels();
  const list = Array.isArray(payload?.data) ? payload.data : [];
  /** @type {NvidiaCatalogModel[]} */
  const models = list
    .map((entry) => ({
      id: typeof entry?.id === "string" ? entry.id : "",
      owned_by: typeof entry?.owned_by === "string" ? entry.owned_by : undefined,
      created: typeof entry?.created === "number" ? entry.created : undefined,
    }))
    .filter((entry) => entry.id);

  catalogCache = {
    models,
    ids: new Set(models.map((entry) => entry.id)),
    fetchedAt: now,
  };
  agentModelCache = null;
  return catalogCache;
}

/**
 * Chat/code ids from the catalog that this API key can actually call.
 * @param {boolean} [force]
 * @returns {Promise<Set<string>>}
 */
async function listInvokableChatIds(force = false) {
  const cache = await loadCatalog(force);
  const candidates = cache.models
    .filter((entry) => isChatCapable(entry.id) || isCodeCapable(entry.id))
    .map((entry) => entry.id);
  return resolveInvokableModels(candidates);
}

/**
 * Chat models this API key can call. Catalog listings that 404 or hang are omitted.
 * @returns {Promise<NvidiaCatalogModel[]>}
 */
async function listNvidiaCatalogChatModels() {
  const cache = await loadCatalog();
  const invokableIds = await listInvokableChatIds();
  return cache.models.filter((entry) => invokableIds.has(entry.id));
}

/**
 * @param {Set<string>} catalogIds
 * @param {(id: string) => number} scoreFn
 * @param {Set<string>} used
 */
function pickBestScored(catalogIds, scoreFn, used) {
  let bestId = null;
  let bestScore = -Infinity;

  for (const modelId of catalogIds) {
    if (used.has(modelId)) continue;
    const score = scoreFn(modelId);
    if (score > bestScore) {
      bestScore = score;
      bestId = modelId;
    }
  }

  if (bestId && bestScore > -1e8) return bestId;

  for (const modelId of catalogIds) {
    const score = scoreFn(modelId);
    if (score > bestScore) {
      bestScore = score;
      bestId = modelId;
    }
  }

  return bestScore > -1e8 ? bestId : null;
}

/**
 * Prefer a distinct callable model when it is close to the best score.
 * Reuse the best model when the only alternatives are a poor fit.
 * @param {AgentModelRole} role
 * @param {Set<string>} invokableIds
 * @param {Set<string>} used
 */
function pickRoleModel(role, invokableIds, used) {
  const scoreFn = ROLE_SCORERS[role];
  const best = pickBestScored(invokableIds, scoreFn, new Set());
  if (!best) return null;
  if (!used.has(best)) return best;

  const alternate = pickBestScored(invokableIds, scoreFn, used);
  if (!alternate) return best;
  const bestScore = scoreFn(best);
  const alternateScore = scoreFn(alternate);
  if (bestScore <= 0 || alternateScore >= bestScore * 0.85) return alternate;
  return best;
}

/**
 * @returns {Promise<Record<AgentModelRole, string>>}
 */
async function resolveAgentModelMap(force = false) {
  if (!force && agentModelCache && Date.now() - agentModelCache.resolvedAt < CATALOG_TTL_MS) {
    return agentModelCache.map;
  }

  const cache = await loadCatalog(force);
  const invokableIds = await listInvokableChatIds(force);
  /** @type {Record<AgentModelRole, string>} */
  const map = /** @type {Record<AgentModelRole, string>} */ ({});
  const used = new Set();

  for (const role of AGENT_ROLES) {
    const override = validateOverride(role, readOverride(role), cache.ids);
    if (!override) continue;
    if (!invokableIds.has(override)) {
      console.warn(`[nim] Ignoring ${role} model override; it is not callable on this API key.`);
      continue;
    }
    map[role] = override;
    used.add(override);
  }

  for (const role of AGENT_ROLES) {
    if (map[role]) continue;
    const picked = pickRoleModel(role, invokableIds, used);
    if (picked) {
      map[role] = picked;
      used.add(picked);
    }
  }

  const missing = AGENT_ROLES.filter((role) => !map[role]);
  if (missing.length > 0) {
    throw new HttpError(
      503,
      `No callable NVIDIA chat model for role(s): ${missing.join(", ")}.`,
      "NIM_CHAT_MODEL_UNAVAILABLE",
    );
  }

  agentModelCache = { map, resolvedAt: Date.now() };
  return map;
}

/**
 * @param {AgentModelRole} role
 */
async function resolveModelForRole(role) {
  if (!ROLE_SCORERS[role]) {
    throw new HttpError(400, "Unknown model role.");
  }
  const map = await resolveAgentModelMap();
  return map[role];
}

/** Callable chat model keys for the studio picker, best chat score first. */
async function listCatalogChatModels() {
  const models = await listNvidiaCatalogChatModels();
  return models
    .map((entry) => ({ modelId: entry.id, score: scoreChat(entry.id) }))
    .filter((entry) => entry.score > -1e8)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.modelId);
}

async function logResolvedAgentModelsAtStartup() {
  try {
    const cache = await loadCatalog();
    const chatCapable = cache.models.filter((entry) => isChatCapable(entry.id) || isCodeCapable(entry.id));
    const invokableIds = await listInvokableChatIds();
    const map = await resolveAgentModelMap();
    console.log(
      `[nim] NVIDIA catalog: ${cache.models.length} models (${chatCapable.length} chat/code-capable, ${invokableIds.size} callable)`,
    );
    console.log("[nim] Agent bindings (callable models only):");
    for (const role of AGENT_ROLES) {
      console.log(`  ${role.padEnd(10)} → ${map[role]}`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[nim] Agent models not resolved at startup: ${message}`);
  }
}

module.exports = {
  AGENT_ROLES,
  refreshCatalog,
  loadCatalog,
  listNvidiaCatalogChatModels,
  resolveModelForRole,
  resolveAgentModelMap,
  listInvokableChatIds,
  listCatalogChatModels,
  logResolvedAgentModelsAtStartup,
  isChatCapable,
  isCodeCapable,
};
