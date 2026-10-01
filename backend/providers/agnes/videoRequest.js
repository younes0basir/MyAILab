const { AGNES_VIDEO_25 } = require("../../config/agnes");
const { HttpError } = require("../../lib/errors");

const MODES = new Set(AGNES_VIDEO_25.modes);
const SIZES = new Set(AGNES_VIDEO_25.sizes);
const ASPECT_RATIOS = new Set(AGNES_VIDEO_25.aspectRatios);

/**
 * @param {string} hostname
 */
function isBlockedHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "::"
  ) {
    return true;
  }

  if (host.includes(":")) {
    return host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80");
  }

  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const parts = match.slice(1).map(Number);
  if (parts.some((part) => part > 255)) return true;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

/**
 * @param {string} value
 * @param {string} field
 */
function assertPublicHttpUrl(value, field) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new HttpError(400, `${field} must be a public http(s) URL.`, "VALIDATION_ERROR");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new HttpError(400, `${field} must be a public http(s) URL.`, "VALIDATION_ERROR");
  }
  if (isBlockedHost(url.hostname)) {
    throw new HttpError(400, `${field} must be publicly reachable by Agnes.`, "VALIDATION_ERROR");
  }
  return url.toString();
}

/**
 * @param {Record<string, unknown>} body
 * @param {string} camel
 * @param {string} snake
 */
function pick(body, camel, snake) {
  if (body[camel] !== undefined) return body[camel];
  return body[snake];
}

/**
 * @param {unknown} value
 * @param {string} field
 * @param {number} max
 */
function urlList(value, field, max) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new HttpError(400, `${field} must be an array of URLs.`, "VALIDATION_ERROR");
  }
  if (value.length > max) {
    throw new HttpError(400, `${field} supports at most ${max} files.`, "VALIDATION_ERROR");
  }
  return value.map((item, index) => {
    if (typeof item !== "string" || !item.trim()) {
      throw new HttpError(400, `${field}[${index}] must be a URL.`, "VALIDATION_ERROR");
    }
    return assertPublicHttpUrl(item.trim(), `${field}[${index}]`);
  });
}

/**
 * @param {unknown} value
 * @param {string} field
 */
function optionalFrame(value, field) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new HttpError(400, `${field} must be a URL.`, "VALIDATION_ERROR");
  }
  return assertPublicHttpUrl(value.trim(), field);
}

/**
 * Build the Agnes create-task body from the app request.
 * @param {Record<string, unknown>} body
 */
function buildVideoCreateBody(body) {
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }
  if (prompt.length > 8000) {
    throw new HttpError(400, "Prompt must be 8000 characters or fewer.", "VALIDATION_ERROR");
  }

  const modeRaw = pick(body, "mode", "mode");
  const mode = modeRaw === undefined || modeRaw === null || modeRaw === ""
    ? AGNES_VIDEO_25.defaultMode
    : String(modeRaw).trim();
  if (!MODES.has(mode)) {
    throw new HttpError(400, "Mode must be text, keyframe, or reference.", "VALIDATION_ERROR");
  }

  const secondsRaw = body.seconds;
  let seconds = AGNES_VIDEO_25.defaultSeconds;
  if (secondsRaw !== undefined && secondsRaw !== null && secondsRaw !== "") {
    const text = String(secondsRaw).trim();
    if (!/^\d+$/.test(text)) {
      throw new HttpError(400, 'Seconds must be a whole number from "4" to "12".', "VALIDATION_ERROR");
    }
    const numeric = Number(text);
    if (numeric < AGNES_VIDEO_25.minSeconds || numeric > AGNES_VIDEO_25.maxSeconds) {
      throw new HttpError(400, 'Seconds must be from "4" to "12".', "VALIDATION_ERROR");
    }
    seconds = String(numeric);
  }

  const sizeRaw = body.size;
  const size = sizeRaw === undefined || sizeRaw === null || sizeRaw === ""
    ? AGNES_VIDEO_25.defaultSize
    : String(sizeRaw).trim().toUpperCase();
  if (!SIZES.has(size)) {
    throw new HttpError(400, 'Agnes Video 2.5 Flash only supports size "720P".', "VALIDATION_ERROR");
  }

  const aspectRaw = pick(body, "aspectRatio", "aspect_ratio");
  const aspectRatio = aspectRaw === undefined || aspectRaw === null || aspectRaw === ""
    ? AGNES_VIDEO_25.defaultAspectRatio
    : String(aspectRaw).trim();
  if (!ASPECT_RATIOS.has(aspectRatio)) {
    throw new HttpError(
      400,
      "Aspect ratio must be 21:9, 16:9, 4:3, 1:1, 3:4, or 9:16.",
      "VALIDATION_ERROR",
    );
  }

  let seed;
  if (body.seed !== undefined && body.seed !== null && body.seed !== "") {
    const numeric = Number(body.seed);
    if (!Number.isInteger(numeric)) {
      throw new HttpError(400, "Seed must be an integer.", "VALIDATION_ERROR");
    }
    seed = numeric;
  }

  const count = pick(body, "n", "n");
  if (count !== undefined && count !== null && count !== "" && Number(count) !== 1) {
    throw new HttpError(400, "Only one video can be generated per request.", "VALIDATION_ERROR");
  }

  const firstFrame = optionalFrame(pick(body, "firstFrame", "first_frame"), "firstFrame");
  const lastFrame = optionalFrame(pick(body, "lastFrame", "last_frame"), "lastFrame");
  const images = urlList(body.images, "images", AGNES_VIDEO_25.maxImages);
  const audios = urlList(body.audios, "audios", AGNES_VIDEO_25.maxAudios);
  if (Array.isArray(body.videos) && body.videos.length > 0) {
    throw new HttpError(
      400,
      "Agnes Video 2.5 Flash does not accept reference videos.",
      "VALIDATION_ERROR",
    );
  }
  const videos = [];

  const hasFrames = Boolean(firstFrame || lastFrame);
  const hasReferences = images.length + audios.length + videos.length > 0;

  if (mode === "text") {
    if (hasFrames || hasReferences) {
      throw new HttpError(
        400,
        "Text mode does not accept frames or reference media.",
        "VALIDATION_ERROR",
      );
    }
  } else if (mode === "keyframe") {
    if (!hasFrames) {
      throw new HttpError(
        400,
        "Keyframe mode needs a firstFrame, a lastFrame, or both.",
        "VALIDATION_ERROR",
      );
    }
    if (hasReferences) {
      throw new HttpError(
        400,
        "Keyframe mode does not accept images, audios, or videos.",
        "VALIDATION_ERROR",
      );
    }
  } else if (mode === "reference") {
    if (!hasReferences) {
      throw new HttpError(
        400,
        "Reference mode needs at least one image or audio.",
        "VALIDATION_ERROR",
      );
    }
    if (hasFrames) {
      throw new HttpError(
        400,
        "Reference mode does not accept firstFrame or lastFrame.",
        "VALIDATION_ERROR",
      );
    }
  }

  /** @type {Record<string, unknown>} */
  const request = {
    model: AGNES_VIDEO_25.modelKey,
    prompt,
    mode,
    seconds,
    size,
    aspect_ratio: aspectRatio,
    n: 1,
  };
  if (seed !== undefined) request.seed = seed;
  if (mode === "keyframe") {
    if (firstFrame) request.first_frame = firstFrame;
    if (lastFrame) request.last_frame = lastFrame;
  }
  if (mode === "reference") {
    if (images.length) request.images = images;
    if (audios.length) request.audios = audios;
    if (videos.length) request.videos = videos;
  }

  return {
    request,
    prompt,
    mode,
    seconds,
    size,
    aspectRatio,
    seed: seed ?? null,
  };
}

module.exports = { buildVideoCreateBody, assertPublicHttpUrl };
