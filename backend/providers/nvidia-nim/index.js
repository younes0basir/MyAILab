const { FLUX_KLEIN_4B, QWEN_IMAGE, STABLE_DIFFUSION_35_LARGE } = require("../../config/nvidia");
const { generateFluxKlein4bImage } = require("./flux-klein-4b");
const { generateQwenImage } = require("./qwen-image");
const { generateStableDiffusion35Large } = require("./stable-diffusion-3-5-large");
const { generateImageWithModel } = require("./imageRouter");

module.exports = {
  FLUX_KLEIN_4B,
  QWEN_IMAGE,
  STABLE_DIFFUSION_35_LARGE,
  generateFluxKlein4bImage,
  generateQwenImage,
  generateStableDiffusion35Large,
  generateImageWithModel,
};
