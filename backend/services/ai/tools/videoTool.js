const { AGNES_VIDEO_25 } = require("../../../config/agnes");
const { generateVideo } = require("../generations/videoGenerationService");
const { videoCaption } = require("../agents/studioMessages");

/**
 * @param {object} input
 * @param {string} input.userId
 * @param {string} input.prompt
 * @param {string | null | undefined} [input.conversationId]
 * @param {string | null | undefined} [input.projectId]
 * @param {AbortSignal | undefined} [input.signal]
 * @param {(delta: string) => void} [input.onDelta]
 */
async function runVideoTool(input) {
  const prompt = input.prompt.trim();
  const result = await generateVideo({
    userId: input.userId,
    body: {
      prompt,
      conversationId: input.conversationId ?? null,
      projectId: input.projectId ?? null,
    },
    signal: input.signal,
  });

  const video = result.video;
  const seconds = Number(video.seconds) || Number(video.durationSeconds) || Number(AGNES_VIDEO_25.defaultSeconds);
  const aspect = video.aspectRatio || AGNES_VIDEO_25.defaultAspectRatio;
  const caption = videoCaption(
    video.prompt || prompt,
    result.generation.modelName || AGNES_VIDEO_25.displayName,
    seconds,
    aspect,
  );
  input.onDelta?.(caption);

  return {
    generation: result.generation,
    content: caption,
    media: {
      kind: "video",
      prompt: video.prompt || prompt,
      aspect,
      seed: video.seed ?? 0,
      duration: seconds,
      url: video.url,
    },
  };
}

module.exports = { runVideoTool };
