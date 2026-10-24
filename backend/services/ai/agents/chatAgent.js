const { runChatTool } = require("../tools/chatTool");

/** @typedef {import("./types").AgentResult} AgentResult */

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
async function runChatAgent(ctx) {
  const result = await runChatTool({
    userId: ctx.userId,
    messages: ctx.messages,
    modelKey: ctx.modelKey,
    conversationId: ctx.conversationId,
    projectId: ctx.projectId,
    signal: ctx.signal,
    onDelta: ctx.onDelta,
    role: "chat",
  });
  return {
    agent: "chat",
    status: "completed",
    summary: "Chat",
    output: result,
  };
}

module.exports = { runChatAgent };
