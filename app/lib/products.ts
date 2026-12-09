export { formatBDT } from "./utils";

export type Category =
  | "eSIM"
  | "Paid Services"
  | "9Proxy"
  | "Data Proxy"
  | "HTTP IP"
  | "Special Access"
  | "VPN";

export interface Product {
  id: string;
  name: string;
  category: Category;
  /** Price in BDT (Taka). Only real prices from the owner's price list. */
  price: number;
  detail: string;
  bestSeller?: boolean;
  flashDeal?: boolean;
}

export const CATEGORIES: Category[] = [
  "eSIM",
  "Paid Services",
  "9Proxy",
  "Data Proxy",
  "HTTP IP",
  "Special Access",
  "VPN",
];

export const PRODUCTS: Product[] = [
  // ── eSIM ──────────────────────────────────────────────────────────────
  { id: "att-5g-physical", name: "AT&T 5G Physical E-SIM", category: "eSIM", price: 5000, detail: "5G physical eSIM · 5GB data" },
  { id: "att-esim-5gb", name: "AT&T 5GB E-SIM", category: "eSIM", price: 5000, detail: "eSIM · 5GB data, unlimited text & calls, 1 month" },
  { id: "tmobile-esim", name: "Original T-Mobile E-SIM", category: "eSIM", price: 5000, detail: "Original eSIM · Without replacement · 5GB, unlimited text & calls, 1 month", bestSeller: true },
  { id: "lyca-online", name: "Lyca Online E-SIM", category: "eSIM", price: 2000, detail: "Online eSIM", flashDeal: true },
  { id: "wireless-esim", name: "Wireless E-SIM", category: "eSIM", price: 2500, detail: "Online eSIM" },
  { id: "utel-online", name: "Utel Online E-SIM", category: "eSIM", price: 2500, detail: "Online eSIM" },
  { id: "utel-physical", name: "Utel Physical E-SIM", category: "eSIM", price: 4500, detail: "Physical + Replacement Guarantee" },

  // ── Paid Services ─────────────────────────────────────────────────────
  { id: "textplus", name: "TextPlus", category: "Paid Services", price: 850, detail: "Paid service account" },
  { id: "textme", name: "TextMe", category: "Paid Services", price: 300, detail: "Paid service account", flashDeal: true },
  { id: "whatsapp-service", name: "WhatsApp", category: "Paid Services", price: 200, detail: "Paid service" },
  { id: "textnow-old", name: "Old TextNow", category: "Paid Services", price: 250, detail: "Old TextNow account" },

  // ── Premium 9Proxy ────────────────────────────────────────────────────
  { id: "9proxy-50", name: "9Proxy — 50 IP", category: "9Proxy", price: 400, detail: "Premium 9Proxy package · 50 IP", flashDeal: true },
  { id: "9proxy-100", name: "9Proxy — 100 IP", category: "9Proxy", price: 800, detail: "Premium 9Proxy package · 100 IP" },
  { id: "9proxy-200", name: "9Proxy — 200 IP", category: "9Proxy", price: 1600, detail: "Premium 9Proxy package · 200 IP" },
  { id: "9proxy-400", name: "9Proxy — 400 IP", category: "9Proxy", price: 2500, detail: "Premium 9Proxy package · 400 IP" },
  { id: "9proxy-600", name: "9Proxy — 600 IP", category: "9Proxy", price: 4000, detail: "Premium 9Proxy package · 600 IP" },

  // ── Data Proxy ────────────────────────────────────────────────────────
  { id: "data-proxy-5gb", name: "Data Proxy — 5GB", category: "Data Proxy", price: 1500, detail: "Data proxy · 5GB" },
  { id: "data-proxy-10gb", name: "Data Proxy — 10GB", category: "Data Proxy", price: 2400, detail: "Data proxy · 10GB" },

  // ── HTTP IP — 1 Month ─────────────────────────────────────────────────
  { id: "http-172-tmobile", name: "172× T-Mobile HTTP Mega Bump IP", category: "HTTP IP", price: 2250, detail: "HTTP IP · 1 month · Mega Bump · Best IP, no ban issue", bestSeller: true },
  { id: "http-12-att", name: "12× AT&T HTTP IP", category: "HTTP IP", price: 2250, detail: "HTTP IP · 1 month · 12× AT&T" },
  { id: "http-67-spectrum", name: "67× Spectrum HTTP IP", category: "HTTP IP", price: 1250, detail: "HTTP IP · 1 month · 67× Spectrum" },
  { id: "http-64", name: "64× HTTP IP", category: "HTTP IP", price: 1250, detail: "HTTP IP · 1 month · 64×" },
  { id: "http-31", name: "31× HTTP IP", category: "HTTP IP", price: 1300, detail: "HTTP IP · 1 month · 31×" },
  { id: "http-23", name: "23× HTTP IP", category: "HTTP IP", price: 1250, detail: "HTTP IP · 1 month · 23×" },
  { id: "rdp-256", name: "RDP (256 GB)", category: "HTTP IP", price: 2250, detail: "RDP · 256 GB · 1 month" },

  // ── Special Access ────────────────────────────────────────────────────
  { id: "mega-btc-paid", name: "Mega BTC Paid", category: "Special Access", price: 3500, detail: "Special access · BTC / Ethereum payment" },
  { id: "disvusocks", name: "Disvusocks IP", category: "Special Access", price: 1500, detail: "Special access IP" },
  { id: "betasocks", name: "Betasocks IP", category: "Special Access", price: 1500, detail: "Special access IP" },

  // ── VPN ───────────────────────────────────────────────────────────────
  { id: "vpn-7d", name: "VPN — 7 Days", category: "VPN", price: 50, detail: "VPN · 7 days", flashDeal: true },
  { id: "vpn-1m", name: "VPN — 1 Month", category: "VPN", price: 250, detail: "VPN · 1 month" },
];

export const BEST_SELLERS = PRODUCTS.filter((p) => p.bestSeller);
export const FLASH_DEALS = PRODUCTS.filter((p) => p.flashDeal);

export const CONTACT = {
  whatsappNumber: "8801337407497",
  whatsappDisplay: "+880 1337-407497",
  telegramHandle: "@mamun7497",
  telegramUrl: "https://t.me/mamun7497",
  facebookUrl: "https://www.facebook.com/share/1E165rZ4xG/",
  facebookName: "Mamun Khan",
  domain: "mamunesim.com",
} as const;

export function whatsappOrderLink(lines: string[]): string {
  const text = encodeURIComponent(
    ["Hello MamunEsim! I want to order:", ...lines].join("\n"),
  );
  return `https://wa.me/${CONTACT.whatsappNumber}?text=${text}`;
}
