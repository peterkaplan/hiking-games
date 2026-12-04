# Roadmap

Tick items off as they're done; add new ones as they come up.

## Phase 0: Setup

- [x] Competitive landscape ([research](research/2026-11-20-competitive-landscape.md))
- [x] Search demand first pass ([research](research/2026-11-20-search-demand.md))
- [x] Project folder, notes and website shell
- [x] Card format: chef card and emergency card per destination, local language front, English back
- [x] Owner's Thailand cards and Japan emergency card added as drafts, with preview pages
- [ ] Check peanutallergycards.com is registered (and the .co.uk / .com.au if wanted)
- [ ] Get real monthly search volumes from Google Keyword Planner (keyword list in the search-demand note)
- [ ] Choose hosting (Vercel?) and connect the domain

## Phase 1: Japan launch (Thailand alongside if its review is done first)

- [ ] Fix the existing Japan emergency card PDF: its English back says "call 1669" (Thailand's number); Japan is 119
- [ ] Paste the Burmese kitchen-staff note for Thailand from the original Google Drawing
- [ ] Write the Japanese chef card; adapt the kitchen lines for Japanese kitchens
- [ ] Decide whether the English chef card should mention local items the Thai front adds (ground roasted peanuts, curry paste)
- [ ] Finalise the English wording (compare with FARE's chef card; decide peanut oil wording)
- [ ] Find native Japanese and Thai reviewers ([process](translation-process.md))
- [ ] Decide the physical card size (e.g. credit card, A6/4×6 postcard) and design the print layout
- [x] Agree the card design from the mockups in `design/cards/`: the owner chose version 9 with one photo under the sign (version 12), at bank-card size
- [x] Show the chosen design on the product pages, as pictures drawn from the card wording (`npm run cards`)
- [x] Settle the no-peanut sign: the owner confirmed their picture is theirs to use
- [ ] Get a larger copy of the no-peanut sign picture from the owner (the one we have is 287 px across)
- [x] SEO audit of the live site and quick fixes ([research and plan](research/2026-11-30-seo-audit-and-plan.md))
- [ ] After the next deploy: "Request indexing" in Search Console for `/peanut-free-restaurants-tokyo`, `/equal-eats-alternative` and the two guides (owner)
- [ ] Owner answers in the forum threads that already rank (Fodor's, Tokyo Cheapo, Mumsnet, Reddit), linking the free guides
- [ ] Decide on a free card (free printables win every "free" search)
- [x] Question pages: "Thai dishes that usually contain peanuts" and "Does ramen have peanuts?" (peanut oil in Japan is a section of the ramen page)
- [ ] Native-speaker check of the Thai and Japanese dish names on the question pages
- [ ] "How to say peanut allergy" pages for Japanese and Thai (after the native-speaker check)
- [x] Tell Bing when pages change (IndexNow): key file in `public/`, first twelve addresses sent on 2026-11-30 and accepted. Repeat after each deploy for the pages that changed
- [x] Owner: submit the sitemap in Bing Webmaster Tools. Done by 2026-12-04: no errors, 26 addresses found. An early "could not connect to DNS" result on the home page was stale; the live test passed the same day
- [x] Named author on the guides: Julia Chin, by the owner's instruction
- [x] Julia to read the four pages that carry her name: approved, the owner said on 2026-11-30
- [x] Real photos on the ramen page (the owners' own, from Japan)
- [x] Real photos from Thailand: the pad thai from the cooking class is on the Thai dishes page and the Thailand guide
- [x] Thai cooking class journal and two recipes (pad thai without peanuts, pandan chicken)
- [ ] Owners to cook both recipes once and say what to change; then Julia's name can go on them
- [x] Where the cooking class was (Phulay Bay, Krabi) and that the card was shown: on the journal page
- [x] Who read the card at the cooking class and what happened (the chef read both sides and took the peanuts out of everything): on the journal page
- [ ] Julia to read the cooking class journal, which carries her name
- [ ] Downloadable print-ready PDF (front and back, fonts embedded) and phone-sized images
- [x] Homepage and destination buy page (`/thailand`, `/japan`): card viewer, format picker, FAQ
- [ ] Set real prices in `src/content/pricing.ts` (currently placeholders: $8 digital, $18 printed)
- [ ] Connect checkout to the buy button (Stripe Checkout, or link to the Etsy listing). It stays disabled until a destination is reviewed
- [x] Redesign the site around "eat with confidence", with a pixel-art identity and micro-animations
- [x] Fix the blurry pixel font (grid-aligned Jersey 15 and Tiny5)
- [x] Variant 2: Shopify-style store at `/v2` ([research](research/2026-11-21-shopify-store-patterns.md))
- [x] Choose a variant: the store; the pixel variant is deleted
- [ ] Product photography of the real printed cards, to replace the staged card shots in variant 2
- [ ] Collect real reviews after launch; until then keep the "No reviews yet" and placeholder labels
- [x] Copy and sections review against the Shopify stores ([notes](research/2026-11-21-copy-review.md)): offer in the announcement bar and header, tile buttons, translation desk, product nickname, Details and Delivery
- [x] Guarantee: decided against one for now (see decision log)
- [ ] Card size and printed-shipping details, to replace "to be confirmed" on product pages
- [ ] Write the pieces in [content to make](content-to-make.md), starting with the Japan and Thailand guides
- [x] Founder story: homepage teaser plus an "Our story" page (`/v2/our-story`), structured like the reference stores' story pages
- [x] Julia approved her note (2026-11-30, the owner's word); `approvedByJulia` is `true` in `src/content/story.ts`. Set it back to `false` if the note is rewritten
- [ ] Write the local peanut guide for each country (promised on the store; see `docs/content-to-make.md` #8). Free web versions are live for Japan and Thailand (2026-11-28); the download that comes with the set is still to make
- [ ] Native speaker to check the Japanese and Thai words and dish names on `/peanut-allergy-japan` and `/peanut-allergy-thailand`
- [ ] Re-check the medicine import rules and Japan's allergen list on the two guides once a year (next: November 2027)
- [x] The hello@peanutallergycards.com address and the email sign-up form both work (form 2026-11-23, address 2026-11-25)
- [ ] Make the chef card's kitchen lines per-country (they are shared and Thailand-specific today), then write Japan's for Japanese kitchens
- [ ] Connect checkout (Shopify or Stripe) to the cart; it must refuse any country where `isReady()` is false
- [ ] Confirm the language for each catalogue country before writing its cards (`src/content/catalogue.ts`)
- [x] Cloudflare: deployed to peanutallergycards.phkap96.workers.dev (2026-11-23)
- [ ] Cloudflare: connect the GitHub repo so a push deploys by itself (settings in the README)
- [x] Domain: peanutallergycards.com bought, attached to the Worker, www redirects to it (2026-11-23)
- [ ] Domain: renew before 2027-11-23 (auto-renew is off)
- [ ] Uptime check: nothing tells us if the site goes down (needs an outside monitor, or Cloudflare Health Checks on a paid plan)
- [ ] Stripe: account, then the checkout Worker (test mode first), thank-you page and order email
- [x] Terms of use page (`/terms`, wording in `src/content/terms.ts`), linked from the footer. A draft: see the next item
- [ ] Before the first sale: a lawyer reads the terms; add the business's legal name and the governing law
- [x] Search sweep before going live, and the guide `/how-to-use-a-chef-card` (2026-11-24)
- [ ] After switching live: verify the site in Google Search Console and Bing Webmaster Tools and submit `/sitemap.xml` (owner: needs their Google account)
- [x] Comparison page: Equal Eats vs Peanut Allergy Cards (`/equal-eats-alternative`). Re-check their prices every few months
- [x] Shipping and refunds page (`/shipping`, wording in `src/content/shipping.ts`): US only, free, posted within 3 business days, refunds within 14 days (owner, 2026-11-24)
- [ ] Before opening: `NEXT_PUBLIC_LAUNCH_PREVIEW=off` and `NEXT_PUBLIC_SITE_LIVE=on`
- [x] First real photo: ramen in Japan with the laminated card, on the homepage hero (`src/images/`)
- [x] Generated peanut illustrations placed (statement, Trip Pack, "where peanuts hide", FAQ, story, 404); see `src/images/`
- [ ] Native speaker to confirm the "learn to say peanut" spellings and pronunciations (`sayPeanut` in each destination file)
- [ ] A photo of Julia (or of the original cards from the trip) for the story page, if she's happy to share one
- [ ] If possible, a named allergist or dietitian who has looked at the cards
- [x] Store review (2026-11-21): mobile menus, product first on phones, contrast, favicon, fonts via next/font (no layout shift). Lighthouse 94–97 performance and 100 accessibility / best practices / SEO on all four pages; axe-core: no violations
- [ ] Redesign the cards (current ones are placeholders). The chef card needs a clear yes / no answer section staff can point to, since the site promises a clear answer
- [ ] Review the website copy: Thailand "where peanuts turn up" list, FAQ, meal steps
- [ ] Disclaimer, About and Contact pages
- [ ] SEO basics: titles, descriptions, sitemap, Open Graph images
- [x] Search basics: canonical addresses, share card, structured data, sitemap dates (2026-11-23)
- [x] Search: country pages live at /japanese-peanut-allergy-card and /thai-peanut-allergy-card; old addresses redirect (2026-11-23)
- [ ] Search: turn on `NEXT_PUBLIC_SITE_LIVE` when the store can really sell, then add the site to Google Search Console and Bing Webmaster Tools and submit the sitemap
- [x] Search: product-page headline is now "Japanese Peanut Allergy Cards" (2026-11-23)
- [x] Guide: the best peanut-free restaurants in Tokyo, from the owners' trip (2026-11-24)
- [ ] Tokyo guide: a line or two per meal in Julia's words
- [ ] Search: write the other guides in `docs/content-to-make.md`; they are what most people will find first
- [x] Speed: photos are served as AVIF with WebP as the fallback (2026-11-23)
- [x] Mailing list: the form saves to a database; the owner's list is at /admin/subscribers (2026-11-23)
- [ ] Mailing list: owner to set the `ADMIN_PASSWORD` secret in Cloudflare (the list page is locked until then)
- [x] Privacy page, with a form to take yourself off the mailing list (2026-11-23)
- [ ] Privacy page: have it checked, and update it when checkout (Stripe) is added
- [x] `hello@peanutallergycards.com` forwards to the owner's inbox (Cloudflare Email Routing, 2026-11-25)
- [ ] Replies to customers still come from the owner's personal address: set up "send mail as" hello@ when it matters
- [ ] Mailing list: choose a service to send from (import the CSV); it must handle unsubscribes
- [x] Analytics: Cloudflare Web Analytics (no cookies)
- [x] PostHog for how the shop is used: page views, clicks and shop events (2026-11-25)
- [x] PostHog cookies, with a yes/no banner for UK and European visitors and "Cookie settings" in the footer (2026-11-25)
- [ ] PostHog: owner to switch on "cookieless server hash mode" in the project settings (events are thrown away until then) and, ideally, "discard client IP data"
- [x] PostHog session recordings, only for visitors whose cookie answer is yes; typed text and the email forms left out (2026-12-03)
- [ ] PostHog recordings: owner to check how long the plan keeps a recording, so the privacy page can say
- [ ] PostHog: build a funnel (product page, add to cart, Checkout press) and a dashboard once a week of data is in
- [ ] Launch, and post in relevant Reddit communities (e.g. Japan travel, food allergies)

## Phase 2: More destinations and the paid card

- [ ] China, Mexico, Italy (and Thailand if not launched in Phase 1)
- [ ] Spanish-speaking countries share one translation but need their own emergency numbers (Mexico 911, Spain 112)
- [ ] Custom card builder (name, peanut oil, tree nuts, emergency contact)
- [ ] Payments (Stripe Checkout, or send buyers to Etsy at first)

## Phase 3: Etsy

- [ ] Etsy shop set-up
- [ ] Digital download listings per destination, with mockups
- [ ] Listing copy and tags based on the keyword research

## Phase 4: Physical cards

- [ ] Choose a print or laminate supplier (print-on-demand vs batch)
- [ ] Price and shipping

## Later (only if demand shows)

- [ ] Apple Wallet pass for each card (promised on the store). Needs an Apple Developer account ($99/year), a Pass Type ID certificate and a signing step, or a hosted pass service. Build one test pass first: the front of a pass only fits short fields, so check the full card text reads well
- [ ] Google Wallet pass for Android (separate system from Apple's)
- [ ] Installable, offline-ready website (PWA)
- [ ] Native app
- [ ] School and caregiver cards for parents
- [ ] Tree nut cards
