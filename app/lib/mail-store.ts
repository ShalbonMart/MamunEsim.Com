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
 *
 * Attachment BYTES live under separate keys (never inside the inbox JSON):
 *   key:   `att:<lowercase address>:<messageId>:<index>`
 *   value: JSON envelope { filename, contentType, data } where data is
 *          the base64 of the raw bytes.
 */

export const MAX_MESSAGES_PER_INBOX = 50;

/** Storage caps for attachments (raw, pre-base64 byte counts). */
export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
export const MAX_MESSAGE_ATTACHMENT_BYTES = 12 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_MESSAGE = 10;

export function inboxKey(address: string): string {
  return `inbox:${address.trim().toLowerCase()}`;
}

export function attachmentKey(address: string, messageId: string, index: number): string {
  return `att:${address.trim().toLowerCase()}:${messageId}:${index}`;
}

/** Public URL of the attachment endpoint for one stored attachment. */
export function attachmentUrlFor(address: string, messageId: string, index: number): string {
  return (
    `/api/tempmail/attachment?address=${encodeURIComponent(address)}` +
    `&id=${encodeURIComponent(messageId)}&index=${index}`
  );
}

/** Chunked base64 encode — safe for multi-MB arrays (no argument spreading). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

/** Base64 decode to bytes. Throws on malformed input — callers catch. */
export function base64ToBytes(data: string): Uint8Array<ArrayBuffer> {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

interface AttachmentEnvelope {
  filename: string;
  contentType: string;
  data: string;
}

/** Write one attachment's bytes to its own KV key as a JSON envelope. */
export async function saveAttachment(
  kv: MailKVNamespace,
  address: string,
  messageId: string,
  index: number,
  filename: string,
  contentType: string,
  bytes: Uint8Array,
): Promise<void> {
  const envelope: AttachmentEnvelope = {
    filename,
    contentType,
    data: bytesToBase64(bytes),
  };
  await kv.put(attachmentKey(address, messageId, index), JSON.stringify(envelope));
}

/** Read one attachment back from KV. Returns null when absent/corrupt. */
export async function readAttachment(
  kv: MailKVNamespace,
  address: string,
  messageId: string,
  index: number,
): Promise<{ filename: string; contentType: string; bytes: Uint8Array<ArrayBuffer> } | null> {
  try {
    const raw = await kv.get(attachmentKey(address, messageId, index));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AttachmentEnvelope>;
    if (typeof parsed.data !== "string") return null;
    return {
      filename:
        typeof parsed.filename === "string" && parsed.filename
          ? parsed.filename
          : `attachment-${index + 1}`,
      contentType:
        typeof parsed.contentType === "string" && parsed.contentType
          ? parsed.contentType
          : "application/octet-stream",
      bytes: base64ToBytes(parsed.data),
    };
  } catch {
    return null;
  }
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
 * Also deletes the removed message's attachment keys (indexes come from
 * its stored metas — only `stored: true` entries have a KV key).
 * Returns the updated list. A no-op (no KV write) when the id is absent.
 */
export async function deleteFromInbox(
  kv: MailKVNamespace,
  address: string,
  id: string,
): Promise<StoredMessage[]> {
  const existing = await readInbox(kv, address);
  const removed = existing.find((m) => m.id === id);
  const next = existing.filter((m) => m.id !== id);
  if (next.length !== existing.length) {
    await kv.put(inboxKey(address), JSON.stringify(next));
    if (removed?.attachments?.length && typeof kv.delete === "function") {
      await Promise.all(
        removed.attachments.map(async (meta, index) => {
          if (!meta.stored) return;
          try {
            await kv.delete(attachmentKey(address, id, index));
          } catch {
            // A leftover attachment key is harmless — never fail the delete.
          }
        }),
      );
    }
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
