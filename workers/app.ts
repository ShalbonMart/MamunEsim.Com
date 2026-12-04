import { createRequestHandler, RouterContextProvider } from "react-router";
import { workerEnvContext, type WorkerEnv } from "../app/lib/cloudflare-env";
import { handleEmail, type IncomingEmailMessage } from "./email";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

interface WorkerExecutionContext {
  waitUntil: (promise: Promise<unknown>) => void;
  passThroughOnException: () => void;
}

export default {
  async fetch(request: Request, env: WorkerEnv, _ctx: WorkerExecutionContext) {
    // Hand the Worker env (MAIL_KV etc.) to route loaders via RR context.
    const context = new RouterContextProvider();
    context.set(workerEnvContext, env ?? {});
    return requestHandler(request, context);
  },

  /**
   * Cloudflare Email Routing entry point — invoked for mail sent to
   * @mamunesim.com when the catch-all rule sends to this Worker.
   * See workers/email.ts and README → "Tempmail backend setup".
   */
  async email(message: IncomingEmailMessage, env: WorkerEnv, _ctx: WorkerExecutionContext) {
    await handleEmail(message, env);
  },
};
