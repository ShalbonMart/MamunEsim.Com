import type { MailKVNamespace } from "~/lib/cloudflare-env";

/**
 * Paid-order storage for Paddle checkouts.
 *
 * Orders live in the SAME KV namespace as tempmail (MAIL_KV), under the
 * `order:` key prefix so they can never collide with `inbox:` keys:
 *   key:   `order:<paddle transaction id>`
 *   value: JSON StoredOrder
 * A small index key (`orders:index`, JSON array of transaction ids,
 * newest first) lets /api/orders list orders without a KV list() call.
 */

export interface StoredOrderItem {
  productId: string;
  name: string;
  quantity: number;
  priceId?: string;
}

export interface StoredOrder {
  /** Paddle transaction id — also the KV key suffix. */
  id: string;
  transactionId: string;
  status: "paid";
  /** True when the webhook signature verified against the configured secret. */
  verified: boolean;
  eventType: string;
  amount: string | null;
  currency: string | null;
  customerEmail: string | null;
  items: StoredOrderItem[];
  /** Fulfilment info the buyer entered (name, phone, IMEI/EID, notes…). */
  customData: Record<string, unknown>;
  receivedAt: string;
}

const ORDER_INDEX_KEY = "orders:index";
const MAX_INDEXED_ORDERS = 200;

export function orderKey(transactionId: string): string {
  return `order:${transactionId}`;
}

async function readIndex(kv: MailKVNamespace): Promise<string[]> {
  try {
    const raw = await kv.get(ORDER_INDEX_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

/** Store an order and put its id at the front of the index. */
export async function saveOrder(
  kv: MailKVNamespace,
  order: StoredOrder,
): Promise<void> {
  await kv.put(orderKey(order.transactionId), JSON.stringify(order));
  const index = await readIndex(kv);
  const next = [
    order.transactionId,
    ...index.filter((id) => id !== order.transactionId),
  ].slice(0, MAX_INDEXED_ORDERS);
  await kv.put(ORDER_INDEX_KEY, JSON.stringify(next));
}

/** Read orders newest-first (skips ids whose record has gone missing). */
export async function listOrders(
  kv: MailKVNamespace,
  limit = 100,
): Promise<StoredOrder[]> {
  const index = await readIndex(kv);
  const orders: StoredOrder[] = [];
  for (const id of index.slice(0, limit)) {
    try {
      const raw = await kv.get(orderKey(id));
      if (!raw) continue;
      const parsed = JSON.parse(raw) as StoredOrder;
      if (parsed && typeof parsed.transactionId === "string") orders.push(parsed);
    } catch {
      /* skip corrupt record */
    }
  }
  return orders;
}
