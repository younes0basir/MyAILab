const { cloudinary } = require("../../config/env");
const { HttpError } = require("../../lib/errors");

const CLOUDINARY_FLUX_FLASH = {
  modelKey: "cloudinary/flux-2-flash",
  displayName: "FLUX.2 Flash",
  providerCode: "CLOUDINARY",
  providerName: "Cloudinary",
  creditCost: 1,
  fallbackModelId: "00000000-0000-4000-8000-000000000010",
};

async function generateCloudinaryFluxFlash(input) {
  if (!cloudinary.apiSecret) {
    throw new HttpError(503, "Cloudinary image generation is not configured.", "CLOUDINARY_NOT_CONFIGURED");
  }

  const authorization = Buffer.from(`${cloudinary.apiKey}:${cloudinary.apiSecret}`).toString("base64");
  const response = await fetch(
    `https://api.cloudinary.com/v2/generate/${cloudinary.cloudName}/text_to_image`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${authorization}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: input.prompt,
        model: { id: "flux-2-flash" },
        target: { target_type: "temporary" },
        ...(Number.isInteger(input.seed) && input.seed > 0 ? { seed: input.seed } : {}),
      }),
      signal: AbortSignal.timeout(120_000),
    },
  );
  const data = await response.json();
  if (!response.ok) {
    const message = data.error?.message || "Cloudinary image generation failed.";
    throw new HttpError(response.status >= 500 ? 502 : response.status, message, "CLOUDINARY_IMAGE_ERROR");
  }

  const asset = data.data?.assets?.[0];
  const imageUrl = asset?.storage?.secure_url;
  if (!imageUrl) {
    throw new HttpError(502, "Cloudinary returned no image URL.", "CLOUDINARY_BAD_RESPONSE");
  }
  const imageResponse = await fetch(imageUrl, { signal: AbortSignal.timeout(30_000) });
  if (!imageResponse.ok) {
    throw new HttpError(502, "Could not retrieve the generated image.", "CLOUDINARY_IMAGE_DOWNLOAD_FAILED");
  }
  const buffer = Buffer.from(await imageResponse.arrayBuffer());
  if (!buffer.length) {
    throw new HttpError(502, "Cloudinary returned an empty image.", "CLOUDINARY_BAD_RESPONSE");
  }
  return {
    buffer,
    mimeType: "image/jpeg",
    seed: asset.seed ?? input.seed ?? 0,
    steps: null,
    cfgScale: null,
    width: asset.width,
    height: asset.height,
  };
}

module.exports = { CLOUDINARY_FLUX_FLASH, generateCloudinaryFluxFlash };
