const { STABLE_DIFFUSION_35_LARGE } = require("../../config/nvidia");
const { HttpError } = require("../../lib/errors");
const { nvidiaFetch } = require("./client");
const { extractBase64Image } = require("./parseImageResponse");

/**
 * @param {object} input
 * @param {string} input.prompt
 * @param {number} [input.seed]
 * @param {number} [input.steps]
 */
async function generateStableDiffusion35Large(input) {
  const prompt = input.prompt.trim();
  if (!prompt) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }
  if (prompt.length > 10_000) {
    throw new HttpError(400, "Prompt must be at most 10,000 characters.", "VALIDATION_ERROR");
  }

  const steps = input.steps ?? STABLE_DIFFUSION_35_LARGE.defaultSteps;
  if (
    !Number.isInteger(steps) ||
    steps < STABLE_DIFFUSION_35_LARGE.minSteps ||
    steps > STABLE_DIFFUSION_35_LARGE.maxSteps
  ) {
    throw new HttpError(
      400,
      `Steps must be an integer between ${STABLE_DIFFUSION_35_LARGE.minSteps} and ${STABLE_DIFFUSION_35_LARGE.maxSteps}.`,
      "VALIDATION_ERROR",
    );
  }

  const seed = input.seed ?? 0;
  if (!Number.isInteger(seed) || seed < 0) {
    throw new HttpError(400, "Seed must be a non-negative integer.", "VALIDATION_ERROR");
  }

  const payload = {
    prompt,
    mode: STABLE_DIFFUSION_35_LARGE.mode,
    seed,
    steps,
  };

  const raw = await nvidiaFetch(STABLE_DIFFUSION_35_LARGE.inferPath, {
    method: "POST",
    body: JSON.stringify(payload),
    credential: STABLE_DIFFUSION_35_LARGE.credential,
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
    width: STABLE_DIFFUSION_35_LARGE.width,
    height: STABLE_DIFFUSION_35_LARGE.height,
    raw: typeof raw === "object" && raw !== null ? /** @type {Record<string, unknown>} */ (raw) : {},
  };
}

module.exports = { generateStableDiffusion35Large, STABLE_DIFFUSION_35_LARGE };
