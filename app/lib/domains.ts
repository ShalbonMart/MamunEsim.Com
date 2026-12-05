/**
 * ── Temporary Mail domains — SINGLE SOURCE OF TRUTH ─────────────────────
 *
 * Tempmail addresses are composed of a BASE domain plus an optional
 * SUBDOMAIN label:  name@[subdomain.]basedomain
 * e.g. james@mamunesim.com, james@t-mobile.mamunesim.com.
 *
 *   BASE_DOMAINS — the plain domains mail can be received on.
 *   SUBDOMAINS   — per base domain, the selectable subdomain labels
 *                  ("None" in the UI = no subdomain = the base itself).
 *
 * TEMPMAIL_DOMAINS is DERIVED from the two lists above (every base
 * domain + every "<sub>.<base>" combination) and stays the flat list
 * the rest of the system validates against: it is imported by BOTH the
 * browser UI (address generation, domain selectors, private links,
 * recents) and the server (inbox API address validation, mail-store),
 * so the whole system stays in sync from this one edit.
 *
 * HOW TO ADD A DOMAIN OR SUBDOMAIN LATER (full guide in README →
 * "Adding a second tempmail domain later"):
 *   1. Add the domain to Cloudflare and point its DNS at Cloudflare.
 *   2. Cloudflare Dashboard → domain → Email → Email Routing → Enable
 *      (this creates that domain's MX records automatically). For a
 *      SUBDOMAIN of an existing domain, enable Email Routing for the
 *      subdomain instead (MX records for the subdomain + catch-all →
 *      this same Worker, mamunesim-com).
 *   3. Email Routing → Routing rules → Catch-all → "Send to a Worker" →
 *      select this same Worker (mamunesim-com).
 *   4. Add the base domain to BASE_DOMAINS below, and/or the label to
 *      SUBDOMAINS[base], e.g. "att" under "mamunesim.com".
 *   5. Push / redeploy. The tempmail page's two selectors (DOMAIN +
 *      SUBDOMAIN) pick the new entries up automatically — no other
 *      code changes are needed.
 *
 * The FIRST base entry is the primary domain: it is the default
 * everywhere, and its plain (no-subdomain) private links use the short
 * form /tempmail/i/<name> (links for other domains carry the domain in
 * the path — see privateLinkFor in app/lib/tempmail.ts).
 */

/** Base domains tempmail can receive on (no subdomain prefix). */
export const BASE_DOMAINS: readonly string[] = [
  "mamunesim.com",
  "esimdealer.store",
];

/**
 * Selectable subdomain labels per base domain. A base domain with an
 * empty list simply has no subdomains — the UI then offers "None" only.
 * NOTE: each subdomain also needs Email Routing set up for it in the
 * Cloudflare dashboard (MX records for the subdomain + catch-all →
 * this Worker), otherwise mail to it never reaches the Worker.
 */
export const SUBDOMAINS: Readonly<Record<string, readonly string[]>> = {
  "mamunesim.com": ["t-mobile", "att", "verizon", "lyca"],
  "esimdealer.store": [],
};

/**
 * Every full mail domain the system accepts: each base domain plus
 * every "<subdomain>.<base>" combination, in that order. Derived —
 * do not edit by hand; edit BASE_DOMAINS / SUBDOMAINS above instead.
 */
export const TEMPMAIL_DOMAINS: readonly string[] = [
  ...BASE_DOMAINS,
  ...BASE_DOMAINS.flatMap((base) =>
    (SUBDOMAINS[base] ?? []).map((sub) => `${sub}.${base}`),
  ),
];

/** The default/primary tempmail domain (first entry of TEMPMAIL_DOMAINS). */
export const PRIMARY_TEMPMAIL_DOMAIN: string =
  TEMPMAIL_DOMAINS[0] ?? "mamunesim.com";

/** True when `domain` (any case) is one of the configured tempmail domains. */
export function isTempmailDomain(domain: string): boolean {
  return TEMPMAIL_DOMAINS.includes(domain.trim().toLowerCase());
}

/** Subdomain labels available under a base domain ([] when none). */
export function subdomainsFor(base: string): readonly string[] {
  return SUBDOMAINS[base.trim().toLowerCase()] ?? [];
}

/** The parts of a full mail domain: its base domain + subdomain label. */
export interface MailDomainParts {
  base: string;
  /** Subdomain label (e.g. "t-mobile"), or null for the plain base domain. */
  subdomain: string | null;
}

/**
 * Split a full mail domain ("t-mobile.mamunesim.com") into
 * { base: "mamunesim.com", subdomain: "t-mobile" }. A plain base domain
 * gives subdomain: null. Returns null when the domain is not a
 * configured tempmail domain at all.
 */
export function splitMailDomain(domain: string): MailDomainParts | null {
  const d = domain.trim().toLowerCase();
  if ((BASE_DOMAINS as readonly string[]).includes(d)) {
    return { base: d, subdomain: null };
  }
  for (const base of BASE_DOMAINS) {
    if (d.endsWith(`.${base}`)) {
      const sub = d.slice(0, d.length - base.length - 1);
      if (subdomainsFor(base).includes(sub)) {
        return { base, subdomain: sub };
      }
    }
  }
  return null;
}

/**
 * Compose a full mail domain from a base domain and an optional
 * subdomain label: composeMailDomain("mamunesim.com", "att") →
 * "att.mamunesim.com"; with null/empty subdomain → the base itself.
 */
export function composeMailDomain(
  base: string,
  subdomain?: string | null,
): string {
  const b = base.trim().toLowerCase();
  const s = subdomain?.trim().toLowerCase();
  return s ? `${s}.${b}` : b;
}

/** Escape a string for safe use inside a RegExp. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
