const { cloudinary, assertCloudinaryReady } = require("../../config/cloudinary");
const { HttpError } = require("../../lib/errors");

/**
 * @typedef {object} UploadedImage
 * @property {string} publicId
 * @property {string} url
 * @property {string} secureUrl
 * @property {string} resourceType
 * @property {number | null} width
 * @property {number | null} height
 * @property {number} bytes
 */

/**
 * @param {Buffer} buffer
 * @param {{ userId: string; generationId: string; mimeType: string }} context
 * @returns {Promise<UploadedImage>}
 */
function uploadGeneratedImage(buffer, context) {
  assertCloudinaryReady();

  const folder = `myailab/users/${context.userId}/generations`;
  const publicId = context.generationId;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: "image",
        format: "jpg",
        overwrite: true,
        invalidate: true,
      },
      (err, result) => {
        if (err || !result) {
          reject(
            new HttpError(
              502,
              err instanceof Error ? err.message : "Cloudinary upload failed.",
              "STORAGE_UPLOAD_FAILED",
            ),
          );
          return;
        }

        resolve({
          publicId: result.public_id,
          url: result.url,
          secureUrl: result.secure_url,
          resourceType: result.resource_type,
          width: result.width ?? null,
          height: result.height ?? null,
          bytes: result.bytes ?? buffer.length,
        });
      },
    );

    stream.end(buffer);
  });
}

/**
 * @typedef {object} UploadedVideo
 * @property {string} publicId
 * @property {string} url
 * @property {string} secureUrl
 * @property {string} resourceType
 * @property {number | null} width
 * @property {number | null} height
 * @property {number | null} durationSeconds
 * @property {number} bytes
 */

/**
 * Agnes returns a public video URL. Cloudinary fetches it so the file stays in our storage.
 * @param {string} sourceUrl
 * @param {{ userId: string; generationId: string }} context
 * @returns {Promise<UploadedVideo>}
 */
function uploadGeneratedVideoFromUrl(sourceUrl, context) {
  assertCloudinaryReady();

  const folder = `myailab/users/${context.userId}/generations`;

  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload(
      sourceUrl,
      {
        folder,
        public_id: context.generationId,
        resource_type: "video",
        format: "mp4",
        overwrite: true,
        invalidate: true,
        timeout: 180_000,
      },
      (err, result) => {
        if (err || !result) {
          reject(
            new HttpError(
              502,
              err instanceof Error ? err.message : "Cloudinary video upload failed.",
              "STORAGE_UPLOAD_FAILED",
            ),
          );
          return;
        }

        resolve({
          publicId: result.public_id,
          url: result.url,
          secureUrl: result.secure_url,
          resourceType: result.resource_type,
          width: result.width ?? null,
          height: result.height ?? null,
          durationSeconds: typeof result.duration === "number" ? result.duration : null,
          bytes: result.bytes ?? 0,
        });
      },
    );
  });
}

/**
 * @param {Buffer} buffer
 * @param {{ userId: string; generationId: string }} context
 * @returns {Promise<UploadedVideo>}
 */
function uploadGeneratedVideoBuffer(buffer, context) {
  assertCloudinaryReady();

  const folder = `myailab/users/${context.userId}/generations`;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: context.generationId,
        resource_type: "video",
        format: "mp4",
        overwrite: true,
        invalidate: true,
        timeout: 180_000,
      },
      (err, result) => {
        if (err || !result) {
          reject(
            new HttpError(
              502,
              err instanceof Error ? err.message : "Cloudinary video upload failed.",
              "STORAGE_UPLOAD_FAILED",
            ),
          );
          return;
        }

        resolve({
          publicId: result.public_id,
          url: result.url,
          secureUrl: result.secure_url,
          resourceType: result.resource_type,
          width: result.width ?? null,
          height: result.height ?? null,
          durationSeconds: typeof result.duration === "number" ? result.duration : null,
          bytes: result.bytes ?? buffer.length,
        });
      },
    );

    stream.end(buffer);
  });
}

module.exports = {
  uploadGeneratedImage,
  uploadGeneratedVideoFromUrl,
  uploadGeneratedVideoBuffer,
};
