const { Router } = require("express");

const { HttpError } = require("../../lib/errors");
const { asyncRoute } = require("../../middleware/asyncRoute");
const { requireAuth } = require("../../middleware/requireAuth");
const {
  streamAgentRun,
  normalizeMessages,
} = require("../../services/ai/agents/agentRunService");

const agentRouter = Router();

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

/**
 * @param {unknown} value
 * @returns {"chat" | "image" | "video" | "code" | undefined}
 */
function parseModeHint(value) {
  if (value === "chat" || value === "image" || value === "video" || value === "code") {
    return value;
  }
  return undefined;
}

function writeSse(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

agentRouter.post(
  "/",
  requireAuth,
  asyncRoute(async (req, res) => {
    const body = req.body ?? {};
    const messages = normalizeMessages(body);
    const modelKey = typeof body.modelKey === "string" ? body.modelKey.trim() : "";
    const conversationId = optionalUuid(body.conversationId);
    const projectId = optionalUuid(body.projectId);
    const modeHint = parseModeHint(body.modeHint);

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
      const result = await streamAgentRun({
        userId: req.user.id,
        modelKey: modelKey || undefined,
        messages,
        conversationId,
        projectId,
        modeHint,
        signal: abortController.signal,
        onRoute(decision) {
          if (closed) return;
          writeSse(res, {
            route: decision.route,
            agent: decision.agent,
            reason: decision.reason,
          });
        },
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
            : "Agent run failed.";
      const code = err instanceof HttpError ? err.code : undefined;
      writeSse(res, { error: message, code });
      res.end();
    }
  }),
);

module.exports = { agentRouter };
