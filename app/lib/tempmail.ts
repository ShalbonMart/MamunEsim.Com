export const TEMPMAIL_DOMAIN = "mamunesim.com";

export interface TempMessage {
  id: string;
  from: string;
  subject: string;
  /** One-line preview shown in the message list (alias: snippet). */
  preview: string;
  snippet: string;
  /** Full plain-text body — only present on the single-message response. */
  body: string;
  /** Full HTML body when the mail had one (render sandboxed, never raw). */
  html?: string | null;
  hasHtml?: boolean;
  receivedAt: string;
  /** Same instant as receivedAt, in the API's `date` field naming. */
  date: string;
  read: boolean;
}

/** A message as stored in Workers KV by the Email Worker handler. */
export interface StoredMessage {
  id: string;
  from: string;
  to: string;
  subject: string;
  /** ISO 8601 receive/send date. */
  date: string;
  text: string;
  html: string | null;
  snippet: string;
}

export interface InboxResponse {
  address: string;
  messages: TempMessage[];
  updatedAt: string;
}

const HEX = "0123456789abcdef";

function randomHex(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => HEX[b % 16]).join("");
}

/**
 * @deprecated Private links no longer use opaque tokens — the link now
 * carries the address local part itself (see privateLinkFor). Kept only
 * so older imports do not break.
 */
export function generateToken(): string {
  return randomHex(32);
}

/**
 * Generation mode A — "Random code": random 10-hex-char local part,
 * e.g. a09274d7fc@mamunesim.com
 */
export function generateLocalPart(): string {
  return randomHex(10);
}

/** True for the 10-hex random-code format produced by generateLocalPart. */
export function isRandomCodeName(name: string): boolean {
  return /^[0-9a-f]{10}$/.test(name);
}

/* ── Generation mode B — "USA name" ─────────────────────────────────────
 * Attractive American-style usernames built from common US first/last
 * names, concatenated (dots are not allowed in local parts) with an
 * optional number suffix to reduce collisions, e.g. jamessmith,
 * jamessmith4821, smithjames24.
 */
export const US_FIRST_NAMES = [
  "james", "mary", "john", "patricia", "robert", "jennifer", "michael",
  "linda", "william", "elizabeth", "david", "barbara", "richard", "susan",
  "joseph", "jessica", "thomas", "sarah", "charles", "karen", "daniel",
  "nancy", "matthew", "lisa", "anthony", "betty", "mark", "margaret",
  "donald", "sandra", "steven", "ashley", "paul", "kimberly", "andrew",
  "emily", "joshua", "michelle", "kevin", "dorothy", "brian", "amanda",
  "ryan", "melissa", "jacob", "deborah",
];

export const US_LAST_NAMES = [
  "smith", "johnson", "williams", "brown", "jones", "garcia", "miller",
  "davis", "rodriguez", "martinez", "hernandez", "lopez", "gonzalez",
  "wilson", "anderson", "thomas", "taylor", "moore", "jackson", "martin",
  "lee", "perez", "thompson", "white", "harris", "sanchez", "clark",
  "ramirez", "lewis", "robinson", "walker", "young", "allen", "king",
  "wright", "scott", "torres", "nguyen", "hill", "flores", "green",
  "adams", "nelson", "baker", "hall", "rivera", "campbell", "mitchell",
];

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** Generation mode B — a nice USA-style username, e.g. emilyjohnson731. */
export function generateUSAName(): string {
  const first = pick(US_FIRST_NAMES);
  const last = pick(US_LAST_NAMES);
  const roll = Math.random();
  if (roll < 0.3) return `${first}${last}`;
  if (roll < 0.75) {
    // 2–4 digit suffix
    const digits = Math.random() < 0.5 ? 2 : Math.random() < 0.75 ? 3 : 4;
    const num = Math.floor(10 ** (digits - 1) + Math.random() * 9 * 10 ** (digits - 1));
    return `${first}${last}${num}`;
  }
  const num = Math.floor(10 + Math.random() * 90);
  return `${last}${first}${num}`;
}

/** Friendly random suggestion for the Change dialog — now a USA name. */
export function generateCustomSuggestion(): string {
  return generateUSAName();
}

export const CUSTOM_NAME_PATTERN = /^[a-z0-9]{4,30}$/;

export function isValidCustomName(name: string): boolean {
  return CUSTOM_NAME_PATTERN.test(name);
}

/**
 * Whether a /tempmail/i/:token route param can be an address local part.
 * Accepts the custom-name pattern (which also covers the 10-hex
 * random-code format). A legacy 32-hex token is 32 chars — over the
 * 30-char limit — so old token links intentionally fail this check and
 * fall back to normal /tempmail behaviour (see component migration note).
 */
export function isValidRouteName(param: string): boolean {
  return isValidCustomName(param.toLowerCase());
}

export function addressFor(localPart: string): string {
  return `${localPart}@${TEMPMAIL_DOMAIN}`;
}

/**
 * Address-based private link: /tempmail/i/<localPart>.
 * The link carries the address itself, so it opens the same inbox on ANY
 * browser/device — mail is stored server-side keyed by address.
 */
export function privateLinkFor(localPart: string): string {
  return `/tempmail/i/${localPart}`;
}

/* ── Recent inboxes (localStorage) ──────────────────────────────────────
 * Every address generated, changed to, or opened via a link is recorded
 * here so the user can get back to recent inboxes from the same browser.
 * The mail itself lives server-side (KV, keyed by address); this list is
 * only a local history of names.
 */
export interface RecentInbox {
  localPart: string;
  createdAt: number;
  lastOpenedAt: number;
}

export const RECENT_INBOXES_KEY = "mamunesim:recent-inboxes";
export const MAX_RECENT_INBOXES = 20;

export function loadRecentInboxes(): RecentInbox[] {
  try {
    const raw = localStorage.getItem(RECENT_INBOXES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentInbox[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r) => r && isValidCustomName(String(r.localPart ?? "")))
      .slice(0, MAX_RECENT_INBOXES);
  } catch {
    return [];
  }
}

function saveRecentInboxes(list: RecentInbox[]) {
  try {
    localStorage.setItem(
      RECENT_INBOXES_KEY,
      JSON.stringify(list.slice(0, MAX_RECENT_INBOXES)),
    );
  } catch { /* ignore */ }
}

/** Record (or touch) an address in the recent list; returns the new list. */
export function recordRecentInbox(localPart: string): RecentInbox[] {
  const name = localPart.trim().toLowerCase();
  if (!isValidCustomName(name)) return loadRecentInboxes();
  const now = Date.now();
  const existing = loadRecentInboxes();
  const prev = existing.find((r) => r.localPart === name);
  const next: RecentInbox[] = [
    { localPart: name, createdAt: prev?.createdAt ?? now, lastOpenedAt: now },
    ...existing.filter((r) => r.localPart !== name),
  ].slice(0, MAX_RECENT_INBOXES);
  saveRecentInboxes(next);
  return next;
}

/** Remove an address from the recent list; returns the new list. */
export function removeRecentInbox(localPart: string): RecentInbox[] {
  const next = loadRecentInboxes().filter((r) => r.localPart !== localPart);
  saveRecentInboxes(next);
  return next;
}

export interface TempMailSettings {
  autoRefresh: boolean;
  sound: boolean;
  avatars: boolean;
  notifications: boolean;
  markAsRead: boolean;
  showDeleted: boolean;
}

export const DEFAULT_SETTINGS: TempMailSettings = {
  autoRefresh: true,
  sound: true,
  avatars: true,
  notifications: false,
  markAsRead: true,
  showDeleted: true,
};
