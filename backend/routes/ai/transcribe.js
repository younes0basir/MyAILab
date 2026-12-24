const { Router } = require("express");

const { asyncRoute } = require("../../middleware/asyncRoute");
const { requireAuth } = require("../../middleware/requireAuth");
const { transcribeSpeech } = require("../../services/ai/transcribeService");

const transcribeRouter = Router();

transcribeRouter.post(
  "/",
  requireAuth,
  asyncRoute(async (req, res) => {
    const body = req.body ?? {};
    const audio = body.audio && typeof body.audio === "object" ? body.audio : body;
    const controller = new AbortController();
    req.on("close", () => controller.abort());

    const text = await transcribeSpeech({
      userId: req.user.id,
      audio,
      signal: controller.signal,
    });

    res.json({ text });
  }),
);

module.exports = { transcribeRouter };
