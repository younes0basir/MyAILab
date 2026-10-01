const { Pool } = require("pg");

const { databaseUrl, neonBranch } = require("../config/env");

const pool = new Pool({
  connectionString: databaseUrl,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

async function checkDatabase() {
  const started = Date.now();
  try {
    await pool.query("SELECT 1 AS ok");
    return {
      status: "ok",
      latencyMs: Date.now() - started,
      branch: neonBranch ?? null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database check failed";
    return {
      status: "error",
      message,
      latencyMs: Date.now() - started,
      branch: neonBranch ?? null,
    };
  }
}

module.exports = { pool, checkDatabase };
