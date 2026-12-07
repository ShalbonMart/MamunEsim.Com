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
| Components | **HeroUI v3** (`@heroui/react` 3.2.8 + `@heroui/styles`) — MAIN component library: Button, Card, Chip, Input, Modal, Drawer, Switch, Separator, Select, Accordion |
| Animation | Motion (`motion` package) — hero, cards, page reveals (HeroUI overlays animate themselves) |
| Icons | lucide-react |
| Deploy target | Cloudflare Workers (`@cloudflare/vite-plugin` + wrangler) |

## Project Structure

```
app/
  routes.ts                 # route config
  routes/home.tsx           # /  storefront (hero, best sellers, flash deals, catalog, cart)
  routes/tempmail.tsx       # /tempmail
  routes/tempmail-inbox.tsx # /tempmail/i/:token  (address-based private link — :token = address name)
  routes/api.tempmail.inbox.ts  # GET /api/tempmail/inbox (resource route, JSON)
  components/site.tsx       # Header, Footer, CartDrawer (HeroUI Drawer)
  components/tempmail.tsx   # Temporary Mail app UI
  lib/products.ts           # all 29 products + prices + contact info (single source of truth)
  lib/domains.ts            # TEMPMAIL_DOMAINS — tempmail domains-er single source of truth (multi-domain)
  lib/tempmail.ts           # tempmail types/logic (address, links, recents, settings)
  lib/cart.tsx              # cart state (React context + localStorage)
public/logo.png             # brand logo (header, footer, hero, tempmail, favicon)
workers/app.ts              # Cloudflare Worker entry (SSR fetch handler + email handler)
workers/email.ts            # Email Routing handler: parse mail (postal-mime) -> store in MAIL_KV
wrangler.jsonc              # Cloudflare config
```

## HeroUI Setup (Main Component Library)

- **HeroUI v3.2.8** — `@heroui/react` + `@heroui/styles`, built for React 19 + Tailwind CSS v4.
- `app/app.css`-e prothome `@import "tailwindcss";` tarpor `@import "@heroui/styles";` — ei order tai HeroUI-r official niyom।
- HeroUI v3-te **kono Provider component lage na** — theming CSS-driven: `<html>`-e `dark` class + `data-theme="dark"` (default) ba `light` class + `data-theme="light"` thaklei theme bodle jay (`app/root.tsx`-er theme script + header-er ThemeToggle eta handle kore)।
- Theme: MamunEsim-er magenta (`#e20074`) HeroUI-r semantic variable-e map kora ache — `--accent`, `--surface`, `--overlay`, `--field-*` — tai HeroUI Button/Card/Chip/Modal/Drawer sob site-er dark premium branding-ei render hoy।
- Ja ja HeroUI diye kora: shob **Button**, product/feature **Card**, category/status **Chip**, search + custom-name **Input**, cart drawer + mobile menu + tempmail settings panel (**Drawer**), Change-address + QR + product Quick View (**Modal**), settings toggles (**Switch**), footer **Separator**, catalog sort + tempmail domain (**Select**), FAQ (**Accordion**)।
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

- `/tempmail` khullei browser-e ekta `@mamunesim.com` address auto-generate hoy (sign-up lage na, receive-only)।
- **Address generate 2 vabe hoy:** (A) **Random code** — 10-hex code (jemon `a09274d7fc`), (B) **USA name** — sundor American naam theke banano username (jemon `jamessmith4821`, `emilyjohnson`)। Address card-e **New USA name** / **New random code** one-tap button ache, ar **Change** dialog-eo 2 ta shuffle button + nijer pochonder custom naam (4–30 char, lowercase letter/number) bosano jay।
- **Copy** (toast + Copied state), **Change**, **Save link** (private link copy hoy), **QR code** modal (download o kora jay)।
- **Private link:** `/tempmail/i/<naam>` — link-er bhetorei address-er naam thake (jemon `/tempmail/i/jamessmith4821` khullei `jamessmith4821@mamunesim.com` inbox khulbe)। Tai ei link **jekono browser/device-e** khulle eki inbox ashe — mail server-e full address onujayi store hoy। Onno (non-primary) domain-er address-er link hoy `/tempmail/i/<naam>@<domain>` — niche Multi-domain section dekhun।
- **Recent inboxes:** je address-i banano/change/open kora hok, seta page-er **Recent inboxes** list-e theke jay (browser-er localStorage, max 20 ta, **full address — naam + domain shoho**) — click kore jekono purono inbox-e fire jawa jay, prottektar Copy address / Copy link / Remove o ache। Naam mone thakle **Open existing inbox**-e naam (ba full address) likhleo oi inbox khule jabe।
- **Multi-domain ready:** tempmail-er sob domain ekta matro list-e thake — `app/lib/domains.ts`-er `TEMPMAIL_DOMAINS`। Ekhon sudhu `mamunesim.com` ache bole page-e domain badge dekhay; list-e 2nd domain jog korlei page-e auto **domain selector** chole ashbe।
- ⚠️ **Purono link somporke honest note:** ager (pre-rebuild) tempmail system-er save kora link diye purono inbox fire pawa jabe na — oi system-er token→address mapping sudhu oi browser-ei chilo, server-e chilo na, ar oi storage ekhon ar nai। **Kintu** purono address-er **naam ta mone thakle** Recent section-er **Open existing inbox**-e naam likhlei eki address khulbe, ar notun kore oi address-e mail pathale seta ei notun inbox-ei ashbe।
- Inbox proti **5 second-e auto-refresh** kore `GET /api/tempmail/inbox?address=...` theke, manual **Refresh** button o ache, Settings panel-e 6 ta toggle (auto-refresh, sound, avatars, notifications, mark-as-read, show-deleted)।

### Tempmail backend setup (real email receive korar jonno) ⚠️ MUST DO

Code ekhon **complete**: ei Worker-ei ekta `email()` handler ache (`workers/email.ts`) —
Cloudflare Email Routing mail pathale seta `postal-mime` diye parse kore **Workers KV**-te
store kore (`inbox:<address>` key, newest first, max 50 ta message/inbox), ar
`/api/tempmail/inbox` shekhan thekei pore `/tempmail` page-e dekhay।
**Kintu niche 3 ta manual step apnar nijer Cloudflare account-e kortei hobe** — egulo
chara mail ashbe na, karon website-er code eka mail receive korte pare na:

**Step A — KV namespace banan + id boshan**
> ✅ **Eita already kora hoye geche (2026-12-04):** `MAIL_KV` namespace Cloudflare
> dashboard-e banano hoyeche ar real id `wrangler.jsonc`-te bosano ache — **notun kore
> banaben na, id change korben na** (korle purono mail alada storage-e chole jabe)।
> Sudhu notun account-e setup korle niche steps lagbe:
```bash
npx wrangler kv namespace create MAIL_KV
```
Output-e ekta `id` paben — seta `wrangler.jsonc`-te `kv_namespaces` → `MAIL_KV`-er `id`-te boshan।

**Step B — Redeploy korun**
```bash
npm run deploy
```
(Ba GitHub-e push korun — Cloudflare auto deploy kore dibe।)

**Step C — Email Routing on korun (Dashboard)**
1. Cloudflare Dashboard → **mamunesim.com** → **Email → Email Routing** → **Get started / Enable**।
   Enable korlei Cloudflare auto MX record bosiye dibe:
   `route1.mx.cloudflare.net`, `route2.mx.cloudflare.net`, `route3.mx.cloudflare.net` —
   **ei MX record chara kono mail-i domain-e ashbe na**।
2. Email Routing → **Routing rules** → **Catch-all address** → **Edit** →
   Action: **Send to a Worker** → Worker: **mamunesim-com** → **Save** + catch-all **on** korun।
   (Catch-all na thakle sudhu age theke banano specific address-er mail ashbe,
   random tempmail address-er mail ashbe na।)

**Step D — Test korun**
1. Nijer personal mail (Gmail etc.) theke `/tempmail` page-e dekhano `@mamunesim.com`
   address-e ekta mail pathan।
2. 10–30 second opekkha kore `/tempmail` page-e **Refresh** din — mail inbox-e chole ashar kotha।

> ⚠️ **Warning:** Email Routing enable na thakle, MX record na thakle, ba catch-all rule
> "Send to a Worker" na hole — **mail kokhonoi ashbe na**, website jotoi thik thakuk।
> Problem hole age Dashboard → Email Routing → **Activity log** check korun: mail
> okhane ashle bujhben routing kaj kore, er por Worker-er Logs (Workers & Pages →
> mamunesim-com → Logs) dekhun `[tempmail]` log ashe kina।

## Adding a second tempmail domain later

Future-e tempmail-er jonno arekta domain add korte chaile puro system age thekei
ready — domain list sudhu ek jaygay thake: **`app/lib/domains.ts` → `TEMPMAIL_DOMAINS`**।
Frontend (address generate, domain selector, private link, recents, QR) ar backend
(email handler KV-te full address onujayi store kore, ar `/api/tempmail/inbox`
`TEMPMAIL_DOMAINS` diyei address validate kore) — 2 tai oi list thekei chole।

**Step-by-step:**

1. **Domain ta Cloudflare-e add korun** — Dashboard → **Add a site** diye notun
   domain jog korun, registrar-e Cloudflare-er nameserver boshan, DNS active howa
   porjonto opekkha korun।
2. **Email Routing enable korun (notun domain-er jonno)** — Dashboard → notun
   domain → **Email → Email Routing** → **Enable**। Cloudflare auto MX record
   (`route1/2/3.mx.cloudflare.net`) bosiye dibe।
3. **Catch-all ei same Worker-e pathan** — Email Routing → **Routing rules** →
   **Catch-all** → Action: **Send to a Worker** → Worker: **mamunesim-com** →
   Save + catch-all **on** korun।
4. **Domain ta list-e jog korun** — `app/lib/domains.ts` edit korun:
   ```ts
   export const TEMPMAIL_DOMAINS: readonly string[] = [
     "mamunesim.com",
     "newdomain.com", // ← notun domain
   ];
   ```
5. **Push / redeploy korun** — GitHub-e push korlei Cloudflare auto deploy kore
   dibe। **Done** — `/tempmail` page-e ekhon auto ekta **domain selector** ashbe:
   visitor jekono domain select kore address banate parbe, 2 domain-er inbox-i
   eki page-e kaj korbe (mail alada address onujayi store hoy, mix hobe na)।
   Notun domain-er private link hobe `/tempmail/i/<naam>@<newdomain>` form-e।

> Note: notun domain-er jonno alada KV ba alada Worker lagbe na — eki
> `MAIL_KV` ar eki `mamunesim-com` Worker-i sob domain handle korbe।

## Order System

- Cart drawer theke **Checkout on WhatsApp** — puro order (items, qty, total) pre-filled message hoye **+8801337-407497** number-e jay।
- Prottek product card-e direct **Order** button o ache (single-item WhatsApp order)।
- Contact: WhatsApp +880 1337-407497 · Telegram [@mamun7497](https://t.me/mamun7497) · Facebook [Mamun Khan](https://www.facebook.com/share/1E165rZ4xG/)

## Storefront & Paddle Card Checkout (v16)

- **Pages:** `/product/:id` (full product page), `/cart`, `/checkout`, `/checkout/success` — cart drawer thekeo **Proceed to Checkout** button ache।
- **Config file:** `app/lib/paddle.ts` — sob Paddle setting ek jaygay, comment-e full checklist deya ache।
  - Client token (live) bosano ache, `PADDLE_ENV = "live"`।
  - **`PRICE_MAP` ekhono khali** — Paddle dashboard-e product/price (USD) baniye price id (`pri_…`) bosalei oi product-er jonno card checkout on hobe। Jekhane price map nai, sekhane Buy/Checkout auto **WhatsApp**-e jay (fake price kokhono bosano hoy na)। Site-e BDT list price-i dekhay; Paddle window-te USD final amount dekhabe।
- **Webhook:** Paddle dashboard → Developer Tools → Notifications-e `https://mamunesim.com/api/paddle/webhook` destination add korun (`transaction.completed` event), tarpor secret ta `PADDLE_WEBHOOK_SECRET`-e bosan। Paid order `MAIL_KV`-te `order:<transactionId>` key-te joma hoy।
- **Orders dekha:** `app/lib/paddle.ts`-te `ORDERS_ACCESS_KEY`-e nijer banano lomba string bosale `GET /api/orders?key=<key>` diye paid order list paben (key khali thakle endpoint off — 404)।

## Notes

- Shob price `app/lib/products.ts`-te ache — dam bodlate sudhu oi file edit kore push korlei hobe।
- Kono invented discount nai — Flash Deals-e real price-i dekhano hoy, sudhu midnight countdown thake।
