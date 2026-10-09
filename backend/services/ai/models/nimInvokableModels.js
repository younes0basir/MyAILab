const fs = require("fs");
const path = require("path");

const { nvidia } = require("../../../config/env");

const PROBE_TIMEOUT_MS = 12_000;
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_PATH = path.join(__dirname, "../../../.cache/nim-invokable.json");
const CONCURRENCY = 3;

/** @type {Set<string>} */
const invokable = new Set();
/** @type {Set<string>} */
const notInvokable = new Set();

let diskLoaded = false;

function loadDiskCache() {
  if (diskLoaded) return;
  diskLoaded = true;
  try {
    const raw = JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"));
    if (!raw || typeof raw.resolvedAt !== "number") return;
    if (Date.now() - raw.resolvedAt > CACHE_TTL_MS) return;
    if (Array.isArray(raw.invokable)) {
      for (const id of raw.invokable) {
        if (typeof id === "string") invokable.add(id);
      }
    }
    if (Array.isArray(raw.unavailable)) {
      for (const id of raw.unavailable) {
        if (typeof id === "string") notInvokable.add(id);
      }
    }
  } catch {
    // No cache yet.
  }
}

function saveDiskCache() {
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  fs.writeFileSync(
    CACHE_PATH,
    JSON.stringify({
      resolvedAt: Date.now(),
      invokable: [...invokable],
      unavailable: [...notInvokable],
    }),
  );
}

/**
 * @param {number} status
 * @param {string} message
 */
function isRateLimited(status, message) {
  return status === 429 || /resourceexhausted|rate limit/i.test(message);
}

/**
 * @param {string} modelKey
 * @param {boolean} includeThinkingFlag
 * @param {AbortSignal} signal
 */
async function postProbe(modelKey, includeThinkingFlag, signal) {
  /** @type {Record<string, unknown>} */
  const body = {
    model: modelKey,
    messages: [{ role: "user", content: "Reply with the single word OK." }],
    max_tokens: 16,
    temperature: 0,
    stream: false,
  };
  if (includeThinkingFlag) {
    body.chat_template_kwargs = { enable_thinking: false };
  }

  return fetch(`${nvidia.orchestrator.chatBaseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${nvidia.orchestrator.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });
}

/**
 * @param {string} modelKey
 * @returns {Promise<boolean | "retry">}
 */
async function probeChatModel(modelKey) {
  if (invokable.has(modelKey)) return true;
  if (notInvokable.has(modelKey)) return false;
  if (!nvidia.orchestrator.apiKey) return false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    let response = await postProbe(modelKey, true, controller.signal);
    if (response.status === 400) {
      const message = await response.text();
      if (/chat_template_kwargs|enable_thinking|unsupported parameter/i.test(message)) {
        response = await postProbe(modelKey, false, controller.signal);
      } else {
        notInvokable.add(modelKey);
        return false;
      }
    }

    if (response.ok) {
      invokable.add(modelKey);
      return true;
    }

    const message = await response.text();
    if (isRateLimited(response.status, message)) return "retry";
    notInvokable.add(modelKey);
    return false;
  } catch {
    notInvokable.add(modelKey);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @template T
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T) => Promise<void>} fn
 */
async function runPool(items, limit, fn) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const current = cursor;
      cursor += 1;
      await fn(items[current]);
    }
  });
  await Promise.all(workers);
}

/**
 * Probe chat ids this API key can actually call.
 * GET /v1/models lists models that return "function not found" or never respond.
 * @param {string[]} modelIds
 * @returns {Promise<Set<string>>}
 */
async function resolveInvokableModels(modelIds) {
  loadDiskCache();
  const unknown = modelIds.filter((id) => !invokable.has(id) && !notInvokable.has(id));
  /** @type {string[]} */
  const retry = [];

  await runPool(unknown, CONCURRENCY, async (modelKey) => {
    const result = await probeChatModel(modelKey);
    if (result === "retry") retry.push(modelKey);
  });

  if (retry.length > 0) {
    await new Promise((resolve) => {
      setTimeout(resolve, 800);
    });
    for (const modelKey of retry) {
      const result = await probeChatModel(modelKey);
      if (result !== true) notInvokable.add(modelKey);
    }
  }

  if (unknown.length > 0 || retry.length > 0) saveDiskCache();

  return new Set(modelIds.filter((id) => invokable.has(id)));
}

function clearInvokableCache() {
  invokable.clear();
  notInvokable.clear();
  diskLoaded = false;
}

module.exports = {
  probeChatModel,
  resolveInvokableModels,
  clearInvokableCache,
};
