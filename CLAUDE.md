# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

The README documents `pnpm` commands; the project's `package.json` uses `npm` scripts. Both work — pick whichever lockfile is present (`package-lock.json` exists). All commands below assume `npm`; substitute `pnpm` if the user prefers.

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server on `http://localhost:3000` |
| `npm run build` | Production build (compiles + typechecks + lints + collects routes) |
| `npm run typecheck` | `tsc --noEmit` only |
| `npm run lint` | `next lint` |

No database: there are no `db:*` scripts.

No test framework is configured. Don't invent one.

`next build` performs route-data collection at the end, which **instantiates `src/lib/env.ts`** (Zod schema). Missing `NEXT_PUBLIC_SITE_URL` / `RESEND_API_KEY` / `RESEND_FROM` / `LEADS_TO` will fail the build even though they are unrelated to the change being made. See [`.env.example`](.env.example) — copy to `.env` (or `.env.local`) and fill before building locally.

## Architecture — the parts you must understand before editing

### Content is the source of truth, not the components

All visible copy lives in typed dictionaries, one folder per language:

- [`src/content/facts.ts`](src/content/facts.ts) — **every number and fact both languages state**: prices, deposits, delays, page and language counts, care plans, the 24 h reply promise, contact details. Copy interpolates these; never type a price or a delay into a copy file.
- `src/content/fr/` and `src/content/en/`, each with `site.ts` (hero, why-us, contact, FAQ, footer, nav, SEO strings, anchor ids), `services.ts` (the tiers and care plans), `cases.ts` (case study + project pages) and `ui.ts` (small interface strings: aria labels, form states, 404).
- [`src/content/types.ts`](src/content/types.ts) derives `SiteCopy` etc. from the French files (`DeepWiden`), and every English file `satisfies` it — a key added in one language and not the other fails `tsc`.
- [`src/content/index.ts`](src/content/index.ts) — `getDictionary(locale)`, `getProject(locale, slug)`, `projectSlugs`, `chf()` (fr `CHF 2'600`, en `CHF 2,600`). It throws if the two languages list different projects.

Sections take a `locale` prop and read `getDictionary(locale)`; copy changes never go in component JSX. Client components (`HeaderBar`, `ContactForm`) receive only the strings they render, as props, so a dictionary never ships to the browser. **The SEO routes read the same files** — `sitemap.ts`, `manifest.ts`, the OG cards, `llms.txt`, `page.md` and `components/seo/JsonLd.tsx`. Editing a copy file cascades to OG cards, JSON-LD, the AI briefs and the Markdown mirrors. Don't duplicate constants across files.

### Two languages: French at `/`, English at `/en` (November 2026)

The site is **French (fr-CH) first, targeting Swiss landscapers**, with a full English version (`en`, Open Graph `en_US`) under `/en`. French URLs have no prefix and must never move. English copy is **adapted, not translated** (grade-8 English, "quote" for "devis"; plan names Launch / Growth / Business and Care Essential / Care Pro / Retainer); the facts must stay identical, which `facts.ts` enforces. Don't mix languages inside one page.

- **Routing**: two root layouts in route groups, `app/(fr)/layout.tsx` and `app/(en)/layout.tsx`, each rendering [`RootShell`](src/components/layout/RootShell.tsx) with its `<html lang>` (`fr-CH` / `en`). French pages live in `app/(fr)/…`, English in `app/(en)/en/…`; the route files are thin wrappers around `components/pages/*` (`HomePage`, `ServicesPage`, `ContactPage`, `ThanksPage`, `NotFoundView`) and `components/project/ProjectPage`. Every path, in both languages, is in [`src/i18n/routes.ts`](src/i18n/routes.ts) — services `/en/services`; legal pages `/en/legal-notice`, `/en/privacy`, `/en/terms`; thank-you page `/en/thank-you`. English anchor ids differ (`#case-study`, `#about`, `#process`) and come from `site.ids`.
- **No browser-language redirect.** The visible switcher is the only way across: "EN"/"FR" in the bar from 1024px (`.lang`, a 44px target before the CTA) and "English version"/"Version française" as the last drawer row on phones (the 360px bar has no room). It is a plain `<a>` with `hrefLang`/`lang` to the same page in the other language (`switchMap`); from a thank-you page it goes to the other homepage, so the counters stay clean.
- **Metadata**: [`src/i18n/metadata.ts`](src/i18n/metadata.ts). `rootMetadata(locale)` in each layout (no alternates, so a page that forgets can't inherit the homepage canonical); `pageMetadata()` on every indexable page gives a self-referencing www canonical, hreflang `fr`/`en`/`x-default`→French, and full OG/Twitter cards with `og:locale` + `og:locale:alternate`. English titles ≤60 characters, descriptions ≤155.
- **404s**: unmatched URLs get [`app/global-not-found.tsx`](src/app/global-not-found.tsx) (`experimental.globalNotFound` in `next.config.ts`), French with a `lang="en"` "Back to home" link to `/en`. An `/en/[...rest]` catch-all calling `notFound()` was tried for an English 404: Next 15.5 doesn't catch it under a route-group root layout and serves a blank `__next_error__` document, so don't add one.
- **Analytics**: every request (audit or question) is a view of `/merci` + `/en/thank-you`. The audit thank-you pages were retired with the second form in December 2026.
- The Figma file mirrors the switcher (Header desktop variants, `Language` text property; Mobile Menu, `Language label`). It has no English page frames: English copy lives in the code only.

### Motion: CSS only, plus Lenis — GSAP is gone

The redesign removed every script-driven scroll effect (no pinning, scrub or
parallax in JS), and with it every reason to ship GSAP. Do not reintroduce it,
or any animation library — the October 2026 motion pass is pure CSS and cost
0.6 kB of JS.

- **Lenis** (smooth scrolling) is mounted once in [`src/components/layout/SmoothScroll.tsx`](src/components/layout/SmoothScroll.tsx) from the root layout. It owns `window` scroll, is driven by a **plain `requestAnimationFrame` loop**, and only runs for fine-pointer viewports ≥1024px — on touch it is pure main-thread tax. It also handles all `a[href^="#"]` anchor scrolling, offset by the 104px header.
- **Section reveals** use [`src/components/motion/Reveal.tsx`](src/components/motion/Reveal.tsx): one lazily-created `IntersectionObserver` shared by every instance, plus a CSS **animation** (not a transition, so elements keep `transition` free for hover states). Wrap a block, optionally pass `order` to stagger. On entry the element gets a `data-inview` attribute and exposes `--reveal-delay`; section stylesheets choreograph children off `[data-inview]` (checks ticking in, lines drawing, the FAQ rows), and rows that need an index get `--i` inline. Every `h2` inside a Reveal gets a wipe.
- The hidden state in `Reveal.module.css` lives **inside** a `prefers-reduced-motion: no-preference` block. That is deliberate: if the observer never runs, content stays visible instead of being stranded at `opacity: 0`. Every new animation follows the same rule.
- **Never fade the hero `<h1>`.** It is the LCP element; Chrome doesn't count it as painted while its opacity is 0, and on a throttled phone the next frame waits for hydration. The old fade-in cost ~1 s of mobile LCP (≈2.0 s → ≈1.0 s once it became rise-only). Transform-only on anything above the fold that could be LCP.
- Rules the motion pass follows: animate `transform`/`opacity` (and the individual `translate`/`scale`/`rotate` properties, which compose with a running `transform` animation); clip-path, background-size and height only as one-shot or on a click; **no infinite animations** (the live dot and scroll cue stop after a few cycles); hover effects only under `@media (hover: hover)`.
- **Desktop hover (November 2026)**: every CTA (`ui/Button` and the header "Audit gratuit") lifts `--motion-lift-sm` and leans up to `--motion-magnet` towards the cursor; the price cards (tiers and care plans) lift `--motion-lift`. All of it is scoped to **`:root[data-mouse]`**, not to a media query. [`motion/Magnetic.tsx`](src/components/motion/Magnetic.tsx), mounted in the root layout, sets `data-mouse` on `<html>` while the last pointer event's `pointerType` was `"mouse"` and clears it on touch or pen, so phones never get a hover state and a hybrid laptop drops it the moment a finger is used (no sticky hover after a tap). Don't go back to `hover`/`pointer` media queries for these: Brave (the owner's browser) answers false to `any-hover` and `any-pointer` even with a trackpad, and a touchscreen laptop can report its screen as the primary pointer, and both switched every effect off. The same script drives the lean: delegated listeners write `--magnet-x/y` on `[data-magnetic]` once per frame (skipped under reduced motion), CSS applies them as `translate`, and the lift stays on `transform`, so the two compose. Under 0.5 kB. Other hover styles on the site (nav links, FAQ rows, project links) still use `@media (hover: hover)`.
- Two scroll-linked effects exist, both CSS scroll-driven animations (`animation-timeline`) behind `@supports`, which run on the compositor: the hero photo's drift and the scroll progress bar (its JS listener only attaches where the CSS isn't supported).
- [`src/lib/motion.ts`](src/lib/motion.ts) is now just `prefersReducedMotion()` / `watchReducedMotion()`. The `gsap` package was **uninstalled** in November 2026 (dropping its imports had already taken the homepage First Load JS from 162 kB to 117 kB). Don't add it back.

### CSS Modules + design tokens — no Tailwind

Styling is per-component `*.module.css` files plus three global stylesheets imported by `globals.css`:

- [`src/styles/tokens.css`](src/styles/tokens.css) — every color, font, space, easing as CSS custom properties. **Never hardcode hex / px values in component CSS — read from tokens.** If a needed token doesn't exist, add it to `tokens.css` first.
- [`src/styles/reset.css`](src/styles/reset.css)
- [`src/styles/base.css`](src/styles/base.css) — body type defaults, headings, focus, `.skip-link`, `.accent`, `.mono`, `.container`, `.section`, and `.section--dark` invert for dark sections

Conventions worth knowing:
- The palette is the Figma's 60/30/10 system: `#efefef` ground, `#396c5e` ink, `#2cff05` action. **The accent is fill-only** — at ~1.1:1 against the ground it can never carry text or serve as a focus ring. `--color-focus` is ink for exactly this reason; the footer, which inverts to an ink ground, overrides the ring back to `--color-bg`.
- Headings are uppercase **per section**, never globally — the legal pages share `h1`/`h2` and must stay sentence-case.
- `.section--dark` still exists for the legal pages and the footer, but no homepage section is dark.
- The one-italic-phrase-per-headline rule is **retired**. `ItalicAccent` and `SplitWords` are deleted; `.accent` survives only because `not-found.tsx` uses it.
- Spacing sits on the **8px grid**: the `--space-*` tokens (avoid `--space-1`, 4px), `--section-py` rounded to 8px behind `@supports`, and fixed heights for boxes that would otherwise take a font-driven size (contact inputs 56px, message box 136px).
- `**bold**` markers inside content strings are rendered by [`src/components/ui/RichText.tsx`](src/components/ui/RichText.tsx).

### SEO surface — eight generated routes

Files under `src/app/` that aren't pages or layouts are Next.js metadata-route conventions. **Do not create static counterparts in `/public`** — that creates two competing routes:

| Route | File | Purpose |
|---|---|---|
| `/robots.txt` | `src/app/robots.ts` | Allow `/`, disallow `/api/`, `/admin` (never `/_next/`: Google needs the CSS/JS and `/_next/image`); a named group welcomes the AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended…) with the same rules; points to sitemap |
| `/sitemap.xml` | `src/app/sitemap.ts` | Both languages: homepage, services, contact, every project page, the three legal pages, each entry with its fr/en/x-default alternates. Never a thank-you page. |
| `/manifest.webmanifest` | `src/app/manifest.ts` | PWA manifest |
| `/icon` (32×32) | `src/app/icon.tsx` | Generated favicon via `next/og` |
| `/apple-icon` (180×180) | `src/app/apple-icon.tsx` | iOS touch icon via `next/og` |
| `/opengraph-image`, `/en/opengraph-image` (1200×630) | `src/app/opengraph-image/route.tsx`, `src/app/(en)/en/opengraph-image/route.tsx` | The OG card per language, both drawn by `renderOgImage` in [`src/lib/og.tsx`](src/lib/og.tsx). **Route handlers, not `opengraph-image.tsx` files**: inside a route group the file convention serves the card at a hashed URL. |
| `/twitter-image` | `src/app/twitter-image/route.tsx` | The French card again (kept so old shares resolve; pages point Twitter at `/opengraph-image`) |
| `/llms.txt`, `/en/llms.txt` | `src/app/llms.txt/route.ts`, `src/app/(en)/en/llms.txt/route.ts` | Brief for AI answer engines, one per language, cross-linked, both rendered by [`src/lib/ai/llms.ts`](src/lib/ai/llms.ts). Publishes the current prices from `facts.ts` and flags the pre-October-2026 figures as outdated. |
| `/page.md`, `/en/page.md` | `src/app/page.md/route.ts`, `src/app/(en)/en/page.md/route.ts` | Markdown mirror of each homepage ([`src/lib/ai/pageMd.ts`](src/lib/ai/pageMd.ts)), cross-linked, `X-Robots-Tag: noindex` |

JSON-LD lives in [`src/components/seo/JsonLd.tsx`](src/components/seo/JsonLd.tsx) (typed components: `OrganizationLd`, `WebSiteLd`, `LocalBusinessLd`, `WebPageLd`, `FaqLd`, plus `ServicesPageLd`, `ContactPageLd` and `ProjectPageLd` for the pages below) and is mounted in two places — sitewide schema in `RootShell`, page-level schema in each page. Every component takes a `locale`. The entities (`#organization`, `#business`, `#website`) keep one `@id` for both languages; pages get their own (`/en#webpage`, `/en#faq`) and English pages point at the French one with `translationOfWork`. Offers carry the plan name in the page's language and the CHF price from `facts.ts`. `LocalBusinessLd` lists the three packages on the homepage and adds the monthly care plans only on `/services` (`withCare`), the one page that shows them. Preserve the shared `@id` pattern when adding new schema types. `sameAs` is read from `site.footer.social`. `FaqLd` stays on the homepage only, even though `/contact` also renders four of its questions.

### Pages beyond the homepage (November 2026)

- **`/portfolio/[slug]`** (and `/en/portfolio/[slug]`) — `app/(fr)/portfolio/[slug]/page.tsx` and its English twin render [`ProjectPage`](src/components/project/ProjectPage.tsx) from `cases.projects` (`dynamicParams = false`, so unknown slugs 404; shared helpers in `project/projectRoute.ts`). Adding a project means adding an entry to **both** `fr/cases.ts` and `en/cases.ts` (same slug) plus its four shots under `public/images/projects/<slug>/`; sitemap, llms.txt and the "Projet suivant" chain pick it up. A project page that quotes a homepage review reads it by author from `site.whyUs.testimonials` (`review()` throws if it is missing); a review that isn't on the homepage is written on its project (Ô Paysage). **Which reviews the homepage shows is the owner's call** — it shows Jimi's only; never add a review there (or anywhere new) without explicit approval. No `Review` markup: these are reviews of the studio shown on the studio's own site. Every review, homepage and project pages alike, renders through [`ui/Testimonial`](src/components/ui/Testimonial.tsx) (the Figma "Testimonial" component): no guillemets, an outline mark hanging 24px into the gutter from 769px, no mark on phones.
- **Project transition** — [`ProjectTransition`](src/components/project/ProjectTransition.tsx) draws the Figma "transition page" (ground panel, client name in ink) when a project page mounts **after a client-side navigation**, then lifts it off in CSS. On a fresh load it renders nothing, so search visitors never wait and LCP is untouched: [`lib/navigation.ts`](src/lib/navigation.ts) holds a `hydrated` flag that `HeaderBar` flips in a mount effect, and the transition reads it while rendering. Keep that split if you touch either file, and keep the panel hidden outside `prefers-reduced-motion: no-preference`.
- **`/services`** (and `/en/services`, December 2026) — [`ServicesPage`](src/components/pages/ServicesPage.tsx): the `Services` section rendered with `page` (headline as the `h1`, shown on load and never faded, every heading a level up, then the **monthly care plans**, which are on this page only), a short `Faq` (`services.page.faq`: payment, hosting, domain, editing) and the `Contact` section, so "Commencer mon projet" scrolls to a form on the same page and still carries the package. The homepage shows the three packages and, under the footnote, `services.careLink` ("Et après la mise en ligne ? Voir nos forfaits de maintenance mensuelle") to `/services`. SEO strings in `services.page.seo`.
- **`/contact`** — the homepage `Contact` section rendered with `page` (its title becomes the `h1`, the intro isn't wrapped in a Reveal so the h1 never fades, and `site.contactPage.quote` appears under it), followed by a **short** `Faq`: the four questions named in `site.contactPage.faq.questions` (payment, timeline, hosting, languages; Faq throws if one is missing from `site.faq`) and a "Voir toutes les questions" link to `/#faq`, so the page doesn't repeat the homepage list. Copy and SEO strings (title and description name both the audit and the call) live in `site.contactPage`.
- **Navigation**: `site.nav` is À propos · Services · Réalisations · Contact, in the bar and the phone drawer alike (Figma Header + Mobile Menu). The footer list is Accueil · À propos · Services · Notre démarche · Contact. "Réalisations" (`menu: "projects"`) opens a disclosure panel of the project pages on desktop and an indented group in the drawer; links to the current page carry `aria-current="page"`. [`Header.tsx`](src/components/layout/Header.tsx) is a server wrapper that maps `projects` to `{href, client, teaser}` and renders the client [`HeaderBar.tsx`](src/components/layout/HeaderBar.tsx) with a `HeaderCopy` prop (nav, aria labels, the language switcher and its per-page `switchMap`) — keep it that way, or the dictionaries ship to every page's bundle. English nav: About · Services · Our work · Contact. The "Services" and "Contact" nav and footer links go to `/services` and `/contact` from every page. Section CTAs and the header "Audit gratuit" button still scroll to `#contact` on the homepage; off the homepage `HeaderBar` rewrites `#contact` to `/contact` and other `#section` links to `/#section`.
- A page-level `openGraph` replaces the root one entirely: restate `siteName` and `images` on every page that sets it.

`metadataBase` and every SEO route default to `https://www.studiopwi.com` when `NEXT_PUBLIC_SITE_URL` is unset. The canonical host is **www.studiopwi.com**: Vercel serves www and 308-redirects the apex to it (Vercel's recommended setup), so canonicals, the sitemap and JSON-LD must say www — an apex canonical points every crawler at a redirect. The brand domain in copy stays "studiopwi.com"; the canonical contact email is **contact@studiopwi.com**. Older drafts used `studio.ch` / `contact@pwi.com` — those are wrong, don't reintroduce them.

### Forms, rate-limiting, env validation

**There is no database.** The site stores nothing. `/api/contact` validates →
checks the honeypot → sends one email via Resend. Prisma, the `Lead` model, the
newsletter double opt-in and `src/lib/db.ts` were all removed.

That makes the Resend call the *only* copy of a lead, which is why the route
returns **502** when a send fails instead of the 200 it used to return while a
database held a duplicate — and why the form's error state always offers the
contact address as a fallback. Don't soften either back to a silent success.

**Conversion tracking is the `/merci` page** (and `/en/thank-you` for English
leads). On a successful send the form `router.push`es to
[`src/app/(fr)/merci/page.tsx`](src/app/(fr)/merci/page.tsx) instead
of swapping in a panel, so every `/merci` page view in Vercel Analytics is one
request, audit or question alike (custom events would need a paid Vercel plan;
page views don't; the email subject tells the two apart). Keep it
`noindex`, out of the sitemap, and unlinked from anywhere else on the site — any
other way in inflates the count. Its copy is `site.thanks`.

**The form sends `locale`** (`fr`/`en`). The API route reads it first
(`requestLocale`), validates with that language's schema
(`contactSchemaFor`, so field errors come back in the visitor's language) and answer a failed send in that language. The emails stay
in French for the owner, with a `Langue : EN` line and " (EN)" in the subject
for English leads.

**One form, one pipe** (December 2026, replacing the separate audit form,
`/api/audit` and `/merci-audit`): [`ui/ContactForm`](src/components/ui/ContactForm.tsx)
(nom, email, then site — free text — and message, both optional) →
[`/api/contact`](src/app/api/contact/route.ts) → `sendLeadNotification`, which
titles the email "Demande d'audit — nom (site)" when a site is given and
"Nouveau lead — nom" when not → `/merci`. An empty site means "no site yet"
or just a question. Copy: `site.contact.form`, `site.thanks`.

Schemas live in [`src/lib/validation.ts`](src/lib/validation.ts); rate-limit
bucket in [`src/lib/rateLimit.ts`](src/lib/rateLimit.ts) (in-memory — on
serverless this is per-instance, so it is weak; swap for Upstash if spam
appears).

The honeypot field is `website`. Keep its schema permissive: constraining it to
`max(0)` makes Zod reject first and return a 422 naming the field, which tells
a bot exactly what to leave empty. The route inspects it and returns a silent
200.

[`src/lib/env.ts`](src/lib/env.ts) throws at module load if any required env is
missing — `NEXT_PUBLIC_SITE_URL` (must parse as a URL), `RESEND_API_KEY`,
`RESEND_FROM`, `LEADS_TO` (bare email, no display name). This intentionally
fails the build / dev server fast instead of producing runtime 500s.

`RESEND_FROM` must be on a domain **verified in Resend**. `studiopwi.com` is
verified; `send.studiopwi.com` is not, and sending from it fails with a 403
that used to be swallowed silently.

### Accessibility invariants worth preserving

- Skip link `<a href="#main" className="skip-link">` is the **first focusable element** in `<body>` ([`RootShell`](src/components/layout/RootShell.tsx), shared by both root layouts and the global 404); `<main id="main">` is the target in each page component (`components/pages/*`, `ProjectPage`, `LegalPage`). Don't reorder these or break the anchor.
- Hero `<section>` has `aria-labelledby="hero-headline"` pointing at the `<h1 id="hero-headline">`. If you restructure the hero, keep the ID linkage.
- Every animation respects `prefers-reduced-motion`; global CSS also forces near-zero durations on `*` under that media query.
- One `<h1>` per page (in `Hero`), `<h2>` per section, `<h3>` inside cases — never skip levels.

## Figma stays in sync with the site (user preference)

The Figma file (key `KqHLREtb93iCaO3trRdHOM`, page **Website**) is the owner's editing surface. **Anything visible added to or changed on the site must also be added to Figma in the same task** — the desktop and mobile page frames, and the Components section when the element is reusable — built from the file's own tokens, text styles and components. Say in the report what was mirrored, and name anything that can't be drawn (pure motion, JS-only behaviour). Before coding from Figma, re-read the frames: the owner edits them between sessions.

## Commit workflow (user preference)

The user wants **a commit and push to `origin/main` after every individual file edit** — not batched commits. Commit messages should be Conventional-Commits-style (`fix:`, `seo:`, `a11y:`, `feat:`) with a body when the diff isn't self-explanatory. **Do not add a `Co-Authored-By: Claude` trailer** — the user explicitly opted out.

## Things deliberately not done (don't "fix" these)

- **Prices are shown, and must stay in lockstep.** Since the October 2026 price list, the service cards show fixed prices (Lancement CHF 1'200, Croissance 2'600, Entreprise 5'200), and `/services` adds the monthly Care plans, all from `facts.ts` (English: Launch, Growth, Business; `CHF 1,200` with a comma). The Offer JSON-LD, both llms.txt and both page.md read the same numbers. Offer price markup is only permitted for prices visible on the page — never put a price in structured data that the cards don't show. The à la carte list stays off the site by choice.
- **The FAQ is back (October 2026)**, as `site.faq` rendered by `sections/Faq.tsx` (native `<details>`, zero JS) between Notre démarche and Contact. `FaqLd` mirrors `site.faq` item for item — never add a question to the markup that the page doesn't show. The answers restate the price list (hosting is the client's, at Vercel or Infomaniak, managed by the studio; the client owns site and domain).
- **The contact section has one form** (December 2026, the owner's call: "remove as much noise as possible"). It is headed "Audit + maquette gratuits" (`site.contact.form.title`) over a one-line lead; the site field is labelled "Votre site (si vous en avez un)" and the message "Message (facultatif)". There is no Entreprise field, no "Pas encore de site" checkbox and no second "Une autre question ?" form: don't bring any of them back. The call is one quiet line beside the form, "Vous préférez en parler ? Réserver un appel · Écrire sur WhatsApp" (`site.contact.call`). `site.audit` (deliverables, example, draft image) is unused, kept for a future showcase. Its example is a real audit **anonymised because the audited firm has not agreed to appear**: never add its name, town, founding year, phone, logo or photos until the owner says it agreed.
- **Every CTA makes one promise: the free audit + homepage draft** (November 2026, replacing the free call, which is now the second path in the contact section). Section buttons read `site.callCta` ("Recevoir mon audit + maquette gratuits") — except the case study ("Discuter de mon projet"), the service cards and the single button under the monthly care plans (`services.care.cta`, both "Commencer mon projet"), worded for their section by the owner's choice — and all go to `#contact`, where the one form asks for the audit and the call can be booked on Calendly (`site.booking.url`). The header carries a compact "Audit gratuit" button at every breakpoint (`site.headerCta`; the full label would not fit the bar on 360px phones). **The reply promise is 24 h** (trust signals, form reassurance, /merci, meta description): the owner keeps it, weekends included. Service-card buttons pass their tier through `data-offer` (Button's `offer` prop); ContactForm reads it on click, prefills the message and sends the tier with the lead.
- **WhatsApp is a quiet third route, never a CTA** (October 2026). `site.whatsapp` (WhatsApp Business, +41 77 267 33 24) renders as a text link beside "Réserver un appel" on the contact section's call line, a link in the mobile drawer, and the number in the footer; JSON-LD `telephone`, llms.txt and page.md read the same value. No floating bubble, no WhatsApp green (it sits beside the accent and reads as a second CTA): the glyph is masked to ink. It stays out of the header bar because 360–390px phones have only 10–16px spare there. WhatsApp clicks are not counted in Analytics; only `/merci` is.
- **No phone field on the form.** It was dropped when WhatsApp arrived; `phone` stays optional in the API schema.
- **Click-to-call is wired but off**: `site.phone` is `null` until the owner confirms a number; setting it shows a phone button in the mobile header and a "Ou appelez-nous" line in the contact section.
- `site.footer.legal` keeps a **Conditions générales** link the Figma omits, so `/conditions-generales` isn't orphaned.
- `next lint` deprecation warning is upstream noise; do not migrate to the ESLint CLI without being asked.
- `force-static` is set on the AI-facing routes (`llms.txt`, `page.md`) but not on `robots.ts` / `sitemap.ts`. Both work either way.

## Open items from the Figma rebuild

These are real content questions, not code defects:

- The case study is titled **Jimi Builds** / `jimibuilds.com`, but the screenshot the Figma supplies is the **Eco Garden** site. One of the two is wrong.
- `site.footer.social` LinkedIn URL is a **guess** — the Figma supplies an icon but no href.
- The Figma states the discovery call as **30 min** (process step) and **20 minutes** (contact lead). Both are currently in the content as written.
- The legal pages still describe newsletter subscriptions and data retention that no longer happen — see below.

## Legal copy is now out of date

`/confidentialite` and `/conditions-generales` describe a newsletter and the
storage of personal data. With the database removed, the site stores nothing and
sends no newsletter. The privacy policy overstates what is collected and must be
corrected before launch — this is a factual accuracy issue, not a code defect.
