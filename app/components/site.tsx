import { Button, Chip, Drawer, Separator } from "@heroui/react";
import { Facebook, Mail, Minus, Moon, Plus, Send, ShoppingCart, Sun, Trash2, Zap } from "lucide-react";
import * as React from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useCart } from "~/lib/cart";
import { CONTACT, formatBDT } from "~/lib/products";
import { cn } from "~/lib/utils";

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
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary font-black text-lg text-primary-foreground shadow-lg shadow-primary/30">
            M
          </span>
          <span className="text-lg font-extrabold tracking-tight">
            Mamun<span className="text-primary">Esim</span>
            <span className="text-muted-foreground">.Com</span>
          </span>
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
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-4 pb-2 lg:hidden">
        {NAV.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className="whitespace-nowrap rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function Footer() {
  const navigate = useNavigate();
  const openExternal = (url: string) => window.open(url, "_blank", "noreferrer");
  return (
    <footer id="contact" className="border-t border-border/60 bg-card/40">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="text-lg font-extrabold">
            Mamun<span className="text-primary">Esim</span>.Com
          </p>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Zap className="h-4 w-4 text-primary" /> Fast Delivery | Reliable Service | 24/7 Support
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            eSIM, HTTP IP, Proxy, VPN & premium digital services.
          </p>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold">Quick Links</p>
          <ul className="space-y-2 text-muted-foreground">
            <li><Link className="hover:text-primary" to="/">Home</Link></li>
            <li><Link className="hover:text-primary" to="/#products">Products</Link></li>
            <li><Link className="hover:text-primary" to="/#flash-deals">Flash Deals</Link></li>
            <li><Link className="hover:text-primary" to="/tempmail">Temporary Mail</Link></li>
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
      <p className="py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} MamunEsim.Com · All rights reserved.
      </p>
    </footer>
  );
}

export function CartDrawer() {
  const { items, isOpen, setOpen, setQty, remove, total, productFor, checkoutLink, clear } = useCart();
  return (
    <Drawer isOpen={isOpen} onOpenChange={setOpen}>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog className="flex h-full flex-col">
            <Drawer.CloseTrigger />
            <Drawer.Header>
              <Drawer.Heading>Your Cart</Drawer.Heading>
              <p className="mt-1 text-sm text-muted-foreground">
                Order confirm korte checkout-e tap korun — puro order WhatsApp-e chole jabe.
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
                        <p className="text-sm font-semibold leading-snug">{p.name}</p>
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
                  className="bg-[#22c55e] font-semibold text-white shadow-lg shadow-green-500/25 hover:bg-[#1eb856]"
                  onPress={() => window.open(checkoutLink(), "_blank", "noreferrer")}
                >
                  Checkout on WhatsApp
                </Button>
                <Button variant="ghost" onPress={clear}>
                  Clear cart
                </Button>
              </Drawer.Footer>
            )}
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
