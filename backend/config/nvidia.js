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
 * @property {number} [maxCfgScale]
 * @property {string} [mode]
 * @property {boolean} [requiresSourceImage]
 * @property {string} [defaultPrompt]
 * @property {string} [negativePrompt]
 * @property {number} [requestTimeoutMs]
 * @property {'genai' | 'openai_edit'} [apiKind]
 * @property {string} [openAiEditModel]
 * @property {number} [maxReferenceImages]
 * @property {Array<'canny' | 'depth'>} [controlModes]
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
const FLUX_3_IMAGE_KLEIN = {
  modelKey: "black-forest-labs/flux-3-image-klein",
  displayName: "FLUX.3 Image Klein",
  providerCode: "NVIDIA_NIM",
  credential: "direct",
  inferPath: "/v1/genai/black-forest-labs/flux-3-image-klein",
  width: 1024,
  height: 1024,
  mode: "t2i",
  defaultSteps: 50,
  minSteps: 1,
  maxSteps: 50,
  defaultCfgScale: 3.5,
  minCfgScale: 1,
  maxCfgScale: 20,
  requestTimeoutMs: 180_000,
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

const QWEN_IMAGE_EDIT_NVPCB_DEFAULT_PROMPT =
  "Render this PCB component crop in the style of an NVPCB raked-solder-light photograph: dark reddish board with bright orange-red and blue specular highlights on the solder pads, photorealistic textures.";

function readOptionalEnv(name) {
  const value = process.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

/** @type {ImageModelDefinition} */
const QWEN_IMAGE_EDIT = {
  modelKey: "qwen-image-edit",
  displayName: "Qwen Image Edit",
  providerCode: "NVIDIA_NIM",
  credential: "direct",
  inferPath:
    readOptionalEnv("NVIDIA_QWEN_IMAGE_EDIT_INFER_URL") ||
    "/v1/genai/qwen/qwen-image-edit",
  width: 1024,
  height: 1024,
  defaultSteps: 30,
  minSteps: 1,
  maxSteps: 50,
  defaultCfgScale: 4,
  minCfgScale: 1,
  maxCfgScale: 10,
  requiresSourceImage: true,
};

/** @type {ImageModelDefinition} */
const QWEN_IMAGE_EDIT_NVPCB = {
  modelKey: "qwen-image-edit-nvpcb-ovsl2sl",
  displayName: "Qwen Image Edit (NVPCB OVSL2SL)",
  providerCode: "NVIDIA_NIM",
  credential: "direct",
  inferPath:
    readOptionalEnv("NVIDIA_QWEN_IMAGE_EDIT_INFER_URL") ||
    "/v1/genai/nvidia/qwen-image-edit-nvpcb-ovsl2sl",
  width: 512,
  height: 512,
  defaultSteps: 30,
  minSteps: 1,
  maxSteps: 50,
  defaultCfgScale: 4,
  minCfgScale: 1,
  maxCfgScale: 10,
  requiresSourceImage: true,
  defaultPrompt: QWEN_IMAGE_EDIT_NVPCB_DEFAULT_PROMPT,
  negativePrompt: " ",
  requestTimeoutMs: 180_000,
};

/** @type {ImageModelDefinition} */
const FLUX_KONTEXT_EDIT = {
  modelKey: "tool/flux.1-kontext-dev",
  displayName: "FLUX.1 Kontext (edit)",
  providerCode: "NVIDIA_NIM",
  credential: "direct",
  inferPath: "/v1/images/edits",
  apiKind: "openai_edit",
  openAiEditModel: "flux.1-kontext-dev",
  width: 1024,
  height: 1024,
  requiresSourceImage: true,
  requestTimeoutMs: 180_000,
};

/** @type {ImageModelDefinition} */
const FLUX_KLEIN_EDIT = {
  modelKey: "tool/flux.2-klein-4b-edit",
  displayName: "FLUX.2 Klein 4B (edit)",
  providerCode: "NVIDIA_NIM",
  credential: "direct",
  inferPath: "/v1/images/edits",
  apiKind: "openai_edit",
  openAiEditModel: "flux.2-klein-4b",
  width: 1024,
  height: 1024,
  requiresSourceImage: true,
  maxReferenceImages: 8,
  requestTimeoutMs: 180_000,
};

/** @type {ImageModelDefinition} */
const SD35_CONTROL_EDIT = {
  modelKey: "tool/stable-diffusion-3.5-large-control",
  displayName: "SD 3.5 Large (control)",
  providerCode: "NVIDIA_NIM",
  credential: "direct",
  inferPath: "/v1/images/edits",
  apiKind: "openai_edit",
  openAiEditModel: "stable-diffusion-3.5-large",
  width: 1024,
  height: 1024,
  requiresSourceImage: true,
  controlModes: ["canny", "depth"],
  requestTimeoutMs: 180_000,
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
  [FLUX_3_IMAGE_KLEIN.modelKey]: FLUX_3_IMAGE_KLEIN,
  [QWEN_IMAGE.modelKey]: QWEN_IMAGE,
  [QWEN_IMAGE_EDIT.modelKey]: QWEN_IMAGE_EDIT,
  [QWEN_IMAGE_EDIT_NVPCB.modelKey]: QWEN_IMAGE_EDIT_NVPCB,
  [STABLE_DIFFUSION_35_LARGE.modelKey]: STABLE_DIFFUSION_35_LARGE,
  [FLUX_KONTEXT_EDIT.modelKey]: FLUX_KONTEXT_EDIT,
  [FLUX_KLEIN_EDIT.modelKey]: FLUX_KLEIN_EDIT,
  [SD35_CONTROL_EDIT.modelKey]: SD35_CONTROL_EDIT,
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
  FLUX_3_IMAGE_KLEIN,
  QWEN_IMAGE,
  QWEN_IMAGE_EDIT,
  QWEN_IMAGE_EDIT_NVPCB,
  STABLE_DIFFUSION_35_LARGE,
  FLUX_KONTEXT_EDIT,
  FLUX_KLEIN_EDIT,
  SD35_CONTROL_EDIT,
  IMAGE_MODELS_BY_KEY,
  getImageModelDefinition,
};
