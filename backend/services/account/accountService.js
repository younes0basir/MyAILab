const { BYOK_PROVIDER_CODES, findByokSlot } = require("../../config/byokProviders");
const { pool } = require("../../lib/db");
const { ensureSchema } = require("../../lib/ensureSchema");
const { HttpError } = require("../../lib/errors");
const { hashPassword, verifyPassword } = require("../../lib/password");
const { destroySession, revokeOtherSessions } = require("../../lib/session");
const USERNAME_RE = /^[a-zA-Z0-9_]{3,50}$/;
const LOCALE_RE = /^[a-z]{2}(-[A-Z]{2})?$/;
const CREATION_MODES = new Set(["chat", "image", "video"]);

const SETTINGS_COLUMNS = `
  id,
  email,
  first_name,
  last_name,
  username,
  avatar_url,
  timezone,
  locale,
  preferences,
  email_verified,
  role,
  status,
  created_at,
  updated_at
`;

function accountSettingsFromRow(row) {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    username: row.username,
    avatarUrl: row.avatar_url,
    timezone: row.timezone || "UTC",
    locale: row.locale || "en",
    preferences: row.preferences && typeof row.preferences === "object" ? row.preferences : {},
    emailVerified: row.email_verified,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function optionalString(value, maxLen) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new HttpError(400, "Invalid field type.");
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLen) {
    throw new HttpError(400, `Value exceeds ${maxLen} characters.`);
  }
  return trimmed;
}

function sanitizePreferences(input) {
  if (input === undefined) return undefined;
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new HttpError(400, "Preferences must be an object.");
  }

  const next = {};
  if ("defaultCreationMode" in input) {
    const mode = input.defaultCreationMode;
    if (typeof mode !== "string" || !CREATION_MODES.has(mode)) {
      throw new HttpError(400, "Invalid default creation mode.");
    }
    next.defaultCreationMode = mode;
  }
  if ("defaultImageModelId" in input) {
    const modelId = optionalString(String(input.defaultImageModelId), 80);
    if (modelId) next.defaultImageModelId = modelId;
    else next.defaultImageModelId = null;
  }

  if ("preferOwnKeys" in input) {
    const raw = input.preferOwnKeys;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      throw new HttpError(400, "preferOwnKeys must be an object.");
    }
    /** @type {Record<string, boolean>} */
    const preferOwnKeys = {};
    for (const [key, value] of Object.entries(raw)) {
      const normalized = key.trim().toUpperCase();
      const laneSplit = normalized.split(":");
      const isSlotKey =
        laneSplit.length === 2 && findByokSlot(laneSplit[0], laneSplit[1].toLowerCase());
      const isProviderKey = BYOK_PROVIDER_CODES.has(normalized);
      if (!isSlotKey && !isProviderKey) continue;
      if (typeof value !== "boolean") {
        throw new HttpError(400, `preferOwnKeys.${normalized} must be true or false.`);
      }
      preferOwnKeys[normalized] = value;
    }
    next.preferOwnKeys = preferOwnKeys;
  }

  return next;
}

function buildProfilePatch(body) {
  const patch = {};

  if ("firstName" in body) patch.first_name = optionalString(body.firstName, 100);
  if ("lastName" in body) patch.last_name = optionalString(body.lastName, 100);

  if ("username" in body) {
    const username = optionalString(body.username, 50);
    if (username && !USERNAME_RE.test(username)) {
      throw new HttpError(400, "Username must be 3–50 characters (letters, numbers, underscore).");
    }
    patch.username = username;
  }

  if ("avatarUrl" in body) {
    const avatarUrl = optionalString(body.avatarUrl, 2048);
    if (avatarUrl && !/^https?:\/\//i.test(avatarUrl)) {
      throw new HttpError(400, "Avatar URL must start with http:// or https://.");
    }
    patch.avatar_url = avatarUrl;
  }

  if ("timezone" in body) {
    const timezone = optionalString(body.timezone, 100) || "UTC";
    patch.timezone = timezone;
  }

  if ("locale" in body) {
    const locale = optionalString(body.locale, 20) || "en";
    if (!LOCALE_RE.test(locale)) {
      throw new HttpError(400, "Locale must look like en or fr-FR.");
    }
    patch.locale = locale;
  }

  const preferences = sanitizePreferences(body.preferences);
  if (preferences !== undefined) patch.preferences = preferences;

  return patch;
}

async function getSettings(userId) {
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT ${SETTINGS_COLUMNS}
     FROM users
     WHERE id = $1 AND deleted_at IS NULL`,
    [userId],
  );
  const row = rows[0];
  if (!row) throw new HttpError(404, "Account not found.");
  if (row.status !== "ACTIVE") throw new HttpError(403, "Ce compte est indisponible.");
  return accountSettingsFromRow(row);
}

async function updateSettings(userId, body) {
  await ensureSchema();
  const patch = buildProfilePatch(body ?? {});
  const keys = Object.keys(patch).filter((key) => key !== "preferences");
  const hasPreferences = patch.preferences !== undefined;

  if (keys.length === 0 && !hasPreferences) {
    throw new HttpError(400, "No settings to update.");
  }

  const values = [];
  const sets = [];
  let index = 1;

  for (const key of keys) {
    sets.push(`${key} = $${index}`);
    values.push(patch[key]);
    index += 1;
  }

  if (hasPreferences) {
    sets.push(`preferences = COALESCE(preferences, '{}'::jsonb) || $${index}::jsonb`);
    values.push(JSON.stringify(patch.preferences));
    index += 1;
  }

  values.push(userId);

  try {
    const { rows } = await pool.query(
      `UPDATE users
       SET ${sets.join(", ")}
       WHERE id = $${index}
         AND deleted_at IS NULL
         AND status = 'ACTIVE'
       RETURNING ${SETTINGS_COLUMNS}`,
      values,
    );
    const row = rows[0];
    if (!row) throw new HttpError(404, "Account not found.");
    return accountSettingsFromRow(row);
  } catch (err) {
    if (err && err.code === "23505") {
      throw new HttpError(409, "This username is already taken.");
    }
    throw err;
  }
}

async function changePassword(userId, body, req, res) {
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

  if (!currentPassword || !newPassword) {
    throw new HttpError(400, "Current and new password are required.");
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    throw new HttpError(400, "Le mot de passe doit contenir au moins 8 caractères.");
  }
  if (currentPassword === newPassword) {
    throw new HttpError(400, "Choose a different password.");
  }

  const { rows } = await pool.query(
    `SELECT password_hash, status, deleted_at
     FROM users
     WHERE id = $1`,
    [userId],
  );
  const user = rows[0];
  if (!user || user.deleted_at || user.status !== "ACTIVE") {
    throw new HttpError(404, "Account not found.");
  }

  const matches = await verifyPassword(currentPassword, user.password_hash);
  if (!matches) {
    throw new HttpError(401, "Current password is incorrect.");
  }

  const passwordHash = await hashPassword(newPassword);
  await pool.query(
    `UPDATE users SET password_hash = $1 WHERE id = $2`,
    [passwordHash, userId],
  );

  const sessionId = req.user?.sessionId;
  if (sessionId) {
    await revokeOtherSessions(userId, sessionId);
  }
}

async function deleteAccount(userId, body, req, res) {
  const password = typeof body?.password === "string" ? body.password : "";
  if (!password) {
    throw new HttpError(400, "Password is required to delete your account.");
  }

  const { rows } = await pool.query(
    `SELECT password_hash, status, deleted_at
     FROM users
     WHERE id = $1`,
    [userId],
  );
  const user = rows[0];
  if (!user || user.deleted_at) {
    throw new HttpError(404, "Account not found.");
  }

  const matches = await verifyPassword(password, user.password_hash);
  if (!matches) {
    throw new HttpError(401, "Password is incorrect.");
  }

  await pool.query(
    `UPDATE users
     SET status = 'DELETED', deleted_at = NOW()
     WHERE id = $1`,
    [userId],
  );
  await pool.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
  await destroySession(req, res);
}

async function listSessions(userId) {
  const { rows } = await pool.query(
    `SELECT id, ip_address, user_agent, created_at, last_activity_at, expires_at
     FROM sessions
     WHERE user_id = $1 AND expires_at > NOW()
     ORDER BY COALESCE(last_activity_at, created_at) DESC`,
    [userId],
  );
  return rows.map((row) => ({
    id: row.id,
    ipAddress: row.ip_address,
    userAgent: row.user_agent,
    createdAt: row.created_at,
    lastActivityAt: row.last_activity_at,
    expiresAt: row.expires_at,
  }));
}

async function deleteSession(userId, sessionId, currentSessionId) {
  if (sessionId === currentSessionId) {
    throw new HttpError(400, "Sign out instead of revoking the current session.");
  }
  const { rowCount } = await pool.query(
    `DELETE FROM sessions WHERE id = $1 AND user_id = $2`,
    [sessionId, userId],
  );
  if (rowCount === 0) throw new HttpError(404, "Session not found.");
}

async function deleteOtherSessions(userId, currentSessionId) {
  if (!currentSessionId) {
    throw new HttpError(400, "Current session could not be determined.");
  }
  await revokeOtherSessions(userId, currentSessionId);
}

module.exports = {
  accountSettingsFromRow,
  getSettings,
  updateSettings,
  changePassword,
  deleteAccount,
  listSessions,
  deleteSession,
  deleteOtherSessions,
};
