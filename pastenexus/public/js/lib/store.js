const SETTINGS_KEY = "pn.settings";
const HISTORY_KEY = "pn.history";
const BRIDGE_KEY = "pn.bridge";

const DEFAULT_SETTINGS = { apiKey: "", language: "auto", expire: "1w", visibility: "unlisted", burn: false, theme: "system", wrap: false };

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

export function getSettings() {
  return { ...DEFAULT_SETTINGS, ...read(SETTINGS_KEY, {}) };
}

export function saveSettings(patch) {
  const next = { ...getSettings(), ...patch };
  write(SETTINGS_KEY, next);
  return next;
}

export function getHistory() {
  const list = read(HISTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function addHistory(entry) {
  const list = getHistory().filter((e) => e.id !== entry.id);
  list.unshift(entry);
  write(HISTORY_KEY, list.slice(0, 200));
}

export function removeHistory(id) {
  write(HISTORY_KEY, getHistory().filter((e) => e.id !== id));
}

export function findHistory(id) {
  return getHistory().find((e) => e.id === id) || null;
}

export function replaceHistory(list) {
  write(HISTORY_KEY, Array.isArray(list) ? list.slice(0, 200) : []);
}

export function clearHistory() {
  write(HISTORY_KEY, []);
}

export function getBridge() {
  return { devKey: "", userKey: "", username: "", ...read(BRIDGE_KEY, {}) };
}

export function saveBridge(patch) {
  const next = { ...getBridge(), ...patch };
  write(BRIDGE_KEY, next);
  return next;
}
