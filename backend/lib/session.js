const { createHash, randomBytes } = require("crypto");

const { pool } = require("./db");

const COOKIE = "session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    if (key !== name) continue;
    return decodeURIComponent(part.slice(separator + 1).trim());
  }
  return null;
}

function clientIp(req) {
  const raw = typeof req.ip === "string" ? req.ip : "";
  return /^[\da-f:.]+$/i.test(raw) ? raw : null;
}

function publicUser(row) {
  return {
    id: row.user_id || row.id,
    email: row.email,
    username: row.username,
  };
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function isCrossSite(req) {
  const origin = req?.get?.("origin");
  if (!origin) return false;
  let originHost;
  try {
    originHost = new URL(origin).hostname;
  } catch {
    return false;
  }
  if (LOCAL_HOSTS.has(originHost)) return false;
  return originHost !== req.hostname;
}

function writeSessionCookie(res, req, token) {
  const crossSite = isCrossSite(req);
  const parts = [
    token ? `${COOKIE}=${token}` : `${COOKIE}=`,
    "HttpOnly",
    "Path=/",
    `SameSite=${crossSite ? "None" : "Lax"}`,
    token ? `Max-Age=${MAX_AGE_SECONDS}` : "Max-Age=0",
  ];
  if (crossSite || process.env.NODE_ENV === "production") parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function setSessionCookie(res, token, req) {
  writeSessionCookie(res, req, token);
}

function clearSessionCookie(res, req) {
  writeSessionCookie(res, req, "");
}

async function createSession(res, userId, req) {
  const token = randomBytes(32).toString("base64url");
  const userAgent = String(req.get("user-agent") || "").slice(0, 512) || null;
  await pool.query(
    `INSERT INTO sessions (user_id, token_hash, ip_address, user_agent, expires_at, last_activity_at)
     VALUES ($1, $2, $3, $4, NOW() + INTERVAL '30 days', NOW())`,
    [userId, hashToken(token), clientIp(req), userAgent],
  );
  setSessionCookie(res, token, req);
}

async function userFromRequest(req, options = {}) {
  const includeSessionId = Boolean(options.includeSessionId);
  const token = readCookie(req, COOKIE);
  if (!token) return null;

  const { rows } = await pool.query(
    `SELECT s.id AS session_id, s.expires_at, u.id AS user_id, u.email, u.username, u.status, u.deleted_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;

  const expired = new Date(row.expires_at).getTime() <= Date.now();
  const blocked = row.deleted_at || row.status !== "ACTIVE";
  if (expired || blocked) {
    await pool.query("DELETE FROM sessions WHERE id = $1", [row.session_id]);
    return null;
  }

  const user = publicUser(row);
  if (includeSessionId) user.sessionId = row.session_id;
  return user;
}

async function revokeUserSession(userId, sessionId) {
  await pool.query("DELETE FROM sessions WHERE id = $1 AND user_id = $2", [sessionId, userId]);
}

async function revokeOtherSessions(userId, keepSessionId) {
  await pool.query("DELETE FROM sessions WHERE user_id = $1 AND id <> $2", [userId, keepSessionId]);
}

async function destroySession(req, res) {
  const token = readCookie(req, COOKIE);
  if (token) {
    await pool.query("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
  }
  clearSessionCookie(res, req);
}

module.exports = {
  publicUser,
  createSession,
  userFromRequest,
  destroySession,
  revokeUserSession,
  revokeOtherSessions,
};
