const { resolveModelForRole } = require("../models/nimChatCatalog");
const { chatCompletionJson } = require("./nvidiaIntegrateClient");

const ROUTER_SYSTEM_PROMPT = `You route the latest user turn in MyAILab to one agent.
Return JSON only, with no markdown:
{"route":"SIMPLE","agent":"chat","prompt":"","reason":""}

agent is "image" when the user wants a still picture created now. That includes draw, illustrate, paint, render, generate, "create an image", "make a picture", a described scene they want to see, or a follow-up that asks you to produce a picture already described ("create it", "do it", "yes", "generate that", "you create it").
When agent is "image", prompt is a self-contained English description for an image model. Pull the scene from the conversation, including details an earlier message already proposed. Improve clarity. Do not include instructions to the user, and do not mention switching modes.

agent is "video" when the user wants a short video clip created now. That includes "make a video", "animate this", "create a clip", "a few seconds of motion", or a follow-up that asks you to produce a clip already described.
When agent is "video", prompt is a self-contained English description for a video model: subject, motion, light, and length in seconds (4 to 12). Pull details from the conversation.

agent is "code" when they want source code, a script, a component, SQL, or a runnable snippet written now — not a picture or video. prompt is empty.

agent is "chat" when they want an explanation, a written prompt only, advice, or are not asking for a picture, video, or code artifact to be generated now. prompt is empty.

route is always "SIMPLE" — pick exactly one agent. If the user seems to want several deliverables at once, choose the single most salient one and let chat note the rest.`;

/**
 * @param {unknown} value
 * @returns {{ route: "SIMPLE" | "COMPLEX", agent: "chat" | "image" | "video" | "code", prompt: string, reason: string }}
 */
function parseRouteDecision(value) {
  const fallback = { route: "SIMPLE", agent: "chat", prompt: "", reason: "" };
  let record = value;
  if (typeof value === "string") {
    try {
      record = JSON.parse(value);
    } catch {
      const match = value.match(/\{[\s\S]*\}/);
      if (!match) return fallback;
      try {
        record = JSON.parse(match[0]);
      } catch {
        return fallback;
      }
    }
  }
  if (!record || typeof record !== "object") return fallback;

  const route = record.route === "COMPLEX" ? "COMPLEX" : "SIMPLE";
  const reason = typeof record.reason === "string" ? record.reason.trim().slice(0, 240) : "";
  // COMPLEX (multi-step) is not advertised to the model anymore; if it ever
  // appears, fall back to chat until the orchestrator (M3) is implemented.
  if (route === "COMPLEX") {
    return { route, agent: "chat", prompt: "", reason };
  }

  const agent =
    record.agent === "image"
      ? "image"
      : record.agent === "video"
        ? "video"
        : record.agent === "code"
          ? "code"
          : "chat";
  const prompt = (agent === "image" || agent === "video") && typeof record.prompt === "string"
    ? record.prompt.trim().slice(0, 2000)
    : "";
  return { route: "SIMPLE", agent, prompt, reason };
}

/**
 * Build a compact, shared transcript for the router. Includes attachment
 * excerpts on user turns so the router sees the same context the chat agent
 * gets via buildNimMessages.
 * @param {Array<{ role?: string, content?: string, attachments?: Array<{ name?: string, excerpt?: string }> }>} messages
 */
function transcript(messages) {
  const lines = [];
  for (const message of messages.slice(-8)) {
    if (!message || (message.role !== "user" && message.role !== "assistant")) continue;
    let content = typeof message.content === "string" ? message.content.trim().slice(0, 800) : "";
    if (message.role === "user" && Array.isArray(message.attachments) && message.attachments.length > 0) {
      const refs = message.attachments
        .map((file) => {
          const name = typeof file.name === "string" ? file.name : "file";
          const excerpt = typeof file.excerpt === "string" ? file.excerpt.trim().slice(0, 400) : "";
          return excerpt ? `[${name}]\n${excerpt}` : `[${name}]`;
        })
        .join("\n\n");
      content = `${refs}\n\n${content}`.trim();
    }
    if (!content) continue;
    lines.push(`${message.role}: ${content}`);
  }
  return lines.join("\n\n");
}

/**
 * Classify the latest turn. Failures stay on chat so a router outage does not block conversation.
 * @param {Array<{ role?: string, content?: string, attachments?: Array<{ name?: string, excerpt?: string }> }>} messages
 * @param {AbortSignal | undefined} signal
 */
async function routeStudioTurn(messages, signal, userId) {
  const history = transcript(messages);
  if (!history) {
    return { route: "SIMPLE", agent: "chat", prompt: "", reason: "" };
  }

  try {
    const model = await resolveModelForRole("router");
    const raw = await chatCompletionJson({
      model,
      temperature: 0,
      maxTokens: 500,
      signal,
      userId: userId ?? null,
      messages: [
        { role: "system", content: ROUTER_SYSTEM_PROMPT },
        { role: "user", content: history },
      ],
    });
    const decision = parseRouteDecision(raw);
    console.log(`[router] ${decision.route} ${decision.agent}${decision.reason ? ` — ${decision.reason}` : ""}`);
    return decision;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    const message = err instanceof Error ? err.message : "Router failed.";
    console.warn(`[router] Falling back to chat: ${message}`);
    return { route: "SIMPLE", agent: "chat", prompt: "", reason: "" };
  }
}

module.exports = {
  parseRouteDecision,
  routeStudioTurn,
  ROUTER_SYSTEM_PROMPT,
};
