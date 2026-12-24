const { HttpError } = require("../../../lib/errors");
const { routeStudioTurn } = require("../orchestrator/router");
const { lastUserPrompt } = require("./studioMessages");
const { runChatAgent } = require("./chatAgent");
const { runCodeAgent } = require("./codeAgent");
const { runImageAgent } = require("./imageAgent");
const { runOmniAgent } = require("./omniAgent");
const {
  latestTurnHasOmniMedia,
  latestTurnHasAudioMedia,
  latestTurnHasImageMedia,
} = require("./omniMedia");
const { isNativeToolCallingModel, isMuseGlimmer } = require("../models/nimModelPresets");
const { runVideoAgent } = require("./videoAgent");

/** @typedef {"chat" | "image" | "video" | "code" | "omni"} StudioAgentId */

/**
 * @param {unknown} body
 * @returns {Array<{ role?: string, content?: string, attachments?: unknown[] }>}
 */
function normalizeMessages(body) {
  if (Array.isArray(body.messages) && body.messages.length > 0) {
    return body.messages;
  }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const history = Array.isArray(body.history) ? body.history : [];
  if (message) {
    return [...history, { role: "user", content: message }];
  }
  throw new HttpError(400, "message or messages is required.", "VALIDATION_ERROR");
}

/**
 * @param {string | undefined} modeHint
 * @param {Array<{ role?: string, content?: string }>} messages
 * @returns {Promise<{ route: "SIMPLE" | "COMPLEX", agent: StudioAgentId, prompt: string, reason: string }>}
 */
async function resolveRouting(modeHint, messages, signal, userId) {
  const prompt = lastUserPrompt(messages);
  if (modeHint === "image") {
    return { route: "SIMPLE", agent: "image", prompt, reason: "modeHint" };
  }
  if (modeHint === "video") {
    return { route: "SIMPLE", agent: "video", prompt, reason: "modeHint" };
  }
  if (modeHint === "code") {
    return { route: "SIMPLE", agent: "code", prompt: "", reason: "modeHint" };
  }
  if (modeHint === "chat") {
    return { route: "SIMPLE", agent: "chat", prompt: "", reason: "modeHint" };
  }
  return routeStudioTurn(messages, signal, userId);
}

/**
 * @param {object} input
 * @param {string} input.userId
 * @param {Array<{ role?: string, content?: string, attachments?: unknown[] }>} input.messages
 * @param {string | null | undefined} [input.modelKey]
 * @param {string | null | undefined} [input.conversationId]
 * @param {string | null | undefined} [input.projectId]
 * @param {string | undefined} [input.modeHint]
 * @param {AbortSignal | undefined} [input.signal]
 * @param {(delta: string) => void} input.onDelta
 * @param {(status: "image" | "video") => void} [input.onStatus]
 * @param {(payload: { route: string, agent: StudioAgentId, reason?: string }) => void} [input.onRoute]
 */
async function streamAgentRun(input) {
  const prompt = lastUserPrompt(input.messages);
  const modelKey = typeof input.modelKey === "string" ? input.modelKey.trim() : "";
  const glimmerVision = isMuseGlimmer(modelKey)
    && latestTurnHasImageMedia(input.messages)
    && !latestTurnHasAudioMedia(input.messages);
  const perceive = input.modeHint !== "image"
    && input.modeHint !== "video"
    && latestTurnHasOmniMedia(input.messages)
    && !glimmerVision;
  if (!prompt && !perceive && !glimmerVision) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }

  if (perceive) {
    input.onRoute?.({
      route: "SIMPLE",
      agent: "omni",
      reason: "image-or-speech",
    });
    const agentResult = await runOmniAgent({
      userId: input.userId,
      messages: input.messages,
      conversationId: input.conversationId,
      projectId: input.projectId,
      signal: input.signal,
      onDelta: input.onDelta,
    });
    return agentResult.output;
  }

  let decision = await resolveRouting(input.modeHint, input.messages, input.signal, input.userId);
  if (isNativeToolCallingModel(modelKey) && (decision.agent === "image" || decision.agent === "video")) {
    decision = {
      route: "SIMPLE",
      agent: "chat",
      prompt: "",
      reason: "native-tool-model",
    };
  }
  if (glimmerVision && decision.agent !== "code") {
    decision = {
      route: "SIMPLE",
      agent: "chat",
      prompt: "",
      reason: "muse-glimmer-vision",
    };
  }
  input.onRoute?.({
    route: decision.route,
    agent: decision.agent,
    reason: decision.reason || undefined,
  });

  if (decision.route === "COMPLEX") {
    return runChatAgent({
      userId: input.userId,
      messages: input.messages,
      modelKey: input.modelKey,
      conversationId: input.conversationId,
      projectId: input.projectId,
      signal: input.signal,
      onDelta: input.onDelta,
    }).then((agentResult) => agentResult.output);
  }

  const ctx = {
    userId: input.userId,
    messages: input.messages,
    modelKey: input.modelKey,
    conversationId: input.conversationId,
    projectId: input.projectId,
    signal: input.signal,
    onDelta: input.onDelta,
  };

  if (decision.agent === "image") {
    input.onStatus?.("image");
    const agentResult = await runImageAgent({
      ...ctx,
      imagePrompt: decision.prompt || prompt,
    });
    return agentResult.output;
  }

  if (decision.agent === "video") {
    input.onStatus?.("video");
    const agentResult = await runVideoAgent({
      ...ctx,
      videoPrompt: decision.prompt || prompt,
    });
    return agentResult.output;
  }

  if (decision.agent === "code") {
    const agentResult = await runCodeAgent(ctx);
    return agentResult.output;
  }

  const agentResult = await runChatAgent(ctx);
  return agentResult.output;
}

module.exports = { streamAgentRun, normalizeMessages, resolveRouting };
