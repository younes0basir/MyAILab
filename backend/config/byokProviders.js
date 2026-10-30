const {
  FLUX_KLEIN_4B,
  FLUX_3_IMAGE_KLEIN,
  QWEN_IMAGE,
  QWEN_IMAGE_EDIT_NVPCB,
  STABLE_DIFFUSION_35_LARGE,
} = require("./nvidia");
const { AGNES_VIDEO_25 } = require("./agnes");

/** @typedef {'image' | 'chat' | 'video'} ByokCategory */

/** @typedef {object} ByokSlotDefinition
 * @property {string} providerCode
 * @property {string} credentialLane
 * @property {string} label
 * @property {string} description
 * @property {ByokCategory} category
 * @property {string} capabilityLabel
 * @property {string[]} models
 * @property {string} envHint
 * @property {string} docsUrl
 */

/** @type {ByokSlotDefinition[]} */
const BYOK_SLOTS = [
  {
    providerCode: "NVIDIA_NIM",
    credentialLane: "direct",
    label: "NVIDIA NIM (images)",
    description:
      "Your NVIDIA API key for hosted image models. MyAILab chooses which image model runs for each request.",
    category: "image",
    capabilityLabel: "Still images",
    models: [
      FLUX_KLEIN_4B.displayName,
      FLUX_3_IMAGE_KLEIN.displayName,
      QWEN_IMAGE.displayName,
      QWEN_IMAGE_EDIT_NVPCB.displayName,
      STABLE_DIFFUSION_35_LARGE.displayName,
    ],
    envHint: "Nvidia_API_KEY",
    docsUrl: "https://build.nvidia.com/",
  },
  {
    providerCode: "NVIDIA_NIM",
    credentialLane: "orchestrator",
    label: "NVIDIA Integrate (chat)",
    description:
      "Your NVIDIA orchestrator key for chat completions. The studio picks chat models from the platform catalog.",
    category: "chat",
    capabilityLabel: "Chat & routing",
    models: ["Chat models via NVIDIA Integrate"],
    envHint: "Nvidia_API_base",
    docsUrl: "https://build.nvidia.com/",
  },
  {
    providerCode: "AGNES",
    credentialLane: "default",
    label: "Agnes (video)",
    description: "Your Agnes API key for short video generation.",
    category: "video",
    capabilityLabel: "Short video",
    models: [AGNES_VIDEO_25.displayName],
    envHint: "Agnes_API_KEY",
    docsUrl: "https://agnes-ai.com/",
  },
];

const BYOK_PROVIDER_CODES = new Set(BYOK_SLOTS.map((slot) => slot.providerCode));

/**
 * @param {string} providerCode
 * @param {string} lane
 */
function findByokSlot(providerCode, lane) {
  return BYOK_SLOTS.find(
    (slot) => slot.providerCode === providerCode && slot.credentialLane === lane,
  );
}

/**
 * @param {string} providerCode
 * @param {string} lane
 */
function preferOwnKeyId(providerCode, lane) {
  return `${providerCode}:${lane}`;
}

function getByokCatalog() {
  return BYOK_SLOTS.map((slot) => ({
    providerCode: slot.providerCode,
    credentialLane: slot.credentialLane,
    preferKey: preferOwnKeyId(slot.providerCode, slot.credentialLane),
    label: slot.label,
    description: slot.description,
    category: slot.category,
    capabilityLabel: slot.capabilityLabel,
    models: slot.models,
    envHint: slot.envHint,
    docsUrl: slot.docsUrl,
  }));
}

module.exports = {
  BYOK_SLOTS,
  BYOK_PROVIDER_CODES,
  findByokSlot,
  preferOwnKeyId,
  getByokCatalog,
};
