import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingCart, Trash2, Zap, Headset } from "lucide-react";
import { Link } from "react-router";
import type { Route } from "./+types/cart";
import { Button, Card, Chip } from "@heroui/react";
import { useCart } from "~/lib/cart";
import { formatBDT } from "~/lib/products";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Your Cart — MamunEsim" },
    { name: "description", content: "Review your cart and checkout securely on MamunEsim." },
  ];
}

export default function CartPage() {
  const { items, setQty, remove, total, count, productFor, checkoutLink, clear } = useCart();

  return (
    <div className="mx-auto max-w-5xl px-3 py-8 sm:px-6 sm:py-12">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Your Cart</h1>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">
        {count > 0
          ? `${count} item${count > 1 ? "s" : ""} — checkout-e giye card ba WhatsApp-e order confirm korun.`
          : "Cart khali ache — products theke add korun."}
      </p>

      {items.length === 0 ? (
        <Card className="mt-8">
          <Card.Content className="flex flex-col items-center gap-4 p-10 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ShoppingCart className="h-8 w-8" />
            </span>
            <p className="text-muted-foreground">Ekhono kichu add koren ni.</p>
            <Link
              to="/#products"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90"
            >
              Browse Products <ArrowRight className="h-4 w-4" />
            </Link>
          </Card.Content>
        </Card>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-3">
            {items.map((item) => {
              const p = productFor(item);
              if (!p) return null;
              return (
                <Card key={item.productId} className="p-0">
                  <Card.Content className="flex items-center gap-4 p-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/product/${p.id}`}
                        className="font-semibold leading-snug transition-colors hover:text-primary"
                      >
                        {p.name}
                      </Link>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <Chip size="sm" variant="soft">
                          <Chip.Label>{p.category}</Chip.Label>
                        </Chip>
                        <span className="text-xs text-muted-foreground">
                          {formatBDT(p.price)} each
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        isIconOnly
                        size="sm"
                        variant="outline"
                        aria-label="Decrease quantity"
                        onPress={() => setQty(item.productId, item.qty - 1)}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-7 text-center text-sm font-bold">{item.qty}</span>
                      <Button
                        isIconOnly
                        size="sm"
                        variant="outline"
                        aria-label="Increase quantity"
                        onPress={() => setQty(item.productId, item.qty + 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                    <p className="w-24 text-right font-extrabold text-primary">
                      {formatBDT(p.price * item.qty)}
                    </p>
                    <button
                      type="button"
                      className="cursor-pointer text-muted-foreground transition-colors hover:text-red-500"
                      onClick={() => remove(item.productId)}
                      aria-label={`Remove ${p.name}`}
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </Card.Content>
                </Card>
              );
            })}
            <Button variant="ghost" onPress={clear} className="text-muted-foreground">
              Clear cart
            </Button>
          </div>

          <Card className="h-fit border-primary/25 bg-gradient-to-b from-primary/10 to-card">
            <Card.Content className="p-5 sm:p-6">
              <h2 className="text-lg font-extrabold">Order Summary</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-semibold">{formatBDT(total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery</span>
                  <span className="font-semibold text-emerald-500">Digital · Free</span>
                </div>
                <div className="flex justify-between border-t border-border pt-3 text-base font-extrabold">
                  <span>Total</span>
                  <span className="text-primary">{formatBDT(total)}</span>
                </div>
              </div>
              <Link
                to="/checkout"
                className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-fuchsia-600 to-pink-600 text-base font-semibold text-white shadow-lg shadow-fuchsia-600/30 transition hover:opacity-95"
              >
                Proceed to Checkout <ArrowRight className="h-5 w-5" />
              </Link>
              <Button
                size="lg"
                fullWidth
                className="mt-3 bg-[#22c55e] font-semibold text-white shadow-md shadow-green-500/25 hover:bg-[#1eb856]"
                onPress={() => window.open(checkoutLink(), "_blank", "noreferrer")}
              >
                Checkout on WhatsApp
              </Button>
              <div className="mt-5 space-y-2 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-primary" /> Fast Delivery — digital products, no shipping wait.
                </p>
                <p className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Reliable Service — 100% original products.
                </p>
                <p className="flex items-center gap-1.5">
                  <Headset className="h-3.5 w-3.5 text-primary" /> 24/7 Support on WhatsApp & Telegram.
                </p>
              </div>
            </Card.Content>
          </Card>
        </div>
      )}
    </div>
  );
}
