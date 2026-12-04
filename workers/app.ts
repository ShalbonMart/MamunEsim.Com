import { createRequestHandler, RouterContextProvider } from "react-router";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

interface WorkerExecutionContext {
  waitUntil: (promise: Promise<unknown>) => void;
  passThroughOnException: () => void;
}

export default {
  async fetch(request: Request, _env: unknown, _ctx: WorkerExecutionContext) {
    // No route currently reads Cloudflare env/ctx from the load context;
    // when the Email Worker backend lands, pass them via the context here.
    return requestHandler(request, new RouterContextProvider());
  },
};
