const { nvidia, agnes } = require("../../config/env");
const { pool } = require("../../lib/db");
const { getDecryptedCredential } = require("./credentialService");

/**
 * @param {Record<string, unknown> | null | undefined} preferences
 * @param {string} providerCode
 * @param {string} [credentialLane]
 */
function preferOwnKey(preferences, providerCode, credentialLane) {
  const prefs = preferences && typeof preferences === "object" ? preferences : {};
  const map = prefs.preferOwnKeys;
  if (map && typeof map === "object") {
    if (credentialLane) {
      const slotKey = `${providerCode}:${credentialLane}`.toUpperCase();
      if (slotKey in map) return Boolean(map[slotKey]);
    }
    const code = providerCode.toUpperCase();
    if (code in map) return Boolean(map[code]);
  }
  return true;
}

/**
 * @param {string | null | undefined} userId
 * @param {Record<string, unknown> | null | undefined} [preferences]
 */
async function loadUserPreferences(userId, preferences) {
  if (preferences && typeof preferences === "object") {
    return preferences;
  }
  if (!userId) return {};
  const { rows } = await pool.query(
    `SELECT preferences FROM users WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
    [userId],
  );
  const raw = rows[0]?.preferences;
  return raw && typeof raw === "object" ? raw : {};
}

/**
 * @param {"direct" | "orchestrator"} lane
 * @param {{ userId?: string | null, preferences?: Record<string, unknown> | null }} [options]
 */
async function resolveNvidiaCredential(lane, options = {}) {
  const base =
    lane === "orchestrator"
      ? {
          apiKey: nvidia.orchestrator.apiKey,
          apiBaseUrl: nvidia.orchestrator.visualBaseUrl,
          missingMessage:
            "NVIDIA orchestrator API key is not configured. Add one in Settings → Your API keys, or set Nvidia_API_base on the server.",
          missingCode: "NVIDIA_ORCHESTRATOR_NOT_CONFIGURED",
        }
      : {
          apiKey: nvidia.direct.apiKey,
          apiBaseUrl: nvidia.direct.apiBaseUrl,
          missingMessage:
            "NVIDIA direct API key is not configured. Add one in Settings → Your API keys, or set Nvidia_API_KEY on the server.",
          missingCode: "NVIDIA_DIRECT_NOT_CONFIGURED",
        };

  const userId = options.userId ?? null;
  if (!userId) return base;

  const preferences = await loadUserPreferences(userId, options.preferences ?? null);
  if (!preferOwnKey(preferences, "NVIDIA_NIM", lane)) {
    return base;
  }

  const userKey = await getDecryptedCredential(userId, "NVIDIA_NIM", lane);
  if (userKey) {
    return { ...base, apiKey: userKey, source: "user" };
  }
  return base;
}

/**
 * @param {{ userId?: string | null, preferences?: Record<string, unknown> | null }} [options]
 */
async function resolveOrchestratorApiKey(options = {}) {
  const credential = await resolveNvidiaCredential("orchestrator", options);
  return credential.apiKey;
}

/**
 * @param {{ userId?: string | null, preferences?: Record<string, unknown> | null }} [options]
 */
async function resolveAgnesApiKey(options = {}) {
  const userId = options.userId ?? null;
  if (!userId) return agnes.apiKey;

  const preferences = await loadUserPreferences(userId, options.preferences ?? null);
  if (!preferOwnKey(preferences, "AGNES", "default")) {
    return agnes.apiKey;
  }

  const userKey = await getDecryptedCredential(userId, "AGNES", "default");
  return userKey || agnes.apiKey;
}

module.exports = {
  preferOwnKey,
  resolveNvidiaCredential,
  resolveOrchestratorApiKey,
  resolveAgnesApiKey,
};
