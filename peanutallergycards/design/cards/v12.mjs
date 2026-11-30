/**
 * Version 12: the design the owner chose (version 9), with one change they
 * asked for: no two pictures of the same kind. The sign shows a whole
 * peanut, so the two photos beneath it are now shelled peanuts and peanut
 * sauce, the forms a kitchen actually handles.
 *
 * This is the design the shop's card pictures are made from; see
 * site-pictures.mjs.
 */
import { dataUri, esc, figure, headParts, page, SITE } from "./lib.mjs";
import { japanChefFromPhoto } from "./mock-japan-chef.mjs";
import { sign as signHtml } from "./sign.mjs";

const RED = "#d21f2b";

const sign = signHtml(RED);
const photos = `<div class="photos"><div class="tile"><img src="${dataUri("peanuts-shelled.jpg")}" alt="Shelled peanuts"></div><div class="tile sauce"><img src="${dataUri("peanut-sauce.jpg")}" alt="Peanut sauce"></div></div>`;

const warnIcon = `<svg viewBox="0 0 24 24" class="ic"><path d="M12 2.5 22.5 21h-21z" fill="#ffc933" stroke="#1d1d1b" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 9v6" stroke="#1d1d1b" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.8" r="1.25" fill="#1d1d1b"/></svg>`;
const phoneIcon = `<svg viewBox="0 0 24 24" class="ic"><path fill="currentColor" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>`;

const list = (lines) =>
  `<ul>${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`;

const heading = (headline) => {
  const { main, aside } = headParts(headline);
  return { main: esc(main), aside: aside ? esc(aside) : "" };
};

const chefBody = (text) => `
  <p>${esc(text.intro)}</p>
  ${list(text.risks)}
  <p class="sub">${warnIcon}${esc(text.kitchenHeading)}</p>
  ${list(text.kitchen)}
  <p class="ask">${esc(text.question)}</p>`;

export const chefFace = (text, lang) => {
  const { main, aside } = heading(text.headline);
  return `
<div class="card chef" lang="${lang}">
  <div class="band"><div class="headwrap"><p class="head fitline">${main}</p>${aside ? `<p class="aside">${aside}</p>` : ""}</div></div>
  <div class="pics">${sign}${photos}</div>
  <div class="body fit" data-max="2.75">${chefBody(text)}</div>
  <span class="brand">${SITE}</span>
</div>`;
};

const emergencyText = (text, number) => {
  const { main, aside } = heading(text.headline);
  const call = esc(text.call).replace(number, `<b class="num">${number}</b>`);
  return `
  <p class="head">${main}</p>${aside ? `<p class="aside">${aside}</p>` : ""}
  <p>${esc(text.body)}</p>
  <p class="call">${call}</p>`;
};

export const emergencyFace = (text, number, lang) => `
<div class="card emergency" lang="${lang}">
  <div class="etext fit" data-max="3.7">${emergencyText(text, number)}</div>
  <div class="dial">${sign}${phoneIcon}<span>${number}</span></div>
  <span class="brand">${SITE}</span>
</div>`;

export const phoneChef = (text, lang) => {
  const { main, aside } = heading(text.headline);
  return `
<div class="phone chefp" lang="${lang}">
  <div class="ptop">${sign}<p class="head">${main}</p>${aside ? `<p class="aside">${aside}</p>` : ""}</div>
  ${photos}
  <div class="pbody fit" data-max="4">${chefBody(text)}</div>
</div>`;
};

export const phoneEmergency = (text, number, lang) => `
<div class="phone emp" lang="${lang}">
  <div class="psign">${sign}</div>
  <div class="pe fit" data-max="5">${emergencyText(text, number)}</div>
  <div class="dial">${phoneIcon}<span>${number}</span></div>
</div>`;

export const css = `
.ic { width: 1.15em; height: 1.15em; vertical-align: -.2em; flex: none; }

/* ---------- bank card, 85.6 x 54 mm ---------- */
.card { width: 85.6mm; height: 54mm; border-radius: 3.2mm; overflow: hidden; position: relative; box-shadow: 0 .8mm 3mm rgba(0,0,0,.2), 0 0 0 .2mm rgba(0,0,0,.08); }
.brand { font: 400 1.75mm/1 "DM Mono", monospace; letter-spacing: .04em; }

.chef { background: #fff; }
.band { background: ${RED}; color: #fff; height: 12mm; padding: 0 3mm 0 28.6mm; display: flex; align-items: center; }
.pics { position: absolute; left: 2.6mm; top: 1.7mm; bottom: 2.6mm; width: 23.4mm; display: flex; flex-direction: column; gap: 1.5mm; z-index: 2; }
.sign { width: 100%; height: 100%; display: block; border-radius: 50%; }
.pics .sign { width: 23.4mm; height: 23.4mm; flex: none; box-shadow: 0 0 0 .55mm #fff; }
.photos { flex: 1; min-height: 0; display: grid; grid-template-rows: 1fr 1fr; gap: .9mm; }
.tile { position: relative; min-height: 0; border-radius: 1.2mm; overflow: hidden; }
.tile img { width: 100%; height: 100%; object-fit: cover; display: block; }
.tile.sauce img { object-position: 50% 62%; }
/* The red line through each photo, with a hairline of white either side. */
.tile::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 .35mm ${RED};
  background: linear-gradient(to top right, transparent calc(50% - .24mm), #fff calc(50% - .24mm), #fff calc(50% - .14mm), ${RED} calc(50% - .14mm), ${RED} calc(50% + .14mm), #fff calc(50% + .14mm), #fff calc(50% + .24mm), transparent calc(50% + .24mm)); }
.headwrap { min-width: 0; width: 100%; }
.band .head { font-weight: 700; font-size: var(--hs, 4.6mm); line-height: 1.12; white-space: nowrap; }
.band .aside { font-weight: 600; font-size: 2.7mm; line-height: 1.2; opacity: .95; }
.chef .body { position: absolute; left: 28.6mm; right: 3mm; top: 13.3mm; bottom: 4.3mm; overflow: hidden; font-size: var(--fs, 2.5mm); line-height: 1.27; }
.body p, .body ul, .pbody p, .pbody ul { margin-bottom: .32em; }
li { padding-left: .95em; text-indent: -.95em; }
li::before { content: "•"; display: inline-block; width: .95em; text-indent: 0; color: ${RED}; font-weight: 700; }
.sub { font-weight: 700; display: flex; align-items: center; gap: .3em; }
.ask { font-weight: 700; background: #fff1c2; border-radius: .5em; padding: .28em .55em; margin-bottom: 0 !important; }
.chef > .brand { position: absolute; right: 3mm; bottom: 1.6mm; color: #777; }

.emergency { background: ${RED}; color: #fff; display: grid; grid-template-columns: 1fr 25mm; gap: 3mm; padding: 3.2mm; align-items: center; }
.etext { height: 100%; overflow: hidden; font-size: var(--fs, 3.4mm); line-height: 1.26; display: flex; flex-direction: column; justify-content: center; gap: .32em; padding-bottom: 1.6mm; }
.etext .head, .pe .head { font-weight: 700; font-size: 1.62em; line-height: 1.1; }
.etext .aside, .pe .aside { font-weight: 600; font-size: .85em; opacity: .95; }
.call { font-weight: 700; }
.num { color: #ffe27a; font-size: 1.2em; }
.dial { background: #fff; color: ${RED}; border-radius: 2.6mm; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1mm; font: 700 10mm/1 "Instrument Sans", sans-serif; letter-spacing: -.03em; }
.dial .ic { width: 6.5mm; height: 6.5mm; }
.dial .sign { width: 19mm; height: 19mm; margin-bottom: 1.5mm; }
.emergency .brand { position: absolute; left: 3.2mm; bottom: 1.7mm; color: rgba(255,255,255,.8); }

/* ---------- phone, full screen ---------- */
.phone { width: 53mm; height: 115mm; border-radius: 6mm; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 0 0 1.6mm #111, 0 2mm 5mm 1.6mm rgba(0,0,0,.25); margin: 1.6mm; }
.chefp { background: #fff; }
.ptop { background: ${RED}; color: #fff; padding: 5.5mm 3.5mm 2.8mm; text-align: center; flex: none; }
.ptop .sign { width: 25mm; height: 25mm; margin: 0 auto 1.6mm; box-shadow: 0 0 0 .8mm #fff; }
.ptop .head { font-weight: 700; font-size: 4.1mm; line-height: 1.15; }
.ptop .aside { font-weight: 600; font-size: 3mm; }
.phone .photos { flex: none; height: 14mm; grid-template-rows: none; grid-template-columns: 1fr 1fr; gap: 0; }
.phone .tile { border-radius: 0; }
.pbody { flex: 1; min-height: 0; overflow: hidden; margin-bottom: 5mm; padding: 2.6mm 3.5mm 0; font-size: var(--fs, 3.2mm); line-height: 1.3; }
.emp { background: ${RED}; color: #fff; padding: 8mm 4mm 5.5mm; gap: 3.5mm; }
.psign { flex: none; }
.psign .sign { width: 22mm; height: 22mm; margin: 0 auto; box-shadow: 0 0 0 .8mm #fff; }
.pe { flex: 1; min-height: 0; overflow: hidden; font-size: var(--fs, 4.6mm); line-height: 1.28; display: flex; flex-direction: column; justify-content: center; gap: .5em; }
.emp .dial { flex: none; flex-direction: row; gap: 2mm; width: 100%; height: 22mm; font-size: 14mm; border-radius: 4mm; }
.emp .dial .ic { width: 9mm; height: 9mm; }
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
<h1>Card design, version 12</h1>
<p class="note">The design you chose (version 9) with three different kinds of picture: a whole peanut in the sign, then shelled peanuts and peanut sauce. Cards are real size, 85.6 × 54 mm. Wording comes straight from the card files.</p>
${country(cards, thailand, thaiChef, "th", "")}
${country(cards, japan, japanChefFromPhoto, "ja", " · typed from the ramen photo")}
<h2>On your phone (the digital set)</h2>
<p class="note">Same wording, laid out to fill the screen so the kitchen can read it at arm's length.</p>
<div class="row phones">
  ${figure(phoneChef(thaiChef, "th"), "Chef card · Thai")}
  ${figure(phoneEmergency(thailand.emergencyCard.front.text, thailand.emergencyNumber, "th"), "Emergency card · Thai")}
  ${figure(phoneChef(japanChefFromPhoto, "ja"), "Chef card · Japanese")}
</div>`
  );
};
