import {
  BASE_DOMAINS,
  PRIMARY_TEMPMAIL_DOMAIN,
  SUBDOMAINS,
  TEMPMAIL_DOMAINS,
  composeMailDomain,
  isTempmailDomain,
  splitMailDomain,
  subdomainsFor,
  type MailDomainParts,
} from "./domains";

export {
  BASE_DOMAINS,
  SUBDOMAINS,
  TEMPMAIL_DOMAINS,
  PRIMARY_TEMPMAIL_DOMAIN,
  composeMailDomain,
  isTempmailDomain,
  splitMailDomain,
  subdomainsFor,
  type MailDomainParts,
};

/**
 * The primary tempmail domain. Kept for backward compatibility — new code
 * should use the multi-domain helpers from ./domains (TEMPMAIL_DOMAINS)
 * plus addressFor(localPart, domain).
 */
export const TEMPMAIL_DOMAIN = PRIMARY_TEMPMAIL_DOMAIN;

/**
 * Metadata for one attachment of a stored message. The BYTES never live
 * in the inbox JSON — they are stored under a separate KV key
 * (`att:<address>:<messageId>:<index>`, see mail-store.ts). `stored`
 * is false when the attachment exceeded the storage caps and only its
 * metadata was kept (the UI shows it as unavailable / too large).
 */
export interface StoredAttachmentMeta {
  filename: string;
  contentType: string;
  /** Raw byte size of the attachment content. */
  size: number;
  /** Content-ID header value as sent (usually with angle brackets). */
  contentId?: string | null;
  /** Content-Disposition header value ("attachment" / "inline" / …). */
  disposition?: string | null;
  /** True when the bytes were actually written to KV. */
  stored: boolean;
}

/** Attachment metadata as served by the inbox API — meta plus a ready URL. */
export type TempAttachment = StoredAttachmentMeta & { url: string };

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
  /** Attachment details with per-attachment URLs — single-message response only. */
  attachments?: TempAttachment[];
  /** True when the message carries at least one attachment (list summaries too). */
  hasAttachments?: boolean;
  /** Number of attachments on the message (list summaries too). */
  attachmentCount?: number;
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
  /** Attachment metadata (bytes live under separate `att:` KV keys). */
  attachments?: StoredAttachmentMeta[];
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

/**
 * Valid email local part: 1–30 chars, letters/numbers with dots,
 * underscores, hyphens or plus inside (e.g. "james.watson85"). Must
 * start and end with a letter or number, and dots cannot repeat.
 * Case never matters — validation normalizes to lowercase first,
 * matching how addresses are stored and routed.
 */
export const CUSTOM_NAME_PATTERN = /^(?!.*\.\.)[a-z0-9](?:[a-z0-9._%+-]{0,28}[a-z0-9])?$/;

export function isValidCustomName(name: string): boolean {
  return CUSTOM_NAME_PATTERN.test(name.trim().toLowerCase());
}

/**
 * Whether a /tempmail/i/:token route param can be an address local part.
 * Accepts the custom-name pattern (which also covers the 10-hex
 * random-code format). A legacy 32-hex token is 32 chars — over the
 * 30-char limit — so old token links intentionally fail this check and
 * fall back to normal /tempmail behaviour (see component migration note).
 */
export function isValidRouteName(param: string): boolean {
  return parseRouteParam(param) !== null;
}

export function addressFor(
  localPart: string,
  domain: string = PRIMARY_TEMPMAIL_DOMAIN,
): string {
  return `${localPart}@${domain}`;
}

/**
 * Address-based private link. The link carries the address itself, so it
 * opens the same inbox on ANY browser/device — mail is stored server-side
 * keyed by full address.
 *
 * Link scheme (ONE scheme, used everywhere):
 *   primary domain:  /tempmail/i/<localPart>
 *   other domains:   /tempmail/i/<localPart>@<domain>
 * parseRouteParam below is the exact inverse.
 */
export function privateLinkFor(
  localPart: string,
  domain: string = PRIMARY_TEMPMAIL_DOMAIN,
): string {
  const name = localPart.trim().toLowerCase();
  const d = domain.trim().toLowerCase();
  return d === PRIMARY_TEMPMAIL_DOMAIN
    ? `/tempmail/i/${name}`
    : `/tempmail/i/${name}@${d}`;
}

export interface RouteAddress {
  localPart: string;
  domain: string;
}

/**
 * Parse a /tempmail/i/:token route param into { localPart, domain }.
 * Accepts "<localPart>" (primary domain) and "<localPart>@<domain>"
 * (domain must be in TEMPMAIL_DOMAINS). Returns null for anything else —
 * including legacy 32-hex token links, which cannot be resolved.
 */
export function parseRouteParam(param: string): RouteAddress | null {
  let raw = param.trim().toLowerCase();
  try {
    raw = decodeURIComponent(raw);
  } catch { /* keep raw */ }
  const at = raw.lastIndexOf("@");
  if (at === -1) {
    return isValidCustomName(raw)
      ? { localPart: raw, domain: PRIMARY_TEMPMAIL_DOMAIN }
      : null;
  }
  const localPart = raw.slice(0, at);
  const domain = raw.slice(at + 1);
  return isValidCustomName(localPart) && isTempmailDomain(domain)
    ? { localPart, domain }
    : null;
}

/**
 * Split a full address ("name@domain") into { localPart, domain } when
 * the domain is a configured tempmail domain; otherwise null.
 */
export function splitAddress(address: string): RouteAddress | null {
  const raw = address.trim().toLowerCase();
  const at = raw.lastIndexOf("@");
  if (at === -1) return null;
  const localPart = raw.slice(0, at);
  const domain = raw.slice(at + 1);
  return isValidCustomName(localPart) && isTempmailDomain(domain)
    ? { localPart, domain }
    : null;
}

/* ── Recent inboxes (localStorage) ──────────────────────────────────────
 * Every address generated, changed to, or opened via a link is recorded
 * here so the user can get back to recent inboxes from the same browser.
 * The mail itself lives server-side (KV, keyed by address); this list is
 * only a local history of names.
 */
export interface RecentInbox {
  /** Full address, e.g. "jamessmith4821@mamunesim.com" — the list key. */
  address: string;
  localPart: string;
  domain: string;
  createdAt: number;
  lastOpenedAt: number;
}

/** Shape written by the pre-multi-domain version (localPart only). */
interface LegacyRecentInbox {
  localPart?: string;
  createdAt?: number;
  lastOpenedAt?: number;
}

export const RECENT_INBOXES_KEY = "mamunesim:recent-inboxes";
export const MAX_RECENT_INBOXES = 20;

export function loadRecentInboxes(): RecentInbox[] {
  try {
    const raw = localStorage.getItem(RECENT_INBOXES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as (RecentInbox | LegacyRecentInbox)[];
    if (!Array.isArray(parsed)) return [];
    const out: RecentInbox[] = [];
    for (const entry of parsed) {
      if (!entry) continue;
      // New shape: full address present — validate + rebuild from it.
      const withAddress = entry as Partial<RecentInbox>;
      if (typeof withAddress.address === "string") {
        const split = splitAddress(withAddress.address);
        if (!split) continue;
        out.push({
          address: addressFor(split.localPart, split.domain),
          localPart: split.localPart,
          domain: split.domain,
          createdAt: Number(withAddress.createdAt) || Date.now(),
          lastOpenedAt: Number(withAddress.lastOpenedAt) || Date.now(),
        });
        continue;
      }
      // Legacy shape: localPart only — it was on the primary domain.
      const legacy = entry as LegacyRecentInbox;
      const name = String(legacy.localPart ?? "").trim().toLowerCase();
      if (!isValidCustomName(name)) continue;
      out.push({
        address: addressFor(name, PRIMARY_TEMPMAIL_DOMAIN),
        localPart: name,
        domain: PRIMARY_TEMPMAIL_DOMAIN,
        createdAt: Number(legacy.createdAt) || Date.now(),
        lastOpenedAt: Number(legacy.lastOpenedAt) || Date.now(),
      });
    }
    // Dedupe by full address, keep order (most recent first).
    const seen = new Set<string>();
    return out
      .filter((r) => (seen.has(r.address) ? false : (seen.add(r.address), true)))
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

/** Record (or touch) a FULL address in the recent list; returns the new list. */
export function recordRecentInbox(address: string): RecentInbox[] {
  const split = splitAddress(address);
  if (!split) return loadRecentInboxes();
  const full = addressFor(split.localPart, split.domain);
  const now = Date.now();
  const existing = loadRecentInboxes();
  const prev = existing.find((r) => r.address === full);
  const next: RecentInbox[] = [
    {
      address: full,
      localPart: split.localPart,
      domain: split.domain,
      createdAt: prev?.createdAt ?? now,
      lastOpenedAt: now,
    },
    ...existing.filter((r) => r.address !== full),
  ].slice(0, MAX_RECENT_INBOXES);
  saveRecentInboxes(next);
  return next;
}

/** Remove a FULL address from the recent list; returns the new list. */
export function removeRecentInbox(address: string): RecentInbox[] {
  const next = loadRecentInboxes().filter((r) => r.address !== address);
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
