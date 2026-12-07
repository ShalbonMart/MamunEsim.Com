import type { Route } from "./+types/api.paddle.webhook";
import { workerEnvContext } from "~/lib/cloudflare-env";
import { PRICE_MAP, PADDLE_WEBHOOK_SECRET } from "~/lib/paddle";
import { saveOrder, type StoredOrder } from "~/lib/orders-store";
import { PRODUCTS } from "~/lib/products";

/**
 * POST /api/paddle/webhook — Paddle Billing notification receiver.
 *
 * Point a Paddle notification destination at this URL for the
 * `transaction.completed` event (see app/lib/paddle.ts for setup).
 *
 * Signature: Paddle sends `Paddle-Signature: ts=<unix>;h1=<hex hmac>`.
 * When PADDLE_WEBHOOK_SECRET is configured we verify
 * HMAC-SHA256(secret, "<ts>:<raw body>") against every h1 (constant-time
 * compare) and reject mismatches with 401. When NO secret is configured
 * (setup not finished yet) the event is accepted but the stored order is
 * flagged `verified: false` — never treat unverified orders as proof of
 * payment until the secret is set.
 *
 * On transaction.completed the order is stored in MAIL_KV under
 * `order:<transaction id>` (see app/lib/orders-store.ts). Unknown event
 * types are acknowledged with 200 and ignored, so Paddle does not retry
 * events we do not care about.
 */

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Returns true (verified), false (bad signature), or null (no secret set). */
async function verifySignature(
  request: Request,
  rawBody: string,
): Promise<boolean | null> {
  const secret = PADDLE_WEBHOOK_SECRET.trim();
  if (!secret) return null;
  const header = request.headers.get("paddle-signature") ?? "";
  const parts = Object.fromEntries(
    header.split(";").map((kv) => {
      const idx = kv.indexOf("=");
      return [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()];
    }),
  );
  const ts = parts["ts"];
  const candidates = header
    .split(";")
    .map((kv) => kv.trim())
    .filter((kv) => kv.startsWith("h1="))
    .map((kv) => kv.slice(3));
  if (!ts || candidates.length === 0) return false;
  const expected = await hmacSha256Hex(secret, `${ts}:${rawBody}`);
  return candidates.some((h1) => timingSafeEqual(h1, expected));
}

interface PaddleTransactionItem {
  quantity?: number;
  price?: { id?: string; product_id?: string };
  product?: { id?: string; name?: string };
}

interface PaddleWebhookBody {
  event_type?: string;
  event_id?: string;
  data?: {
    id?: string;
    status?: string;
    currency_code?: string;
    customer?: { email?: string };
    custom_data?: Record<string, unknown> | null;
    details?: { totals?: { grand_total?: string } };
    items?: PaddleTransactionItem[];
  };
}

/** Reverse-lookup: Paddle price id → our product (for order line names). */
function productForPriceId(priceId: string | undefined) {
  if (!priceId) return undefined;
  const productId = Object.keys(PRICE_MAP).find((k) => PRICE_MAP[k] === priceId);
  return productId ? PRODUCTS.find((p) => p.id === productId) : undefined;
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "method not allowed" }, { status: 405 });
  }

  const rawBody = await request.text();

  const verified = await verifySignature(request, rawBody);
  if (verified === false) {
    return Response.json({ error: "invalid signature" }, { status: 401 });
  }

  let body: PaddleWebhookBody;
  try {
    body = JSON.parse(rawBody) as PaddleWebhookBody;
  } catch {
    return Response.json({ error: "invalid json" }, { status: 400 });
  }

  // Only completed transactions create orders; everything else is a
  // friendly 200 so Paddle stops retrying events we do not handle.
  const data = body.data;
  const transactionId = data?.id;
  if (body.event_type !== "transaction.completed" || !data || !transactionId) {
    return Response.json({ ok: true, ignored: body.event_type ?? null });
  }

  const customData = (data.custom_data ?? {}) as Record<string, unknown>;

  // Prefer the structured item list we sent in customData (it carries our
  // product ids); fall back to the transaction's own items + price map.
  let items: StoredOrder["items"] = [];
  if (typeof customData.items === "string") {
    try {
      const parsed = JSON.parse(customData.items) as Array<{
        productId?: string;
        name?: string;
        quantity?: number;
      }>;
      if (Array.isArray(parsed)) {
        items = parsed
          .filter((i) => typeof i.productId === "string")
          .map((i) => ({
            productId: i.productId!,
            name:
              i.name ??
              PRODUCTS.find((p) => p.id === i.productId)?.name ??
              i.productId!,
            quantity: typeof i.quantity === "number" ? i.quantity : 1,
          }));
      }
    } catch {
      /* fall through to transaction items */
    }
  }
  if (items.length === 0 && Array.isArray(data.items)) {
    items = data.items.map((item) => {
      const ours = productForPriceId(item.price?.id);
      return {
        productId: ours?.id ?? item.product?.id ?? item.price?.id ?? "unknown",
        name: ours?.name ?? item.product?.name ?? "Paddle item",
        quantity: item.quantity ?? 1,
        priceId: item.price?.id,
      };
    });
  }

  const order: StoredOrder = {
    id: transactionId,
    transactionId,
    status: "paid",
    verified: verified === true,
    eventType: body.event_type,
    amount: data.details?.totals?.grand_total ?? null,
    currency: data.currency_code ?? null,
    customerEmail:
      data.customer?.email ??
      (typeof customData.buyerEmail === "string" ? customData.buyerEmail : null),
    items,
    customData,
    receivedAt: new Date().toISOString(),
  };

  try {
    const env = context.get(workerEnvContext);
    if (env?.MAIL_KV) {
      await saveOrder(env.MAIL_KV, order);
    } else {
      console.warn("[paddle] MAIL_KV binding missing — order not stored", order.transactionId);
    }
  } catch (err) {
    // 500 → Paddle retries the notification later.
    console.error("[paddle] failed to store order", order.transactionId, err);
    return Response.json({ error: "storage failed" }, { status: 500 });
  }

  return Response.json({ ok: true, stored: order.transactionId, verified: order.verified });
}
