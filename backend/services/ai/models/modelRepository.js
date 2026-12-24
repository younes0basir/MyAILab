const { AGNES_VIDEO_25 } = require("../../../config/agnes");
const { CLOUDINARY_FLUX_FLASH } = require("../../../providers/cloudinary-image/flux-2-flash");
const { pool } = require("../../../lib/db");
const {
  FLUX_KLEIN_4B,
  FLUX_3_IMAGE_KLEIN,
  QWEN_IMAGE,
  QWEN_IMAGE_EDIT_NVPCB,
  STABLE_DIFFUSION_35_LARGE,
} = require("../../../providers/nvidia-nim");

/**
 * @typedef {object} AiModelRow
 * @property {string} id
 * @property {string} model_key
 * @property {string} display_name
 * @property {string} generation_type
 * @property {number} credit_cost
 * @property {Record<string, unknown>} configuration
 * @property {string} provider_code
 * @property {string} provider_name
 */

/**
 * @param {string} generationType
 * @returns {Promise<AiModelRow[]>}
 */
async function listActiveModelsByType(generationType) {
  const { rows } = await pool.query(
    `SELECT
       m.id,
       m.model_key,
       m.display_name,
       m.generation_type,
       m.credit_cost,
       m.configuration,
       p.code AS provider_code,
       p.name AS provider_name
     FROM ai_models m
     JOIN ai_providers p ON p.id = m.provider_id
     WHERE m.is_active = TRUE
       AND p.is_active = TRUE
       AND m.generation_type = $1
     ORDER BY m.is_default DESC, m.display_name ASC`,
    [generationType],
  );
  return rows;
}

/**
 * @param {string} modelKey
 * @param {string} generationType
 * @returns {Promise<AiModelRow | null>}
 */
async function findActiveModel(modelKey, generationType) {
  const { rows } = await pool.query(
    `SELECT
       m.id,
       m.model_key,
       m.display_name,
       m.generation_type,
       m.credit_cost,
       m.configuration,
       p.code AS provider_code,
       p.name AS provider_name
     FROM ai_models m
     JOIN ai_providers p ON p.id = m.provider_id
     WHERE m.is_active = TRUE
       AND p.is_active = TRUE
       AND m.generation_type = $2
       AND m.model_key = $1
     LIMIT 1`,
    [modelKey, generationType],
  );
  return rows[0] ?? null;
}

/**
 * Fallback when DB seed has not been applied yet.
 * @returns {AiModelRow}
 */
function defaultFluxKleinModel() {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    model_key: FLUX_KLEIN_4B.modelKey,
    display_name: FLUX_KLEIN_4B.displayName,
    generation_type: "IMAGE",
    credit_cost: 5,
    configuration: {
      width: FLUX_KLEIN_4B.width,
      height: FLUX_KLEIN_4B.height,
      defaultSteps: FLUX_KLEIN_4B.defaultSteps,
      credential: FLUX_KLEIN_4B.credential,
    },
    provider_code: FLUX_KLEIN_4B.providerCode,
    provider_name: "NVIDIA NIM",
  };
}

function defaultFlux3ImageKleinModel() {
  return {
    id: "00000000-0000-4000-8000-000000000009",
    model_key: FLUX_3_IMAGE_KLEIN.modelKey,
    display_name: FLUX_3_IMAGE_KLEIN.displayName,
    generation_type: "IMAGE",
    credit_cost: 8,
    configuration: {
      width: FLUX_3_IMAGE_KLEIN.width,
      height: FLUX_3_IMAGE_KLEIN.height,
      defaultSteps: FLUX_3_IMAGE_KLEIN.defaultSteps,
      defaultCfgScale: FLUX_3_IMAGE_KLEIN.defaultCfgScale,
      credential: FLUX_3_IMAGE_KLEIN.credential,
      mode: FLUX_3_IMAGE_KLEIN.mode,
    },
    provider_code: FLUX_3_IMAGE_KLEIN.providerCode,
    provider_name: "NVIDIA NIM",
  };
}

function defaultQwenImageModel() {
  return {
    id: "00000000-0000-4000-8000-000000000002",
    model_key: QWEN_IMAGE.modelKey,
    display_name: QWEN_IMAGE.displayName,
    generation_type: "IMAGE",
    credit_cost: 6,
    configuration: {
      width: QWEN_IMAGE.width,
      height: QWEN_IMAGE.height,
      defaultSteps: QWEN_IMAGE.defaultSteps,
      credential: QWEN_IMAGE.credential,
    },
    provider_code: QWEN_IMAGE.providerCode,
    provider_name: "NVIDIA NIM",
  };
}

function defaultQwenImageEditNvpcbModel() {
  return {
    id: "00000000-0000-4000-8000-000000000004",
    model_key: QWEN_IMAGE_EDIT_NVPCB.modelKey,
    display_name: QWEN_IMAGE_EDIT_NVPCB.displayName,
    generation_type: "IMAGE",
    credit_cost: 8,
    configuration: {
      width: QWEN_IMAGE_EDIT_NVPCB.width,
      height: QWEN_IMAGE_EDIT_NVPCB.height,
      defaultSteps: QWEN_IMAGE_EDIT_NVPCB.defaultSteps,
      defaultCfgScale: QWEN_IMAGE_EDIT_NVPCB.defaultCfgScale,
      credential: QWEN_IMAGE_EDIT_NVPCB.credential,
      requiresSourceImage: true,
    },
    provider_code: QWEN_IMAGE_EDIT_NVPCB.providerCode,
    provider_name: "NVIDIA NIM",
  };
}

function defaultStableDiffusion35LargeModel() {
  return {
    id: "00000000-0000-4000-8000-000000000003",
    model_key: STABLE_DIFFUSION_35_LARGE.modelKey,
    display_name: STABLE_DIFFUSION_35_LARGE.displayName,
    generation_type: "IMAGE",
    credit_cost: 7,
    configuration: {
      width: STABLE_DIFFUSION_35_LARGE.width,
      height: STABLE_DIFFUSION_35_LARGE.height,
      defaultSteps: STABLE_DIFFUSION_35_LARGE.defaultSteps,
      credential: STABLE_DIFFUSION_35_LARGE.credential,
      mode: STABLE_DIFFUSION_35_LARGE.mode,
    },
    provider_code: STABLE_DIFFUSION_35_LARGE.providerCode,
    provider_name: "NVIDIA NIM",
  };
}

function defaultImageModels() {
  return [
    defaultCloudinaryFluxFlashModel(),
    defaultFluxKleinModel(),
    defaultFlux3ImageKleinModel(),
    defaultQwenImageModel(),
    defaultQwenImageEditNvpcbModel(),
    defaultStableDiffusion35LargeModel(),
  ];
}

function defaultCloudinaryFluxFlashModel() {
  return {
    id: CLOUDINARY_FLUX_FLASH.fallbackModelId,
    model_key: CLOUDINARY_FLUX_FLASH.modelKey,
    display_name: CLOUDINARY_FLUX_FLASH.displayName,
    generation_type: "IMAGE",
    credit_cost: CLOUDINARY_FLUX_FLASH.creditCost,
    configuration: { credential: "server" },
    provider_code: CLOUDINARY_FLUX_FLASH.providerCode,
    provider_name: CLOUDINARY_FLUX_FLASH.providerName,
  };
}

function defaultAgnesVideoModel() {
  return {
    id: AGNES_VIDEO_25.fallbackModelId,
    model_key: AGNES_VIDEO_25.modelKey,
    display_name: AGNES_VIDEO_25.displayName,
    generation_type: "VIDEO",
    credit_cost: AGNES_VIDEO_25.creditsPerSecond["720P"],
    configuration: {
      defaultMode: AGNES_VIDEO_25.defaultMode,
      defaultSeconds: AGNES_VIDEO_25.defaultSeconds,
      defaultSize: AGNES_VIDEO_25.defaultSize,
      defaultAspectRatio: AGNES_VIDEO_25.defaultAspectRatio,
      minSeconds: AGNES_VIDEO_25.minSeconds,
      maxSeconds: AGNES_VIDEO_25.maxSeconds,
      modes: AGNES_VIDEO_25.modes,
      sizes: AGNES_VIDEO_25.sizes,
      aspectRatios: AGNES_VIDEO_25.aspectRatios,
      creditsPerSecond: AGNES_VIDEO_25.creditsPerSecond,
    },
    provider_code: AGNES_VIDEO_25.providerCode,
    provider_name: AGNES_VIDEO_25.providerName,
  };
}

function defaultVideoModels() {
  return [defaultAgnesVideoModel()];
}

/**
 * @param {string} modelKey
 * @param {number} index
 * @returns {AiModelRow}
 */
function defaultChatModelRow(modelKey, index) {
  const suffix = String(index + 1).padStart(12, "0");
  return {
    id: `00000000-0000-4000-8001-${suffix}`,
    model_key: modelKey,
    display_name: modelKey.includes("/") ? modelKey.split("/").slice(1).join("/") : modelKey,
    generation_type: "CHAT",
    credit_cost: 1,
    configuration: { credential: "orchestrator" },
    provider_code: "NVIDIA_NIM",
    provider_name: "NVIDIA NIM",
  };
}

async function defaultChatModelsFromCatalog() {
  const { listCatalogChatModels } = require("./modelSelector");
  try {
    const keys = await listCatalogChatModels();
    return keys.map((modelKey, index) => defaultChatModelRow(modelKey, index));
  } catch {
    return [];
  }
}

module.exports = {
  listActiveModelsByType,
  findActiveModel,
  defaultFluxKleinModel,
  defaultFlux3ImageKleinModel,
  defaultQwenImageModel,
  defaultQwenImageEditNvpcbModel,
  defaultStableDiffusion35LargeModel,
  defaultImageModels,
  defaultCloudinaryFluxFlashModel,
  defaultAgnesVideoModel,
  defaultVideoModels,
  defaultChatModelsFromCatalog,
  defaultChatModelRow,
};
