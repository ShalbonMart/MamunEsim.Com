import { motion } from "motion/react";
import {
  Accordion, Button, Card, Chip, Drawer, Input, ListBox, Modal, Select, Switch,
} from "@heroui/react";
import {
  ArrowLeft, Check, Copy, Dices, Download, History, Inbox, Link2, Mail,
  QrCode, RefreshCw, Settings as SettingsIcon, ShieldCheck, Sparkles,
  Timer, Trash2, Zap,
} from "lucide-react";
import QRCode from "qrcode";
import * as React from "react";
import { Link } from "react-router";
import { formatBDT, PRODUCTS } from "~/lib/products";
import {
  DEFAULT_SETTINGS, TEMPMAIL_DOMAINS, addressFor, generateLocalPart,
  generateUSAName, isTempmailDomain, isValidCustomName, parseRouteParam,
  privateLinkFor, recordRecentInbox, removeRecentInbox, splitAddress,
  type RecentInbox, type TempMailSettings, type TempMessage,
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

/**
 * Domain control for the address card / Change dialog.
 * With ONE configured domain it renders as a fixed "@domain" badge (no
 * empty dropdown); with more domains in TEMPMAIL_DOMAINS it becomes a
 * HeroUI Select. It appears automatically when a second domain is added
 * to app/lib/domains.ts — no other code change needed.
 */
function DomainControl({
  domain,
  onChange,
}: {
  domain: string;
  onChange: (domain: string) => void;
}) {
  if (TEMPMAIL_DOMAINS.length <= 1) {
    return (
      <Chip size="sm" variant="soft" color="accent">
        <Chip.Label>@{domain}</Chip.Label>
      </Chip>
    );
  }
  return (
    <Select
      selectedKey={domain}
      onSelectionChange={(key) => {
        if (key) onChange(String(key));
      }}
      aria-label="Email domain"
      className="w-44 max-w-full sm:w-52"
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {TEMPMAIL_DOMAINS.map((d) => (
            <ListBox.Item key={d} id={d} textValue={d}>
              @{d}
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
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
  const [updatedAt, setUpdatedAt] = React.useState<Date | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [changeOpen, setChangeOpen] = React.useState(false);
  const [qrOpen, setQrOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [customName, setCustomName] = React.useState("");
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [selectedLoading, setSelectedLoading] = React.useState(false);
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
      // API unreachable — keep showing what we have, just update the time.
    }
    setUpdatedAt(new Date());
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

  // QR code for the address
  React.useEffect(() => {
    if (!qrOpen || !address) return;
    QRCode.toDataURL(address, { width: 260, margin: 2 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [qrOpen, address]);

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

  const copyText = async (text: string, okMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(okMsg);
    } catch {
      showToast(text);
    }
  };

  const linkFor = (localPart: string, domain: string) =>
    `${window.location.origin}${privateLinkFor(localPart, domain)}`;

  const saveLink = async () => {
    // Address-based link: /tempmail/i/<name> on the primary domain, or
    // /tempmail/i/<name>@<domain> on any other configured domain — opens
    // this exact inbox on any browser/device, no local token involved.
    await copyText(
      linkFor(state.localPart, state.domain),
      "Inbox saved · private link copied",
    );
  };

  /** Switch the page to another inbox; its mail loads from the API. */
  const switchToInbox = (localPart: string, domain: string = state.domain) => {
    const name = localPart.trim().toLowerCase();
    const d = domain.trim().toLowerCase();
    if (!isValidCustomName(name) || !isTempmailDomain(d)) {
      showToast("4–30 characters · lowercase letters and numbers only");
      return;
    }
    setState((s) => (s ? { ...s, localPart: name, domain: d } : s));
    showToast(`Inbox opened · ${addressFor(name, d)}`);
  };

  /** Change only the domain — the name stays, now on the new domain. */
  const changeDomain = (domain: string) => {
    const d = domain.trim().toLowerCase();
    if (!isTempmailDomain(d)) return;
    setState((s) => (s ? { ...s, domain: d } : s));
    showToast(`Domain · @${d}`);
  };

  /** One-tap new address in either generation mode (current domain). */
  const newAddress = (mode: "usa" | "code") => {
    switchToInbox(mode === "usa" ? generateUSAName() : generateLocalPart());
  };

  const applyCustomName = () => {
    const name = customName.trim().toLowerCase();
    if (!isValidCustomName(name)) {
      showToast("4–30 characters · lowercase letters and numbers only");
      return;
    }
    setState((s) => (s ? { ...s, localPart: name } : s));
    setChangeOpen(false);
    showToast(`Address changed to ${addressFor(name, state.domain)}`);
  };

  const openExistingInbox = () => {
    const typed = openName.trim().toLowerCase();
    // Accept either a bare name (uses the currently selected domain) or a
    // full address on any configured domain.
    if (typed.includes("@")) {
      const split = splitAddress(typed);
      if (!split) {
        showToast("Enter a valid name on a supported domain");
        return;
      }
      setOpenName("");
      switchToInbox(split.localPart, split.domain);
      return;
    }
    if (!isValidCustomName(typed)) {
      showToast("Enter the name part only · 4–30 lowercase letters/numbers");
      return;
    }
    setOpenName("");
    switchToInbox(typed);
  };

  const crossSell = PRODUCTS.filter((p) =>
    ["tmobile-esim", "att-5g-physical", "wireless-esim"].includes(p.id),
  );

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
        {/* Compact title row — no hero heading; the tool starts at once. */}
        <div className="mb-3 flex items-center gap-2.5">
          <img
            src="/logo.png"
            alt="MamunEsim logo"
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-[22%]"
          />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold leading-tight tracking-tight">
              Temporary Mail
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              Free private inbox · receive-only · never expires
            </p>
          </div>
          <Chip size="sm" variant="soft" color="success" className="shrink-0">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            <Chip.Label>Live</Chip.Label>
          </Chip>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            className="shrink-0"
            aria-label="Settings"
            onPress={() => setSettingsOpen(true)}
          >
            <SettingsIcon className="h-5 w-5" />
          </Button>
        </div>

        {/* Address card — compact: address, domain, and all actions in one
            tight shadcn-style card (subtle border, muted surface). */}
        <Card className="overflow-hidden">
          <Card.Content className="p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Your email address
              </p>
              <span className="text-[11px] text-muted-foreground">
                Private · Receive-only
              </span>
            </div>
            <p className="mt-1 break-all text-lg font-extrabold leading-snug tracking-tight sm:text-2xl">
              {address}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Domain
              </span>
              <DomainControl domain={state.domain} onChange={changeDomain} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Button onPress={copyAddress} className={cn("w-full", copied && "bg-emerald-500 hover:bg-emerald-500")}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onPress={() => {
                  setCustomName(generateUSAName());
                  setChangeOpen(true);
                }}
              >
                Change
              </Button>
              <Button variant="outline" className="w-full" onPress={saveLink}>
                <Link2 className="h-4 w-4" /> Save link
              </Button>
              <Button variant="outline" className="w-full" onPress={() => setQrOpen(true)}>
                <QrCode className="h-4 w-4" /> QR code
              </Button>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5">
              <span className="text-[11px] text-muted-foreground">New address:</span>
              <Button size="sm" variant="ghost" onPress={() => newAddress("usa")}>
                <Sparkles className="h-3.5 w-3.5" /> USA name
              </Button>
              <Button size="sm" variant="ghost" onPress={() => newAddress("code")}>
                <Dices className="h-3.5 w-3.5" /> Random code
              </Button>
            </div>
          </Card.Content>
        </Card>

        {/* Inbox — the main focus, directly under the address card */}
        <Card className="mt-4 overflow-hidden">
          <div className="grid md:grid-cols-[2fr_3fr]">
            {/* Message list — on mobile it hides while a message is open
                (the reader takes over, with a Back button). */}
            <div
              className={cn(
                "border-b border-border md:border-b-0 md:border-r",
                selected && "hidden md:block",
              )}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2.5 sm:px-4">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <Inbox className="h-4 w-4 text-primary" /> Inbox {messages.length}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onPress={() => {
                    void refresh();
                    showToast("Inbox refreshed");
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-border/60 px-3.5 py-1.5 text-[11px] text-muted-foreground sm:px-4">
                <span>New mail: {messages.filter((m) => !m.read).length}</span>
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  Listening for new mail
                </span>
                <span className="ml-auto">
                  Updated {updatedAt ? updatedAt.toLocaleTimeString() : "…"}
                </span>
              </div>
              {messages.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-5 py-8 text-center text-muted-foreground">
                  <Mail className="h-8 w-8" />
                  <p className="text-sm font-medium text-foreground">Waiting for your first email</p>
                  <p className="text-xs leading-relaxed">
                    Send a message to the address above — it appears here automatically.
                    Auto-refreshes every 5s.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {messages.map((m) => (
                    <li key={m.id}>
                      <button
                        className={cn(
                          "w-full cursor-pointer px-3.5 py-2.5 text-left transition-colors hover:bg-secondary sm:px-4",
                          selected?.id === m.id && "bg-secondary",
                        )}
                        onClick={() => void openMessage(m)}
                      >
                        <div className="flex items-start gap-2.5">
                          {settings.avatars && (
                            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                              {(m.from.trim()[0] ?? "?").toUpperCase()}
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className={cn("flex items-baseline gap-2 text-[13px]", !m.read && "font-bold")}>
                              <span className="min-w-0 flex-1 truncate">{m.from}</span>
                              {!m.read && <span className="h-1.5 w-1.5 shrink-0 self-center rounded-full bg-primary" />}
                              <span className="shrink-0 text-[11px] font-normal text-muted-foreground">
                                {new Date(m.receivedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                              </span>
                            </span>
                            <span className={cn("block truncate text-[13px]", !m.read ? "font-semibold" : "text-muted-foreground")}>
                              {m.subject}
                            </span>
                            {m.snippet && (
                              <span className="block truncate text-xs text-muted-foreground">{m.snippet}</span>
                            )}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {/* Reader — on mobile it only shows once a message is tapped. */}
            <div className={cn("min-h-48 sm:min-h-64", !selected && "hidden md:block")}>
              {selected ? (
                <div className="p-4 sm:p-5">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mb-3 md:hidden"
                    onPress={() => setSelected(null)}
                  >
                    <ArrowLeft className="h-4 w-4" /> Back to inbox
                  </Button>
                  <h3 className="text-base font-bold sm:text-lg">{selected.subject}</h3>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    {selected.from} · {new Date(selected.receivedAt).toLocaleString()}
                  </p>
                  {selectedLoading ? (
                    <p className="mt-3 text-sm text-muted-foreground">Loading message…</p>
                  ) : selected.html ? (
                    <iframe
                      title={selected.subject}
                      sandbox=""
                      srcDoc={selected.html}
                      className="mt-3 h-80 w-full rounded-xl border border-border bg-white sm:h-96"
                    />
                  ) : (
                    <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">
                      {selected.body || selected.snippet}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 px-5 py-8 text-center text-muted-foreground">
                  <Mail className="h-8 w-8" />
                  <p className="text-sm font-medium text-foreground">Select a message</p>
                  <p className="text-xs">Open any email from the list to read it here.</p>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Recent inboxes — compact accordion, collapsed by default so it
            never pushes the inbox down the page. */}
        <Accordion className="mt-4" variant="surface">
          <Accordion.Item id="recent-inboxes">
            <Accordion.Heading>
              <Accordion.Trigger>
                <span className="flex items-center gap-2 text-sm">
                  <History className="h-4 w-4 text-primary" />
                  <span className="font-semibold">Recent inboxes</span>
                  <Chip size="sm" variant="soft">
                    <Chip.Label>{recents.length}</Chip.Label>
                  </Chip>
                </span>
                <Accordion.Indicator />
              </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Addresses you created or opened in this browser — tap one to switch
                  back to its inbox. Mail is stored on the server, so the inbox is
                  exactly as you left it.
                </p>

                {/* Open an inbox you remember by name */}
                <div className="mt-3 flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Input
                      value={openName}
                      onChange={(e) => setOpenName(e.target.value.toLowerCase())}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") openExistingInbox();
                      }}
                      placeholder="Open existing inbox — type a name"
                      className="pr-28 sm:pr-32"
                      fullWidth
                      aria-label="Open existing inbox by name"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 max-w-24 truncate text-xs text-muted-foreground sm:right-4 sm:max-w-none sm:text-sm">
                      @{state.domain}
                    </span>
                  </div>
                  <Button onPress={openExistingInbox}>Open</Button>
                </div>

                {recents.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    No recent inboxes yet — addresses you create will appear here.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-border">
                    {recents.map((r) => {
                      const itemAddress = r.address;
                      const isCurrent = r.address === address;
                      return (
                        <li
                          key={r.address}
                          className={cn(
                            "flex flex-wrap items-center gap-x-2 gap-y-1 py-2",
                            isCurrent && "rounded-lg bg-secondary/60 px-2",
                          )}
                        >
                          <button
                            className="min-w-0 flex-1 cursor-pointer text-left"
                            onClick={() => switchToInbox(r.localPart, r.domain)}
                          >
                            <span className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-semibold">{itemAddress}</span>
                              {isCurrent && (
                                <Chip size="sm" variant="soft" color="success">
                                  <Chip.Label>Current</Chip.Label>
                                </Chip>
                              )}
                            </span>
                            <span className="block text-[11px] text-muted-foreground">
                              Last opened {new Date(r.lastOpenedAt).toLocaleString()}
                            </span>
                          </button>
                          <span className="flex items-center gap-0.5">
                            <Button
                              isIconOnly
                              size="sm"
                              variant="ghost"
                              aria-label={`Copy address ${itemAddress}`}
                              onPress={() => void copyText(itemAddress, "Email address copied")}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                            <Button
                              isIconOnly
                              size="sm"
                              variant="ghost"
                              aria-label={`Copy link for ${itemAddress}`}
                              onPress={() => void copyText(linkFor(r.localPart, r.domain), "Private link copied")}
                            >
                              <Link2 className="h-4 w-4" />
                            </Button>
                            <Button
                              isIconOnly
                              size="sm"
                              variant="ghost"
                              aria-label={`Remove ${itemAddress} from recent list`}
                              onPress={() => {
                                setRecents(removeRecentInbox(r.address));
                                showToast("Removed from recent list");
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>

        {/* Slim feature strip — one compact row under the tool, no hero
            heading and no tall feature cards. */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-border bg-card/50 px-3 py-2.5">
          {[
            { icon: Timer, label: "Never expires" },
            { icon: Zap, label: "Auto 5s refresh" },
            { icon: ShieldCheck, label: "Receive only" },
            { icon: Link2, label: "Private link" },
          ].map((c) => (
            <Chip key={c.label} variant="soft" size="sm">
              <c.icon className="h-3.5 w-3.5 text-primary" />
              <Chip.Label>{c.label}</Chip.Label>
            </Chip>
          ))}
          <span className="w-full text-center text-[11px] text-muted-foreground sm:ml-1 sm:w-auto sm:text-left">
            Disposable @{state.domain} address for sign-ups & verification codes — no sign-up, no spam.
          </span>
        </div>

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

      {/* Change address — HeroUI Modal */}
      <Modal isOpen={changeOpen} onOpenChange={setChangeOpen}>
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="sm:max-w-[480px]">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>Change email address</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <p className="text-sm text-muted-foreground">
                  Pick a new address. Your current inbox and messages stay the same.
                </p>
                <div className="mt-4 flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Input
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value.toLowerCase())}
                      placeholder="yourname"
                      className="pr-32"
                      fullWidth
                      aria-label="Custom email name"
                    />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      @{state.domain}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">Domain:</span>
                  <DomainControl domain={state.domain} onChange={changeDomain} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">Generate:</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onPress={() => setCustomName(generateUSAName())}
                  >
                    <Sparkles className="h-3.5 w-3.5" /> USA name
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onPress={() => setCustomName(generateLocalPart())}
                  >
                    <Dices className="h-3.5 w-3.5" /> Random code
                  </Button>
                </div>
                <p className={cn("mt-3 text-xs", customName && !isValidCustomName(customName) ? "text-red-500" : "text-muted-foreground")}>
                  4–30 characters · lowercase letters and numbers only
                </p>
              </Modal.Body>
              <Modal.Footer>
                <Button variant="ghost" slot="close">Cancel</Button>
                <Button onPress={applyCustomName}>Create address</Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      {/* QR code — HeroUI Modal */}
      <Modal isOpen={qrOpen} onOpenChange={setQrOpen}>
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="text-center sm:max-w-[380px]">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>QR code</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <p className="text-sm text-muted-foreground">Scan to open this inbox on another device.</p>
                <div className="mx-auto mt-4 w-fit rounded-3xl bg-white p-4">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt={`QR code for ${address}`} width={260} height={260} />
                  ) : (
                    <p className="flex h-56 w-56 items-center justify-center text-sm text-neutral-500">{address}</p>
                  )}
                </div>
                <p className="mt-4 break-all text-sm font-medium">{address}</p>
              </Modal.Body>
              <Modal.Footer className="justify-center">
                <Button variant="outline" onPress={copyAddress}>Copy address</Button>
                <Button
                  onPress={() => {
                    if (!qrDataUrl) return;
                    const a = document.createElement("a");
                    a.href = qrDataUrl;
                    a.download = "mamunesim-tempmail-qr.png";
                    a.click();
                  }}
                >
                  <Download className="h-4 w-4" /> Download QR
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
            <Drawer.Dialog className="flex h-full max-w-[100vw] flex-col">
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
