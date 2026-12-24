const { nvidia } = require("../../../config/env");
const { HttpError } = require("../../../lib/errors");
const { resolveOrchestratorApiKey } = require("../../account/credentialResolver");

function requireOrchestratorKey() {
  if (!nvidia.orchestrator.apiKey) {
    throw new HttpError(
      503,
      "NVIDIA orchestrator API key is not configured. Set Nvidia_API_base in backend/.env.local.",
      "NVIDIA_ORCHESTRATOR_NOT_CONFIGURED",
    );
  }
  return nvidia.orchestrator.apiKey;
}

/**
 * @param {{ userId?: string | null }} [options]
 */
async function orchestratorKeyForRequest(options = {}) {
  const key = await resolveOrchestratorApiKey({ userId: options.userId ?? null });
  if (!key) {
    throw new HttpError(
      503,
      "NVIDIA orchestrator API key is not configured. Add one in Settings → Your API keys, or set Nvidia_API_base on the server.",
      "NVIDIA_ORCHESTRATOR_NOT_CONFIGURED",
    );
  }
  return key;
}

/**
 * @param {Response} response
 */
async function readErrorBody(response) {
  const text = await response.text();
  if (!text) return response.statusText || "NVIDIA orchestrator request failed.";
  try {
    const json = JSON.parse(text);
    if (json && typeof json === "object") {
      const detail =
        (typeof json.error === "object" && json.error && "message" in json.error
          ? String(json.error.message)
          : null) ||
        (typeof json.error === "string" ? json.error : null) ||
        (typeof json.detail === "string" ? json.detail : null);
      if (detail) return detail;
    }
  } catch {
    // plain text
  }
  return text.slice(0, 500);
}

/**
 * OpenAI-compatible chat orchestrator (integrate.api.nvidia.com).
 */
async function listOrchestratorModels() {
  const apiKey = requireOrchestratorKey();
  const response = await fetch(`${nvidia.orchestrator.chatBaseUrl}/models`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
  });

  if (!response.ok) {
    throw new HttpError(response.status, await readErrorBody(response));
  }

  return response.json();
}

/**
 * Nemotron reasoning models write the trace into `content` unless thinking is off.
 * Studio chat wants the answer. Pass `thinking: true` only for planner-style calls.
 * @param {object} input
 * @param {boolean} stream
 * @param {boolean} includeThinkingFlag
 */
function completionBody(input, stream, includeThinkingFlag) {
  /** @type {Record<string, unknown>} */
  const body = {
    model: input.model,
    messages: input.messages,
    stream,
    max_tokens: input.maxTokens ?? 4096,
    temperature: input.temperature ?? 0.7,
  };
  if (typeof input.topP === "number") body.top_p = input.topP;
  if (typeof input.reasoningBudget === "number") body.reasoning_budget = input.reasoningBudget;
  if (typeof input.reasoningEffort === "string" && input.reasoningEffort.trim()) {
    body.reasoning_effort = input.reasoningEffort.trim();
  }
  if (Array.isArray(input.tools) && input.tools.length > 0) {
    body.tools = input.tools;
    body.tool_choice = input.toolChoice ?? "auto";
  }
  const mayDisableThinking = includeThinkingFlag && input.includeThinkingKwargs !== false;
  if (mayDisableThinking && input.thinking !== true) {
    body.chat_template_kwargs = { enable_thinking: false };
  }
  return body;
}

/**
 * @param {object} input
 * @param {boolean} stream
 * @param {string} accept
 */
async function postChatCompletion(input, stream, accept) {
  const apiKey = await orchestratorKeyForRequest({ userId: input.userId ?? null });
  const url = `${nvidia.orchestrator.chatBaseUrl}/chat/completions`;

  const send = (includeThinkingFlag) =>
    fetch(url, {
      method: "POST",
      headers: {
        Accept: accept,
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(completionBody(input, stream, includeThinkingFlag)),
      signal: input.signal,
    });

  const wantsThinkingKwargs = input.includeThinkingKwargs !== false;
  let response = await send(wantsThinkingKwargs);
  if (response.status === 400) {
    const message = await readErrorBody(response);
    if (
      wantsThinkingKwargs
      && /chat_template_kwargs|enable_thinking|unsupported parameter/i.test(message)
    ) {
      response = await send(false);
    } else {
      throw new HttpError(response.status, message);
    }
  }

  if (!response.ok) {
    const message = await readErrorBody(response);
    const code =
      response.status === 404 && /not found for account|function.*not found/i.test(message)
        ? "NIM_MODEL_NOT_INVOKABLE"
        : undefined;
    throw new HttpError(response.status, message, code);
  }

  return response;
}

/**
 * @param {object} input
 * @param {string} input.model
 * @param {Array<{ role: string, content: string }>} input.messages
 * @param {boolean} [input.thinking]
 * @param {number} [input.maxTokens]
 * @param {number} [input.temperature]
 * @param {number} [input.topP]
 * @param {number} [input.reasoningBudget]
 * @param {AbortSignal} [input.signal]
 */
async function chatCompletion(input) {
  const response = await postChatCompletion(input, false, "application/json");
  return response.json();
}

/**
 * @param {object} input
 * @param {string} input.model
 * @param {Array<{ role: string, content: string }>} input.messages
 * @param {boolean} [input.thinking]
 * @param {number} [input.maxTokens]
 * @param {number} [input.temperature]
 * @param {number} [input.topP]
 * @param {number} [input.reasoningBudget]
 * @param {AbortSignal} [input.signal]
 * @param {(delta: string) => void} input.onDelta
 */
async function chatCompletionStream(input) {
  const response = await postChatCompletion(input, true, "text/event-stream");

  if (!response.body) {
    throw new HttpError(502, "NVIDIA stream returned no body.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  /** @type {{ content: string, reasoning: string, usage?: { prompt_tokens?: number, completion_tokens?: number, total_tokens?: number } }} */
  const result = { content: "", reasoning: "" };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    while (true) {
      const lineEnd = buffer.indexOf("\n");
      if (lineEnd < 0) break;
      const line = buffer.slice(0, lineEnd).trim();
      buffer = buffer.slice(lineEnd + 1);

      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;

      let parsed;
      try {
        parsed = JSON.parse(payload);
      } catch {
        continue;
      }

      if (parsed.usage && typeof parsed.usage === "object") {
        result.usage = parsed.usage;
      }

      const choiceDelta = parsed?.choices?.[0]?.delta;
      const reasoning = choiceDelta?.reasoning_content ?? choiceDelta?.reasoning;
      if (typeof reasoning === "string" && reasoning.length > 0) {
        result.reasoning += reasoning;
      }

      const delta = choiceDelta?.content;
      if (typeof delta === "string" && delta.length > 0) {
        result.content += delta;
        input.onDelta(delta);
      }
    }
  }

  return result;
}

/**
 * @param {object} input
 * @param {string} input.model
 * @param {Array<{ role: string, content: string }>} input.messages
 * @param {Record<string, unknown>} input.schema
 * @param {AbortSignal} [input.signal]
 */
async function chatCompletionJson(input) {
  const payload = await chatCompletion({
    model: input.model,
    messages: input.messages,
    signal: input.signal,
    maxTokens: input.maxTokens ?? 2048,
    temperature: input.temperature,
    userId: input.userId ?? null,
  });

  const raw = payload?.choices?.[0]?.message?.content;
  if (typeof raw !== "string" || !raw.trim()) {
    throw new HttpError(502, "NVIDIA returned an empty JSON completion.");
  }

  try {
    return JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new HttpError(502, "NVIDIA did not return valid JSON.");
    }
    return JSON.parse(match[0]);
  }
}

module.exports = {
  listOrchestratorModels,
  chatCompletion,
  chatCompletionStream,
  chatCompletionJson,
};
