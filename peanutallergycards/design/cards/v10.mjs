/**
 * Version 10: the same wording and pictures as version 9, rebuilt so each
 * part of the card does one job.
 *
 * - Three bands. Red: what this is. White: the rules. Yellow: the question
 *   the kitchen must answer, across the whole card.
 * - Every picture is crossed out the same way: the big sign, and the two
 *   real photos as small round signs with a thin ring and line.
 * - A red cross beside each thing that can kill, a green tick beside what
 *   the kitchen should do. The word for peanut is picked out in red.
 * - The emergency card ends in a white band with the ambulance number.
 *
 * The tick or cross on the kitchen lines goes by position (first line is
 * "do", second is "don't"), which is true of today's wording. If this
 * design is built, the card files need to say which is which.
 */
import { dataUri, esc, figure, headParts, page, SITE } from "./lib.mjs";
import { japanChefFromPhoto } from "./mock-japan-chef.mjs";
import { sign as signHtml } from "./sign.mjs";

const RED = "#de2a2c";
const INK = "#1c1c1a";
const GOLD = "#ffc933";
const GREEN = "#0e7a45";

/** The word for peanut on each side of the card, to pick out in the text. */
const PEANUT_WORDS = {
  th: /ถั่วลิสง/gu,
  ja: /ピーナッツ|落花生/gu,
  en: /peanuts?/giu,
};
const PEANUT_LABEL = { th: "ถั่วลิสง", ja: "ピーナッツ", en: "PEANUTS" };
const SIDE_LABEL = { th: "THAI", ja: "JAPANESE", en: "ENGLISH" };

const sign = () => signHtml(RED);

const crossMark = `<svg class="mk" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill="${RED}"/><path d="M3.7 3.7 8.3 8.3M8.3 3.7 3.7 8.3" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg>`;
const tickMark = `<svg class="mk" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill="${GREEN}"/><path d="M3.2 6.3 5.2 8.3 8.9 4" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const warnIcon = `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M12 2.5 22.5 21h-21z" fill="${GOLD}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 9v6" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.8" r="1.25" fill="${INK}"/></svg>`;
const phoneIcon = `<svg viewBox="0 0 24 24" class="ph" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="${RED}"/><path transform="translate(4.6 4.6) scale(.62)" fill="#fff" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>`;

/** Escapes the text, then sets the word for peanut in bold red. */
const withPeanut = (text, lang) =>
  esc(text).replace(PEANUT_WORDS[lang], (word) => `<b class="nut">${word}</b>`);

const marked = (lines, lang, markFor) =>
  `<ul>${lines
    .map(
      (line, index) =>
        `<li>${markFor(index)}<span>${withPeanut(line, lang)}</span></li>`
    )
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

/** "Can you...? (If not sure...)" as the question and the line under it. */
const askParts = (question) => {
  const at = question.indexOf("(");
  return at > 0
    ? { ask: question.slice(0, at).trim(), rest: question.slice(at) }
    : { ask: question, rest: "" };
};

const photoSigns = `<span class="nope shell"></span><span class="nope shelled"></span>`;

const rules = (text, lang) => `
  <p class="intro">${withPeanut(text.intro, lang)}</p>
  ${marked(text.risks, lang, () => crossMark)}
  <p class="sub">${warnIcon}${esc(text.kitchenHeading)}</p>
  ${marked(text.kitchen, lang, kitchenMark)}`;

const askBlock = (text) => {
  const { ask, rest } = askParts(text.question);
  return `<p class="q">${esc(ask)}</p>${rest ? `<p class="qsub">${esc(rest)}</p>` : ""}`;
};

const chefFace = (text, lang) => {
  const { main, aside } = heading(text.headline);
  return `
<div class="card chef" lang="${lang}">
  <div class="band"><div class="headwrap"><p class="head fitline">${main}</p>${aside}</div></div>
  <div class="pics">
    ${sign()}
    <div class="duo">${photoSigns}</div>
    <p class="word">${PEANUT_LABEL[lang]}</p>
    <p class="brand">${SITE}</p>
  </div>
  <div class="rules fit" data-max="2.9">${rules(text, lang)}</div>
  <div class="ask"><div class="askin fit" data-max="3.1">${askBlock(text)}</div></div>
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
</div>`;

const phoneChef = (text, lang) => {
  const { main, aside } = heading(text.headline);
  return `
<div class="phone chefp" lang="${lang}">
  <div class="ptop">${sign()}<p class="head">${main}</p>${aside}</div>
  <div class="pduo">${photoSigns}<p class="word">${PEANUT_LABEL[lang]}</p></div>
  <div class="prules fit" data-max="3.9">${rules(text, lang)}</div>
  <div class="pask"><div class="askin fit" data-max="3.7">${askBlock(text)}</div></div>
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

/** A thin ring and a thin line over a round photo. */
const thinNo = (ring, line, halo) => `
  box-shadow: inset 0 0 0 ${ring}mm ${RED};
  background: linear-gradient(to top right, transparent calc(50% - ${halo}mm), #fff calc(50% - ${halo}mm), #fff calc(50% - ${line}mm), ${RED} calc(50% - ${line}mm), ${RED} calc(50% + ${line}mm), #fff calc(50% + ${line}mm), #fff calc(50% + ${halo}mm), transparent calc(50% + ${halo}mm));`;

const css = `
:root { --shell: url(${dataUri("peanuts-in-shell.jpg")}); --shelled: url(${dataUri("peanuts-shelled.jpg")}); }
.ic { width: 1.15em; height: 1.15em; flex: none; }
.mk { width: 1em; height: 1em; flex: none; margin-top: .16em; }
.nut { color: ${RED}; font-weight: 700; }
.brand { font: 400 1.55mm/1 "DM Mono", monospace; letter-spacing: .03em; }
.sign { display: block; border-radius: 50%; }
.nope { display: block; position: relative; border-radius: 50%; background: center / cover no-repeat; }
.nope.shell { background-image: var(--shell); }
.nope.shelled { background-image: var(--shelled); }
.nope::after { content: ""; position: absolute; inset: 0; border-radius: 50%; ${thinNo(0.4, 0.13, 0.23)} }
li { display: flex; gap: .42em; align-items: flex-start; }

/* ---------- bank card, 85.6 x 54 mm ---------- */
.card { width: 85.6mm; height: 54mm; border-radius: 3.2mm; overflow: hidden; position: relative; color: ${INK}; box-shadow: 0 .8mm 3mm rgba(0,0,0,.2), 0 0 0 .2mm rgba(0,0,0,.08); }

.chef { background: #fff; }
.band { background: ${RED}; color: #fff; height: 12mm; padding: 0 3mm 0 28.4mm; display: flex; align-items: center; }
.headwrap { min-width: 0; width: 100%; }
.band .head { font-weight: 700; font-size: var(--hs, 4.6mm); line-height: 1.12; white-space: nowrap; }
.band .aside { font-weight: 700; font-size: 3mm; line-height: 1.15; color: #ffe27a; }
.pics { position: absolute; left: 2.7mm; top: 1.7mm; width: 23.4mm; height: 42.2mm; display: flex; flex-direction: column; align-items: center; z-index: 2; }
.pics .sign { width: 23.4mm; height: 23.4mm; flex: none; box-shadow: 0 0 0 .55mm #fff; }
.duo { display: flex; gap: 1.2mm; margin-top: 1.3mm; }
.duo .nope { width: 10.6mm; height: 10.6mm; }
.word { font-weight: 700; font-size: 2.7mm; line-height: 1.1; margin-top: 1.1mm; white-space: nowrap; }
[lang=en] .word { letter-spacing: .08em; font-size: 2.4mm; }
.pics .brand { margin-top: auto; color: #6f6f6f; font-size: 1.5mm; }
.rules { position: absolute; left: 28.4mm; right: 2.6mm; top: 13.1mm; bottom: 10.7mm; overflow: hidden; font-size: var(--fs, 2.5mm); line-height: 1.26; }
.rules ul, .prules ul { display: flex; flex-direction: column; gap: .16em; }
.intro { font-size: .9em; margin-bottom: .28em; }
.sub { font-weight: 700; display: flex; align-items: center; gap: .32em; margin: .42em 0 .22em; }
.ask { position: absolute; left: 0; right: 0; bottom: 0; height: 10mm; background: ${GOLD}; padding: .7mm 3mm; }
.askin { height: 100%; overflow: hidden; display: flex; flex-direction: column; justify-content: center; font-size: var(--fs, 3mm); line-height: 1.22; }
[lang=th] .askin { line-height: 1.3; }
.q { font-weight: 700; }
.qsub { font-size: .76em; font-weight: 500; }
.tag { position: absolute; right: 2.2mm; top: 1.3mm; font: 500 1.35mm/1 "DM Mono", monospace; letter-spacing: .12em; color: rgba(255,255,255,.82); }

.emergency { background: ${RED}; color: #fff; display: flex; flex-direction: column; }
.etop { flex: 1; min-height: 0; display: flex; gap: 3mm; padding: 3mm 3.2mm 2.2mm 3.4mm; }
.etext { flex: 1; min-width: 0; overflow: hidden; font-size: var(--fs, 3.4mm); line-height: 1.25; }
.etext .head, .pe .head { font-weight: 700; font-size: 1.6em; line-height: 1.08; }
.etext .aside, .pe .aside { font-weight: 700; font-size: .9em; color: #ffe27a; margin-top: .1em; }
.ebody { margin-top: .4em; }
.eside { flex: none; width: 19mm; display: flex; flex-direction: column; align-items: center; }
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
.ptop { background: ${RED}; color: #fff; padding: 4.8mm 3.4mm 2.2mm; text-align: center; flex: none; }
.ptop .sign { width: 20mm; height: 20mm; margin: 0 auto 1.4mm; box-shadow: 0 0 0 .7mm #fff; }
.ptop .head { font-weight: 700; font-size: 4.3mm; line-height: 1.14; text-wrap: balance; }
.ptop .aside { font-weight: 700; font-size: 3.4mm; color: #ffe27a; }
.pduo { flex: none; display: flex; align-items: center; gap: 1.6mm; padding: 2.2mm 3.6mm 0; }
.pduo .nope { width: 10.5mm; height: 10.5mm; }
.pduo .word { font-size: 4mm; margin: 0 0 0 1.2mm; }
[lang=en] .pduo .word { font-size: 3.4mm; }
.prules { flex: 1; min-height: 0; overflow: hidden; margin-bottom: 1.4mm; padding: 2mm 3.6mm 0; font-size: var(--fs, 3.2mm); line-height: 1.28; }
.pask { flex: none; height: 21.5mm; background: ${GOLD}; padding: 1.4mm 3.6mm 4mm; }
.emp { background: ${RED}; color: #fff; }
.pesign { flex: none; padding-top: 6.5mm; }
.pesign .sign { width: 24mm; height: 24mm; margin: 0 auto; box-shadow: 0 0 0 .8mm #fff; }
.pe { flex: 1; min-height: 0; overflow: hidden; padding: 3.4mm 4mm 2mm; font-size: var(--fs, 4.6mm); line-height: 1.26; display: flex; flex-direction: column; justify-content: center; }
.pecall { flex: none; background: #fff; color: ${INK}; padding: 3.2mm 4mm 5mm; }
.pnum { display: flex; align-items: center; justify-content: center; gap: 2.4mm; }
.pnum .ph { width: 11mm; height: 11mm; }
.pnum .enum { font-size: 17mm; }
.pecall .ecalltext { height: auto; margin: 1.6mm 0 0; font-size: 3.6mm; text-align: center; }
`;

const country = (cards, destination, chefFront, lang, chefNote) => {
  const number = destination.emergencyNumber;
  const emergency = destination.emergencyCard.front.text;
  return `
<h2>${destination.country}</h2>
<div class="row">
  ${figure(chefFace(chefFront, lang), `Chef card · front${chefNote}`)}
  ${figure(chefFace(cards.englishChefCard, "en"), "Chef card · back")}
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
<h1>Card design, version 10</h1>
<p class="note">Same wording and pictures as version 9, rebuilt in three bands: red says what this is, white gives the rules, yellow asks the question. Each danger has a red cross, each thing to do a green tick, and the word for peanut is in red. Cards are real size, 85.6 × 54 mm.</p>
${country(cards, thailand, thaiChef, "th", "")}
${country(cards, japan, japanChefFromPhoto, "ja", " · typed from the ramen photo")}
<h2>On your phone (the digital set)</h2>
<p class="note">The same three bands, top to bottom.</p>
<div class="row phones">
  ${figure(phoneChef(thaiChef, "th"), "Chef card · Thai")}
  ${figure(phoneEmergency(thailand.emergencyCard.front.text, thailand.emergencyNumber, "th"), "Emergency card · Thai")}
  ${figure(phoneChef(japanChefFromPhoto, "ja"), "Chef card · Japanese")}
</div>`
  );
};
