import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const PREFIX = "enc:v1:";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function getEncryptionKey(): Buffer {
  const configuredKey = process.env.TWO_FACTOR_ENCRYPTION_KEY;
  if (!configuredKey || !/^[A-Za-z0-9+/]{43}=$/.test(configuredKey)) {
    throw new Error("TWO_FACTOR_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  }

  const key = Buffer.from(configuredKey, "base64");
  if (key.length !== 32 || key.toString("base64") !== configuredKey) {
    throw new Error("TWO_FACTOR_ENCRYPTION_KEY is invalid");
  }
  return key;
}

export function isEncryptedTotpSecret(value: string): boolean {
  return value.startsWith(PREFIX);
}

export function encryptTotpSecret(secret: string): string {
  if (isEncryptedTotpSecret(secret)) return secret;
  if (!secret.trim()) throw new Error("TOTP secret cannot be empty");

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString("base64url")}:${tag.toString("base64url")}:${ciphertext.toString("base64url")}`;
}

export function decryptTotpSecret(value: string): string {
  const key = getEncryptionKey();
  if (!isEncryptedTotpSecret(value)) return value; // Legacy value; one-off migration re-encrypts these.

  const [ivEncoded, tagEncoded, ciphertextEncoded, extra] = value.slice(PREFIX.length).split(":");
  if (!ivEncoded || !tagEncoded || !ciphertextEncoded || extra !== undefined) {
    throw new Error("Stored TOTP secret has an invalid format");
  }

  const iv = Buffer.from(ivEncoded, "base64url");
  const tag = Buffer.from(tagEncoded, "base64url");
  const ciphertext = Buffer.from(ciphertextEncoded, "base64url");
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES || ciphertext.length === 0) {
    throw new Error("Stored TOTP secret has invalid encrypted data");
  }

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
