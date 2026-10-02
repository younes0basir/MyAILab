const { Router } = require("express");

const { FLUX_KLEIN_4B } = require("../../../config/nvidia");
const { HttpError } = require("../../../lib/errors");
const { asyncRoute } = require("../../../middleware/asyncRoute");
const { requireAuth } = require("../../../middleware/requireAuth");
const { generateImageFromText } = require("../../../services/ai/generations/imageGenerationService");

const imageGenerationsRouter = Router();

/**
 * @param {unknown} value
 * @returns {string | null}
 */
function optionalUuid(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^[0-9a-f-]{36}$/i.test(trimmed)) {
    throw new HttpError(400, "Invalid UUID.", "VALIDATION_ERROR");
  }
  return trimmed;
}

imageGenerationsRouter.post(
  "/",
  requireAuth,
  asyncRoute(async (req, res) => {
    const body = req.body ?? {};
    const prompt = typeof body.prompt === "string" ? body.prompt : "";
    const modelKey =
      typeof body.modelKey === "string" && body.modelKey.trim()
        ? body.modelKey.trim()
        : FLUX_KLEIN_4B.modelKey;

    const seed = body.seed === undefined ? undefined : Number(body.seed);
    if (seed !== undefined && (!Number.isInteger(seed) || seed < 0)) {
      res.status(400).json({ error: "Seed must be a non-negative integer." });
      return;
    }

    const steps = body.steps === undefined ? undefined : Number(body.steps);
    if (steps !== undefined && (!Number.isInteger(steps) || steps < 1 || steps > 50)) {
      res.status(400).json({ error: "Steps must be an integer between 1 and 50." });
      return;
    }

    const conversationId = optionalUuid(body.conversationId);
    const projectId = optionalUuid(body.projectId);
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : undefined;

    const result = await generateImageFromText({
      userId: req.user.id,
      prompt,
      modelKey,
      seed,
      steps,
      conversationId,
      projectId,
      imageBase64,
    });

    res.status(201).json(result);
  }),
);

module.exports = { imageGenerationsRouter };
