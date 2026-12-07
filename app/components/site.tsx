import { Button, Chip, Drawer, Separator } from "@heroui/react";
import { ArrowUp, Facebook, Mail, Menu, MessageCircle, Minus, Moon, Plus, Send, Settings, ShoppingCart, Sun, Trash2, Zap } from "lucide-react";
import * as React from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useCart } from "~/lib/cart";
import { CATEGORIES, CONTACT, formatBDT } from "~/lib/products";
import { cn } from "~/lib/utils";

/** Brand logo (public/logo.png) + wordmark, used in header and footer. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <img
        src="/logo.png"
        alt="MamunEsim logo"
        width={size}
        height={size}
        className="shrink-0 rounded-[22%] shadow-lg shadow-primary/25"
        style={{ width: size, height: size }}
      />
      <span className="text-base font-extrabold tracking-tight sm:text-lg">
        Mamun<span className="text-primary">Esim</span>
        <span className="text-muted-foreground">.Com</span>
      </span>
    </span>
  );
}

/* HeroUI v3 note: the library has no Navbar component, so the header/footer
   keep custom layout markup, but every interactive control inside them
   (buttons, chips, drawer, separator) is a HeroUI component. */

export function ThemeToggle() {
  const [light, setLight] = React.useState(false);
  React.useEffect(() => {
    setLight(document.documentElement.classList.contains("light"));
  }, []);
  return (
    <Button
      isIconOnly
      variant="ghost"
      aria-label="Toggle theme"
      onPress={() => {
        const next = !light;
        setLight(next);
        const el = document.documentElement;
        el.classList.toggle("light", next);
        el.classList.toggle("dark", !next);
        el.setAttribute("data-theme", next ? "light" : "dark");
        try {
          localStorage.setItem("mamunesim-theme", next ? "light" : "dark");
        } catch { /* ignore */ }
      }}
    >
      {light ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
    </Button>
  );
}

const NAV = [
  { to: "/", label: "Home" },
  { to: "/#products", label: "Products" },
  { to: "/#flash-deals", label: "Flash Deals" },
  { to: "/tempmail", label: "Temporary Mail" },
  { to: "/#contact", label: "Contact" },
];

export function Header() {
  const { count, setOpen } = useCart();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const location = useLocation();
  // Close the mobile menu whenever the route changes.
  React.useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);
  return (
    <header className="sticky top-0 z-40">
      {/* Announcement bar */}
      <div className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-4 py-1.5 text-center text-[11px] font-semibold sm:px-6 sm:text-xs">
          <span className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5" /> Fast Delivery
          </span>
          <span aria-hidden className="max-[420px]:hidden">·</span>
          <span className="max-[420px]:hidden">24/7 Support</span>
          <span aria-hidden className="max-[420px]:hidden">·</span>
          <a
            href={`https://wa.me/${CONTACT.whatsappNumber}`}
            target="_blank"
            rel="noreferrer"
            className="underline-offset-2 hover:underline"
          >
            WhatsApp {CONTACT.whatsappDisplay}
          </a>
        </div>
      </div>
      <div className="border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6">
          <Link to="/" aria-label="MamunEsim home">
            <Logo />
          </Link>
          <nav className="ml-6 hidden items-center gap-1 lg:flex">
            {NAV.map((item) =>
              item.to.startsWith("/#") || item.to === "/" ? (
                <Link
                  key={item.label}
                  to={item.to}
                  className="rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  {item.label}
                </Link>
              ) : (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      "rounded-full px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary hover:text-foreground",
                      isActive ? "bg-primary/10 text-primary" : "text-muted-foreground",
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ),
            )}
            {/* Temp Mail settings live in the tempmail page's drawer; this
                link opens it via ?settings=open. */}
            <Link
              to="/tempmail?settings=open"
              className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Settings className="h-4 w-4" /> Temp Mail Settings
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <Button
              isIconOnly
              variant="outline"
              className="relative"
              aria-label="Open cart"
              onPress={() => setOpen(true)}
            >
              <ShoppingCart className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
                  {count}
                </span>
              )}
            </Button>
            <Button
              isIconOnly
              variant="outline"
              className="lg:hidden"
              aria-label="Open menu"
              onPress={() => setMenuOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>
      {/* Mobile menu — HeroUI Drawer */}
      <Drawer isOpen={menuOpen} onOpenChange={setMenuOpen}>
        <Drawer.Backdrop>
          <Drawer.Content placement="left">
            <Drawer.Dialog className="flex h-full max-w-[100vw] flex-col border-r border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
              <Drawer.CloseTrigger />
              <Drawer.Header>
                <Logo />
              </Drawer.Header>
              <Drawer.Body className="flex-1 overflow-y-auto">
                <nav className="flex flex-col gap-1">
                  {NAV.map((item) => (
                    <Link
                      key={item.label}
                      to={item.to}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-xl px-4 py-3 text-base font-semibold transition-colors hover:bg-secondary"
                    >
                      {item.label}
                    </Link>
                  ))}
                  <Link
                    to="/tempmail?settings=open"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-4 py-3 text-base font-semibold transition-colors hover:bg-secondary"
                  >
                    <Settings className="h-5 w-5" /> Temp Mail Settings
                  </Link>
                </nav>
                <Separator className="my-5" />
                <p className="px-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Order & Support
                </p>
                <div className="mt-3 flex flex-col gap-2 px-4">
                  <a
                    href={`https://wa.me/${CONTACT.whatsappNumber}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-sm font-medium hover:text-primary"
                  >
                    <MessageCircle className="h-4 w-4 text-emerald-500" /> WhatsApp {CONTACT.whatsappDisplay}
                  </a>
                  <a
                    href={CONTACT.telegramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-sm font-medium hover:text-primary"
                  >
                    <Send className="h-4 w-4 text-primary" /> Telegram {CONTACT.telegramHandle}
                  </a>
                  <a
                    href={CONTACT.facebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-sm font-medium hover:text-primary"
                  >
                    <Facebook className="h-4 w-4 text-primary" /> Facebook {CONTACT.facebookName}
                  </a>
                </div>
              </Drawer.Body>
              <Drawer.Footer>
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Zap className="h-3.5 w-3.5 text-primary" /> Fast Delivery | Reliable Service | 24/7 Support
                </p>
              </Drawer.Footer>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
    </header>
  );
}

/**
 * Floating actions (rendered once in the root layout):
 * a WhatsApp chat button and a back-to-top button, bottom-right,
 * on both mobile and desktop.
 */
export function FloatingActions() {
  const [showTop, setShowTop] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 sm:bottom-5 sm:right-5 sm:gap-2.5">
      {showTop && (
        <Button
          isIconOnly
          variant="outline"
          aria-label="Back to top"
          className="bg-card shadow-xl"
          onPress={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <ArrowUp className="h-5 w-5" />
        </Button>
      )}
      <a
        href={`https://wa.me/${CONTACT.whatsappNumber}?text=${encodeURIComponent("Hello MamunEsim! I have a question.")}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
        className="flex h-12 w-12 items-center justify-center rounded-full bg-[#22c55e] text-white shadow-2xl shadow-green-500/30 transition-transform hover:scale-105 sm:h-14 sm:w-14"
      >
        <MessageCircle className="h-6 w-6 sm:h-7 sm:w-7" />
      </a>
    </div>
  );
}

export function Footer() {
  const navigate = useNavigate();
  const openExternal = (url: string) => window.open(url, "_blank", "noreferrer");
  return (
    <footer id="contact" className="border-t border-border/60 bg-card/40">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 sm:py-12 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Zap className="h-4 w-4 shrink-0 text-primary" /> Fast Delivery | Reliable Service | 24/7 Support
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            eSIM, HTTP IP, Proxy, VPN & premium digital services — plus a free
            private Temporary Mail for sign-ups and verification codes.
          </p>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold">Quick Links</p>
          <ul className="space-y-2 text-muted-foreground">
            <li><Link className="hover:text-primary" to="/">Home</Link></li>
            <li><Link className="hover:text-primary" to="/#products">Products</Link></li>
            <li><Link className="hover:text-primary" to="/cart">Your Cart</Link></li>
            <li><Link className="hover:text-primary" to="/#flash-deals">Flash Deals</Link></li>
            <li><Link className="hover:text-primary" to="/tempmail">Temporary Mail</Link></li>
            <li><Link className="hover:text-primary" to="/#faq">FAQ</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold">Categories</p>
          <ul className="space-y-2 text-muted-foreground">
            {CATEGORIES.map((c) => (
              <li key={c}>
                <Link className="hover:text-primary" to="/#products">{c}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold">Order & Support</p>
          <ul className="space-y-2 text-muted-foreground">
            <li>
              <a className="hover:text-primary" href={`https://wa.me/${CONTACT.whatsappNumber}`} target="_blank" rel="noreferrer">
                WhatsApp: {CONTACT.whatsappDisplay}
              </a>
            </li>
            <li>
              <a className="hover:text-primary" href={CONTACT.telegramUrl} target="_blank" rel="noreferrer">
                Telegram: {CONTACT.telegramHandle}
              </a>
            </li>
            <li>
              <a className="hover:text-primary" href={CONTACT.facebookUrl} target="_blank" rel="noreferrer">
                Facebook: {CONTACT.facebookName}
              </a>
            </li>
          </ul>
          <div className="mt-4 flex gap-2">
            <Button isIconOnly variant="outline" aria-label="WhatsApp" onPress={() => openExternal(`https://wa.me/${CONTACT.whatsappNumber}`)}>
              <Send className="h-4 w-4" />
            </Button>
            <Button isIconOnly variant="outline" aria-label="Telegram" onPress={() => openExternal(CONTACT.telegramUrl)}>
              <Send className="h-4 w-4" />
            </Button>
            <Button isIconOnly variant="outline" aria-label="Facebook" onPress={() => openExternal(CONTACT.facebookUrl)}>
              <Facebook className="h-4 w-4" />
            </Button>
            <Button isIconOnly variant="outline" aria-label="Temporary Mail" onPress={() => navigate("/tempmail")}>
              <Mail className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
      <Separator />
      <p className="py-5 text-center text-xs text-muted-foreground max-sm:pb-20">
        © {new Date().getFullYear()} MamunEsim.Com · All rights reserved.
      </p>
    </footer>
  );
}

export function CartDrawer() {
  const { items, isOpen, setOpen, setQty, remove, total, productFor, checkoutLink, clear } = useCart();
  const navigate = useNavigate();
  return (
    <Drawer isOpen={isOpen} onOpenChange={setOpen}>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog className="flex h-full max-w-[100vw] flex-col">
            <Drawer.CloseTrigger />
            <Drawer.Header>
              <Drawer.Heading>Your Cart</Drawer.Heading>
              <p className="mt-1 text-sm text-muted-foreground">
                Checkout-e giye card-e pay korun, ba WhatsApp-e order confirm korun.
              </p>
            </Drawer.Header>
            <Drawer.Body className="flex-1 space-y-3 overflow-y-auto">
              {items.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-muted-foreground">
                  <ShoppingCart className="h-10 w-10" />
                  <p className="text-sm">Cart khali. Products theke add korun.</p>
                </div>
              )}
              {items.map((item) => {
                const p = productFor(item);
                if (!p) return null;
                return (
                  <div key={item.productId} className="rounded-2xl border border-border bg-background/50 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/product/${p.id}`}
                          onClick={() => setOpen(false)}
                          className="text-sm font-semibold leading-snug transition-colors hover:text-primary"
                        >
                          {p.name}
                        </Link>
                        <Chip size="sm" variant="soft" className="mt-1.5">
                          <Chip.Label>{p.category}</Chip.Label>
                        </Chip>
                      </div>
                      <button
                        className="text-muted-foreground transition-colors hover:text-red-500 cursor-pointer"
                        onClick={() => remove(item.productId)}
                        aria-label={`Remove ${p.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Button isIconOnly size="sm" variant="outline" aria-label="Decrease quantity" onPress={() => setQty(item.productId, item.qty - 1)}>
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-6 text-center text-sm font-bold">{item.qty}</span>
                        <Button isIconOnly size="sm" variant="outline" aria-label="Increase quantity" onPress={() => setQty(item.productId, item.qty + 1)}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                      <p className="font-bold text-primary">{formatBDT(p.price * item.qty)}</p>
                    </div>
                  </div>
                );
              })}
            </Drawer.Body>
            {items.length > 0 && (
              <Drawer.Footer className="flex-col items-stretch gap-2">
                <div className="flex items-center justify-between text-base font-bold">
                  <span>Total</span>
                  <span className="text-primary">{formatBDT(total)}</span>
                </div>
                <Button
                  size="lg"
                  fullWidth
                  className="bg-gradient-to-r from-fuchsia-600 to-pink-600 font-semibold text-white shadow-lg shadow-fuchsia-600/30 hover:opacity-95"
                  onPress={() => {
                    setOpen(false);
                    navigate("/checkout");
                  }}
                >
                  Proceed to Checkout
                </Button>
                <Button
                  size="lg"
                  fullWidth
                  className="bg-[#22c55e] font-semibold text-white shadow-lg shadow-green-500/25 hover:bg-[#1eb856]"
                  onPress={() => window.open(checkoutLink(), "_blank", "noreferrer")}
                >
                  Checkout on WhatsApp
                </Button>
                <div className="flex items-center justify-between">
                  <Button
                    variant="ghost"
                    size="sm"
                    onPress={() => {
                      setOpen(false);
                      navigate("/cart");
                    }}
                  >
                    View cart page
                  </Button>
                  <Button variant="ghost" size="sm" onPress={clear}>
                    Clear cart
                  </Button>
                </div>
              </Drawer.Footer>
            )}
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
