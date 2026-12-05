import type { Route } from "./+types/api.tempmail.attachment";
import { workerEnvContext } from "~/lib/cloudflare-env";
import { normalizeAddress, readAttachment } from "~/lib/mail-store";

/**
 * GET /api/tempmail/attachment?address=<addr>&id=<message id>&index=<n>
 *   → the raw bytes of one stored attachment.
 *
 * Attachment bytes are written by the Email Worker handler
 * (workers/email.ts) into MAIL_KV under `att:<address>:<messageId>:<index>`
 * (JSON envelope with base64 data — see app/lib/mail-store.ts). This route
 * is what the reader's inline images (rewritten cid: URLs), previews,
 * media players and download buttons point at.
 *
 * The address is validated with the same normalizeAddress as the inbox
 * API (any configured TEMPMAIL_DOMAINS domain; anything else → 400).
 * A missing/unreadable attachment → 404.
 *
 * Media-ish types (image/*, video/*, audio/*, application/pdf,
 * text/plain) are served `inline` so the browser renders/plays them;
 * everything else — and any type with &download=1 — is served as an
 * attachment download with an RFC-safe filename.
 */

const noStore = { "Cache-Control": "no-store" } as const;

function isInlineType(contentType: string): boolean {
  const ct = contentType.toLowerCase();
  return (
    ct.startsWith("image/") ||
    ct.startsWith("video/") ||
    ct.startsWith("audio/") ||
    ct === "application/pdf" ||
    ct === "text/plain"
  );
}

/** Content-Disposition with an ASCII-safe filename + UTF-8 filename* when needed. */
function contentDisposition(kind: "inline" | "attachment", filename: string): string {
  const fallback =
    filename.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_").trim() || "attachment";
  let value = `${kind}; filename="${fallback}"`;
  if (fallback !== filename) {
    value += `; filename*=UTF-8''${encodeURIComponent(filename)}`;
  }
  return value;
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const address = normalizeAddress(url.searchParams.get("address"));
  const id = url.searchParams.get("id");
  const indexRaw = url.searchParams.get("index");
  const index = indexRaw === null || indexRaw.trim() === "" ? NaN : Number(indexRaw);

  if (!address || !id || !Number.isInteger(index) || index < 0) {
    return Response.json(
      { error: "invalid parameters" },
      { status: 400, headers: { ...noStore } },
    );
  }

  let attachment: Awaited<ReturnType<typeof readAttachment>> = null;
  try {
    const env = context.get(workerEnvContext);
    if (env?.MAIL_KV) {
      attachment = await readAttachment(env.MAIL_KV, address, id, index);
    }
  } catch {
    attachment = null;
  }

  if (!attachment) {
    return Response.json(
      { error: "attachment not found" },
      { status: 404, headers: { ...noStore } },
    );
  }

  const download = url.searchParams.get("download") === "1";
  const disposition =
    !download && isInlineType(attachment.contentType) ? "inline" : "attachment";

  return new Response(attachment.bytes, {
    headers: {
      "Content-Type": attachment.contentType,
      "Content-Disposition": contentDisposition(disposition, attachment.filename),
      "Content-Length": String(attachment.bytes.byteLength),
      ...noStore,
    },
  });
}
