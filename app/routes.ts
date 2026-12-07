import type { RouteConfig } from "@react-router/dev/routes";
import { index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("product/:id", "routes/product.tsx"),
  route("cart", "routes/cart.tsx"),
  route("checkout", "routes/checkout.tsx"),
  route("checkout/success", "routes/checkout-success.tsx"),
  route("tempmail", "routes/tempmail.tsx"),
  route("tempmail/i/:token", "routes/tempmail-inbox.tsx"),
  route("api/tempmail/inbox", "routes/api.tempmail.inbox.ts"),
  route("api/tempmail/attachment", "routes/api.tempmail.attachment.ts"),
  route("api/paddle/webhook", "routes/api.paddle.webhook.ts"),
  route("api/orders", "routes/api.orders.ts"),
] satisfies RouteConfig;
