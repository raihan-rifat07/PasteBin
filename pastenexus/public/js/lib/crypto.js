export const ENCRYPTED_PREFIX = "paste-encrypted:v1:";

const ITERATIONS = 210000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_BYTES = 24;

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function isEncryptedEnvelope(value) {
  return typeof value === "string" && value.startsWith(ENCRYPTED_PREFIX);
}

export function generateKey() {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(KEY_BYTES)));
}

async function deriveKey(passphrase, salt, iterations) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptText(plaintext, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(passphrase, salt, ITERATIONS);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext));
  return [
    ENCRYPTED_PREFIX.replace(/:$/, ""),
    String(ITERATIONS),
    bytesToBase64Url(salt),
    bytesToBase64Url(iv),
    bytesToBase64Url(new Uint8Array(ciphertext)),
  ].join(":");
}

export async function decryptText(envelope, passphrase) {
  const parts = envelope.split(":");
  if (parts.length !== 6 || `${parts[0]}:${parts[1]}:` !== ENCRYPTED_PREFIX) {
    throw new Error("This paste is not in a supported encrypted format.");
  }
  const iterations = Number(parts[2]);
  if (!Number.isFinite(iterations) || iterations <= 0) throw new Error("This paste has an invalid encryption header.");
  const key = await deriveKey(passphrase, base64UrlToBytes(parts[3]), iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64UrlToBytes(parts[4]) }, key, base64UrlToBytes(parts[5]));
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error("That key did not decrypt this paste. Check it and try again.");
  }
}
