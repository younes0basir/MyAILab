const { AGNES_VIDEO_25, creditsForVideo, outputDimensions } = require("../../../config/agnes");
const { HttpError } = require("../../../lib/errors");
const { buildVideoCreateBody, createAndWaitForVideo } = require("../../../providers/agnes");
const { downloadGeneratedVideo } = require("../../../providers/agnes/downloadVideo");
const {
  uploadGeneratedVideoBuffer,
  uploadGeneratedVideoFromUrl,
} = require("../../storage/cloudinaryAssetService");
const { findActiveModel } = require("../models/modelRepository");
const {
  completeGeneration,
  createGeneration,
  failGeneration,
  insertAsset,
  insertUsageLog,
  resolvePersistenceScope,
} = require("./generationRepository");

/**
 * @param {unknown} value
 * @param {string} field
 * @returns {string | null}
 */
function optionalUuid(value, field) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^[0-9a-f-]{36}$/i.test(value.trim())) {
    throw new HttpError(400, `${field} must be a UUID.`, "VALIDATION_ERROR");
  }
  return value.trim();
}

/**
 * @param {string} sourceUrl
 * @param {{ userId: string, generationId: string }} context
 * @param {AbortSignal} [signal]
 */
async function storeVideo(sourceUrl, context, signal) {
  try {
    return await uploadGeneratedVideoFromUrl(sourceUrl, context);
  } catch (uploadError) {
    if (signal?.aborted) throw uploadError;
    const file = await downloadGeneratedVideo(sourceUrl, { signal, userId: context.userId });
    return uploadGeneratedVideoBuffer(file.buffer, context);
  }
}

/**
 * @param {object} input
 * @param {string} input.userId
 * @param {Record<string, unknown>} input.body
 * @param {AbortSignal} [input.signal]
 */
async function generateVideo(input) {
  const body = input.body ?? {};
  const modelKey =
    typeof body.modelKey === "string" && body.modelKey.trim()
      ? body.modelKey.trim()
      : AGNES_VIDEO_25.modelKey;
  if (modelKey !== AGNES_VIDEO_25.modelKey) {
    throw new HttpError(404, "Video model not found.", "MODEL_NOT_FOUND");
  }

  const built = buildVideoCreateBody(body);
  const credits = creditsForVideo(built.size, built.seconds);
  const dimensions = outputDimensions(built.size, built.aspectRatio);

  let model = await findActiveModel(modelKey, "VIDEO");
  if (!model) {
    model = {
      id: AGNES_VIDEO_25.fallbackModelId,
      model_key: AGNES_VIDEO_25.modelKey,
      display_name: AGNES_VIDEO_25.displayName,
      generation_type: "VIDEO",
      credit_cost: credits,
      configuration: {},
      provider_code: AGNES_VIDEO_25.providerCode,
      provider_name: AGNES_VIDEO_25.providerName,
    };
  }
  if (model.provider_code !== "AGNES") {
    throw new HttpError(400, "Only Agnes video models are supported.", "UNSUPPORTED_PROVIDER");
  }

  const modelId = model.id.startsWith("00000000") ? null : model.id;
  const scope = await resolvePersistenceScope(input.userId, {
    conversationId: optionalUuid(body.conversationId, "conversationId"),
    projectId: optionalUuid(body.projectId, "projectId"),
  });

  const generation = await createGeneration({
    userId: input.userId,
    modelId,
    generationType: "VIDEO",
    conversationId: scope.conversationId,
    projectId: scope.projectId,
    prompt: built.prompt,
    providerName: model.provider_name,
    modelName: model.display_name,
    creditsReserved: credits,
    requestParameters: {
      ...(typeof body.toolId === "string" && body.toolId.trim() ? { toolId: body.toolId.trim() } : {}),
      modelKey: model.model_key,
      mode: built.mode,
      seconds: built.seconds,
      size: built.size,
      aspectRatio: built.aspectRatio,
      seed: built.seed,
    },
  });

  const started = Date.now();

  try {
    const result = await createAndWaitForVideo(built.request, {
      signal: input.signal,
      userId: input.userId,
    });
    const upload = await storeVideo(
      result.url,
      { userId: input.userId, generationId: generation.id },
      input.signal,
    );

    const width = upload.width ?? dimensions.width;
    const height = upload.height ?? dimensions.height;
    const durationSeconds = upload.durationSeconds ?? Number(built.seconds);

    const asset = await insertAsset({
      userId: input.userId,
      projectId: scope.projectId,
      generationId: generation.id,
      type: "VIDEO",
      name: `agnes-video-${generation.id.slice(0, 8)}.mp4`,
      mimeType: "video/mp4",
      fileSizeBytes: upload.bytes,
      cloudinaryPublicId: upload.publicId,
      cloudinaryUrl: upload.url,
      cloudinarySecureUrl: upload.secureUrl,
      cloudinaryResourceType: upload.resourceType,
      width,
      height,
      durationSeconds,
      metadata: {
        modelKey: model.model_key,
        mode: built.mode,
        seconds: built.seconds,
        size: built.size,
        aspectRatio: built.aspectRatio,
        seed: built.seed,
        videoId: result.videoId,
        taskId: result.taskId,
      },
    });

    const durationMs = Date.now() - started;
    await completeGeneration(generation.id, {
      creditsUsed: credits,
      responseMetadata: {
        assetId: asset.id,
        videoId: result.videoId,
        taskId: result.taskId,
        durationMs,
        seconds: built.seconds,
        size: built.size,
        aspectRatio: built.aspectRatio,
        mode: built.mode,
      },
    });

    await insertUsageLog({
      userId: input.userId,
      generationId: generation.id,
      modelId,
      generationType: "VIDEO",
      provider: model.provider_name,
      model: model.model_key,
      creditsUsed: credits,
      durationMs,
      metadata: { assetId: asset.id, videoId: result.videoId },
    });

    return {
      generation: {
        id: generation.id,
        status: "COMPLETED",
        modelKey: model.model_key,
        modelName: model.display_name,
        provider: model.provider_name,
        creditsUsed: credits,
        durationMs,
        videoId: result.videoId,
      },
      asset: {
        id: asset.id,
        url: asset.cloudinary_secure_url,
        width: asset.width,
        height: asset.height,
        durationSeconds: asset.duration_seconds,
        mimeType: asset.mime_type,
        fileSizeBytes: asset.file_size_bytes,
      },
      video: {
        url: asset.cloudinary_secure_url,
        width: asset.width,
        height: asset.height,
        durationSeconds: asset.duration_seconds,
        seconds: built.seconds,
        size: built.size,
        aspectRatio: built.aspectRatio,
        mode: built.mode,
        seed: built.seed,
        prompt: built.prompt,
      },
    };
  } catch (err) {
    const canceled = err instanceof HttpError && err.code === "CLIENT_CANCELED";
    const code = err instanceof HttpError ? err.code || "GENERATION_FAILED" : "GENERATION_FAILED";
    const message = err instanceof Error ? err.message : "Video generation failed.";
    await failGeneration(generation.id, code, message, canceled ? "CANCELED" : "FAILED");
    throw err;
  }
}

module.exports = { generateVideo };
