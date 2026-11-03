const { HttpError } = require("../../../lib/errors");
const { chatCompletionStream } = require("../orchestrator/nvidiaIntegrateClient");
const {
  resolvePersistenceScope,
  createGeneration,
  completeGeneration,
  failGeneration,
  insertUsageLog,
} = require("../generations/generationRepository");
const { NEMOTRON_OMNI, buildOmniMessages } = require("./omniMedia");
const { lastUserPrompt } = require("./studioMessages");

/**
 * Understand images and speech with Nemotron 3 Nano Omni.
 * @param {object} ctx
 * @param {string} ctx.userId
 * @param {Array<{ role?: string, content?: string, attachments?: unknown[] }>} ctx.messages
 * @param {string | null | undefined} [ctx.conversationId]
 * @param {string | null | undefined} [ctx.projectId]
 * @param {AbortSignal | undefined} [ctx.signal]
 * @param {(delta: string) => void} ctx.onDelta
 */
async function runOmniAgent(ctx) {
  const prompt = lastUserPrompt(ctx.messages) || "Describe the attached image and speech.";
  const started = Date.now();
  const scope = await resolvePersistenceScope(ctx.userId, {
    conversationId: ctx.conversationId ?? null,
    projectId: ctx.projectId ?? null,
  });

  const generation = await createGeneration({
    userId: ctx.userId,
    modelId: null,
    generationType: "CHAT",
    conversationId: scope.conversationId,
    projectId: scope.projectId,
    prompt,
    providerName: "NVIDIA NIM",
    modelName: NEMOTRON_OMNI.modelKey,
    creditsReserved: 1,
    requestParameters: {
      agentRole: "omni",
      messageCount: ctx.messages.length,
      maxTokens: NEMOTRON_OMNI.maxTokens,
      reasoningBudget: NEMOTRON_OMNI.reasoningBudget,
      temperature: NEMOTRON_OMNI.temperature,
      topP: NEMOTRON_OMNI.topP,
    },
  });

  try {
    const messages = buildOmniMessages(ctx.messages);
    const streamResult = await chatCompletionStream({
      model: NEMOTRON_OMNI.modelKey,
      messages,
      thinking: true,
      maxTokens: NEMOTRON_OMNI.maxTokens,
      temperature: NEMOTRON_OMNI.temperature,
      topP: NEMOTRON_OMNI.topP,
      reasoningBudget: NEMOTRON_OMNI.reasoningBudget,
      signal: ctx.signal,
      onDelta: ctx.onDelta,
      userId: ctx.userId,
    });

    let text = streamResult.content.trim();
    if (!text && streamResult.reasoning.trim()) {
      text = streamResult.reasoning.trim();
      ctx.onDelta(text);
    }
    if (!text) {
      throw new HttpError(502, "Nemotron Omni returned an empty response.", "OMNI_EMPTY");
    }

    const durationMs = Date.now() - started;
    const tokensIn = streamResult.usage?.prompt_tokens ?? null;
    const tokensOut = streamResult.usage?.completion_tokens ?? null;

    await completeGeneration(generation.id, {
      creditsUsed: 1,
      responseMetadata: {
        modelKey: NEMOTRON_OMNI.modelKey,
        tokensInput: tokensIn,
        tokensOutput: tokensOut,
        durationMs,
        agentRole: "omni",
      },
    });

    await insertUsageLog({
      userId: ctx.userId,
      generationId: generation.id,
      modelId: null,
      generationType: "CHAT",
      provider: "NVIDIA_NIM",
      model: NEMOTRON_OMNI.modelKey,
      creditsUsed: 1,
      durationMs,
      metadata: { tokensInput: tokensIn, tokensOutput: tokensOut, agentRole: "omni" },
    });

    return {
      agent: "omni",
      status: "completed",
      summary: "Image and speech",
      output: {
        generation: {
          id: generation.id,
          status: "COMPLETED",
          modelKey: NEMOTRON_OMNI.modelKey,
          creditsUsed: 1,
          durationMs,
        },
        content: streamResult.content,
        media: null,
      },
    };
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    await failGeneration(
      generation.id,
      aborted ? "CANCELED" : "OMNI_FAILED",
      aborted ? "Understanding canceled." : err instanceof Error ? err.message : "Image and speech understanding failed.",
      aborted ? "CANCELED" : "FAILED",
    );
    throw err;
  }
}

module.exports = { runOmniAgent };
