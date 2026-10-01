const { pool } = require("../../../lib/db");

/**
 * @typedef {object} CreateGenerationInput
 * @property {string} userId
 * @property {string | null} modelId
 * @property {string} generationType
 * @property {string | null} conversationId
 * @property {string | null} projectId
 * @property {string} prompt
 * @property {string} providerName
 * @property {string} modelName
 * @property {number} creditsReserved
 * @property {Record<string, unknown>} requestParameters
 */

/**
 * Client chat IDs may not exist in Postgres yet; only link FKs when rows are present.
 * @param {string} userId
 * @param {{ conversationId?: string | null, projectId?: string | null }} ids
 */
async function resolvePersistenceScope(userId, ids) {
  let conversationId = null;
  let projectId = null;

  if (ids.conversationId) {
    const { rows } = await pool.query(
      `SELECT id
       FROM conversations
       WHERE id = $1
         AND user_id = $2
         AND deleted_at IS NULL`,
      [ids.conversationId, userId],
    );
    conversationId = rows[0]?.id ?? null;
  }

  if (ids.projectId) {
    const { rows } = await pool.query(
      `SELECT id
       FROM projects
       WHERE id = $1
         AND user_id = $2
         AND deleted_at IS NULL`,
      [ids.projectId, userId],
    );
    projectId = rows[0]?.id ?? null;
  }

  return { conversationId, projectId };
}

/**
 * @param {CreateGenerationInput} input
 */
async function createGeneration(input) {
  const { rows } = await pool.query(
    `INSERT INTO ai_generations (
       user_id,
       project_id,
       conversation_id,
       model_id,
       generation_type,
       provider_name,
       model_name,
       prompt,
       status,
       credits_reserved,
       request_parameters,
       queued_at,
       started_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PROCESSING', $9, $10::jsonb, NOW(), NOW())
     RETURNING id, status, created_at`,
    [
      input.userId,
      input.projectId,
      input.conversationId,
      input.modelId,
      input.generationType,
      input.providerName,
      input.modelName,
      input.prompt,
      input.creditsReserved,
      JSON.stringify(input.requestParameters),
    ],
  );
  return rows[0];
}

/**
 * @param {string} generationId
 * @param {object} patch
 */
async function completeGeneration(generationId, patch) {
  await pool.query(
    `UPDATE ai_generations
     SET status = 'COMPLETED',
         credits_used = $2,
         response_metadata = $3::jsonb,
         completed_at = NOW(),
         updated_at = NOW()
     WHERE id = $1`,
    [generationId, patch.creditsUsed, JSON.stringify(patch.responseMetadata)],
  );
}

/**
 * @param {string} generationId
 * @param {string} errorCode
 * @param {string} errorMessage
 */
async function failGeneration(generationId, errorCode, errorMessage, status = "FAILED") {
  const nextStatus = status === "CANCELED" ? "CANCELED" : "FAILED";
  await pool.query(
    `UPDATE ai_generations
     SET status = $4,
         error_code = $2,
         error_message = $3,
         completed_at = NOW(),
         updated_at = NOW()
     WHERE id = $1`,
    [generationId, errorCode, errorMessage, nextStatus],
  );
}

/**
 * @param {object} input
 */
async function insertAsset(input) {
  const { rows } = await pool.query(
    `INSERT INTO assets (
       user_id,
       project_id,
       generation_id,
       type,
       name,
       mime_type,
       file_size_bytes,
       cloudinary_public_id,
       cloudinary_url,
       cloudinary_secure_url,
       cloudinary_resource_type,
       width,
       height,
       duration_seconds,
       metadata
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb)
     RETURNING id, cloudinary_secure_url, width, height, duration_seconds, mime_type, file_size_bytes`,
    [
      input.userId,
      input.projectId,
      input.generationId,
      input.type || "IMAGE",
      input.name,
      input.mimeType,
      input.fileSizeBytes,
      input.cloudinaryPublicId,
      input.cloudinaryUrl,
      input.cloudinarySecureUrl,
      input.cloudinaryResourceType,
      input.width,
      input.height,
      input.durationSeconds ?? null,
      JSON.stringify(input.metadata),
    ],
  );
  return rows[0];
}

/**
 * @param {object} input
 */
async function insertUsageLog(input) {
  await pool.query(
    `INSERT INTO usage_logs (
       user_id,
       generation_id,
       model_id,
       generation_type,
       provider,
       model,
       credits_used,
       duration_ms,
       status,
       metadata
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'COMPLETED', $9::jsonb)`,
    [
      input.userId,
      input.generationId,
      input.modelId,
      input.generationType,
      input.provider,
      input.model,
      input.creditsUsed,
      input.durationMs,
      JSON.stringify(input.metadata),
    ],
  );
}

module.exports = {
  resolvePersistenceScope,
  createGeneration,
  completeGeneration,
  failGeneration,
  insertAsset,
  insertUsageLog,
};
