import PostalMime from "postal-mime";
import type { WorkerEnv } from "../app/lib/cloudflare-env";
import { escapeRegExp } from "../app/lib/domains";
import {
  MAX_ATTACHMENTS_PER_MESSAGE,
  MAX_ATTACHMENT_BYTES,
  MAX_MESSAGE_ATTACHMENT_BYTES,
  appendToInbox,
  attachmentUrlFor,
  base64ToBytes,
  makeSnippet,
  normalizeAddress,
  saveAttachment,
  stripHtml,
} from "../app/lib/mail-store";
import type { StoredAttachmentMeta, StoredMessage } from "../app/lib/tempmail";

/**
 * Cloudflare Email Routing handler.
 *
 * Email Routing invokes this for every incoming message to @mamunesim.com
 * when the domain's catch-all rule is set to "Send to a Worker" → this
 * Worker (see README → "Tempmail backend setup"). The parsed message is
 * stored in the MAIL_KV namespace under `inbox:<recipient address>`,
 * where /api/tempmail/inbox reads it back for the /tempmail page.
 *
 * Design rule: NEVER reject mail because of a parse/storage hiccup if we
 * can avoid it — a dropped verification code is worse than a rough copy.
 * Only a missing KV binding is fatal (logged loudly), because then there
 * is genuinely nowhere to put the message.
 */

/** Minimal shape of Cloudflare's ForwardableEmailMessage we rely on. */
export interface IncomingEmailMessage {
  readonly from: string;
  readonly to: string;
  readonly headers: Headers;
  readonly raw: ReadableStream<Uint8Array>;
  setReject(reason: string): void;
  forward(rcptTo: string, headers?: Headers): Promise<void>;
  reply(message: unknown): Promise<void>;
}

type ParsedEmail = Awaited<ReturnType<typeof PostalMime.parse>>;
type ParsedAttachment = NonNullable<ParsedEmail["attachments"]>[number];

/** Raw bytes of one parsed attachment, whatever shape postal-mime returned. */
function attachmentBytes(att: ParsedAttachment): Uint8Array {
  const content = att.content;
  if (typeof content === "string") {
    return att.encoding === "base64"
      ? base64ToBytes(content)
      : new TextEncoder().encode(content);
  }
  if (content instanceof Uint8Array) return content;
  return new Uint8Array(content);
}

/**
 * Point every `cid:` reference to a stored inline attachment at the
 * attachment endpoint instead, so inline images (carrier eSIM QR codes
 * are the classic case) actually render in the reader. Handles the
 * common reference forms — src="cid:xxx", src='cid:xxx', url(cid:xxx) —
 * with the Content-ID bare or wrapped in <>, in any letter case.
 */
function rewriteCidReferences(
  html: string,
  address: string,
  messageId: string,
  metas: StoredAttachmentMeta[],
): string {
  let out = html;
  metas.forEach((meta, index) => {
    if (!meta.stored || !meta.contentId) return;
    const bare = meta.contentId.replace(/[<>]/g, "").trim();
    if (!bare) return;
    const url = attachmentUrlFor(address, messageId, index);
    for (const ref of [`cid:${bare}`, `cid:<${bare}>`]) {
      out = out.replace(new RegExp(escapeRegExp(ref), "gi"), () => url);
    }
  });
  return out;
}

/**
 * Store attachment bytes under their own KV keys (caps enforced in
 * mail-store constants) and collect the metas for the inbox JSON.
 * Attachments skipped by the caps keep their meta with stored:false.
 * Also rewrites cid: references in the HTML to the stored attachments.
 */
async function processAttachments(
  kv: NonNullable<WorkerEnv["MAIL_KV"]>,
  address: string,
  messageId: string,
  attachments: ParsedAttachment[],
  html: string | null,
): Promise<{ metas: StoredAttachmentMeta[]; html: string | null }> {
  const metas: StoredAttachmentMeta[] = [];
  let total = 0;
  for (let i = 0; i < attachments.length; i++) {
    const att = attachments[i];
    let bytes: Uint8Array | null = null;
    try {
      bytes = attachmentBytes(att);
    } catch {
      bytes = null;
    }
    const size = bytes ? bytes.byteLength : 0;
    const meta: StoredAttachmentMeta = {
      filename: att.filename?.trim() || `attachment-${i + 1}`,
      contentType: att.mimeType?.trim() || "application/octet-stream",
      size,
      contentId: att.contentId ?? null,
      disposition: att.disposition ?? null,
      stored: false,
    };
    const withinCaps =
      bytes !== null &&
      i < MAX_ATTACHMENTS_PER_MESSAGE &&
      size <= MAX_ATTACHMENT_BYTES &&
      total + size <= MAX_MESSAGE_ATTACHMENT_BYTES;
    if (bytes && withinCaps) {
      try {
        await saveAttachment(kv, address, messageId, i, meta.filename, meta.contentType, bytes);
        meta.stored = true;
        total += size;
      } catch (err) {
        console.error("[tempmail] attachment save failed:", err);
      }
    }
    metas.push(meta);
  }
  return {
    metas,
    html: html ? rewriteCidReferences(html, address, messageId, metas) : html,
  };
}

function formatFrom(parsed: ParsedEmail, envelopeFrom: string): string {
  const from = parsed.from;
  if (from && "address" in from && from.address) {
    return from.name ? `${from.name} <${from.address}>` : from.address;
  }
  if (from && "group" in from && from.group?.length) {
    const first = from.group[0];
    return first.name ? `${first.name} <${first.address}>` : first.address;
  }
  return envelopeFrom;
}

export async function handleEmail(
  message: IncomingEmailMessage,
  env: WorkerEnv,
): Promise<void> {
  const recipient = normalizeAddress(message.to);
  if (!recipient) {
    // Not an address on our domain — nothing we can file it under.
    console.log(`[tempmail] skipping mail for non-domain recipient: ${message.to}`);
    return;
  }

  const kv = env.MAIL_KV;
  if (!kv) {
    // Nowhere to store. Log loudly — this means wrangler.jsonc is missing
    // the MAIL_KV binding or it was never deployed. We still do not call
    // setReject: the sender should not get a bounce for our config error.
    console.error(
      "[tempmail] MAIL_KV binding is missing — incoming mail cannot be stored. " +
        "Create the KV namespace and set its id in wrangler.jsonc (see README).",
    );
    return;
  }

  let stored: StoredMessage;
  try {
    const parsed = await PostalMime.parse(message.raw);
    const rawHtml = parsed.html?.trim() ? parsed.html : null;
    const text =
      parsed.text?.trim() || (rawHtml ? stripHtml(rawHtml) : "") || "(no readable content)";
    const date =
      parsed.date && !Number.isNaN(Date.parse(parsed.date))
        ? new Date(parsed.date).toISOString()
        : new Date().toISOString();
    // The FINAL stored message id — attachment keys and cid: URLs are
    // built with it, so it is settled before attachments are processed.
    const id =
      parsed.messageId?.replace(/[<>]/g, "").trim() ||
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    let html = rawHtml;
    let attachmentMetas: StoredAttachmentMeta[] = [];
    try {
      const processed = await processAttachments(
        kv,
        recipient,
        id,
        parsed.attachments ?? [],
        rawHtml,
      );
      attachmentMetas = processed.metas;
      html = processed.html;
    } catch (err) {
      // Attachment trouble must never lose the mail itself.
      console.error("[tempmail] attachment processing failed, storing without:", err);
    }
    stored = {
      id,
      from: formatFrom(parsed, message.from),
      to: recipient,
      subject: parsed.subject?.trim() || "(no subject)",
      date,
      text,
      html,
      snippet: makeSnippet(text),
      ...(attachmentMetas.length ? { attachments: attachmentMetas } : {}),
    };
  } catch (err) {
    // Parse failed — still file SOMETHING under the recipient so the user
    // can see that mail arrived, instead of silently dropping it.
    console.error("[tempmail] postal-mime parse failed, storing fallback:", err);
    stored = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      from: message.from,
      to: recipient,
      subject: message.headers.get("subject") ?? "(no subject)",
      date: new Date().toISOString(),
      text: "(This message could not be parsed automatically.)",
      html: null,
      snippet: "(This message could not be parsed automatically.)",
    };
  }

  try {
    await appendToInbox(kv, recipient, stored);
    console.log(`[tempmail] stored mail for ${recipient}: ${stored.subject}`);
  } catch (err) {
    console.error(`[tempmail] KV write failed for ${recipient}:`, err);
  }
}
