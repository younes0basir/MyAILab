const { Router } = require("express");

const { asyncRoute } = require("../../../middleware/asyncRoute");
const { requireAuth } = require("../../../middleware/requireAuth");
const { generateVideo } = require("../../../services/ai/generations/videoGenerationService");

const videoGenerationsRouter = Router();

videoGenerationsRouter.post(
  "/",
  requireAuth,
  asyncRoute(async (req, res) => {
    const controller = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.on("close", onClose);

    try {
      const result = await generateVideo({
        userId: req.user.id,
        body: req.body ?? {},
        signal: controller.signal,
      });
      res.status(201).json(result);
    } finally {
      res.off("close", onClose);
    }
  }),
);

module.exports = { videoGenerationsRouter };
