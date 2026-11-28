/**
 * Version 11: version 10's three bands, with the reading made easier and
 * the cards shown as the product.
 *
 * - Each danger is a short bold statement; the detail in brackets after it
 *   is set smaller, so the eye gets the three rules first.
 * - The kitchen's instructions sit in their own tinted panel, apart from
 *   the dangers.
 * - The yellow band opens with a question mark, the one symbol every
 *   kitchen reads the same way.
 * - Where a country's card warns about the mortar (Thailand), the second
 *   small photo is a mortar with peanuts in it, crossed out. The picture is
 *   one the owner already uses on the site.
 * - The phone version puts the sign beside the headline, which leaves the
 *   text about a quarter bigger.
 * - The sheet opens with the laminated set on the shop's green backdrop,
 *   the picture the product pages need.
 *
 * As in version 10, the tick or cross on the kitchen lines goes by
 * position. If this design is built, the card files need to say which is
 * which, and which countries get the mortar picture.
 */
import { dataUri, esc, figure, headParts, page, SITE } from "./lib.mjs";
import { japanChefFromPhoto } from "./mock-japan-chef.mjs";
import { sign as signHtml } from "./sign.mjs";

const RED = "#de2a2c";
const INK = "#1c1c1a";
const GOLD = "#ffc933";
const GREEN = "#0e7a45";
const SHOP_GREEN = "#0e5540";
const PANEL = "#f6f0e6";

/** The word for peanut on each side of the card, to pick out in the text. */
const PEANUT_WORDS = {
  th: /ถั่วลิสง/gu,
  ja: /ピーナッツ|落花生/gu,
  en: /peanuts?/giu,
};
const PEANUT_LABEL = { th: "ถั่วลิสง", ja: "ピーナッツ", en: "PEANUTS" };
const SIDE_LABEL = { th: "THAI", ja: "JAPANESE", en: "ENGLISH" };

/** "Statement (detail in brackets)", when the brackets end the line. */
const TAIL = /^(?<main>.*?)\s*(?<tail>\([^()]*\))$/u;

const sign = () => signHtml(RED);

const crossMark = `<svg class="mk" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill="${RED}"/><path d="M3.7 3.7 8.3 8.3M8.3 3.7 3.7 8.3" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg>`;
const tickMark = `<svg class="mk" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill="${GREEN}"/><path d="M3.2 6.3 5.2 8.3 8.9 4" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const warnIcon = `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M12 2.5 22.5 21h-21z" fill="${GOLD}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 9v6" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.8" r="1.25" fill="${INK}"/></svg>`;
const phoneIcon = `<svg viewBox="0 0 24 24" class="ph" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="${RED}"/><path transform="translate(4.6 4.6) scale(.62)" fill="#fff" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>`;
const questionMark = `<span class="qm" aria-hidden="true">?</span>`;

/** Escapes the text, then sets the word for peanut in bold red. */
const withPeanut = (text, lang) =>
  esc(text).replace(PEANUT_WORDS[lang], (word) => `<b class="nut">${word}</b>`);

const tailParts = (text) => {
  const match = text.match(TAIL);
  return match
    ? { main: match.groups.main, tail: match.groups.tail }
    : { main: text, tail: "" };
};

/** A line as its statement, with any closing brackets set smaller. */
const statement = (text, lang) => {
  const { main, tail } = tailParts(text);
  const detail = tail
    ? ` <span class="tail">${withPeanut(tail, lang)}</span>`
    : "";
  return `<span><span class="main">${withPeanut(main, lang)}</span>${detail}</span>`;
};

const marked = (lines, lang, markFor) =>
  `<ul>${lines
    .map((line, index) => `<li>${markFor(index)}${statement(line, lang)}</li>`)
    .join("")}</ul>`;

/** First kitchen line is what to do, the rest what not to do. */
const kitchenMark = (index) => (index === 0 ? tickMark : crossMark);

const heading = (headline) => {
  const { main, aside } = headParts(headline);
  return {
    main: esc(main),
    aside: aside ? `<p class="aside">${esc(aside)}</p>` : "",
  };
};

const photoSign = (kind) => `<span class="nope ${kind}"></span>`;

/** Thailand's card warns about the mortar, so it gets the mortar picture. */
const picturesFor = (destination) =>
  destination.kitchenFocus?.includes("mortar")
    ? ["shelled", "mortar"]
    : ["shell", "shelled"];

const rules = (text, lang) => `
  <p class="intro">${withPeanut(text.intro, lang)}</p>
  ${marked(text.risks, lang, () => crossMark)}
  <div class="kitchen">
    <p class="sub">${warnIcon}${esc(text.kitchenHeading)}</p>
    ${marked(text.kitchen, lang, kitchenMark)}
  </div>`;

const askBlock = (text) => {
  const { main, tail } = tailParts(text.question);
  return `<p class="q">${esc(main)}</p>${tail ? `<p class="qsub">${esc(tail)}</p>` : ""}`;
};

const chefFace = (text, lang, pictures) => {
  const { main, aside } = heading(text.headline);
  return `
<div class="card chef" lang="${lang}">
  <div class="band"><div class="headwrap"><p class="head fitline">${main}</p>${aside}</div></div>
  <div class="pics">
    ${sign()}
    <div class="duo">${pictures.map(photoSign).join("")}</div>
    <p class="word">${PEANUT_LABEL[lang]}</p>
    <p class="brand">${SITE}</p>
  </div>
  <div class="rules fit" data-max="2.9">${rules(text, lang)}</div>
  <div class="ask">${questionMark}<div class="askin fit" data-max="3.1">${askBlock(text)}</div></div>
  <span class="tag">${SIDE_LABEL[lang]}</span>
</div>`;
};

const emergencyHead = (text) => {
  const { main, aside } = heading(text.headline);
  return `<p class="head">${main}</p>${aside}<p class="ebody">${esc(text.body)}</p>`;
};

const callLine = (text, number) =>
  esc(text.call).replace(number, `<b class="num">${number}</b>`);

const emergencyFace = (text, number, lang) => `
<div class="card emergency" lang="${lang}">
  <div class="etop">
    <div class="etext fit" data-max="3.9">${emergencyHead(text)}</div>
    <div class="eside">${sign()}<p class="brand">${SITE}</p></div>
  </div>
  <div class="ecall">
    ${phoneIcon}<span class="enum">${number}</span>
    <div class="ecalltext fit" data-max="3.3"><p>${callLine(text, number)}</p></div>
  </div>
  <span class="tag">${SIDE_LABEL[lang]}</span>
</div>`;

const phoneChef = (text, lang, pictures) => {
  const { main, aside } = heading(text.headline);
  return `
<div class="phone chefp" lang="${lang}">
  <div class="ptop">${sign()}<div class="phead"><p class="head">${main}</p>${aside}</div></div>
  <div class="pduo">${pictures.map(photoSign).join("")}<p class="word">${PEANUT_LABEL[lang]}</p></div>
  <div class="prules fit" data-max="3.9">${rules(text, lang)}</div>
  <div class="pask">${questionMark}<div class="askin fit" data-max="3.7">${askBlock(text)}</div></div>
</div>`;
};

const phoneEmergency = (text, number, lang) => `
<div class="phone emp" lang="${lang}">
  <div class="pesign">${sign()}</div>
  <div class="pe fit" data-max="5.2">${emergencyHead(text)}</div>
  <div class="pecall">
    <div class="pnum">${phoneIcon}<span class="enum">${number}</span></div>
    <div class="ecalltext"><p>${callLine(text, number)}</p></div>
  </div>
</div>`;

/** A card inside its clear laminate, as it arrives in the post. */
const laminated = (card, place) =>
  `<div class="lam" style="${place}">${card}</div>`;

/** A thin ring and a thin line over a round photo. */
const thinNo = (ring, line, halo) => `
  box-shadow: inset 0 0 0 ${ring}mm ${RED};
  background: linear-gradient(to top right, transparent calc(50% - ${halo}mm), #fff calc(50% - ${halo}mm), #fff calc(50% - ${line}mm), ${RED} calc(50% - ${line}mm), ${RED} calc(50% + ${line}mm), #fff calc(50% + ${line}mm), #fff calc(50% + ${halo}mm), transparent calc(50% + ${halo}mm));`;

const css = `
:root { --shell: url(${dataUri("peanuts-in-shell.jpg")}); --shelled: url(${dataUri("peanuts-shelled.jpg")}); --mortar: url(${dataUri("mortar-with-peanuts.jpg")}); }
.ic { width: 1.15em; height: 1.15em; flex: none; }
.mk { width: 1em; height: 1em; flex: none; margin-top: .17em; }
.nut { color: ${RED}; font-weight: 700; }
.brand { font: 400 1.5mm/1 "DM Mono", monospace; letter-spacing: .03em; }
.sign { display: block; border-radius: 50%; }
.nope { display: block; position: relative; border-radius: 50%; background: center / cover no-repeat; }
.nope.shell { background-image: var(--shell); }
.nope.shelled { background-image: var(--shelled); }
.nope.mortar { background-image: var(--mortar); }
.nope::after { content: ""; position: absolute; inset: 0; border-radius: 50%; ${thinNo(0.4, 0.13, 0.23)} }
li { display: flex; gap: .42em; align-items: flex-start; }
.main { font-weight: 600; }
[lang=ja] .main { font-weight: 500; }
.tail { font-size: .85em; }
.qm { flex: none; display: grid; place-items: center; border-radius: 50%; background: ${INK}; color: ${GOLD}; font: 700 1em/1 "Instrument Sans", sans-serif; }
.tag { position: absolute; right: 2.2mm; top: 1.3mm; font: 500 1.35mm/1 "DM Mono", monospace; letter-spacing: .12em; color: rgba(255,255,255,.82); }

/* ---------- bank card, 85.6 x 54 mm ---------- */
.card { width: 85.6mm; height: 54mm; border-radius: 3.2mm; overflow: hidden; position: relative; color: ${INK}; box-shadow: 0 .8mm 3mm rgba(0,0,0,.2), 0 0 0 .2mm rgba(0,0,0,.08); }

.chef { background: #fff; }
.band { background: ${RED}; color: #fff; height: 12mm; padding: 0 3mm 0 28.4mm; display: flex; align-items: center; }
.headwrap { min-width: 0; width: 100%; }
.band .head { font-weight: 700; font-size: var(--hs, 4.6mm); line-height: 1.12; white-space: nowrap; }
.band .aside { font-weight: 700; font-size: 3mm; line-height: 1.15; color: #ffe27a; }
.pics { position: absolute; left: 2.7mm; top: 1.7mm; width: 23.4mm; height: 41.2mm; display: flex; flex-direction: column; align-items: center; z-index: 2; }
.pics .sign { width: 23.4mm; height: 23.4mm; flex: none; box-shadow: 0 0 0 .55mm #fff; }
.duo { display: flex; gap: 1.2mm; margin-top: 1.3mm; }
.duo .nope { width: 10.6mm; height: 10.6mm; }
.word { font-weight: 700; font-size: 2.6mm; line-height: 1.1; margin-top: .9mm; white-space: nowrap; }
[lang=en] .word { letter-spacing: .08em; font-size: 2.4mm; }
.pics .brand { margin-top: auto; color: #6f6f6f; }
.rules { position: absolute; left: 27.2mm; right: 1.4mm; top: 12.9mm; bottom: 11.1mm; padding: 0 1.2mm; overflow: hidden; font-size: var(--fs, 2.5mm); line-height: 1.25; }
[lang=th] .rules, [lang=th] .prules { line-height: 1.3; }
.rules ul, .prules ul { display: flex; flex-direction: column; gap: .14em; }
.intro { font-size: .86em; margin-bottom: .24em; }
.kitchen { background: ${PANEL}; border-radius: 1.1mm; padding: .3em 1.2mm .36em; margin: .38em -1.2mm 0; }
.sub { font-weight: 700; display: flex; align-items: center; gap: .32em; margin-bottom: .16em; }
.ask { position: absolute; left: 0; right: 0; bottom: 0; height: 10.6mm; background: ${GOLD}; padding: .7mm 3mm .7mm 2.7mm; display: flex; align-items: center; gap: 1.8mm; }
.ask .qm { width: 5.8mm; height: 5.8mm; font-size: 4.2mm; }
.askin { flex: 1; min-width: 0; height: 100%; overflow: hidden; display: flex; flex-direction: column; justify-content: center; font-size: var(--fs, 3mm); line-height: 1.22; }
[lang=th] .askin { line-height: 1.3; }
.q { font-weight: 700; text-wrap: balance; }
.qsub { font-size: .76em; font-weight: 500; text-wrap: balance; }

.emergency { background: ${RED}; color: #fff; display: flex; flex-direction: column; }
.etop { flex: 1; min-height: 0; display: flex; gap: 3mm; padding: 3mm 3.2mm 2.2mm 3.4mm; }
.etext { flex: 1; min-width: 0; overflow: hidden; font-size: var(--fs, 3.4mm); line-height: 1.25; }
.etext .head, .pe .head { font-weight: 700; font-size: 1.6em; line-height: 1.08; }
.etext .aside, .pe .aside { font-weight: 700; font-size: .9em; color: #ffe27a; margin-top: .1em; }
.ebody { margin-top: .4em; text-wrap: pretty; }
.eside { flex: none; width: 19mm; display: flex; flex-direction: column; align-items: center; padding-top: 1.6mm; }
.eside .sign { width: 19mm; height: 19mm; box-shadow: 0 0 0 .55mm #fff; }
.eside .brand { margin-top: auto; color: rgba(255,255,255,.82); font-size: 1.3mm; white-space: nowrap; align-self: flex-end; }
.ecall { flex: none; height: 17mm; background: #fff; color: ${INK}; display: flex; align-items: center; gap: 2mm; padding: 0 3.2mm 0 3.4mm; }
.ph { width: 9.4mm; height: 9.4mm; flex: none; }
.enum { font: 700 12.5mm/1 "Instrument Sans", sans-serif; letter-spacing: -.035em; color: ${RED}; flex: none; }
.ecalltext { flex: 1; min-width: 0; height: 13.5mm; overflow: hidden; display: flex; flex-direction: column; justify-content: center; font-weight: 700; font-size: var(--fs, 3mm); line-height: 1.2; margin-left: 1.4mm; }
[lang=th] .ecalltext { line-height: 1.32; }
.num { color: ${RED}; }

/* ---------- phone, full screen ---------- */
.phone { width: 53mm; height: 115mm; border-radius: 6mm; overflow: hidden; display: flex; flex-direction: column; color: ${INK}; box-shadow: 0 0 0 1.6mm #111, 0 2mm 5mm 1.6mm rgba(0,0,0,.25); margin: 1.6mm; }
.chefp { background: #fff; }
.ptop { flex: none; background: ${RED}; color: #fff; padding: 6mm 3.4mm 2.8mm; display: flex; align-items: center; gap: 2.6mm; }
.ptop .sign { flex: none; width: 17.5mm; height: 17.5mm; box-shadow: 0 0 0 .6mm #fff; }
.phead { min-width: 0; }
.ptop .head { font-weight: 700; font-size: 3.7mm; line-height: 1.16; text-wrap: balance; }
[lang=ja] .ptop .head { font-size: 2.85mm; }
.ptop .aside { font-weight: 700; font-size: 3.1mm; color: #ffe27a; margin-top: .3mm; }
.pduo { flex: none; display: flex; align-items: center; gap: 1.5mm; padding: 2.2mm 3.6mm 0; }
.pduo .nope { width: 10.8mm; height: 10.8mm; }
.pduo .word { font-size: 3.9mm; margin: 0 0 0 1.4mm; }
[lang=en] .pduo .word { font-size: 3.3mm; }
.prules { flex: 1; min-height: 0; overflow: hidden; margin-bottom: 1.4mm; padding: 2mm 3.6mm 0; font-size: var(--fs, 3.2mm); line-height: 1.27; }
.prules .kitchen { margin: .5em -1.4mm 0; padding: .36em 1.4mm .42em; border-radius: 1.6mm; }
.pask { flex: none; height: 21.5mm; background: ${GOLD}; padding: 1.4mm 3.6mm 4mm 3mm; display: flex; align-items: center; gap: 2mm; }
.pask .qm { width: 7.4mm; height: 7.4mm; font-size: 5.2mm; }
.emp { background: ${RED}; color: #fff; }
.pesign { flex: none; padding-top: 6.5mm; }
.pesign .sign { width: 24mm; height: 24mm; margin: 0 auto; box-shadow: 0 0 0 .8mm #fff; }
.pe { flex: 1; min-height: 0; overflow: hidden; padding: 3.4mm 4mm 2mm; font-size: var(--fs, 4.6mm); line-height: 1.26; display: flex; flex-direction: column; justify-content: center; }
.pecall { flex: none; background: #fff; color: ${INK}; padding: 3.2mm 4mm 5mm; }
.pnum { display: flex; align-items: center; justify-content: center; gap: 2.4mm; }
.pnum .ph { width: 11mm; height: 11mm; }
.pnum .enum { font-size: 17mm; }
.pecall .ecalltext { height: auto; margin: 1.6mm 0 0; font-size: 3.6mm; text-align: center; }

/* ---------- the set, as the shop will show it ---------- */
.shop { position: relative; height: 140mm; margin-top: 5mm; border-radius: 7mm; background: radial-gradient(120% 90% at 30% 20%, #17694f 0%, ${SHOP_GREEN} 55%, #0a4534 100%); overflow: hidden; }
.lam { position: absolute; padding: 2.1mm; border-radius: 5.2mm; background: rgba(255,255,255,.2); box-shadow: 0 2.2mm 6mm rgba(0,0,0,.38), 0 .3mm .8mm rgba(0,0,0,.3), inset 0 0 0 .25mm rgba(255,255,255,.5); }
.lam .card { box-shadow: none; }
.lam::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: linear-gradient(112deg, rgba(255,255,255,.3) 0%, rgba(255,255,255,0) 26%, rgba(255,255,255,0) 64%, rgba(255,255,255,.16) 100%); }
.shop .phone { position: absolute; right: 12mm; top: 14mm; margin: 0; transform: rotate(3deg) scale(.96); transform-origin: top right; box-shadow: 0 0 0 1.6mm #111, 0 4mm 9mm 1.6mm rgba(0,0,0,.4); }
`;

const shopShot = (cards) => {
  const { thailand } = cards;
  const chef = thailand.chefCard.front.text;
  const number = thailand.emergencyNumber;
  const pictures = picturesFor(thailand);
  return `
<div class="shop">
  ${laminated(emergencyFace(thailand.emergencyCard.front.text, number, "th"), "left: 21mm; top: 73mm; transform: rotate(2.5deg)")}
  ${laminated(chefFace(chef, "th", pictures), "left: 10mm; top: 11mm; transform: rotate(-3deg)")}
  ${phoneChef(chef, "th", pictures)}
</div>`;
};

const country = (cards, destination, chefFront, lang, chefNote) => {
  const number = destination.emergencyNumber;
  const emergency = destination.emergencyCard.front.text;
  const pictures = picturesFor(destination);
  return `
<h2>${destination.country}</h2>
<div class="row">
  ${figure(chefFace(chefFront, lang, pictures), `Chef card · front${chefNote}`)}
  ${figure(chefFace(cards.englishChefCard, "en", pictures), "Chef card · back")}
</div>
<div class="row">
  ${figure(emergencyFace(emergency, number, lang), "Emergency card · front")}
  ${figure(emergencyFace(cards.englishEmergencyCard(number), number, "en"), "Emergency card · back")}
</div>`;
};

export const build = (cards) => {
  const { thailand, japan } = cards;
  const thaiChef = thailand.chefCard.front.text;
  return page(
    css,
    `
<h1>Card design, version 11</h1>
<p class="note">Version 10's three bands, made easier to read. Each danger is a short bold line with its detail set smaller. The kitchen's instructions have their own panel. The yellow band opens with a question mark. Thailand's second photo is the mortar. Cards are real size, 85.6 × 54 mm.</p>
<h2>The set, as the shop will show it</h2>
${shopShot(cards)}
${country(cards, thailand, thaiChef, "th", "")}
${country(cards, japan, japanChefFromPhoto, "ja", " · typed from the ramen photo")}
<h2>On your phone (the digital set)</h2>
<p class="note">The sign now sits beside the headline, which leaves the text about a quarter bigger than in version 10.</p>
<div class="row phones">
  ${figure(phoneChef(thaiChef, "th", picturesFor(thailand)), "Chef card · Thai")}
  ${figure(phoneEmergency(thailand.emergencyCard.front.text, thailand.emergencyNumber, "th"), "Emergency card · Thai")}
  ${figure(phoneChef(japanChefFromPhoto, "ja", picturesFor(japan)), "Chef card · Japanese")}
</div>`
  );
};
