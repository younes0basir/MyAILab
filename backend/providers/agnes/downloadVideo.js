const { agnes } = require("../../config/env");
const { HttpError } = require("../../lib/errors");

/**
 * The API key is attached only when the file host is Agnes itself.
 * @param {string} videoUrl
 */
function headersForVideoUrl(videoUrl) {
  const host = new URL(videoUrl).hostname.toLowerCase();
  if (host === "agnes-ai.com" || host.endsWith(".agnes-ai.com")) {
    return { Authorization: `Bearer ${agnes.apiKey}` };
  }
  return {};
}

/**
 * @param {string} videoUrl
 * @param {AbortSignal} [signal]
 */
async function downloadGeneratedVideo(videoUrl, signal) {
  const response = await fetch(videoUrl, {
    redirect: "follow",
    signal,
    headers: headersForVideoUrl(videoUrl),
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
