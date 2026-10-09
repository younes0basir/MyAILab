const { Router } = require("express");

const { HttpError } = require("../../../lib/errors");
const { asyncRoute } = require("../../../middleware/asyncRoute");
const { requireAuth } = require("../../../middleware/requireAuth");
const { streamChatGeneration } = require("../../../services/ai/generations/chatGenerationService");

const chatGenerationsRouter = Router();

/**
 * @param {unknown} value
 * @returns {string | null}
 */
function optionalUuid(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^[0-9a-f-]{36}$/i.test(trimmed)) {
    throw new HttpError(400, "Invalid UUID.", "VALIDATION_ERROR");
  }
  return trimmed;
}

function writeSse(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

chatGenerationsRouter.post(
  "/",
  requireAuth,
  asyncRoute(async (req, res) => {
    const body = req.body ?? {};
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const modelKey = typeof body.modelKey === "string" ? body.modelKey.trim() : "";
    const conversationId = optionalUuid(body.conversationId);
    const projectId = optionalUuid(body.projectId);

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const abortController = new AbortController();
    let closed = false;
    req.on("close", () => {
      closed = true;
      abortController.abort();
    });

    try {
      const result = await streamChatGeneration({
        userId: req.user.id,
        modelKey: modelKey || undefined,
        messages,
        conversationId,
        projectId,
        signal: abortController.signal,
        onDelta(delta) {
          if (closed) return;
          writeSse(res, { delta });
        },
        onStatus(status) {
          if (closed) return;
          writeSse(res, { status });
        },
      });

      if (!closed) {
        if (result.media) writeSse(res, { media: result.media });
        writeSse(res, { done: true, generation: result.generation });
        res.end();
      }
    } catch (err) {
      if (closed) return;
      const message =
        err instanceof HttpError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Chat failed.";
      const code = err instanceof HttpError ? err.code : undefined;
      writeSse(res, { error: message, code });
      res.end();
    }
  }),
);

module.exports = { chatGenerationsRouter };
