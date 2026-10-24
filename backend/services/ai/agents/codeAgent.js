const { runCodeTool } = require("../tools/codeTool");

/**
 * @param {object} ctx
 * @param {string} ctx.userId
 * @param {Array<{ role?: string, content?: string, attachments?: unknown[] }>} ctx.messages
 * @param {string | null | undefined} [ctx.modelKey]
 * @param {string | null | undefined} [ctx.conversationId]
 * @param {string | null | undefined} [ctx.projectId]
 * @param {AbortSignal | undefined} [ctx.signal]
 * @param {(delta: string) => void} ctx.onDelta
 */
async function runCodeAgent(ctx) {
  const result = await runCodeTool({
    userId: ctx.userId,
    messages: ctx.messages,
    modelKey: ctx.modelKey,
    conversationId: ctx.conversationId,
    projectId: ctx.projectId,
    signal: ctx.signal,
    onDelta: ctx.onDelta,
  });
  return {
    agent: "code",
    status: "completed",
    summary: "Code",
    output: result,
  };
}

module.exports = { runCodeAgent };
