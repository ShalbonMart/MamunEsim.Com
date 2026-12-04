import type { Route } from "./+types/tempmail-inbox";
import { TempMailApp } from "~/components/tempmail";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Temporary Mail — MamunEsim" },
    { name: "robots", content: "noindex" },
  ];
}

/** Private inbox link: /tempmail/i/:token — the token is the only credential. */
export default function TempMailInboxPage({ params }: Route.ComponentProps) {
  return <TempMailApp routeToken={params.token} />;
}
