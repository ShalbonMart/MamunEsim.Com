import { motion } from "motion/react";
import {
  CheckCircle2, Clock, Eye, Flame, Headset, Lock, Mail, Search, ShieldCheck,
  ShoppingCart, Star, Zap,
} from "lucide-react";
import * as React from "react";
import { Link } from "react-router";
import type { Route } from "./+types/home";
import { Accordion, Button, Card, Chip, Input, ListBox, Modal, Select } from "@heroui/react";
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
const QuickViewContext = React.createContext<{ open: (p: Product) => void }>({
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
                </Modal.Body>
                <Modal.Footer>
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

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { add, setOpen } = useCart();
  const quickView = useQuickView();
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
      <Card className="group flex h-full flex-col overflow-hidden transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10">
        <Card.Content className="flex flex-1 flex-col p-5">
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
          <h3 className="mt-3 text-base font-bold leading-snug">{product.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{product.detail}</p>
          <p className="mt-4 text-2xl font-extrabold text-primary">
            {formatBDT(product.price)}
          </p>
          <div className="mt-4 flex gap-2 pt-1 mt-auto">
            <Button
              className="flex-1"
              onPress={() => {
                add(product);
                setOpen(true);
              }}
            >
              <ShoppingCart className="h-4 w-4" /> Add to Cart
            </Button>
            <Button
              isIconOnly
              variant="outline"
              aria-label={`Quick view ${product.name}`}
              onPress={() => quickView.open(product)}
            >
              <Eye className="h-4 w-4" />
            </Button>
            <Button
              aria-label={`Order ${product.name} on WhatsApp`}
              className="bg-[#22c55e] font-semibold text-white hover:bg-[#1eb856]"
              onPress={() => window.open(orderLink, "_blank", "noreferrer")}
            >
              Order
            </Button>
          </div>
        </Card.Content>
      </Card>
    </motion.div>
  );
}

function BestSellers() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <Chip variant="soft" color="warning" className="mb-3">
            <Star className="h-3 w-3" />
            <Chip.Label>Top Selling</Chip.Label>
          </Chip>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Best Sellers</h2>
          <p className="mt-2 text-muted-foreground">Customer-der sobcheye beshi kena 2 ta product.</p>
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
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
              <Card.Content className="p-7">
                <Chip variant="soft" color="warning">
                  <Star className="h-3 w-3" />
                  <Chip.Label>#1 Top Seller</Chip.Label>
                </Chip>
                <h3 className="mt-4 text-2xl font-extrabold leading-tight">{p.name}</h3>
                <p className="mt-2 text-muted-foreground">{p.detail}</p>
                <p className="mt-5 text-4xl font-black text-primary">{formatBDT(p.price)}</p>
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
    <div className="mt-6 flex flex-wrap gap-3">
      <Button
        size="lg"
        onPress={() => {
          add(product);
          setOpen(true);
        }}
      >
        <ShoppingCart className="h-5 w-5" /> Add to Cart
      </Button>
      <Button
        size="lg"
        className="bg-[#22c55e] font-semibold text-white shadow-lg shadow-green-500/25 hover:bg-[#1eb856]"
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
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-xl font-black text-primary-foreground shadow-lg shadow-primary/30">
        {v}
      </span>
      <span className="mt-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
    </div>
  );
  return (
    <section id="flash-deals" className="border-y border-border/60 bg-card/40">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Chip variant="soft" color="accent" className="mb-3">
              <Flame className="h-3 w-3" />
              <Chip.Label>Limited Time</Chip.Label>
            </Chip>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Flash Deals</h2>
            <p className="mt-2 text-muted-foreground">Ajker deals — midnight-e countdown sesh hobe.</p>
          </div>
          <div className="flex items-center gap-2" aria-label="Flash deal countdown">
            <Clock className="h-5 w-5 text-primary" />
            <Cell v={t.h} label="Hours" />
            <span className="pb-5 text-xl font-black text-primary">:</span>
            <Cell v={t.m} label="Mins" />
            <span className="pb-5 text-xl font-black text-primary">:</span>
            <Cell v={t.s} label="Secs" />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<Category | "All">("All");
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
    <section id="products" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">All Products</h2>
      <p className="mt-2 text-muted-foreground">
        {PRODUCTS.length} ta product — eSIM, IP, Proxy, VPN & paid services.
      </p>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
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
            className="rounded-full"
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
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
    a: "Website-e online payment nai — order confirm korar somoy WhatsApp chat-ei payment-er bistarito deya hobe. Order na diye age kichu pathanor dorkar nai.",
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
    <section id="faq" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">FAQ</h2>
          <p className="mt-2 text-muted-foreground">
            Order, delivery ar Temporary Mail niye common proshner uttor.
          </p>
        </div>
        <Accordion className="mt-8" variant="surface">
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
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-14 text-center sm:px-6 sm:pt-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <motion.img
              src="/logo.png"
              alt="MamunEsim logo"
              width={96}
              height={96}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45 }}
              className="mx-auto mb-6 h-20 w-20 rounded-[22%] shadow-2xl shadow-primary/30 sm:h-24 sm:w-24"
            />
            <Chip variant="soft" color="warning" className="mb-5">
              <Star className="h-3 w-3" />
              <Chip.Label>#1 Top Rated eSIM Seller</Chip.Label>
            </Chip>
            <h1 className="mx-auto max-w-3xl text-4xl font-black leading-tight tracking-tight sm:text-6xl">
              Premium <span className="text-primary">eSIM</span>, IP & VPN —
              <span className="block">ek website-ei sob</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
              Original T-Mobile & AT&T eSIM, HTTP Mega Bump IP, 9Proxy, Data Proxy ar VPN.
              100% new activation — modified/old/used kichu sell kori na.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {/* HeroUI Button is not a link component, so the two hero CTAs
                  stay as real anchors with button styling. */}
              <a
                href="#products"
                className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-7 text-base font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90"
              >
                Shop Products
              </a>
              <Link
                to="/tempmail"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card/50 px-7 text-base font-semibold text-foreground transition hover:bg-secondary"
              >
                <Mail className="h-5 w-5" /> Free Temporary Mail
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {["Fast Delivery", "100% Original", "24/7 Support"].map((t) => (
                <span key={t} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" /> {t}
                </span>
              ))}
            </div>
            {/* Trust stats */}
            <div className="mx-auto mt-10 grid max-w-xl grid-cols-3 gap-3">
              {[
                { v: `${PRODUCTS.length}+`, l: "Products" },
                { v: "24/7", l: "Support" },
                { v: "100%", l: "Original · New" },
              ].map((s) => (
                <div
                  key={s.l}
                  className="rounded-2xl border border-border bg-card/60 px-2 py-4"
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

      <BestSellers />
      <FlashDeals />
      <Catalog />

      {/* Why choose us */}
      <section className="border-t border-border/60 bg-card/40">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="mb-8 text-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Why Choose MamunEsim</h2>
            <p className="mt-2 text-muted-foreground">
              Fast Delivery · Reliable Service · 24/7 Support · Secure ordering via WhatsApp.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
                  <Card.Content className="p-6">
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
