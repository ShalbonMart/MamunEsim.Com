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
 * :token IS the address local part (e.g. /tempmail/i/jamessmith4821 opens
 * jamessmith4821@mamunesim.com on any device; mail is stored server-side
 * keyed by address).
 *
 * Migration note: links from the previous version carried a random 32-hex
 * token whose mapping existed only in one browser's localStorage, so they
 * cannot be resolved — TempMailApp validates the param as an address name
 * (4–30 chars) and falls back to normal /tempmail behaviour for them.
 */
export default function TempMailInboxPage({ params }: Route.ComponentProps) {
  return <TempMailApp routeName={params.token} />;
}
