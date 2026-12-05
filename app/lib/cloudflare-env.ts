import { createContext } from "react-router";

/**
 * Minimal structural types for the Cloudflare bindings this app uses.
 * We deliberately do NOT depend on @cloudflare/workers-types, so the
 * project typechecks with no real KV namespace created yet.
 */

/** The subset of the Workers KV API this app uses. */
export interface MailKVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

/** Cloudflare Worker environment bindings (see wrangler.jsonc). */
export interface WorkerEnv {
  /** KV namespace holding tempmail inboxes — key `inbox:<address>`. */
  MAIL_KV?: MailKVNamespace;
}

/**
 * React Router load context carrying the Worker env.
 * workers/app.ts sets this on every request; loaders read it with
 * `context.get(workerEnvContext)`. Defaults to `{}` so loaders running
 * outside the Worker (plain `react-router dev`) degrade gracefully.
 */
export const workerEnvContext = createContext<WorkerEnv>({});
