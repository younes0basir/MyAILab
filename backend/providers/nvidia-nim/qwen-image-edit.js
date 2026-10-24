const { HttpError } = require("../../lib/errors");
const { nvidiaFetch } = require("./client");
const { extractBase64Image } = require("./parseImageResponse");

/**
 * @param {{ buffer: Buffer, mimeType: string }} sourceImage
 */
function toDataUri(sourceImage) {
  return `data:${sourceImage.mimeType};base64,${sourceImage.buffer.toString("base64")}`;
}

/**
 * @param {import("../../config/nvidia").ImageModelDefinition} definition
 * @param {object} input
 * @param {import("../../lib/imagePayload").DecodedImage} input.sourceImage
 * @param {string} [input.prompt]
 * @param {number} [input.seed]
 * @param {number} [input.steps]
 * @param {number} [input.cfgScale]
 */
async function generateQwenImageEdit(definition, input) {
  if (!input.sourceImage?.buffer?.length) {
    throw new HttpError(400, "Source image is required for this model.", "VALIDATION_ERROR");
  }

  const prompt =
    typeof input.prompt === "string" && input.prompt.trim()
      ? input.prompt.trim()
      : definition.defaultPrompt ?? "";
  if (!prompt) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }

  const defaultSteps = definition.defaultSteps ?? 30;
  const minSteps = definition.minSteps ?? 1;
  const maxSteps = definition.maxSteps ?? 50;
  const steps = input.steps ?? defaultSteps;
  if (!Number.isInteger(steps) || steps < minSteps || steps > maxSteps) {
    throw new HttpError(
      400,
      `Steps must be an integer between ${minSteps} and ${maxSteps}.`,
      "VALIDATION_ERROR",
    );
  }

  const defaultCfg = definition.defaultCfgScale ?? 4;
  const minCfg = definition.minCfgScale ?? 1;
  const maxCfg = definition.maxCfgScale ?? 10;
  const cfgScale = input.cfgScale ?? defaultCfg;
  if (typeof cfgScale !== "number" || Number.isNaN(cfgScale) || cfgScale < minCfg || cfgScale > maxCfg) {
    throw new HttpError(
      400,
      `cfg_scale must be a number between ${minCfg} and ${maxCfg}.`,
      "VALIDATION_ERROR",
    );
  }

  const seed = input.seed ?? 0;
  if (!Number.isInteger(seed) || seed < 0) {
    throw new HttpError(400, "Seed must be a non-negative integer.", "VALIDATION_ERROR");
  }

  /** @type {Record<string, unknown>} */
  const payload = {
    prompt,
    image: toDataUri(input.sourceImage),
    steps,
    cfg_scale: cfgScale,
    seed,
  };
  if (definition.negativePrompt !== undefined) {
    payload.negative_prompt = definition.negativePrompt;
  }

  const raw = await nvidiaFetch(definition.inferPath, {
    method: "POST",
    body: JSON.stringify(payload),
    credential: definition.credential,
    timeoutMs: definition.requestTimeoutMs,
    userId: input.userId ?? null,
  });

  const base64 = extractBase64Image(raw);
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0) {
    throw new HttpError(502, "NVIDIA returned an empty image.", "NVIDIA_BAD_RESPONSE");
  }

  return {
    buffer,
    mimeType: "image/jpeg",
    seed,
    steps,
    cfgScale,
    width: null,
    height: null,
    raw: typeof raw === "object" && raw !== null ? /** @type {Record<string, unknown>} */ (raw) : {},
  };
}

module.exports = { generateQwenImageEdit };
