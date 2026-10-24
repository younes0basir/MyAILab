const { Router } = require("express");

const { HttpError } = require("../../lib/errors");
const { asyncRoute } = require("../../middleware/asyncRoute");
const { requireAuth } = require("../../middleware/requireAuth");
const { getToolById, listTools } = require("../../services/ai/tools/toolRegistry");
const { runTool } = require("../../services/ai/tools/toolRunnerService");

const toolsRouter = Router();

toolsRouter.get(
  "/",
  requireAuth,
  asyncRoute(async (_req, res) => {
    res.json({ tools: listTools() });
  }),
);

toolsRouter.get(
  "/:toolId",
  requireAuth,
  asyncRoute(async (req, res) => {
    const tool = getToolById(req.params.toolId);
    if (!tool) {
      throw new HttpError(404, "Tool not found.", "TOOL_NOT_FOUND");
    }
    res.json({ tool });
  }),
);

toolsRouter.post(
  "/:toolId",
  requireAuth,
  asyncRoute(async (req, res) => {
    const toolId = typeof req.params.toolId === "string" ? req.params.toolId.trim() : "";
    if (!toolId) {
      throw new HttpError(400, "Tool id is required.", "VALIDATION_ERROR");
    }

    const controller = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.on("close", onClose);

    try {
      const result = await runTool({
        userId: req.user.id,
        toolId,
        body: req.body ?? {},
        signal: controller.signal,
      });
      res.status(201).json(result);
    } finally {
      res.off("close", onClose);
    }
  }),
);

module.exports = { toolsRouter };
