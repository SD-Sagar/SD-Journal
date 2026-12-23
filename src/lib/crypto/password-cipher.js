import crypto from "node:crypto";

const CIPHER_PREFIX = "enc:v1:";
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

/**
 * Derives the 32-byte AES-256 key strictly on the server from PASSWORD_ENCRYPTION_KEY.
 * Never import this file from client components.
 */
function getServerKey() {
  const raw = process.env.PASSWORD_ENCRYPTION_KEY?.trim();
  if (!raw) {
    throw new Error(
      "Missing PASSWORD_ENCRYPTION_KEY on the server. Add a 64-char hex secret to .env.local and Vercel environment variables."
    );
  }

  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }

  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

export function isEncryptedPassword(value) {
  return typeof value === "string" && value.startsWith(CIPHER_PREFIX);
}

/**
 * Encrypts a plaintext password with AES-256-GCM using a unique random 96-bit IV.
 * Output format: enc:v1:<base64_iv>:<base64_auth_tag>:<base64_ciphertext>
 */
export function encryptPassword(plaintext) {
  if (plaintext === null || plaintext === undefined || plaintext === "") {
    return "";
  }
  const str = String(plaintext);
  if (isEncryptedPassword(str)) {
    return str;
  }

  const key = getServerKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([cipher.update(str, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${CIPHER_PREFIX}${iv.toString("base64")}:${authTag.toString(
    "base64"
  )}:${encrypted.toString("base64")}`;
}

/**
 * Decrypts a stored password string. Legacy plaintext rows (without `enc:v1:`)
 * pass through safely so they can be auto-upgraded on read/save.
 */
export function decryptPassword(storedValue) {
  if (!storedValue) return "";
  if (typeof storedValue !== "string") return "";
  if (!isEncryptedPassword(storedValue)) {
    return storedValue;
  }

  const payload = storedValue.slice(CIPHER_PREFIX.length);
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted password payload.");
  }

  const [ivB64, tagB64, ctB64] = parts;
  const key = getServerKey();
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(ctB64, "base64");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
