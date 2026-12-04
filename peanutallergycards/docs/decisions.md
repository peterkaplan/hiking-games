# Decision log

Newest first. Each entry: what we decided, why, and what would make us revisit it.

---

## 2026-12-04: Question pages reworded to the words people search

- Search Console's first queries for the two question pages were "does
  tan tan ramen have peanuts", "thai food with peanuts" and "thai dish
  with peanuts". The ramen page only ever said "tantanmen", and the Thai
  page said "dishes" far more than "food". The owner asked for both to
  change.
- Ramen page: the section heading, its first line, the question in the
  FAQ, the intro and the search description now say "tan tan ramen",
  with "tantanmen" kept beside it because that is what menus say.
- Thai page: the title, the search title, the first heading and the links
  to it now say "Thai food". "Dishes" stays where it counts them ("16
  dishes") and the address stays `/thai-dishes-with-peanuts`, so the
  "thai dish" search still matches and no link breaks.
- No facts changed, so the "sources checked" dates stay 2026-11-30.

---

## 2026-12-03: PostHog session recordings, only after a yes

- The owner asked why PostHog showed no recordings, then said to switch
  them on. They had been off in the site's code since 2026-11-25; the
  PostHog project itself already had them enabled.
- A visit is recorded only while the visitor's cookie answer is yes. So
  everyone outside the UK and Europe is recorded unless they say no with
  "Cookie settings", and visitors in the UK and Europe only after they
  press yes on the banner.
- The banner asks "Can we use cookies?" and links to the privacy policy,
  nothing more. A first version also said that a yes records the visit;
  the owner found it too much the same day and asked for the question
  alone. So the privacy page is the only place that says a yes switches
  recording on. If that ever needs to be stricter for UK and European
  visitors, the simple fix is not to record them at all (skip `record()`
  when `/api/region` says to ask first).
- What a recording holds: the pages as shown, scrolling, clicks, pointer
  movement. Not held: the two email forms (already marked `ph-no-capture`,
  so they are replaced by an empty box), anything typed anywhere else
  (replaced with stars in the browser), what forms send, and the browser's
  console. Checked in a real browser on 2026-12-03: an email typed into
  the sign-up form appears nowhere in what is uploaded.
- The recorder (about 70 KB compressed) is our own copy from the
  `posthog-js` package, fetched only once there is a yes, so nothing is
  loaded from PostHog and the security rules did not need loosening. No
  rule was broken in testing, so `worker-src` was not added.
- Font files now send `Access-Control-Allow-Origin: *`. A replay is drawn
  on PostHog's address and a browser will not lend fonts to another
  address without it. All three fonts are open-licence Google Fonts.
- The privacy page has a new paragraph on recordings, and its search
  description no longer says "no tracking cookies" (it has set a PostHog
  cookie since 2026-11-25).
- One switch, `RECORD_SESSIONS` in `src/content/analytics.ts`, turns the
  recordings, the banner's wording and the privacy paragraph off together.
- Not known: how long PostHog keeps a recording on the owner's plan, so
  the privacy page doesn't give a figure. Add it once the owner has
  checked (PostHog, Settings, Session replay).
- Found while testing and fixed: on a destination page the sticky buy bar
  stayed up at the bottom of the page and covered the footer's last line,
  which holds the disclaimer and "Cookie settings". It now slides away
  when the footer comes into view.

---

## 2026-12-03: A Thai cooking class journal and two recipes

- The owner sent three photos from Thailand and asked for a post about
  the cooking class where they made pad thai and pandan chicken without
  peanuts, with recipes: "make up recipes for these, peanut-free version".
- Three pages, because search engines show one recipe per page:
  `/thai-cooking-class-peanut-allergy` (the journal, by Julia Chin like
  the guides), `/pad-thai-without-peanuts` and `/pandan-chicken-recipe`.
  The Thailand guide and the Thai dishes page now show the pad thai photo
  and link to them. Content is in `src/content/thai-cooking-class.ts`.
- The journal says only what the owner said and what the photos show.
  The owner added the same day that the class was at the Ritz-Carlton's
  Phulay Bay (Krabi) and that they showed the card; both are on the page,
  with a line that we have no connection to the hotel. Then: they gave
  the card to the chef, who flipped it over, read both sides, understood,
  and took the peanuts out of everything. The page says that, in those
  terms. Still not known, so not written: whether Julia had her own wok
  and oil, and anything the chef said.
- The recipes are ours, written at the owner's request from the standard
  versions of the two dishes. Nobody has cooked them from the page yet.
  So the pages call them "our version", say they are not the hotel's,
  and name the site as their author, not Julia. If she cooks them and is
  happy, her name can go on them.
- "No peanuts" on these pages is a statement about the ingredient list.
  Each recipe says to read the label on everything bought for it and to
  choose the frying oil. Neither page calls a dish, a school or a kitchen
  safe.
- Recipe data for search engines has times, yield, ingredients, steps and
  three crops of the photo. No ratings, reviews or nutrition figures: we
  have none that are real.
- Photos are the owners' own. Location data is stripped when they are
  converted (`src/images/thai-class-*.webp`, `public/recipes/`).
- A guide's "sources checked" date is now separate from its "updated"
  date, so adding a photo doesn't claim the sources were re-read.

---

## 2026-11-30: Julia Chin is the named author of the guides

- The owner asked for Julia to be named, as "Julia Chin". The two country
  guides and the two question pages now open with "By Julia Chin, who has
  been allergic to peanuts her whole life and took these cards to
  Thailand and Japan in November 2026", linked to Our story, and name her
  as the author in the page data (`guideAuthor` in
  `src/content/peanut-guides.ts`). This replaces "no named author" in the
  entry below.
- The pages were drafted for her from sourced research, in the site's
  "we". The owner then confirmed, the same day, that Julia has approved
  them, and her note on Our story with them, so `approvedByJulia` is now
  `true`. Anything rewritten under her name goes back to her first.
- The ramen page now shows two of the owners' own photos from the trip:
  the card on the tray beside a bowl of ramen, and the spicy ramen at
  Kyushu Jangara. No photos from Thailand have been sent yet, so the Thai
  dishes page has none.

---

## 2026-11-30: What "best practice" means on the guides, and what we won't do

- The owner asked whether the question pages follow every search and
  answer-engine best practice, "even sneakily". Google's Lighthouse gave
  both 100 for SEO and accessibility and 93 to 94 for speed, so the gaps
  were in trust, not in the code.
- Added to every guide and question page: a line under the title saying
  who is behind it, with a link to Our story and the date it was updated;
  what the page is about, tied to its Wikipedia entries in the article
  data; and each table as a named list in the page data.
- Added to the question pages: a source link beside every row of the
  table, headings worded as the question people type, a first-hand
  section on the ramen page (from the Tokyo journal), and three more
  questions that the research supports.
- Added to the site: `public/llms.txt`, a plain list of the pages for AI
  tools (nobody has shown it helps yet; it costs nothing), and an IndexNow
  key file so Bing can be told when pages change. ChatGPT's search and
  Copilot read Bing's index.
- Not done, on purpose: no named author is shown, because nobody asked
  Julia or Peter whether they want their names on the pages, and an
  invented byline would be a lie. No "medically reviewed" line, because
  nobody medical has reviewed anything. No ratings or reviews in the page
  data, hidden text, pages made only for search engines, or posts written
  to look like they come from customers. Google removes sites for those,
  and people trust these pages with their safety.
- `llms.txt` is written by hand: add a line when a page is added.

---

## 2026-11-30: Two pages that each answer one searched question

- From the SEO plan, with the owner's go-ahead: `/thai-dishes-with-peanuts`
  and `/does-ramen-have-peanuts`. The search results for both questions
  are recipe sites and filler, none written for someone ordering abroad.
- They sit under the country guides (breadcrumb: Home, guide, page), use
  the guide layout, and are linked from the guides, the card pages and
  the footer. The guide layout gained a table for this.
- Rules for these pages, kept in the file's header: say where peanuts are
  commonly found and how commonly, in the sources' own terms; never that
  a dish is safe; no medical advice. Research, with what could not be
  supported and was left out, is in
  [the note](research/2026-11-30-question-pages-thai-dishes-ramen.md).
- Left out for lack of evidence: peanuts in khao soi, in Thai fresh spring
  rolls, in miso ramen, mazesoba, hiyashi chuka and Japanese chilli oil,
  and any figure for peanut oil in restaurants in either country.
- From the same research, the Thailand guide now says panang "often"
  (not always) has peanuts in the paste.
- Thai and Japanese dish names were copied from the sources and still
  need a native speaker's check.

---

## 2026-11-30: First SEO audit: nothing is broken, the site is new

- Search Console showed three impressions and no clicks a week after
  launch, and the owner asked how to do far better. The audit
  ([research](research/2026-11-30-seo-audit-and-plan.md)) found no
  technical fault: every page is reachable, canonical and indexable, and
  Google has fetched 10 of 13 pages. The numbers are the domain's age.
- Fixed from it: links to the card pages now say what people search for
  ("Japanese peanut allergy cards", not "The Japan Set"); the sitemap gives
  the day each page really changed (keep those dates true, see
  `src/app/sitemap.ts`); `/cart` is no longer blocked in `robots.txt`, so
  its `noindex` can be read; Next.js page-data `.txt` files are `noindex`;
  a `favicon.ico` exists.
- Two lines said the cards were checked by native speakers
  (`story.ts`, `equal-eats.ts`). They aren't yet, so the claim is removed.
  The Japan page no longer says its chef card is "written for how Japan
  cooks": that line now only appears where a destination has kitchen
  lines of its own (`kitchenFocus`).
- The plan, in order: the owner answers in the forum threads that already
  rank; a native-speaker check; a Japanese chef card; a free card (a
  business decision); pages for questions nobody answers well ("Thai
  dishes that usually contain peanuts", "does ramen have peanuts"); Etsy.
  Not worth doing: the broad phrases held by the charities and Equal Eats,
  and switching on the 100-country catalogue for search.

---

## 2026-11-30: The shop shows the cards as pictures of the chosen design

- The owner chose version 9 of the card design, then cut its pictures
  down: no two of the same kind, and then no second photo at all. So the
  sign shows a whole peanut and one photo of shelled peanuts sits beneath
  it, crossed out. That is version 12. (Peanut sauce was tried as a second
  photo and dropped the same day.)
- The product pages, the Trip Pack and the homepage phone now show the
  cards as pictures drawn from the wording in `src/content/cards/` by
  `npm run cards`, instead of rebuilding the cards in HTML. Reasons: the
  shop shows exactly what is printed; Thai and Japanese no longer depend
  on whichever font a visitor's phone has; and the wording can't be
  selected and copied off the page.
- A picture can't update itself, so each destination's wording is
  fingerprinted when its pictures are drawn. `contentProblems()` reports a
  mismatch and the build stops. Change the wording, run `npm run cards`,
  commit the pictures.
- The no-peanut sign is the owner's picture. They confirmed on 2026-11-30
  that it is theirs to use, so it is in the repository and on every card
  picture, and the sign we had drawn as a stand-in is removed.
- Japan still has no Japanese chef card, so its set shows the chef card's
  English side beside the Japanese emergency card.
- Still open: whether a full-size readable card on the page gives too much
  away (it can be screenshotted), the print-ready PDF and the phone images.

---

## 2026-11-28: Card design is being worked out in `design/cards/`, not on the site

- The owner looked at the card pictures on the product pages and said they
  were wrong: Japan had no chef card, the cards looked like web text boxes
  rather than the laminated card, and the phone picture was nearly empty.
- We are agreeing the design as mockups first, drawn from the real wording
  in `src/content/cards/`. `design/cards/README.md` says how to draw them.
  Version 9 is where nine rounds with the owner landed: bank-card size, a
  red band with the headline, a large no-peanut sign with two real photos
  of peanuts crossed out beneath it, a solid red emergency card, and a
  phone version that fills the screen.
- What the owner settled on the way: no "yes / no" answers to point at
  (they read as buttons), the sign must look real rather than cartoon,
  real photos of peanuts must be crossed out too, and pictures matter more
  than text size.
- The sign the owner prefers is a picture of unknown source, so it is kept
  out of this public repository and a sign drawn by us stands in. Nothing
  with that picture is sold until its licence is known.
- The owner then asked for the current design to be saved and for two
  bigger steps on from it. Version 10 rebuilds the card in three bands
  (red: what this is; white: the rules; yellow: the question), marks each
  danger with a red cross and each thing to do with a green tick, sets the
  word for peanut in red and puts the ambulance number in a white band.
  Version 11 makes that easier to read (bold statements, smaller detail,
  the kitchen lines in their own panel, a mortar picture for Thailand, a
  roomier phone layout) and shows the laminated set as the shop would.
  The owner has not yet chosen between them.
- Nothing on the site changed. Once a design is agreed it replaces the card
  pictures in `product-shots.tsx` and becomes the print PDF and the phone
  images.

---

## 2026-11-28: Product data for Google only once a card is on sale

- Google's product snippets need a price, a review or a rating on every
  `Product`; without one the item is an error in Search Console. Our
  product pages sent a `Product` with none of the three, because the price
  is only published once `isReady()` is true.
- Now the product pages send no `Product` until the destination is ready.
  Breadcrumb and FAQ data are unchanged. When it is ready, the product
  data switches on by itself with an `Offer` per format (price, in stock,
  new), the refund window from `src/content/shipping.ts` as a return
  policy, and free US shipping with the dispatch days on the laminated
  set, which is what Google's merchant listings ask for.
- No reviews or ratings until there are real ones. Before launch: set the
  real prices (the $8 and $18 are placeholders), and consider a proper
  product photo for `image` instead of the share picture.

---

## 2026-11-28: Free peanut guides for Japan and Thailand

- Owner asked for pages built on what travellers actually ask, published
  without a review round, with pixel scenes like the homepage. Live at
  `/peanut-allergy-japan` and `/peanut-allergy-thailand`.
- Each guide: a quick-facts box (ambulance number, the word for peanut,
  labels), sections that answer the common questions, an FAQ (with FAQ
  data for search and AI answers), a link to the matching cards, and a
  visible list of sources. Research and caveats:
  `docs/research/2026-11-28-peanut-guides-japan-thailand.md`.
- Kept true on purpose: no count of Japan's allergen list (it is changing),
  no promise about EpiPen import rules (points to the embassy and Thai FDA),
  khao soi left off the Thai list (no source), no kitchen called
  peanut-free.
- New pixel scenes in `src/components/pixel/vignettes.tsx`: arrival (the
  country's flag), hunt, label and help, beside the sections and
  alternating sides. They stop moving for people who ask for reduced motion.
- Linked from the footer, the homepage's "Before you go" row, each product
  page, and the sitemap.
- Open: a native speaker should check the Japanese and Thai words.

---

## 2026-11-27: Say "checked before we sell it", not "every card checked"

- The site said "Every card checked by a native speaker" on every page,
  while both the Japanese and Thai cards are still drafts with no named
  reviewer. Launch preview shows the store as it will look on launch day,
  but the site is now public and indexed, so the claim read as true today.
- Changed to what is true now: a native speaker checks every card before
  it goes on sale ("How we check translations", the FAQ and the Equal Eats
  page). Where that read badly in a few words (the top bar, the ticks under
  Add to cart) the claim was replaced with "Free US shipping" (owner: the
  hedged version was bad copy), and the comparison table lost the row.
  The terms already said this. Julia's note in `src/content/story.ts` is
  left for her to approve.
- Switch back to the present tense once each card is `reviewed`.
- Same day: the homepage's search title and description were rewritten as
  a sales pitch, without naming countries, since more are coming:
  "Peanut Allergy Translation Cards for Restaurants Abroad".

---

## 2026-11-25: PostHog cookies, with a banner only for the UK and Europe

- Owner's call, the same day as the cookieless set-up below: use cookies,
  so PostHog can tell when someone comes back. That part of the entry below
  is replaced; the rest (what is sent, what is switched off, the late
  start) still holds.
- The owners are in the US. Visitors in the EU, Iceland, Liechtenstein,
  Norway, the UK and Switzerland are asked first, because the law there
  expects consent before analytics cookies. Everyone else gets the cookie
  straight away. The Worker's `GET /api/region` answers from Cloudflare's
  idea of the visitor's country; an unknown country is asked too.
- How it works (`src/components/posthog.ts`): PostHog's `cookieless_mode:
  "on_reject"`. A visitor who is asked counts without cookies until they
  say yes, and stays cookie-free after a no. Visitors who aren't asked are
  recorded as a yes. "Cookie settings" in every page's footer reopens the
  question for anyone, so a no is always one click away.
- The banner (`src/components/shop/cookie-banner.tsx`) doesn't cover the
  page or block it, and "No thanks" is the same size as "Yes", as the UK
  regulator asks. It appears with PostHog: on the first tap or scroll, or
  five seconds in.
- Still needed: "cookieless mode" on in the PostHog project's settings,
  or the cookie-free events (UK and Europe before a yes, and anyone who
  says no) are thrown away.
- Not legal advice. The privacy page says what happens; have it checked
  with the rest before the shop takes payments.

---

## 2026-11-25: PostHog, without cookies

- Added PostHog (owner's request) to see how the shop is used. Page views
  and clicks are recorded automatically. Six shop events are sent by name:
  `add_to_cart`, `remove_from_cart`, `checkout_click`, `format_selected`,
  `newsletter_signup` and `newsletter_unsubscribe`. The cart events carry
  the countries, formats, count and price.
- It runs in PostHog's cookieless mode: no cookies, nothing saved in the
  browser, so the site still needs no cookie banner and the privacy page's
  "no tracking cookies" stays true. The cost: a visitor is only recognised
  for one day, so "returning visitors" can't be measured. Revisit (with a
  cookie banner) if that number starts to matter.
- Cookieless mode has to be switched on in the PostHog project as well, or
  PostHog discards every event.
- Never sent: email addresses, names, anything typed into a form. The two
  email forms are marked `ph-no-capture`.
- Switched off in code: session recordings, surveys, chat, product tours,
  feature flags, and fetching extra scripts from PostHog. Recordings would
  need the privacy page rewritten first.
- The script is large (about 120 KB compressed), so it stays out of the
  page load: it starts when the visitor first taps, scrolls or moves the
  pointer, or five seconds after the page has loaded. Lighthouse confirms
  the script is not fetched during its test. The cost: someone who leaves
  within five seconds without touching the page is not in PostHog
  (Cloudflare Web Analytics still counts them), so PostHog's page views
  will read a little lower than Cloudflare's. PostHog's smaller "slim"
  build was tried and is no lighter once click tracking is added.
- What the speed test showed, honestly: with PostHog fetched at idle, two
  homepage runs scored 71 and 86; with the late start, three runs scored
  83, 88 and 89. The test machine was noisy that day (the page had scored
  91 to 95 the day before), so this shows no measurable cost from PostHog
  now, not a precise gain. Re-measure on a quiet machine before blaming or
  crediting anything.
- Set up by hand, not with PostHog's wizard: the wizard needs a browser
  sign-in, which the coding session didn't have, and by hand we could keep
  it cookieless and loaded late.
- Cloudflare Web Analytics and the `/admin/events` page stay. They are the
  check that PostHog's numbers are right.

---

## 2026-11-25: The Tokyo page is a journal, written from the photos

- Owner: the page was too thin, should read like a personal journal, and
  didn't need the intro line or the yellow "read this first" box. "You have
  the pictures, you can make it a journal."
- Each meal is now a three-paragraph entry. The detail comes from the
  owners' photo of that meal (the tablecloth, the bowl, what is on the
  tray), plus what they had already told us. No conversations, prices or
  waits were invented. A few lines of feeling are mine and want the owners'
  eye: "ramen was the meal we most wanted to get right", "would do it again
  tomorrow", "a good feeling when you've spent your life reading ingredient
  lists".
- The warning box is gone, but its point is kept as the second paragraph
  of the opening and as the first question at the bottom: these are not
  peanut-free kitchens. The title promises "peanut-free", so the page has
  to say this somewhere.
- Added: a contents list, "how we ordered, every time", five questions with
  FAQ data, and a link to the chef-card guide. About 540 words became 1,400.
- Search guidance read the same day rewards detail only a visitor would
  know, not length for its own sake. More real detail from the owners (what
  the staff did with the card, a place that said no) would help more than
  anything else on this page.

---

## 2026-11-25: hello@peanutallergycards.com forwards to the owner

- Mail to `hello@peanutallergycards.com` is forwarded to the owner's
  personal inbox with Cloudflare Email Routing (free). The FAQ, privacy,
  terms and shipping pages all tell people to write to that address.
- Only `hello@` is forwarded. Mail to any other address at the domain is
  rejected, which keeps junk out.
- It receives only. A reply goes out from the owner's personal address
  until "send mail as" is set up with a sending service.
- Cloudflare added the mail records to the domain (three MX, SPF, DKIM)
  and manages them. Revisit if we move to a real mailbox (Google
  Workspace, Fastmail): turn Email Routing off first, then add theirs.

---

## 2026-11-25: Homepage speed: lighter photos; what the score is made of

- Measured the homepage with Lighthouse eight times here and twice on the
  live site. It scores 91 to 95. An earlier 79 was this test machine being
  busy (the "blocking time" figure swung from 40 ms to 880 ms between
  identical runs).
- The one steady weak number is how long the main photo takes to show in
  the simulated slow-phone test: about 3.1 s, against 1.1 s on product
  pages, whose biggest element is text.
- Photos are now smaller: AVIF quality 50 to 42 (no visible difference on
  the ramen photo zoomed in on the card's small print), a new 720-pixel
  size, and the hero's `sizes` now allows for the page's side padding. The
  hero went from 89 KB to 51 KB on the test phone, and all photos together
  from about 13 MB to 9 MB. Compression settings are now part of each file
  name, so browsers never keep an old copy under a new name.
- The simulated number did not move, which confirms the note of 2026-11-23:
  it is set by Next.js's own scripts (about 160 KB) and the three fonts
  (73 KB) sharing the slow connection, not by the photo. Real visitors
  still get the photo sooner.
- Not done: dropping a font or replacing the framework. Neither is worth it
  for two or three points.

## 2026-11-25: Switched on for search engines; buying signals recorded

- The live site is now built with `NEXT_PUBLIC_SITE_LIVE=on` (owner's call).
  Every later deploy must keep that switch on, or `robots.txt` shuts search
  engines out again.
- Page views were already counted (Cloudflare Web Analytics). Nothing told
  us when someone tried to buy, and checkout isn't connected, so a pressed
  Checkout button was invisible. Now each add-to-cart and each Checkout
  press is saved (`POST /api/event`, table `events`, `migrations/0002`):
  what was in the cart, the page, the country, the time. No email, no IP
  address, no cookie. The owner reads them at `/admin/events`, behind the
  same password as the mailing list.
- The privacy page says so. It used to say "we can't see your cart".
- Revisit when Stripe is connected: paid orders then come from Stripe, and
  these rows show how many carts never reach payment.

## 2026-11-24: Search sweep before switching the site live

- Audited every built page with the live switch on: one title (under about
  60 characters), one description (under about 155), one address, one main
  heading, no broken links, no pictures without a description. Lighthouse:
  SEO 100 and accessibility 100 on the four pages tested.
- Changes: the homepage's main heading now includes "Peanut allergy cards
  for restaurants abroad" (it looks the same); the story page's description
  was too long; `/admin` and `/api` are closed to search engines.
- New guide, `/how-to-use-a-chef-card` (item 5 in `content-to-make.md`).
  It needed no outside checks: it is our own advice on using a card.
- "Before you go": a row of links to the guides on the homepage and the
  product pages, so readers and search engines reach them from the pages
  that matter. The Japan page leads with the Tokyo restaurants.
- Left alone on purpose: the product pages publish no price to search
  engines until `isReady()` is true. Google will show no price or stock in
  results, and may warn about it, until a native speaker has checked the
  cards.
## 2026-11-24: The Tokyo page reads like a field guide

- Each write-up on `/peanut-free-restaurants-tokyo` is now in our own voice:
  what we ordered, how it was, what to order. The owner asked for this and
  confirmed every meal was really good, so the page may say "delicious".
- The dishes are still only what the photos show. We don't add details
  nobody told us (prices, portions, who ordered what).
- The "not peanut-free kitchens" notice and the card result line stay as
  they were: praise for the food is not a promise about the kitchen.
- Revisit if the owners want to add more of the story for a place (what the
  staff said, what they would order next time): it goes in the same field.

---

## 2026-11-24: A comparison page that names Equal Eats

- Added `/equal-eats-alternative` ("Equal Eats vs Peanut Allergy Cards"),
  linked from the footer. It is the usual search page for people comparing
  cards: the short answer, a side-by-side table, a section per topic, and
  the questions people search for (with FAQ, article and breadcrumb data).
- Rewritten the same day at the owner's request to argue our case, the way
  a search consultant would: "Equal Eats alternative" in the title, heading
  and footer link, our verdict at the top, "Better" tags in the table,
  sections for Thailand and Japan that link to the product pages, and more
  questions. Claims about Equal Eats are still only facts from their site.
- The homepage order changed too (owner): the statement, then how it works,
  then "written for the kitchen", then our story, then the Trip Pack band.
- It is the one place we name a competitor. The product pages' table still
  doesn't.
- Rules, kept at the top of `src/content/equal-eats.ts`: every fact about
  them comes from their own site with the date we read it; it says plainly
  when they are the better choice; no claims about their quality.
- Our prices, countries and refund days are read from the same files as the
  rest of the site, so the page can't drift. Their prices can: re-read their
  site before editing, and every few months.
- Like every page, it stays out of search engines until
  `NEXT_PUBLIC_SITE_LIVE=on`.

## 2026-11-24: Share cards: a photo with no words, and no repeated text

- When a link is shared, the message shows a picture, a title and the web
  address. Ours said "Peanut Allergy Cards" in all three, and twice in the
  picture. Now the picture is the real photo of the card beside the ramen
  with no words on it, and the share title never repeats the site's name.
- Each page can give a share title and line that differ from its search
  title (`shareTitle`, `shareDescription` in `src/content/seo.ts`). Search
  titles are unchanged.
- The Tokyo restaurants page has its own share picture (the pizza). Its
  trip date is November 2026. The miso ramen shop from that trip stays off
  the page (owner's call): we don't know its name.

## 2026-11-24: Shipping and refunds

- Owner's decisions: laminated cards post to the United States only;
  shipping is free; orders are posted within three business days; any order
  can be refunded within 14 days (the same promise Equal Eats makes).
- Added `/shipping`. The numbers live in `src/content/shipping.ts`, and the
  product pages' Delivery note, the cart and the terms read from it. The
  product pages used to say "two working days".
- My additions, not confirmed by the owner: no need to send cards back for a
  refund; a free replacement if cards are lost (10 business days after
  posting), damaged or wrong; "USPS, usually 2 to 5 business days".
- Checkout must refuse laminated orders to addresses outside the US.
- Revisit: international posting, once the US orders run smoothly.

## 2026-11-24: "The best peanut-free restaurants in Tokyo"

- A page at `/peanut-free-restaurants-tokyo` lists where the owners ate on
  their trip in November: Pizza Kevelos (Harajuku), Kyushu Jangara (Ginza),
  Gyu-Kaku and Sukiya, plus Kazurano Seishuan in Arashiyama, Kyoto. At each
  one they showed the chef card and the kitchen said yes. The photos are
  their own.
- The title says "peanut-free restaurants" because that is the phrase people
  search for (owner's call). None of these kitchens is peanut-free, so a
  highlighted notice directly under the headline says so, and the search
  description does too. Keep that notice whatever else changes.
- Only meals the owners really ate go on the page, described from their
  photos. The two chains carry a line saying we can only speak for the
  branch we ate at.
- Restaurant names came from the photos (logos, a tray liner, a placemat)
  and the photos' map pins, then checked against listings. The miso ramen
  in the homepage photo is not on the page: we don't know its name yet.
## 2026-11-24: Terms of use: the card asks, it doesn't guarantee

- Added `/terms`, linked from the footer beside the privacy policy and laid
  out like it. The wording lives in
  `src/content/terms.ts`.
- What it sets out: the cards are a communication aid and not a guarantee;
  they are not medical advice; always carry your medication; the restaurant's
  answer is the restaurant's; the decision to eat is the customer's; personal
  use only; our responsibility is limited as far as the law allows, without
  taking away consumer rights (liability for injury caused by our own
  negligence can't be excluded in the UK or EU, so we don't try).
- Reason: the owner asked how responsible they are for the cards. The honest
  promise is that the card asks the question clearly. Site copy should stay
  inside that promise.
- Strengthened the same day after reading Equal Eats' terms: no guarantee
  the card will be understood (with the reasons why), the buyer confirms
  they've had medical advice and will take their own precautions, changed
  cards are at the buyer's risk, and no liability for a reaction as far as
  the law allows. Same protections, our own words: their document is theirs,
  and it names their company, Canadian law and their app.
- Left out because they aren't decided: the business's legal name, governing
  law, refunds and shipping. It is a draft until a lawyer has read it.
- It says "a native speaker checks every card before we sell it". That is
  only true while checkout is gated on `isReady()`.

## 2026-11-23: Search-friendly addresses, AVIF photos, a privacy page

- Country pages moved from `/japan` and `/thailand` to
  `/japanese-peanut-allergy-card` and `/thai-peanut-allergy-card`, the words
  people type. The old addresses redirect (`public/_redirects`). Done now
  because nothing is indexed yet; changing addresses later costs rankings.
- The rule (`productSegment` in `src/content/catalogue.ts`): language plus
  "peanut-allergy-card", and the country is added only where several
  countries share a language (`spanish-peanut-allergy-card-mexico`), so
  every address is one page. `slug` ("japan") stays the country's id in the
  cart and the card files.
- Photos are offered as AVIF first and WebP second
  (`src/components/photo.tsx`, used for every photo instead of `next/image`).
  AVIF is about a third smaller at the same look. The homepage's main photo
  went from 138 KB to 87 KB on a phone.
- Measured on a simulated slow phone: Lighthouse's estimate for that photo
  went from 3.6 s to 3.3 s; with real network throttling it paints at 2.3 s.
  The estimate assumes the photo shares the connection equally with the
  scripts, which browsers don't do. What's left is Next.js's own scripts and
  the fonts, not the photo.
- A privacy page (`/privacy`, words in `src/content/privacy.ts`) says what
  we collect, and has a form that deletes an address from the mailing list
  at once (`POST /api/unsubscribe`). It answers the same whether or not the
  address was there. Plain language, not a lawyer's draft: have it checked
  before the store takes payments, and update it when checkout is added.

## 2026-11-23: The mailing list works, and lives on our own Cloudflare account

- The sign-up form now saves addresses. It posts to `/api/subscribe`, a few
  lines of Worker code (`worker/index.ts`) that write to a D1 database
  called `peanutallergycards`. Before this the form said "You're on the
  list" and saved nothing.
- The owner reads the list at `/admin/subscribers` (and downloads it as a
  CSV), behind a password kept as the Worker secret `ADMIN_PASSWORD`, set in
  the Cloudflare dashboard and never stored in the repository.
- Only `/api/*` and `/admin/*` run code; every page and file is still served
  directly, free and unlimited. The free plan's 100,000-a-day limit now
  applies to those two paths only.
- We store the email, the time, the page it was typed on and the visitor's
  country. No IP address. Spam is kept down with a hidden field only bots
  fill in, and by refusing posts from other sites. Revisit with Cloudflare
  Turnstile if junk sign-ups appear.
- Why our own table and not a newsletter service: nothing to sign up for,
  and the list is ours. To send a newsletter, the CSV imports into any
  service; that service must then handle unsubscribes.

## 2026-11-23: Search and accessibility pass

- Every page now tells search engines its one address (canonical), has a
  share card (Open Graph and Twitter tags, `public/og.jpg`), and carries
  structured data: the business and site on the homepage, a product on each
  country page, the breadcrumb trail, and the FAQ. It all comes from
  `src/content/seo.ts`.
- The product's structured data publishes a price and "in stock" only when
  `isReady()` is true, the same gate checkout must use. No ratings or
  reviews are published until there are real ones.
- Page titles were cut to about 60 characters so they aren't clipped in
  results; descriptions to about 150.
- Accessibility: a "Skip to content" link, one thick focus ring everywhere,
  Escape closes the phone menu, text links are taller to tap, and the
  comparison table fits a phone instead of scrolling sideways (a sideways
  scroller can't be reached by keyboard without breaking a lint rule).
- `JsonLd` uses `dangerouslySetInnerHTML`, against the usual rule: React has
  no other way to write a JSON-LD script. The data is only our own content.
- The homepage's plate photo beside "A clear yes." was removed (owner's
  call); that statement now stands alone.
- Still off: search engines are blocked until `NEXT_PUBLIC_SITE_LIVE=on`.
  Lighthouse scores SEO 66 because of that and 100 with the switch on.

## 2026-11-23: peanutallergycards.com bought and attached

- The owner bought the domain through Cloudflare Registrar ($11.17, one
  year, auto-renew off: it expires 2027-11-23 unless renewed by hand).
- The Worker serves `https://peanutallergycards.com`. `www` redirects to it
  (a redirect rule on the domain), so there is one address for every page.
- The `workers.dev` address stays on as a test address and is never indexed.
- Visitor analytics now count under the real domain; the test address's
  analytics site was deleted.
- Search engines are still blocked until `NEXT_PUBLIC_SITE_LIVE=on`.

## 2026-11-23: Deployed to Cloudflare; analytics, alerts and resized photos

- The site is live at `https://peanutallergycards.phkap96.workers.dev`, as a
  Cloudflare Worker named `peanutallergycards` that serves only files. It was
  uploaded from a Claude session through Cloudflare's API. Search engines
  stay blocked (`robots.txt`, plus a `noindex` header on any workers.dev
  address).
- It stays files-only on purpose. Requests for files are free and unlimited;
  putting Worker code in front of every request (for example to log visits)
  would count each one against the free plan's 100,000 a day and return
  errors past that. Revisit only for checkout, and then run code on the
  checkout paths alone.
- Visitors are counted with Cloudflare Web Analytics (free, no cookies, no
  consent banner). Each web address needs its own token; see
  `src/components/web-analytics.tsx`.
- Photos are resized before every build (`scripts/build-images.mjs`) and
  `src/image-loader.ts` picks a size per screen, because a static export has
  no image server. WebP only: AVIF would be smaller but needs a second file
  per size and a `<picture>` element for old browsers.
- `public/_headers` sets one-year caching for files with a hash in the name,
  and a content security policy. The policy allows inline scripts because
  Next.js needs them; Stripe's hosts must be added to it for checkout.
- Email alerts on the Cloudflare account: any spend of $1 or more, Worker
  code passing 1 million requests in a month, major Cloudflare incidents, and
  a weekly visitor summary.

## 2026-11-22: Images: one real photo, plus generated peanut illustrations

- The homepage hero is a real photo (the laminated card beside ramen in
  Japan). The other images are AI-generated illustrations supplied by the
  owner, used as humour and decoration: never as customers, testimonials or
  pictures of the product in use.
- No generated image shows card wording. Card images stay generated from
  `src/content/cards`.

## 2026-11-21: The store is the site; hosting on Cloudflare

- The store moved from `/v2` to `/`, and the pixel-art variant was deleted
  (the owner had moved on from it). It is still in git history.
- The site is exported as plain files (`output: "export"`) and served by
  Cloudflare Workers static assets. Reason: every page is static and the cart
  runs in the browser, so no server is needed until checkout. Cloudflare's
  docs point Next.js apps that need a server at vinext; revisit that if we
  ever need server rendering.
- Search engines are blocked (`robots.txt`) until `NEXT_PUBLIC_SITE_LIVE=on`,
  so a half-finished store can't be indexed.
- Payments: Stripe Checkout through a Cloudflare Worker (planned). The Worker
  sets prices and must refuse countries where `isReady()` is false.

## 2026-11-21: The Trip Pack is its own product

- A bundle page at `/v2/trip-pack`: tick the countries on your trip (search
  once the list is long), choose a format, add them all in one go. It sits
  beside the countries on the homepage and is linked from the header and
  footer.
- It uses the same cart lines and the same discount as adding countries on a
  product page, so there is one set of pricing rules.
- No flags in the add-a-country picker (owner's call).

## 2026-11-21: Full catalogue switched off until the cards exist

- We only have Thailand and Japan, so the store sells only those. The
  100-country list, search, region filters and sample-card pages stay in the
  code, switched off.
- `catalogue` in `src/content/catalogue.ts` is now just the countries with
  card text. Search and filters appear by themselves once more than 8
  countries are on sale; the trip-pack discount only advertises tiers that
  can be reached.
- To preview the full catalogue: `NEXT_PUBLIC_FULL_CATALOGUE=on`.

## 2026-11-21: The store is built for 100 countries

- Owner's direction: assume 100 countries and build as if they exist now.
- `src/content/catalogue.ts` lists every country we sell (name, flag code,
  language, region). The homepage browser, the add-a-country picker and the
  cart all run on it, with search, so they work the same at any size.
- Card text still lives only in `src/content/cards`. A catalogue country
  without card text gets a product page with sample cards (wording held
  back) and no emergency number shown. `isReady()` is unchanged.
- **Buying several countries:** each country is its own cart line. On a
  product page you search and add other countries; the discount (2: 15%,
  3 or more: 25%) applies to everything and shows live. The cart is saved in
  the browser. Checkout is not connected yet.
- Flags come from the country-flag-icons package (files in `public/flags`).

## 2026-11-21: Cards are adapted to each country's cooking, not only its language

- Owner's direction: each card must speak to the waiter and chef in terms of
  that country's cooking styles and equipment (Thailand: shared wok, fresh
  oil, the mortar and pestle). The store now says so on the homepage, product
  pages, comparison chart, FAQ and story page.
- New cards must follow this; see `docs/translation-process.md`.

## 2026-11-21: The store shows its launch-day look ("launch preview")

- The owner wants the store written and shown as the finished business, not
  as today's state. `src/content/launch-preview.ts` switches the _display_:
  statuses read "Available", preview and draft notices are hidden, the buy
  button looks live, and the placeholder reviews section is hidden.
- It does not touch the card data or `isReady()`. Checkout, when built, must
  use `isReady()` so an unchecked card can't be sold.
- Reviews are hidden rather than invented. Card size (85.6 × 54 mm) and
  "printed sets leave within two working days" are our working assumptions.
- Set `NEXT_PUBLIC_LAUNCH_PREVIEW=off` to see the real state.

## 2026-11-21: Store footer and story page rebuilt against the reference stores

- **Footer:** a full-width dark band, a turning "Eat with confidence" stamp
  breaking the top edge, a playful sign-up headline ("Our emails are 100%
  peanut-free."), three link columns, and the name as wide as the page.
  Reason: next to Ghia, Great Jones, Graza and Allbirds, ours read as an
  afterthought (same colour as the page, 5 links, no mark).
- **Only real links.** No social icons, policies or contact pages until they
  exist. The link to the pixel variant is gone from the footer.
- **Story page:** a two-colour split opener with the cards from the trip, a
  numbered journey, coloured principle tiles. Reason: the stores' pages work
  through colour blocks and big images; ours was text in boxes.
- **Still missing: photography.** Their pages are mostly photos. Ours uses the
  cards as its only images until we have photos of Julia and the trip.

## 2026-11-21: Founder story on the homepage; no guarantee for now

**Decision:** The store tells Julia's story: allergic to peanuts her whole
life, she needed these cards on her honeymoon in Thailand and Japan. As on
every reference store, the homepage has only a short teaser (above the
reviews) and the full story has its own page in the main menu, with a
mission headline, a four-step journey, a signed note from Julia (Ghia
pattern), three named principles and a way back to the shop. We are not
offering a guarantee for now.
**Why:** A maker's story is the strongest trust section the reference stores
have that we lacked (e.g. Graza's "Made by people who take olives very
seriously"), and it's true. The owner doesn't want a guarantee at this stage.
**To confirm:** the details we filled in are listed in `src/content/story.ts`.

## 2026-11-21: Variant 2 uses Great Jones's palette, exactly

**Decision:** The store uses Great Jones's swatches, sampled from
greatjonesgoods.com: cream `#faeddf`, deep forest green `#0e5540`, mustard
`#ffc933`, black `#000000`, white `#ffffff` and light cream `#fffaf5`. Their
cobalt blue is left out. Allbirds's palette is kept as an exact alternative,
switched with `data-palette` on the store wrapper
(`src/app/(shop)/v2/layout.tsx`). Graza's palette has been removed: its
chartreuse evokes Graza's olive oil and isn't ours.
**Why:** Graza's chartreuse and light-green backgrounds felt too harsh for
an allergy-safety product. Great Jones is calmer: a deep, grounded green
that still says "safe / yes", with mustard only in small doses.
**How:** Colours are named for their job (page background, panel, button,
band, highlight, selected, tick, product backdrops), each with an "on-*"
text colour, so a palette is just a list of exact hex values.
**Check:** a browser audit of every painted colour on /v2, /v2/thailand and
/v2/japan (desktop and phone) finds only each palette's own swatches, and
axe-core finds no accessibility violations, for all three palettes.
**History:** Graza's palette was used first (and before that, a mix with
colours of our own); the owner found the green too harsh.

## 2026-11-21: Two design variants side by side

**Decision:** Keep the pixel-art site (variant 1, at `/`) and add a
Shopify-style store (variant 2, at `/v2`), built from patterns in successful
Shopify stores (see [research](research/2026-11-21-shopify-store-patterns.md)).
Both share the same content (cards, pricing, FAQ) and live in separate route
groups, `src/app/(pixel)` and `src/app/(shop)`, each with its own layout.
**Why:** To compare a distinctive brand-led site with a conventional,
conversion-focused store before choosing.
**Revisit:** Once one is chosen, delete the other route group and its
components (`components/pixel/*` and the pixel components, or `components/shop/*`).

## 2026-11-21: Pixel text uses grid-aligned fonts at fixed sizes

**Decision:** Replace Pixelify Sans with Jersey 15 (headings, 27px or 54px)
and Tiny5 (small labels, 16px or 24px), with whole-pixel line heights and no
faked bold.
**Why:** Pixelify Sans isn't drawn on a pixel grid, so it renders blurry at
any size. Grid fonts are only sharp at multiples of their grid.

## 2026-11-21: No invented social proof

**Decision:** Until there are real reviews, product pages say "No reviews
yet" and review sections show clearly labelled placeholders.
**Why:** Fake reviews mislead people about a safety product (and break
consumer-protection rules).

## 2026-11-20: Value prop is confirmation; pixel-art identity

**Decision:** Lead with "eat abroad with confidence": the kitchen confirms
yes or no, so you know you can eat. The site uses a pixel-art identity:
pixel fonts and frames, a looping hero scene that acts out the value prop
(show the card, the chef answers ✓, the food arrives), waving pixel flags, and
small looping animations. Animations rest on their final frame when the visitor
prefers reduced motion.
**Why:** The first design looked generic and AI-made, and led with translation
instead of confirmation. A distinct, playful identity is memorable and makes an
anxious topic feel approachable.
**Note:** The site says staff answer yes or no. The redesigned cards need an
answer section built for that (see roadmap).

## 2026-11-20: Two cards per destination, local language front, English back

**Decision:** We sell a chef card and an emergency card for each destination
country. The front is in the local language (plus an optional short note for
kitchen staff in a second language, e.g. Burmese in Thailand); the back is English.
Content is organised by destination, not by language.
**Why:** This is the owner's existing card design. Destination is the right unit
because the emergency number depends on the country, and one country can need
more than one language.

## 2026-11-20: English backs are generated; the build checks emergency numbers

**Decision:** The English backs come from one source, with the emergency number
filled in per destination. The build fails if a front's emergency card doesn't
contain the destination's number, or a chef card is missing bullet points.
**Why:** The owner's Japan emergency card had Thailand's number (1669) on its
English back, a copy-paste error that could cost time in an emergency. Generating
the backs and checking the fronts prevents that class of mistake.

## 2026-11-20: Card text is data, and translations must be reviewed

**Decision:** All card wording lives in `src/content/cards/`. Each translation
records the English version it came from and its review status (reviewer and
date). Only reviewed, up-to-date translations show as available.
**Why:** The cards are safety-critical and will be reused in many formats (web,
PDF, Etsy, wallet passes). One source avoids versions drifting apart, and the
code stops an unreviewed card from going live by accident.

## 2026-11-20: Build inside the hiking-games repo, in a self-contained folder

**Decision:** Develop in `hiking-games/peanutallergycards/` on a branch, with its
own `package.json`. Nothing outside the folder is imported.
**Why:** No new repo could be created from the working session. A self-contained
folder can be split into its own repo later with history (`git subtree split`).
**Revisit:** As soon as a dedicated repo exists.

## 2026-11-20: Japanese first

**Decision:** Japanese is the launch language; then Chinese, Spanish, Thai, Italian.
**Why:** "japanese" is Google's top autocomplete after "peanut allergy card",
and Japan leads peanut-allergy destination searches on Google Trends.

## 2026-11-20: Website plus Etsy; no native app yet

**Decision:** Launch the website and Etsy (digital downloads first). Defer the app.
**Why:** The website catches search traffic; Etsy brings its own buyers. An app
costs $99/year plus review and maintenance overhead, and the category leader's
app has only about 32 App Store ratings. Wallet passes and an installable website cover most
of an app's value.
**Revisit:** If customers ask for an app, or wallet passes prove popular.

## 2026-11-20: Free card plus one-off paid extras, no subscription

**Decision:** A free card per language; paid custom cards and bundles at one-off prices.
**Why:** People search for "free" allergy cards; the leading competitor's
subscription pricing draws complaints.

## 2026-11-20: Peanut-first positioning

**Decision:** Specialise in peanut (tree nuts likely later) rather than all allergens.
**Why:** It matches the domain, gives depth competitors lack (peanut oil,
groundnut and satay naming, cross-contact), and suits a small side business.
