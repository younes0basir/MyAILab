const { HttpError } = require("../../lib/errors");
const { chatCompletion } = require("./orchestrator/nvidiaIntegrateClient");
const { NEMOTRON_OMNI, mediaKind, mediaPartsFromAttachments } = require("./agents/omniMedia");

const TRANSCRIBE_PROMPT =
  "Transcribe the attached speech exactly as spoken. Return only the transcript text, with no labels or commentary. If there is no speech, return an empty string.";

/**
 * @param {unknown} value
 * @returns {string}
 */
function transcriptFromCompletion(value) {
  if (!value || typeof value !== "object") return "";
  const choice = Array.isArray(value.choices) ? value.choices[0] : null;
  const message = choice && typeof choice === "object" ? choice.message : null;
  const content = message && typeof message === "object" ? message.content : "";
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part === "object" && typeof part.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }
  return "";
}

/**
 * Transcribe a WAV, MP3, or FLAC clip with Nemotron Omni.
 * @param {object} input
 * @param {string} input.userId
 * @param {{ name?: string, type?: string, dataUrl?: string }} input.audio
 * @param {AbortSignal} [input.signal]
 * @returns {Promise<string>}
 */
async function transcribeSpeech(input) {
  const audio = input.audio && typeof input.audio === "object" ? input.audio : {};
  const kind = mediaKind(audio);
  if (kind === "audio-unsupported") {
    throw new HttpError(400, "Speech must be a WAV, MP3, or FLAC file.", "VALIDATION_ERROR");
  }
  if (kind !== "audio") {
    throw new HttpError(400, "Attach a WAV, MP3, or FLAC speech file.", "VALIDATION_ERROR");
  }

  const extracted = mediaPartsFromAttachments([audio]);
  if (extracted.parts.length === 0) {
    throw new HttpError(400, "That speech file could not be read. Try recording again.", "VALIDATION_ERROR");
  }

  const payload = await chatCompletion({
    model: NEMOTRON_OMNI.modelKey,
    messages: [
      {
        role: "system",
        content: "You transcribe speech. Reply with the spoken words only.",
      },
      {
        role: "user",
        content: [{ type: "text", text: TRANSCRIBE_PROMPT }, ...extracted.parts],
      },
    ],
    thinking: false,
    maxTokens: 1024,
    temperature: 0.1,
    userId: input.userId,
    signal: input.signal,
  });

  const text = transcriptFromCompletion(payload);
  if (!text) {
    throw new HttpError(502, "No speech was transcribed. Try again.", "TRANSCRIBE_EMPTY");
  }
  return text;
}

module.exports = { transcribeSpeech };
