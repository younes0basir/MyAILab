const { HttpError } = require("../../../lib/errors");
const { PUTER_IMAGE } = require("../../../config/puter");
const { getImageModelDefinition } = require("../../../config/nvidia");
const {
  generateImageWithModel,
  FLUX_KLEIN_4B,
  QWEN_IMAGE,
  STABLE_DIFFUSION_35_LARGE,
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
 */

/**
 * @param {GenerateImageRequest} input
 */
async function generateImageFromText(input) {
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  if (!prompt) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }

  const modelKey = input.modelKey?.trim() || FLUX_KLEIN_4B.modelKey;
  if (modelKey === PUTER_IMAGE.modelKey) {
    return storePuterImage({ ...input, prompt });
  }

  let model = await findActiveModel(modelKey, "IMAGE");
  const definition = getImageModelDefinition(modelKey);
  const fallbackIds = {
    [FLUX_KLEIN_4B.modelKey]: "00000000-0000-4000-8000-000000000001",
    [QWEN_IMAGE.modelKey]: "00000000-0000-4000-8000-000000000002",
    [STABLE_DIFFUSION_35_LARGE.modelKey]: "00000000-0000-4000-8000-000000000003",
  };
  const fallbackCredits = {
    [FLUX_KLEIN_4B.modelKey]: 5,
    [QWEN_IMAGE.modelKey]: 6,
    [STABLE_DIFFUSION_35_LARGE.modelKey]: 7,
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
  if (!model) {
    throw new HttpError(404, "Image model not found.", "MODEL_NOT_FOUND");
  }
  if (model.provider_code !== "NVIDIA_NIM") {
    throw new HttpError(400, "Only NVIDIA NIM image models are supported.", "UNSUPPORTED_PROVIDER");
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
      steps: input.steps ?? definition?.defaultSteps ?? FLUX_KLEIN_4B.defaultSteps,
      credential: definition?.credential ?? "direct",
    },
  });

  try {
    const nimResult = await generateImageWithModel(modelKey, {
      prompt,
      seed: input.seed,
      steps: input.steps,
    });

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
        modelKey: model.model_key,
      },
    });

    const durationMs = Date.now() - started;

    await completeGeneration(generation.id, {
      creditsUsed: model.credit_cost,
      responseMetadata: {
        seed: nimResult.seed,
        steps: nimResult.steps,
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

const MAX_IMAGE_CHARS = 8 * 1024 * 1024;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

/**
 * @param {Buffer} buffer
 * @returns {string | null}
 */
function detectImageMime(buffer) {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 12
    && buffer.toString("ascii", 0, 4) === "RIFF"
    && buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * @param {string} imageBase64
 */
function decodeProvidedImage(imageBase64) {
  const cleaned = imageBase64.trim().replace(/\s/g, "");
  if (!cleaned) {
    throw new HttpError(400, "Generated image data is required.", "VALIDATION_ERROR");
  }
  if (cleaned.length > MAX_IMAGE_CHARS || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    throw new HttpError(400, "Generated image data is invalid.", "VALIDATION_ERROR");
  }

  const buffer = Buffer.from(cleaned, "base64");
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
    throw new HttpError(413, "Generated image is too large.", "PAYLOAD_TOO_LARGE");
  }

  const mimeType = detectImageMime(buffer);
  if (!mimeType) {
    throw new HttpError(400, "Generated image must be a PNG, JPEG, or WebP file.", "VALIDATION_ERROR");
  }

  return { buffer, mimeType };
}

/**
 * Puter generates in the browser. This stores that file the same way as server-side models.
 * @param {GenerateImageRequest} input
 */
async function storePuterImage(input) {
  const decoded = decodeProvidedImage(typeof input.imageBase64 === "string" ? input.imageBase64 : "");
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
