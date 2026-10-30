const { FLUX_3_IMAGE_KLEIN } = require("../../config/nvidia");
const { HttpError } = require("../../lib/errors");
const { nvidiaFetch } = require("./client");
const { extractBase64Image } = require("./parseImageResponse");

const MAX_PROMPT_LENGTH = 2000;

/**
 * @param {object} input
 * @param {string} input.prompt
 * @param {number} [input.seed]
 * @param {number} [input.steps]
 * @param {number} [input.cfgScale]
 * @param {string | null} [input.userId]
 */
async function generateFlux3ImageKlein(input) {
  const prompt = input.prompt.trim();
  if (!prompt) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw new HttpError(
      400,
      `Prompt must be at most ${MAX_PROMPT_LENGTH} characters.`,
      "VALIDATION_ERROR",
    );
  }

  const steps = input.steps ?? FLUX_3_IMAGE_KLEIN.defaultSteps;
  if (
    !Number.isInteger(steps) ||
    steps < FLUX_3_IMAGE_KLEIN.minSteps ||
    steps > FLUX_3_IMAGE_KLEIN.maxSteps
  ) {
    throw new HttpError(
      400,
      `Steps must be an integer between ${FLUX_3_IMAGE_KLEIN.minSteps} and ${FLUX_3_IMAGE_KLEIN.maxSteps}.`,
      "VALIDATION_ERROR",
    );
  }

  const seed = input.seed ?? 0;
  if (!Number.isInteger(seed) || seed < 0) {
    throw new HttpError(400, "Seed must be a non-negative integer.", "VALIDATION_ERROR");
  }

  const cfgScale = input.cfgScale ?? FLUX_3_IMAGE_KLEIN.defaultCfgScale;
  const minCfg = FLUX_3_IMAGE_KLEIN.minCfgScale ?? 1;
  const maxCfg = FLUX_3_IMAGE_KLEIN.maxCfgScale ?? 20;
  if (typeof cfgScale !== "number" || Number.isNaN(cfgScale) || cfgScale < minCfg || cfgScale > maxCfg) {
    throw new HttpError(
      400,
      `cfg_scale must be a number between ${minCfg} and ${maxCfg}.`,
      "VALIDATION_ERROR",
    );
  }

  const payload = {
    prompt,
    mode: FLUX_3_IMAGE_KLEIN.mode,
    height: FLUX_3_IMAGE_KLEIN.height,
    width: FLUX_3_IMAGE_KLEIN.width,
    cfg_scale: cfgScale,
    samples: 1,
    seed,
    steps,
  };

  const raw = await nvidiaFetch(FLUX_3_IMAGE_KLEIN.inferPath, {
    method: "POST",
    body: JSON.stringify(payload),
    credential: FLUX_3_IMAGE_KLEIN.credential,
    timeoutMs: FLUX_3_IMAGE_KLEIN.requestTimeoutMs,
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
    width: FLUX_3_IMAGE_KLEIN.width,
    height: FLUX_3_IMAGE_KLEIN.height,
    raw: typeof raw === "object" && raw !== null ? /** @type {Record<string, unknown>} */ (raw) : {},
  };
}

module.exports = { generateFlux3ImageKlein, FLUX_3_IMAGE_KLEIN };
