# Handoff: where the project stands

Written 2026-11-23 so a new session can pick up without the earlier chat.
Read this first, then `README.md`, `CLAUDE.md` and `docs/decisions.md`.

## What this is

peanutallergycards.com: a small side business selling peanut allergy cards
for eating in restaurants abroad. Two cards per country (a chef card and an
emergency card), local language on the front, English on the back, plus a
"local peanut guide". Sold laminated (with the digital set free) or digital
only. Thailand and Japan first.

The owners are Julia, who has the allergy, and her fiancé Peter, who made
the original cards for their honeymoon in Thailand and Japan.

## Where the code is

- Repository `peterkaplan/hiking-games`, branch
  `claude/new-repo-setup-c3arys`, folder `peanutallergycards/`. Everything is
  self-contained in that folder so it can be split into its own repo later
  (see the README). No pull request has been opened.
- Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Biome via
  Ultracite. Before committing: `npm run check`, `npm run typecheck`,
  `npm run build`.
- The site is a static export (`out/`), meant for Cloudflare Workers static
  assets (`wrangler.jsonc`). `npm run preview` serves it the way Cloudflare
  will.

## The site today

| Page                                                                                        | What's there                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                                                         | Hero with a real photo, "Shop by country" (Japan, Thailand, The Trip Pack), the statement, "Written for the kitchen", four pixel-art steps, story teaser, FAQ                                |
| `/thai-peanut-allergy-card`, `/japanese-peanut-allergy-card`                                | Gallery, price, buy box (format, add another country), accordions, "Learn to say peanut", "Where peanuts hide" (Thailand only), steps and photo strip, comparison chart, FAQ                 |
| `/trip-pack`                                                                                | The bundle product: tick countries, choose a format, add all to cart                                                                                                                         |
| `/cart`                                                                                     | Cart saved in the browser; multi-country discount; Checkout button says it is not connected                                                                                                  |
| `/our-story`                                                                                | Split opener, "How it started", Julia's note, "What we believe"                                                                                                                              |
| `/peanut-free-restaurants-tokyo`                                                            | Where the owners ate in Tokyo (and one meal in Kyoto), with their photos and a notice that these are not peanut-free kitchens                                                                |
| `/peanut-allergy-japan`, `/peanut-allergy-thailand`                                         | Free country guides (`src/content/peanut-guides.ts`)                                                                                                                                         |
| `/thai-dishes-with-peanuts`, `/does-ramen-have-peanuts`                                     | Pages that each answer one searched question, under the country guides (`src/content/question-pages.ts`). Same layout as the guides; every fact has a source                                 |
| `/thai-cooking-class-peanut-allergy`, `/pad-thai-without-peanuts`, `/pandan-chicken-recipe` | A journal page about the owners' Thai cooking class and one page per recipe (`src/content/thai-cooking-class.ts`; read its header before changing a word). The recipes are ours and untested |
| `/privacy`                                                                                  | What we collect, in plain words, and a form that removes an address from the mailing list                                                                                                    |
| not found                                                                                   | "Nothing here. Not even peanuts."                                                                                                                                                            |

Design: Great Jones's palette (cream `#faeddf`, green `#0e5540`, mustard
`#ffc933`, black), Young Serif headings, Instrument Sans body, DM Mono
labels. Colours are job-named tokens in `src/app/globals.css`.

## How the owner wants things done

These came up repeatedly and are easy to get wrong.

- **Write the site as the finished business.** Don't hedge about what isn't
  ready ("we're adding countries one at a time because…"). The launch look is
  a display switch (`src/content/launch-preview.ts`); the card data still
  records the truth.
- **Voice:** short, confident headlines like the reference stores (Graza,
  Ghia, Great Jones, Magic Spoon, Allbirds). "An app translates. A card
  asks." Not explanations of how the business runs.
- **It's about restaurants:** hand the card to your waiter, get a clear yes
  or no from the chef. Phrases the owner rejected: "no polite nods", "works
  with no signal" (use "no miscommunication", "no app, no wifi").
- **The peanut is the enemy, not a mascot.** In images it is caught, kept
  out or left behind, never on holiday. See `docs/shot-list.md`.
- **The pixel-art characters stay** (the four step drawings, the chef in
  "Learn to say peanut"). The old all-pixel site design is gone.
- **Each card is adapted to how that country cooks,** not only translated
  (Thailand: clean wok, fresh oil, no shared mortar and pestle).
- **Little text above the buy button** on product pages: one sentence, then
  the options. Show the selected price with a struck-through comparison, not
  "from $8".
- **No flags in the add-a-country picker.** The request-a-card line lives in
  the FAQ only.
- Replies to the owner: plain language, lead with what changed, and show it.

## Things that must not be weakened

- Card wording lives only in `src/content/cards/`. Never mark a translation
  `reviewed` without a named native-speaker reviewer. Both countries are
  `draft` today.
- `isReady()` is the real gate. When checkout is built it must use it, not
  the launch look, so an unchecked card cannot be sold.
- No invented reviews, customers or testimonials. The reviews section is
  hidden until there are real ones. Generated images never show faces or
  stand in for Julia or a customer.
- The struck-through price is a real sum (laminated $18 + digital $8 = $26),
  not an invented "was" price.
- Search engines are blocked by `robots.txt` until
  `NEXT_PUBLIC_SITE_LIVE=on`.

## Switches

| Variable                         | Effect                                                                     |
| -------------------------------- | -------------------------------------------------------------------------- |
| `NEXT_PUBLIC_LAUNCH_PREVIEW=off` | Show each card's real review state instead of "Available"                  |
| `NEXT_PUBLIC_FULL_CATALOGUE=on`  | Sell all 100 countries in `src/content/catalogue.ts` (built, switched off) |
| `NEXT_PUBLIC_SITE_LIVE=on`       | Let search engines in                                                      |
| `NEXT_PUBLIC_ASSET_BASE=""`      | Only for the relocatable preview build (below)                             |
| `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` | Web Analytics token for the address being built; empty turns counting off  |
| `NEXT_PUBLIC_POSTHOG_KEY`        | PostHog project key for the build; empty turns PostHog off                 |
| `NEXT_PUBLIC_POSTHOG_HOST`       | PostHog region; the project is in the US one (the default)                 |

## Open items, in rough order

Needs the owner:

1. **Cloudflare:** the site is live at `https://peanutallergycards.com`
   (see "Hosting" below). Still to do: connect the GitHub repo in the
   Cloudflare dashboard so pushes deploy by themselves (a session can't: it
   needs the owner to approve Cloudflare's GitHub app and it creates an API
   token). The domain's auto-renew is off; it expires 2027-11-23.
2. **Stripe:** open an account. Then build a Cloudflare Worker that prices
   the cart server-side, creates a Stripe Checkout session and handles the
   paid webhook. Test mode first.
3. **Native-speaker checks** for Thai and Japanese, including the
   `sayPeanut` spellings and pronunciations.
4. **The product files, in the chosen card design.** The owner chose a
   design on 2026-11-30 (`design/cards/v12.mjs`; read that folder's README).
   The shop already shows it: `npm run cards` draws every card as a picture
   from the wording, and the build stops if a picture is out of date.
   Still to make from the same design: the print-ready PDF and the phone
   images buyers get, then the local peanut guide and the Apple Wallet
   pass (needs an Apple Developer account). Still open with the owner:
   a Japanese chef card, and a larger copy of their no-peanut sign
   picture.
5. **A real photo of Julia** for the story page, if she is happy to share
   one. She has approved her note on Our story and the four guide pages
   that name her as author (the owner said so on 2026-11-30). If her note
   or those pages are rewritten, she reads them again.
6. Shipping prices and countries, a way to reply as
   `hello@peanutallergycards.com` (mail to it is forwarded to the owner;
   replies come from their personal address), a service to send newsletters from (sign-ups are saved; see
   "Hosting"), real
   prices (the $8 and $18 are placeholders), and real reviews.

Can be done without the owner:

7. **Japanese chef card.** Japan's page shows only the emergency card. The
   full Japanese chef card text is legible in the owner's ramen photos; the
   offer to type it in as a draft was made but not answered. Its kitchen
   lines should suit Japanese kitchens (the shared English ones are
   Thailand-specific; see the roadmap). For the mockups only, the text
   typed from the photo is in `design/cards/mock-japan-chef.mjs`; the end
   of its last line is a guess. The owner has been asked twice whether to
   draft a shorter card written for Japanese kitchens or keep the
   laminated card's wording, and has not said.
8. A contact page. Terms (`/terms`) and shipping and refunds (`/shipping`)
   are done; the terms are a draft until a lawyer has read them and still
   need the legal name and governing law.
9. An Open Graph sharing image.
10. **Protect the card wording.** The cards are now pictures, so the
    wording can't be selected and copied. A full-size card can still be
    screenshotted. The earlier proposal (fade the lower part of the
    local-language side) is not agreed.

Unanswered questions to the owner:

- Bring the pixel chef with the green tick back beside "One card. One
  question. A clear yes."? A plate photo sits there now.
- Use a second ramen photo (card held in hand) as a product close-up? They
  said earlier not to reuse those photos.
- Is "fiancé" plus "honeymoon" right, or should the story say "husband"?

## Hosting

- Cloudflare Worker `peanutallergycards` on the owner's account, at `https://peanutallergycards.com`. `www` redirects to
  it; `https://peanutallergycards.phkap96.workers.dev` is a test address.
  Deployed 2026-11-23 by uploading
  `out/` through the Cloudflare connector, because the session had no API
  token for `wrangler deploy`. The steps: `npm run build`; send the file list
  to `assets-upload-session`; upload the files to `api.cloudflare.com` with
  the short-lived token it returns; `PUT` the Worker with the completion
  token and the contents of `out/_headers` as `assets.config._headers`.
  Once the GitHub repo is connected in the dashboard none of that is needed.
- The mailing list is the only code that runs (`worker/index.ts`): sign-ups
  go to the D1 database `peanutallergycards`, and the owner reads them at
  `/admin/subscribers` with the password in the Worker secret
  `ADMIN_PASSWORD`. A hand deploy through the API must also upload the
  bundled Worker (`npx wrangler deploy --dry-run --outdir <folder>`), list
  the `assets` and `d1` bindings, and pass `keep_bindings: ["secret_text"]`
  so the password survives.
- Photos: `npm run build` first runs `scripts/build-images.mjs`, which writes
  resized AVIF and WebP copies to `public/img/` (not in git; the first run
  takes about a minute) and the list to `src/images/variants.json` (in
  git). Add a photo to `src/images/`, import it, and show it with `<Photo>`
  (`src/components/photo.tsx`) and a `sizes` value.
- Page addresses for countries come from `productPath()` in
  `src/content/catalogue.ts`; never build one from `slug` by hand. Old
  addresses are redirected in `public/_redirects`, which a hand deploy must
  pass as `assets.config._redirects`, like `_headers`.
- Headers (caching, security) are in `public/_headers`.
- `public/llms.txt` lists the pages for AI tools and is written by hand:
  add a line when a page is added. The 32-character `.txt` file beside it
  is the IndexNow key, which lets us tell Bing that pages changed (send
  the changed addresses to `api.indexnow.org/indexnow` with that key
  after a deploy: a POST with `host`, `key`, `keyLocation` and `urlList`;
  202 means accepted. Done once, on 2026-11-30, for twelve pages).
- How the shop is used: PostHog (us.posthog.com, project 766203). Page
  views and clicks are automatic; the named shop events are listed in
  `src/components/posthog.ts`. It sets a cookie, except for visitors in
  the UK and Europe, who are asked first by a banner
  (`src/components/shop/cookie-banner.tsx`; the Worker's `/api/region`
  decides who). Their visits before a yes, and anyone's after a no, are
  sent without cookies, which only works while "cookieless server hash
  mode" is on in the PostHog project's settings: if those stop arriving,
  check that first. It starts on the
  visitor's first tap or scroll, or five seconds after load, so its page
  views read a little lower than Cloudflare's. The key and region
  are in `src/content/analytics.ts`; the hosts are also in `public/_headers`.
- Session recordings (since 2026-12-03): a visit is recorded only while
  the visitor's cookie answer is yes, so UK and European visitors are
  recorded only after pressing yes. Typed text and the email forms are
  never in a recording. Two switches, both needed: `RECORD_SESSIONS` in
  `src/content/analytics.ts`, and session replay in the PostHog project's
  settings. PostHog holds a recording until the visitor first scrolls or
  moves, so a visit with no movement leaves none. The cookie banner only
  asks "Can we use cookies?" (the owner's wording); what a yes switches on
  is on the privacy page, so keep that page true if anything changes.
- Visitor numbers: Cloudflare dashboard, Analytics & Logs, Web Analytics.
  The snippet is `src/components/web-analytics.tsx`.
- Alerts (Cloudflare dashboard, Notifications): spend of $1 or more, spend of
  $10 or more, Worker code past 1 million requests in a month, R2 storage
  past 8 GB, major Cloudflare incidents, weekly visitor summary. All by
  email to the account address.
- Buying signals: `/admin/events` lists every add-to-cart and Checkout
  press (same password as the mailing list). The live site is built with
  `NEXT_PUBLIC_SITE_LIVE=on` since 2026-11-25: keep it on for every deploy.
- Last deployed 2026-11-25, three times; the latest added PostHog, the
  Tokyo journal and the Bing verification file (earlier that day: search
  switch on, buying signals, lighter photos, terms, shipping, comparison
  and chef-card pages). An upload session's token lasts an hour: if it
  expires, ask for a new session with the same file list; nothing needs
  uploading twice. Tips for the
  next hand deploy: the Cloudflare connector's code sandbox can't fetch
  files, so the file list has to be typed into it; give each file a 32-hex
  hash, upload with `curl` using the token the session returns, and have
  the sandbox check a SHA-256 of the Worker code before the final `PUT`.
  When the Worker code hasn't changed, the sandbox can read it back from
  `GET .../scripts/peanutallergycards/content/v2` instead (done for the
  second deploy on 2026-11-25, the Tokyo journal). Only files whose content
  changed are uploaded; photos keep their hashes between deploys.
- `ADMIN_PASSWORD` is set on the Worker (seen in its bindings on
  2026-11-30), so `/admin/subscribers` and `/admin/events` open with it.
  A hand deploy keeps it only if it passes `keep_bindings: ["secret_text"]`.
- Last deployed 2026-12-04, twice (the shorter cookie banner, then the
  question pages reworded to "tan tan ramen" and "Thai food"). Before that,
  twice on 2026-12-03: the cooking class journal and the two recipes (187
  changed files uploaded, and the changed addresses sent to IndexNow),
  then session recordings. `public/_headers` changed with the recordings,
  so the copy typed into the hand deploy changed with it.
- Deployed by hand on 2026-11-30: the cards as pictures, the SEO
  fixes and the two question pages. What changed in the method, for the
  next hand deploy:
  - The file list is sent in a short form, about 9 KB instead of 25 KB:
    one line per file with its path and size, plus an 8-character content
    id only for files whose names don't already change with their content.
    The connector's sandbox works out each file's 32-character hash:
    `sha256("p:" + path)` for `/img/<name>.<10 hex>.<width>.webp|avif` and
    everything under `/_next/static/`, and
    `sha256("c:" + path + ":" + id)` for the rest, where `id` is the first
    8 hex characters of `sha256(base64(content) + extension)`. Both cut to
    32 hex characters. The sandbox checks a checksum of the finished list
    against one worked out in the container before it asks for an upload
    session.
  - Keep to that rule and only changed files are uploaded. Change it and
    every file uploads again, as all 636 did this time (it took under two
    minutes).
  - Node's own `fetch` ignores the proxy here unless the command is run
    with `NODE_USE_ENV_PROXY=1`.
  - Uploads of 24 files or 2.5 MB a request went through with no waiting.
- Not set up: an uptime check. Logs exist only for the mailing-list
  requests (Cloudflare dashboard, the Worker's Logs tab); page views are in
  Web Analytics.

## Images

Twenty images in `src/images/`: one real photo (`ramen-with-card.webp`) and
AI-generated illustrations supplied by the owner. `docs/shot-list.md` has
the style block, the brief for each shot, and a table of where each one is
used. Still wanted: Japan "where peanuts hide" shots (after a checked list
of dishes), and real photos.

The owner's original uploads (the card PDFs and the phone photos) were in
the earlier session's temporary storage and are not in the repo. Ask for
them again if needed.

## The clickable preview

The owner used to review the site at a private claude.ai artifact (it is
now live, so the artifact is out of date unless refreshed): `https://claude.ai/artifact/9neXyarKbqp6Xq4dHfySBz`. To refresh it:

```bash
NEXT_PUBLIC_ASSET_BASE="" npx next build
python3 scripts/preview-export.py out <folder>
# publish <folder>/index.html as the artifact, with every other file in
# <folder> listed as a supporting file; then run a normal `npm run build`
```

The script flattens the export so it runs from any folder: pages beside
`index.html`, assets under `assets/`, relative paths, and a small script
that turns site links into file names. From a new conversation the artifact
has to be read before it can be updated, or a publish creates a new link.
An older static copy at `https://claude.ai/artifact/3fsxJdNPfas5Rf7N5u5Gpd`
is out of date and can be ignored.

## Checks that were being run

After each change, against the built site at 320, 390 and 1280 pixels wide:
no horizontal overflow on any page, no failed requests, axe-core with no
violations, and a palette audit (only the six palette colours, apart from
card images, flags and pixel art). On 2026-11-23 Lighthouse (phone) gave
accessibility 100, speed 90 to 100, and SEO 100 with the live switch on.
The scripts live in the session's scratch folder and are not kept; they are
short Playwright scripts (serve `out/` with `npx wrangler dev`, load each
page, inject `axe-core`) and are quick to rewrite.

Search metadata and structured data are in `src/content/seo.ts`; each page
calls `pageMetadata()` with its own address.

## Where to look

| File                          | What it holds                                            |
| ----------------------------- | -------------------------------------------------------- |
| `docs/decisions.md`           | Every decision and its reason, newest first              |
| `docs/roadmap.md`             | The full checklist                                       |
| `docs/shot-list.md`           | Image briefs and placements                              |
| `docs/content-to-make.md`     | Guides and stories to write, with search phrases         |
| `docs/translation-process.md` | How a card goes from draft to on sale                    |
| `docs/research/`              | Competitors, search demand, the reference stores         |
| `src/content/`                | Cards, catalogue, pricing, FAQ, story, comparison chart  |
| `src/components/shop/`        | The store's components (buy box, cart, footer, sections) |
