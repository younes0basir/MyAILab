const { HttpError } = require("../../../lib/errors");
const { chatCompletionStream } = require("../orchestrator/nvidiaIntegrateClient");
const {
  selectChatCompletionModel,
  resolveRegistryModel,
} = require("../models/modelSelector");
const {
  resolvePersistenceScope,
  createGeneration,
  completeGeneration,
  failGeneration,
  insertUsageLog,
} = require("../generations/generationRepository");
const {
  buildNimMessages,
  buildGlimmerMessages,
  lastUserPrompt,
  STUDIO_SYSTEM_PROMPT,
  GLIMMER_SYSTEM_PROMPT,
  CODE_SYSTEM_PROMPT,
} = require("../agents/studioMessages");
const {
  isNativeToolCallingModel,
  isMuseGlimmer,
  completionOptionsForModel,
} = require("../models/nimModelPresets");
const { latestTurnHasImageMedia } = require("../agents/omniMedia");
const { runNativeToolChatLoop } = require("../orchestrator/nativeToolChatLoop");

/**
 * @param {object} input
 * @param {string} input.userId
 * @param {Array<{ role?: string, content?: string, attachments?: unknown[] }>} input.messages
 * @param {string | null | undefined} [input.modelKey]
 * @param {string | null | undefined} [input.conversationId]
 * @param {string | null | undefined} [input.projectId]
 * @param {AbortSignal | undefined} [input.signal]
 * @param {(delta: string) => void} input.onDelta
 * @param {"chat" | "code"} [input.role]
 */
async function runChatTool(input) {
  const role = input.role === "code" ? "code" : "chat";
  const prompt = lastUserPrompt(input.messages);
  if (!prompt) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }

  const modelKey = await selectChatCompletionModel({
    modelKey: input.modelKey,
    role,
  });
  const model = await resolveRegistryModel(modelKey, "CHAT");
  const modelId = model.persistedModelId ?? null;
  const started = Date.now();
  const scope = await resolvePersistenceScope(input.userId, {
    conversationId: input.conversationId ?? null,
    projectId: input.projectId ?? null,
  });

  const generation = await createGeneration({
    userId: input.userId,
    modelId,
    generationType: role === "code" ? "CODE" : "CHAT",
    conversationId: scope.conversationId,
    projectId: scope.projectId,
    prompt,
    providerName: model.provider_name,
    modelName: model.model_key,
    creditsReserved: model.credit_cost,
    requestParameters: {
      messageCount: input.messages.length,
      agentRole: role,
      nativeTools: isNativeToolCallingModel(modelKey),
      museGlimmer: isMuseGlimmer(modelKey),
    },
  });

  try {
    const nativeTools = role === "chat" && isNativeToolCallingModel(modelKey);
    const systemPrompt = role === "code"
      ? CODE_SYSTEM_PROMPT
      : nativeTools
        ? GLIMMER_SYSTEM_PROMPT
        : STUDIO_SYSTEM_PROMPT;
    let nimMessages;
    try {
      nimMessages = nativeTools && latestTurnHasImageMedia(input.messages)
        ? buildGlimmerMessages(input.messages, systemPrompt)
        : buildNimMessages(input.messages, systemPrompt);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Invalid messages.";
      throw new HttpError(400, message, "VALIDATION_ERROR");
    }

    const preset = completionOptionsForModel(modelKey);
    /** @type {{ content: string, reasoning?: string, usage?: object, media?: object | null }} */
    let streamResult;

    if (nativeTools) {
      const loopResult = await runNativeToolChatLoop({
        model: modelKey,
        messages: nimMessages,
        userId: input.userId,
        conversationId: input.conversationId,
        projectId: input.projectId,
        signal: input.signal,
        onDelta: input.onDelta,
      });
      streamResult = {
        content: loopResult.content,
        reasoning: loopResult.reasoning,
        usage: loopResult.usage,
        media: loopResult.media,
      };
    } else {
      streamResult = await chatCompletionStream({
        model: modelKey,
        messages: nimMessages,
        signal: input.signal,
        onDelta: input.onDelta,
        userId: input.userId,
        maxTokens: preset.maxTokens,
        temperature: preset.temperature,
        topP: preset.topP,
        reasoningEffort: preset.reasoningEffort,
        thinking: preset.thinking,
        includeThinkingKwargs: preset.includeThinkingKwargs,
      });
    }

    const durationMs = Date.now() - started;
    const tokensIn = streamResult.usage?.prompt_tokens ?? null;
    const tokensOut = streamResult.usage?.completion_tokens ?? null;

    await completeGeneration(generation.id, {
      creditsUsed: model.credit_cost,
      responseMetadata: {
        modelKey,
        tokensInput: tokensIn,
        tokensOutput: tokensOut,
        durationMs,
        agentRole: role,
      },
    });

    await insertUsageLog({
      userId: input.userId,
      generationId: generation.id,
      modelId,
      generationType: role === "code" ? "CODE" : "CHAT",
      provider: model.provider_code,
      model: model.model_key,
      creditsUsed: model.credit_cost,
      durationMs,
      metadata: { tokensInput: tokensIn, tokensOutput: tokensOut },
    });

    return {
      generation: {
        id: generation.id,
        status: "COMPLETED",
        modelKey,
        creditsUsed: model.credit_cost,
        durationMs,
      },
      content: streamResult.content,
      media: streamResult.media ?? null,
    };
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    await failGeneration(
      generation.id,
      aborted ? "CANCELED" : "CHAT_FAILED",
      aborted ? "Chat canceled." : err instanceof Error ? err.message : "Chat failed.",
      aborted ? "CANCELED" : "FAILED",
    );
    throw err;
  }
}

module.exports = { runChatTool };
