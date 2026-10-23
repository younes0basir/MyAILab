const { HttpError } = require("./errors");

const MAX_IMAGE_CHARS = 8 * 1024 * 1024;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

/**
 * @typedef {{ buffer: Buffer, mimeType: string }} DecodedImage
 */

/**
 * @param {Buffer} buffer
 * @returns {string | null}
 */
function detectImageMime(buffer) {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 12
    && buffer.toString("ascii", 0, 4) === "RIFF"
    && buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * @param {string} imageBase64
 * @returns {DecodedImage}
 */
function decodeProvidedImage(imageBase64) {
  const cleaned = imageBase64.trim().replace(/\s/g, "");
  if (!cleaned) {
    throw new HttpError(400, "Source image data is required.", "VALIDATION_ERROR");
  }
  if (cleaned.length > MAX_IMAGE_CHARS || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    throw new HttpError(400, "Source image data is invalid.", "VALIDATION_ERROR");
  }

  const buffer = Buffer.from(cleaned, "base64");
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
    throw new HttpError(413, "Source image is too large.", "PAYLOAD_TOO_LARGE");
  }

  const mimeType = detectImageMime(buffer);
  if (!mimeType) {
    throw new HttpError(400, "Source image must be a PNG, JPEG, or WebP file.", "VALIDATION_ERROR");
  }

  return { buffer, mimeType };
}

module.exports = { decodeProvidedImage, detectImageMime, MAX_IMAGE_BYTES, MAX_IMAGE_CHARS };
