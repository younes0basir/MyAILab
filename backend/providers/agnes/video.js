const { agnes } = require("../../config/env");
const { HttpError } = require("../../lib/errors");
const { agnesFetch, upstreamMessage, videoStatusUrl } = require("./client");

/**
 * @param {number} ms
 * @param {AbortSignal} [signal]
 */
function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new HttpError(499, "Video generation was canceled.", "CLIENT_CANCELED"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new HttpError(499, "Video generation was canceled.", "CLIENT_CANCELED"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * @param {unknown} data
 */
function readTask(data) {
  if (!data || typeof data !== "object") {
    throw new HttpError(502, "Agnes returned an empty video task.", "AGNES_UPSTREAM_ERROR");
  }
  return /** @type {Record<string, unknown>} */ (data);
}

/**
 * Create an Agnes video task and poll until it completes.
 * @param {Record<string, unknown>} request
 * @param {{ signal?: AbortSignal; userId?: string | null }} [options]
 */
async function createAndWaitForVideo(request, options = {}) {
  let created;
  let createDelay = Math.max(1_000, agnes.pollIntervalMs);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      created = readTask(
        await agnesFetch("/videos", {
          method: "POST",
          body: JSON.stringify(request),
          signal: options.signal,
          userId: options.userId ?? null,
        }),
      );
      break;
    } catch (err) {
      if (!(err instanceof HttpError) || err.status !== 429 || attempt === 2) throw err;
      await sleep(createDelay, options.signal);
      createDelay = Math.min(createDelay * 2, 15_000);
    }
  }

  const videoId = typeof created.video_id === "string" ? created.video_id : "";
  const taskId = typeof created.task_id === "string"
    ? created.task_id
    : typeof created.id === "string"
      ? created.id
      : "";
  if (!videoId) {
    throw new HttpError(502, "Agnes did not return a video_id.", "AGNES_UPSTREAM_ERROR");
  }

  const intervalMs = Math.max(1_000, agnes.pollIntervalMs);
  const deadline = Date.now() + agnes.pollTimeoutMs;
  let delay = intervalMs;
  let latest = created;

  while (Date.now() < deadline) {
    await sleep(delay, options.signal);
    try {
      latest = readTask(
        await agnesFetch(videoStatusUrl(videoId), {
          method: "GET",
          signal: options.signal,
          userId: options.userId ?? null,
        }),
      );
      delay = intervalMs;
    } catch (err) {
      const retryable =
        err instanceof HttpError &&
        (err.status === 429 ||
          err.code === "AGNES_TIMEOUT" ||
          err.code === "AGNES_NETWORK_ERROR" ||
          (err.status === 502 && err.code === "AGNES_UPSTREAM_ERROR"));
      if (retryable) {
        delay = Math.min(delay * 2, 15_000);
        if (Date.now() + delay >= deadline) throw err;
        continue;
      }
      throw err;
    }

    const status = typeof latest.status === "string" ? latest.status : "";
    if (status === "completed") {
      const url = typeof latest.url === "string" ? latest.url : "";
      if (!url) {
        throw new HttpError(502, "Agnes completed the task without a video URL.", "AGNES_UPSTREAM_ERROR");
      }
      return {
        videoId,
        taskId,
        url,
        status,
        progress: typeof latest.progress === "number" ? latest.progress : 100,
        seconds: typeof latest.seconds === "string" ? latest.seconds : String(request.seconds ?? ""),
        size: typeof latest.size === "string" ? latest.size : String(request.size ?? ""),
      };
    }
    if (status === "failed") {
      throw new HttpError(
        502,
        upstreamMessage(latest, "Video generation failed."),
        "AGNES_GENERATION_FAILED",
      );
    }
  }

  const status = typeof latest.status === "string" ? latest.status : "unknown";
  throw new HttpError(
    504,
    `Video generation timed out while status was ${status}.`,
    "AGNES_TIMEOUT",
  );
}

module.exports = { createAndWaitForVideo };
