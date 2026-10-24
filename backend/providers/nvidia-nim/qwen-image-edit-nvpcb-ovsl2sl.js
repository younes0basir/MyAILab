const { QWEN_IMAGE_EDIT_NVPCB } = require("../../config/nvidia");
const { generateQwenImageEdit } = require("./qwen-image-edit");

/**
 * @param {object} input
 */
async function generateQwenImageEditNvpcb(input) {
  return generateQwenImageEdit(QWEN_IMAGE_EDIT_NVPCB, input);
}

module.exports = { generateQwenImageEditNvpcb, QWEN_IMAGE_EDIT_NVPCB };
