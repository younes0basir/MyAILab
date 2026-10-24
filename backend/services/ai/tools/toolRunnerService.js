const { randomUUID } = require("crypto");

const {
  FLUX_KONTEXT_EDIT,
  FLUX_KLEIN_EDIT,
  QWEN_IMAGE_EDIT,
  SD35_CONTROL_EDIT,
} = require("../../../config/nvidia");
const { PUTER_IMAGE } = require("../../../config/puter");
const { HttpError } = require("../../../lib/errors");
const { decodeProvidedImage } = require("../../../lib/imagePayload");
const { uploadGeneratedImage } = require("../../storage/cloudinaryAssetService");
const { generateImageFromText } = require("../generations/imageGenerationService");
const { generateVideo } = require("../generations/videoGenerationService");
const { runBackgroundRemovalTool } = require("./backgroundRemovalService");
const { runDescribeImageTool } = require("./describeImageToolService");
const { getToolById } = require("./toolRegistry");

/**
 * @param {unknown} value
 * @returns {string | null}
 */
function optionalUuid(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^[0-9a-f-]{36}$/i.test(trimmed)) {
    throw new HttpError(400, "Invalid UUID.", "VALIDATION_ERROR");
  }
  return trimmed;
}

/**
 * @param {Record<string, unknown>} body
 * @param {string} camel
 * @param {string} snake
 */
function pickString(body, camel, snake) {
  const raw = body[camel] ?? body[snake];
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * @param {Record<string, unknown>} body
 * @param {string} camel
 * @param {string} snake
 * @returns {string[]}
 */
function pickStringArray(body, camel, snake) {
  const raw = body[camel] ?? body[snake];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => typeof item === "string" && item.trim())
    .map((item) => String(item).trim());
}

/**
 * @param {string} userId
 * @param {import("../../../lib/imagePayload").DecodedImage} decoded
 */
async function uploadPublicSourceFrame(userId, decoded) {
  const upload = await uploadGeneratedImage(decoded.buffer, {
    userId,
    generationId: randomUUID(),
    mimeType: decoded.mimeType,
  });
  return upload.secureUrl;
}

/**
 * @param {object} input
 * @param {string} input.userId
 * @param {string} input.toolId
 * @param {Record<string, unknown>} input.body
 * @param {AbortSignal} [input.signal]
 */
async function runTool(input) {
  const tool = getToolById(input.toolId);
  if (!tool) {
    throw new HttpError(404, "Tool not found.", "TOOL_NOT_FOUND");
  }
  if (tool.status !== "active") {
    throw new HttpError(501, `${tool.displayName} is not available yet.`, "TOOL_NOT_IMPLEMENTED");
  }

  const body = input.body ?? {};
  const conversationId = optionalUuid(body.conversationId);
  const projectId = optionalUuid(body.projectId);

  switch (tool.id) {
    case "image.edit.qwen": {
      const prompt = pickString(body, "prompt", "prompt");
      if (!prompt) {
        throw new HttpError(400, "Edit instruction is required.", "VALIDATION_ERROR");
      }
      const imageBase64 = pickString(body, "sourceImageBase64", "source_image_base64");
      if (!imageBase64) {
        throw new HttpError(400, "Source image is required.", "VALIDATION_ERROR");
      }
      const steps = body.steps === undefined ? undefined : Number(body.steps);
      const cfgScale = body.cfgScale === undefined ? undefined : Number(body.cfgScale);

      const result = await generateImageFromText({
        userId: input.userId,
        prompt,
        modelKey: QWEN_IMAGE_EDIT.modelKey,
        imageBase64,
        steps,
        cfgScale,
        conversationId,
        projectId,
        toolId: tool.id,
      });

      return { toolId: tool.id, kind: "image", ...result };
    }

    case "image.edit.flux_klein": {
      const prompt = pickString(body, "prompt", "prompt");
      if (!prompt) {
        throw new HttpError(400, "Instruction is required.", "VALIDATION_ERROR");
      }
      const imageBase64 = pickString(body, "sourceImageBase64", "source_image_base64");
      if (!imageBase64) {
        throw new HttpError(400, "Primary image is required.", "VALIDATION_ERROR");
      }
      let referenceImagesBase64 = pickStringArray(body, "referenceImagesBase64", "reference_images_base64");
      const refsField = body.referenceImagesBase64 ?? body.reference_images_base64;
      if (typeof refsField === "string" && refsField.trim()) {
        try {
          const parsed = JSON.parse(refsField);
          if (Array.isArray(parsed)) {
            referenceImagesBase64 = parsed
              .filter((item) => typeof item === "string" && item.trim())
              .map((item) => String(item).trim());
          }
        } catch {
          // ignore invalid JSON
        }
      }

      const result = await generateImageFromText({
        userId: input.userId,
        prompt,
        modelKey: FLUX_KLEIN_EDIT.modelKey,
        imageBase64,
        referenceImagesBase64,
        conversationId,
        projectId,
        toolId: tool.id,
      });

      return { toolId: tool.id, kind: "image", ...result };
    }

    case "image.edit.kontext": {
      const prompt = pickString(body, "prompt", "prompt");
      if (!prompt) {
        throw new HttpError(400, "Instruction is required.", "VALIDATION_ERROR");
      }
      const imageBase64 = pickString(body, "sourceImageBase64", "source_image_base64");
      if (!imageBase64) {
        throw new HttpError(400, "Source image is required.", "VALIDATION_ERROR");
      }
      const aspectRatio = pickString(body, "aspectRatio", "aspect_ratio") || undefined;

      const result = await generateImageFromText({
        userId: input.userId,
        prompt,
        modelKey: FLUX_KONTEXT_EDIT.modelKey,
        imageBase64,
        aspectRatio,
        conversationId,
        projectId,
        toolId: tool.id,
      });

      return { toolId: tool.id, kind: "image", ...result };
    }

    case "image.generate.control": {
      const prompt = pickString(body, "prompt", "prompt");
      if (!prompt) {
        throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
      }
      const imageBase64 = pickString(body, "sourceImageBase64", "source_image_base64");
      if (!imageBase64) {
        throw new HttpError(400, "Control image is required.", "VALIDATION_ERROR");
      }
      const modeRaw = pickString(body, "mode", "mode");
      const controlMode = modeRaw === "depth" ? "depth" : modeRaw === "canny" ? "canny" : null;
      if (!controlMode) {
        throw new HttpError(400, "mode must be canny or depth.", "VALIDATION_ERROR");
      }

      const result = await generateImageFromText({
        userId: input.userId,
        prompt,
        modelKey: SD35_CONTROL_EDIT.modelKey,
        imageBase64,
        controlMode,
        conversationId,
        projectId,
        toolId: tool.id,
      });

      return { toolId: tool.id, kind: "image", ...result };
    }

    case "image.remove_bg.rembg": {
      const imageBase64 = pickString(body, "sourceImageBase64", "source_image_base64");
      if (!imageBase64) {
        throw new HttpError(400, "Source image is required.", "VALIDATION_ERROR");
      }
      const result = await runBackgroundRemovalTool({
        userId: input.userId,
        imageBase64,
        toolId: tool.id,
        conversationId,
        projectId,
      });
      return { toolId: tool.id, kind: "image", ...result };
    }

    case "image.describe.vision": {
      const imageBase64 = pickString(body, "sourceImageBase64", "source_image_base64");
      if (!imageBase64) {
        throw new HttpError(400, "Image is required.", "VALIDATION_ERROR");
      }
      const question = pickString(body, "prompt", "prompt") || pickString(body, "question", "question");
      return runDescribeImageTool({
        userId: input.userId,
        imageBase64,
        question: question || undefined,
        toolId: tool.id,
        conversationId,
        projectId,
      });
    }

    case "image.generate.puter": {
      const prompt = pickString(body, "prompt", "prompt");
      if (!prompt) {
        throw new HttpError(400, "Prompt is required.", "VALIDATION_ERROR");
      }
      const imageBase64 = pickString(body, "imageBase64", "image_base64");
      if (!imageBase64) {
        throw new HttpError(
          400,
          "Generated image data is required. Puter runs in the browser; send imageBase64 from the client.",
          "VALIDATION_ERROR",
        );
      }

      const result = await generateImageFromText({
        userId: input.userId,
        prompt,
        modelKey: PUTER_IMAGE.modelKey,
        imageBase64,
        conversationId,
        projectId,
        toolId: tool.id,
      });

      return { toolId: tool.id, kind: "image", ...result };
    }

    case "video.generate.frame": {
      const prompt = pickString(body, "prompt", "prompt");
      if (!prompt) {
        throw new HttpError(400, "Motion prompt is required.", "VALIDATION_ERROR");
      }
      const imageBase64 = pickString(body, "sourceImageBase64", "source_image_base64");
      if (!imageBase64) {
        throw new HttpError(400, "First frame image is required.", "VALIDATION_ERROR");
      }

      const decoded = decodeProvidedImage(imageBase64);
      const firstFrame = await uploadPublicSourceFrame(input.userId, decoded);

      const seconds =
        body.seconds === undefined || body.seconds === null || body.seconds === ""
          ? "5"
          : String(body.seconds).trim();
      const aspectRatio =
        typeof body.aspectRatio === "string" && body.aspectRatio.trim()
          ? body.aspectRatio.trim()
          : typeof body.aspect_ratio === "string" && body.aspect_ratio.trim()
            ? body.aspect_ratio.trim()
            : "16:9";

      /** @type {Record<string, unknown>} */
      const videoBody = {
        prompt,
        mode: "keyframe",
        firstFrame,
        seconds,
        size: "720P",
        aspectRatio,
      };
      if (conversationId) videoBody.conversationId = conversationId;
      if (projectId) videoBody.projectId = projectId;
      if (body.seed !== undefined && body.seed !== null && body.seed !== "") {
        videoBody.seed = body.seed;
      }

      const result = await generateVideo({
        userId: input.userId,
        body: {
          ...videoBody,
          toolId: tool.id,
        },
        signal: input.signal,
      });

      return { toolId: tool.id, kind: "video", ...result };
    }

    default: {
      const never = tool.id;
      throw new HttpError(501, `Tool handler missing for ${never}.`, "TOOL_NOT_IMPLEMENTED");
    }
  }
}

module.exports = { runTool };
