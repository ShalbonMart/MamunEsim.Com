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

/** 32-char hex token used in the private link /tempmail/i/:token */
export function generateToken(): string {
  return randomHex(32);
}

/** Random 10-hex-char local part, e.g. a09274d7fc@mamunesim.com */
export function generateLocalPart(): string {
  return randomHex(10);
}

const NAME_WORDS = [
  "violet", "harper", "river", "nova", "luna", "orbit", "pixel", "amber",
  "cobalt", "meadow", "sonic", "velvet", "harbor", "quartz", "willow", "zephyr",
];

/** Friendly random suggestion for the Change dialog (name + number). */
export function generateCustomSuggestion(): string {
  const word = () =>
    NAME_WORDS[Math.floor(Math.random() * NAME_WORDS.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${word()}${word()}${num}`;
}

export const CUSTOM_NAME_PATTERN = /^[a-z0-9]{4,30}$/;

export function isValidCustomName(name: string): boolean {
  return CUSTOM_NAME_PATTERN.test(name);
}

export function addressFor(localPart: string): string {
  return `${localPart}@${TEMPMAIL_DOMAIN}`;
}

export function privateLinkFor(token: string): string {
  return `/tempmail/i/${token}`;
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
