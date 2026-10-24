const crypto = require("crypto");

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

function encryptionKeyMaterial() {
  const raw = process.env.CREDENTIALS_ENCRYPTION_KEY?.trim();
  if (!raw) {
    throw new Error(
      "CREDENTIALS_ENCRYPTION_KEY is not set. Add a 32-byte hex key to backend/.env.local to store user API keys.",
    );
  }
  if (/^[0-9a-f]{64}$/i.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

/**
 * @param {string} plaintext
 */
function encryptSecret(plaintext) {
  const key = encryptionKeyMaterial();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

/**
 * @param {string} payload
 */
function decryptSecret(payload) {
  const key = encryptionKeyMaterial();
  const parts = typeof payload === "string" ? payload.split(".") : [];
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted credential payload.");
  }
  const iv = Buffer.from(parts[0], "base64");
  const tag = Buffer.from(parts[1], "base64");
  const encrypted = Buffer.from(parts[2], "base64");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

/**
 * @param {string} apiKey
 */
function keyHint(apiKey) {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 4) return "****";
  return trimmed.slice(-4);
}

function encryptionConfigured() {
  return Boolean(process.env.CREDENTIALS_ENCRYPTION_KEY?.trim());
}

module.exports = {
  encryptSecret,
  decryptSecret,
  keyHint,
  encryptionConfigured,
};
