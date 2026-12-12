import {
  applyCamera,
  BANNER,
  CONTENT_TOP,
  H,
  type Placement,
  OVERLAYS,
  SAFE,
  W,
} from "../engine/layout";
import { yawFor } from "../engine/body";
import { axesOf, type FigureIn3d, project, shotWorldOf, stagingOn } from "../engine/camera";
import { shotIn3d } from "../engine/marks";
import { type Build, FEMALE, skeleton } from "../engine/rig";
import type { WorldCam } from "./set3d/index";
import { cameraOf, captionPlaces, type PropAt, propsAt, stageAt } from "../engine/stage";
import type { Beat, Episode, Line, Shot } from "../engine/types";
import { formatTime, hash, TAU } from "../engine/util";
import { EXPRESSIONS, LOCATIONS } from "../engine/vocab";
import { buildOf, LOOK_TABLE } from "./looks";
import { FONT_MONO, roundRect, wrapWords } from "./text";
import { drawVehicle } from "../page/vehicle";

type Ctx2D = CanvasRenderingContext2D;

const PAPER = "#f3f0e8";
const INK = "#26335c";
const FAINT = "#b9bfd4";
const RED = "#d8433b";

/** A truck written among the subjects, roughed in pencil on the set's floor where the final frame stands it. */
const drawVehicleMarks = (ctx: Ctx2D, shot: Shot) => {
  for (const v of shot.vehicles ?? []) {
    const x = v.across ?? v.x;
    drawVehicle(
      ctx,
      { kind: v.kind, lights: v.lights, depth: v.depth, low: v.low, x, driverWords: [], door: false },
      { ink: INK, paper: PAPER, px: 2, tone: (cover) => `rgba(38,51,92,${(cover * 0.4).toFixed(3)})` },
      false
    );
  }
};
const SANS = '"Nunito", system-ui, sans-serif';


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

/** The mannequin has the build the finished figure will have. */
const lookFor = (episode: Episode, id: string) => LOOK_TABLE[episode.cast[id]?.look ?? ""];
const buildFor = (episode: Episode, id: string, flags: readonly string[] = []): Build => {
  const look = lookFor(episode, id);
  return look ? buildOf(look, flags) : FEMALE;
};

/** A held thing, blocked in: a red box with its name. */
const drawPropMark = (ctx: Ctx2D, prop: PropAt) => {
  const w = prop.u * (prop.kind === "paper" || prop.kind === "page" ? 1.6 : 0.8);
  const h = prop.u * (prop.kind === "paper" || prop.kind === "page" ? 2.1 : 1.3);
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = RED;
  ctx.lineWidth = 5;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.restore();
  ctx.fillStyle = RED;
  ctx.font = `800 26px ${SANS}`;
  ctx.textAlign = "center";
  ctx.fillText(prop.kind.toUpperCase(), prop.x, prop.y - h / 2 - 10);
};

/** An object insert: the thing as a box filling the frame (a sword lies along the diagonal), named, with its surface. */
const drawObjectMark = (ctx: Ctx2D, shot: Shot) => {
  const obj = shot.object;
  if (!obj) {
    return;
  }
  const sword = obj.kind.startsWith("sword");
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(sword ? Math.atan2(W, H) : 0.2);
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = RED;
  ctx.lineWidth = 6;
  const w = sword ? 150 : 520;
  const h = sword ? 1700 : 820;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.restore();
  ctx.fillStyle = RED;
  ctx.font = `800 44px ${SANS}`;
  ctx.textAlign = "center";
  const name = [obj.kind, ...obj.states].join(":").toUpperCase();
  ctx.fillText(`OBJECT ${name}`, W / 2, H * 0.72);
  ctx.font = `700 34px ${SANS}`;
  ctx.fillText(`on ${obj.on ?? "the set's surface"}${obj.time ? `, ${obj.time}` : ""}`, W / 2, H * 0.72 + 50);
};

/** Where a figure travels during the shot: a red arrow from where it starts to where it ends, as a storyboard draws it. */
const drawTravel = (ctx: Ctx2D, shot: Shot) => {
  const from = stageAt(shot, 0);
  const to = stageAt(shot, Math.max(0, shot.duration - 0.05));
  for (const [i, end] of to.entries()) {
    const start = from[i];
    if (!start) {
      continue;
    }
    // someone who comes in or goes out starts or ends off the edge they use
    const x0 = start.hidden ? (end.x < W / 2 ? -40 : W + 40) : start.x;
    const x1 = end.hidden ? ((end.subject.moves ?? []).some((m) => m.verb === "exit-l") ? -40 : W + 40) : end.x;
    const y0 = start.y + start.u * 5;
    const y1 = end.y + end.u * 5;
    if (Math.hypot(x1 - x0, y1 - y0) < end.u * 0.8) {
      continue;
    }
    const a = Math.atan2(y1 - y0, x1 - x0);
    ctx.save();
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    ctx.lineWidth = 8;
    ctx.setLineDash([22, 14]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(x1, y1);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-34, -22);
    ctx.lineTo(-34, 22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
};

/**
 * Which way a figure stood in the world faces, ticked at its hips: a red ring round it and an arrow out level from
 * it, drawn through the lens (pointing up the frame is facing away from the lens, down it toward the lens).
 */
const drawFacing = (ctx: Ctx2D, cam: WorldCam, f: FigureIn3d) => {
  const feet = f.stood.feet;
  const toLens = norm2([cam.pos[0] - feet[0], cam.pos[2] - feet[2]]);
  const right = axesOf(cam).right;
  const across = norm2([right[0], right[2]]);
  const faced = f.faced;
  const turn = f.place.turn;
  const yaw = faced ? faced.yaw : yawFor(turn);
  const sign = faced ? faced.sign : turn < 0 ? -1 : 1;
  const away = faced ? faced.away : Boolean(f.place.away) || f.place.subject.flags.includes("fg");
  const base = away ? [-toLens[0], -toLens[1]] : toLens;
  const dx = (base[0] ?? 0) * Math.cos(yaw) + across[0] * sign * Math.sin(yaw);
  const dz = (base[1] ?? 0) * Math.cos(yaw) + across[1] * sign * Math.sin(yaw);
  // (at the hips, so a medium shot that cuts off the feet still shows it)
  const y = feet[1] + TICK_AT;
  const a = project(cam, [feet[0], y, feet[2]]);
  const b = project(cam, [feet[0] + dx * TICK, y, feet[2] + dz * TICK]);
  if (!(a && b)) {
    return;
  }
  ctx.save();
  ctx.strokeStyle = RED;
  ctx.fillStyle = RED;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(a.x, a.y, 22, 9, 0, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.translate(b.x, b.y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-18, -14);
  ctx.lineTo(-18, 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

/** How long a facing tick is, and how high over the floor it is drawn (metres). */
const TICK = 0.55;
const TICK_AT = 0.95;

const norm2 = (v: [number, number]): [number, number] => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

/** Where a figure travels during the shot, as the world staging stands it: from its feet at the start to its feet at the end. */
const drawTravelSeen = (ctx: Ctx2D, episode: Episode, shot: Shot) => {
  const t1 = Math.max(0, shot.duration - 0.05);
  const from = shotWorldOf(episode, shot, 0, stageAt(shot, 0)).figures;
  const to = shotWorldOf(episode, shot, t1, stageAt(shot, t1)).figures;
  for (const end of to) {
    const start = from.find((f) => f.index === end.index);
    if (!start || start.place.subject.flags.includes("fg")) {
      continue;
    }
    const x0 = start.place.hidden ? (end.floor.x < W / 2 ? -40 : W + 40) : start.floor.x;
    const x1 = end.place.hidden ? ((end.place.subject.moves ?? []).some((m) => m.verb === "exit-l") ? -40 : W + 40) : end.floor.x;
    const y0 = start.floor.y;
    const y1 = end.floor.y;
    if (Math.hypot(x1 - x0, y1 - y0) < end.place.u * 0.8) {
      continue;
    }
    ctx.save();
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    ctx.lineWidth = 8;
    ctx.setLineDash([22, 14]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(x1, y1);
    ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-34, -22);
    ctx.lineTo(-34, 22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
};

const drawMannequin = (
  ctx: Ctx2D,
  episode: Episode,
  place: Placement,
  shot: Shot
) => {
  const build = buildFor(episode, place.subject.id, place.subject.flags);
  const sk = skeleton(place, build);
  const silhouette = place.subject.flags.includes("silhouette") || place.subject.flags.includes("fg");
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
  if (!lookFor(episode, place.subject.id)?.male) {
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
  const name = (episode.cast[place.subject.id]?.name ?? place.subject.id).toUpperCase();
  const label = `${name} · ${place.subject.expr}${place.subject.pose === "idle" ? "" : ` · ${place.subject.pose}`}`;
  const size = shot.framing === "WS" ? 26 : 34;
  ctx.font = `900 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  const tw = ctx.measureText(label).width + 28;
  const ly = Math.max(place.y - place.u * 1.32, CONTENT_TOP + 44);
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
    boxedText(ctx, line.text, { y: CONTENT_TOP + 90, size: 44 });
  } else if (line.kind === "tag") {
    const first = places[0];
    const y = first ? Math.min(first.y + first.u * 1.5, 1180) : 1100;
    boxedText(ctx, `TAG: ${line.text}`, { y, size: 36, color: "#8a6a12" });
  } else if (line.kind === "system") {
    boxedText(ctx, `[SYSTEM] ${line.text}`, {
      y: CONTENT_TOP + 100,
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

/** What each figure does in the shot, as the script has it: a storyboard's action column. */
const moveNotes = (shot: Shot) => {
  const notes: string[] = [];
  for (const subject of shot.subjects) {
    const chain = (beats: Beat[] | undefined) => (beats && beats.length > 1 ? [beats.map((b) => b.name).join(">")] : []);
    const moves = (subject.moves ?? []).map((m) => m.verb);
    const all = [...chain(subject.exprs), ...chain(subject.poses), ...moves];
    if (moves.length > 0 || (subject.poses?.length ?? 0) > 1) {
      notes.push(`${subject.id}: ${all.join(", ")}`);
    }
  }
  return notes;
};

const drawCameraNotes = (ctx: Ctx2D, shot: Shot) => {
  ctx.font = `800 26px ${SANS}`;
  ctx.textAlign = "left";
  let row = H - SAFE.bottom + 44;
  for (const note of moveNotes(shot)) {
    const w = ctx.measureText(note).width + 28;
    ctx.fillStyle = INK;
    roundRect(ctx, SAFE.left, row - 30, w, 42, 21);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(note, SAFE.left + 14, row);
    row += 50;
  }
  ctx.font = `800 30px ${SANS}`;
  ctx.textAlign = "right";
  let y = CONTENT_TOP + 50;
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

/** The pinned banner, blocked out where the final render puts it. */
const drawBannerBlock = (ctx: Ctx2D, episode: Episode) => {
  ctx.save();
  ctx.fillStyle = "rgba(38,51,92,0.9)";
  ctx.fillRect(0, BANNER.top, W, BANNER.height);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.font = `800 26px ${SANS}`;
  ctx.fillText(`EP ${episode.episode}  ${episode.title}`.slice(0, 52), SAFE.left, BANNER.top + 48);
  ctx.font = `800 36px ${SANS}`;
  for (const [i, row] of wrapWords(ctx, episode.hookline || "(set HOOKLINE:)", W - SAFE.left - SAFE.right).slice(0, 2).entries()) {
    ctx.fillText(row.words.map((w) => w.text).join(" "), SAFE.left, BANNER.top + 96 + i * 44);
  }
  ctx.restore();
};

// one colour per app: Reels red, Shorts blue
const OVERLAY_TINTS = ["216,67,59", "38,110,200"];

const hatch = (ctx: Ctx2D, tint: string, x: number, y: number, w: number, h: number, label: string, row: number) => {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = `rgba(${tint},0.14)`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = `rgba(${tint},0.4)`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let d = -h + row * 13; d < w; d += 26) {
    ctx.moveTo(x + d, y + h);
    ctx.lineTo(x + d + h, y);
  }
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = `rgba(${tint},0.85)`;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  if (label) {
    ctx.font = `700 24px ${FONT_MONO}`;
    ctx.textAlign = "left";
    const tw = ctx.measureText(label).width + 20;
    const lx = Math.min(x + 8, W - tw - 8);
    ctx.fillStyle = `rgba(${tint},0.92)`;
    ctx.fillRect(lx, y + h - 42 - row * 38, tw, 34);
    ctx.fillStyle = "#fff";
    ctx.fillText(label, lx + 10, y + h - 17 - row * 38);
  }
  ctx.restore();
};

/** Block out everything Reels and Shorts lay over the video, and the area left for us. */
export const drawGuides = (
  ctx: Ctx2D,
  episode: Episode,
  shot: Shot,
  t: number
) => {
  ctx.save();
  for (const [i, app] of OVERLAYS.entries()) {
    const tint = OVERLAY_TINTS[i % OVERLAY_TINTS.length] ?? "216,67,59";
    hatch(ctx, tint, 0, 0, W, app.top, `${app.name} TOP BAR`, i);
    hatch(ctx, tint, app.rail.x, app.rail.top, W - app.rail.x, app.rail.bottom - app.rail.top, `${app.name} BUTTONS`, i);
    hatch(ctx, tint, 0, app.caption, W, H - app.caption, `${app.name} ACCOUNT + CAPTION`, i);
    hatch(ctx, tint, 0, app.top, app.crop, app.caption - app.top, "", i);
    hatch(ctx, tint, W - app.crop, app.top, app.crop, app.rail.top - app.top, "", i);
  }
  // what is left for lettering
  ctx.strokeStyle = "rgba(38,51,92,0.8)";
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.strokeRect(
    SAFE.left,
    CONTENT_TOP,
    W - SAFE.left - SAFE.right,
    H - CONTENT_TOP - SAFE.bottom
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
  const places = captionPlaces(shot);
  const cam = cameraOf(shot, localT);
  const staged = stageAt(shot, localT);
  // (the world staging, in the cel finish's 3D sets: the figures where the shot's lens sees them stood in the room)
  const world = stagingOn() && shotIn3d(shot) ? shotWorldOf(episode, shot, localT, staged) : null;

  ctx.save();
  applyCamera(ctx, cam);
  drawSet(ctx, shot);
  drawVehicleMarks(ctx, shot);
  if (shot.subjects.some((s) => s.id === "crowd")) {
    drawCrowd(ctx, shot);
  }
  if (!world) {
    drawTravel(ctx, shot);
    for (const place of staged) {
      if (!place.hidden) {
        drawMannequin(ctx, episode, place, shot);
      }
    }
    for (const prop of propsAt(shot, localT, staged, (id) => buildFor(episode, id))) {
      drawPropMark(ctx, prop);
    }
  }
  if (shot.object) {
    drawObjectMark(ctx, shot);
  }
  ctx.restore();
  if (world) {
    // the lens moves itself: what it sees is not moved again by the 2D camera
    drawTravelSeen(ctx, episode, shot);
    const seenPlaces = staged.map((st, i) => world.figures.find((f) => f.index === i)?.place ?? st);
    for (const f of [...world.figures].sort((a, b) => b.depth - a.depth)) {
      if (!f.place.hidden) {
        drawFacing(ctx, world.cam, f);
        drawMannequin(ctx, episode, f.place, shot);
      }
    }
    for (const prop of propsAt(shot, localT, seenPlaces, (id) => buildFor(episode, id))) {
      drawPropMark(ctx, prop);
    }
  }
  ctx.save();
  applyCamera(ctx, cam);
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
  if (!shot.fx.includes("end")) {
    drawBannerBlock(ctx, episode);
  }
  drawCameraNotes(ctx, shot);
  for (const line of shot.lines) {
    if (line.kind !== "snd" && localT >= line.start && localT < line.end) {
      drawLine(ctx, line, places);
    }
  }
};
