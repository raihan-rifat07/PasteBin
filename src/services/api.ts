import { getSettings } from "@/lib/store";
import type {
  BridgeItem,
  CreatePasteInput,
  ExpiryPreset,
  LanguageOption,
  PasteComment,
  PasteCreated,
  PasteFull,
  PasteListItem,
  PasteMeta,
  Revision,
  ServerStatus,
} from "@/types";

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(method: string, path: string, body?: unknown, extraHeaders?: Record<string, string>): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json", ...extraHeaders };
  const { apiKey } = getSettings();
  if (apiKey) headers["X-API-Key"] = apiKey;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError("NETWORK", "Could not reach the server.", 0);
  }

  const type = res.headers.get("content-type") || "";
  if (!type.includes("application/json")) {
    const text = await res.text();
    if (!res.ok) throw new ApiError("HTTP_ERROR", text || `Request failed (${res.status}).`, res.status);
    return text as T;
  }

  const json = (await res.json()) as { success: boolean; data: T; error?: { code?: string; message?: string } };
  if (!json.success) {
    const err = json.error || {};
    throw new ApiError(err.code || "ERROR", err.message || "Request failed.", res.status);
  }
  return json.data;
}

const B = "/api/v1";
const enc = encodeURIComponent;

function passwordHeader(password?: string | null): Record<string, string> | undefined {
  return password ? { "X-Paste-Password": password } : undefined;
}

export const api = {
  languages: () => request<{ default: string; languages: LanguageOption[] }>("GET", `${B}/languages`),
  expiry: () => request<{ default: string; presets: ExpiryPreset[] }>("GET", `${B}/expiry`),
  detect: (content: string) => request<{ language: string }>("POST", `${B}/detect`, { content }),
  status: () => request<ServerStatus>("GET", `${B}/system/status`),
  create: (input: CreatePasteInput) => request<PasteCreated>("POST", `${B}/paste`, input),
  meta: (id: string) => request<PasteMeta>("GET", `${B}/paste/${enc(id)}/meta`),
  view: (id: string, password?: string | null) =>
    request<PasteFull>("POST", `${B}/paste/${enc(id)}/view`, { password: password || undefined }),
  update: (id: string, token: string, input: Record<string, unknown>) =>
    request<PasteMeta>("PUT", `${B}/paste/${enc(id)}`, input, { "X-Delete-Token": token }),
  remove: (id: string, token: string) =>
    request<{ deleted: boolean }>("DELETE", `${B}/paste/${enc(id)}`, undefined, { "X-Delete-Token": token }),
  fork: (id: string, input?: Record<string, unknown>) =>
    request<PasteCreated>("POST", `${B}/paste/${enc(id)}/fork`, input || {}),
  revisions: (id: string, token: string) =>
    request<Revision[]>("GET", `${B}/paste/${enc(id)}/revisions`, undefined, { "X-Delete-Token": token }),
  revision: (id: string, rev: number, token: string) =>
    request<Revision>("GET", `${B}/paste/${enc(id)}/revisions/${rev}`, undefined, { "X-Delete-Token": token }),
  list: (params: Record<string, string | number>) =>
    request<{ items: PasteListItem[]; total: number; limit: number; offset: number }>(
      "GET",
      `${B}/paste?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString()}`,
    ),
  importFrom: (source: string, input: Record<string, unknown>) =>
    request<PasteCreated>("POST", `${B}/paste/import`, { source, ...input }),
  comments: (id: string, password?: string | null) =>
    request<PasteComment[]>("GET", `${B}/paste/${enc(id)}/comments`, undefined, passwordHeader(password)),
  addComment: (id: string, content: string, password?: string | null) =>
    request<PasteComment>("POST", `${B}/paste/${enc(id)}/comments`, { content, password: password || undefined }),
  attachment: async (id: string, password?: string | null): Promise<Blob> => {
    let res: Response;
    try {
      res = await fetch(`${B}/paste/${enc(id)}/attachment`, { headers: passwordHeader(password) });
    } catch {
      throw new ApiError("NETWORK", "Could not reach the server.", 0);
    }
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
      throw new ApiError(json?.error?.code || "ERROR", json?.error?.message || "Download failed.", res.status);
    }
    return res.blob();
  },
  bridge: <T,>(path: string, body?: unknown, headers?: Record<string, string>) =>
    request<T>(body === undefined ? "GET" : "POST", `${B}/bridge/pastebin/${path}`, body, headers),
  endpoints: () => request<{ name: string; version: string; endpoints: string[] }>("GET", B),
};

export type { BridgeItem };
