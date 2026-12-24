const { HttpError } = require("../../../lib/errors");
const { completionOptionsForModel } = require("../models/nimModelPresets");
const {
  STUDIO_NATIVE_OPENAI_TOOLS,
  MAX_TOOL_ROUNDS,
  executeStudioNativeToolCall,
} = require("./studioNativeTools");
const { chatCompletion, chatCompletionStream } = require("./nvidiaIntegrateClient");

/**
 * @typedef {object} NativeToolChatResult
 * @property {string} content
 * @property {string} reasoning
 * @property {object | null} media
 * @property {object | undefined} usage
 */

/**
 * @param {object} input
 * @param {string} input.model
 * @param {Array<Record<string, unknown>>} input.messages
 * @param {string} input.userId
 * @param {string | null | undefined} [input.conversationId]
 * @param {string | null | undefined} [input.projectId]
 * @param {AbortSignal | undefined} [input.signal]
 * @param {(delta: string) => void} input.onDelta
 * @returns {Promise<NativeToolChatResult>}
 */
async function runNativeToolChatLoop(input) {
  const preset = completionOptionsForModel(input.model);
  /** @type {Array<Record<string, unknown>>} */
  let messages = [...input.messages];
  /** @type {object | null} */
  let lastMedia = null;
  /** @type {object | undefined} */
  let usage;

  const toolCtx = {
    userId: input.userId,
    conversationId: input.conversationId,
    projectId: input.projectId,
    signal: input.signal,
  };

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const payload = await chatCompletion({
      model: input.model,
      messages,
      tools: STUDIO_NATIVE_OPENAI_TOOLS,
      toolChoice: "auto",
      signal: input.signal,
      userId: input.userId,
      maxTokens: preset.maxTokens,
      temperature: preset.temperature,
      topP: preset.topP,
      reasoningEffort: preset.reasoningEffort,
      thinking: preset.thinking,
      includeThinkingKwargs: preset.includeThinkingKwargs,
    });

    if (payload.usage && typeof payload.usage === "object") {
      usage = payload.usage;
    }

    const message = payload?.choices?.[0]?.message;
    if (!message || typeof message !== "object") {
      throw new HttpError(502, "NVIDIA returned no assistant message.");
    }

    const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
    if (toolCalls.length === 0) {
      const text = typeof message.content === "string" ? message.content : "";
      const reasoning =
        typeof message.reasoning_content === "string" ? message.reasoning_content : "";

      if (text) {
        input.onDelta(text);
        return { content: text, reasoning, media: lastMedia, usage };
      }

      const streamResult = await chatCompletionStream({
        model: input.model,
        messages,
        tools: STUDIO_NATIVE_OPENAI_TOOLS,
        toolChoice: "auto",
        signal: input.signal,
        userId: input.userId,
        onDelta: input.onDelta,
        maxTokens: preset.maxTokens,
        temperature: preset.temperature,
        topP: preset.topP,
        reasoningEffort: preset.reasoningEffort,
        thinking: preset.thinking,
        includeThinkingKwargs: preset.includeThinkingKwargs,
      });
      if (streamResult.usage) usage = streamResult.usage;
      return {
        content: streamResult.content,
        reasoning: streamResult.reasoning,
        media: lastMedia,
        usage,
      };
    }

    messages.push(message);

    for (const toolCall of toolCalls) {
      const executed = await executeStudioNativeToolCall(toolCtx, toolCall);
      if (executed.media) lastMedia = executed.media;
      const toolCallId = typeof toolCall.id === "string" ? toolCall.id : "";
      if (!toolCallId) continue;
      messages.push({
        role: "tool",
        tool_call_id: toolCallId,
        content: executed.content,
      });
    }
  }

  throw new HttpError(
    502,
    `Tool loop exceeded ${MAX_TOOL_ROUNDS} rounds.`,
    "NATIVE_TOOL_LOOP_LIMIT",
  );
}

module.exports = { runNativeToolChatLoop };
