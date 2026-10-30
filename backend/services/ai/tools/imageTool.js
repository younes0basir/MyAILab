const { FLUX_3_IMAGE_KLEIN } = require("../../../config/nvidia");
const { generateImageFromText } = require("../generations/imageGenerationService");
const { imageCaption } = require("../agents/studioMessages");

/**
 * @param {object} input
 * @param {string} input.userId
 * @param {string} input.prompt
 * @param {string | null | undefined} [input.conversationId]
 * @param {string | null | undefined} [input.projectId]
 * @param {string} [input.modelKey]
 * @param {(delta: string) => void} [input.onDelta]
 */
async function runImageTool(input) {
  const prompt = input.prompt.trim();
  const result = await generateImageFromText({
    userId: input.userId,
    prompt,
    modelKey: input.modelKey || FLUX_3_IMAGE_KLEIN.modelKey,
    conversationId: input.conversationId ?? null,
    projectId: input.projectId ?? null,
  });

  const width = result.image.width || FLUX_3_IMAGE_KLEIN.width;
  const height = result.image.height || FLUX_3_IMAGE_KLEIN.height;
  const caption = imageCaption(
    result.image.prompt || prompt,
    result.generation.modelName || FLUX_3_IMAGE_KLEIN.displayName,
    width,
    height,
  );
  input.onDelta?.(caption);

  return {
    generation: result.generation,
    content: caption,
    media: {
      kind: "image",
      prompt: result.image.prompt || prompt,
      aspect: "1:1",
      seed: result.image.seed ?? 0,
      url: result.image.url,
      duration: 0,
    },
  };
}

module.exports = { runImageTool };
