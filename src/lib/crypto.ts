// End-to-end encryption, ported faithfully from the original vanilla
// frontend. The envelope format must never change, or old links break:
//   paste-encrypted:v1:<iterations>:<salt b64url>:<iv b64url>:<ciphertext b64url>
// Key derivation: PBKDF2-HMAC-SHA256, 210k iterations, AES-256-GCM.
// The passphrase travels in the URL fragment (#key=...), never to the server.

export const ENCRYPTED_PREFIX = "paste-encrypted:v1:";

const ITERATIONS = 210000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_BYTES = 24;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function isEncryptedEnvelope(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(ENCRYPTED_PREFIX);
}

export function generateKey(): string {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(KEY_BYTES)));
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBytes(plain: Uint8Array, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(passphrase, salt, ITERATIONS);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, plain as BufferSource);
  return [
    ENCRYPTED_PREFIX.replace(/:$/, ""),
    String(ITERATIONS),
    bytesToBase64Url(salt),
    bytesToBase64Url(iv),
    bytesToBase64Url(new Uint8Array(ciphertext)),
  ].join(":");
}

export async function decryptBytes(envelope: string, passphrase: string): Promise<Uint8Array> {
  const parts = envelope.split(":");
  if (parts.length !== 6 || `${parts[0]}:${parts[1]}:` !== ENCRYPTED_PREFIX) {
    throw new Error("This paste is not in a supported encrypted format.");
  }
  const iterations = Number(parts[2]);
  if (!Number.isFinite(iterations) || iterations <= 0) throw new Error("This paste has an invalid encryption header.");
  const key = await deriveKey(passphrase, base64UrlToBytes(parts[3]), iterations);
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64UrlToBytes(parts[4]) as BufferSource },
      key,
      base64UrlToBytes(parts[5]) as BufferSource,
    );
    return new Uint8Array(plain);
  } catch {
    throw new Error("That key did not decrypt this paste. Check it and try again.");
  }
}

export async function encryptText(plaintext: string, passphrase: string): Promise<string> {
  return encryptBytes(new TextEncoder().encode(plaintext), passphrase);
}

export async function decryptText(envelope: string, passphrase: string): Promise<string> {
  return new TextDecoder().decode(await decryptBytes(envelope, passphrase));
}

// Attachment payloads for encrypted pastes: the real filename and mime are
// embedded in the encrypted plaintext (JSON header line + raw bytes), so the
// server only ever sees opaque ciphertext with no filename.
export interface AttachmentPayload {
  filename: string;
  mime: string;
  bytes: Uint8Array;
}

export async function encryptAttachment(file: File, passphrase: string): Promise<string> {
  const header = new TextEncoder().encode(JSON.stringify({ filename: file.name, mime: file.type || "application/octet-stream" }));
  const body = new Uint8Array(await file.arrayBuffer());
  const plain = new Uint8Array(header.length + 1 + body.length);
  plain.set(header, 0);
  plain[header.length] = 0x0a;
  plain.set(body, header.length + 1);
  return encryptBytes(plain, passphrase);
}

export async function decryptAttachment(envelope: string, passphrase: string): Promise<AttachmentPayload> {
  const plain = await decryptBytes(envelope, passphrase);
  const split = plain.indexOf(0x0a);
  if (split < 0) throw new Error("Attachment payload is malformed.");
  const meta = JSON.parse(new TextDecoder().decode(plain.slice(0, split))) as { filename?: string; mime?: string };
  return {
    filename: meta.filename || "attachment",
    mime: meta.mime || "application/octet-stream",
    bytes: plain.slice(split + 1),
  };
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
