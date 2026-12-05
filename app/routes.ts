import type { RouteConfig } from "@react-router/dev/routes";
import { index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("tempmail", "routes/tempmail.tsx"),
  route("tempmail/i/:token", "routes/tempmail-inbox.tsx"),
  route("api/tempmail/inbox", "routes/api.tempmail.inbox.ts"),
  route("api/tempmail/attachment", "routes/api.tempmail.attachment.ts"),
] satisfies RouteConfig;
