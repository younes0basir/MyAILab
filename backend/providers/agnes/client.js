const { AGNES_VIDEO_25 } = require("../../config/agnes");
const { agnes } = require("../../config/env");
const { HttpError } = require("../../lib/errors");
const { resolveAgnesApiKey } = require("../../services/account/credentialResolver");

/**
 * @param {unknown} data
 * @param {string} fallback
 */
function upstreamMessage(data, fallback) {
  if (typeof data === "string" && data.trim()) return data.trim();
  if (!data || typeof data !== "object") return fallback;
  const body = /** @type {Record<string, unknown>} */ (data);
  if (body.error && typeof body.error === "object") {
    const nested = /** @type {Record<string, unknown>} */ (body.error);
    if (typeof nested.message === "string" && nested.message.trim()) return nested.message.trim();
  }
  if (typeof body.error === "string" && body.error.trim()) return body.error.trim();
  if (typeof body.message === "string" && body.message.trim()) return body.message.trim();
  if (typeof body.detail === "string" && body.detail.trim()) return body.detail.trim();
  return fallback;
}

/**
 * @param {string} pathOrUrl
 * @param {RequestInit & { timeoutMs?: number; userId?: string | null }} [options]
 */
async function agnesFetch(pathOrUrl, options = {}) {
  const apiKey = await resolveAgnesApiKey({ userId: options.userId ?? null });
  if (!apiKey) {
    throw new HttpError(
      503,
      "Agnes API key is not configured. Add one in Settings → Your API keys, or set Agnes_API_KEY on the server.",
      "AGNES_NOT_CONFIGURED",
    );
  }

  const url = pathOrUrl.startsWith("http")
    ? pathOrUrl
    : `${agnes.baseUrl}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;

  const timeoutMs = options.timeoutMs ?? agnes.requestTimeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const parentSignal = options.signal;
  const onParentAbort = () => controller.abort();
  if (parentSignal) {
    if (parentSignal.aborted) controller.abort();
    else parentSignal.addEventListener("abort", onParentAbort, { once: true });
  }

  const { timeoutMs: _timeoutMs, signal: _signal, headers: extraHeaders, ...fetchOptions } = options;

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...extraHeaders,
      },
    });

    const text = await response.text();
    /** @type {unknown} */
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!response.ok) {
      const detail = upstreamMessage(data, text || response.statusText || "Agnes request failed.");
      if (response.status === 401) {
        throw new HttpError(
          502,
          "Agnes rejected the API key. Check Agnes_API_KEY in backend/.env.local and restart the API.",
          "AGNES_UNAUTHORIZED",
        );
      }
      if (response.status === 403) {
        const quota = /quota|insufficient|balance|credit/i.test(detail);
        throw new HttpError(
          quota ? 402 : 403,
          quota
            ? "Agnes has no remaining balance for video generation. Add credits in the Agnes AI platform, then try again."
            : detail,
          quota ? "AGNES_QUOTA" : "AGNES_FORBIDDEN",
        );
      }
      if (response.status === 429) {
        throw new HttpError(429, detail, "AGNES_RATE_LIMIT");
      }
      throw new HttpError(
        response.status >= 500 ? 502 : response.status,
        detail,
        "AGNES_UPSTREAM_ERROR",
      );
    }

    return data;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (parentSignal?.aborted) {
      throw new HttpError(499, "Video generation was canceled.", "CLIENT_CANCELED");
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new HttpError(504, "Agnes request timed out.", "AGNES_TIMEOUT");
    }
    const message = err instanceof Error ? err.message : "Agnes request failed.";
    throw new HttpError(502, message, "AGNES_NETWORK_ERROR");
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener("abort", onParentAbort);
  }
}

/**
 * Retrieve URL is on the API host, not under /v1.
 * @param {string} videoId
 */
function videoStatusUrl(videoId) {
  const origin = new URL(agnes.baseUrl).origin;
  const url = new URL("/agnesapi", origin);
  url.searchParams.set("video_id", videoId);
  url.searchParams.set("model_name", AGNES_VIDEO_25.modelKey);
  return url.toString();
}

module.exports = { agnesFetch, videoStatusUrl, upstreamMessage };
