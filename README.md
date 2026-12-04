# MamunEsim.Com — Website Codebase

Premium modern storefront for **MamunEsim.Com** — eSIM, HTTP IP, Proxy, VPN & paid services.
Customer-ra cart-e product add kore ek tap-e **WhatsApp-e order** korte pare, ar ekta full
**Temporary Mail** (`/tempmail`) tool o ache.

## Tech Stack

| Part | Tech |
| --- | --- |
| Language | TypeScript |
| Full-stack Framework | React Router v8 (framework mode, SSR) — Website + Server |
| UI | React |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) |
| Components | **HeroUI v3** (`@heroui/react` 3.2.8 + `@heroui/styles`) — MAIN component library: Button, Card, Chip, Input, Modal, Drawer, Switch, Separator |
| Animation | Motion (`motion` package) — hero, cards, page reveals (HeroUI overlays animate themselves) |
| Icons | lucide-react |
| Deploy target | Cloudflare Workers (`@cloudflare/vite-plugin` + wrangler) |

## Project Structure

```
app/
  routes.ts                 # route config
  routes/home.tsx           # /  storefront (hero, best sellers, flash deals, catalog, cart)
  routes/tempmail.tsx       # /tempmail
  routes/tempmail-inbox.tsx # /tempmail/i/:token  (private inbox link)
  routes/api.tempmail.inbox.ts  # GET /api/tempmail/inbox (resource route, JSON)
  components/site.tsx       # Header, Footer, CartDrawer (HeroUI Drawer)
  components/tempmail.tsx   # Temporary Mail app UI
  lib/products.ts           # all 29 products + prices + contact info (single source of truth)
  lib/tempmail.ts           # tempmail types/logic (address, token, settings)
  lib/cart.tsx              # cart state (React context + localStorage)
workers/app.ts              # Cloudflare Worker entry (SSR request handler)
wrangler.jsonc              # Cloudflare config
```

## HeroUI Setup (Main Component Library)

- **HeroUI v3.2.8** — `@heroui/react` + `@heroui/styles`, built for React 19 + Tailwind CSS v4.
- `app/app.css`-e prothome `@import "tailwindcss";` tarpor `@import "@heroui/styles";` — ei order tai HeroUI-r official niyom।
- HeroUI v3-te **kono Provider component lage na** — theming CSS-driven: `<html>`-e `dark` class + `data-theme="dark"` (default) ba `light` class + `data-theme="light"` thaklei theme bodle jay (`app/root.tsx`-er theme script + header-er ThemeToggle eta handle kore)।
- Theme: MamunEsim-er magenta (`#e20074`) HeroUI-r semantic variable-e map kora ache — `--accent`, `--surface`, `--overlay`, `--field-*` — tai HeroUI Button/Card/Chip/Modal/Drawer sob site-er dark premium branding-ei render hoy।
- Ja ja HeroUI diye kora: shob **Button**, product/feature **Card**, category/status **Chip**, search + custom-name **Input**, cart drawer + tempmail settings panel (**Drawer**), Change-address + QR (**Modal**), settings toggles (**Switch**), footer **Separator**।
- Note: HeroUI v3-te **Navbar component nai**, tai header/footer-er layout custom markup — kintu tar bhetorer shob interactive control HeroUI-i. Hero CTA link gula asol `<a>`/router link (HeroUI Button link hishebe render hoy na bole)।

## Local Development

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build (client + server)
npm run typecheck    # react-router typegen + tsc
npm run start        # build-er por wrangler dev diye local preview
```

## GitHub-e Push

```bash
git init
git add .
git commit -m "MamunEsim website"
git branch -M main
git remote add origin https://github.com/<your-username>/mamunesim.git
git push -u origin main
```

## Cloudflare-e Deploy (GitHub theke auto deploy)

1. [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Import a repository** → GitHub connect kore `mamunesim` repo select korun.
2. Build settings:
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy` (default-i thake)
   - Framework preset: **React Router** select korlei egulo auto boshe jabe.
3. **Save and Deploy** — koyek minute-e live link paben (`mamunesim-web.<account>.workers.dev`).
4. Er por theke GitHub-e push korlei auto redeploy hobe.

Nijer computer theke direct deploy korte chaile:

```bash
npx wrangler login
npm run deploy
```

## mamunesim.com Domain Connect

1. Domain-er DNS jodi Cloudflare-e na thake, age **Cloudflare → Add a site** diye `mamunesim.com` add kore registrar-e nameserver 2 ta bodle din.
2. **Workers & Pages → mamunesim-web → Settings → Domains & Routes → Add → Custom domain** → `mamunesim.com` likhun → confirm.
3. SSL auto on hoye jabe — site khulbe `https://mamunesim.com`-e. চাইলে `www.mamunesim.com` o same vabe add korun.

## Temporary Mail (`/tempmail`) — Kivabe Kaj Kore

- `/tempmail` khullei browser-e ekta random `@mamunesim.com` address auto-generate hoy (sign-up lage na, receive-only)।
- **Copy** (toast + Copied state), **Change** (custom naam 4–30 char, lowercase letter/number, ba dice diye random), **Save link** (private link copy hoy), **QR code** modal (download o kora jay)।
- **Private link:** `/tempmail/i/<token>` — token tai ekmatro credential; link ta save kore rakhle pore oi inbox-ei fire asha jay. Address ar settings browser-er localStorage-e thake।
- Inbox proti **5 second-e auto-refresh** kore `GET /api/tempmail/inbox?address=...` theke, manual **Refresh** button o ache, Settings panel-e 6 ta toggle (auto-refresh, sound, avatars, notifications, mark-as-read, show-deleted)।

### ⚠️ Real email receive korte ja lagbe (ekhono baki)

Ekhon `/api/tempmail/inbox` **empty inbox** return kore — fake mail dekhano hoy nai.
Asol mail pawar jonno Cloudflare Email backend lagbe:

1. **Cloudflare Dashboard → mamunesim.com → Email → Email Routing** enable korun, catch-all rule diye mail ekta **Email Worker**-e pathan।
2. Email Worker-er `email()` handler-e message parse kore (e.g. `postal-mime`) recipient address onujayi **KV ba D1**-te store korun।
3. Sei KV/D1 binding `wrangler.jsonc`-te ei Worker-e add kore `app/routes/api.tempmail.inbox.ts`-er loader-e read korun — file-er bhetore TODO comment-e step-by-step likha ache।

## Order System

- Cart drawer theke **Checkout on WhatsApp** — puro order (items, qty, total) pre-filled message hoye **+8801337-407497** number-e jay।
- Prottek product card-e direct **Order** button o ache (single-item WhatsApp order)।
- Contact: WhatsApp +880 1337-407497 · Telegram [@mamun7497](https://t.me/mamun7497) · Facebook [Mamun Khan](https://www.facebook.com/share/1E165rZ4xG/)

## Notes

- Shob price `app/lib/products.ts`-te ache — dam bodlate sudhu oi file edit kore push korlei hobe।
- Kono invented discount nai — Flash Deals-e real price-i dekhano hoy, sudhu midnight countdown thake।
