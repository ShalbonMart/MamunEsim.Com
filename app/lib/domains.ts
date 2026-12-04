/**
 * ── Temporary Mail domains — SINGLE SOURCE OF TRUTH ─────────────────────
 *
 * Every tempmail domain the site serves lives in this one list. It is
 * imported by BOTH the browser UI (address generation, domain selector,
 * private links, recents) and the server (inbox API address validation,
 * mail-store), so the whole system stays in sync from this one edit.
 *
 * HOW TO ADD A SECOND DOMAIN LATER (full guide in README →
 * "Adding a second tempmail domain later"):
 *   1. Add the domain to Cloudflare and point its DNS at Cloudflare.
 *   2. Cloudflare Dashboard → new domain → Email → Email Routing → Enable
 *      (this creates that domain's MX records automatically).
 *   3. Email Routing → Routing rules → Catch-all → "Send to a Worker" →
 *      select this same Worker (mamunesim-com).
 *   4. Add the domain string to the list below, e.g.
 *        export const TEMPMAIL_DOMAINS = ["mamunesim.com", "newdomain.com"];
 *   5. Push / redeploy. The tempmail page then shows a domain selector
 *      automatically — no other code changes are needed.
 *
 * The FIRST entry is the primary domain: it is the default everywhere,
 * and its private links use the short form /tempmail/i/<name> (links for
 * other domains carry the domain in the path — see privateLinkFor in
 * app/lib/tempmail.ts).
 */
export const TEMPMAIL_DOMAINS: readonly string[] = [
  "mamunesim.com",
  "esimdealer.store",
];

/** The default/primary tempmail domain (first entry of TEMPMAIL_DOMAINS). */
export const PRIMARY_TEMPMAIL_DOMAIN: string =
  TEMPMAIL_DOMAINS[0] ?? "mamunesim.com";

/** True when `domain` (any case) is one of the configured tempmail domains. */
export function isTempmailDomain(domain: string): boolean {
  return TEMPMAIL_DOMAINS.includes(domain.trim().toLowerCase());
}

/** Escape a string for safe use inside a RegExp. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
