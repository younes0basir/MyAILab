const { streamAgentRun } = require("../agents/agentRunService");
const {
  STUDIO_SYSTEM_PROMPT,
  buildNimMessages,
} = require("../agents/studioMessages");

/**
 * @param {object} input
 * @param {string} input.userId
 * @param {string | null | undefined} input.modelKey
 * @param {Array<{ role?: string, content?: string }>} input.messages
 * @param {string | null | undefined} input.conversationId
 * @param {string | null | undefined} input.projectId
 * @param {AbortSignal | undefined} input.signal
 * @param {(delta: string) => void} input.onDelta
 * @param {(status: "image" | "video") => void} [input.onStatus]
 */
async function streamChatGeneration(input) {
  return streamAgentRun({
    userId: input.userId,
    modelKey: input.modelKey,
    messages: input.messages,
    conversationId: input.conversationId,
    projectId: input.projectId,
    signal: input.signal,
    onDelta: input.onDelta,
    onStatus: input.onStatus,
  });
}

module.exports = { streamChatGeneration, buildNimMessages, STUDIO_SYSTEM_PROMPT };
