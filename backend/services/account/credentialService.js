const { nvidia, agnes } = require("../../config/env");
const { findByokSlot, getByokCatalog, BYOK_PROVIDER_CODES } = require("../../config/byokProviders");
const { pool } = require("../../lib/db");
const { HttpError } = require("../../lib/errors");
const {
  decryptSecret,
  encryptSecret,
  encryptionConfigured,
  keyHint,
} = require("../../lib/credentialCrypto");
const { ensureSchema } = require("../../lib/ensureSchema");

/**
 * @param {string} apiKey
 * @param {string} lane
 */
async function validateNvidiaKey(apiKey, lane) {
  const baseUrl =
    lane === "orchestrator" ? nvidia.orchestrator.chatBaseUrl : nvidia.orchestrator.chatBaseUrl;
  const response = await fetch(`${baseUrl}/models`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
  });
  if (response.status === 401 || response.status === 403) {
    throw new HttpError(400, "This NVIDIA API key was rejected. Check the key and try again.");
  }
  if (!response.ok && response.status !== 404) {
    const text = (await response.text()).slice(0, 200);
    throw new HttpError(
      502,
      text || "Could not validate the NVIDIA API key with the upstream service.",
    );
  }
}

/**
 * @param {string} apiKey
 */
async function validateAgnesKey(apiKey) {
  const response = await fetch(`${agnes.baseUrl}/models`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
  });
  if (response.status === 401 || response.status === 403) {
    throw new HttpError(400, "This Agnes API key was rejected. Check the key and try again.");
  }
  if (!response.ok && response.status !== 404) {
    throw new HttpError(502, "Could not validate the Agnes API key with the upstream service.");
  }
}

/**
 * @param {string} providerCode
 * @param {string} lane
 * @param {string} apiKey
 */
async function validateProviderKey(providerCode, lane, apiKey) {
  const trimmed = apiKey.trim();
  if (trimmed.length < 8 || trimmed.length > 512) {
    throw new HttpError(400, "API key must be between 8 and 512 characters.");
  }

  if (providerCode === "NVIDIA_NIM") {
    await validateNvidiaKey(trimmed, lane);
    return;
  }
  if (providerCode === "AGNES") {
    await validateAgnesKey(trimmed);
  }
}

/**
 * @param {string} userId
 */
async function listMaskedCredentials(userId) {
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT provider_code, credential_lane, key_hint, updated_at
     FROM user_provider_credentials
     WHERE user_id = $1
     ORDER BY provider_code, credential_lane`,
    [userId],
  );
  return rows.map((row) => ({
    providerCode: row.provider_code,
    credentialLane: row.credential_lane,
    configured: true,
    keyHint: row.key_hint,
    updatedAt: row.updated_at,
  }));
}

/**
 * @param {string} userId
 * @param {string} providerCode
 * @param {string} lane
 */
async function getDecryptedCredential(userId, providerCode, lane) {
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT secret_ciphertext
     FROM user_provider_credentials
     WHERE user_id = $1 AND provider_code = $2 AND credential_lane = $3
     LIMIT 1`,
    [userId, providerCode, lane],
  );
  const row = rows[0];
  if (!row) return null;
  try {
    return decryptSecret(row.secret_ciphertext);
  } catch {
    return null;
  }
}

/**
 * @param {string} userId
 * @param {{ providerCode: string, credentialLane: string, apiKey: string }} input
 */
async function upsertCredential(userId, input) {
  if (!encryptionConfigured()) {
    throw new HttpError(
      503,
      "User API key storage is not configured on the server (missing CREDENTIALS_ENCRYPTION_KEY).",
      "BYOK_NOT_CONFIGURED",
    );
  }

  const providerCode =
    typeof input.providerCode === "string" ? input.providerCode.trim().toUpperCase() : "";
  const credentialLane =
    typeof input.credentialLane === "string" ? input.credentialLane.trim() : "default";
  const apiKey = typeof input.apiKey === "string" ? input.apiKey.trim() : "";

  if (!BYOK_PROVIDER_CODES.has(providerCode)) {
    throw new HttpError(400, "This provider does not accept user API keys.");
  }
  if (!findByokSlot(providerCode, credentialLane)) {
    throw new HttpError(400, "Unknown credential slot for this provider.");
  }
  if (!apiKey) {
    throw new HttpError(400, "API key is required.");
  }

  await validateProviderKey(providerCode, credentialLane, apiKey);
  await ensureSchema();

  const ciphertext = encryptSecret(apiKey);
  const hint = keyHint(apiKey);

  const { rows } = await pool.query(
    `INSERT INTO user_provider_credentials (
       user_id, provider_code, credential_lane, secret_ciphertext, key_hint
     ) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, provider_code, credential_lane)
     DO UPDATE SET
       secret_ciphertext = EXCLUDED.secret_ciphertext,
       key_hint = EXCLUDED.key_hint,
       updated_at = NOW()
     RETURNING provider_code, credential_lane, key_hint, updated_at`,
    [userId, providerCode, credentialLane, ciphertext, hint],
  );

  const row = rows[0];
  return {
    providerCode: row.provider_code,
    credentialLane: row.credential_lane,
    configured: true,
    keyHint: row.key_hint,
    updatedAt: row.updated_at,
  };
}

/**
 * @param {string} userId
 * @param {string} providerCode
 * @param {string} lane
 */
async function deleteCredential(userId, providerCode, lane) {
  await ensureSchema();
  const normalizedProvider = providerCode.trim().toUpperCase();
  const normalizedLane = lane.trim() || "default";
  const { rowCount } = await pool.query(
    `DELETE FROM user_provider_credentials
     WHERE user_id = $1 AND provider_code = $2 AND credential_lane = $3`,
    [userId, normalizedProvider, normalizedLane],
  );
  if (rowCount === 0) {
    throw new HttpError(404, "No saved API key for this provider.");
  }
}

function listByokCatalog() {
  return getByokCatalog();
}

module.exports = {
  listByokCatalog,
  listMaskedCredentials,
  getDecryptedCredential,
  upsertCredential,
  deleteCredential,
};
