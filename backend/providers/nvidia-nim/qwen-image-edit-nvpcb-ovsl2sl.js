const { QWEN_IMAGE_EDIT_NVPCB } = require("../../config/nvidia");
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
 * @param {object} input
 * @param {import("../../lib/imagePayload").DecodedImage} input.sourceImage
 * @param {number} [input.seed]
 * @param {number} [input.steps]
 * @param {number} [input.cfgScale]
 */
async function generateQwenImageEditNvpcb(input) {
  if (!input.sourceImage?.buffer?.length) {
    throw new HttpError(400, "Source image is required for this model.", "VALIDATION_ERROR");
  }

  const steps = input.steps ?? QWEN_IMAGE_EDIT_NVPCB.defaultSteps;
  if (
    !Number.isInteger(steps) ||
    steps < QWEN_IMAGE_EDIT_NVPCB.minSteps ||
    steps > QWEN_IMAGE_EDIT_NVPCB.maxSteps
  ) {
    throw new HttpError(
      400,
      `Steps must be an integer between ${QWEN_IMAGE_EDIT_NVPCB.minSteps} and ${QWEN_IMAGE_EDIT_NVPCB.maxSteps}.`,
      "VALIDATION_ERROR",
    );
  }

  const cfgScale = input.cfgScale ?? QWEN_IMAGE_EDIT_NVPCB.defaultCfgScale;
  if (
    typeof cfgScale !== "number" ||
    Number.isNaN(cfgScale) ||
    cfgScale < QWEN_IMAGE_EDIT_NVPCB.minCfgScale ||
    cfgScale > QWEN_IMAGE_EDIT_NVPCB.maxCfgScale
  ) {
    throw new HttpError(
      400,
      `cfg_scale must be a number between ${QWEN_IMAGE_EDIT_NVPCB.minCfgScale} and ${QWEN_IMAGE_EDIT_NVPCB.maxCfgScale}.`,
      "VALIDATION_ERROR",
    );
  }

  const seed = input.seed ?? 0;
  if (!Number.isInteger(seed) || seed < 0) {
    throw new HttpError(400, "Seed must be a non-negative integer.", "VALIDATION_ERROR");
  }

  const payload = {
    prompt: QWEN_IMAGE_EDIT_NVPCB.defaultPrompt,
    negative_prompt: QWEN_IMAGE_EDIT_NVPCB.negativePrompt,
    image: toDataUri(input.sourceImage),
    steps,
    cfg_scale: cfgScale,
    seed,
  };

  const raw = await nvidiaFetch(QWEN_IMAGE_EDIT_NVPCB.inferPath, {
    method: "POST",
    body: JSON.stringify(payload),
    credential: QWEN_IMAGE_EDIT_NVPCB.credential,
    timeoutMs: QWEN_IMAGE_EDIT_NVPCB.requestTimeoutMs,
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

module.exports = { generateQwenImageEditNvpcb, QWEN_IMAGE_EDIT_NVPCB };
