const { Router } = require("express");

const { pool } = require("../lib/db");
const { bootstrapNewUser } = require("../services/account/billingService");
const { hashPassword, verifyPassword } = require("../lib/password");
const {
  publicUser,
  createSession,
  userFromRequest,
  destroySession,
} = require("../lib/session");

const authRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function credentials(body) {
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  return { email, password };
}

authRouter.post("/register", asyncRoute(async (req, res) => {
  const { email, password } = credentials(req.body);
  if (!EMAIL_RE.test(email) || email.length > 320) {
    res.status(400).json({ error: "Entre un email valide." });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: "Le mot de passe doit contenir au moins 8 caractères." });
    return;
  }

  try {
    const passwordHash = await hashPassword(password);
    const client = await pool.connect();
    let userRow;
    try {
      await client.query("BEGIN");
      const { rows } = await client.query(
        `INSERT INTO users (email, password_hash, last_login_at)
         VALUES ($1, $2, NOW())
         RETURNING id, email, first_name, last_name, username`,
        [email, passwordHash],
      );
      userRow = rows[0];
      await bootstrapNewUser(userRow.id, client);
      await client.query("COMMIT");
    } catch (txErr) {
      await client.query("ROLLBACK");
      throw txErr;
    } finally {
      client.release();
    }
    await createSession(res, userRow.id, req);
    res.status(201).json({ user: publicUser(userRow) });
  } catch (err) {
    if (err && err.code === "23505") {
      res.status(409).json({ error: "Un compte existe déjà avec cet email." });
      return;
    }
    throw err;
  }
}));

authRouter.post("/login", asyncRoute(async (req, res) => {
  const { email, password } = credentials(req.body);
  if (!email || !password) {
    res.status(400).json({ error: "Email ou mot de passe incorrect." });
    return;
  }

  const { rows } = await pool.query(
    `SELECT id, email, first_name, last_name, username, password_hash, status, deleted_at
     FROM users
     WHERE email = $1`,
    [email],
  );
  const user = rows[0];
  const matches = await verifyPassword(password, user?.password_hash);
  if (!user || user.deleted_at || !matches) {
    res.status(401).json({ error: "Email ou mot de passe incorrect." });
    return;
  }
  if (user.status !== "ACTIVE") {
    res.status(403).json({ error: "Ce compte est indisponible." });
    return;
  }

  await pool.query("UPDATE users SET last_login_at = NOW() WHERE id = $1", [user.id]);
  await createSession(res, user.id, req);
  res.json({ user: publicUser(user) });
}));

authRouter.post("/logout", asyncRoute(async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
}));

authRouter.get("/me", asyncRoute(async (req, res) => {
  const user = await userFromRequest(req);
  res.json({ user });
}));

module.exports = { authRouter };
