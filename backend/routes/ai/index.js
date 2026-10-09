const { Router } = require("express");

const { agentsRouter } = require("./agents");
const { generationsRouter } = require("./generations");
const { modelsRouter } = require("./models");

const aiRouter = Router();

aiRouter.use("/models", modelsRouter);
aiRouter.use("/agents", agentsRouter);
aiRouter.use("/generations", generationsRouter);

module.exports = { aiRouter };
