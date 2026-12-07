import { motion } from "motion/react";
import { ArrowRight, CheckCircle2, Headset, Mail, MessageCircle } from "lucide-react";
import * as React from "react";
import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/checkout-success";
import { Button, Card } from "@heroui/react";
import { useCart } from "~/lib/cart";
import { CONTACT } from "~/lib/products";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Order Received — MamunEsim" },
    { name: "description", content: "Thank you! Your MamunEsim order has been received." },
  ];
}

export default function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const { clear } = useCart();

  // Paddle appends the transaction id to the success URL (?_ptxn=txn_…);
  // the overlay flow also passes it when navigating from the checkout page.
  const transactionId =
    searchParams.get("_ptxn") ??
    searchParams.get("transaction_id") ??
    searchParams.get("txn_id");

  // A completed payment means the cart has done its job — empty it so the
  // buyer does not accidentally re-order the same items.
  React.useEffect(() => {
    clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-3 py-12 sm:px-6 sm:py-16">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <Card className="overflow-hidden border-primary/25 p-0">
          <div className="bg-gradient-to-br from-fuchsia-600 via-primary to-pink-600 px-6 py-10 text-center text-white">
            <motion.span
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, type: "spring", stiffness: 200, damping: 14 }}
              className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/40 backdrop-blur"
            >
              <CheckCircle2 className="h-10 w-10" />
            </motion.span>
            <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">
              Thank you! Order received.
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-white/85 sm:text-base">
              Apnar order peye gechi — delivery email / WhatsApp-e pathiye deya
              hobe. Inbox (ar spam folder) check kore rakhun.
            </p>
          </div>
          <Card.Content className="space-y-4 p-6 sm:p-8">
            {transactionId && (
              <div className="rounded-2xl bg-secondary/60 px-4 py-3 text-center text-sm">
                <span className="text-muted-foreground">Payment reference: </span>
                <span className="font-mono font-semibold">{transactionId}</span>
              </div>
            )}
            <ul className="space-y-3 text-sm leading-relaxed">
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                eSIM / product details apnar deya email-e jabe — vul email diye
                thakle ekhoni WhatsApp-e janiye din.
              </li>
              <li className="flex gap-2.5">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                Druto delivery pete order-er kotha bole WhatsApp-e ekta message
                diye rakhte paren: {CONTACT.whatsappDisplay}
              </li>
              <li className="flex gap-2.5">
                <Headset className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                24/7 support — jekono somossa hole WhatsApp ba Telegram{" "}
                {CONTACT.telegramHandle}-e knock din.
              </li>
            </ul>
            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
              <Button
                size="lg"
                fullWidth
                className="bg-[#22c55e] font-semibold text-white shadow-md shadow-green-500/25 hover:bg-[#1eb856]"
                onPress={() =>
                  window.open(
                    `https://wa.me/${CONTACT.whatsappNumber}?text=${encodeURIComponent(
                      transactionId
                        ? `Hello MamunEsim! I just paid online (ref: ${transactionId}). Please deliver my order.`
                        : "Hello MamunEsim! I just placed an order on the website. Please deliver it.",
                    )}`,
                    "_blank",
                    "noreferrer",
                  )
                }
              >
                <MessageCircle className="h-5 w-5" /> Message on WhatsApp
              </Button>
              <Link
                to="/#products"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-card px-6 font-semibold transition hover:bg-secondary sm:w-auto"
              >
                Continue Shopping <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Card.Content>
        </Card>
      </motion.div>
    </div>
  );
}
