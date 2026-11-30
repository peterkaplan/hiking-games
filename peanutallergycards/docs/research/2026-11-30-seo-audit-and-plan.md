# SEO audit and plan

_Researched 2026-11-30, one week after the domain was created._

How each part was done, so the limits are clear:

- **Part 1 (the live site):** fetched with `curl` from the coding session:
  `peanutallergycards.com`, `www.peanutallergycards.com` and the
  `workers.dev` test address. Tags were read out of the HTML that came back.
- **Crawl log:** Cloudflare's request log for the domain, 23 to 30 November,
  filtered to requests whose user-agent says Googlebot or bingbot. The
  user-agent is what the visitor claims to be; it was not verified. Read
  through the Cloudflare connector early in the session (read-only), along
  with a few domain settings; the connector was not used after that.
- **Part 2 (who ranks):** the session's web search tool, US results,
  23 searches. It is **not Google's own results page**. Read "who is in the
  top results" as a good indication, not a ranking position.
- **Not available:** Search Console itself, Google's real results, any
  backlink tool, Keyword Planner. See "Could not check" at the end.

## Summary

- **Nothing technical is stopping Google.** All 13 pages return 200 with the
  right canonical address, no `noindex`, one `h1`, working share images and
  structured data that parses. `robots.txt` lets crawlers in. The test
  address is `noindex`. A nonsense address returns a real 404.
- **The low numbers are the site's age, not a fault.** The domain was created
  on 23 November and search engines were let in on the 25th. Googlebot has
  fetched 10 of the 13 pages, once each, at about one or two pages a day. The
  two guides were first fetched on 29 November. Three pages have never been
  fetched.
- **Three impressions mean one thing:** Google has indexed the site and
  already tries it for our best phrase ("japanese peanut allergy card").
  They say nothing about demand or how high we can rank.
- **We appear in none of the 23 searches**, which is expected at one week.
- **Who ranks today:** for "japanese peanut allergy card" and "thai peanut
  allergy card" there is no shop page with that exact product. The results
  are airline pages, charity PDFs, an older blog of free printables, and
  forum threads. Those are the phrases we can win. The broad phrases
  ("allergy translation cards", "food allergy cards for travel") belong to
  Allergy UK, FARE, Allergy & Anaphylaxis Australia and Equal Eats.
- **The biggest levers are not technical.** A native-speaker check unlocks
  most of the plan: a Japanese chef card on the Japan page (it has none), a
  free card (free printables win every "free" search), "how to say" pages
  and Etsy. The owner answering in the forum threads that already rank is
  the cheapest way to get the first visitors and links.

## Part 1: the live site

### robots.txt and sitemap

| Check                         | Evidence                                                                                                                                       | Verdict      |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `robots.txt` exists           | 200, `text/plain`. `User-Agent: *`, `Allow: /`, `Disallow: /cart`, `/admin`, `/api`, and `Sitemap: https://peanutallergycards.com/sitemap.xml` | Fine         |
| `sitemap.xml` exists          | 200, `application/xml`, 13 addresses                                                                                                           | Fine         |
| Sitemap lists every real page | The build has 13 pages plus `/cart` and the not-found page; the sitemap has exactly the 13                                                     | Fine         |
| Only canonical addresses      | Each `<loc>` equals that page's `rel=canonical`, on the apex domain, https, no trailing slash                                                  | Fine         |
| `lastmod`                     | Every page says `2026-11-28T16:40:15.263Z`: the moment of the build, not when the page changed (`src/app/sitemap.ts` uses `new Date()`)        | Worth fixing |
| `/cart`                       | Blocked in `robots.txt` **and** carries `<meta name="robots" content="noindex">`, and every page's header links to it                          | Worth fixing |

On `lastmod`: Google's guidance is that it uses the date only when it proves
accurate. Dates that all move together on every deploy teach it to ignore
them, so the sitemap can't tell it which page is new. The guides already
carry real `published` and `updated` dates; use those.

On `/cart`: a crawler that obeys `robots.txt` never opens the page, so it
never sees the `noindex`. Because every page links to it, Google can list the
bare address anyway ("Indexed, though blocked by robots.txt" in Search
Console). Take `/cart` out of `Disallow` and keep the `noindex`.

### Every page in the sitemap

All 13 returned **200**, `lang="en"`, exactly one `h1`, **no** `meta robots`
and **no** `X-Robots-Tag`, and a canonical equal to their own address. Every
`og:image` is a 1200 × 630 JPEG that returns 200 (`/share.jpg`; the Tokyo
page uses `/share-tokyo.jpg`). Every JSON-LD block parses.

"(+ site name)" in the title column means the title ends with the site name
after a bar.

| Page                             | Title (characters)                                               | Description length | h1                                                                                      | og:title                                  | JSON-LD                              |
| -------------------------------- | ---------------------------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------ |
| `/`                              | Peanut Allergy Translation Cards for Restaurants Abroad (55)     | 153                | Peanut allergy cards for restaurants abroad: Eat in restaurants abroad with confidence. | Eat in restaurants abroad with confidence | Organization, WebSite, FAQPage (4)   |
| `/japanese-peanut-allergy-card`  | Japanese Peanut Allergy Card for Japan (+ site name) (61)        | 142                | Japanese Peanut Allergy Cards                                                           | Japanese Peanut Allergy Cards             | BreadcrumbList, FAQPage (7)          |
| `/thai-peanut-allergy-card`      | Thai Peanut Allergy Card for Thailand (+ site name) (60)         | 142                | Thai Peanut Allergy Cards                                                               | Thai Peanut Allergy Cards                 | BreadcrumbList, FAQPage (7)          |
| `/trip-pack`                     | The Trip Pack: Peanut Allergy Travel Cards, Save 15% (52)        | 141                | The Trip Pack                                                                           | The Trip Pack                             | BreadcrumbList, FAQPage (7)          |
| `/peanut-allergy-japan`          | Peanut Allergy in Japan: A Guide to Eating Out (46)              | 145                | Peanut allergy in Japan: a guide to eating out                                          | Same as title                             | Article, BreadcrumbList, FAQPage (6) |
| `/peanut-allergy-thailand`       | Peanut Allergy in Thailand: A Guide to Eating Out (49)           | 155                | Peanut allergy in Thailand: a guide to eating out                                       | Same as title                             | Article, BreadcrumbList, FAQPage (6) |
| `/peanut-free-restaurants-tokyo` | Best Peanut-Free Restaurants in Tokyo (+ site name) (60)         | 138                | The best peanut-free restaurants in Tokyo                                               | The best peanut-free restaurants in Tokyo | Article, BreadcrumbList, FAQPage (5) |
| `/how-to-use-a-chef-card`        | How to Use a Peanut Allergy Chef Card Abroad (44)                | 154                | How to use a peanut allergy chef card abroad                                            | Same as title                             | Article, BreadcrumbList, FAQPage (4) |
| `/equal-eats-alternative`        | Equal Eats Alternative for Peanut Allergy (2026 Comparison) (59) | 149                | Equal Eats Alternative for Peanut Allergy: Equal Eats vs Peanut Allergy Cards           | Same as title                             | Article, BreadcrumbList, FAQPage (9) |
| `/our-story`                     | Our story: made by Peter, for Julia (+ site name) (58)           | 145                | Made by Peter, for Julia. Now for you.                                                  | Our story                                 | None                                 |
| `/shipping`                      | Shipping and refunds (+ site name) (43)                          | 123                | Shipping and refunds                                                                    | Shipping and refunds                      | None                                 |
| `/privacy`                       | Privacy policy (+ site name) (37)                                | 105                | Privacy policy                                                                          | Privacy policy                            | None                                 |
| `/terms`                         | Terms of use (+ site name) (35)                                  | 119                | Terms of use                                                                            | Terms of use                              | None                                 |

Titles and descriptions are all different from each other and all within
the lengths Google shows. No Product data on the two card pages, by design
(none until a card is on sale). Small things seen:

- The Tokyo page's Article data names `/share.jpg` as its image; its share
  card uses `/share-tokyo.jpg`. Worth fixing, small.
- The guides' Article data gives the organisation as the author, and the
  pages show no byline. See plan item 8.
- FAQPage data is harmless but won't earn the expandable FAQ result: since
  2023 Google shows that only for government and health-authority sites
  (from memory, not re-read today). It still helps AI answers quote us.

### Duplicates and other ways in

| Variant                                                                                          | What came back                                                                                                                                                                                                                    | Verdict                                               |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `peanutallergycards.phkap96.workers.dev` (any page, `robots.txt`, images)                        | 200 with `X-Robots-Tag: noindex`; the page's canonical points to `https://peanutallergycards.com/...`                                                                                                                             | Fine                                                  |
| `https://www.peanutallergycards.com/...`                                                         | 301 to the same path on the apex domain; a query string is kept                                                                                                                                                                   | Fine                                                  |
| `http://`                                                                                        | Could not be fetched from the session (its network carries https only). The domain's "Always Use HTTPS" setting reads **on**, and the log shows Googlebot being answered 301 on the apex domain on 24 and 25 November, which fits | Fine (setting verified, redirect not seen first-hand) |
| `/thai-peanut-allergy-card/`                                                                     | 307 to `/thai-peanut-allergy-card`                                                                                                                                                                                                | Fine                                                  |
| `/thai-peanut-allergy-card.html`                                                                 | 307 to `/thai-peanut-allergy-card`                                                                                                                                                                                                | Fine                                                  |
| `/index.html`, `/index`                                                                          | 307 to `/`                                                                                                                                                                                                                        | Fine                                                  |
| `/thai-peanut-allergy-card?utm_source=x`                                                         | 200, canonical still the clean address                                                                                                                                                                                            | Fine                                                  |
| `/Thai-Peanut-Allergy-Card` (capitals)                                                           | 404                                                                                                                                                                                                                               | Fine                                                  |
| `/japan`, `/thailand` (old addresses)                                                            | 301 to the new card pages                                                                                                                                                                                                         | Fine                                                  |
| `/this-is-nonsense-xyz`                                                                          | **404** status, with the not-found page and `noindex`                                                                                                                                                                             | Fine                                                  |
| `/404`, `/_not-found`                                                                            | 200, with `noindex`                                                                                                                                                                                                               | Fine                                                  |
| `/admin/subscribers`, `/api/region`                                                              | 401 and 200, both `X-Robots-Tag: noindex`, both blocked in `robots.txt`                                                                                                                                                           | Fine                                                  |
| `/thai-peanut-allergy-card.txt`, `/index.txt` (two fetched; the build holds about 89 such files) | 200, `text/plain`, **no** `noindex`. These are Next.js page-data files, one set per page                                                                                                                                          | Worth fixing                                          |
| `/favicon.ico`                                                                                   | 404. The pages declare `/icon.svg` and `/apple-icon.png`, which do load. Googlebot-Image asked for `/favicon.ico` on 25 November and got the 404                                                                                  | Worth fixing                                          |

The 307s are Cloudflare's built-in behaviour for static files
(`html_handling: auto-trailing-slash`). A 307 is a "temporary" redirect, but
no link on the site uses those forms and the canonical tag settles it.

The `.txt` page-data files hold each page's text in a machine format. No
crawler has asked for one yet (none in the log), so this is tidying, not a
live problem: add `X-Robots-Tag: noindex` for them in `public/_headers`.

### Internal links

- **Every sitemap page is linked from the homepage and from the footer of
  every page.** No orphans. `/terms` and `/privacy` are footer-only, which is
  right for them.
- **Link text pointing at the two card pages is weak.** Of 18 links to
  `/japanese-peanut-allergy-card` across the site, 13 are the footer's
  "The Japan Set". The other five: two country tiles (on the homepage and
  the Thailand page) whose button reads "See the Japan cards →", and one
  each of "See the Japan cards →", "See the Japanese cards →" and "See the
  Japanese peanut allergy cards →". Thailand is the same: 13 of 17 are
  "The Thailand Set". The phrase we want to rank for is the link text once
  per country. Worth fixing.
- **Link text for the two guides is good:** "Peanut allergy in Japan" and
  "Peanut allergy in Thailand" in the footer (13 times each) and as the
  heading of the homepage card.
- The header has no link to a card page or a guide, only to sections of the
  homepage, "Our story", the trip pack and the cart. Fine for a 13-page
  site.
- The homepage tile for each country is one big link. On the live site its
  text is the card wording; after the waiting deploy (cards as pictures) it
  will be the picture descriptions plus "See the Japan cards →". Neither
  contains "peanut allergy card".

### What the crawl log shows (23 to 30 November, UTC)

Requests claiming to be Googlebot, pages only. The session's own test
requests on 30 November are left out.

| Page                             | First fetched | Times                        |
| -------------------------------- | ------------- | ---------------------------- |
| `/`                              | 25 Nov        | 9 (2 on 25 Nov, 7 on 26 Nov) |
| `/our-story`                     | 26 Nov        | 1                            |
| `/japanese-peanut-allergy-card`  | 26 Nov        | 1                            |
| `/privacy`                       | 26 Nov        | 1                            |
| `/thai-peanut-allergy-card`      | 26 Nov        | 1                            |
| `/how-to-use-a-chef-card`        | 26 Nov        | 1                            |
| `/trip-pack`                     | 28 Nov        | 1                            |
| `/shipping`                      | 28 Nov        | 1                            |
| `/peanut-allergy-japan`          | 29 Nov        | 1                            |
| `/peanut-allergy-thailand`       | 29 Nov        | 1                            |
| `/peanut-free-restaurants-tokyo` | Never         | 0                            |
| `/equal-eats-alternative`        | Never         | 0                            |
| `/terms`                         | Never         | 0                            |

- `sitemap.xml` was fetched twice (27 and 29 November); `robots.txt` daily.
- Bingbot fetched 11 pages in one visit on 27 November (everything that
  existed then). It read the sitemap on 30 November and has not yet fetched
  the two guides, which went up on the 28th.
- Every request got a 200 or the expected redirect. Nothing was refused.
- Cloudflare's bot blocking is off, AI crawlers are not blocked, and
  Cloudflare is not rewriting `robots.txt`. Requests sent from the session
  with the Googlebot, bingbot, GPTBot, ClaudeBot, PerplexityBot and
  Pinterest user-agents all got 200.

### What could slow indexing for a new domain

| Finding                            | Evidence                                                                                                                           | Verdict                                                                       |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Google is in no hurry              | After the homepage, nine other pages fetched in five days (26 to 30 November), once each; 3 pages never fetched                    | Normal for a new domain with no links pointing at it. Not fixable on the site |
| No links from other sites          | Not measurable here. The search tool found no page of ours for the query `peanutallergycards.com`, and no other site mentioning it | Inferred, not verified. The main brake                                        |
| `lastmod` is the build time        | Above                                                                                                                              | Worth fixing                                                                  |
| The live site is behind the repo   | Live sitemap says 28 November; two commits from 30 November (cards as pictures) are not deployed                                   | Deploy, with the fixes below                                                  |
| Bing isn't told about new pages    | No IndexNow key file; Bingbot found the sitemap two days after the guides went up                                                  | Worth fixing, small                                                           |
| Server speed, compression, caching | Pages answer in 0.2 to 0.6 s; Brotli is on (the heaviest page is 31 KB compressed); `ETag` works (a repeat request gets 304)       | Fine                                                                          |
| Content needs JavaScript?          | No. All text, links, FAQ answers and structured data are in the HTML as served                                                     | Fine                                                                          |

### Findings by flag

**Broken, fix now**

1. **The Japanese card page has no Japanese chef card.**
   `/japanese-peanut-allergy-card` is the page behind our only impressions.
   Its title promises a "Japanese peanut allergy card to hand your waiter".
   The page shows the emergency card in Japanese, but the chef card only in
   English, and that English text has the Thailand kitchen lines ("clean
   wok", "mortar and pestle"). It also says "Chef card: written for how
   Japan cooks". The repo confirms it: `card-pictures.ts` has no
   `chefFront` for Japan. This is content, not code, and it is the handoff's
   open item 7, waiting on the owner. Someone who searches that phrase and
   lands here does not find the thing they searched for.

2. **Two live lines say the cards are checked by native speakers**, on
   `/our-story` and `/equal-eats-alternative`. Both translations are
   drafts. Not a search problem, but it breaks a house rule on pages we are
   about to send people to. The exact lines are under "Noticed while
   reading the pages" below.

No purely technical finding rates "broken".

**Worth fixing** (all small, all in the codebase)

3. Link text to the card pages (footer and buttons).
4. Sitemap `lastmod`: real dates per page.
5. `/cart`: remove from `Disallow`, keep `noindex`.
6. `noindex` header for the `.txt` page-data files.
7. A `favicon.ico`.
8. Tokyo Article image; a byline on the guides.
9. Tell Bing about new pages (IndexNow).

**Fine**

Status codes, canonicals, `robots.txt`, the sitemap's contents, www and
https redirects, trailing-slash and `.html` variants, the 404, the test
address, titles, descriptions, headings, share images, structured data,
speed, crawler access.

### Noticed while reading the pages (not SEO, but it is what a searcher lands on)

- **Two live lines present the cards as already checked**, while both
  translations are drafts. `/our-story`: "Those same cards, checked by
  native speakers, for wherever you're eating next"
  (`src/content/story.ts`, line 69). `/equal-eats-alternative`, in its FAQ:
  "A card checked by a native speaker says the same thing every time"
  (`src/content/equal-eats.ts`, line 275). These break the rule that a
  draft is never presented as checked. Fix before sending more people to
  the site.
- Four more places say it as a promise about the future: "a native speaker
  checks every card word by word before it goes on sale" (both card pages,
  the trip pack), "before we sell it" (the terms), and the Equal Eats
  comparison table. That wording is true as written, but it sits beside an
  "Available" badge and an "Add to cart" button. The owner's call.
- The Tokyo page's search description doesn't carry the "not peanut-free
  kitchens" notice; its share description does. Under a title that says
  "Best Peanut-Free Restaurants", the search description is where the
  notice matters most.
- The Equal Eats page's description ends "Peanut sets from $8". The prices
  are still placeholders and checkout isn't connected.
- Checkout not being connected also means a search visitor can't buy yet.
  Today the only thing a visit can turn into is an email sign-up.

## Part 2: who ranks

Results are listed in the order the search tool returned them. "Us" is
whether any page of peanutallergycards.com appeared: it never did.

### Card searches

| Search                                           | Top results                                                                                                                                                                          | Kind of page                                                | Us  | Can a new site win it?                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | --- | ------------------------------------------------------------------------------------ |
| japanese peanut allergy card                     | ANA (airline allergy page), FARE Japan PDF, Kokoro Care blog, Just Hungry printable cards, Gunma Prefecture PDFs, japan-dev blog, Tokyo Weekender                                    | Airline, charity PDF, shop blog, free printable, government | No  | **Yes.** No page is about a Japanese peanut card as such                             |
| thai peanut allergy card                         | InsureandGo (insurer blog), asq.in.th (Q&A), Chiang Rai Times, Kids With Food Allergies PDF, a Gumroad guide with a bonus card, Fodor's forum, Southeast Asia Backpacker, MetaFilter | Insurer blog, forum, charity PDF, one paid guide            | No  | **Yes.** Same gap                                                                    |
| peanut allergy card thailand etsy printable thai | Etsy (Equal Eats listing, $9.99), Desertcart, Gumroad (two sellers), Hotmart, SmarterTravel, Fodor's                                                                                 | Marketplace listings                                        | No  | Not as a website. On Etsy, yes                                                       |
| peanut allergy translation card                  | Lifehacker AU, MedicAlert UK and Allergy UK, Zazzle store, an App Store app, GeekDad (2013), Allergy & Anaphylaxis Australia                                                         | Charity shop, marketplace, old articles                     | No  | Slowly. The only broad phrase with "peanut" in it, and nobody serves it well         |
| allergy translation cards                        | Allergy UK and MedicAlert UK, Allergy & Anaphylaxis Australia, Equal Eats (App Store), SBS, Cool Tools on SelectWisely, Healthline, an NHS trust                                     | Charity, market leader, big publishers                      | No  | No. Locked up                                                                        |
| food allergy cards for travel                    | Allergy UK, FARE, Lifehacker, Thrifty Traveler, SmarterTravel, MedicAlert UK, Frommer's, a state health site                                                                         | Charity, big publishers                                     | No  | No. Locked up                                                                        |
| peanut allergy chef card                         | AAFA guide, Neocate, FARE PDFs, Kids With Food Allergies, Allergy & Asthma Network, AchooAllergy                                                                                     | Charity and free PDFs                                       | No  | No. Free charity PDFs own it                                                         |
| free printable allergy card japanese             | Just Hungry (free PDFs), FARE PDF, two App Store apps, a hobbyist's GitHub page, Tokyo Metropolitan Government leaflet, Allergy & Anaphylaxis Australia                              | Free printables, apps, government                           | No  | **Only with a free card.** A hobby page ranks, so the bar is "be free", not "be big" |
| equal eats alternative                           | Nothing relevant (other companies with "equal" or "eats" in the name, the App Store listing)                                                                                         | None                                                        | No  | Yes, but almost nobody searches it. Our page is enough; don't invest more            |

### Destination and "how to say" searches

| Search                                      | Top results                                                                                                                                            | Kind of page                                      | Us  | Can a new site win it?                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- | --- | ---------------------------------------------------------------------------------------- |
| peanut allergy japan travel                 | NZ Herald Q&A, ANA (11 regional copies), JAL, Cover-More (insurer)                                                                                     | Airline, news, insurer blog                       | No  | Partly. The results are about flights; eating out is barely covered                      |
| is Japan safe for peanut allergy reddit     | NZ Herald, Tokyo Cheapo community thread, Mumsnet, Unseen Japan, Fodor's forum, a FAACT podcast, Going, Live Japan, Booking.com                        | Forums, news, travel sites                        | No  | Partly. Forum threads rank, so a sourced first-hand guide can                            |
| do japanese restaurants use peanut oil      | The Takeout (two articles), a cookbook extract, Wikipedia, restaurant trade press, Just One Cookbook                                                   | Food media and recipes; none answers the question | No  | **Yes.** Nobody answers it directly; our Japan guide already does in one FAQ line        |
| peanut free restaurants tokyo               | Spokin (about 10 pages), Universal Studios Japan allergy PDF, The Tokyo Chapter (a personal blog), byFood, Time Out                                    | Review community, one personal blog               | No  | Hard. Spokin owns it, though one personal first-hand blog does rank                      |
| can I bring an EpiPen to Japan              | FARE PDF, ANA (7 copies), Japan's health ministry, five Japanese embassy pages, MIT                                                                    | Government, airline                               | No  | No. Link to the embassy, as the guide does                                               |
| peanut allergy thailand travel              | InsureandGo, Fodor's forum (twice), HuffPost UK, Intrepid, Southeast Asia Backpacker, Cover-More, Wendy Wu Tours, Spokin, Matador, MetaFilter, Mumsnet | Insurer and tour-company blogs, forums            | No  | Partly. Crowded, but with thin, old pages                                                |
| is thai food safe for peanut allergy        | InsureandGo, Fodor's forum, Good Morning America, FoodNavigator, FARE alert, Spokin, Food Allergy Canada, Southeast Asia Backpacker                    | Mixed                                             | No  | Partly                                                                                   |
| which Thai dishes contain peanuts           | Takeaway.com food wiki, a Thai recipe glossary, Wikipedia (massaman), recipe sites                                                                     | Recipes; no list written for allergy              | No  | **Yes.** Our Thailand guide has the list as one section; nobody has it as a page         |
| how to say peanut allergy in japanese       | Real Estate Tokyo label guide, Kanpai Japan, Tangorin dictionary, Kokoro Care, Tokyo Cheapo thread, Speechling, Memrise, noun.town                     | Dictionaries, language apps, expat guides         | No  | **Yes**, once a native speaker has checked the phrases                                   |
| how to say I am allergic to peanuts in Thai | ThaiPod101 lesson (three copies), Hot Thai Kitchen, Fodor's, MetaFilter, InsureandGo, a page about Chinese                                             | One good lesson, then filler                      | No  | **Yes**, same condition. A Chinese page ranking for a Thai question shows how thin it is |

### Dish searches

| Search                           | Top results                                                                                                                | Kind of page       | Us  | Can a new site win it?                                                                |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------ | --- | ------------------------------------------------------------------------------------- |
| does pad thai have peanuts       | Cuisine at Home, I Am a Food Blog, Ricardo, Wikipedia, Celebrity Cruises, Nut Free Wok, RecipeTin Eats                     | Recipe sites       | No  | No, and the answer shows in the results without a click                               |
| does massaman curry have peanuts | Recipe sites, Wikipedia, Cook's Illustrated                                                                                | Recipe sites       | No  | No                                                                                    |
| does ramen have peanuts          | Two pages from a low-quality answer-farm site, then peanut ramen recipes (PETA, Betty Crocker, Tasty), packet-noodle pages | Filler and recipes | No  | **Yes.** The top result is filler; nobody writes it for someone eating ramen in Japan |

### Patterns

1. **Exact card phrases are open.** For "japanese peanut allergy card" and
   "thai peanut allergy card" no result is a product page for that card.
   Equal Eats does not appear for either on its own site. A page that is
   exactly about the thing, with the real card on it, has no direct rival.
   These are also the smallest searches (the earlier demand research puts
   them at tens to a few hundred a month each, as an estimate).
2. **Broad card phrases are closed.** Charities (Allergy UK, FARE, Allergy &
   Anaphylaxis Australia, AAFA) and Equal Eats hold them, and they are about
   every allergy, not peanuts. Don't spend effort here this year.
3. **"Free" decides the printable searches.** Every result for a free
   Japanese card is free, down to one person's GitHub page. Without a free
   card we are not in that search at all.
4. **Marketplaces rank where our domain can't yet.** Etsy and Gumroad
   listings are the shop-type results for country card searches.
5. **Forums rank for the worried-traveller questions:** Fodor's, Tokyo
   Cheapo's community, Mumsnet, MetaFilter. Those threads are where the
   people we want are reading, and where a helpful first-hand answer gets
   seen.
6. **"How to say" is served by dictionaries**, which give the word but not
   what to say to a waiter. One page per language, tied to the card, fits a
   gap.
7. **Dish questions split.** Famous dishes belong to recipe sites.
   Questions asked from the traveller's side ("does ramen have peanuts",
   "which Thai dishes contain peanuts", "do Japanese restaurants use peanut
   oil") have no good answer.
8. **Japan's results are thinner than Thailand's** for the travel
   questions: airline pages fill the space. That matches the demand research
   (Japan first).

## Part 3: the plan

Ranked by impact for the effort, most first. "Owner" means it can't be done
from the codebase alone.

### In the codebase

| #   | What, exactly                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Searches it targets                                                                                                   | Why we can win                                                                                                                                                                                                                     | Effort | Needs the owner?                                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | **Say the phrase in the links.** Footer: "The Japan Set" becomes "Japanese peanut allergy card", "The Thailand Set" becomes "Thai peanut allergy card". Homepage tile button and the guides' buttons: "See the Japanese peanut allergy cards →" (already used once).                                                                                                                                                                                                                                | japanese / thai peanut allergy card                                                                                   | Only 1 of the 18 links to the Japan page, and 1 of 17 to Thailand's, contains the phrase. A new site has no outside links, so its own link text is most of what tells Google what a page is                                        | Small  | No (a voice choice the owner may want to see)                                                                                                          |
| 2   | **One deploy with the small fixes**, then ask Google for the pages it hasn't fetched. Real `lastmod` per page; `/cart` out of `Disallow`; `noindex` on the `.txt` page-data files; `favicon.ico`; Tokyo Article image. Then in Search Console, "Request indexing" for `/peanut-free-restaurants-tokyo`, `/equal-eats-alternative`, `/peanut-allergy-japan`, `/peanut-allergy-thailand`.                                                                                                             | All                                                                                                                   | Three pages have never been fetched and the guides only once. Saves days, not more                                                                                                                                                 | Small  | Yes, 10 minutes in Search Console                                                                                                                      |
| 3   | **A Japanese chef card on `/japanese-peanut-allergy-card`**, with English kitchen lines that suit Japan. Until then, stop the page saying "written for how Japan cooks".                                                                                                                                                                                                                                                                                                                            | japanese peanut allergy card (our only impressions so far)                                                            | The page for our best phrase doesn't show the card the phrase asks for                                                                                                                                                             | Medium | Yes: the owner's answer on which wording (asked twice), then a native-speaker check                                                                    |
| 4   | **A free card.** For example the emergency card for each country as a free print-and-phone download, at `/free-japanese-peanut-allergy-card` and `/free-thai-peanut-allergy-card`, with the paid set beside it.                                                                                                                                                                                                                                                                                     | allergy translation card free, free japanese, free printable allergy card japanese                                    | Every result is free, and they are an older blog (Just Hungry), general (FARE's fill-in PDF) or a hobby page. It is also the one thing forums and resource pages will link to; they don't link to shops                            | Medium | Yes: a business decision (the first strategy planned it; it was later parked), and the card must be checked first                                      |
| 5   | **Three pages for questions nobody answers.** (a) `/thai-dishes-with-peanuts`: "Thai dishes that usually contain peanuts", a dozen dishes, where the peanut is in each (topping, sauce, paste), a source per dish. (b) `/does-ramen-have-peanuts`: "Does ramen have peanuts? What to ask in Japan": the styles where peanut or peanut paste is commonly used (tantanmen), toppings, and the question to ask. (c) Grow the Japan guide's one-line answer on peanut oil into its own sourced section. | which thai dishes contain peanuts; does ramen have peanuts; do japanese restaurants use peanut oil                    | Results are recipe sites and filler; none is written for someone ordering abroad                                                                                                                                                   | Medium | Dish names in Thai and Japanese need the native check. House rules hold: say where peanuts are commonly found, with sources; never that a dish is safe |
| 6   | **"How to say" pages**: `/how-to-say-peanut-allergy-in-japanese` and `/how-to-say-peanut-allergy-in-thai`. The word, the sentence, how it sounds, when a spoken sentence isn't enough, link to the card.                                                                                                                                                                                                                                                                                            | how to say peanut allergy in japanese; i have peanut allergy in japanese; how to say i am allergic to peanuts in thai | Dictionaries and one language lesson rank; a page about Chinese ranks for the Thai question                                                                                                                                        | Medium | Yes: every phrase checked by a native speaker before it goes up                                                                                        |
| 7   | **Tell Bing when pages change** (IndexNow: a key file in `public/` and one request after each deploy), and submit the sitemap in Bing Webmaster Tools if it isn't already.                                                                                                                                                                                                                                                                                                                          | All, on Bing and the search tools built on Bing                                                                       | Bingbot took two days to notice the guides                                                                                                                                                                                         | Small  | Sitemap submission needs the owner's login                                                                                                             |
| 8   | **Deepen the two guides.** A first-hand Thailand section to match Japan's "Where we ate"; the source linked beside each claim instead of only at the bottom; a visible "by" line and date linking to Our story; a photo of the card in use.                                                                                                                                                                                                                                                         | peanut allergy japan / thailand, is japan / thailand safe                                                             | The pages that rank from small sites (The Tokyo Chapter, Southeast Asia Backpacker) rank on first-hand detail. Ours run to about 1,000 words (Japan) and 870 (Thailand), FAQ included, and only Japan's has anything from the trip | Medium | Yes for the Thailand details and photos                                                                                                                |

Not worth doing: more work on the Equal Eats page (no demand), pages for
"does pad thai have peanuts" or "massaman" (recipe sites own them; keep
those dishes inside the Thai dishes page), chasing "allergy translation
cards". And do **not** switch on the 100-country catalogue for search: a
hundred near-identical pages with no real card behind them is the pattern
Google demotes, and it would break the rule that only ready cards are
offered.

### Off the site

| #   | What, exactly                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Searches it targets                                                    | Why it works                                                                                                                                                                      | Effort          | Needs the owner?                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------ |
| A   | **Answer where people are already asking.** Threads that rank today: Fodor's "Peanut allergy should I travel to Thailand?" and "NUANCED food allergy cards in Thai?", Tokyo Cheapo community "Anaphylaxis to peanuts in Japan", Mumsnet's Thailand and Japan allergy threads; plus Reddit's Japan travel and food allergy communities (the demand research found people add "reddit" to these searches). A real answer from the trip, linking the free guide, not the shop. | peanut allergy japan / thailand, and the "reddit" versions             | Forum threads are in the results for every destination question. This is the quickest route to first visitors and first mentions, which is what makes Google come back more often | Small each      | Yes: the owners' own accounts and voice; each community's self-promotion rules |
| B   | **A native-speaker check of the Japanese and Thai** (cards, the "say peanut" words, dish names). Not an SEO task, but it unlocks items 3, 4, 5, 6 and C, and makes the "checked" line true.                                                                                                                                                                                                                                                                                 | Everything above                                                       | Four of the plan's biggest items wait on it                                                                                                                                       | Medium          | Yes                                                                            |
| C   | **Etsy listings**, one digital download per country.                                                                                                                                                                                                                                                                                                                                                                                                                        | thai / japanese peanut allergy card + printable, and Etsy's own search | Marketplace listings are the shop results for these searches today (Equal Eats' Thai listing at $9.99; two Gumroad sellers). Etsy can rank this month; our domain can't           | Medium to large | Yes: the account, the product files, and B first                               |
| D   | **Ask to be listed** on pages that already rank and list resources: Southeast Asia Backpacker's peanut allergy page, SmarterTravel's resources page, The Tokyo Chapter's "Japan with severe food allergies". Offer the free guide, or the free card once it exists.                                                                                                                                                                                                         | peanut allergy japan / thailand                                        | These pages link out to cards and guides. Expect most not to answer                                                                                                               | Small           | Yes: sent from hello@                                                          |
| E   | **Pinterest.** No Pinterest page appeared in any of the 23 searches, so there's no evidence for it here. Try it only once the free card exists (a card picture is what gets pinned).                                                                                                                                                                                                                                                                                        | free printable allergy card                                            | Untested                                                                                                                                                                          | Small           | Yes                                                                            |

### One order for all of it

1. Link text (1).
2. The deploy with the small fixes, and Request indexing (2).
3. The owner answers in the threads that rank (A).
4. The native-speaker check (B).
5. A Japanese chef card on the Japan page (3).
6. A free card (4).
7. The three question pages, then the "how to say" pages (5, 6).
8. Etsy (C).

Then Bing (7), deeper guides (8), outreach (D), Pinterest (E).

## What three impressions do and don't tell us

**They do tell us:**

- Google has the site in its index, and nothing is blocking it.
- It already shows a page of ours for "japanese peanut allergy card", the
  exact phrase the Japan page was built for.

**They don't tell us:**

- How many people search these phrases. Three is too few to count anything.
- How high we can rank. A new page's position moves around for weeks.
- Whether the content is good enough.
- Anything about the guides. Search Console runs about two days behind, so
  today's report covers roughly 25 to 28 November. Google first fetched the
  guides on the 29th.

Worth a look in Search Console now: the Pages report (how many of the 13
are indexed, and whether any say "Discovered, currently not indexed" or
"Indexed, though blocked by robots.txt"), and the average position on those
three impressions.

## What a one-week-old domain can expect

These are judgements from how new sites usually go, not measurements.

- **Next two weeks:** all 13 pages fetched and most indexed. Impressions in
  the tens a week, mostly the card phrases. Clicks: none to a handful.
- **One to three months:** the two card pages can reach the first or second
  page for their exact phrases, because nothing else is an exact match
  (seen in the search tool, not confirmed in Google). The guides pick up
  long questions ("do japanese restaurants use peanut oil") before the
  short ones ("peanut allergy japan").
- **Three to six months:** the short destination phrases, if other sites
  have linked to the guides by then. Without links, probably not.
- **"100 times better"** than three impressions is 300, and simply being
  indexed for a month should pass that. It won't feel like success, because
  the card phrases are small: even first place for "japanese peanut allergy
  card" is probably tens of visits a month. More than that has to come from
  the question pages, the free card, Etsy and the forums.
- Sales can't follow until checkout works and the cards are checked.

## Could not check, and why

| What                                                          | Why not                                                                                              |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Which pages Google has indexed, and our position              | No access to Search Console; the search tool is not Google                                           |
| Google's real results pages                                   | `google.com` is not reachable from the session; the search tool's order is its own                   |
| The `http://` redirect, first-hand                            | The session's network carries https only. The setting reads on, and the log fits                     |
| Links from other sites                                        | No backlink tool                                                                                     |
| Real search volumes                                           | Keyword Planner needs the owner's Google account; the table in the search-demand note is still empty |
| How Google renders the pages; the Rich Results test           | Google's testing tools are not reachable. The raw HTML has all the content, so the risk is low       |
| Phone speed scores (Lighthouse, Core Web Vitals)              | Not run this time. The 23 November run scored 90 to 100 for speed and 100 for SEO                    |
| Whether Cloudflare "Crawler Hints" is on                      | The setting isn't exposed where the session could read it                                            |
| Whether the sitemap is submitted in Bing Webmaster Tools      | Needs the owner's login                                                                              |
| Whether the Googlebot and bingbot requests were the real bots | The log gives the user-agent only                                                                    |

## What it means for us

- Stop looking for a technical fault. There isn't one; the site is a week
  old with no links to it.
- The one thing to fix first is on the Japan page, and it's the card, not
  the code.
- Put the effort where nobody is: the exact card phrases, the free card,
  and the questions asked from a restaurant table. Leave the broad phrases
  to the charities.
- The native-speaker check is the bottleneck for the plan, not only for the
  product.
- Check Search Console again around 14 December. By then every page should
  have been fetched, and the numbers will mean something.

## Sources

Live site: `https://peanutallergycards.com/robots.txt`, `/sitemap.xml` and
the 13 pages in it, fetched 2026-11-30 about 15:35 UTC.

Pages that appeared in the searches and are named above:

- Just Hungry, printable cards for Japan: <https://justhungry.com/japan-dining-out-cards>
- FARE, Traveling to Japan With Food Allergies (PDF): <https://www.foodallergy.org/media/640/download>
- FARE chef cards: <https://www.foodallergy.org/resources/food-allergy-chef-cards>
- ANA, customers with allergies: <https://www.ana.co.jp/en/us/travel-information/customers-with-disabilities/food-allergies/>
- Kokoro Care Packages, common food allergens in Japan: <https://kokorocares.com/blogs/blog/common-food-allergens-in-japan-and-how-to-spot-them>
- Tokyo Metropolitan Government, allergy leaflet: <https://www.hokeniryo1.metro.tokyo.lg.jp/shokuhin/eng/allergy/leaflet.html>
- A hobbyist's free Japan allergy card page: <https://masa-happyhobby.github.io/05-AllergyCardJapan/>
- Tokyo Cheapo community, anaphylaxis to peanuts in Japan: <https://community.tokyocheapo.com/t/anaphylaxis-to-peanuts-in-japan/556>
- NZ Herald, travelling with a peanut allergy in Japan: <https://nzherald.co.nz/travel/ask-away-travelling-with-a-peanut-allergy-in-japan/HESLY5KXRT6PKAFTACSX4LZFIY>
- The Tokyo Chapter, Japan with severe food allergies: <https://www.thetokyochapter.com/japan-with-severe-food-allergies/>
- Spokin, allergy-friendly Tokyo travel guide: <https://www.spokin.com/allergy-friendly-tokyo-travel-guide>
- Tangorin, how to say peanut in Japanese: <https://tangorin.com/how-to-say-in-japanese/peanut>
- Speechling, "I'm allergic" in Japanese: <https://speechling.com/how-to/how-to-say-im-allergic-in-japanese-1457>
- ThaiPod101, survival phrases: allergies: <https://www.thaipod101.com/lesson/survival-phrases-50-allergies>
- Hot Thai Kitchen, Thai language for food: <https://hot-thai-kitchen.com/thai-language-3-food>
- InsureandGo, travelling Thailand with allergies: <https://insureandgo.com.au/travel-hub/travelling-thailand-with-allergies/>
- Southeast Asia Backpacker, peanut allergy in Asia: <https://southeastasiabackpacker.com/peanut-allergy-asia/>
- Fodor's forum, peanut allergy and Thailand: <https://www.fodors.com/community/asia/peanut-allergy-should-i-travel-to-thailand-735689/>
- Fodor's forum, food allergy cards in Thai: <https://www.fodors.com/community/asia/nuanced-food-allergy-cards-in-thai-1152826-print/>
- Mumsnet, food in Thailand: <https://www.mumsnet.com/talk/holidays/5424647-will-i-be-ok-for-food-in-thailand>
- MetaFilter, avoiding anaphylaxis in Thailand: <https://ask.metafilter.com/206580/Avoiding-anaphylaxis-in-Thailand>
- Gumroad, How to Survive Thailand With a Peanut Allergy: <https://andrewelsass.gumroad.com/l/iGEIr>
- Etsy, an Equal Eats listing: <https://www.etsy.com/listing/1290924419>
- Allergy UK translation cards: <https://www.allergyuk.org/news/translation-cards/>
- MedicAlert UK, allergy card for travel: <https://www.medicalert.org.uk/allergy-card-for-travel>
- Allergy & Anaphylaxis Australia, translated chef cards: <https://allergyfacts.org.au/resources/downloads/translated-chef-cards>
- Equal Eats on the App Store: <https://apps.apple.com/us/app/-/id1574293110>
- AAFA, Managing Peanut Allergy & Chef Cards: <https://secure.aafa.org/np/clients/aafa/product.jsp?product=46>
- SmarterTravel, resources for travellers with allergies: <https://smartertravel.com/resources-for-international-travelers-with-allergies>
- Wikipedia, massaman curry: <https://en.wikipedia.org/wiki/Massaman_curry>
- Nut Free Wok, peanut-free pad thai: <https://nutfreewok.com/peanut-free-pad-thai/>
- The Takeout, oil for tempura: <https://thetakeout.com/1721135/best-oil-to-fry-tempura>
- Embassy of Japan (Miami), bringing medication: <https://www.miami.us.emb-japan.go.jp/itpr_en/medication.html>

Earlier notes this builds on:
[search demand](2026-11-20-search-demand.md),
[competitive landscape](2026-11-20-competitive-landscape.md),
[peanut guides research](2026-11-28-peanut-guides-japan-thailand.md).

## Method

- Pages: `curl` with response headers saved; tags read with a short Python
  HTML parser; every `application/ld+json` block passed through a JSON
  parser.
- Variants: one `curl` per address, recording the status, `Location` and
  `X-Robots-Tag`.
- Links: every `<a href>` on the 13 pages, grouped by target and by whether
  it sits in the header, the main content or the footer.
- Crawl log: Cloudflare's analytics for the domain, one day at a time,
  user-agent containing "Googlebot" or "bingbot", script and style files
  left out.
- Searches: the session's web search tool, standard mode, one search per
  phrase, results recorded in the order returned.
