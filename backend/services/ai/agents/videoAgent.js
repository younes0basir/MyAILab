const { runVideoTool } = require("../tools/videoTool");
const { lastUserPrompt } = require("./studioMessages");

/**
 * @param {object} ctx
 * @param {string} ctx.userId
 * @param {Array<{ role?: string, content?: string }>} ctx.messages
 * @param {string} ctx.videoPrompt
 * @param {string | null | undefined} [ctx.conversationId]
 * @param {string | null | undefined} [ctx.projectId]
 * @param {AbortSignal | undefined} [ctx.signal]
 * @param {(delta: string) => void} [ctx.onDelta]
 */
async function runVideoAgent(ctx) {
  const prompt = ctx.videoPrompt.trim() || lastUserPrompt(ctx.messages);
  const result = await runVideoTool({
    userId: ctx.userId,
    prompt,
    conversationId: ctx.conversationId,
    projectId: ctx.projectId,
    signal: ctx.signal,
    onDelta: ctx.onDelta,
  });
  return {
    agent: "video",
    status: "completed",
    summary: "Video",
    output: result,
  };
}

module.exports = { runVideoAgent };
