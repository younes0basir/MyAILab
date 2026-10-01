const { nvidia } = require("../../config/env");
const { HttpError } = require("../../lib/errors");

/** @typedef {'direct' | 'orchestrator'} NvidiaCredentialLane */

/**
 * @param {NvidiaCredentialLane} lane
 */
function resolveCredential(lane) {
  if (lane === "orchestrator") {
    return {
      apiKey: nvidia.orchestrator.apiKey,
      apiBaseUrl: nvidia.orchestrator.visualBaseUrl,
      missingMessage:
        "NVIDIA orchestrator API key is not configured. Set Nvidia_API_base in backend/.env.local.",
      missingCode: "NVIDIA_ORCHESTRATOR_NOT_CONFIGURED",
    };
  }

  return {
    apiKey: nvidia.direct.apiKey,
    apiBaseUrl: nvidia.direct.apiBaseUrl,
    missingMessage:
      "NVIDIA direct API key is not configured. Set Nvidia_API_KEY in backend/.env.local.",
    missingCode: "NVIDIA_DIRECT_NOT_CONFIGURED",
  };
}

/**
 * @param {string} pathOrUrl
 * @param {RequestInit & { timeoutMs?: number; credential?: NvidiaCredentialLane; visual?: boolean }} [options]
 */
async function nvidiaFetch(pathOrUrl, options = {}) {
  const lane = options.credential ?? "direct";
  const credential = resolveCredential(lane);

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
        throw new HttpError(
          503,
          "This image model is not activated for your NVIDIA API key. Open build.nvidia.com, open the model page, and click Get API Key (then set Nvidia_API_KEY in backend/.env.local).",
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
