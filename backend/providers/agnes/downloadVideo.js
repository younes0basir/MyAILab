const { HttpError } = require("../../lib/errors");
const { resolveAgnesApiKey } = require("../../services/account/credentialResolver");

/**
 * The API key is attached only when the file host is Agnes itself.
 * @param {string} videoUrl
 * @param {string | null | undefined} userId
 */
async function headersForVideoUrl(videoUrl, userId) {
  const host = new URL(videoUrl).hostname.toLowerCase();
  if (host === "agnes-ai.com" || host.endsWith(".agnes-ai.com")) {
    const apiKey = await resolveAgnesApiKey({ userId: userId ?? null });
    if (apiKey) return { Authorization: `Bearer ${apiKey}` };
  }
  return {};
}

/**
 * @param {string} videoUrl
 * @param {{ signal?: AbortSignal; userId?: string | null }} [options]
 */
async function downloadGeneratedVideo(videoUrl, options = {}) {
  const signal = options.signal;
  const response = await fetch(videoUrl, {
    redirect: "follow",
    signal,
    headers: await headersForVideoUrl(videoUrl, options.userId ?? null),
  });

  if (!response.ok) {
    throw new HttpError(
      502,
      `Could not download the generated video (${response.status}).`,
      "AGNES_DOWNLOAD_FAILED",
    );
  }

  const mimeType = (response.headers.get("content-type") || "video/mp4").split(";")[0].trim();
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length) {
    throw new HttpError(502, "Agnes returned an empty video file.", "AGNES_DOWNLOAD_FAILED");
  }

  return { buffer, mimeType };
}

module.exports = { downloadGeneratedVideo };
