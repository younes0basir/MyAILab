const { Router } = require("express");

const { chatGenerationsRouter } = require("./chat");
const { imageGenerationsRouter } = require("./image");
const { videoGenerationsRouter } = require("./video");

const generationsRouter = Router();

generationsRouter.use("/chat", chatGenerationsRouter);
generationsRouter.use("/image", imageGenerationsRouter);
generationsRouter.use("/video", videoGenerationsRouter);

module.exports = { generationsRouter };
