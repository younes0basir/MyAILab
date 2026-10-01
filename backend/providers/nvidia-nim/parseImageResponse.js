const { HttpError } = require("../../lib/errors");

/**
 * @param {unknown} payload
 * @returns {string}
 */
function extractBase64Image(payload) {
  if (!payload || typeof payload !== "object") {
    throw new HttpError(502, "Unexpected NVIDIA response.", "NVIDIA_BAD_RESPONSE");
  }

  const body = /** @type {Record<string, unknown>} */ (payload);

  const artifacts = body.artifacts;
  if (Array.isArray(artifacts) && artifacts.length > 0) {
    const first = artifacts[0];
    if (first && typeof first === "object" && first !== null && "base64" in first) {
      const value = first.base64;
      if (typeof value === "string" && value.length > 0) return value;
    }
  }

  if (typeof body.image === "string" && body.image.length > 0) {
    return body.image;
  }

  const data = body.data;
  if (Array.isArray(data) && data.length > 0) {
    const first = data[0];
    if (first && typeof first === "object" && first !== null && "b64_json" in first) {
      const value = first.b64_json;
      if (typeof value === "string" && value.length > 0) return value;
    }
  }

  throw new HttpError(502, "NVIDIA response did not include image data.", "NVIDIA_BAD_RESPONSE");
}

module.exports = { extractBase64Image };
