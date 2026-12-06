import {
  applyCamera,
  cameraAt,
  H,
  type Placement,
  placeSubjects,
  SAFE,
  W,
} from "../engine/layout";
import { FEMALE, MALE, skeleton } from "../engine/rig";
import type { Episode, Line, Shot } from "../engine/types";
import { formatTime, hash, TAU } from "../engine/util";
import { EXPRESSIONS, LOCATIONS } from "../engine/vocab";
import { FONT_MONO, roundRect, wrapWords } from "./text";

type Ctx2D = CanvasRenderingContext2D;

const PAPER = "#f3f0e8";
const INK = "#26335c";
const FAINT = "#b9bfd4";
const RED = "#d8433b";
const SANS = '"Nunito", system-ui, sans-serif';

const MASCULINE = new Set(["prince", "duke"]);

const drawSet = (ctx: Ctx2D, shot: Shot) => {
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 14]);
  const horizon = shot.framing === "WS" ? H * 0.72 : H * 0.62;
  ctx.beginPath();
  ctx.moveTo(-200, horizon);
  ctx.lineTo(W + 200, horizon);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(-200, -200);
  ctx.lineTo(W + 200, H + 200);
  ctx.moveTo(W + 200, -200);
  ctx.lineTo(-200, H + 200);
  ctx.globalAlpha = 0.25;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = FAINT;
  ctx.font = `900 64px ${SANS}`;
  ctx.textAlign = "center";
  ctx.fillText(shot.location.toUpperCase(), W / 2, 380);
  ctx.font = `800 30px ${SANS}`;
  ctx.fillText(LOCATIONS[shot.location] ?? "no artwork yet", W / 2, 426);
};

const drawFace = (ctx: Ctx2D, place: Placement) => {
  const spec = EXPRESSIONS[place.subject.expr] ?? EXPRESSIONS.neutral;
  if (!spec) {
    return;
  }
  const shift = place.turn * 0.22;
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = FAINT;
  ctx.beginPath();
  ctx.ellipse(shift * 0.6, 0, Math.abs(shift) + 0.02, 1, 0, 0, TAU);
  ctx.moveTo(-0.96, 0.2);
  ctx.quadraticCurveTo(shift, 0.32, 0.96, 0.2);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.07;
  for (const side of [-1, 1]) {
    const ex = shift + side * 0.4;
    const open = 0.16 * spec.open;
    ctx.beginPath();
    if (spec.happyEyes) {
      ctx.arc(ex, 0.26, 0.16, Math.PI, 0);
    } else {
      ctx.ellipse(ex, 0.2, 0.15, Math.max(0.03, open), 0, 0, TAU);
    }
    ctx.stroke();
    const tilt = spec.brow * 0.16;
    const by = -0.12 - spec.browUp * 0.18;
    ctx.beginPath();
    ctx.moveTo(ex - side * 0.2, by + tilt);
    ctx.lineTo(ex + side * 0.2, by - tilt);
    ctx.stroke();
  }
  const mx = shift;
  const my = 0.68;
  ctx.beginPath();
  if (spec.mouth === "smile" || spec.mouth === "smirk") {
    ctx.arc(mx, my - 0.12, 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
  } else if (spec.mouth === "frown" || spec.mouth === "wavy") {
    ctx.arc(mx, my + 0.2, 0.22, 1.15 * Math.PI, 1.85 * Math.PI);
  } else if (spec.mouth === "flat" || spec.mouth === "tiny") {
    ctx.moveTo(mx - 0.14, my);
    ctx.lineTo(mx + 0.14, my);
  } else {
    ctx.ellipse(mx, my, 0.14, 0.13, 0, 0, TAU);
  }
  ctx.stroke();
};

const drawMannequin = (
  ctx: Ctx2D,
  episode: Episode,
  place: Placement,
  shot: Shot
) => {
  const member = episode.cast[place.subject.id];
  const build = MASCULINE.has(member?.look ?? "") ? MALE : FEMALE;
  const sk = skeleton(place, build);
  const silhouette = place.subject.flags.includes("silhouette");
  ctx.save();
  ctx.translate(place.x, place.y + sk.drop * place.u);
  ctx.rotate(sk.lean);
  ctx.scale(place.u, place.u);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.fillStyle = silhouette ? INK : PAPER;
  ctx.lineWidth = 0.07;

  // torso and skirt or legs
  ctx.beginPath();
  ctx.moveTo(-build.shoulderW, build.shoulderY);
  ctx.lineTo(build.shoulderW, build.shoulderY);
  ctx.lineTo(build.waistW, build.waistY);
  if (build === FEMALE) {
    ctx.lineTo(2.3, build.floorY - sk.drop);
    ctx.lineTo(-2.3, build.floorY - sk.drop);
  } else {
    ctx.lineTo(build.hipW, build.floorY - sk.drop);
    ctx.lineTo(0, build.hipY + 0.6);
    ctx.lineTo(-build.hipW, build.floorY - sk.drop);
  }
  ctx.lineTo(-build.waistW, build.waistY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const arm of [sk.left, sk.right]) {
    ctx.beginPath();
    ctx.moveTo(arm.shoulder.x, arm.shoulder.y);
    ctx.lineTo(arm.elbow.x, arm.elbow.y);
    ctx.lineTo(arm.hand.x, arm.hand.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(arm.hand.x, arm.hand.y, 0.2, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  // neck and head
  ctx.beginPath();
  ctx.moveTo(0, 0.95);
  ctx.lineTo(0, build.shoulderY);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.96, 1.04, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  if (!silhouette) {
    drawFace(ctx, place);
  }
  ctx.restore();

  // label
  const name = (member?.name ?? place.subject.id).toUpperCase();
  const label = `${name} · ${place.subject.expr}${place.subject.pose === "idle" ? "" : ` · ${place.subject.pose}`}`;
  const size = shot.framing === "WS" ? 26 : 34;
  ctx.font = `900 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  const tw = ctx.measureText(label).width + 28;
  const ly = place.y - place.u * 1.32;
  ctx.fillStyle = INK;
  roundRect(ctx, place.x - tw / 2, ly - size - 6, tw, size + 18, 10);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.fillText(label, place.x, ly);
};

const drawCrowd = (ctx: Ctx2D, shot: Shot) => {
  ctx.strokeStyle = INK;
  ctx.fillStyle = PAPER;
  ctx.lineWidth = 5;
  for (let row = 0; row < 2; row += 1) {
    const count = 6 - row;
    for (let i = 0; i < count; i += 1) {
      const x = ((i + 0.5 + row * 0.5) / 6) * W;
      const y = 720 + row * 210 + hash(`${shot.index}:${row}:${i}`) * 50;
      const r = 62 + row * 14;
      ctx.beginPath();
      ctx.moveTo(x - r * 1.4, y + r * 4);
      ctx.lineTo(x - r * 1.2, y + r * 1.5);
      ctx.lineTo(x + r * 1.2, y + r * 1.5);
      ctx.lineTo(x + r * 1.4, y + r * 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.fillStyle = INK;
  ctx.font = `900 40px ${SANS}`;
  ctx.textAlign = "center";
  ctx.fillText("CROWD", W / 2, 640);
};

const boxedText = (
  ctx: Ctx2D,
  text: string,
  opts: {
    y: number;
    size: number;
    italic?: boolean;
    dashed?: boolean;
    color?: string;
    anchor?: "top" | "bottom";
  }
) => {
  ctx.font = `${opts.italic ? "italic 800" : "900"} ${opts.size}px ${SANS}`;
  const maxW = W - SAFE.left - SAFE.right - 60;
  const lines = wrapWords(ctx, text, maxW);
  const lh = opts.size * 1.25;
  const bw = Math.max(...lines.map((l) => l.width)) + 56;
  const bh = lines.length * lh + 36;
  const cx = (SAFE.left + W - SAFE.right) / 2;
  const top = opts.anchor === "bottom" ? opts.y - bh : opts.y;
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = opts.color ?? INK;
  ctx.lineWidth = 5;
  ctx.setLineDash(opts.dashed ? [14, 10] : []);
  roundRect(ctx, cx - bw / 2, top, bw, bh, 16);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = opts.color ?? INK;
  ctx.textAlign = "left";
  for (const [i, line] of lines.entries()) {
    let x = cx - line.width / 2;
    const space = ctx.measureText(" ").width;
    for (const word of line.words) {
      ctx.fillText(word.text, x, top + 18 + opts.size + i * lh - 6);
      x += word.w + space;
    }
  }
  return bh;
};

const drawLine = (ctx: Ctx2D, line: Line, places: Placement[]) => {
  const captionBase = H - SAFE.bottom - 40;
  if (line.kind === "say") {
    boxedText(ctx, `${line.speaker.toUpperCase()}: ${line.text}`, {
      y: captionBase,
      size: 50,
      anchor: "bottom",
    });
  } else if (line.kind === "think") {
    boxedText(ctx, `(${line.speaker.toUpperCase()}) ${line.text}`, {
      y: captionBase,
      size: 50,
      italic: true,
      dashed: true,
      anchor: "bottom",
    });
  } else if (line.kind === "narr") {
    boxedText(ctx, line.text, { y: SAFE.top + 120, size: 44 });
  } else if (line.kind === "tag") {
    const first = places[0];
    const y = first ? Math.min(first.y + first.u * 1.5, 1180) : 1100;
    boxedText(ctx, `TAG: ${line.text}`, { y, size: 36, color: "#8a6a12" });
  } else if (line.kind === "system") {
    boxedText(ctx, `[SYSTEM] ${line.text}`, {
      y: SAFE.top + 130,
      size: 38,
      color: "#1c6fb5",
    });
  } else {
    ctx.save();
    ctx.translate(W / 2, line.kind === "big" ? 1130 : 560);
    ctx.rotate(line.kind === "big" ? -0.07 : 0.1);
    ctx.font = `900 ${line.kind === "big" ? 130 : 96}px ${SANS}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 6;
    ctx.strokeStyle = RED;
    ctx.fillStyle = PAPER;
    ctx.strokeText(line.text, 0, 0);
    ctx.fillText(line.text, 0, 0);
    ctx.restore();
  }
};

const drawCameraNotes = (ctx: Ctx2D, shot: Shot) => {
  if (shot.fx.length === 0) {
    return;
  }
  ctx.font = `800 30px ${SANS}`;
  ctx.textAlign = "right";
  let y = SAFE.top + 60;
  for (const fx of shot.fx) {
    const w = ctx.measureText(fx).width + 28;
    ctx.fillStyle = RED;
    roundRect(ctx, W - SAFE.right - w, y - 32, w, 44, 22);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(fx, W - SAFE.right - 14, y);
    y += 54;
  }
};

export const drawGuides = (
  ctx: Ctx2D,
  episode: Episode,
  shot: Shot,
  t: number
) => {
  ctx.save();
  ctx.strokeStyle = "rgba(216,67,59,0.75)";
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.strokeRect(
    SAFE.left,
    SAFE.top,
    W - SAFE.left - SAFE.right,
    H - SAFE.top - SAFE.bottom
  );
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(20,24,44,0.86)";
  ctx.fillRect(0, 0, W, 76);
  ctx.fillStyle = "#fff";
  ctx.font = `600 30px ${FONT_MONO}`;
  ctx.textAlign = "left";
  ctx.fillText(
    `SHOT ${String(shot.index + 1).padStart(2, "0")}  ${shot.framing}  ${shot.duration.toFixed(1)}s  ${shot.beat}`,
    24,
    50
  );
  ctx.textAlign = "right";
  ctx.fillText(
    `${formatTime(t)} / ${formatTime(episode.duration)}`,
    W - 24,
    50
  );
  ctx.restore();
};

export const drawWire = (
  ctx: Ctx2D,
  episode: Episode,
  shot: Shot,
  localT: number
) => {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  const places = placeSubjects(shot);
  const cam = cameraAt(shot, localT);

  ctx.save();
  applyCamera(ctx, cam);
  drawSet(ctx, shot);
  if (shot.subjects.some((s) => s.id === "crowd")) {
    drawCrowd(ctx, shot);
  }
  for (const place of places) {
    drawMannequin(ctx, episode, place, shot);
  }
  // the frame edge, so camera moves read on a still
  ctx.strokeStyle = RED;
  ctx.lineWidth = 4 / cam.scale;
  ctx.globalAlpha = 0.5;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.restore();

  if (shot.fx.includes("end")) {
    ctx.fillStyle = INK;
    ctx.font = `900 80px ${SANS}`;
    ctx.textAlign = "center";
    ctx.fillText("END CARD", W / 2, 900);
    ctx.font = `800 44px ${SANS}`;
    ctx.fillText(`Next: ${episode.next || "(set NEXT:)"}`, W / 2, 980);
  }
  drawCameraNotes(ctx, shot);
  for (const line of shot.lines) {
    if (localT >= line.start && localT < line.end) {
      drawLine(ctx, line, places);
    }
  }
};
