export type Visibility = "public" | "unlisted" | "encrypted";
export type ThemePreference = "system" | "light" | "dark";

export interface PasteMeta {
  id: string;
  title: string | null;
  language: string;
  visibility: Visibility;
  encrypted: boolean;
  protected: boolean;
  burn_after_read: boolean;
  discussion: boolean;
  comment_count: number;
  has_attachment: boolean;
  attachment_filename: string | null;
  attachment_mime: string | null;
  attachment_size: number | null;
  views: number;
  size_bytes: number;
  line_count: number;
  source_url: string | null;
  forked_from: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string | null;
  url?: string;
  raw_url?: string;
  download_url?: string;
}

export interface PasteFull extends PasteMeta {
  content: string;
}

export interface PasteCreated extends PasteMeta {
  delete_token: string;
}

export interface PasteListItem {
  id: string;
  title: string | null;
  language: string;
  views: number;
  size_bytes: number;
  line_count: number;
  encrypted: boolean;
  protected: boolean;
  created_at: string;
  expires_at: string | null;
  url?: string;
}

export interface PasteComment {
  id: number;
  content: string;
  created_at: string;
}

export interface Revision {
  revision: number;
  title: string | null;
  language: string;
  size_bytes: number;
  created_at: string;
  content?: string;
}

export interface LanguageOption {
  id: string;
  label: string;
}

export interface ExpiryPreset {
  value: string;
  label: string;
}

export interface ServerStatus {
  version: string;
  create_requires_api_key: boolean;
  pastebin_bridge: boolean;
  limits: { max_bytes: number; max_bytes_with_key: number };
  total_pastes: number;
  total_bytes: number;
  total_views: number;
  public_pastes: number;
  encrypted_pastes: number;
  protected_pastes: number;
  top_languages: { language: string; count: number }[];
}

export interface Settings {
  apiKey: string;
  language: string;
  expire: string;
  visibility: Visibility;
  burn: boolean;
  theme: ThemePreference;
  wrap: boolean;
}

export interface HistoryEntry {
  id: string;
  title?: string | null;
  language?: string;
  encrypted?: boolean;
  protected?: boolean;
  visibility?: string;
  delete_token?: string;
  created_at?: string;
  expires_at?: string | null;
}

export interface BridgeSettings {
  devKey: string;
  userKey: string;
  username: string;
}

export interface BridgeItem {
  id: string;
  title?: string | null;
  url: string;
  format?: string | null;
  views?: number | null;
  size_bytes?: number | null;
}

export interface AttachmentInput {
  filename: string | null;
  mime: string | null;
  /** base64 bytes; client-encrypted envelope bytes for encrypted pastes */
  data: string;
}

export interface CreatePasteInput {
  content: string;
  title?: string;
  language?: string;
  visibility?: Visibility;
  password?: string;
  burn_after_read?: boolean;
  discussion?: boolean;
  attachment?: AttachmentInput;
  expire?: string;
  slug?: string;
}
