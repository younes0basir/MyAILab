const crypto = require("crypto");

const { HttpError } = require("../../../lib/errors");
const { findActiveModel } = require("./modelRepository");
const {
  refreshCatalog,
  loadCatalog,
  resolveAgentModelMap,
  resolveModelForRole,
  listCatalogChatModels,
  listNvidiaCatalogChatModels,
  listInvokableChatIds,
} = require("./nimChatCatalog");
const { modelCatalogBlurb, isNativeToolCallingModel, isMuseGlimmer } = require("./nimModelPresets");

/**
 * Stable UUID derived from NVIDIA model id (no Postgres row required).
 * @param {string} modelKey
 */
function stableCatalogModelId(modelKey) {
  const hex = crypto.createHash("sha256").update(`myailab:nim:${modelKey}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(12, 15)}-${hex.slice(15, 19)}-${hex.slice(19, 31)}`;
}

/**
 * @param {string} modelKey
 */
function displayNameFromModelKey(modelKey) {
  if (!modelKey.includes("/")) return modelKey;
  return modelKey.split("/").slice(1).join("/");
}

/**
 * Build CHAT registry rows from NVIDIA GET /v1/models (source of truth).
 */
async function buildChatModelsFromNvidiaApi() {
  const catalog = await loadCatalog();
  const bindings = await resolveAgentModelMap().catch(() => ({}));
  const defaultChatKey = bindings.chat;

  const entries = await listNvidiaCatalogChatModels();
  const rankedKeys = await listCatalogChatModels();
  const rank = new Map(rankedKeys.map((key, index) => [key, index]));

  const sorted = [...entries].sort((a, b) => {
    if (a.id === defaultChatKey) return -1;
    if (b.id === defaultChatKey) return 1;
    return (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999);
  });

  return sorted.map((entry) => ({
    id: stableCatalogModelId(entry.id),
    model_key: entry.id,
    display_name: displayNameFromModelKey(entry.id),
    description: modelCatalogBlurb(entry.id),
    generation_type: "CHAT",
    credit_cost: 1,
    configuration: {
      credential: "orchestrator",
      source: "nvidia_get_v1_models",
      owned_by: entry.owned_by ?? null,
      nativeTools: isNativeToolCallingModel(entry.id),
      multimodalInput: isMuseGlimmer(entry.id),
      catalogBlurb: modelCatalogBlurb(entry.id),
    },
    is_default: entry.id === defaultChatKey,
    provider_code: "NVIDIA_NIM",
    provider_name: "NVIDIA NIM",
  }));
}

/**
 * @returns {Promise<Record<string, string>>}
 */
async function getAgentModelBindings() {
  return resolveAgentModelMap();
}

/**
 * @param {import("./nimChatCatalog").AgentModelRole} role
 */
async function selectModelForAgentRole(role) {
  return resolveModelForRole(role);
}

/**
 * @param {object} input
 * @param {string | null | undefined} input.modelKey
 * @param {import("./nimChatCatalog").AgentModelRole} [input.role]
 */
async function selectChatCompletionModel(input = {}) {
  const role = input.role ?? "chat";
  const modelKey = typeof input.modelKey === "string" ? input.modelKey.trim() : "";

  if (modelKey) {
    const catalogIds = await refreshCatalog();
    if (!catalogIds.has(modelKey)) {
      throw new HttpError(
        404,
        "Model is not in your NVIDIA GET /v1/models catalog.",
        "MODEL_NOT_FOUND",
      );
    }
    const invokableIds = await listInvokableChatIds();
    if (invokableIds.has(modelKey)) return modelKey;
    return resolveModelForRole(role);
  }

  return resolveModelForRole(role);
}

/**
 * @param {string} modelKey
 * @param {string} generationType
 */
async function resolveRegistryModel(modelKey, generationType) {
  const catalogIds = await refreshCatalog();
  if (!catalogIds.has(modelKey)) {
    throw new HttpError(
      404,
      "Model is not in your NVIDIA GET /v1/models catalog.",
      "MODEL_NOT_FOUND",
    );
  }

  const catalog = await loadCatalog();
  const entry = catalog.models.find((item) => item.id === modelKey);

  const dbRow = await findActiveModel(modelKey, generationType);

  return {
    id: dbRow?.id ?? stableCatalogModelId(modelKey),
    model_key: modelKey,
    display_name: dbRow?.display_name ?? displayNameFromModelKey(modelKey),
    generation_type: generationType,
    credit_cost: dbRow?.credit_cost ?? 1,
    configuration: dbRow?.configuration ?? {
      credential: "orchestrator",
      source: "nvidia_get_v1_models",
      owned_by: entry?.owned_by ?? null,
    },
    provider_code: dbRow?.provider_code ?? "NVIDIA_NIM",
    provider_name: dbRow?.provider_name ?? "NVIDIA NIM",
    persistedModelId: dbRow?.id ?? null,
  };
}

/**
 * FK for ai_generations.model_id — only when a matching ai_models row exists.
 * @param {string} modelKey
 * @param {string} generationType
 */
async function resolvePersistedModelId(modelKey, generationType) {
  const dbRow = await findActiveModel(modelKey, generationType);
  return dbRow?.id ?? null;
}

module.exports = {
  stableCatalogModelId,
  buildChatModelsFromNvidiaApi,
  getAgentModelBindings,
  selectModelForAgentRole,
  selectChatCompletionModel,
  resolveRegistryModel,
  resolvePersistedModelId,
  listCatalogChatModels,
};
