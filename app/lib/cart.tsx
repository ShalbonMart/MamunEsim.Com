import * as React from "react";
import type { Product } from "./products";
import { PRODUCTS, whatsappOrderLink } from "./products";
import { formatBDT } from "./utils";

export interface CartItem {
  productId: string;
  qty: number;
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  total: number;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  add: (product: Product) => void;
  addQty: (product: Product, qty: number) => void;
  remove: (productId: string) => void;
  setQty: (productId: string, qty: number) => void;
  clear: () => void;
  productFor: (item: CartItem) => Product | undefined;
  checkoutLink: () => string;
}

const CartContext = React.createContext<CartContextValue | null>(null);
const STORAGE_KEY = "mamunesim-cart";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<CartItem[]>([]);
  const [isOpen, setOpen] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(JSON.parse(raw) as CartItem[]);
    } catch {
      /* ignore */
    }
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items]);

  const productFor = React.useCallback(
    (item: CartItem) => PRODUCTS.find((p) => p.id === item.productId),
    [],
  );

  const value = React.useMemo<CartContextValue>(() => {
    const count = items.reduce((sum, i) => sum + i.qty, 0);
    const total = items.reduce((sum, i) => {
      const p = PRODUCTS.find((x) => x.id === i.productId);
      return sum + (p ? p.price * i.qty : 0);
    }, 0);
    return {
      items,
      count,
      total,
      isOpen,
      setOpen,
      productFor,
      add: (product) =>
        setItems((prev) => {
          const found = prev.find((i) => i.productId === product.id);
          if (found)
            return prev.map((i) =>
              i.productId === product.id ? { ...i, qty: i.qty + 1 } : i,
            );
          return [...prev, { productId: product.id, qty: 1 }];
        }),
      addQty: (product, qty) =>
        setItems((prev) => {
          const n = Math.max(1, Math.floor(qty) || 1);
          const found = prev.find((i) => i.productId === product.id);
          if (found)
            return prev.map((i) =>
              i.productId === product.id ? { ...i, qty: i.qty + n } : i,
            );
          return [...prev, { productId: product.id, qty: n }];
        }),
      remove: (productId) =>
        setItems((prev) => prev.filter((i) => i.productId !== productId)),
      setQty: (productId, qty) =>
        setItems((prev) =>
          qty <= 0
            ? prev.filter((i) => i.productId !== productId)
            : prev.map((i) => (i.productId === productId ? { ...i, qty } : i)),
        ),
      clear: () => setItems([]),
      checkoutLink: () => {
        const lines = items.flatMap((i) => {
          const p = PRODUCTS.find((x) => x.id === i.productId);
          return p
            ? [`• ${p.name} × ${i.qty} — ${formatBDT(p.price * i.qty)}`]
            : [];
        });
        lines.push(`Total: ${formatBDT(total)}`);
        return whatsappOrderLink(lines);
      },
    };
  }, [items, isOpen, productFor]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = React.useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
