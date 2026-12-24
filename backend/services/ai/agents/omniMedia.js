const { HttpError } = require("../../../lib/errors");
const { detectImageMime } = require("../../../lib/imagePayload");

const MAX_MEDIA_CHARS = 6 * 1024 * 1024;
const MAX_MEDIA_BYTES = 4 * 1024 * 1024;
const MAX_MEDIA_PARTS = 4;

const OMNI_SYSTEM_PROMPT = `You are MyAILab's perception assistant.
The user attached images and/or speech. Describe what you see, transcribe spoken words accurately, and answer their question.
Do not invent details that are not in the media. Match their language when obvious (French or English).`;

const DEFAULT_QUESTION = "Describe the attached image and speech. Transcribe any spoken words, then answer.";

/**
 * Sampling for nvidia/nemotron-3-nano-omni-30b-a3b-reasoning.
 * reasoning_budget must stay below max_tokens.
 */
const NEMOTRON_OMNI = {
  id: "nim-nemotron-omni",
  modelKey: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
  displayName: "Nemotron 3 Nano Omni",
  maxTokens: 65536,
  reasoningBudget: 16384,
  temperature: 0.6,
  topP: 0.95,
};

/**
 * @param {unknown} value
 * @returns {string}
 */
function fileType(value) {
  return typeof value === "string" ? value.toLowerCase().split(";")[0].trim() : "";
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function fileName(value) {
  return typeof value === "string" ? value.toLowerCase() : "";
}

/**
 * @param {{ type?: string, name?: string }} file
 * @returns {"image" | "audio" | "image-unsupported" | "audio-unsupported" | null}
 */
function mediaKind(file) {
  const type = fileType(file?.type);
  const name = fileName(file?.name);
  if (type === "image/webp" || name.endsWith(".webp")) return "image-unsupported";
  if (
    type === "image/png"
    || type === "image/jpeg"
    || type === "image/jpg"
    || type === "image/gif"
    || name.endsWith(".png")
    || name.endsWith(".jpg")
    || name.endsWith(".jpeg")
    || name.endsWith(".gif")
  ) {
    return "image";
  }
  if (
    type === "audio/wav"
    || type === "audio/x-wav"
    || type === "audio/wave"
    || type === "audio/mpeg"
    || type === "audio/mp3"
    || type === "audio/flac"
    || type === "audio/x-flac"
    || name.endsWith(".wav")
    || name.endsWith(".mp3")
    || name.endsWith(".flac")
  ) {
    return "audio";
  }
  if (type.startsWith("audio/") || /\.(webm|ogg|m4a|aac)$/.test(name)) return "audio-unsupported";
  return null;
}

/**
 * @param {Array<{ type?: string, name?: string, dataUrl?: string }> | undefined} attachments
 */
function messageHasOmniMedia(attachments) {
  if (!Array.isArray(attachments)) return false;
  return attachments.some((file) => {
    const kind = mediaKind(file);
    return kind === "image" || kind === "audio" || kind === "image-unsupported" || kind === "audio-unsupported";
  });
}

/**
 * @param {Array<{ role?: string, attachments?: Array<{ type?: string, name?: string }> }>} messages
 */
function latestTurnHasOmniMedia(messages) {
  if (!Array.isArray(messages)) return false;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "user") continue;
    return messageHasOmniMedia(message.attachments);
  }
  return false;
}

/**
 * @param {string} raw
 */
function decodeMedia(raw) {
  const cleaned = raw.trim().replace(/^data:[^;]+;base64,/i, "").replace(/\s/g, "");
  if (!cleaned || cleaned.length > MAX_MEDIA_CHARS || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    throw new HttpError(400, "That image or speech file could not be read. Attach it again.", "VALIDATION_ERROR");
  }
  const buffer = Buffer.from(cleaned, "base64");
  if (!buffer.length || buffer.length > MAX_MEDIA_BYTES) {
    throw new HttpError(413, "Each image or speech file must be 4 MB or smaller.", "PAYLOAD_TOO_LARGE");
  }
  return { cleaned, buffer };
}

/**
 * @param {Buffer} buffer
 */
function imageDataUri(buffer, cleaned) {
  if (buffer.length >= 6) {
    const signature = buffer.toString("ascii", 0, 6);
    if (signature === "GIF87a" || signature === "GIF89a") {
      return `data:image/gif;base64,${cleaned}`;
    }
  }
  const detected = detectImageMime(buffer);
  if (detected === "image/png" || detected === "image/jpeg") {
    return `data:${detected};base64,${cleaned}`;
  }
  if (detected === "image/webp") {
    throw new HttpError(400, "Use a PNG, JPEG, or GIF image.", "VALIDATION_ERROR");
  }
  throw new HttpError(400, "Use a PNG, JPEG, or GIF image.", "VALIDATION_ERROR");
}

/**
 * @param {{ type?: string, name?: string }} file
 * @param {string} cleaned
 */
function audioDataUri(file, cleaned) {
  const type = fileType(file.type);
  const name = fileName(file.name);
  let mime = "audio/wav";
  if (type === "audio/mpeg" || type === "audio/mp3" || name.endsWith(".mp3")) mime = "audio/mpeg";
  else if (type === "audio/flac" || type === "audio/x-flac" || name.endsWith(".flac")) mime = "audio/flac";
  else if (
    type === "audio/wav"
    || type === "audio/x-wav"
    || type === "audio/wave"
    || name.endsWith(".wav")
  ) mime = "audio/wav";
  return `data:${mime};base64,${cleaned}`;
}

/**
 * @param {Array<{ name?: string, type?: string, dataUrl?: string, excerpt?: string }>} attachments
 * @returns {{ parts: Array<Record<string, unknown>>, notes: string }}
 */
function mediaPartsFromAttachments(attachments) {
  /** @type {Array<Record<string, unknown>>} */
  const parts = [];
  /** @type {string[]} */
  const notes = [];

  for (const file of attachments) {
    const kind = mediaKind(file);
    if (kind === "image-unsupported") {
      throw new HttpError(400, "Use a PNG, JPEG, or GIF image.", "VALIDATION_ERROR");
    }
    if (kind === "audio-unsupported") {
      throw new HttpError(400, "Speech must be a WAV, MP3, or FLAC file.", "VALIDATION_ERROR");
    }
    if (kind !== "image" && kind !== "audio") {
      const name = typeof file.name === "string" && file.name.trim() ? file.name.trim() : "file";
      const excerpt = typeof file.excerpt === "string" ? file.excerpt.trim().slice(0, 800) : "";
      notes.push(excerpt ? `[${name}]\n${excerpt}` : `[${name}]`);
      continue;
    }

    const raw = typeof file.dataUrl === "string" ? file.dataUrl.trim() : "";
    if (!raw) {
      throw new HttpError(400, "That image or speech file is no longer available. Attach it again.", "VALIDATION_ERROR");
    }
    if (parts.length >= MAX_MEDIA_PARTS) {
      throw new HttpError(400, `Attach at most ${MAX_MEDIA_PARTS} images or speech files.`, "VALIDATION_ERROR");
    }

    const decoded = decodeMedia(raw);
    if (kind === "image") {
      parts.push({
        type: "image_url",
        image_url: { url: imageDataUri(decoded.buffer, decoded.cleaned) },
      });
    } else {
      parts.push({
        type: "audio_url",
        audio_url: { url: audioDataUri(file, decoded.cleaned) },
      });
    }
  }

  return { parts, notes: notes.join("\n\n") };
}

/**
 * @param {Array<{ role?: string, content?: string, attachments?: Array<{ name?: string, type?: string, dataUrl?: string, excerpt?: string }> }>} messages
 */
function buildOmniMessages(messages) {
  let mediaIndex = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "user") continue;
    if (messageHasOmniMedia(message.attachments)) {
      mediaIndex = index;
      break;
    }
  }
  if (mediaIndex < 0) {
    throw new HttpError(400, "Attach an image or a speech file.", "VALIDATION_ERROR");
  }

  const mediaMessage = messages[mediaIndex];
  const extracted = mediaPartsFromAttachments(Array.isArray(mediaMessage.attachments) ? mediaMessage.attachments : []);
  if (extracted.parts.length === 0) {
    throw new HttpError(400, "Attach an image or a speech file.", "VALIDATION_ERROR");
  }

  /** @type {Array<{ role: string, content: string | Array<Record<string, unknown>> }>} */
  const out = [{ role: "system", content: OMNI_SYSTEM_PROMPT }];

  for (let index = 0; index < messages.length; index += 1) {
    const message = messages[index];
    if (!message || (message.role !== "user" && message.role !== "assistant")) continue;
    let text = typeof message.content === "string" ? message.content.trim() : "";
    if (index !== mediaIndex && message.role === "user" && Array.isArray(message.attachments)) {
      const refs = message.attachments
        .map((file) => {
          const name = typeof file.name === "string" ? file.name : "file";
          const excerpt = typeof file.excerpt === "string" ? file.excerpt.trim().slice(0, 800) : "";
          return excerpt ? `[${name}]\n${excerpt}` : `[${name}]`;
        })
        .join("\n\n");
      text = `${refs}\n\n${text}`.trim();
    }
    if (index === mediaIndex) continue;
    if (!text) continue;
    out.push({ role: message.role, content: text });
  }

  const question = typeof mediaMessage.content === "string" ? mediaMessage.content.trim() : "";
  const text = [extracted.notes, question || DEFAULT_QUESTION].filter(Boolean).join("\n\n");
  out.push({
    role: "user",
    content: [{ type: "text", text }, ...extracted.parts],
  });

  return out;
}

/**
 * @param {Array<{ role?: string, attachments?: Array<{ type?: string, name?: string }> }>} messages
 */
function latestTurnHasAudioMedia(messages) {
  if (!Array.isArray(messages)) return false;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "user") continue;
    const attachments = Array.isArray(message.attachments) ? message.attachments : [];
    return attachments.some((file) => {
      const kind = mediaKind(file);
      return kind === "audio" || kind === "audio-unsupported";
    });
  }
  return false;
}

/**
 * Latest user turn has viewable images (PNG/JPEG/GIF), without requiring audio.
 * @param {Array<{ role?: string, attachments?: Array<{ type?: string, name?: string }> }>} messages
 */
function latestTurnHasImageMedia(messages) {
  if (!Array.isArray(messages)) return false;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "user") continue;
    const attachments = Array.isArray(message.attachments) ? message.attachments : [];
    return attachments.some((file) => mediaKind(file) === "image");
  }
  return false;
}

module.exports = {
  NEMOTRON_OMNI,
  OMNI_SYSTEM_PROMPT,
  buildOmniMessages,
  latestTurnHasOmniMedia,
  latestTurnHasAudioMedia,
  latestTurnHasImageMedia,
  mediaPartsFromAttachments,
  mediaKind,
};
