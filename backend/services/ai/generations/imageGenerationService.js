const { HttpError } = require("../../../lib/errors");
const { decodeProvidedImage } = require("../../../lib/imagePayload");
const { PUTER_IMAGE } = require("../../../config/puter");
const {
  CLOUDINARY_FLUX_FLASH,
  generateCloudinaryFluxFlash,
} = require("../../../providers/cloudinary-image/flux-2-flash");
const { getImageModelDefinition } = require("../../../config/nvidia");
const { openAiImageEdit } = require("../../../providers/nvidia-nim/openAiImageEdit");
const {
  generateImageWithModel,
  FLUX_KLEIN_4B,
  FLUX_3_IMAGE_KLEIN,
  QWEN_IMAGE,
  QWEN_IMAGE_EDIT,
  QWEN_IMAGE_EDIT_NVPCB,
  STABLE_DIFFUSION_35_LARGE,
  FLUX_KONTEXT_EDIT,
  FLUX_KLEIN_EDIT,
  SD35_CONTROL_EDIT,
} = require("../../../providers/nvidia-nim");
const { uploadGeneratedImage } = require("../../storage/cloudinaryAssetService");
const {
  findActiveModel,
} = require("../models/modelRepository");
const {
  resolvePersistenceScope,
  createGeneration,
  completeGeneration,
  failGeneration,
  insertAsset,
  insertUsageLog,
} = require("./generationRepository");

/**
 * @typedef {object} GenerateImageRequest
 * @property {string} userId
 * @property {string} prompt
 * @property {string} [modelKey]
 * @property {number} [seed]
 * @property {number} [steps]
 * @property {string | null} [conversationId]
 * @property {string | null} [projectId]
 * @property {string} [imageBase64]
 * @property {number} [cfgScale]
 * @property {string} [toolId]
 * @property {string[]} [referenceImagesBase64]
 * @property {'canny' | 'depth'} [controlMode]
 * @property {string} [aspectRatio]
 */

/**
 * @param {GenerateImageRequest} input
 */
async function generateImageFromText(input) {
  let modelKey = input.modelKey?.trim() || CLOUDINARY_FLUX_FLASH.modelKey;
  const hasEditSource = typeof input.imageBase64 === "string" && input.imageBase64.trim().length > 0;
  if (modelKey === FLUX_KLEIN_4B.modelKey && hasEditSource) {
    modelKey = FLUX_KLEIN_EDIT.modelKey;
  }
  const definitionEarly = getImageModelDefinition(modelKey);
  let prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  if (!prompt && definitionEarly?.defaultPrompt) {
    prompt = definitionEarly.defaultPrompt;
  }
  if (!prompt) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }

  if (modelKey === PUTER_IMAGE.modelKey) {
    return storePuterImage({ ...input, prompt });
  }

  let model = await findActiveModel(modelKey, "IMAGE");
  const definition = getImageModelDefinition(modelKey);
  const fallbackIds = {
    [FLUX_KLEIN_4B.modelKey]: "00000000-0000-4000-8000-000000000001",
    [FLUX_3_IMAGE_KLEIN.modelKey]: "00000000-0000-4000-8000-000000000009",
    [QWEN_IMAGE.modelKey]: "00000000-0000-4000-8000-000000000002",
    [QWEN_IMAGE_EDIT.modelKey]: "00000000-0000-4000-8000-000000000005",
    [QWEN_IMAGE_EDIT_NVPCB.modelKey]: "00000000-0000-4000-8000-000000000004",
    [STABLE_DIFFUSION_35_LARGE.modelKey]: "00000000-0000-4000-8000-000000000003",
    [FLUX_KONTEXT_EDIT.modelKey]: "00000000-0000-4000-8000-000000000006",
    [FLUX_KLEIN_EDIT.modelKey]: "00000000-0000-4000-8000-000000000007",
    [SD35_CONTROL_EDIT.modelKey]: "00000000-0000-4000-8000-000000000008",
  };
  const fallbackCredits = {
    [FLUX_KLEIN_4B.modelKey]: 5,
    [FLUX_3_IMAGE_KLEIN.modelKey]: 8,
    [QWEN_IMAGE.modelKey]: 6,
    [QWEN_IMAGE_EDIT.modelKey]: 8,
    [QWEN_IMAGE_EDIT_NVPCB.modelKey]: 8,
    [STABLE_DIFFUSION_35_LARGE.modelKey]: 7,
    [FLUX_KONTEXT_EDIT.modelKey]: 8,
    [FLUX_KLEIN_EDIT.modelKey]: 7,
    [SD35_CONTROL_EDIT.modelKey]: 7,
  };

  if (!model && definition) {
    model = {
      id: fallbackIds[definition.modelKey] ?? "00000000-0000-4000-8000-000000000099",
      model_key: definition.modelKey,
      display_name: definition.displayName,
      generation_type: "IMAGE",
      credit_cost: fallbackCredits[definition.modelKey] ?? 5,
      configuration: {
        width: definition.width,
        height: definition.height,
        defaultSteps: definition.defaultSteps,
        credential: definition.credential,
      },
      provider_code: definition.providerCode,
      provider_name: "NVIDIA NIM",
    };
  }
  if (!model && modelKey === CLOUDINARY_FLUX_FLASH.modelKey) {
    model = {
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
  if (!model) {
    throw new HttpError(404, "Image model not found.", "MODEL_NOT_FOUND");
  }
  if (model.provider_code !== "NVIDIA_NIM" && model.provider_code !== CLOUDINARY_FLUX_FLASH.providerCode) {
    throw new HttpError(400, "Image model provider is not supported.", "UNSUPPORTED_PROVIDER");
  }

  const modelId = model.id.startsWith("00000000") ? null : model.id;
  const started = Date.now();

  const scope = await resolvePersistenceScope(input.userId, {
    conversationId: input.conversationId ?? null,
    projectId: input.projectId ?? null,
  });

  const generation = await createGeneration({
    userId: input.userId,
    modelId,
    generationType: "IMAGE",
    conversationId: scope.conversationId,
    projectId: scope.projectId,
    prompt,
    providerName: model.provider_name,
    modelName: model.display_name,
    creditsReserved: model.credit_cost,
    requestParameters: {
      modelKey: model.model_key,
      seed: input.seed ?? 0,
      steps: modelKey === CLOUDINARY_FLUX_FLASH.modelKey
        ? null
        : input.steps ?? definition?.defaultSteps ?? FLUX_3_IMAGE_KLEIN.defaultSteps,
      cfgScale: input.cfgScale ?? definition?.defaultCfgScale,
      credential: modelKey === CLOUDINARY_FLUX_FLASH.modelKey ? "server" : definition?.credential ?? "direct",
      requiresSourceImage: Boolean(definition?.requiresSourceImage),
      ...(input.toolId ? { toolId: input.toolId } : {}),
    },
  });

  try {
    /** @type {Record<string, unknown>} */
    const nimInput = {
      prompt,
      seed: input.seed,
      steps: input.steps,
      cfgScale: input.cfgScale,
      userId: input.userId,
    };
    if (definition?.requiresSourceImage) {
      nimInput.sourceImage = decodeProvidedImage(
        typeof input.imageBase64 === "string" ? input.imageBase64 : "",
      );
    }

    let nimResult;
    if (modelKey === CLOUDINARY_FLUX_FLASH.modelKey) {
      nimResult = await generateCloudinaryFluxFlash(nimInput);
    } else if (definition?.apiKind === "openai_edit") {
      if (!definition.openAiEditModel) {
        throw new HttpError(500, "Edit model is not configured.", "UNSUPPORTED_MODEL");
      }
      /** @type {import("../../../lib/imagePayload").DecodedImage[]} */
      const images = [];
      if (nimInput.sourceImage) {
        images.push(/** @type {import("../../../lib/imagePayload").DecodedImage} */ (nimInput.sourceImage));
      }
      if (Array.isArray(input.referenceImagesBase64)) {
        const maxRefs = definition.maxReferenceImages ?? 8;
        for (const ref of input.referenceImagesBase64.slice(0, maxRefs - 1)) {
          if (typeof ref === "string" && ref.trim()) {
            images.push(decodeProvidedImage(ref));
          }
        }
      }
      if (images.length === 0) {
        throw new HttpError(400, "Source image is required for this edit model.", "VALIDATION_ERROR");
      }
      if (definition.controlModes?.length) {
        const mode = input.controlMode;
        if (!mode || !definition.controlModes.includes(mode)) {
          throw new HttpError(
            400,
            `controlMode must be one of: ${definition.controlModes.join(", ")}.`,
            "VALIDATION_ERROR",
          );
        }
      }
      /** @type {Record<string, string | number>} */
      const extraFields = {};
      if (input.controlMode) extraFields.mode = input.controlMode;
      if (typeof input.aspectRatio === "string" && input.aspectRatio.trim()) {
        extraFields.aspect_ratio = input.aspectRatio.trim();
      }
      nimResult = await openAiImageEdit({
        model: definition.openAiEditModel,
        prompt,
        images,
        extraFields: Object.keys(extraFields).length ? extraFields : undefined,
        userId: input.userId,
        timeoutMs: definition.requestTimeoutMs,
      });
    } else {
      nimResult = await generateImageWithModel(modelKey, nimInput);
    }

    const upload = await uploadGeneratedImage(nimResult.buffer, {
      userId: input.userId,
      generationId: generation.id,
      mimeType: nimResult.mimeType,
    });

    const asset = await insertAsset({
      userId: input.userId,
      projectId: scope.projectId,
      generationId: generation.id,
      name: `${model.model_key.replace(/[^a-z0-9]+/gi, "-")}-${generation.id.slice(0, 8)}.jpg`,
      mimeType: nimResult.mimeType,
      fileSizeBytes: upload.bytes,
      cloudinaryPublicId: upload.publicId,
      cloudinaryUrl: upload.url,
      cloudinarySecureUrl: upload.secureUrl,
      cloudinaryResourceType: upload.resourceType,
      width: upload.width ?? nimResult.width,
      height: upload.height ?? nimResult.height,
      metadata: {
        seed: nimResult.seed,
        steps: nimResult.steps,
        cfgScale: nimResult.cfgScale,
        modelKey: model.model_key,
      },
    });

    const durationMs = Date.now() - started;

    await completeGeneration(generation.id, {
      creditsUsed: model.credit_cost,
      responseMetadata: {
        seed: nimResult.seed,
        steps: nimResult.steps,
        cfgScale: nimResult.cfgScale,
        assetId: asset.id,
        durationMs,
      },
    });

    await insertUsageLog({
      userId: input.userId,
      generationId: generation.id,
      modelId,
      generationType: "IMAGE",
      provider: model.provider_name,
      model: model.model_key,
      creditsUsed: model.credit_cost,
      durationMs,
      metadata: { assetId: asset.id },
    });

    return {
      generation: {
        id: generation.id,
        status: "COMPLETED",
        modelKey: model.model_key,
        modelName: model.display_name,
        provider: model.provider_name,
        creditsUsed: model.credit_cost,
        durationMs,
      },
      asset: {
        id: asset.id,
        url: asset.cloudinary_secure_url,
        width: asset.width,
        height: asset.height,
        mimeType: asset.mime_type,
        fileSizeBytes: asset.file_size_bytes,
      },
      image: {
        url: asset.cloudinary_secure_url,
        width: asset.width,
        height: asset.height,
        seed: nimResult.seed,
        steps: nimResult.steps,
        cfgScale: nimResult.cfgScale,
        prompt,
      },
    };
  } catch (err) {
    const code = err instanceof HttpError ? err.code || "GENERATION_FAILED" : "GENERATION_FAILED";
    const message = err instanceof Error ? err.message : "Image generation failed.";
    await failGeneration(generation.id, code, message);
    throw err;
  }
}

/**
 * Puter generates in the browser. This stores that file the same way as server-side models.
 * @param {GenerateImageRequest} input
 */
async function storePuterImage(input) {
  const cleaned = typeof input.imageBase64 === "string" ? input.imageBase64.trim().replace(/\s/g, "") : "";
  if (!cleaned) {
    throw new HttpError(400, "Generated image data is required.", "VALIDATION_ERROR");
  }
  const decoded = decodeProvidedImage(cleaned);
  let model = await findActiveModel(PUTER_IMAGE.modelKey, "IMAGE");
  if (!model) {
    model = {
      id: null,
      model_key: PUTER_IMAGE.modelKey,
      display_name: PUTER_IMAGE.displayName,
      generation_type: "IMAGE",
      credit_cost: PUTER_IMAGE.creditCost,
      configuration: { client: "puter" },
      provider_code: PUTER_IMAGE.providerCode,
      provider_name: PUTER_IMAGE.providerName,
    };
  }
  if (model.provider_code !== PUTER_IMAGE.providerCode) {
    throw new HttpError(400, "Puter image model is not available.", "UNSUPPORTED_PROVIDER");
  }

  const modelId = model.id && !String(model.id).startsWith("00000000") ? model.id : null;
  const started = Date.now();
  const scope = await resolvePersistenceScope(input.userId, {
    conversationId: input.conversationId ?? null,
    projectId: input.projectId ?? null,
  });

  const generation = await createGeneration({
    userId: input.userId,
    modelId,
    generationType: "IMAGE",
    conversationId: scope.conversationId,
    projectId: scope.projectId,
    prompt: input.prompt,
    providerName: model.provider_name,
    modelName: model.display_name,
    creditsReserved: model.credit_cost,
    requestParameters: {
      modelKey: model.model_key,
      client: "puter",
      ...(input.toolId ? { toolId: input.toolId } : {}),
    },
  });

  try {
    const upload = await uploadGeneratedImage(decoded.buffer, {
      userId: input.userId,
      generationId: generation.id,
      mimeType: decoded.mimeType,
    });

    const asset = await insertAsset({
      userId: input.userId,
      projectId: scope.projectId,
      generationId: generation.id,
      name: `puter-${generation.id.slice(0, 8)}.jpg`,
      mimeType: decoded.mimeType,
      fileSizeBytes: upload.bytes,
      cloudinaryPublicId: upload.publicId,
      cloudinaryUrl: upload.url,
      cloudinarySecureUrl: upload.secureUrl,
      cloudinaryResourceType: upload.resourceType,
      width: upload.width,
      height: upload.height,
      metadata: {
        modelKey: model.model_key,
        client: "puter",
      },
    });

    const durationMs = Date.now() - started;

    await completeGeneration(generation.id, {
      creditsUsed: model.credit_cost,
      responseMetadata: {
        assetId: asset.id,
        durationMs,
      },
    });

    await insertUsageLog({
      userId: input.userId,
      generationId: generation.id,
      modelId,
      generationType: "IMAGE",
      provider: model.provider_name,
      model: model.model_key,
      creditsUsed: model.credit_cost,
      durationMs,
      metadata: { assetId: asset.id },
    });

    return {
      generation: {
        id: generation.id,
        status: "COMPLETED",
        modelKey: model.model_key,
        modelName: model.display_name,
        provider: model.provider_name,
        creditsUsed: model.credit_cost,
        durationMs,
      },
      asset: {
        id: asset.id,
        url: asset.cloudinary_secure_url,
        width: asset.width,
        height: asset.height,
        mimeType: asset.mime_type,
        fileSizeBytes: asset.file_size_bytes,
      },
      image: {
        url: asset.cloudinary_secure_url,
        width: asset.width,
        height: asset.height,
        seed: 0,
        steps: 0,
        prompt: input.prompt,
      },
    };
  } catch (err) {
    const code = err instanceof HttpError ? err.code || "GENERATION_FAILED" : "GENERATION_FAILED";
    const message = err instanceof Error ? err.message : "Image generation failed.";
    await failGeneration(generation.id, code, message);
    throw err;
  }
}

module.exports = { generateImageFromText };
