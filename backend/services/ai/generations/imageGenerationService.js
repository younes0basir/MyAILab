const { HttpError } = require("../../../lib/errors");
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

module.exports = { generateImageFromText };
