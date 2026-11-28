import { getSettings } from "./store.js";

export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request(method, path, body, extraHeaders) {
  const headers = { Accept: "application/json", ...extraHeaders };
  const { apiKey } = getSettings();
  if (apiKey) headers["X-API-Key"] = apiKey;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError("NETWORK", "Could not reach the server.", 0);
  }

  const type = res.headers.get("content-type") || "";
  if (!type.includes("application/json")) {
    const text = await res.text();
    if (!res.ok) throw new ApiError("HTTP_ERROR", text || `Request failed (${res.status}).`, res.status);
    return text;
  }

  const json = await res.json();
  if (!json.success) {
    const err = json.error || {};
    throw new ApiError(err.code || "ERROR", err.message || "Request failed.", res.status);
  }
  return json.data;
}

const B = "/api/v1";

export const api = {
  languages: () => request("GET", `${B}/languages`),
  expiry: () => request("GET", `${B}/expiry`),
  detect: (content) => request("POST", `${B}/detect`, { content }),
  status: () => request("GET", `${B}/system/status`),
  create: (input) => request("POST", `${B}/paste`, input),
  meta: (id) => request("GET", `${B}/paste/${encodeURIComponent(id)}/meta`),
  view: (id, password) => request("POST", `${B}/paste/${encodeURIComponent(id)}/view`, { password }),
  update: (id, token, input) => request("PUT", `${B}/paste/${encodeURIComponent(id)}`, input, { "X-Delete-Token": token }),
  remove: (id, token) => request("DELETE", `${B}/paste/${encodeURIComponent(id)}`, undefined, { "X-Delete-Token": token }),
  fork: (id, input) => request("POST", `${B}/paste/${encodeURIComponent(id)}/fork`, input || {}),
  revisions: (id, token) => request("GET", `${B}/paste/${encodeURIComponent(id)}/revisions`, undefined, { "X-Delete-Token": token }),
  revision: (id, rev, token) => request("GET", `${B}/paste/${encodeURIComponent(id)}/revisions/${rev}`, undefined, { "X-Delete-Token": token }),
  list: (params) => request("GET", `${B}/paste?${new URLSearchParams(params).toString()}`),
  importFrom: (source, input) => request("POST", `${B}/paste/import`, { source, ...input }),
  bridge: (path, body, headers) => request(body === undefined ? "GET" : "POST", `${B}/bridge/pastebin/${path}`, body, headers),
  endpoints: () => request("GET", B),
};
