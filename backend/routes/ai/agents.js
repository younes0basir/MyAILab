const { Router } = require("express");

const { asyncRoute } = require("../../middleware/asyncRoute");
const { requireAuth } = require("../../middleware/requireAuth");
const { buildAgentInventory } = require("../../services/ai/agents/agentInventory");

const agentsRouter = Router();

/**
 * GET /api/ai/agents
 * Returns the code-grounded agent inventory for the Agent Studio.
 * No live status, run history, or trace is exposed (none is tracked).
 */
agentsRouter.get(
  "/",
  requireAuth,
  asyncRoute(async (_req, res) => {
    const inventory = await buildAgentInventory();
    res.json(inventory);
  }),
);

module.exports = { agentsRouter };
