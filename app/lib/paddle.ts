/**
 * ─────────────────────────────────────────────────────────────────────────
 *  Paddle Billing configuration — OWNER: fill these in from your Paddle
 *  dashboard (https://vendors.paddle.com) once the account is verified.
 * ─────────────────────────────────────────────────────────────────────────
 *
 *  HOW TO GO LIVE (owner checklist):
 *  1. PADDLE_CLIENT_TOKEN — Paddle dashboard → Developer Tools →
 *     Authentication → Client-side tokens → create a token, paste it here.
 *     (Use a *sandbox* token while PADDLE_ENV is "sandbox".)
 *  2. PADDLE_ENV — "sandbox" for test mode, "live" for real payments.
 *  3. PRICE_MAP — Paddle dashboard → Catalog → Products / Prices. Create
 *     one product + one USD price per store product below, then paste each
 *     price id (looks like "pri_01j…") next to the matching product id.
 *     Products WITHOUT a mapped price cannot be paid for by card — their
 *     Buy / Checkout buttons automatically fall back to the existing
 *     WhatsApp order flow (no fake prices are ever invented).
 *  4. PADDLE_WEBHOOK_SECRET — Paddle dashboard → Developer Tools →
 *     Notifications → add a destination for
 *     https://mamunesim.com/api/paddle/webhook (event: transaction.completed)
 *     and paste its signing secret ("pdl_ntfset_…" / shown once at setup).
 *     Until this is set, webhook orders are stored but flagged UNVERIFIED.
 *  5. ORDERS_ACCESS_KEY — any long random string you invent. While it is
 *     empty, GET /api/orders is DISABLED (404). Once set, you can read
 *     paid orders at  /api/orders?key=<your key>  — stopgap until a real
 *     admin panel exists. Keep it secret.
 *
 *  NOTE on prices: the storefront shows BDT (৳) list prices from
 *  app/lib/products.ts. Paddle prices are created in USD in the Paddle
 *  dashboard, so the card checkout charges the PADDLE (USD) price — the
 *  amount the buyer sees inside the Paddle overlay is the real charge.
 */

/**
 * Public client-side token (safe to embed in frontend code — it can only
 * open checkouts, never touch the account). Created in the owner's Paddle
 * dashboard on 2026-12-08. This is a LIVE token, matching PADDLE_ENV below.
 */
export const PADDLE_CLIENT_TOKEN = "live_4aa9449e23f3cb8f4ff19666fdc";

export const PADDLE_ENV: "sandbox" | "live" = "live";

/** productId (from app/lib/products.ts) → Paddle price id ("pri_…"). */
export const PRICE_MAP: Record<string, string> = {
  // "tmobile-esim": "pri_01jxxxxxxxxxxxxxxxxxxxxxxx",
  // "http-172-tmobile": "pri_01jxxxxxxxxxxxxxxxxxxxxxxx",
};

export const PADDLE_WEBHOOK_SECRET = "";

export const ORDERS_ACCESS_KEY = "";

/* ── Derived helpers ──────────────────────────────────────────────────── */

/** True when the client token is present — Paddle.js can be initialised. */
export function isPaddleConfigured(): boolean {
  return PADDLE_CLIENT_TOKEN.trim().length > 0;
}

/** The Paddle price id for a product, or null when it has none mapped. */
export function paddlePriceIdFor(productId: string): string | null {
  const id = PRICE_MAP[productId];
  return id && id.trim().length > 0 ? id : null;
}

/** True when this product can be paid for by card right now. */
export function canPayByCard(productId: string): boolean {
  return isPaddleConfigured() && paddlePriceIdFor(productId) !== null;
}

/* ── Paddle.js v2 loader (client only) ────────────────────────────────── */

export interface PaddleCheckoutItem {
  priceId: string;
  quantity: number;
}

export interface PaddleOpenOptions {
  items: PaddleCheckoutItem[];
  customerEmail: string;
  customData: Record<string, string>;
  successUrl: string;
  onCompleted?: (transactionId: string | null) => void;
}

interface PaddleEvent {
  name?: string;
  data?: { transaction_id?: string; id?: string };
}

interface PaddleGlobal {
  Environment: { set: (env: "sandbox" | "production") => void };
  Initialize: (opts: {
    token: string;
    eventCallback?: (event: PaddleEvent) => void;
  }) => void;
  Checkout: {
    open: (opts: {
      items: PaddleCheckoutItem[];
      customer?: { email: string };
      customData?: Record<string, string>;
      settings?: { successUrl?: string; displayMode?: "overlay" };
    }) => void;
  };
}

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

const PADDLE_SCRIPT_SRC = "https://cdn.paddle.com/paddle/v2/paddle.js";
let paddlePromise: Promise<PaddleGlobal | null> | null = null;
let completionHandler: ((transactionId: string | null) => void) | null = null;

/**
 * Load Paddle.js (once) and initialise it with the configured token.
 * Resolves to null when Paddle is not configured or the script fails —
 * callers must fall back to the WhatsApp flow in that case.
 */
export function loadPaddle(): Promise<PaddleGlobal | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!isPaddleConfigured()) return Promise.resolve(null);
  if (!paddlePromise) {
    paddlePromise = new Promise((resolve) => {
      const finish = () => {
        const paddle = window.Paddle;
        if (!paddle) return resolve(null);
        try {
          if (PADDLE_ENV === "sandbox") paddle.Environment.set("sandbox");
          paddle.Initialize({
            token: PADDLE_CLIENT_TOKEN,
            eventCallback: (event) => {
              if (event?.name === "checkout.completed" && completionHandler) {
                completionHandler(
                  event.data?.transaction_id ?? event.data?.id ?? null,
                );
                completionHandler = null;
              }
            },
          });
          resolve(paddle);
        } catch {
          resolve(null);
        }
      };
      if (window.Paddle) return finish();
      const existing = document.querySelector<HTMLScriptElement>(
        `script[src="${PADDLE_SCRIPT_SRC}"]`,
      );
      if (existing) {
        existing.addEventListener("load", finish, { once: true });
        existing.addEventListener("error", () => resolve(null), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = PADDLE_SCRIPT_SRC;
      script.async = true;
      script.addEventListener("load", finish, { once: true });
      script.addEventListener("error", () => resolve(null), { once: true });
      document.head.appendChild(script);
    });
  }
  return paddlePromise;
}

/**
 * Open the Paddle overlay checkout. Returns false when Paddle could not
 * be loaded/configured — the caller then falls back to WhatsApp.
 */
export async function openPaddleCheckout(
  opts: PaddleOpenOptions,
): Promise<boolean> {
  const paddle = await loadPaddle();
  if (!paddle) return false;
  try {
    completionHandler = opts.onCompleted ?? null;
    paddle.Checkout.open({
      items: opts.items,
      customer: opts.customerEmail ? { email: opts.customerEmail } : undefined,
      customData: opts.customData,
      settings: { successUrl: opts.successUrl, displayMode: "overlay" },
    });
    return true;
  } catch {
    return false;
  }
}
