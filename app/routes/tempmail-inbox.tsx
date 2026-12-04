import type { Route } from "./+types/tempmail-inbox";
import { TempMailApp } from "~/components/tempmail";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Temporary Mail — MamunEsim" },
    { name: "robots", content: "noindex" },
  ];
}

/**
 * Address-based private link: /tempmail/i/:token — despite the param name,
 * :token carries the address itself (mail is stored server-side keyed by
 * full address, so the link opens the same inbox on any device):
 *   /tempmail/i/jamessmith4821                  → jamessmith4821@mamunesim.com
 *   /tempmail/i/jamessmith4821@newdomain.com    → that name on a second
 *     configured domain (see TEMPMAIL_DOMAINS in app/lib/domains.ts).
 * TempMailApp parses the param with parseRouteParam (app/lib/tempmail.ts).
 *
 * Migration note: links from the pre-address version carried a random
 * 32-hex token whose mapping existed only in one browser's localStorage,
 * so they cannot be resolved — they fail validation and fall back to
 * normal /tempmail behaviour.
 */
export default function TempMailInboxPage({ params }: Route.ComponentProps) {
  return <TempMailApp routeName={params.token} />;
}
