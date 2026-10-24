const { runImageTool } = require("../tools/imageTool");
const { lastUserPrompt } = require("./studioMessages");

/**
 * @param {object} ctx
 * @param {string} ctx.userId
 * @param {Array<{ role?: string, content?: string }>} ctx.messages
 * @param {string} ctx.imagePrompt
 * @param {string | null | undefined} [ctx.conversationId]
 * @param {string | null | undefined} [ctx.projectId]
 * @param {(delta: string) => void} [ctx.onDelta]
 */
async function runImageAgent(ctx) {
  const prompt = ctx.imagePrompt.trim() || lastUserPrompt(ctx.messages);
  const result = await runImageTool({
    userId: ctx.userId,
    prompt,
    conversationId: ctx.conversationId,
    projectId: ctx.projectId,
    onDelta: ctx.onDelta,
  });
  return {
    agent: "image",
    status: "completed",
    summary: "Image",
    output: result,
  };
}

module.exports = { runImageAgent };
