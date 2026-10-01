const { Router } = require("express");

const { checkDatabase } = require("../lib/db");

const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  const database = await checkDatabase();
  const apiOk = true;
  const allOk = database.status === "ok";

  res.json({
    status: allOk ? "ok" : "degraded",
    connection: {
      backend: apiOk ? "ok" : "error",
    },
    database,
    timestamp: new Date().toISOString(),
  });
});

module.exports = { healthRouter };
