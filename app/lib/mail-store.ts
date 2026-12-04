import { TEMPMAIL_DOMAINS, escapeRegExp } from "~/lib/domains";
import type { StoredMessage } from "~/lib/tempmail";
import type { MailKVNamespace } from "~/lib/cloudflare-env";

/**
 * Shared KV storage helpers for tempmail inboxes.
 * Used by BOTH the Email Worker handler (workers/email.ts, writes) and
 * the /api/tempmail/inbox route (reads), so the storage format lives in
 * exactly one place.
 *
 * Format: one KV key per recipient address —
 *   key:   `inbox:<lowercase address>`
 *   value: JSON array of StoredMessage, NEWEST first, capped at MAX_MESSAGES.
 */

export const MAX_MESSAGES_PER_INBOX = 50;

export function inboxKey(address: string): string {
  return `inbox:${address.trim().toLowerCase()}`;
}

/**
 * Address validation is driven by the shared TEMPMAIL_DOMAINS list
 * (app/lib/domains.ts): an address is valid when its domain is one of the
 * configured tempmail domains. Add a domain there and it is accepted here
 * (and by the inbox API) automatically — no change needed in this file.
 */
const ADDRESS_PATTERN = new RegExp(
  `^[a-z0-9._%+-]+@(?:${TEMPMAIL_DOMAINS.map(escapeRegExp).join("|")})$`,
);

/** Normalise + validate an address on any configured domain. Returns null if invalid. */
export function normalizeAddress(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const address = raw.trim().toLowerCase();
  return ADDRESS_PATTERN.test(address) ? address : null;
}

export function parseStoredInbox(raw: string | null): StoredMessage[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is StoredMessage =>
        typeof m === "object" && m !== null && typeof (m as StoredMessage).id === "string",
    );
  } catch {
    return [];
  }
}

export async function readInbox(
  kv: MailKVNamespace,
  address: string,
): Promise<StoredMessage[]> {
  try {
    return parseStoredInbox(await kv.get(inboxKey(address)));
  } catch {
    return [];
  }
}

/** Prepend a message (newest first) and cap the list. Returns the new list. */
export async function appendToInbox(
  kv: MailKVNamespace,
  address: string,
  message: StoredMessage,
): Promise<StoredMessage[]> {
  const existing = await readInbox(kv, address);
  const next = [message, ...existing.filter((m) => m.id !== message.id)].slice(
    0,
    MAX_MESSAGES_PER_INBOX,
  );
  await kv.put(inboxKey(address), JSON.stringify(next));
  return next;
}

/**
 * Remove one message (by id) from an inbox and write the list back.
 * Returns the updated list. A no-op (no KV write) when the id is absent.
 */
export async function deleteFromInbox(
  kv: MailKVNamespace,
  address: string,
  id: string,
): Promise<StoredMessage[]> {
  const existing = await readInbox(kv, address);
  const next = existing.filter((m) => m.id !== id);
  if (next.length !== existing.length) {
    await kv.put(inboxKey(address), JSON.stringify(next));
  }
  return next;
}

/** Strip HTML tags to a plain-text version (fallback when a mail is HTML-only). */
export function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

/** One-line snippet for the message list. */
export function makeSnippet(text: string, max = 140): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine;
}
