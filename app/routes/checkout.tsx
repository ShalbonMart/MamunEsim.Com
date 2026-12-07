import {
  AlertCircle, ArrowLeft, CreditCard, Headset, Lock, ShieldCheck, Zap,
} from "lucide-react";
import * as React from "react";
import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/checkout";
import { Button, Card, Input, Spinner, TextArea } from "@heroui/react";
import { useCart } from "~/lib/cart";
import {
  isPaddleConfigured, openPaddleCheckout, paddlePriceIdFor,
} from "~/lib/paddle";
import { formatBDT, whatsappOrderLink } from "~/lib/products";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Checkout — MamunEsim" },
    { name: "description", content: "Secure checkout — pay by card via Paddle or order on WhatsApp." },
  ];
}

interface BuyerForm {
  name: string;
  email: string;
  phone: string;
  imei: string;
  eid: string;
  activationDetails: string;
}

const EMPTY_FORM: BuyerForm = {
  name: "",
  email: "",
  phone: "",
  imei: "",
  eid: "",
  activationDetails: "",
};

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { items, total, productFor, clear } = useCart();
  const [form, setForm] = React.useState<BuyerForm>(EMPTY_FORM);
  const [paying, setPaying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const set = (key: keyof BuyerForm) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const lines = items
    .map((item) => {
      const p = productFor(item);
      return p ? { product: p, qty: item.qty } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const hasEsim = lines.some((l) => l.product.category === "eSIM");
  const configured = isPaddleConfigured();
  const unmapped = lines.filter((l) => !paddlePriceIdFor(l.product.id));
  const cardAvailable = configured && unmapped.length === 0 && lines.length > 0;

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
  const formValid = form.name.trim().length >= 2 && emailValid;

  const whatsappLink = React.useMemo(() => {
    const orderLines = lines.map(
      (l) => `• ${l.product.name} × ${l.qty} — ${formatBDT(l.product.price * l.qty)}`,
    );
    orderLines.push(`Total: ${formatBDT(total)}`);
    if (form.name.trim()) orderLines.push(`Name: ${form.name.trim()}`);
    if (form.email.trim()) orderLines.push(`Email: ${form.email.trim()}`);
    if (form.phone.trim()) orderLines.push(`Phone/WhatsApp: ${form.phone.trim()}`);
    if (form.imei.trim()) orderLines.push(`IMEI: ${form.imei.trim()}`);
    if (form.eid.trim()) orderLines.push(`EID: ${form.eid.trim()}`);
    if (form.activationDetails.trim())
      orderLines.push(`Activation details: ${form.activationDetails.trim()}`);
    return whatsappOrderLink(orderLines);
  }, [lines, total, form]);

  const payWithCard = async () => {
    setError(null);
    if (!formValid) {
      setError("Please enter your name and a valid email — delivery is sent to this email.");
      return;
    }
    setPaying(true);
    try {
      const paddleItems = lines.map((l) => ({
        priceId: paddlePriceIdFor(l.product.id)!,
        quantity: l.qty,
      }));
      const customData: Record<string, string> = {
        buyerName: form.name.trim(),
        buyerEmail: form.email.trim(),
        phone: form.phone.trim(),
        source: "mamunesim-web",
        items: JSON.stringify(
          lines.map((l) => ({
            productId: l.product.id,
            name: l.product.name,
            quantity: l.qty,
          })),
        ),
      };
      if (form.imei.trim()) customData.imei = form.imei.trim();
      if (form.eid.trim()) customData.eid = form.eid.trim();
      if (form.activationDetails.trim())
        customData.activationDetails = form.activationDetails.trim();

      const opened = await openPaddleCheckout({
        items: paddleItems,
        customerEmail: form.email.trim(),
        customData,
        successUrl: `${window.location.origin}/checkout/success`,
        onCompleted: (transactionId) => {
          clear();
          navigate(
            transactionId
              ? `/checkout/success?_ptxn=${encodeURIComponent(transactionId)}`
              : "/checkout/success",
          );
        },
      });
      if (!opened) {
        setError(
          "Card checkout could not be opened. Please try again, or order on WhatsApp below.",
        );
      }
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-8 sm:px-6 sm:py-12">
      <Link
        to="/cart"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Back to cart
      </Link>
      <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Checkout</h1>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">
        Delivery email/WhatsApp-e pathano hoy — sothik information din.
      </p>

      {lines.length === 0 ? (
        <Card className="mt-8">
          <Card.Content className="flex flex-col items-center gap-4 p-10 text-center">
            <p className="text-muted-foreground">
              Cart khali — checkout korar moto kichu nai.
            </p>
            <Link
              to="/#products"
              className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90"
            >
              Browse Products
            </Link>
          </Card.Content>
        </Card>
      ) : (
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          {/* Buyer form */}
          <Card>
            <Card.Content className="space-y-6 p-5 sm:p-7">
              <section>
                <h2 className="text-lg font-extrabold">Your Information</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="co-name" className="mb-1.5 block text-sm font-medium">
                      Full name *
                    </label>
                    <Input
                      id="co-name"
                      value={form.name}
                      onChange={(e) => set("name")(e.target.value)}
                      placeholder="Your name"
                      fullWidth
                      autoComplete="name"
                    />
                  </div>
                  <div>
                    <label htmlFor="co-email" className="mb-1.5 block text-sm font-medium">
                      Email * <span className="font-normal text-muted-foreground">(delivery ekhane jabe)</span>
                    </label>
                    <Input
                      id="co-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => set("email")(e.target.value)}
                      placeholder="you@example.com"
                      fullWidth
                      autoComplete="email"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="co-phone" className="mb-1.5 block text-sm font-medium">
                      Phone / WhatsApp number
                    </label>
                    <Input
                      id="co-phone"
                      value={form.phone}
                      onChange={(e) => set("phone")(e.target.value)}
                      placeholder="+8801XXXXXXXXX"
                      fullWidth
                      autoComplete="tel"
                    />
                  </div>
                </div>
              </section>

              {hasEsim && (
                <section>
                  <h2 className="text-lg font-extrabold">eSIM Activation Details</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    eSIM activate korte device-er IMEI ar EID lage — phone-er
                    Settings → About theke paben. Na dile order-er por WhatsApp-e
                    chaoya hobe.
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="co-imei" className="mb-1.5 block text-sm font-medium">
                        IMEI
                      </label>
                      <Input
                        id="co-imei"
                        value={form.imei}
                        onChange={(e) => set("imei")(e.target.value)}
                        placeholder="35XXXXXXXXXXXXX"
                        fullWidth
                        inputMode="numeric"
                      />
                    </div>
                    <div>
                      <label htmlFor="co-eid" className="mb-1.5 block text-sm font-medium">
                        EID
                      </label>
                      <Input
                        id="co-eid"
                        value={form.eid}
                        onChange={(e) => set("eid")(e.target.value)}
                        placeholder="89XXXXXXXXXXXXXXXXXXXXXX"
                        fullWidth
                        inputMode="numeric"
                      />
                    </div>
                  </div>
                </section>
              )}

              <section>
                <label htmlFor="co-notes" className="mb-1.5 block text-sm font-medium">
                  Activation details / note (optional)
                </label>
                <TextArea
                  id="co-notes"
                  value={form.activationDetails}
                  onChange={(e) => set("activationDetails")(e.target.value)}
                  placeholder="Jekono extra information — jemon preferred number area code, device model…"
                  rows={3}
                  fullWidth
                />
              </section>

              {error && (
                <p className="flex items-start gap-2 rounded-2xl bg-red-500/10 p-3.5 text-sm font-medium text-red-600 dark:text-red-400" role="alert">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                </p>
              )}
            </Card.Content>
          </Card>

          {/* Summary + payment */}
          <Card className="border-primary/25 bg-gradient-to-b from-primary/10 to-card">
            <Card.Content className="p-5 sm:p-6">
              <h2 className="text-lg font-extrabold">Order Summary</h2>
              <ul className="mt-4 space-y-3">
                {lines.map((l) => (
                  <li key={l.product.id} className="flex items-start justify-between gap-3 text-sm">
                    <span className="leading-snug">
                      {l.product.name}{" "}
                      <span className="text-muted-foreground">× {l.qty}</span>
                    </span>
                    <span className="shrink-0 font-semibold">
                      {formatBDT(l.product.price * l.qty)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex justify-between border-t border-border pt-3 text-base font-extrabold">
                <span>Total (BDT list)</span>
                <span className="text-primary">{formatBDT(total)}</span>
              </div>

              {cardAvailable ? (
                <>
                  <Button
                    size="lg"
                    fullWidth
                    isDisabled={paying}
                    className="mt-5 bg-gradient-to-r from-fuchsia-600 to-pink-600 font-semibold text-white shadow-lg shadow-fuchsia-600/30 hover:opacity-95"
                    onPress={payWithCard}
                  >
                    {paying ? (
                      <Spinner size="sm" color="current" />
                    ) : (
                      <CreditCard className="h-5 w-5" />
                    )}
                    {paying ? "Opening secure checkout…" : "Pay with Card"}
                  </Button>
                  <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Secure payment by Paddle. Card checkout USD price-e charge
                    kore — Paddle window-tei final amount dekhte parben.
                  </p>
                </>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-border bg-background/50 p-4 text-sm leading-relaxed text-muted-foreground">
                  {!configured ? (
                    <>
                      <CreditCard className="mb-2 h-5 w-5 text-primary" />
                      Card payment setup hocche — ekhon order korte niche
                      WhatsApp button use korun.
                    </>
                  ) : (
                    <>
                      <CreditCard className="mb-2 h-5 w-5 text-primary" />
                      Cart-er{" "}
                      {unmapped.map((l) => `“${l.product.name}”`).join(", ")}{" "}
                      product-er jonno card checkout ekhono enable hoy ni —
                      purota order WhatsApp-e confirm korun.
                    </>
                  )}
                </div>
              )}

              <Button
                size="lg"
                fullWidth
                className="mt-3 bg-[#22c55e] font-semibold text-white shadow-md shadow-green-500/25 hover:bg-[#1eb856]"
                onPress={() => window.open(whatsappLink, "_blank", "noreferrer")}
              >
                Order on WhatsApp
              </Button>

              <div className="mt-5 space-y-2 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-primary" /> Fast Delivery — payment confirm holei delivery shuru.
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
