const { nvidia } = require("../../config/env");
const { HttpError } = require("../../lib/errors");
const { resolveNvidiaCredential } = require("../../services/account/credentialResolver");

/**
 * @param {import("../../lib/imagePayload").DecodedImage} image
 * @param {string} [filename]
 */
function imageBlob(image, filename = "image.png") {
  const ext =
    image.mimeType === "image/jpeg"
      ? "jpg"
      : image.mimeType === "image/webp"
        ? "webp"
        : "png";
  const name = `${filename.replace(/\.\w+$/, "")}.${ext}`;
  const blob = new Blob([image.buffer], { type: image.mimeType });
  return { blob, name };
}

/**
 * @param {unknown} raw
 */
function extractEditedImageBuffer(raw) {
  if (!raw || typeof raw !== "object") {
    throw new HttpError(502, "NVIDIA returned an unexpected edit response.", "NVIDIA_BAD_RESPONSE");
  }
  const record = /** @type {Record<string, unknown>} */ (raw);
  const data = record.data;
  if (!Array.isArray(data) || data.length === 0) {
    throw new HttpError(502, "NVIDIA returned no edited images.", "NVIDIA_BAD_RESPONSE");
  }
  const first = data[0];
  if (!first || typeof first !== "object") {
    throw new HttpError(502, "NVIDIA returned an invalid image entry.", "NVIDIA_BAD_RESPONSE");
  }
  const entry = /** @type {Record<string, unknown>} */ (first);
  if (typeof entry.b64_json === "string" && entry.b64_json.trim()) {
    const buffer = Buffer.from(entry.b64_json.trim(), "base64");
    if (buffer.length === 0) {
      throw new HttpError(502, "NVIDIA returned an empty image.", "NVIDIA_BAD_RESPONSE");
    }
    return { buffer, mimeType: "image/png" };
  }
  if (typeof entry.url === "string" && entry.url.trim()) {
    throw new HttpError(
      502,
      "NVIDIA returned a URL for the edited image; URL fetch is not implemented yet.",
      "NVIDIA_BAD_RESPONSE",
    );
  }
  throw new HttpError(502, "NVIDIA edit response missing b64_json.", "NVIDIA_BAD_RESPONSE");
}

/**
 * OpenAI-compatible POST /v1/images/edits (NVIDIA Visual GenAI NIM).
 * @param {object} input
 * @param {string} input.model
 * @param {string} input.prompt
 * @param {import("../../lib/imagePayload").DecodedImage[]} input.images
 * @param {Record<string, string | number>} [input.extraFields]
 * @param {string | null} [input.userId]
 * @param {number} [input.timeoutMs]
 */
async function openAiImageEdit(input) {
  const prompt = input.prompt.trim();
  if (!prompt) {
    throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
  }
  if (!input.images?.length) {
    throw new HttpError(400, "At least one source image is required.", "VALIDATION_ERROR");
  }

  const credential = await resolveNvidiaCredential("direct", { userId: input.userId ?? null });
  if (!credential.apiKey) {
    throw new HttpError(503, credential.missingMessage, credential.missingCode);
  }

  const editPath =
    process.env.NVIDIA_OPENAI_IMAGE_EDIT_PATH?.trim() || "/v1/images/edits";
  const url = `${credential.apiBaseUrl}${editPath.startsWith("/") ? editPath : `/${editPath}`}`;

  const form = new FormData();
  form.append("model", input.model);
  form.append("prompt", prompt);
  for (let index = 0; index < input.images.length; index += 1) {
    const image = input.images[index];
    const { blob, name } = imageBlob(image, `image-${index + 1}.png`);
    form.append("image", blob, name);
  }
  if (input.extraFields) {
    for (const [key, value] of Object.entries(input.extraFields)) {
      if (value !== undefined && value !== null && value !== "") {
        form.append(key, String(value));
      }
    }
  }

  const timeoutMs = input.timeoutMs ?? nvidia.requestTimeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${credential.apiKey}`,
      },
      body: form,
      signal: controller.signal,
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
      const message =
        data && typeof data === "object" && "error" in data
          ? String(/** @type {{ error?: { message?: string } }} */ (data).error?.message ?? text)
          : typeof data === "string"
            ? data.slice(0, 500)
            : response.statusText;
      throw new HttpError(response.status, message || "NVIDIA image edit failed.");
    }

    const { buffer, mimeType } = extractEditedImageBuffer(data);
    return {
      buffer,
      mimeType,
      seed: 0,
      steps: null,
      cfgScale: null,
      width: null,
      height: null,
      raw: typeof data === "object" && data !== null ? /** @type {Record<string, unknown>} */ (data) : {},
    };
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new HttpError(504, "NVIDIA image edit timed out.", "NVIDIA_TIMEOUT");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { openAiImageEdit };
