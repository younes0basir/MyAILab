const { Router } = require("express");

const { imageGenerationsRouter } = require("./image");
const { videoGenerationsRouter } = require("./video");

const generationsRouter = Router();

generationsRouter.use("/image", imageGenerationsRouter);
generationsRouter.use("/video", videoGenerationsRouter);

module.exports = { generationsRouter };
