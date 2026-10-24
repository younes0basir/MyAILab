const { HttpError } = require("../../../lib/errors");
const { decodeProvidedImage } = require("../../../lib/imagePayload");
const { chatCompletion } = require("../orchestrator/nvidiaIntegrateClient");
const {
  resolvePersistenceScope,
  createGeneration,
  completeGeneration,
  failGeneration,
  insertUsageLog,
} = require("../generations/generationRepository");

function visionModelId() {
  const fromEnv = process.env.NVIDIA_TOOL_VISION_MODEL?.trim();
  if (fromEnv) return fromEnv;
  return "meta/llama-3.2-90b-vision-instruct";
}

/**
 * @param {import("../../../lib/imagePayload").DecodedImage} decoded
 */
function toDataUri(decoded) {
  return `data:${decoded.mimeType};base64,${decoded.buffer.toString("base64")}`;
}

/**
 * @param {object} input
 * @param {string} input.userId
 * @param {string} input.imageBase64
 * @param {string} input.toolId
 * @param {string} [input.question]
 * @param {string | null} [input.conversationId]
 * @param {string | null} [input.projectId]
 */
async function runDescribeImageTool(input) {
  const question =
    typeof input.question === "string" && input.question.trim()
      ? input.question.trim()
      : "Describe this image in clear, useful detail.";

  const decoded = decodeProvidedImage(input.imageBase64);
  const model = visionModelId();
  const started = Date.now();
  const scope = await resolvePersistenceScope(input.userId, {
    conversationId: input.conversationId ?? null,
    projectId: input.projectId ?? null,
  });

  const generation = await createGeneration({
    userId: input.userId,
    modelId: null,
    generationType: "CHAT",
    conversationId: scope.conversationId,
    projectId: scope.projectId,
    prompt: question,
    providerName: "NVIDIA NIM",
    modelName: model,
    creditsReserved: 1,
    requestParameters: {
      toolId: input.toolId,
      visionModel: model,
    },
  });

  try {
    const completion = await chatCompletion({
      userId: input.userId,
      model,
      maxTokens: 1024,
      temperature: 0.3,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: question },
            { type: "image_url", image_url: { url: toDataUri(decoded) } },
          ],
        },
      ],
    });

    const choice = completion?.choices?.[0];
    const content = choice?.message?.content;
    const text =
      typeof content === "string"
        ? content.trim()
        : Array.isArray(content)
          ? content
              .map((part) => (part && typeof part === "object" && "text" in part ? String(part.text) : ""))
              .join("")
              .trim()
          : "";
    if (!text) {
      throw new HttpError(502, "Vision model returned an empty response.", "VISION_EMPTY");
    }

    const usage = completion?.usage;
    const durationMs = Date.now() - started;
    const creditsUsed = 1;

    await completeGeneration(generation.id, {
      creditsUsed,
      responseMetadata: {
        durationMs,
        promptTokens: usage?.prompt_tokens,
        completionTokens: usage?.completion_tokens,
        textPreview: text.slice(0, 500),
      },
    });
    await insertUsageLog({
      userId: input.userId,
      generationId: generation.id,
      modelId: null,
      generationType: "CHAT",
      provider: "NVIDIA NIM",
      model,
      creditsUsed,
      durationMs,
      metadata: { toolId: input.toolId },
    });

    return {
      toolId: input.toolId,
      kind: "chat",
      generation: {
        id: generation.id,
        status: "COMPLETED",
        modelName: model,
        provider: "NVIDIA NIM",
        creditsUsed,
        durationMs,
      },
      text,
    };
  } catch (err) {
    const code = err instanceof HttpError ? err.code || "GENERATION_FAILED" : "GENERATION_FAILED";
    const message = err instanceof Error ? err.message : "Image description failed.";
    await failGeneration(generation.id, code, message);
    throw err;
  }
}

module.exports = { runDescribeImageTool };
