const { pool } = require("../../lib/db");
const { ensureSchema } = require("../../lib/ensureSchema");
const { HttpError } = require("../../lib/errors");

const CLIENT_ROLES = new Set(["user", "assistant", "system"]);

function conversationFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    pinned: Boolean(row.is_pinned),
    archived: Boolean(row.is_archived),
    projectId: row.project_id,
    modelId: row.model_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function messageFromRow(row) {
  const metadata =
    row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? row.metadata
      : {};
  const role = String(row.role).toLowerCase();
  return {
    id: row.id,
    role: role === "user" || role === "assistant" || role === "system" ? role : "assistant",
    content: row.content,
    createdAt: row.created_at,
    modelId: row.model_id ?? metadata.modelId ?? undefined,
    mode: metadata.mode,
    attachments: Array.isArray(metadata.attachments) ? metadata.attachments : [],
    feedback: metadata.feedback === "like" || metadata.feedback === "dislike" ? metadata.feedback : null,
    task: metadata.task === "image" || metadata.task === "video" ? metadata.task : "chat",
    media: metadata.media && typeof metadata.media === "object" ? metadata.media : null,
    status: metadata.status,
  };
}

function dbRole(role) {
  if (typeof role !== "string" || !CLIENT_ROLES.has(role)) {
    throw new HttpError(400, "Invalid message role.");
  }
  return role.toUpperCase();
}

function sanitizeMetadata(input) {
  if (input === undefined || input === null) return {};
  if (typeof input !== "object" || Array.isArray(input)) {
    throw new HttpError(400, "Message metadata must be an object.");
  }
  return input;
}

function optionalTitle(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    throw new HttpError(400, "Invalid title.");
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new HttpError(400, "Title cannot be empty.");
  }
  if (trimmed.length > 255) {
    throw new HttpError(400, "Title exceeds 255 characters.");
  }
  return trimmed;
}

async function assertConversationOwned(userId, conversationId) {
  const { rows } = await pool.query(
    `SELECT id, title, is_pinned, is_archived, project_id, model_id, created_at, updated_at
     FROM conversations
     WHERE id = $1
       AND user_id = $2
       AND deleted_at IS NULL`,
    [conversationId, userId],
  );
  if (!rows[0]) {
    throw new HttpError(404, "Conversation not found.");
  }
  return rows[0];
}

async function listConversations(userId) {
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT id, title, is_pinned, is_archived, project_id, model_id, created_at, updated_at
     FROM conversations
     WHERE user_id = $1
       AND deleted_at IS NULL
     ORDER BY is_pinned DESC, updated_at DESC`,
    [userId],
  );
  return rows.map(conversationFromRow);
}

async function createConversation(userId, body = {}) {
  await ensureSchema();
  const title = optionalTitle(body.title) ?? "New chat";
  let projectId = null;
  if (body.projectId !== undefined && body.projectId !== null) {
    if (typeof body.projectId !== "string") {
      throw new HttpError(400, "Invalid project id.");
    }
    const { rows } = await pool.query(
      `SELECT id FROM projects WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
      [body.projectId, userId],
    );
    if (!rows[0]) {
      throw new HttpError(400, "Invalid project for this account.");
    }
    projectId = rows[0].id;
  }

  const { rows } = await pool.query(
    `INSERT INTO conversations (user_id, project_id, title)
     VALUES ($1, $2, $3)
     RETURNING id, title, is_pinned, is_archived, project_id, model_id, created_at, updated_at`,
    [userId, projectId, title],
  );
  return conversationFromRow(rows[0]);
}

async function getConversation(userId, conversationId) {
  await ensureSchema();
  const conversationRow = await assertConversationOwned(userId, conversationId);
  const { rows } = await pool.query(
    `SELECT id, conversation_id, role, content, model_id, metadata, created_at
     FROM messages
     WHERE conversation_id = $1
     ORDER BY created_at ASC, id ASC`,
    [conversationId],
  );
  return {
    conversation: conversationFromRow(conversationRow),
    messages: rows.map(messageFromRow),
  };
}

async function updateConversation(userId, conversationId, body) {
  await ensureSchema();
  await assertConversationOwned(userId, conversationId);

  const sets = [];
  const values = [];
  let index = 1;

  if ("title" in body) {
    sets.push(`title = $${index++}`);
    values.push(optionalTitle(body.title));
  }
  if ("pinned" in body) {
    if (typeof body.pinned !== "boolean") {
      throw new HttpError(400, "Invalid pinned value.");
    }
    sets.push(`is_pinned = $${index++}`);
    values.push(body.pinned);
  }
  if ("archived" in body) {
    if (typeof body.archived !== "boolean") {
      throw new HttpError(400, "Invalid archived value.");
    }
    sets.push(`is_archived = $${index++}`);
    values.push(body.archived);
  }

  if (sets.length === 0) {
    throw new HttpError(400, "No fields to update.");
  }

  values.push(conversationId, userId);
  const { rows } = await pool.query(
    `UPDATE conversations
     SET ${sets.join(", ")}
     WHERE id = $${index++}
       AND user_id = $${index}
       AND deleted_at IS NULL
     RETURNING id, title, is_pinned, is_archived, project_id, model_id, created_at, updated_at`,
    values,
  );
  return conversationFromRow(rows[0]);
}

async function deleteConversation(userId, conversationId) {
  await ensureSchema();
  await assertConversationOwned(userId, conversationId);
  await pool.query(
    `UPDATE conversations
     SET deleted_at = NOW()
     WHERE id = $1 AND user_id = $2`,
    [conversationId, userId],
  );
}

async function appendMessage(userId, conversationId, body) {
  await ensureSchema();
  await assertConversationOwned(userId, conversationId);

  if (typeof body.content !== "string") {
    throw new HttpError(400, "Message content is required.");
  }
  const role = dbRole(body.role);
  const metadata = sanitizeMetadata(body.metadata);

  const { rows } = await pool.query(
    `INSERT INTO messages (conversation_id, role, content, metadata)
     VALUES ($1, $2, $3, $4::jsonb)
     RETURNING id, conversation_id, role, content, model_id, metadata, created_at`,
    [conversationId, role, body.content, JSON.stringify(metadata)],
  );

  await pool.query(
    `UPDATE conversations SET updated_at = NOW() WHERE id = $1`,
    [conversationId],
  );

  return messageFromRow(rows[0]);
}

async function truncateMessagesFrom(userId, conversationId, fromMessageId) {
  await ensureSchema();
  await assertConversationOwned(userId, conversationId);

  if (typeof fromMessageId !== "string" || !fromMessageId.trim()) {
    throw new HttpError(400, "fromMessageId is required.");
  }

  const { rows } = await pool.query(
    `SELECT id, created_at
     FROM messages
     WHERE id = $1 AND conversation_id = $2`,
    [fromMessageId, conversationId],
  );
  if (!rows[0]) {
    throw new HttpError(404, "Message not found.");
  }

  await pool.query(
    `DELETE FROM messages
     WHERE conversation_id = $1
       AND created_at >= $2`,
    [conversationId, rows[0].created_at],
  );

  await pool.query(
    `UPDATE conversations SET updated_at = NOW() WHERE id = $1`,
    [conversationId],
  );
}

async function updateMessage(userId, conversationId, messageId, body) {
  await ensureSchema();
  await assertConversationOwned(userId, conversationId);

  const { rows: existingRows } = await pool.query(
    `SELECT id, content, metadata
     FROM messages
     WHERE id = $1 AND conversation_id = $2`,
    [messageId, conversationId],
  );
  if (!existingRows[0]) {
    throw new HttpError(404, "Message not found.");
  }

  const existing = existingRows[0];
  const nextContent = "content" in body ? body.content : existing.content;
  if (typeof nextContent !== "string") {
    throw new HttpError(400, "Invalid message content.");
  }

  let nextMetadata = existing.metadata;
  if (typeof nextMetadata !== "object" || nextMetadata === null || Array.isArray(nextMetadata)) {
    nextMetadata = {};
  }
  if ("metadata" in body) {
    nextMetadata = { ...nextMetadata, ...sanitizeMetadata(body.metadata) };
  }

  const { rows } = await pool.query(
    `UPDATE messages
     SET content = $1, metadata = $2::jsonb
     WHERE id = $3 AND conversation_id = $4
     RETURNING id, conversation_id, role, content, model_id, metadata, created_at`,
    [nextContent, JSON.stringify(nextMetadata), messageId, conversationId],
  );

  await pool.query(
    `UPDATE conversations SET updated_at = NOW() WHERE id = $1`,
    [conversationId],
  );

  return messageFromRow(rows[0]);
}

module.exports = {
  listConversations,
  createConversation,
  getConversation,
  updateConversation,
  deleteConversation,
  appendMessage,
  truncateMessagesFrom,
  updateMessage,
};
