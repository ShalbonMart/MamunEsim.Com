import type { Route } from "./+types/api.tempmail.inbox";
import { workerEnvContext } from "~/lib/cloudflare-env";
import { normalizeAddress, readInbox } from "~/lib/mail-store";
import type { InboxResponse, StoredMessage, TempMessage } from "~/lib/tempmail";

/**
 * GET /api/tempmail/inbox?address=<local>@<any configured tempmail domain>
 *   → { address, messages: [{ id, from, subject, date, snippet, … }], updatedAt }
 *
 * Address validation (in mail-store.normalizeAddress) accepts any domain
 * from the shared TEMPMAIL_DOMAINS list (app/lib/domains.ts); addresses on
 * other domains are rejected with 400.
 *
 * GET /api/tempmail/inbox?address=…&id=<message id>
 *   → { address, message: { …, body (full text), html }, updatedAt }
 *
 * Messages are written by the Cloudflare Email Worker handler
 * (workers/email.ts) into the MAIL_KV namespace under `inbox:<address>`
 * whenever Email Routing delivers mail for @mamunesim.com.
 *
 * If the MAIL_KV binding is missing (local dev before setup, or the
 * namespace id was never pasted into wrangler.jsonc), this returns an
 * EMPTY inbox — it never crashes and never fakes messages.
 */

function toSummary(m: StoredMessage): TempMessage {
  return {
    id: m.id,
    from: m.from,
    subject: m.subject,
    preview: m.snippet,
    snippet: m.snippet,
    body: "",
    html: null,
    hasHtml: Boolean(m.html),
    receivedAt: m.date,
    date: m.date,
    read: false,
  };
}

function toFull(m: StoredMessage): TempMessage {
  return { ...toSummary(m), body: m.text, html: m.html };
}

const noStore = { headers: { "Cache-Control": "no-store" } };

export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const address = normalizeAddress(url.searchParams.get("address"));
  const updatedAt = new Date().toISOString();

  if (!address) {
    return Response.json(
      { address: "", messages: [], updatedAt, error: "invalid address" },
      { status: 400, ...noStore },
    );
  }

  let messages: StoredMessage[] = [];
  try {
    const env = context.get(workerEnvContext);
    if (env?.MAIL_KV) {
      messages = await readInbox(env.MAIL_KV, address);
    }
  } catch {
    // Binding/context unavailable — graceful empty inbox (local dev).
    messages = [];
  }

  const id = url.searchParams.get("id");
  if (id) {
    const found = messages.find((m) => m.id === id);
    if (!found) {
      return Response.json(
        { address, message: null, updatedAt, error: "message not found" },
        { status: 404, ...noStore },
      );
    }
    return Response.json({ address, message: toFull(found), updatedAt }, noStore);
  }

  const body: InboxResponse = {
    address,
    messages: messages.map(toSummary),
    updatedAt,
  };
  return Response.json(body, noStore);
}
