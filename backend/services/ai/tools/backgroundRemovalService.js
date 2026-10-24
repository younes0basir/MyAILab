const { HttpError } = require("../../../lib/errors");
const { decodeProvidedImage } = require("../../../lib/imagePayload");
const { uploadGeneratedImage } = require("../../storage/cloudinaryAssetService");
const {
  resolvePersistenceScope,
  createGeneration,
  completeGeneration,
  failGeneration,
  insertAsset,
  insertUsageLog,
} = require("../generations/generationRepository");

/**
 * @param {string} imageBase64
 */
async function removeBackgroundFromBase64(imageBase64) {
  let removeBackground;
  try {
    ({ removeBackground } = require("@imgly/background-removal-node"));
  } catch {
    throw new HttpError(
      503,
      "Background removal is not installed on the server. Run npm install @imgly/background-removal-node in backend/.",
      "REMBG_NOT_INSTALLED",
    );
  }

  const decoded = decodeProvidedImage(imageBase64);
  const inputBlob = new Blob([decoded.buffer], { type: decoded.mimeType });
  const outputBlob = await removeBackground(inputBlob);
  const arrayBuffer = await outputBlob.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.length === 0) {
    throw new HttpError(502, "Background removal returned an empty image.", "REMBG_FAILED");
  }
  return { buffer, mimeType: "image/png" };
}

/**
 * @param {object} input
 * @param {string} input.userId
 * @param {string} input.imageBase64
 * @param {string} input.toolId
 * @param {string | null} [input.conversationId]
 * @param {string | null} [input.projectId]
 */
async function runBackgroundRemovalTool(input) {
  const started = Date.now();
  const scope = await resolvePersistenceScope(input.userId, {
    conversationId: input.conversationId ?? null,
    projectId: input.projectId ?? null,
  });

  const generation = await createGeneration({
    userId: input.userId,
    modelId: null,
    generationType: "IMAGE",
    conversationId: scope.conversationId,
    projectId: scope.projectId,
    prompt: "Background removal",
    providerName: "Self-host (rembg)",
    modelName: "rembg",
    creditsReserved: 0,
    requestParameters: {
      toolId: input.toolId,
      engine: "@imgly/background-removal-node",
    },
  });

  try {
    const { buffer, mimeType } = await removeBackgroundFromBase64(input.imageBase64);
    const upload = await uploadGeneratedImage(buffer, {
      userId: input.userId,
      generationId: generation.id,
      mimeType,
    });

    const asset = await insertAsset({
      userId: input.userId,
      projectId: scope.projectId,
      generationId: generation.id,
      name: `rembg-${generation.id.slice(0, 8)}.png`,
      mimeType,
      fileSizeBytes: upload.bytes,
      cloudinaryPublicId: upload.publicId,
      cloudinaryUrl: upload.url,
      cloudinarySecureUrl: upload.secureUrl,
      cloudinaryResourceType: upload.resourceType,
      width: upload.width,
      height: upload.height,
      metadata: { toolId: input.toolId },
    });

    const durationMs = Date.now() - started;
    await completeGeneration(generation.id, {
      creditsUsed: 0,
      responseMetadata: { assetId: asset.id, durationMs },
    });
    await insertUsageLog({
      userId: input.userId,
      generationId: generation.id,
      modelId: null,
      generationType: "IMAGE",
      provider: "Self-host (rembg)",
      model: "rembg",
      creditsUsed: 0,
      durationMs,
      metadata: { assetId: asset.id, toolId: input.toolId },
    });

    return {
      generation: {
        id: generation.id,
        status: "COMPLETED",
        modelKey: "rembg",
        modelName: "Background removal",
        provider: "Self-host (rembg)",
        creditsUsed: 0,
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
        prompt: "Background removal",
      },
    };
  } catch (err) {
    const code = err instanceof HttpError ? err.code || "GENERATION_FAILED" : "GENERATION_FAILED";
    const message = err instanceof Error ? err.message : "Background removal failed.";
    await failGeneration(generation.id, code, message);
    throw err;
  }
}

module.exports = { runBackgroundRemovalTool };
