import type { Route } from "./+types/api.orders";
import { workerEnvContext } from "~/lib/cloudflare-env";
import { ORDERS_ACCESS_KEY } from "~/lib/paddle";
import { listOrders } from "~/lib/orders-store";

/**
 * GET /api/orders?key=<ORDERS_ACCESS_KEY> — owner's paid-order list.
 *
 * Stopgap until a real admin panel exists (see app/lib/paddle.ts):
 * - While ORDERS_ACCESS_KEY is empty the endpoint is DISABLED → 404.
 * - With a key configured, a missing/wrong key → 403.
 * - On match, returns the orders stored by the Paddle webhook
 *   (newest first, from MAIL_KV `order:` keys).
 */

const noStore = { headers: { "Cache-Control": "no-store" } };

export async function loader({ request, context }: Route.LoaderArgs) {
  const configuredKey = ORDERS_ACCESS_KEY.trim();
  if (!configuredKey) {
    return Response.json(
      { error: "orders endpoint disabled" },
      { status: 404, ...noStore },
    );
  }

  const url = new URL(request.url);
  if (url.searchParams.get("key") !== configuredKey) {
    return Response.json({ error: "forbidden" }, { status: 403, ...noStore });
  }

  let orders: Awaited<ReturnType<typeof listOrders>> = [];
  try {
    const env = context.get(workerEnvContext);
    if (env?.MAIL_KV) {
      orders = await listOrders(env.MAIL_KV, 100);
    }
  } catch {
    orders = [];
  }

  return Response.json(
    { orders, count: orders.length, updatedAt: new Date().toISOString() },
    noStore,
  );
}
