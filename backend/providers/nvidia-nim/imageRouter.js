const {
  getImageModelDefinition,
  FLUX_KLEIN_4B,
  FLUX_3_IMAGE_KLEIN,
  QWEN_IMAGE,
  QWEN_IMAGE_EDIT,
  QWEN_IMAGE_EDIT_NVPCB,
  STABLE_DIFFUSION_35_LARGE,
} = require("../../config/nvidia");
const { generateQwenImageEdit } = require("./qwen-image-edit");
const { HttpError } = require("../../lib/errors");
const { generateFluxKlein4bImage } = require("./flux-klein-4b");
const { generateFlux3ImageKlein } = require("./flux-3-image-klein");
const { generateQwenImage } = require("./qwen-image");
const { generateQwenImageEditNvpcb } = require("./qwen-image-edit-nvpcb-ovsl2sl");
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
    case FLUX_3_IMAGE_KLEIN.modelKey:
      return generateFlux3ImageKlein(input);
    case QWEN_IMAGE.modelKey:
      return generateQwenImage(input);
    case QWEN_IMAGE_EDIT.modelKey:
      return generateQwenImageEdit(QWEN_IMAGE_EDIT, input);
    case QWEN_IMAGE_EDIT_NVPCB.modelKey:
      return generateQwenImageEditNvpcb(input);
    case STABLE_DIFFUSION_35_LARGE.modelKey:
      return generateStableDiffusion35Large(input);
    default:
      throw new HttpError(400, `Unsupported image model: ${definition.modelKey}`, "UNSUPPORTED_MODEL");
  }
}

module.exports = { generateImageWithModel };
