import type { Route } from "./+types/api.tempmail.inbox";
import type { InboxResponse } from "~/lib/tempmail";

/**
 * GET /api/tempmail/inbox?address=<local>@mamunesim.com
 *
 * Returns the inbox for a temporary address as JSON.
 *
 * ── CURRENT STATE ────────────────────────────────────────────────────────
 * No mail backend is connected yet, so this always returns an EMPTY inbox.
 * We deliberately do NOT fake incoming messages.
 *
 * ── TODO: real inbound mail via Cloudflare ───────────────────────────────
 * 1. Cloudflare Dashboard -> mamunesim.com -> Email -> Email Routing:
 *    enable it and add a catch-all rule that sends mail to an Email Worker.
 * 2. In that Email Worker (`email()` handler), parse the message
 *    (e.g. with `postal-mime`) and store it, keyed by recipient address:
 *      - KV:    key `inbox:<address>` -> JSON array of messages, or
 *      - D1:    an `messages` table (address, from, subject, body, received_at)
 * 3. Bind that same KV/D1 to THIS Worker in wrangler.jsonc
 *    (kv_namespaces / d1_databases) and read it here in the loader,
 *    returning the stored messages in the shape below.
 * 4. (Optional hardening) sign the /tempmail/i/:token private links and
 *    verify the token maps to the requested address before returning mail.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const address = url.searchParams.get("address") ?? "";

  const body: InboxResponse = {
    address,
    messages: [],
    updatedAt: new Date().toISOString(),
  };

  return Response.json(body, {
    headers: { "Cache-Control": "no-store" },
  });
}
