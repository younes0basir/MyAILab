const { nvidia } = require("../../config/env");
const { HttpError } = require("../../lib/errors");
const { resolveNvidiaCredential } = require("../../services/account/credentialResolver");

/** @typedef {'direct' | 'orchestrator'} NvidiaCredentialLane */

/**
 * @param {NvidiaCredentialLane} lane
 * @param {{ userId?: string | null }} [options]
 */
async function resolveCredential(lane, options = {}) {
  return resolveNvidiaCredential(lane, { userId: options.userId ?? null });
}

/**
 * @param {string} pathOrUrl
 * @param {RequestInit & { timeoutMs?: number; credential?: NvidiaCredentialLane; userId?: string | null }} [options]
 */
async function nvidiaFetch(pathOrUrl, options = {}) {
  const lane = options.credential ?? "direct";
  const credential = await resolveCredential(lane, { userId: options.userId ?? null });

  if (!credential.apiKey) {
    throw new HttpError(503, credential.missingMessage, credential.missingCode);
  }

  const url = pathOrUrl.startsWith("http")
    ? pathOrUrl
    : `${credential.apiBaseUrl}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;

  const timeoutMs = options.timeoutMs ?? nvidia.requestTimeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${credential.apiKey}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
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
      let detail = text || response.statusText;
      if (typeof data === "object" && data !== null) {
        const body = /** @type {Record<string, unknown>} */ (data);
        if (Array.isArray(body.detail)) {
          detail = body.detail
            .map((item) => {
              if (item && typeof item === "object" && "msg" in item) {
                return String(item.msg);
              }
              return JSON.stringify(item);
            })
            .join(" ");
        } else if (typeof body.detail === "string") {
          detail = body.detail;
        } else if (typeof body.message === "string") {
          detail = body.message;
        }
      }

      if (response.status === 404) {
        const hostedGenaiMissing =
          typeof detail === "string" && detail.includes("404 page not found");
        throw new HttpError(
          503,
          hostedGenaiMissing
            ? "This image model is not on NVIDIA's hosted API (ai.api.nvidia.com). Qwen Image Edit is self-hosted only: run the qwen-image-edit NIM container and set NVIDIA_QWEN_IMAGE_EDIT_INFER_URL in backend/.env.local (see .env.example). Your Nvidia_API_KEY is still used for NGC pull and other hosted models (e.g. FLUX)."
            : "This image model is not activated for your NVIDIA API key. Open build.nvidia.com, open the model page, and click Get API Key (then set Nvidia_API_KEY in backend/.env.local).",
          "NVIDIA_MODEL_NOT_AVAILABLE",
        );
      }

      throw new HttpError(
        response.status >= 500 ? 502 : response.status,
        detail || "NVIDIA NIM request failed.",
        "NVIDIA_UPSTREAM_ERROR",
      );
    }

    return data;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new HttpError(504, "NVIDIA NIM request timed out.", "NVIDIA_TIMEOUT");
    }
    const message = err instanceof Error ? err.message : "NVIDIA NIM request failed.";
    throw new HttpError(502, message, "NVIDIA_NETWORK_ERROR");
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { nvidiaFetch, resolveCredential };
