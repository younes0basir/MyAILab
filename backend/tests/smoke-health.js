// Dependency-free CI smoke test for the Express backend.
// Verifies that the Express app boots, exposes GET /api/health, and returns 404 for unknown routes
// without requiring live Neon, Cloudinary, or NVIDIA credentials.

const assert = require("node:assert/strict");

const { createApp } = require("../app");
const { pool } = require("../lib/db");

async function main() {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });

  try {
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200, "GET /api/health should return HTTP 200");
    const healthBody = await healthRes.json();
    assert.equal(healthBody.connection?.backend, "ok", "Backend connection status should be ok");
    assert.ok(healthBody.database && typeof healthBody.database.status === "string", "Database status object should be present");
    assert.ok(typeof healthBody.timestamp === "string", "Health response should include an ISO timestamp");

    const notFoundRes = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFoundRes.status, 404, "Unknown route should return HTTP 404");
    const notFoundBody = await notFoundRes.json();
    assert.equal(notFoundBody.error, "Not found", "404 response should return standard JSON error");

    console.log("OK: backend health and 404 smoke tests passed.");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error("FAIL: backend smoke test failed:", err);
  process.exit(1);
});
