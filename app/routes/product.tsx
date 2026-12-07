import { motion } from "motion/react";
import {
  ArrowLeft, BadgeCheck, CheckCircle2, CreditCard, Headset, Minus, Plus,
  ShieldCheck, ShoppingCart, Star, Zap,
} from "lucide-react";
import * as React from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Route } from "./+types/product";
import { Button, Card, Chip } from "@heroui/react";
import { ProductVisual, Stars, detailBullets, pseudoRating } from "~/components/product-ui";
import { ProductCard, QuickViewContext } from "./home";
import { useCart } from "~/lib/cart";
import { canPayByCard } from "~/lib/paddle";
import {
  PRODUCTS, whatsappOrderLink, formatBDT, type Product,
} from "~/lib/products";

export function meta({ params }: Route.MetaArgs) {
  const product = PRODUCTS.find((p) => p.id === params.id);
  if (!product) {
    return [{ title: "Product not found — MamunEsim" }];
  }
  return [
    { title: `${product.name} — ${formatBDT(product.price)} | MamunEsim` },
    {
      name: "description",
      content: `${product.name} — ${product.detail}. ${formatBDT(product.price)}. Fast delivery, reliable service, 24/7 support.`,
    },
  ];
}

export function loader({ params }: Route.LoaderArgs) {
  const product = PRODUCTS.find((p) => p.id === params.id);
  if (!product) {
    throw new Response("Product not found", { status: 404 });
  }
  return { productId: product.id };
}

const TRUST = [
  { Icon: Zap, label: "Fast Delivery" },
  { Icon: ShieldCheck, label: "Reliable Service" },
  { Icon: Headset, label: "24/7 Support" },
  { Icon: BadgeCheck, label: "100% Original" },
];

function QtySelector({
  qty,
  setQty,
}: {
  qty: number;
  setQty: (n: number) => void;
}) {
  return (
    <div className="flex items-center gap-1 rounded-full border border-border bg-card p-1">
      <Button
        isIconOnly
        size="sm"
        variant="ghost"
        aria-label="Decrease quantity"
        onPress={() => setQty(Math.max(1, qty - 1))}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <span className="w-8 text-center text-base font-bold" aria-live="polite">
        {qty}
      </span>
      <Button
        isIconOnly
        size="sm"
        variant="ghost"
        aria-label="Increase quantity"
        onPress={() => setQty(Math.min(99, qty + 1))}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default function ProductPage({ loaderData }: Route.ComponentProps) {
  const params = useParams();
  const navigate = useNavigate();
  const { addQty, setOpen } = useCart();
  const [qty, setQty] = React.useState(1);

  const product = PRODUCTS.find((p) => p.id === (params.id ?? loaderData.productId))!;
  const { rating, reviews } = pseudoRating(product.id);
  const bullets = detailBullets(product.detail);
  const cardReady = canPayByCard(product.id);
  const related = PRODUCTS.filter(
    (p) => p.category === product.category && p.id !== product.id,
  ).slice(0, 4);

  // Reset quantity when navigating between products (related clicks).
  React.useEffect(() => {
    setQty(1);
  }, [product.id]);

  const whatsappLink = whatsappOrderLink([
    `• ${product.name} × ${qty} — ${formatBDT(product.price * qty)}`,
    `Total: ${formatBDT(product.price * qty)}`,
  ]);

  const buyNow = () => {
    addQty(product, qty);
    if (cardReady) {
      navigate("/checkout");
    } else {
      // No Paddle price mapped for this product yet — the Buy button
      // falls back to the WhatsApp order flow (see note under the CTAs).
      window.open(whatsappLink, "_blank", "noreferrer");
    }
  };

  // Quick view on this page simply jumps to that product's own page.
  const quickViewValue = React.useMemo(
    () => ({ open: (p: Product) => navigate(`/product/${p.id}`) }),
    [navigate],
  );

  return (
    <QuickViewContext.Provider value={quickViewValue}>
      <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-10">
        <Link
          to="/#products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> Back to products
        </Link>

        <div className="mt-5 grid gap-6 lg:grid-cols-2 lg:gap-10">
          {/* Visual */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Card className="group overflow-hidden p-0 shadow-xl shadow-primary/10">
              <div className="relative">
                <ProductVisual product={product} height="h-64 sm:h-80" iconSize="h-24 w-24" />
                <div className="absolute left-4 top-4 flex flex-col items-start gap-1.5">
                  {product.bestSeller && (
                    <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-zinc-900 shadow">
                      Best Seller
                    </span>
                  )}
                  {product.flashDeal && (
                    <span className="rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow">
                      Flash Deal
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-px bg-border/50 sm:grid-cols-4">
                {TRUST.map(({ Icon, label }) => (
                  <div
                    key={label}
                    className="flex flex-col items-center gap-1.5 bg-card px-2 py-4 text-center"
                  >
                    <Icon className="h-5 w-5 text-primary" />
                    <span className="text-[11px] font-semibold sm:text-xs">{label}</span>
                  </div>
                ))}
              </div>
            </Card>
          </motion.div>

          {/* Details */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
          >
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
                  <Chip.Label>Flash Deal</Chip.Label>
                </Chip>
              )}
            </div>
            <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
              {product.name}
            </h1>
            <div className="mt-3 flex items-center gap-2">
              <Stars value={rating} className="h-4 w-4" />
              <span className="text-sm text-muted-foreground">
                {rating.toFixed(1)} · {reviews} reviews
              </span>
            </div>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {product.detail}
            </p>
            {bullets.length > 1 && (
              <ul className="mt-4 space-y-2">
                {bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-6 text-4xl font-black text-primary sm:text-5xl">
              {formatBDT(product.price)}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Digital delivery — order confirm howar por WhatsApp / email-e pathiye deya hoy.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <QtySelector qty={qty} setQty={setQty} />
              <Button
                size="lg"
                variant="outline"
                className="flex-1 sm:flex-none sm:px-6"
                onPress={() => {
                  addQty(product, qty);
                  setOpen(true);
                }}
              >
                <ShoppingCart className="h-5 w-5" /> Add to Cart
              </Button>
              <Button
                size="lg"
                className="flex-1 bg-gradient-to-r from-fuchsia-600 to-pink-600 font-semibold text-white shadow-lg shadow-fuchsia-600/30 hover:opacity-95 sm:flex-none sm:px-8"
                onPress={buyNow}
              >
                <CreditCard className="h-5 w-5" /> Buy Now
              </Button>
            </div>
            {!cardReady && (
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Note: ei product-er jonno card checkout ekhono enable hoy ni —
                Buy Now chaple order WhatsApp-e jabe (nicheo direct WhatsApp
                button ache).
              </p>
            )}
            <Button
              size="lg"
              fullWidth
              className="mt-3 bg-[#22c55e] font-semibold text-white shadow-md shadow-green-500/25 hover:bg-[#1eb856]"
              onPress={() => window.open(whatsappLink, "_blank", "noreferrer")}
            >
              Order on WhatsApp
            </Button>

            <div className="mt-6 grid grid-cols-3 gap-2 text-center">
              {[
                { Icon: Zap, label: "Fast Delivery" },
                { Icon: ShieldCheck, label: "Reliable Service" },
                { Icon: Headset, label: "24/7 Support" },
              ].map(({ Icon, label }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-border bg-card/60 px-2 py-3"
                >
                  <Icon className="mx-auto h-5 w-5 text-primary" />
                  <p className="mt-1.5 text-[11px] font-semibold sm:text-xs">{label}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Related products */}
        {related.length > 0 && (
          <section className="mt-12 sm:mt-16">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Related Products
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {product.category} category-r aro products.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {related.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </div>
          </section>
        )}
      </div>
    </QuickViewContext.Provider>
  );
}
