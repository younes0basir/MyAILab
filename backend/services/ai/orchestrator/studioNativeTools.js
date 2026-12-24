const { runImageTool } = require("../tools/imageTool");
const { runVideoTool } = require("../tools/videoTool");

const MAX_TOOL_ROUNDS = 6;

/** OpenAI-compatible tools for Muse Glimmer and similar models. */
const STUDIO_NATIVE_OPENAI_TOOLS = [
  {
    type: "function",
    function: {
      name: "generate_image",
      description:
        "Create a still image from an English text description. Use when the user wants a picture, illustration, or visual generated now.",
      parameters: {
        type: "object",
        properties: {
          prompt: {
            type: "string",
            description: "Self-contained image prompt: subject, style, lighting, composition.",
          },
        },
        required: ["prompt"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_video",
      description:
        "Create a short video clip from an English motion prompt. Use when the user wants animation or video generated now.",
      parameters: {
        type: "object",
        properties: {
          prompt: {
            type: "string",
            description: "Subject, motion, camera, lighting; 4–12 seconds implied.",
          },
          seconds: {
            type: "integer",
            minimum: 4,
            maximum: 12,
            description: "Clip length in seconds. Default 5.",
          },
        },
        required: ["prompt"],
        additionalProperties: false,
      },
    },
  },
];

/**
 * @param {string} raw
 * @returns {Record<string, unknown>}
 */
function parseToolArguments(raw) {
  if (typeof raw !== "string" || !raw.trim()) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

/**
 * @param {object} ctx
 * @param {string} ctx.userId
 * @param {string | null | undefined} [ctx.conversationId]
 * @param {string | null | undefined} [ctx.projectId]
 * @param {AbortSignal | undefined} [ctx.signal]
 * @param {{ id?: string, type?: string, function?: { name?: string, arguments?: string } }} toolCall
 */
async function executeStudioNativeToolCall(ctx, toolCall) {
  const name = toolCall?.function?.name ?? "";
  const args = parseToolArguments(toolCall?.function?.arguments);

  if (name === "generate_image") {
    const prompt = typeof args.prompt === "string" ? args.prompt.trim() : "";
    if (!prompt) {
      return { content: JSON.stringify({ ok: false, error: "prompt is required" }), media: null };
    }
    const result = await runImageTool({
      userId: ctx.userId,
      prompt,
      conversationId: ctx.conversationId ?? null,
      projectId: ctx.projectId ?? null,
    });
    return {
      content: JSON.stringify({
        ok: true,
        kind: "image",
        url: result.media?.url ?? null,
        prompt,
        width: result.media?.url ? undefined : null,
      }),
      media: result.media ?? null,
    };
  }

  if (name === "generate_video") {
    const prompt = typeof args.prompt === "string" ? args.prompt.trim() : "";
    if (!prompt) {
      return { content: JSON.stringify({ ok: false, error: "prompt is required" }), media: null };
    }
    const seconds = typeof args.seconds === "number" ? args.seconds : undefined;
    const result = await runVideoTool({
      userId: ctx.userId,
      prompt,
      conversationId: ctx.conversationId ?? null,
      projectId: ctx.projectId ?? null,
      signal: ctx.signal,
    });
    return {
      content: JSON.stringify({
        ok: true,
        kind: "video",
        url: result.media?.url ?? null,
        prompt,
        seconds: result.media?.duration ?? seconds ?? null,
      }),
      media: result.media ?? null,
    };
  }

  return {
    content: JSON.stringify({ ok: false, error: `Unknown tool: ${name || "?"}` }),
    media: null,
  };
}

module.exports = {
  MAX_TOOL_ROUNDS,
  STUDIO_NATIVE_OPENAI_TOOLS,
  executeStudioNativeToolCall,
  parseToolArguments,
};
