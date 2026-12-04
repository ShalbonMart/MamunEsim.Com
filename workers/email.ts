import PostalMime from "postal-mime";
import type { WorkerEnv } from "../app/lib/cloudflare-env";
import {
  appendToInbox,
  makeSnippet,
  normalizeAddress,
  stripHtml,
} from "../app/lib/mail-store";
import type { StoredMessage } from "../app/lib/tempmail";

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
    const html = parsed.html?.trim() ? parsed.html : null;
    const text =
      parsed.text?.trim() || (html ? stripHtml(html) : "") || "(no readable content)";
    const date =
      parsed.date && !Number.isNaN(Date.parse(parsed.date))
        ? new Date(parsed.date).toISOString()
        : new Date().toISOString();
    stored = {
      id:
        parsed.messageId?.replace(/[<>]/g, "").trim() ||
        `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      from: formatFrom(parsed, message.from),
      to: recipient,
      subject: parsed.subject?.trim() || "(no subject)",
      date,
      text,
      html,
      snippet: makeSnippet(text),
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
