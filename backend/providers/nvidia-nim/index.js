const {
  FLUX_KLEIN_4B,
  FLUX_3_IMAGE_KLEIN,
  QWEN_IMAGE,
  QWEN_IMAGE_EDIT,
  QWEN_IMAGE_EDIT_NVPCB,
  STABLE_DIFFUSION_35_LARGE,
  FLUX_KONTEXT_EDIT,
  FLUX_KLEIN_EDIT,
  SD35_CONTROL_EDIT,
} = require("../../config/nvidia");
const { generateFluxKlein4bImage } = require("./flux-klein-4b");
const { generateFlux3ImageKlein } = require("./flux-3-image-klein");
const { generateQwenImage } = require("./qwen-image");
const { generateQwenImageEditNvpcb } = require("./qwen-image-edit-nvpcb-ovsl2sl");
const { generateStableDiffusion35Large } = require("./stable-diffusion-3-5-large");
const { generateImageWithModel } = require("./imageRouter");

module.exports = {
  FLUX_KLEIN_4B,
  FLUX_3_IMAGE_KLEIN,
  QWEN_IMAGE,
  QWEN_IMAGE_EDIT,
  QWEN_IMAGE_EDIT_NVPCB,
  STABLE_DIFFUSION_35_LARGE,
  FLUX_KONTEXT_EDIT,
  FLUX_KLEIN_EDIT,
  SD35_CONTROL_EDIT,
  generateFluxKlein4bImage,
  generateFlux3ImageKlein,
  generateQwenImage,
  generateQwenImageEditNvpcb,
  generateStableDiffusion35Large,
  generateImageWithModel,
};
