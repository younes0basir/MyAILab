const { FLUX_KLEIN_4B } = require("../../config/nvidia");
const { HttpError } = require("../../lib/errors");
const { nvidiaFetch } = require("./client");
const { extractBase64Image } = require("./parseImageResponse");

/**
 * @param {object} input
 * @param {string} input.prompt
 * @param {number} [input.seed]
 * @param {number} [input.steps]
 */
async function generateFluxKlein4bImage(input) {
  const prompt = input.prompt.trim();
  if (!prompt) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }
  if (prompt.length > 10_000) {
    throw new HttpError(400, "Prompt must be at most 10,000 characters.", "VALIDATION_ERROR");
  }

  const steps = input.steps ?? FLUX_KLEIN_4B.defaultSteps;
  if (
    !Number.isInteger(steps) ||
    steps < FLUX_KLEIN_4B.minSteps ||
    steps > FLUX_KLEIN_4B.maxSteps
  ) {
    throw new HttpError(
      400,
      `Steps must be an integer between ${FLUX_KLEIN_4B.minSteps} and ${FLUX_KLEIN_4B.maxSteps}.`,
      "VALIDATION_ERROR",
    );
  }

  const seed = input.seed ?? 0;
  if (!Number.isInteger(seed) || seed < 0) {
    throw new HttpError(400, "Seed must be a non-negative integer.", "VALIDATION_ERROR");
  }

  const cfgScale = FLUX_KLEIN_4B.defaultCfgScale;

  const payload = {
    prompt,
    height: FLUX_KLEIN_4B.height,
    width: FLUX_KLEIN_4B.width,
    cfg_scale: cfgScale,
    samples: 1,
    seed,
    steps,
  };

  const raw = await nvidiaFetch(FLUX_KLEIN_4B.inferPath, {
    method: "POST",
    body: JSON.stringify(payload),
    credential: FLUX_KLEIN_4B.credential,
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
    width: FLUX_KLEIN_4B.width,
    height: FLUX_KLEIN_4B.height,
    raw: typeof raw === "object" && raw !== null ? /** @type {Record<string, unknown>} */ (raw) : {},
  };
}

module.exports = { generateFluxKlein4bImage, FLUX_KLEIN_4B };
