const { Router } = require("express");

const { agentRouter } = require("./agent");
const { agentsRouter } = require("./agents");
const { generationsRouter } = require("./generations");
const { modelsRouter } = require("./models");
const { toolsRouter } = require("./tools");
const { transcribeRouter } = require("./transcribe");

const aiRouter = Router();

aiRouter.use("/models", modelsRouter);
aiRouter.use("/agent", agentRouter);
aiRouter.use("/agents", agentsRouter);
aiRouter.use("/generations", generationsRouter);
aiRouter.use("/tools", toolsRouter);
aiRouter.use("/transcribe", transcribeRouter);

module.exports = { aiRouter };
