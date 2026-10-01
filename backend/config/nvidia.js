/** @typedef {'direct' | 'orchestrator'} NvidiaCredentialLane */

/** @typedef {object} ImageModelDefinition
 * @property {string} modelKey
 * @property {string} displayName
 * @property {string} providerCode
 * @property {NvidiaCredentialLane} credential
 * @property {string} inferPath
 * @property {number} width
 * @property {number} height
 * @property {number} [defaultSteps]
 * @property {number} [minSteps]
 * @property {number} [maxSteps]
 * @property {number} [defaultCfgScale]
 * @property {number} [minCfgScale]
 * @property {string} [mode]
 */

/** @type {ImageModelDefinition} */
const FLUX_KLEIN_4B = {
  modelKey: "black-forest-labs/flux.2-klein-4b",
  displayName: "FLUX.2 Klein 4B",
  providerCode: "NVIDIA_NIM",
  credential: "direct",
  inferPath: "/v1/genai/black-forest-labs/flux.2-klein-4b",
  width: 1024,
  height: 1024,
  defaultSteps: 4,
  minSteps: 1,
  maxSteps: 4,
  defaultCfgScale: 1,
  minCfgScale: 1,
};

/** @type {ImageModelDefinition} */
const QWEN_IMAGE = {
  modelKey: "qwen-image",
  displayName: "Qwen-Image",
  providerCode: "NVIDIA_NIM",
  credential: "direct",
  inferPath: "/v1/genai/qwen/qwen-image",
  width: 1024,
  height: 1024,
  defaultSteps: 30,
  minSteps: 1,
  maxSteps: 50,
};

/** @type {ImageModelDefinition} */
const STABLE_DIFFUSION_35_LARGE = {
  modelKey: "stabilityai/stable-diffusion-3.5-large",
  displayName: "Stable Diffusion 3.5 Large",
  providerCode: "NVIDIA_NIM",
  credential: "direct",
  inferPath: "/v1/genai/stabilityai/stable-diffusion-3_5-large",
  width: 1024,
  height: 1024,
  mode: "base",
  defaultSteps: 30,
  minSteps: 1,
  maxSteps: 50,
};

/** @type {Record<string, ImageModelDefinition>} */
const IMAGE_MODELS_BY_KEY = {
  [FLUX_KLEIN_4B.modelKey]: FLUX_KLEIN_4B,
  [QWEN_IMAGE.modelKey]: QWEN_IMAGE,
  [STABLE_DIFFUSION_35_LARGE.modelKey]: STABLE_DIFFUSION_35_LARGE,
};

/**
 * @param {string} modelKey
 * @returns {ImageModelDefinition | null}
 */
function getImageModelDefinition(modelKey) {
  return IMAGE_MODELS_BY_KEY[modelKey] ?? null;
}

module.exports = {
  FLUX_KLEIN_4B,
  QWEN_IMAGE,
  STABLE_DIFFUSION_35_LARGE,
  IMAGE_MODELS_BY_KEY,
  getImageModelDefinition,
};
