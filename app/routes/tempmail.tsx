import type { Route } from "./+types/tempmail";
import { TempMailApp } from "~/components/tempmail";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Temporary Mail — MamunEsim" },
    {
      name: "description",
      content:
        "Free private temporary mail on @mamunesim.com. Receive-only inbox for sign-ups and verification codes — no sign-up, never expires.",
    },
  ];
}

export default function TempMailPage() {
  return <TempMailApp />;
}
