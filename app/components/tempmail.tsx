import { motion } from "motion/react";
import {
  Accordion, Button, Card, Drawer, Input, ListBox, Modal, Select, Switch,
} from "@heroui/react";
import {
  Ban, Check, ChevronLeft, Copy, Download, Eye, EyeOff, File, FileAudio,
  FileImage, FileText, FileVideo, History, Paperclip,
  Pencil, Save,
  ShieldCheck, Shuffle, Timer, Trash2, X,
} from "lucide-react";
import * as React from "react";
import { Link, useLocation } from "react-router";
import { formatBDT, PRODUCTS } from "~/lib/products";
import {
  BASE_DOMAINS, DEFAULT_SETTINGS, TEMPMAIL_DOMAINS, addressFor,
  composeMailDomain, generateLocalPart, generateUSAName, isTempmailDomain,
  isValidCustomName, parseRouteParam, privateLinkFor, recordRecentInbox,
  removeRecentInbox, splitAddress, splitMailDomain, subdomainsFor,
  type RecentInbox, type TempAttachment, type TempMailSettings, type TempMessage,
} from "~/lib/tempmail";
import { cn } from "~/lib/utils";

const STORAGE_KEY = "mamunesim-tempmail";

const readIdsKey = (addr: string) => `mamunesim-tempmail-read:${addr}`;

function loadReadIds(addr: string): Set<string> {
  try {
    const raw = localStorage.getItem(readIdsKey(addr));
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch { /* ignore */ }
  return new Set();
}

function saveReadIds(addr: string, ids: Set<string>) {
  try {
    localStorage.setItem(readIdsKey(addr), JSON.stringify([...ids].slice(-200)));
  } catch { /* ignore */ }
}

/**
 * Split a stored `From` value ("T-Mobile USA <donotreply@…>" as written by
 * the Email Worker, or a bare address) into display name + email address
 * for the reference-style inbox rows.
 */
function parseSender(from: string): { name: string; email: string } {
  const m = from.match(/^(.*?)\s*<([^>]+)>$/);
  if (m) {
    const name = m[1].replace(/^"|"$/g, "").trim();
    return { name: name || m[2], email: m[2] };
  }
  return { name: from, email: from };
}

/**
 * Avatar initials from a sender display name — first letters of the first
 * two words, e.g. "T-Mobile USA" → "TU".
 */
function senderInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.match(/[a-zA-Z0-9]/)?.[0] ?? "?";
  const second = words[1]?.match(/[a-zA-Z0-9]/)?.[0] ?? "";
  return (first + second).toUpperCase();
}

/** "just now" / "1 minute ago" / "12 hours ago" / "2 days ago" style. */
function formatRelativeTime(value: string | number): string {
  const t = typeof value === "number" ? value : new Date(value).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Date.now() - t;
  if (diff < 45_000) return "just now";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return days === 1 ? "1 day ago" : `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? "1 month ago" : `${months} months ago`;
  const years = Math.floor(days / 365);
  return years === 1 ? "1 year ago" : `${years} years ago`;
}

/**
 * CSS injected into the reader iframe: forces fixed-width email layouts
 * (600–700px table designs like Chime/T-Mobile mails) to flow within the
 * frame width instead of being cut off, and wraps long unbroken text.
 */
const EMAIL_FLUID_CSS = [
  "html,body{margin:0;padding:0}",
  "*{max-width:100%!important;box-sizing:border-box}",
  "img{height:auto!important}",
  "video,iframe{max-width:100%!important}",
  "video{height:auto!important}",
  "table{table-layout:auto!important}",
  "body{word-wrap:break-word;overflow-wrap:break-word}",
  "pre{white-space:pre-wrap;word-wrap:break-word}",
].join("");

/**
 * Prepare a stored HTML mail for the reader iframe: the document gets a
 * viewport meta + the fluid CSS above in its head. Mails that are already
 * full documents get the head content injected into their own <head>
 * (or a fresh <head> after <html>) instead of a nested wrapper.
 */
function buildEmailSrcDoc(html: string): string {
  const head = `<meta name="viewport" content="width=device-width, initial-scale=1"><style>${EMAIL_FLUID_CSS}</style>`;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}${head}`);
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (m) => `${m}<head>${head}</head>`);
  }
  return `<!doctype html><html><head>${head}</head><body>${html}</body></html>`;
}

/**
 * Fixed height of the reader body viewport: the reader card does NOT
 * grow with the mail's length — long mails scroll inside this area,
 * short mails leave the white sheet filling the same height.
 */
const READER_BODY_CLASS = "h-[clamp(300px,60dvh,640px)]";

/** Human-readable byte size for attachment rows ("812 B", "24.5 KB", "1.2 MB"). */
function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const exp = Math.min(Math.floor(Math.log10(size) / 3), units.length - 1);
  const value = size / 10 ** (3 * exp);
  return `${exp === 0 || value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[exp]}`;
}

type AttachmentKind = "image" | "video" | "audio" | "pdf" | "file";

function attachmentKind(contentType: string): AttachmentKind {
  const ct = contentType.toLowerCase();
  if (ct.startsWith("image/")) return "image";
  if (ct.startsWith("video/")) return "video";
  if (ct.startsWith("audio/")) return "audio";
  if (ct === "application/pdf") return "pdf";
  return "file";
}

const ATTACHMENT_ICONS: Record<AttachmentKind, typeof File> = {
  image: FileImage,
  video: FileVideo,
  audio: FileAudio,
  pdf: FileText,
  file: File,
};

/**
 * One attachment in the reader's Attachments section. Rendering follows
 * the type: images get an inline preview (tap opens the full image in a
 * new tab), video/audio get native players, everything else gets View /
 * Download buttons. Attachments that exceeded the storage caps arrive
 * with stored:false and render as an unavailable row.
 */
function AttachmentItem({ att }: { att: TempAttachment }) {
  const kind = attachmentKind(att.contentType);
  const Icon = ATTACHMENT_ICONS[kind];
  const downloadUrl = att.url ? `${att.url}&download=1` : "";

  if (!att.stored || !att.url) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-secondary/40 p-3 opacity-70">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{att.filename}</span>
          <span className="block text-xs text-muted-foreground">
            {formatBytes(att.size)} · Too large to store
          </span>
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-secondary/40 p-3">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{att.filename}</span>
          <span className="block text-xs text-muted-foreground">
            {formatBytes(att.size)} · {att.contentType}
          </span>
        </span>
        {(kind === "pdf" || kind === "file") && (
          <span className="flex shrink-0 items-center gap-1.5">
            <a
              href={att.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-secondary"
            >
              <Eye className="h-3.5 w-3.5" /> View
            </a>
            <a
              href={downloadUrl}
              className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-fuchsia-600 to-pink-600 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" /> Download
            </a>
          </span>
        )}
      </div>

      {kind === "image" && (
        <a href={att.url} target="_blank" rel="noreferrer" className="mt-2.5 block">
          <img
            src={att.url}
            alt={att.filename}
            loading="lazy"
            className="max-h-72 w-full rounded-xl bg-white object-contain"
          />
        </a>
      )}
      {kind === "video" && (
        <video
          controls
          preload="metadata"
          src={att.url}
          className="mt-2.5 max-h-80 w-full rounded-xl bg-black"
        />
      )}
      {kind === "audio" && (
        <audio controls preload="metadata" src={att.url} className="mt-2.5 w-full" />
      )}
      {(kind === "image" || kind === "video" || kind === "audio") && (
        <div className="mt-2 flex justify-end">
          <a
            href={downloadUrl}
            className="flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-secondary"
          >
            <Download className="h-3.5 w-3.5" /> Download
          </a>
        </div>
      )}
    </div>
  );
}

/** Short beep for the "sound on new mail" setting (WebAudio, no asset). */
function playMailBeep() {
  try {
    const Ctx = window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
    osc.onended = () => void ctx.close();
  } catch { /* ignore */ }
}

interface StoredInbox {
  localPart: string;
  /** Domain of the current address — one of TEMPMAIL_DOMAINS. */
  domain: string;
  settings: TempMailSettings;
}

/** Sentinel Select key for the "None" subdomain option (plain base domain). */
const NO_SUBDOMAIN_KEY = "none";

const SELECTOR_LABEL_CLASS =
  "text-[11px] font-semibold uppercase tracking-wider text-muted-foreground";

/**
 * Domain + subdomain pickers for the Change dialog: TWO HeroUI Selects
 * side by side — DOMAIN (a base domain from BASE_DOMAINS) and SUBDOMAIN
 * ("None" plus the labels configured for that base in SUBDOMAINS, see
 * app/lib/domains.ts). The pair works on the COMPOSED full mail domain
 * ("t-mobile.mamunesim.com"), so the rest of the app keeps using one
 * `domain` string exactly as before. Switching the base keeps the
 * subdomain when it also exists under the new base, otherwise it
 * resets to None; a base with no subdomains disables the subdomain
 * Select with "None" only.
 */
function DomainSubdomainControl({
  domain,
  onChange,
}: {
  /** Full composed mail domain, e.g. "t-mobile.mamunesim.com". */
  domain: string;
  onChange: (domain: string) => void;
}) {
  const parts = splitMailDomain(domain) ?? {
    base: BASE_DOMAINS[0],
    subdomain: null,
  };
  const subs = subdomainsFor(parts.base);

  const handleBaseChange = (base: string) => {
    const keep =
      parts.subdomain && subdomainsFor(base).includes(parts.subdomain)
        ? parts.subdomain
        : null;
    onChange(composeMailDomain(base, keep));
  };

  const handleSubdomainChange = (key: string) => {
    onChange(
      composeMailDomain(parts.base, key === NO_SUBDOMAIN_KEY ? null : key),
    );
  };

  return (
    <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
      <div>
        <p className={SELECTOR_LABEL_CLASS}>DOMAIN</p>
        <Select
          selectedKey={parts.base}
          onSelectionChange={(key) => {
            if (key) handleBaseChange(String(key));
          }}
          aria-label="Email domain"
          className="mt-2 w-full"
          fullWidth
        >
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {BASE_DOMAINS.map((d) => (
                <ListBox.Item key={d} id={d} textValue={d}>
                  @{d}
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
      <div>
        <p className={SELECTOR_LABEL_CLASS}>SUBDOMAIN</p>
        <Select
          selectedKey={parts.subdomain ?? NO_SUBDOMAIN_KEY}
          onSelectionChange={(key) => {
            if (key) handleSubdomainChange(String(key));
          }}
          aria-label="Email subdomain"
          className="mt-2 w-full"
          fullWidth
          isDisabled={subs.length === 0}
        >
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item
                key={NO_SUBDOMAIN_KEY}
                id={NO_SUBDOMAIN_KEY}
                textValue="None"
              >
                None
              </ListBox.Item>
              {subs.map((s) => (
                <ListBox.Item key={s} id={s} textValue={s}>
                  {s}
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
    </div>
  );
}

/**
 * Resolve the initial inbox.
 *
 * Address-based private links: the /tempmail/i/:token route param carries
 * the address itself — "<name>" for the primary domain, or
 * "<name>@<domain>" for any other configured domain (see parseRouteParam)
 * — so a valid param sets the exact address directly, on any
 * browser/device, and its mail loads from the API (mail is stored
 * server-side keyed by full address).
 *
 * MIGRATION NOTE: links saved from the pre-address version carried a
 * random 32-hex token whose token→address mapping lived only in one
 * browser's localStorage, so they can never be resolved anywhere else.
 * Such params fail parseRouteParam and fall back to normal /tempmail
 * behaviour — we deliberately do NOT invent a random address for them
 * (that was the "link opens a different inbox" bug).
 */
function loadStored(routeParam?: string): StoredInbox {
  let settings = DEFAULT_SETTINGS;
  let stored: { localPart: string; domain: string } | undefined;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredInbox>;
      settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
      if (parsed.localPart && isValidCustomName(parsed.localPart)) {
        stored = {
          localPart: parsed.localPart,
          // Pre-multi-domain stored state has no domain → primary domain.
          domain:
            parsed.domain && isTempmailDomain(parsed.domain)
              ? parsed.domain.toLowerCase()
              : TEMPMAIL_DOMAINS[0],
        };
      }
    }
  } catch { /* ignore */ }
  const fromRoute = routeParam ? parseRouteParam(routeParam) : null;
  if (fromRoute) return { ...fromRoute, settings };
  return {
    localPart: stored?.localPart ?? generateLocalPart(),
    domain: stored?.domain ?? TEMPMAIL_DOMAINS[0],
    settings,
  };
}

export function TempMailApp({ routeName }: { routeName?: string }) {
  // A valid address in the URL resolves immediately (also in SSR, so
  // /tempmail/i/<name> renders that inbox directly). Plain /tempmail
  // still starts empty and resolves from localStorage on the client.
  const routeAddress = routeName ? parseRouteParam(routeName) : null;
  const [state, setState] = React.useState<StoredInbox | null>(() =>
    routeAddress
      ? { ...routeAddress, settings: DEFAULT_SETTINGS }
      : null,
  );
  const [recents, setRecents] = React.useState<RecentInbox[]>([]);
  const [openName, setOpenName] = React.useState("");
  const [messages, setMessages] = React.useState<TempMessage[]>([]);
  const [selected, setSelected] = React.useState<TempMessage | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [changeOpen, setChangeOpen] = React.useState(false);
  const [prevOpen, setPrevOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [customName, setCustomName] = React.useState("");
  // Domain picked inside the Change dialog — applied together with the
  // username only when "Change address" is pressed.
  const [changeDomainSel, setChangeDomainSel] = React.useState(TEMPMAIL_DOMAINS[0]);
  const [selectedLoading, setSelectedLoading] = React.useState(false);
  // Save button feedback ("Link copied") and reader delete state.
  const [linkCopied, setLinkCopied] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  // Reader iframe width-fit: the frame itself has a FIXED height (the
  // mail scrolls internally); on load we only zoom the inner body when
  // a fixed-width mail is wider than the frame, so nothing is cut off
  // horizontally.
  const frameRef = React.useRef<HTMLIFrameElement | null>(null);
  const frameTimersRef = React.useRef<number[]>([]);
  // True once the open message has been seen in the polled list — if it
  // later disappears from the server list, the reader closes itself.
  const openSeenRef = React.useRef(false);
  const location = useLocation();
  const toastTimer = React.useRef<number | undefined>(undefined);
  // Read state survives the 5s polling: ids the user has opened, per address.
  const readIdsRef = React.useRef<Set<string>>(new Set());
  // For new-mail sound/notification: ids seen so far + first-load flag.
  const knownIdsRef = React.useRef<Set<string>>(new Set());
  const firstFetchRef = React.useRef(true);
  const settingsRef = React.useRef<TempMailSettings>(DEFAULT_SETTINGS);
  settingsRef.current = state?.settings ?? DEFAULT_SETTINGS;

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Init from localStorage (client only — avoids SSR mismatch).
  // A route name always wins over the stored address, so a saved link
  // opens exactly the inbox it names.
  React.useEffect(() => {
    setState(loadStored(routeName));
  }, [routeName]);

  // The site header menu links to /tempmail?settings=open — open the
  // Settings drawer once, then clean the param from the URL so a manual
  // reload doesn't reopen it. Runs again if the param reappears (e.g.
  // the menu is tapped while already on this page).
  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("settings") !== "open") return;
    setSettingsOpen(true);
    params.delete("settings");
    const qs = params.toString();
    window.history.replaceState(
      null,
      "",
      `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`,
    );
  }, [location.search, location.pathname, location.hash]);

  React.useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch { /* ignore */ }
  }, [state]);

  const address = state ? addressFor(state.localPart, state.domain) : "";

  // Load this address's read-ids whenever the address changes.
  React.useEffect(() => {
    if (!address) return;
    readIdsRef.current = loadReadIds(address);
    knownIdsRef.current = new Set();
    firstFetchRef.current = true;
    setSelected(null);
  }, [address]);

  // Record every address that becomes current (generated, changed to,
  // switched to, or opened via a link) in the Recent inboxes list.
  // Recents store the FULL address (name + domain).
  React.useEffect(() => {
    if (!state?.localPart) return;
    setRecents(recordRecentInbox(addressFor(state.localPart, state.domain)));
  }, [state?.localPart, state?.domain]);

  const refresh = React.useCallback(async () => {
    if (!state) return;
    const addr = addressFor(state.localPart, state.domain);
    try {
      const res = await fetch(
        `/api/tempmail/inbox?address=${encodeURIComponent(addr)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as { messages: TempMessage[] };
        const list = Array.isArray(data.messages) ? data.messages : [];
        // Detect genuinely new mail (not the first load) for sound/notify.
        const fresh = list.filter((m) => !knownIdsRef.current.has(m.id));
        if (!firstFetchRef.current && fresh.length > 0) {
          if (settingsRef.current.sound) playMailBeep();
          if (
            settingsRef.current.notifications &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification(`New mail for ${addr}`, {
                body: `${fresh[0].from} — ${fresh[0].subject}`,
              });
            } catch { /* ignore */ }
          }
        }
        knownIdsRef.current = new Set(list.map((m) => m.id));
        firstFetchRef.current = false;
        // Merge server list with local read state (polling must not
        // resurrect opened mail as unread).
        setMessages(
          list.map((m) => ({ ...m, read: m.read || readIdsRef.current.has(m.id) })),
        );
      }
    } catch {
      // API unreachable — keep showing what we have.
    }
  }, [state]);

  /** Fetch the full body of one message and open it in the reader pane. */
  const openMessage = React.useCallback(
    async (m: TempMessage) => {
      if (!state) return;
      // Apply read state first (respecting the mark-as-read setting).
      if (settingsRef.current.markAsRead) {
        readIdsRef.current.add(m.id);
        saveReadIds(addressFor(state.localPart, state.domain), readIdsRef.current);
        setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, read: true } : x)));
      }
      openSeenRef.current = false;
      setSelected(m);
      setSelectedLoading(true);
      try {
        const res = await fetch(
          `/api/tempmail/inbox?address=${encodeURIComponent(addressFor(state.localPart, state.domain))}&id=${encodeURIComponent(m.id)}`,
        );
        if (res.ok) {
          const data = (await res.json()) as { message: TempMessage | null };
          if (data.message) {
            setSelected({ ...data.message, read: settingsRef.current.markAsRead || m.read });
          }
        }
      } catch {
        // Keep the summary view if the full fetch fails.
      }
      setSelectedLoading(false);
    },
    [state],
  );

  /**
   * Delete the currently open message — server-side via the inbox API
   * (DELETE), so it stays gone on the next poll too. Returns to the list.
   */
  const deleteMessage = React.useCallback(async () => {
    if (!state || !selected || deleting) return;
    const addr = addressFor(state.localPart, state.domain);
    const id = selected.id;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/tempmail/inbox?address=${encodeURIComponent(addr)}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("delete failed");
      // Drop it locally right away (list + read/seen tracking), then let
      // the next poll confirm the server state.
      setMessages((prev) => prev.filter((m) => m.id !== id));
      knownIdsRef.current.delete(id);
      if (readIdsRef.current.delete(id)) saveReadIds(addr, readIdsRef.current);
      setSelected(null);
      showToast("Message deleted");
      void refresh();
    } catch {
      showToast("Could not delete the message");
    }
    setDeleting(false);
  }, [state, selected, deleting, refresh, showToast]);

  /**
   * Width-fit the reader iframe: the frame height is FIXED (long mails
   * scroll inside it), so the only fitting left is horizontal — if the
   * mail is still wider than the frame after the injected fluid CSS,
   * zoom the inner body so fixed-width table layouts shrink to fit.
   * Measurement failures are ignored (the fluid CSS alone still keeps
   * most mails usable).
   */
  const fitFrame = React.useCallback(() => {
    const frame = frameRef.current;
    if (!frame) return;
    try {
      const doc = frame.contentDocument;
      if (!doc?.documentElement) return;
      const width = frame.clientWidth;
      const scrollWidth = Math.max(
        doc.documentElement.scrollWidth,
        doc.body?.scrollWidth ?? 0,
      );
      if (width > 0 && scrollWidth > width && doc.body) {
        doc.body.style.zoom = String(width / scrollWidth);
      }
    } catch {
      // No document access — nothing to fit.
    }
  }, []);

  const handleFrameLoad = React.useCallback(() => {
    fitFrame();
    // Images/fonts settle after load — re-check the width fit.
    frameTimersRef.current.forEach((t) => window.clearTimeout(t));
    frameTimersRef.current = [400, 1200].map((ms) =>
      window.setTimeout(fitFrame, ms),
    );
  }, [fitFrame]);

  // Clear pending width-fit timers whenever a different message opens.
  React.useEffect(() => {
    frameTimersRef.current.forEach((t) => window.clearTimeout(t));
    frameTimersRef.current = [];
    return () => {
      frameTimersRef.current.forEach((t) => window.clearTimeout(t));
      frameTimersRef.current = [];
    };
  }, [selected?.id]);

  // Polling must not kick the user out of the reader — EXCEPT when the
  // open message has vanished from the server list (deleted elsewhere,
  // or pushed out of the stored list): then return to the inbox list.
  React.useEffect(() => {
    if (!selected) return;
    if (messages.some((m) => m.id === selected.id)) {
      openSeenRef.current = true;
    } else if (openSeenRef.current) {
      openSeenRef.current = false;
      setSelected(null);
    }
  }, [messages, selected]);

  React.useEffect(() => {
    if (!state) return;
    void refresh();
  }, [state, refresh]);

  // Auto-refresh every 5s
  React.useEffect(() => {
    if (!state?.settings.autoRefresh) return;
    const id = setInterval(() => void refresh(), 5000);
    return () => clearInterval(id);
  }, [state?.settings.autoRefresh, refresh]);

  if (!state) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
        Creating your inbox…
      </div>
    );
  }

  const settings = state.settings;
  const setSetting = (key: keyof TempMailSettings, value: boolean) =>
    setState((s) => (s ? { ...s, settings: { ...s.settings, [key]: value } } : s));

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      showToast("Email address copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast("Copy failed — long-press to copy");
    }
  };

  const linkFor = (localPart: string, domain: string) =>
    `${window.location.origin}${privateLinkFor(localPart, domain)}`;

  /**
   * Save button = copy the private inbox link directly (no dialog, no
   * QR). Address-based link: /tempmail/i/<name> on the primary domain, or
   * /tempmail/i/<name>@<domain> on any other configured domain — opens
   * this exact inbox on any browser/device, no local token involved.
   */
  const copyPrivateLink = async () => {
    try {
      await navigator.clipboard.writeText(linkFor(state.localPart, state.domain));
      setLinkCopied(true);
      showToast("Private link copied");
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      showToast("Copy failed — long-press to copy");
    }
  };

  /** Switch the page to another inbox; its mail loads from the API. */
  const switchToInbox = (localPart: string, domain: string = state.domain) => {
    const name = localPart.trim().toLowerCase();
    const d = domain.trim().toLowerCase();
    if (!isValidCustomName(name) || !isTempmailDomain(d)) {
      showToast("Use 1–30 letters, numbers or dots");
      return;
    }
    setState((s) => (s ? { ...s, localPart: name, domain: d } : s));
    showToast(`Inbox opened · ${addressFor(name, d)}`);
  };

  /** Open the Change dialog pre-filled with the current username + domain. */
  const openChangeModal = () => {
    setCustomName(state.localPart);
    setChangeDomainSel(state.domain);
    setChangeOpen(true);
  };

  /** Apply the Change dialog: username + domain together. */
  const applyChangeAddress = () => {
    const name = customName.trim().toLowerCase();
    if (!isValidCustomName(name)) {
      showToast("Use 1–30 letters, numbers or dots");
      return;
    }
    const d = changeDomainSel.trim().toLowerCase();
    if (!isTempmailDomain(d)) return;
    setState((s) => (s ? { ...s, localPart: name, domain: d } : s));
    setChangeOpen(false);
    showToast(`Address changed to ${addressFor(name, d)}`);
  };

  /** Returns true when an inbox was actually opened (callers may close). */
  const openExistingInbox = (): boolean => {
    const typed = openName.trim().toLowerCase();
    // Accept either a bare name (uses the currently selected domain) or a
    // full address on any configured domain.
    if (typed.includes("@")) {
      const split = splitAddress(typed);
      if (!split) {
        showToast("Enter a valid name on a supported domain");
        return false;
      }
      setOpenName("");
      switchToInbox(split.localPart, split.domain);
      return true;
    }
    if (!isValidCustomName(typed)) {
      showToast("Enter the name part only · letters, numbers and dots");
      return false;
    }
    setOpenName("");
    switchToInbox(typed);
    return true;
  };

  const crossSell = PRODUCTS.filter((p) =>
    ["tmobile-esim", "att-5g-physical", "wireless-esim"].includes(p.id),
  );

  // Sender name/email split for the reader header (same parse as the list).
  const selectedSender = selected ? parseSender(selected.from) : null;

  const SETTINGS_ROWS: { key: keyof TempMailSettings; label: string; hint: string }[] = [
    { key: "autoRefresh", label: "Auto-refresh", hint: "Check for new mail every 5 seconds" },
    { key: "sound", label: "Sound", hint: "Play a sound when new mail arrives" },
    { key: "avatars", label: "Show sender avatars", hint: "Show an avatar next to each sender" },
    { key: "notifications", label: "Desktop notifications", hint: "Get notified when new mail arrives" },
    { key: "markAsRead", label: "Mark as read", hint: "Mark messages as read when opened" },
    { key: "showDeleted", label: "Show deleted", hint: "Show deleted messages in the inbox" },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        {/* No page header — the page starts directly with the main card.
            There is deliberately NO manual refresh button — the 5s
            auto-refresh polling is the only refresh mechanism. Settings
            is reached from the site header menu (?settings=open). */}

        {/* ONE UNIFIED CARD — address header, gradient action bar and the
            inbox below it, like the reference design. The whole card has
            the reference's soft gradient surface: --card blended towards
            the brand magenta, so light mode reads white → soft pink and
            dark mode a subtly magenta-tinted dark, with a tinted border
            and a soft magenta glow shadow. */}
        <Card className="overflow-hidden border border-primary/25 bg-[linear-gradient(135deg,var(--card)_30%,color-mix(in_srgb,var(--card)_76%,#e20074)_100%)] shadow-[0_18px_50px_-16px_rgb(226_0_116/0.35)]">
          {selected ? (
            <div className="py-4 sm:py-5">
              {/* FULL READER VIEW — opening a message takes over the whole
                  card: the address header, action bar and inbox list are
                  hidden and only this reader is shown, full width, on
                  mobile and desktop alike (temporarymail.com style). Back
                  returns to the address card + inbox list. The container
                  has ZERO horizontal padding so the mail body sheet below
                  spans the card edge-to-edge; the header rows carry their
                  own inner horizontal padding instead. */}
              {/* Top row — back / subject / delete */}
              <div className="flex items-start gap-3 border-b border-border px-4 pb-4 sm:px-5">
                <button
                  type="button"
                  aria-label="Back to inbox"
                  onClick={() => setSelected(null)}
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-background transition-colors hover:bg-secondary"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <h3 className="min-w-0 flex-1 pt-1.5 text-center text-base font-bold leading-snug sm:text-lg">
                  {selected.subject}
                </h3>
                <button
                  type="button"
                  aria-label="Delete this message"
                  disabled={deleting}
                  onClick={() => void deleteMessage()}
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-background transition-colors hover:bg-red-500/10 hover:text-red-500 disabled:cursor-wait disabled:opacity-50"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>

              {/* Sender row */}
              <div className="mt-4 flex items-center gap-3 border-b border-border px-4 pb-4 sm:px-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-green-600 text-sm font-bold text-white shadow-sm">
                  {senderInitials(selectedSender?.name ?? selected.from)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">
                    {selectedSender?.name ?? selected.from}
                  </span>
                  {selectedSender && selectedSender.email !== selectedSender.name && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {selectedSender.email}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {formatRelativeTime(selected.receivedAt)}
                </span>
              </div>

              {/* Body — FULLY EDGE-TO-EDGE with ZERO padding: the reader
                  container above has no horizontal padding and this sheet
                  is w-full with no margins, so the mail touches the
                  card's left and right edges — the mail's own internal
                  padding is part of its HTML. The sheet itself is a soft
                  rounded sheet (rounded-xl + overflow-hidden clips the
                  mail content to the rounding). The body area has a
                  FIXED height: long mails scroll inside the iframe,
                  short mails leave the sheet filling the same height.
                  HTML mails render in a scriptless same-origin iframe
                  whose document carries a viewport meta + fluid CSS
                  (buildEmailSrcDoc), and fixed-width table layouts are
                  zoom-fitted on load so nothing is cut horizontally.
                  Plain-text mails get a wrapped block on the same sheet. */}
              {selectedLoading ? (
                <div className={`mt-4 w-full overflow-hidden rounded-xl bg-white ${READER_BODY_CLASS}`}>
                  <div className="px-4 py-4 text-sm text-neutral-500">
                    Loading message…
                  </div>
                </div>
              ) : selected.html ? (
                <div className={`mt-4 w-full overflow-hidden rounded-xl bg-white ${READER_BODY_CLASS}`}>
                  <iframe
                    key={selected.id}
                    ref={frameRef}
                    title={selected.subject}
                    sandbox="allow-same-origin"
                    srcDoc={buildEmailSrcDoc(selected.html)}
                    onLoad={handleFrameLoad}
                    className="block h-full w-full border-0 bg-white"
                  />
                </div>
              ) : (
                <div className={`mt-4 w-full overflow-hidden rounded-xl bg-white ${READER_BODY_CLASS}`}>
                  <div className="h-full overflow-y-auto whitespace-pre-wrap px-4 py-4 text-sm leading-relaxed text-neutral-900">
                    {selected.body || selected.snippet}
                  </div>
                </div>
              )}

              {/* Attachments — under the body. Inline images referenced
                  from the HTML already render inside the body above
                  (their cid: URLs were rewritten to the attachment
                  endpoint when the mail was stored); this section lists
                  EVERY attachment with a preview, player or download,
                  per type. */}
              {selected.attachments && selected.attachments.length > 0 && (
                <div className="mt-5 px-4 sm:px-5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <Paperclip className="h-3.5 w-3.5" />
                    Attachments · {selected.attachments.length}
                  </p>
                  <div className="mt-2.5 space-y-2.5">
                    {selected.attachments.map((att, i) => (
                      <AttachmentItem key={`${att.filename}-${i}`} att={att} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
          {/* Address header — label + address, centered, no logo. */}
          <div className="px-4 pb-5 pt-6 sm:px-6">
            <p className="text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              YOUR TEMPORARY EMAIL ADDRESS
            </p>
            <p className="mt-2 break-all px-1 text-center text-lg font-extrabold leading-snug tracking-tight sm:text-2xl">
              {address}
            </p>
          </div>

          {/* Action bar — 3 equal segments, each with its OWN magenta-
              family gradient (violet→fuchsia / fuchsia→pink / pink→rose)
              so Change, Copy and Save read as three separate buttons,
              divided by thin white lines. Each is a Motion button with a
              whileTap press (scale + brightness flash) so a tap visibly
              registers. */}
          <div className="flex divide-x divide-white/25">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96, filter: "brightness(1.25)" }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 py-3 text-sm font-bold text-white sm:text-base"
              onClick={openChangeModal}
            >
              <Pencil className="h-4 w-4 sm:h-5 sm:w-5" /> Change
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96, filter: "brightness(1.25)" }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 bg-gradient-to-r from-fuchsia-600 to-pink-600 py-3 text-sm font-bold text-white sm:text-base"
              onClick={() => void copyAddress()}
            >
              {copied ? <Check className="h-4 w-4 sm:h-5 sm:w-5" /> : <Copy className="h-4 w-4 sm:h-5 sm:w-5" />}
              {copied ? "Copied" : "Copy"}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96, filter: "brightness(1.25)" }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 bg-gradient-to-r from-pink-600 to-rose-600 py-3 text-sm font-bold text-white sm:text-base"
              onClick={() => void copyPrivateLink()}
            >
              {linkCopied ? <Check className="h-4 w-4 sm:h-5 sm:w-5" /> : <Save className="h-4 w-4 sm:h-5 sm:w-5" />}
              {linkCopied ? "Link copied" : "Save"}
            </motion.button>
          </div>

          {/* Inbox — inside the same card, below the action bar. (When a
              message is open, the reader branch at the top of this card
              replaces the whole card content instead.) The section has a
              MINIMUM height so the card keeps a normal tall height even
              with zero or one message — and no max-height, so it still
              grows downward naturally as more mail arrives. */}
          <div className="flex min-h-[440px] flex-col sm:min-h-[480px]">
              {/* No inbox header row at all — no INBOX label, no counts or
                  status text. The inbox starts directly with the message
                  list or the empty state, so it stays clean. (The 5s
                  auto-refresh polling still runs silently.) */}
              {messages.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
                  {/* Reference-style waiting state: one large ring with a
                      rotating magenta-gradient arc on a faint track, the
                      logo centered inside it, and a single muted line
                      below — nothing else. The 5s auto-refresh polling
                      keeps running silently, so mail appears on its own. */}
                  <div className="relative h-48 w-48" aria-hidden>
                    <svg
                      viewBox="0 0 200 200"
                      fill="none"
                      className="h-full w-full animate-[spin_1.4s_linear_infinite]"
                    >
                      <defs>
                        <linearGradient
                          id="tempmail-ring-gradient"
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="100%"
                        >
                          <stop offset="0%" stopColor="#d946ef" />
                          <stop offset="100%" stopColor="#db2777" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="100"
                        cy="100"
                        r="88"
                        strokeWidth="10"
                        className="stroke-primary/10"
                      />
                      <circle
                        cx="100"
                        cy="100"
                        r="88"
                        strokeWidth="10"
                        strokeLinecap="round"
                        stroke="url(#tempmail-ring-gradient)"
                        strokeDasharray="140 413"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center">
                      <img
                        src="/logo.png"
                        alt=""
                        className="h-16 w-16 rounded-2xl shadow-lg"
                      />
                    </span>
                  </div>
                  <p className="mt-5 text-sm text-muted-foreground" role="status">
                    Your incoming emails will be displayed here…
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {messages.map((m) => {
                    const sender = parseSender(m.from);
                    return (
                      <li key={m.id}>
                        <button
                          className="w-full cursor-pointer px-3 py-3 text-left transition-colors hover:bg-secondary sm:px-4"
                          onClick={() => void openMessage(m)}
                        >
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            {/* Unread marker — small blue dot at the far left */}
                            <span className="flex w-2 shrink-0 justify-center">
                              {!m.read && <span className="h-2 w-2 rounded-full bg-blue-500" />}
                            </span>
                            {settings.avatars && (
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-green-600 text-sm font-bold text-white shadow-sm">
                                {senderInitials(sender.name)}
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-bold">
                                {sender.name}
                              </span>
                              {sender.email !== sender.name && (
                                <span className="block truncate text-xs text-muted-foreground">
                                  {sender.email}
                                </span>
                              )}
                              {/* Subject line — mails from the same sender
                                  (e.g. a carrier) are told apart by this,
                                  without opening each one. */}
                              <span
                                className={cn(
                                  "block truncate text-[13px] font-semibold",
                                  m.read && "text-foreground/80",
                                )}
                              >
                                {m.subject}
                              </span>
                              {m.snippet && (
                                <span className="block truncate text-xs text-muted-foreground">
                                  {m.snippet}
                                </span>
                              )}
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1 self-start pt-0.5">
                              <span
                                className={cn(
                                  "text-[11px]",
                                  !m.read
                                    ? "font-semibold text-blue-500"
                                    : "text-muted-foreground",
                                )}
                              >
                                {formatRelativeTime(m.receivedAt)}
                              </span>
                              {m.hasAttachments && (
                                <Paperclip
                                  className="h-3.5 w-3.5 text-muted-foreground"
                                  aria-label="Has attachments"
                                />
                              )}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            </>
          )}
        </Card>

        {/* Previous addresses live ONLY in the "Your Previous Addresses"
            modal, reached from the Change dialog's "your previous
            addresses" link (open-by-name lives inside that modal too). */}

        {/* Feature strip — 4 items, 2×2 on mobile. */}
        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { icon: Ban, title: "Spam-Free", text: "Sign-ups and codes land here — never in your real inbox." },
            { icon: Timer, title: "Self-Destructing", text: "Disposable by design — use it, then simply walk away." },
            { icon: ShieldCheck, title: "Safe", text: "Receive-only inbox. Nothing can be sent from your address." },
            { icon: EyeOff, title: "Private", text: "No account, no personal details — just an address." },
          ].map((f) => (
            <Card key={f.title}>
              <Card.Content className="flex flex-col items-center gap-1.5 p-3.5 text-center sm:p-4">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <f.icon className="h-4.5 w-4.5" />
                </span>
                <p className="text-sm font-bold">{f.title}</p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{f.text}</p>
              </Card.Content>
            </Card>
          ))}
        </div>

        {/* How to use */}
        <h2 className="mt-8 text-center text-lg font-bold tracking-tight sm:text-xl">
          How do I use a temporary mail address?
        </h2>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              n: 1,
              title: "Prepare your address",
              text: "Copy your disposable email address or change it to suit your needs.",
            },
            {
              n: 2,
              title: "Send your email",
              text: "Use your selected service to send the email to your disposable address.",
            },
            {
              n: 3,
              title: "Wait for the notification",
              text: "Allow a few seconds for the email to arrive; the inbox refreshes automatically.",
            },
            {
              n: 4,
              title: "Access your email",
              text: "View the received email, including any links provided.",
            },
          ].map((s) => (
            <Card key={s.n}>
              <Card.Content className="p-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground">
                  {s.n}
                </span>
                <p className="mt-2.5 text-sm font-bold">{s.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.text}</p>
              </Card.Content>
            </Card>
          ))}
        </div>

        {/* Ready section */}
        <Card className="mt-6">
          <Card.Content className="p-4 sm:p-6">
            <h2 className="text-base font-bold sm:text-lg">Your inbox is ready before you are</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Your temporary address is created the moment this page loads — there is
              nothing to set up and nothing to install. Send mail to it from any
              service and watch it appear in the inbox above.
            </p>
            <ul className="mt-3 space-y-1.5">
              {[
                "No account or sign-up required",
                "Works on any device, straight from the browser",
                "Messages arrive in seconds, not minutes",
              ].map((b) => (
                <li key={b} className="flex items-center gap-2 text-sm">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                    <Check className="h-3 w-3" />
                  </span>
                  {b}
                </li>
              ))}
            </ul>
          </Card.Content>
        </Card>

        {/* FAQ — answers describe THIS system truthfully. */}
        <h2 className="mt-8 text-center text-lg font-bold tracking-tight sm:text-xl">
          Frequently asked questions
        </h2>
        <Accordion className="mt-4" variant="surface">
          {[
            {
              id: "faq-visible",
              q: "Can other people see my emails?",
              a: "Only someone who knows your exact address — or has your private link — can open the inbox, because the address itself is the key. Treat your address and private link like a password and don't share them publicly.",
            },
            {
              id: "faq-save",
              q: "How do I save my address?",
              a: "Tap the Save button above your address and your private link is copied instantly — open it on any device and the same inbox loads, with all its mail.",
            },
            {
              id: "faq-how-many",
              q: "How many emails are kept?",
              a: "The latest 50 messages per inbox are kept. There is no fixed expiry timer — when a 51st message arrives, the oldest one is dropped.",
            },
            {
              id: "faq-where",
              q: "Where do I see if I've received an email?",
              a: "In the inbox box right below your address on this page. It checks for new mail automatically every few seconds, so messages appear on their own — there is no refresh button to press.",
            },
            {
              id: "faq-change",
              q: "How do I change the email address?",
              a: "Tap the Change button, type the name you want (4–30 lowercase letters and numbers) or generate a USA-style name or random code, and create the address. You can also pick the domain and subdomain from the selectors in the same dialog.",
            },
            {
              id: "faq-what",
              q: "What is a temporary email address?",
              a: "A disposable, receive-only email address you can use instead of your real one. It needs no sign-up, and mail sent to it shows up here within seconds.",
            },
            {
              id: "faq-used-for",
              q: "What are temporary email addresses used for?",
              a: "One-time sign-ups, verification and OTP codes, downloads that ask for an email, and keeping marketing spam away from your personal inbox.",
            },
          ].map((item) => (
            <Accordion.Item key={item.id} id={item.id}>
              <Accordion.Heading>
                <Accordion.Trigger>
                  <span className="text-sm font-semibold">{item.q}</span>
                  <Accordion.Indicator />
                </Accordion.Trigger>
              </Accordion.Heading>
              <Accordion.Panel>
                <Accordion.Body>
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </Accordion.Body>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>

        {/* Cross-sell — slim list */}
        <h2 className="mt-6 text-base font-bold">SIM & eSIM</h2>
        <Card className="mt-2.5 overflow-hidden">
          <ul className="divide-y divide-border">
            {crossSell.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3.5 py-3 sm:px-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {p.detail} · {p.category}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-extrabold text-primary">
                  {formatBDT(p.price)}
                </span>
                <Link
                  to="/#products"
                  className="shrink-0 text-xs font-semibold text-primary hover:underline"
                >
                  View →
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </motion.div>

      {/* Change address — HeroUI Modal, reference layout. placement=
          "center" keeps it vertically centered with equal space above
          and below, on mobile too. */}
      <Modal isOpen={changeOpen} onOpenChange={setChangeOpen}>
        <Modal.Backdrop>
          <Modal.Container placement="center">
            <Modal.Dialog className="sm:max-w-[480px]">
              <Modal.CloseTrigger />
              <Modal.Header>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <Pencil className="h-5 w-5" />
                  </span>
                  <Modal.Heading>Change your email address</Modal.Heading>
                </div>
              </Modal.Header>
              <Modal.Body>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Customize temporary email address below. You may also view{" "}
                  <button
                    type="button"
                    className="cursor-pointer font-medium text-primary underline underline-offset-2 hover:opacity-80"
                    onClick={() => {
                      setChangeOpen(false);
                      setPrevOpen(true);
                    }}
                  >
                    your previous addresses
                  </button>
                  .
                </p>

                <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  USERNAME
                </p>
                <Input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="yourname"
                  className="mt-2"
                  fullWidth
                  aria-label="Username"
                />
                <p className={cn("mt-2 text-xs", customName && !isValidCustomName(customName) ? "text-red-500" : "text-muted-foreground")}>
                  1–30 characters · letters, numbers and dots — any case works
                </p>

                <div className="mt-4 space-y-2">
                  <Button
                    className="w-full bg-gradient-to-r from-fuchsia-600 to-pink-600 font-semibold text-white"
                    onPress={() => setCustomName(generateUSAName())}
                  >
                    <Shuffle className="h-4 w-4" /> Random Name
                  </Button>
                  <Button
                    className="w-full bg-gradient-to-r from-fuchsia-600 to-pink-600 font-semibold text-white"
                    onPress={() => setCustomName(generateLocalPart())}
                  >
                    <Shuffle className="h-4 w-4" /> Random Username
                  </Button>
                </div>

                {/* DOMAIN + SUBDOMAIN — two side-by-side selectors.
                    changeDomainSel stays the composed full mail domain,
                    so the preview below and "Change address" compose
                    name@[subdomain.]domain with no further logic. */}
                <div className="mt-5">
                  <DomainSubdomainControl domain={changeDomainSel} onChange={setChangeDomainSel} />
                </div>

                {/* Preview of the composed address — the address itself is
                    solid high-contrast foreground (never gradient/muted
                    text) so it stays perfectly legible; only the small
                    label above it is muted. */}
                <div className="mt-5 rounded-2xl bg-primary/10 px-4 py-4 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    YOUR EMAIL ADDRESS
                  </p>
                  <p className="mt-1.5 break-all text-base font-extrabold text-neutral-900 dark:text-white sm:text-lg">
                    {customName.trim().toLowerCase()}@{changeDomainSel}
                  </p>
                </div>
              </Modal.Body>
              <Modal.Footer className="justify-center gap-3">
                <Button
                  className="flex-1 bg-gradient-to-r from-fuchsia-600 to-pink-600 font-semibold text-white"
                  onPress={applyChangeAddress}
                >
                  Change address
                </Button>
                <Button
                  className="flex-1 bg-neutral-700 font-semibold text-white hover:bg-neutral-600 dark:bg-neutral-800 dark:hover:bg-neutral-700"
                  slot="close"
                >
                  <X className="h-4 w-4" /> Cancel
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      {/* Your Previous Addresses — HeroUI Modal, reference layout,
          also vertically centered like the Change dialog. */}
      <Modal isOpen={prevOpen} onOpenChange={setPrevOpen}>
        <Modal.Backdrop>
          <Modal.Container placement="center">
            <Modal.Dialog className="sm:max-w-[520px]">
              <Modal.CloseTrigger />
              <Modal.Header>
                <div className="flex w-full flex-col items-center gap-2 text-center">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <History className="h-5 w-5" />
                  </span>
                  <Modal.Heading>Your Previous Addresses</Modal.Heading>
                </div>
              </Modal.Header>
              <Modal.Body>
                <p className="text-center text-sm leading-relaxed text-muted-foreground">
                  These are your previously used email addresses. Select one to change back to it.
                </p>

                {/* Open an inbox you remember by name (moved here from the
                    old below-card block so nothing is lost). */}
                <p className="mt-5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  OPEN AN INBOX BY NAME
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Input
                      value={openName}
                      onChange={(e) => setOpenName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && openExistingInbox()) setPrevOpen(false);
                      }}
                      placeholder="Type a name or full address"
                      className="pr-28 sm:pr-32"
                      fullWidth
                      aria-label="Open existing inbox by name"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 max-w-24 truncate text-xs text-muted-foreground sm:right-4 sm:max-w-none sm:text-sm">
                      @{state.domain}
                    </span>
                  </div>
                  <Button
                    onPress={() => {
                      if (openExistingInbox()) setPrevOpen(false);
                    }}
                  >
                    Open
                  </Button>
                </div>

                {recents.length === 0 ? (
                  <p className="mt-4 text-center text-sm text-muted-foreground">
                    No previous addresses yet — addresses you create will appear here.
                  </p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {recents.map((r) => {
                      const isCurrent = r.address === address;
                      return (
                        <div
                          key={r.address}
                          className={cn(
                            "flex items-center gap-3 rounded-2xl border p-3.5 shadow-sm",
                            isCurrent
                              ? "border-primary/60 bg-primary/10"
                              : "border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="break-all text-sm font-bold text-zinc-900 dark:text-white">{r.address}</span>
                              {isCurrent && (
                                <span className="rounded-full bg-gradient-to-r from-fuchsia-600 to-pink-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                                  ACTIVE
                                </span>
                              )}
                            </p>
                            {r.lastOpenedAt ? (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {formatRelativeTime(r.lastOpenedAt)}
                              </p>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              aria-label={`Switch to ${r.address}`}
                              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-600 to-pink-600 text-white shadow-sm transition-transform hover:scale-105"
                              onClick={() => {
                                setPrevOpen(false);
                                switchToInbox(r.localPart, r.domain);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${r.address} from previous addresses`}
                              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-600 to-pink-600 text-white shadow-sm transition-transform hover:scale-105"
                              onClick={() => {
                                setRecents(removeRecentInbox(r.address));
                                showToast("Removed from previous addresses");
                              }}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Modal.Body>
              <Modal.Footer className="justify-end">
                <Button
                  className="bg-neutral-900 font-semibold text-white hover:bg-neutral-700 dark:bg-neutral-700 dark:hover:bg-neutral-600"
                  slot="close"
                >
                  <X className="h-4 w-4" /> Exit
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      {/* Settings — HeroUI Drawer */}
      <Drawer isOpen={settingsOpen} onOpenChange={setSettingsOpen}>
        <Drawer.Backdrop>
          <Drawer.Content placement="right">
            <Drawer.Dialog className="flex h-full max-w-[100vw] flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
              <Drawer.CloseTrigger />
              <Drawer.Header>
                <Drawer.Heading>Settings</Drawer.Heading>
                <p className="mt-1 text-sm text-muted-foreground">Temporary Mail preferences.</p>
              </Drawer.Header>
              <Drawer.Body className="flex-1 space-y-4 overflow-y-auto">
                {SETTINGS_ROWS.map((row) => (
                  <div key={row.key} className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold">{row.label}</p>
                      <p className="text-xs text-muted-foreground">{row.hint}</p>
                    </div>
                    <Switch
                      isSelected={settings[row.key]}
                      onChange={(v) => {
                        setSetting(row.key, v);
                        if (row.key === "notifications" && v && "Notification" in window) {
                          void Notification.requestPermission().catch(() => undefined);
                        }
                      }}
                      aria-label={row.label}
                    >
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                    </Switch>
                  </div>
                ))}
              </Drawer.Body>
              <Drawer.Footer className="flex items-center justify-between">
                <Button
                  variant="ghost"
                  onPress={() => setState((s) => (s ? { ...s, settings: DEFAULT_SETTINGS } : s))}
                >
                  Reset to defaults
                </Button>
                <Button onPress={() => { setSettingsOpen(false); showToast("Settings saved"); }}>
                  Save
                </Button>
              </Drawer.Footer>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>

      {/* Toast */}
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed bottom-24 left-1/2 z-[60] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center justify-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-center text-sm font-medium text-background shadow-2xl sm:bottom-6 sm:px-5"
          role="status"
        >
          <Check className="h-4 w-4" /> {toast}
        </motion.div>
      )}

    </div>
  );
}
