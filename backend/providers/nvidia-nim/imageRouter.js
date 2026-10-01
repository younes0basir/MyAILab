const {
  getImageModelDefinition,
  FLUX_KLEIN_4B,
  QWEN_IMAGE,
  STABLE_DIFFUSION_35_LARGE,
} = require("../../config/nvidia");
const { HttpError } = require("../../lib/errors");
const { generateFluxKlein4bImage } = require("./flux-klein-4b");
const { generateQwenImage } = require("./qwen-image");
const { generateStableDiffusion35Large } = require("./stable-diffusion-3-5-large");

/**
 * @param {string} modelKey
 * @param {object} input
 */
async function generateImageWithModel(modelKey, input) {
  const definition = getImageModelDefinition(modelKey);
  if (!definition) {
    throw new HttpError(404, "Image model not found.", "MODEL_NOT_FOUND");
  }

  switch (definition.modelKey) {
    case FLUX_KLEIN_4B.modelKey:
      return generateFluxKlein4bImage(input);
    case QWEN_IMAGE.modelKey:
      return generateQwenImage(input);
    case STABLE_DIFFUSION_35_LARGE.modelKey:
      return generateStableDiffusion35Large(input);
    default:
      throw new HttpError(400, `Unsupported image model: ${definition.modelKey}`, "UNSUPPORTED_MODEL");
  }
}

module.exports = { generateImageWithModel };
