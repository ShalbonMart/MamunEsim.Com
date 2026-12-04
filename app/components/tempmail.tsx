import { motion } from "motion/react";
import {
  Button, Card, Chip, Drawer, Input, ListBox, Modal, Select, Switch,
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
      className="w-56 max-w-full"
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
      <div className="mx-auto max-w-3xl px-4 py-24 text-center text-muted-foreground">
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
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        {/* Brand header */}
        <div className="mb-6 flex items-center gap-3">
          <img
            src="/logo.png"
            alt="MamunEsim logo"
            width={44}
            height={44}
            className="h-11 w-11 shrink-0 rounded-[22%] shadow-lg shadow-primary/25"
          />
          <div className="min-w-0">
            <p className="text-lg font-extrabold leading-tight tracking-tight">
              Temporary Mail
            </p>
            <p className="truncate text-sm text-muted-foreground">
              Free private inbox · MamunEsim
            </p>
          </div>
        </div>

        {/* Address card */}
        <Card className="overflow-hidden">
          <Card.Content className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                Your Email Address
              </p>
              <div className="flex items-center gap-2">
                <Chip variant="soft" color="success">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  <Chip.Label>Live</Chip.Label>
                </Chip>
                <Button isIconOnly variant="ghost" aria-label="Settings" onPress={() => setSettingsOpen(true)}>
                  <SettingsIcon className="h-5 w-5" />
                </Button>
              </div>
            </div>
            <h1 className="mt-3 break-all text-2xl font-extrabold tracking-tight sm:text-4xl">
              {address}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Domain
              </span>
              <DomainControl domain={state.domain} onChange={changeDomain} />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
              <Button onPress={copyAddress} className={cn("w-full sm:w-auto", copied && "bg-emerald-500 hover:bg-emerald-500")}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onPress={() => {
                  setCustomName(generateUSAName());
                  setChangeOpen(true);
                }}
              >
                Change
              </Button>
              <Button variant="outline" className="w-full sm:w-auto" onPress={saveLink}>
                <Link2 className="h-4 w-4" /> Save link
              </Button>
              <Button variant="outline" className="w-full sm:w-auto" onPress={() => setQrOpen(true)}>
                <QrCode className="h-4 w-4" /> QR code
              </Button>
              <Button variant="outline" className="w-full sm:w-auto" onPress={() => newAddress("usa")}>
                <Sparkles className="h-4 w-4" /> New USA name
              </Button>
              <Button variant="outline" className="w-full sm:w-auto" onPress={() => newAddress("code")}>
                <Dices className="h-4 w-4" /> New random code
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Private · Receive-only inbox</p>
          </Card.Content>
        </Card>

        {/* Inbox */}
        <Card className="mt-6 overflow-hidden">
          <div className="grid md:grid-cols-[2fr_3fr]">
            {/* Message list — on mobile it hides while a message is open
                (the reader takes over, with a Back button). */}
            <div
              className={cn(
                "border-b border-border md:border-b-0 md:border-r",
                selected && "hidden md:block",
              )}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
                <p className="flex items-center gap-2 font-bold">
                  <Inbox className="h-5 w-5 text-primary" /> Inbox {messages.length}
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
              <div className="flex items-center justify-between px-5 py-2.5 text-xs text-muted-foreground">
                <span>New mail: {messages.filter((m) => !m.read).length}</span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  Listening for new mail
                </span>
              </div>
              <p className="px-5 pb-2 text-xs text-muted-foreground">
                Updated {updatedAt ? updatedAt.toLocaleTimeString() : "…"}
              </p>
              {messages.length === 0 ? (
                <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-muted-foreground">
                  <Mail className="h-10 w-10" />
                  <p className="text-sm font-medium text-foreground">Waiting for your first email</p>
                  <p className="text-sm">
                    Send a message to the address above — it appears here automatically.
                    Listens for new mail · Auto-refreshes every 5s.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {messages.map((m) => (
                    <li key={m.id}>
                      <button
                        className={cn(
                          "w-full px-5 py-3.5 text-left transition-colors hover:bg-secondary cursor-pointer",
                          selected?.id === m.id && "bg-secondary",
                        )}
                        onClick={() => void openMessage(m)}
                      >
                        <div className="flex items-start gap-3">
                          {settings.avatars && (
                            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                              {(m.from.trim()[0] ?? "?").toUpperCase()}
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className={cn("flex items-center gap-2 text-sm", !m.read && "font-bold")}>
                              <span className="truncate">{m.from}</span>
                              {!m.read && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />}
                            </span>
                            <span className={cn("block truncate text-sm", !m.read ? "font-semibold" : "text-muted-foreground")}>
                              {m.subject}
                            </span>
                            {m.snippet && (
                              <span className="block truncate text-xs text-muted-foreground">{m.snippet}</span>
                            )}
                            <span className="block text-xs text-muted-foreground">
                              {new Date(m.receivedAt).toLocaleString()}
                            </span>
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {/* Reader — on mobile it only shows once a message is tapped. */}
            <div className={cn("min-h-64", !selected && "hidden md:block")}>
              {selected ? (
                <div className="p-6">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mb-4 md:hidden"
                    onPress={() => setSelected(null)}
                  >
                    <ArrowLeft className="h-4 w-4" /> Back to inbox
                  </Button>
                  <h3 className="text-lg font-bold">{selected.subject}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {selected.from} · {new Date(selected.receivedAt).toLocaleString()}
                  </p>
                  {selectedLoading ? (
                    <p className="mt-4 text-sm text-muted-foreground">Loading message…</p>
                  ) : selected.html ? (
                    <iframe
                      title={selected.subject}
                      sandbox=""
                      srcDoc={selected.html}
                      className="mt-4 h-96 w-full rounded-xl border border-border bg-white"
                    />
                  ) : (
                    <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">
                      {selected.body || selected.snippet}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 px-6 py-12 text-center text-muted-foreground">
                  <Mail className="h-10 w-10" />
                  <p className="text-sm font-medium text-foreground">Select a message</p>
                  <p className="text-sm">Open any email from the list to read it here.</p>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Recent inboxes */}
        <Card className="mt-6 overflow-hidden">
          <Card.Content className="p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-bold">
                <History className="h-5 w-5 text-primary" /> Recent inboxes
              </h3>
              <Chip size="sm" variant="soft">
                <Chip.Label>{recents.length}</Chip.Label>
              </Chip>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Addresses you created or opened in this browser — tap one to switch
              back to its inbox. Mail is stored on the server, so the inbox is
              exactly as you left it.
            </p>

            {/* Open an inbox you remember by name */}
            <div className="mt-4 flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Input
                  value={openName}
                  onChange={(e) => setOpenName(e.target.value.toLowerCase())}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") openExistingInbox();
                  }}
                  placeholder="Open existing inbox — type a name you used before"
                  className="pr-32"
                  fullWidth
                  aria-label="Open existing inbox by name"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  @{state.domain}
                </span>
              </div>
              <Button onPress={openExistingInbox}>Open</Button>
            </div>

            {recents.length === 0 ? (
              <p className="mt-5 text-sm text-muted-foreground">
                No recent inboxes yet — addresses you create will appear here.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {recents.map((r) => {
                  const itemAddress = r.address;
                  const isCurrent = r.address === address;
                  return (
                    <li
                      key={r.address}
                      className={cn(
                        "flex flex-wrap items-center gap-x-3 gap-y-2 py-3",
                        isCurrent && "rounded-lg bg-secondary/60 px-2",
                      )}
                    >
                      <button
                        className="min-w-0 flex-1 cursor-pointer text-left"
                        onClick={() => switchToInbox(r.localPart, r.domain)}
                      >
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold">{itemAddress}</span>
                          {isCurrent && (
                            <Chip size="sm" variant="soft" color="success">
                              <Chip.Label>Current</Chip.Label>
                            </Chip>
                          )}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          Last opened {new Date(r.lastOpenedAt).toLocaleString()}
                        </span>
                      </button>
                      <span className="flex items-center gap-1">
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
          </Card.Content>
        </Card>

        {/* Marketing strip */}
        <div className="mt-12 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Your private temporary mail in one tap
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Use a disposable @{state.domain} address for sign-ups and verification codes.
            Messages arrive live — no sign-up, no spam, no waiting.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {[
              { icon: Timer, label: "Never expires" },
              { icon: Zap, label: "Auto 5s" },
              { icon: ShieldCheck, label: "Receive only" },
              { icon: Link2, label: "Private link" },
            ].map((c) => (
              <Chip key={c.label} variant="soft" size="lg">
                <c.icon className="h-4 w-4 text-primary" />
                <Chip.Label>{c.label}</Chip.Label>
              </Chip>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          {[
            { title: "Private link", text: "Only your private link can open this inbox." },
            { title: "Live delivery", text: "New messages appear within seconds." },
            { title: "Safe & ad-free", text: "Nothing is ever sent from your address." },
          ].map((f) => (
            <Card key={f.title}>
              <Card.Content className="p-6">
                <h3 className="font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.text}</p>
              </Card.Content>
            </Card>
          ))}
        </div>

        {/* Cross-sell */}
        <h3 className="mt-12 text-2xl font-extrabold">SIM & eSIM</h3>
        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          {crossSell.map((p) => (
            <Card key={p.id} className="transition-all hover:border-primary/50">
              <Card.Content className="p-6">
                <Chip size="sm" variant="soft">
                  <Chip.Label>{p.category}</Chip.Label>
                </Chip>
                <h4 className="mt-3 font-bold leading-snug">{p.name}</h4>
                <p className="mt-1 text-sm text-muted-foreground">{p.detail}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xl font-extrabold text-primary">{formatBDT(p.price)}</span>
                  <Link to="/#products" className="text-sm font-semibold text-primary hover:underline">
                    View details →
                  </Link>
                </div>
              </Card.Content>
            </Card>
          ))}
        </div>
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
            <Drawer.Dialog className="flex h-full flex-col">
              <Drawer.CloseTrigger />
              <Drawer.Header>
                <Drawer.Heading>Settings</Drawer.Heading>
                <p className="mt-1 text-sm text-muted-foreground">Temporary Mail preferences.</p>
              </Drawer.Header>
              <Drawer.Body className="flex-1 space-y-5 overflow-y-auto">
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
          className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background shadow-2xl"
          role="status"
        >
          <Check className="h-4 w-4" /> {toast}
        </motion.div>
      )}

    </div>
  );
}
