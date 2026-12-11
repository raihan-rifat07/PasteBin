import type { BridgeSettings, HistoryEntry, Settings } from "@/types";

const SETTINGS_KEY = "pn.settings";
const HISTORY_KEY = "pn.history";
const BRIDGE_KEY = "pn.bridge";

const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  language: "auto",
  expire: "1w",
  visibility: "unlisted",
  burn: false,
  theme: "system",
  wrap: false,
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked; settings simply do not persist
  }
}

export function getSettings(): Settings {
  return { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(SETTINGS_KEY, {}) };
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  write(SETTINGS_KEY, next);
  return next;
}

export function getHistory(): HistoryEntry[] {
  const list = read<HistoryEntry[]>(HISTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function addHistory(entry: HistoryEntry): void {
  const list = getHistory().filter((e) => e.id !== entry.id);
  list.unshift(entry);
  write(HISTORY_KEY, list.slice(0, 200));
}

export function removeHistory(id: string): void {
  write(HISTORY_KEY, getHistory().filter((e) => e.id !== id));
}

export function findHistory(id: string): HistoryEntry | null {
  return getHistory().find((e) => e.id === id) || null;
}

export function replaceHistory(list: HistoryEntry[]): void {
  write(HISTORY_KEY, Array.isArray(list) ? list.slice(0, 200) : []);
}

export function clearHistory(): void {
  write(HISTORY_KEY, []);
}

export function getBridge(): BridgeSettings {
  return { devKey: "", userKey: "", username: "", ...read<Partial<BridgeSettings>>(BRIDGE_KEY, {}) };
}

export function saveBridge(patch: Partial<BridgeSettings>): BridgeSettings {
  const next = { ...getBridge(), ...patch };
  write(BRIDGE_KEY, next);
  return next;
}
