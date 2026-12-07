import { motion } from "motion/react";
import {
  ArrowRight, CheckCircle2, Clock, Eye, Flame, Headset, Lock,
  Mail, Plus, Search, ShieldCheck, ShoppingCart, Star,
  Zap,
} from "lucide-react";
import * as React from "react";
import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/home";
import { Accordion, Button, Card, Chip, Input, ListBox, Modal, Select } from "@heroui/react";
import { ProductVisual, Stars, pseudoRating } from "~/components/product-ui";
import { useCart } from "~/lib/cart";
import {
  BEST_SELLERS, CATEGORIES, FLASH_DEALS, PRODUCTS, whatsappOrderLink,
  formatBDT, type Category, type Product,
} from "~/lib/products";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "MamunEsim.Com — eSIM, HTTP IP, Proxy & VPN" },
    {
      name: "description",
      content:
        "Premium eSIM, HTTP IP, 9Proxy, Data Proxy, VPN & paid services. Fast delivery, reliable service, 24/7 support. Order on WhatsApp.",
    },
  ];
}

function useCountdownToMidnight() {
  const [left, setLeft] = React.useState({ h: "00", m: "00", s: "00" });
  React.useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(24, 0, 0, 0);
      const diff = Math.max(0, end.getTime() - now.getTime());
      const pad = (n: number) => String(n).padStart(2, "0");
      setLeft({
        h: pad(Math.floor(diff / 3_600_000)),
        m: pad(Math.floor((diff % 3_600_000) / 60_000)),
        s: pad(Math.floor((diff % 60_000) / 1000)),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return left;
}

/* ── Product Quick View (HeroUI Modal) ─────────────────────────────────── */
export const QuickViewContext = React.createContext<{ open: (p: Product) => void }>({
  open: () => {},
});
const useQuickView = () => React.useContext(QuickViewContext);

function QuickViewModal({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  const { add, setOpen } = useCart();
  const orderLink = product
    ? whatsappOrderLink([
        `• ${product.name} × 1 — ${formatBDT(product.price)}`,
        `Total: ${formatBDT(product.price)}`,
      ])
    : "";
  return (
    <Modal isOpen={product !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Modal.Backdrop>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-[480px]">
            <Modal.CloseTrigger />
            {product && (
              <>
                <Modal.Header>
                  <Modal.Heading>{product.name}</Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                  <div className="relative mb-4 overflow-hidden rounded-2xl">
                    <ProductVisual product={product} height="h-28" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip size="sm" variant="soft">
                      <Chip.Label>{product.category}</Chip.Label>
                    </Chip>
                    {product.bestSeller && (
                      <Chip size="sm" variant="soft" color="warning">
                        <Star className="h-3 w-3" />
                        <Chip.Label>Best Seller</Chip.Label>
                      </Chip>
                    )}
                    {product.flashDeal && (
                      <Chip size="sm" variant="soft" color="accent">
                        <Flame className="h-3 w-3" />
                        <Chip.Label>Flash Deal</Chip.Label>
                      </Chip>
                    )}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {product.detail}
                  </p>
                  <p className="mt-4 text-3xl font-black text-primary">
                    {formatBDT(product.price)}
                  </p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    Order WhatsApp-e confirm hoy — fast delivery, 24/7 support.
                  </p>
                  <Link
                    to={`/product/${product.id}`}
                    onClick={onClose}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    View full product details <ArrowRight className="h-4 w-4" />
                  </Link>
                </Modal.Body>
                <Modal.Footer className="flex-wrap">
                  <Button
                    variant="outline"
                    onPress={() => {
                      add(product);
                      onClose();
                      setOpen(true);
                    }}
                  >
                    <ShoppingCart className="h-4 w-4" /> Add to Cart
                  </Button>
                  <Button
                    className="bg-[#22c55e] font-semibold text-white hover:bg-[#1eb856]"
                    onPress={() => window.open(orderLink, "_blank", "noreferrer")}
                  >
                    Order on WhatsApp
                  </Button>
                </Modal.Footer>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

/* ── Premium product card (ShalbonMart Laravel style) ──────────────────
 * Gradient visual header per category (shared ProductVisual), badges,
 * quick-view button, category line, star rating, price + round add
 * button, and a full-width WhatsApp order button. The visual and title
 * link through to the full product page at /product/:id. */
export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { add, setOpen } = useCart();
  const quickView = useQuickView();
  const { rating, reviews } = pseudoRating(product.id);
  const orderLink = whatsappOrderLink([
    `• ${product.name} × 1 — ${formatBDT(product.price)}`,
    `Total: ${formatBDT(product.price)}`,
  ]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.3) }}
      className="h-full"
    >
      <Card className="group flex h-full flex-col overflow-hidden p-0 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-primary/20">
        <div className="relative">
          <Link to={`/product/${product.id}`} aria-label={`View ${product.name}`} className="block">
            <ProductVisual product={product} />
          </Link>
          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            {product.bestSeller && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-900 shadow">
                Best Seller
              </span>
            )}
            {product.flashDeal && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
                Flash Deal
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label={`Quick view ${product.name}`}
            onClick={() => quickView.open(product)}
            className="absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/90 text-zinc-600 shadow transition hover:scale-110"
          >
            <Eye className="h-4 w-4" />
          </button>
          <span className="absolute bottom-3 right-3 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-bold text-zinc-800 backdrop-blur">
            {product.category}
          </span>
        </div>
        <Card.Content className="flex flex-1 flex-col gap-1.5 p-4">
          <small className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {product.category}
          </small>
          <h3 className="line-clamp-2 min-h-10 text-sm font-semibold leading-snug">
            <Link to={`/product/${product.id}`} className="transition-colors hover:text-primary">
              {product.name}
            </Link>
          </h3>
          <span className="flex items-center gap-1.5">
            <Stars value={rating} />
            <small className="text-xs text-muted-foreground">
              {rating.toFixed(1)} ({reviews})
            </small>
          </span>
          <p className="truncate text-xs text-muted-foreground">{product.detail}</p>
          <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
            <b className="text-lg font-extrabold leading-none">{formatBDT(product.price)}</b>
            <button
              type="button"
              aria-label={`Add ${product.name} to cart`}
              onClick={() => {
                add(product);
                setOpen(true);
              }}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-r from-fuchsia-600 to-pink-600 text-white shadow-md shadow-fuchsia-600/30 transition hover:scale-105 active:scale-95"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
          <Button
            fullWidth
            aria-label={`Order ${product.name} on WhatsApp`}
            className="mt-3 bg-[#22c55e] font-semibold text-white shadow-md shadow-green-500/25 hover:bg-[#1eb856]"
            onPress={() => window.open(orderLink, "_blank", "noreferrer")}
          >
            Order on WhatsApp
          </Button>
        </Card.Content>
      </Card>
    </motion.div>
  );
}

/* ── Shop by category — gradient tiles linking into the catalog ─────── */
function CategoryShowcase() {
  return (
    <section className="mx-auto max-w-7xl px-3 pb-2 pt-10 sm:px-6 sm:pt-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">Shop by Category</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Jeta dorkar seta beche nin — prottek category-te original products.
          </p>
        </div>
        <Link
          to="/#products"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          All products <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
        {CATEGORIES.map((c, i) => {
          const count = PRODUCTS.filter((p) => p.category === c).length;
          const sample = PRODUCTS.find((p) => p.category === c)!;
          return (
            <motion.div
              key={c}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.35, delay: Math.min(i * 0.05, 0.3) }}
            >
              <Link
                to={`/?category=${encodeURIComponent(c)}#products`}
                className="group block overflow-hidden rounded-3xl shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-primary/20"
                aria-label={`Shop ${c} products`}
              >
                <ProductVisual product={sample} height="h-28 sm:h-32" iconSize="h-12 w-12" />
                <div className="flex items-center justify-between gap-2 bg-card px-4 py-3">
                  <div>
                    <p className="text-sm font-bold leading-tight sm:text-base">{c}</p>
                    <p className="text-xs text-muted-foreground">{count} products</p>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

function BestSellers() {
  return (
    <section className="mx-auto max-w-7xl px-3 py-10 sm:px-6 sm:py-14">
      <div className="mb-6 flex items-end justify-between sm:mb-8">
        <div>
          <Chip variant="soft" color="warning" className="mb-3">
            <Star className="h-3 w-3" />
            <Chip.Label>Top Selling</Chip.Label>
          </Chip>
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">Best Sellers</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">Customer-der sobcheye beshi kena 2 ta product.</p>
        </div>
      </div>
      <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
        {BEST_SELLERS.map((p, i) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45, delay: i * 0.1 }}
            className="h-full"
          >
            <Card className="relative h-full overflow-hidden border-primary/30 bg-gradient-to-br from-primary/15 via-card to-card">
              <Card.Content className="p-5 sm:p-7">
                <Chip variant="soft" color="warning">
                  <Star className="h-3 w-3" />
                  <Chip.Label>#1 Top Seller</Chip.Label>
                </Chip>
                <h3 className="mt-3 text-xl font-extrabold leading-tight sm:mt-4 sm:text-2xl">{p.name}</h3>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">{p.detail}</p>
                <p className="mt-4 text-3xl font-black text-primary sm:mt-5 sm:text-4xl">{formatBDT(p.price)}</p>
                <BestSellerActions product={p} />
              </Card.Content>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function BestSellerActions({ product }: { product: Product }) {
  const { add, setOpen } = useCart();
  const orderLink = whatsappOrderLink([
    `• ${product.name} × 1 — ${formatBDT(product.price)}`,
    `Total: ${formatBDT(product.price)}`,
  ]);
  return (
    <div className="mt-5 flex flex-col gap-2.5 min-[420px]:flex-row min-[420px]:flex-wrap sm:mt-6 sm:gap-3">
      <Button
        size="lg"
        className="w-full min-[420px]:w-auto"
        onPress={() => {
          add(product);
          setOpen(true);
        }}
      >
        <ShoppingCart className="h-5 w-5" /> Add to Cart
      </Button>
      <Button
        size="lg"
        className="w-full bg-[#22c55e] font-semibold text-white shadow-lg shadow-green-500/25 hover:bg-[#1eb856] min-[420px]:w-auto"
        onPress={() => window.open(orderLink, "_blank", "noreferrer")}
      >
        Order on WhatsApp
      </Button>
    </div>
  );
}

function FlashDeals() {
  const t = useCountdownToMidnight();
  const Cell = ({ v, label }: { v: string; label: string }) => (
    <div className="flex flex-col items-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-base font-black text-primary-foreground shadow-lg shadow-primary/30 sm:h-12 sm:w-12 sm:text-xl">
        {v}
      </span>
      <span className="mt-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
    </div>
  );
  return (
    <section id="flash-deals" className="border-y border-border/60 bg-card/40">
      <div className="mx-auto max-w-7xl px-3 py-10 sm:px-6 sm:py-14">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 sm:mb-8">
          <div>
            <Chip variant="soft" color="accent" className="mb-3">
              <Flame className="h-3 w-3" />
              <Chip.Label>Limited Time</Chip.Label>
            </Chip>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">Flash Deals</h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">Ajker deals — midnight-e countdown sesh hobe.</p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2" aria-label="Flash deal countdown">
            <Clock className="h-5 w-5 text-primary" />
            <Cell v={t.h} label="Hours" />
            <span className="pb-5 text-xl font-black text-primary">:</span>
            <Cell v={t.m} label="Mins" />
            <span className="pb-5 text-xl font-black text-primary">:</span>
            <Cell v={t.s} label="Secs" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {FLASH_DEALS.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

type SortKey = "featured" | "price-asc" | "price-desc";

function Catalog() {
  const [searchParams] = useSearchParams();
  const paramCategory = searchParams.get("category");
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<Category | "All">(
    paramCategory && (CATEGORIES as string[]).includes(paramCategory)
      ? (paramCategory as Category)
      : "All",
  );
  // Category showcase cards link here with ?category=… — follow changes.
  React.useEffect(() => {
    if (paramCategory && (CATEGORIES as string[]).includes(paramCategory)) {
      setCategory(paramCategory as Category);
    }
  }, [paramCategory]);
  const [sort, setSort] = React.useState<SortKey>("featured");
  const filtered = PRODUCTS.filter((p) => {
    const matchCategory = category === "All" || p.category === category;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q || p.name.toLowerCase().includes(q) || p.detail.toLowerCase().includes(q);
    return matchCategory && matchQuery;
  });
  const sorted = [...filtered].sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    return 0; // featured = price-list order
  });

  return (
    <section id="products" className="mx-auto max-w-7xl px-3 py-10 sm:px-6 sm:py-14">
      <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">All Products</h2>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">
        {PRODUCTS.length} ta product — eSIM, IP, Proxy, VPN & paid services.
      </p>

      <div className="mt-5 flex flex-col gap-3 sm:mt-7 sm:flex-row sm:items-center">
        <div className="relative w-full max-w-xl flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products… (e.g. T-Mobile, VPN, Proxy)"
            className="pl-11"
            fullWidth
            aria-label="Search products"
          />
        </div>
        <Select
          selectedKey={sort}
          onSelectionChange={(key) => setSort((key as SortKey) ?? "featured")}
          aria-label="Sort products"
          className="w-full shrink-0 sm:w-60"
        >
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="featured" textValue="Featured">Featured</ListBox.Item>
              <ListBox.Item id="price-asc" textValue="Price: Low to High">Price: Low to High</ListBox.Item>
              <ListBox.Item id="price-desc" textValue="Price: High to Low">Price: High to Low</ListBox.Item>
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
      <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
        Showing {sorted.length} of {PRODUCTS.length} products
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {(["All", ...CATEGORIES] as const).map((c) => (
          <Button
            key={c}
            size="sm"
            variant={category === c ? "primary" : "outline"}
            className="min-h-9 rounded-full px-3.5"
            onPress={() => setCategory(c)}
          >
            {c}
          </Button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <p className="mt-10 rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Kono product pawa jayni — onno naam diye search kore dekhun.
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {sorted.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      )}
    </section>
  );
}

const FAQS: { q: string; a: string }[] = [
  {
    q: "Kivabe order korbo?",
    a: "Product card theke Add to Cart kore cart theke Checkout on WhatsApp chap din — puro order list shoho message WhatsApp-e ready hoye jabe. Chaile jekono product-er pashe Order button diyeo direct ekta product order korte parben.",
  },
  {
    q: "Delivery kivabe pabo?",
    a: "Sob product digital — order WhatsApp-e confirm howar por delivery-o WhatsApp/Telegram-ei pathiye deya hoy. Kono physical shipping nai, tai delivery fast hoy.",
  },
  {
    q: "Payment kivabe korbo?",
    a: "Cart theke Checkout page-e giye card diye online payment korte parben (secure Paddle checkout — jekhane product-er jonno available). Nahole Checkout on WhatsApp diye order confirm korun, payment-er bistarito WhatsApp chat-ei deya hobe. Order na diye age kichu pathanor dorkar nai.",
  },
  {
    q: "eSIM gula ki original? Validity koto?",
    a: "Hya — 100% new activation, modified/old/used kichu sell kora hoy na. Original T-Mobile eSIM-e 5GB data, unlimited text & calls shoho 1 month validity ache. Baki product-er validity prottek card-er detail-e lekha ache (jemon VPN 7 days / 1 month).",
  },
  {
    q: "Temporary Mail kivabe kaj kore?",
    a: "Uporer menu theke Temporary Mail-e gelei ekta free @mamunesim.com address toiri hoye jay — sign-up lage na. Eta receive-only inbox: sign-up ar verification code-er jonno use korun. Address kokhono expire hoy na, ar apnar save kora private link diye jekono device theke eki inbox khola jay.",
  },
  {
    q: "Number change ba replacement ki ache?",
    a: "Original T-Mobile eSIM-e unlimited number change subidha ache. Utel Physical eSIM-e replacement guarantee ache — baki product-e ja subidha ache ta prottek product-er detail-e ullekh kora ache.",
  },
];

function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-7xl px-3 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">FAQ</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Order, delivery ar Temporary Mail niye common proshner uttor.
          </p>
        </div>
        <Accordion className="mt-6 sm:mt-8" variant="surface">
          {FAQS.map((f, i) => (
            <Accordion.Item key={f.q} id={`faq-${i}`}>
              <Accordion.Heading>
                <Accordion.Trigger>
                  {f.q}
                  <Accordion.Indicator />
                </Accordion.Trigger>
              </Accordion.Heading>
              <Accordion.Panel>
                <Accordion.Body>{f.a}</Accordion.Body>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

const FEATURES = [
  { icon: Zap, title: "Fast Delivery", text: "Order er por druto delivery — WhatsApp-e confirm kore pathiye deya hoy." },
  { icon: ShieldCheck, title: "Reliable Service", text: "Trusted seller — original products, no modified/old/used items." },
  { icon: Headset, title: "24/7 Support", text: "WhatsApp, Telegram & Facebook — jekono somoy support paben." },
  { icon: Lock, title: "Secure Ordering", text: "Order hoy direct WhatsApp-e — seller-er sathei kotha bole confirm korun, kono fake checkout page nai." },
];

export default function Home() {
  const [quickProduct, setQuickProduct] = React.useState<Product | null>(null);
  const quickViewValue = React.useMemo(
    () => ({ open: (p: Product) => setQuickProduct(p) }),
    [],
  );
  return (
    <QuickViewContext.Provider value={quickViewValue}>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[42rem] max-w-full -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute -left-40 top-40 h-72 w-72 rounded-full bg-fuchsia-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -right-40 top-64 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-3 pb-12 pt-10 text-center sm:px-6 sm:pb-16 sm:pt-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <motion.img
              src="/logo.png"
              alt="MamunEsim logo"
              width={96}
              height={96}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45 }}
              className="mx-auto mb-5 h-16 w-16 rounded-[22%] shadow-2xl shadow-primary/30 sm:mb-6 sm:h-24 sm:w-24"
            />
            <Chip variant="soft" color="warning" className="mb-4 sm:mb-5">
              <Star className="h-3 w-3" />
              <Chip.Label>#1 Top Rated eSIM Seller</Chip.Label>
            </Chip>
            <h1 className="mx-auto max-w-3xl text-[clamp(1.75rem,7.5vw,2.5rem)] font-black leading-[1.15] tracking-tight sm:text-6xl sm:leading-tight">
              Premium{" "}
              <span className="bg-gradient-to-r from-fuchsia-500 via-primary to-pink-500 bg-clip-text text-transparent">
                eSIM, IP & VPN
              </span>{" "}
              —
              <span className="block">ek website-ei sob</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground sm:mt-5 sm:text-lg">
              Original T-Mobile & AT&T eSIM, HTTP Mega Bump IP, 9Proxy, Data Proxy ar VPN.
              100% new activation — modified/old/used kichu sell kori na.
            </p>
            <div className="mt-7 flex flex-col items-stretch justify-center gap-2.5 min-[480px]:flex-row min-[480px]:flex-wrap sm:mt-8 sm:gap-3">
              {/* HeroUI Button is not a link component, so the two hero CTAs
                  stay as real anchors with button styling. */}
              <a
                href="#products"
                className="inline-flex h-12 w-full items-center justify-center rounded-full bg-primary px-7 text-base font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90 min-[480px]:w-auto"
              >
                Shop Products
              </a>
              <Link
                to="/tempmail"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-card/50 px-7 text-base font-semibold text-foreground transition hover:bg-secondary min-[480px]:w-auto"
              >
                <Mail className="h-5 w-5" /> Free Temporary Mail
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground sm:mt-9 sm:gap-x-6">
              {["Fast Delivery", "100% Original", "24/7 Support"].map((t) => (
                <span key={t} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" /> {t}
                </span>
              ))}
            </div>
            {/* Category quick pills */}
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {CATEGORIES.map((c) => (
                <Link
                  key={c}
                  to={`/?category=${encodeURIComponent(c)}#products`}
                  className="rounded-full border border-border bg-card/60 px-3.5 py-1.5 text-xs font-semibold text-muted-foreground backdrop-blur transition hover:border-primary/50 hover:text-primary"
                >
                  {c}
                </Link>
              ))}
            </div>
            {/* Trust stats */}
            <div className="mx-auto mt-8 grid max-w-xl grid-cols-3 gap-2 sm:mt-10 sm:gap-3">
              {[
                { v: `${PRODUCTS.length}+`, l: "Products" },
                { v: "24/7", l: "Support" },
                { v: "100%", l: "Original · New" },
              ].map((s) => (
                <div
                  key={s.l}
                  className="rounded-2xl border border-primary/25 bg-gradient-to-b from-primary/10 to-card/60 px-2 py-3 shadow-sm backdrop-blur sm:py-4"
                >
                  <p className="text-xl font-black text-primary sm:text-2xl">{s.v}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-muted-foreground sm:text-xs">
                    {s.l}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <CategoryShowcase />
      <BestSellers />
      <FlashDeals />
      <Catalog />

      {/* Why choose us */}
      <section className="border-t border-border/60 bg-card/40">
        <div className="mx-auto max-w-7xl px-3 py-10 sm:px-6 sm:py-14">
          <div className="mb-6 text-center sm:mb-8">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">Why Choose MamunEsim</h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Fast Delivery · Reliable Service · 24/7 Support · Secure ordering via WhatsApp.
            </p>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: i * 0.07 }}
                className="h-full"
              >
                <Card className="h-full">
                  <Card.Content className="p-5 sm:p-6">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                      <f.icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 font-bold">{f.title}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">{f.text}</p>
                  </Card.Content>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <Faq />

      <QuickViewModal product={quickProduct} onClose={() => setQuickProduct(null)} />
    </QuickViewContext.Provider>
  );
}
