import {
  Database, Globe, KeyRound, Network, ShieldCheck, Smartphone, Star, Zap,
  type LucideIcon,
} from "lucide-react";
import type { Category, Product } from "~/lib/products";

/* ── Premium product visuals (shared by home cards + product page) ──────
 * Gradient visual header per category with a frosted icon tile — the same
 * treatment the Laravel storefront cards use. */
export const CATEGORY_VISUALS: Record<Category, { gradient: string; Icon: LucideIcon }> = {
  "eSIM": { gradient: "from-fuchsia-500 via-purple-500 to-violet-600", Icon: Smartphone },
  "Paid Services": { gradient: "from-amber-500 to-orange-600", Icon: Zap },
  "9Proxy": { gradient: "from-sky-500 to-blue-600", Icon: Globe },
  "Data Proxy": { gradient: "from-teal-500 to-cyan-600", Icon: Database },
  "HTTP IP": { gradient: "from-indigo-500 to-violet-600", Icon: Network },
  "Special Access": { gradient: "from-rose-500 to-pink-600", Icon: KeyRound },
  "VPN": { gradient: "from-emerald-500 to-teal-600", Icon: ShieldCheck },
};

export function ProductVisual({
  product,
  height = "h-40",
  iconSize = "h-16 w-16",
}: {
  product: Product;
  height?: string;
  iconSize?: string;
}) {
  const { gradient, Icon } = CATEGORY_VISUALS[product.category];
  return (
    <div className={`relative flex ${height} items-center justify-center overflow-hidden bg-gradient-to-br ${gradient}`}>
      <span className="absolute -left-8 -top-10 h-32 w-32 rounded-full bg-white/10 blur-xl" />
      <span className="absolute -bottom-12 -right-6 h-36 w-36 rounded-full bg-black/10 blur-xl" />
      <Icon className="absolute -bottom-4 -right-3 h-24 w-24 rotate-12 text-white/15" />
      <span className={`relative flex ${iconSize} items-center justify-center rounded-[1.25rem] bg-white/20 text-white shadow-lg ring-1 ring-white/30 backdrop-blur-sm transition duration-500 group-hover:scale-110`}>
        <Icon className="h-1/2 w-1/2" />
      </span>
    </div>
  );
}

/** Deterministic display rating from the product id so every card shows a
 * stable, plausible rating. */
export function pseudoRating(id: string): { rating: number; reviews: number } {
  const n = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
  return { rating: 4.5 + (n % 5) / 10, reviews: 18 + ((n * 37) % 220) };
}

export function Stars({ value, className = "h-3.5 w-3.5" }: { value: number; className?: string }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`Rated ${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={i <= Math.round(value) ? `${className} fill-amber-400 text-amber-400` : `${className} text-zinc-300 dark:text-zinc-600`}
        />
      ))}
    </span>
  );
}

/** Short feature bullets derived from a product's detail string. */
export function detailBullets(detail: string): string[] {
  return detail
    .split("·")
    .map((s) => s.trim())
    .filter(Boolean);
}
