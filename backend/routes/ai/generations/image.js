const { Router } = require("express");

const { getImageModelDefinition } = require("../../../config/nvidia");
const { CLOUDINARY_FLUX_FLASH } = require("../../../providers/cloudinary-image/flux-2-flash");
const { HttpError } = require("../../../lib/errors");
const { asyncRoute } = require("../../../middleware/asyncRoute");
const { requireAuth } = require("../../../middleware/requireAuth");
const { generateImageFromText } = require("../../../services/ai/generations/imageGenerationService");

const imageGenerationsRouter = Router();

/**
 * @param {unknown} value
 * @param {number} limit
 * @returns {string[] | undefined}
 */
function optionalStringList(value, limit) {
  if (!Array.isArray(value)) return undefined;
  const items = [];
  for (const item of value) {
    if (typeof item !== "string" || !item.trim()) continue;
    items.push(item.trim());
    if (items.length >= limit) break;
  }
  return items.length > 0 ? items : undefined;
}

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
    const modelKey =
      typeof body.modelKey === "string" && body.modelKey.trim()
        ? body.modelKey.trim()
        : CLOUDINARY_FLUX_FLASH.modelKey;
    const modelDefinition = getImageModelDefinition(modelKey);
    const prompt = typeof body.prompt === "string" ? body.prompt : "";
    if (!prompt.trim() && !modelDefinition?.defaultPrompt) {
      res.status(400).json({ error: "Prompt is required." });
      return;
    }

    const seed = body.seed === undefined ? undefined : Number(body.seed);
    if (seed !== undefined && (!Number.isInteger(seed) || seed < 0)) {
      res.status(400).json({ error: "Seed must be a non-negative integer." });
      return;
    }

    const maxSteps = modelDefinition?.maxSteps ?? 50;
    const steps = body.steps === undefined ? undefined : Number(body.steps);
    if (steps !== undefined && (!Number.isInteger(steps) || steps < 1 || steps > maxSteps)) {
      res.status(400).json({ error: `Steps must be an integer between 1 and ${maxSteps}.` });
      return;
    }

    const cfgScale = body.cfgScale === undefined ? undefined : Number(body.cfgScale);
    const maxCfg = modelDefinition?.maxCfgScale ?? 10;
    if (
      cfgScale !== undefined
      && (Number.isNaN(cfgScale) || cfgScale < (modelDefinition?.minCfgScale ?? 1) || cfgScale > maxCfg)
    ) {
      res.status(400).json({
        error: `cfgScale must be a number between ${modelDefinition?.minCfgScale ?? 1} and ${maxCfg}.`,
      });
      return;
    }

    const conversationId = optionalUuid(body.conversationId);
    const projectId = optionalUuid(body.projectId);
    const imageBase64 =
      typeof body.imageBase64 === "string"
        ? body.imageBase64
        : typeof body.sourceImageBase64 === "string"
          ? body.sourceImageBase64
          : undefined;

    if (modelDefinition?.requiresSourceImage && !imageBase64?.trim()) {
      res.status(400).json({ error: "sourceImageBase64 (or imageBase64) is required for this model." });
      return;
    }

    const referenceLimit = Math.max((modelDefinition?.maxReferenceImages ?? 8) - 1, 0);
    const referenceImagesBase64 = optionalStringList(body.referenceImagesBase64, referenceLimit);

    const result = await generateImageFromText({
      userId: req.user.id,
      prompt,
      modelKey,
      seed,
      steps,
      cfgScale,
      conversationId,
      projectId,
      imageBase64,
      referenceImagesBase64,
    });

    res.status(201).json(result);
  }),
);

module.exports = { imageGenerationsRouter };
