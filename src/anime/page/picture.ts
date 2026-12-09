import { placeSubjects, setViewOf } from "../engine/layout";
import { FEMALE, MALE, skeleton } from "../engine/rig";
import { type PropAt, propsAt, type Staged } from "../engine/stage";
import type { Episode, Shot } from "../engine/types";
import { hash, TAU } from "../engine/util";
import { EXPRESSIONS } from "../engine/vocab";
import { drawBackground, drawCrowd, drawSetFront, resetSetSpan, setHasFront, setSetSpan } from "../render/backgrounds";
import { bodyMode } from "../render/body-mode";
import { modelled } from "../render/body3d/index";
import { drawCast } from "../render/final";
import { LOOK_TABLE } from "../render/looks";
import { type Mood, treatPlate } from "../render/style";
import { betaFlash, focusLines, gloomLines, sparkles, speedLines } from "./effects";
import type { Figure, Plan } from "./frame";

type Ctx2D = CanvasRenderingContext2D;

export type PictureMode = "final" | "name";

/** Effects that take the place of the set: the panel becomes lines on white, or a flash on black. */
const BEHIND: Record<string, "focus" | "speed" | "beta" | "gloom"> = {
  focus: "focus",
  speedlines: "focus",
  "snap-zoom": "focus",
  speed: "speed",
  beta: "beta",
  flash: "beta",
  whiteout: "beta",
  gloomlines: "gloom",
};

const PRIORITY = ["beta", "gloom", "speed", "focus"] as const;

/** Which effect background a shot asks for, if any. */
export const backdropOf = (shot: Shot) => {
  const asked = new Set(shot.fx.map((f) => BEHIND[f]).filter(Boolean));
  return PRIORITY.find((p) => asked.has(p)) ?? null;
};

const moodOf = (shot: Shot): Mood => {
  if (shot.fx.includes("dark") || shot.location === "black") {
    return "night";
  }
  return shot.location === "coffin" ? "deep" : "day";
};

/** The way the panel's subject is travelling, for speed lines: along its move, or the way it faces. */
const travelAngle = (plan: Plan) => {
  const lead = plan.figures.find((f) => !f.fg);
  if (!lead) {
    return 0;
  }
  const moves = lead.staged.subject.moves ?? [];
  const across = moves.some((m) => /^(enter|exit|lunge|advance|back|run)/.test(m.verb));
  const toward = moves.some((m) => m.verb === "flee" || m.verb === "approach");
  if (toward && !across) {
    return Math.PI / 2;
  }
  return 0;
};

/** The point an effect aims at, in canvas pixels: the face the panel is about, or the middle of the panel. */
const aimOf = (plan: Plan, s: number) => {
  const lead = plan.figures.find((f) => !f.fg);
  const { view } = plan;
  if (!lead) {
    return { x: view.w * 0.5 * s, y: view.h * 0.45 * s, r: Math.min(view.w, view.h) * 0.12 * s };
  }
  return { x: (lead.face.x - view.x) * s, y: (lead.face.y - view.y) * s, r: lead.face.r * s };
};

/** A borderless panel's set fades into the paper at its edges, before it is toned, so the fade prints as thinning dots. */
const fadeEdges = (ctx: Ctx2D, w: number, h: number) => {
  const f = Math.min(w, h) * 0.16;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
    [0, 0, f, 0, 0, 0, f, h],
    [w, 0, w - f, 0, w - f, 0, f, h],
    [0, 0, 0, f, 0, 0, w, f],
    [0, h, 0, h - f, 0, h - f, w, f],
  ] as const) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  }
  ctx.restore();
};

const facesOf = (plan: Plan, s: number) =>
  plan.figures.map((f) => ({ x: (f.face.x - plan.view.x) * s, y: (f.face.y - plan.view.y) * s, r: f.face.r * s * 1.2 }));

/**
 * Draw a panel's picture in the manga finish: the set (or the effect that
 * stands in for it) printed in screentone, then the cast and what they hold
 * in ink and sheets with a white gap round each figure, then sparkles. No
 * captions, no banner: the lettering is the page's job.
 */
/** A still never catches anyone mid-blink (head.ts): the moment is nudged, by a fraction of a second, until every eye is open. */
const openEyed = (time: number, staged: Staged[]) => {
  for (let d = 0; d < 0.4; d += 0.02) {
    const at = time + d;
    // the cast is drawn on the video's frames, twelve a second (final.ts)
    const frame = Math.floor(at * 12) / 12;
    if (staged.every((s) => (frame + hash(s.subject.id) * 3) % 3.4 <= 3.26)) {
      return at;
    }
  }
  return time;
};

/** A room seen through a longer lens: the piece of it where the figure stands. */
const roomLens = (ctx: Ctx2D, shot: Shot) => {
  const room = setViewOf(shot, placeSubjects(shot));
  if (room) {
    ctx.translate(room.toX, room.toY);
    ctx.scale(room.scale, room.scale);
    ctx.translate(-room.fromX, -room.fromY);
  }
};

let frontCanvas: HTMLCanvasElement | null = null;

/** The set's counter, on a layer of its own under the set's lens, printed as the set is and laid over the panel. */
const paintFront = (ctx: Ctx2D, shot: Shot, lens: () => void) => {
  if (!frontCanvas) {
    frontCanvas = document.createElement("canvas");
  }
  frontCanvas.width = ctx.canvas.width;
  frontCanvas.height = ctx.canvas.height;
  const fctx = frontCanvas.getContext("2d");
  if (!fctx) {
    return;
  }
  const base = ctx.getTransform();
  fctx.setTransform(base);
  // the lens is the panel's: the caller sets it on the panel, and the layer takes the same
  ctx.save();
  lens();
  fctx.setTransform(ctx.getTransform());
  ctx.restore();
  drawSetFront(fctx, shot);
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  treatPlate(fctx, moodOf(shot));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(frontCanvas, 0, 0);
  ctx.restore();
};

const drawFinal = (canvas: HTMLCanvasElement, episode: Episode, plan: Plan, k: number, fade: boolean) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const { shot, view, t, staged } = plan;
  const s = canvas.width / view.w;
  const time = openEyed(shot.start + t, staged);
  const world = () => ctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const backdrop = backdropOf(shot);
  const aim = aimOf(plan, s);
  const seed = `${shot.index}:${shot.src}`;
  if (backdrop === "focus") {
    focusLines(ctx, canvas.width, canvas.height, aim, aim.r * 1.6, seed, k);
  } else if (backdrop === "speed") {
    speedLines(ctx, canvas.width, canvas.height, travelAngle(plan), seed, k);
  } else if (backdrop === "beta") {
    betaFlash(ctx, canvas.width, canvas.height, aim, seed, k);
  } else if (backdrop === "gloom") {
    // gloom hangs from the top of a bare panel: on a dark set it would not show
    gloomLines(ctx, canvas.width, canvas.height, seed, k);
  } else {
    world();
    roomLens(ctx, shot);
    const pad = Math.max(view.w, view.h) * 0.3;
    setSetSpan(view.x - pad, view.x + view.w + pad, view.y - pad, view.y + view.h + pad);
    drawBackground(ctx, shot, t, time);
    if (shot.subjects.some((x) => x.id === "crowd")) {
      drawCrowd(ctx, shot, time);
    }
    resetSetSpan();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (fade) {
      fadeEdges(ctx, canvas.width, canvas.height);
    }
    treatPlate(ctx, moodOf(shot));
  }
  if (fade && backdrop) {
    fadeEdges(ctx, canvas.width, canvas.height);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (shot.location === "gloom" && backdrop !== "gloom") {
    gloomLines(ctx, canvas.width, canvas.height, seed, k);
  }
  world();
  // whoever stands back behind a counter is drawn first, and the counter over them
  const behind = backdrop === null && setHasFront(shot) ? staged.filter((x) => x.subject.flags.includes("far")) : [];
  if (behind.length > 0) {
    drawCast(ctx, episode, shot, behind, t, time, t);
    paintFront(ctx, shot, () => {
      world();
      roomLens(ctx, shot);
    });
    world();
    drawCast(
      ctx,
      episode,
      shot,
      staged.filter((x) => !behind.includes(x)),
      t,
      time,
      t
    );
  } else {
    drawCast(ctx, episode, shot, staged, t, time, t);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (shot.fx.includes("sparkle")) {
    sparkles(ctx, canvas.width, canvas.height, facesOf(plan, s), seed, k);
  }
};

// ---------------------------------------------------------------- the name: a rough

const PENCIL = "#4a5a8c";
const FAINT = "#aab3cf";
const RED = "#d8433b";
const SANS = '"Nunito", system-ui, sans-serif';

const buildOf = (episode: Episode, id: string) => (LOOK_TABLE[episode.cast[id]?.look ?? ""]?.male ? MALE : FEMALE);
const modelledOf = (episode: Episode, id: string) => {
  const look = LOOK_TABLE[episode.cast[id]?.look ?? ""];
  return bodyMode() === "3d" && look !== undefined && modelled(look);
};

/** A face blocked in: the egg, the eye line, the brows and mouth of the expression. */
const roughFace = (ctx: Ctx2D, staged: Staged, unit: number) => {
  const spec = EXPRESSIONS[staged.subject.expr] ?? EXPRESSIONS.neutral;
  if (!spec) {
    return;
  }
  const turn = staged.away ? 0 : staged.turn;
  const shift = turn * 0.34;
  ctx.lineWidth = unit * 1.2;
  ctx.strokeStyle = FAINT;
  ctx.beginPath();
  ctx.ellipse(shift * 0.7, 0, Math.abs(shift) * 0.9 + 0.04, 1, 0, 0, TAU);
  ctx.moveTo(-0.96, 0.18);
  ctx.quadraticCurveTo(shift, 0.3, 0.96, 0.18);
  ctx.stroke();
  if (staged.away) {
    return;
  }
  ctx.strokeStyle = PENCIL;
  ctx.lineWidth = unit * 2;
  for (const side of [-1, 1]) {
    const ex = shift + side * 0.38;
    ctx.beginPath();
    if (spec.happyEyes) {
      ctx.arc(ex, 0.26, 0.15, Math.PI, 0);
    } else {
      ctx.ellipse(ex, 0.2, 0.13, Math.max(0.03, 0.15 * spec.open), 0, 0, TAU);
    }
    ctx.stroke();
    const tilt = spec.brow * 0.16;
    const by = -0.14 - spec.browUp * 0.18;
    ctx.beginPath();
    ctx.moveTo(ex - side * 0.19, by + tilt);
    ctx.lineTo(ex + side * 0.19, by - tilt);
    ctx.stroke();
  }
  ctx.beginPath();
  const my = 0.64;
  if (spec.mouth === "smile" || spec.mouth === "smirk" || spec.mouth === "laugh") {
    ctx.arc(shift, my - 0.12, 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
  } else if (spec.mouth === "frown" || spec.mouth === "wavy") {
    ctx.arc(shift, my + 0.2, 0.2, 1.15 * Math.PI, 1.85 * Math.PI);
  } else if (spec.mouth === "flat" || spec.mouth === "tiny") {
    ctx.moveTo(shift - 0.13, my);
    ctx.lineTo(shift + 0.13, my);
  } else {
    ctx.ellipse(shift, my, 0.13, 0.12, 0, 0, TAU);
  }
  ctx.stroke();
};

/** A figure as a name draws it: a pencil mannequin with the build, gesture and face of the finished one. */
const roughFigure = (ctx: Ctx2D, episode: Episode, staged: Staged, px: number) => {
  const build = buildOf(episode, staged.subject.id);
  // built facing right and mirrored by the transform, as the finished figure is
  const sk = skeleton({ ...staged, turn: 1 }, build);
  const facing = staged.turn < 0 ? -1 : 1;
  const unit = px / staged.u;
  const dark = staged.subject.flags.includes("silhouette") || staged.subject.flags.includes("fg");
  ctx.save();
  ctx.translate(staged.x, staged.y + sk.drop * staged.u);
  ctx.scale(staged.u * facing, staged.u);
  ctx.rotate(sk.lean);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = PENCIL;
  ctx.fillStyle = dark ? "#c9cfe2" : "rgba(255,255,255,0.85)";
  ctx.lineWidth = unit * 1.8;
  ctx.beginPath();
  ctx.moveTo(-build.shoulderW, build.shoulderY);
  ctx.quadraticCurveTo(0, build.shoulderY - 0.25, build.shoulderW, build.shoulderY);
  ctx.lineTo(build.waistW, build.waistY);
  if (build === FEMALE) {
    ctx.lineTo(2.1, build.floorY - sk.drop);
    ctx.lineTo(-2.1, build.floorY - sk.drop);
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
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 0.95);
  ctx.lineTo(0, build.shoulderY);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, -0.05);
  ctx.scale(1.25, 1.25);
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.96, 1.04, 0, 0, TAU);
  ctx.fill();
  ctx.lineWidth = unit * 2.2;
  ctx.stroke();
  ctx.scale(facing, 1);
  roughFace(ctx, { ...staged, turn: Math.abs(staged.turn) }, unit);
  ctx.restore();
  ctx.restore();
};

const roughProp = (ctx: Ctx2D, prop: PropAt, px: number) => {
  const tall = prop.kind === "paper" || prop.kind === "page" || prop.kind === "letter";
  const w = prop.u * (tall ? 1.5 : 0.8);
  const h = prop.u * (tall ? 2 : 1.3);
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = RED;
  ctx.lineWidth = px * 2;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.restore();
};

/** The name's note on a panel: its framing, its set, and the effects written in. */
export const noteOf = (shot: Shot) => {
  const fx = shot.fx.filter((f) => ["focus", "speedlines", "snap-zoom", "speed", "beta", "flash", "whiteout", "sparkle", "gloomlines", "dark"].includes(f));
  return [shot.framing, shot.location.toUpperCase(), ...fx.map((f) => f.toUpperCase())].join(" · ");
};

const label = (ctx: Ctx2D, text: string, x: number, y: number, size: number, color: string) => {
  ctx.font = `800 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};

/** The rough of a panel: a horizon and the set's name, the effect written in, pencil mannequins, props as red boxes. */
const drawRough = (canvas: HTMLCanvasElement, episode: Episode, plan: Plan, k: number) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const { shot, view, staged } = plan;
  const s = canvas.width / view.w;
  const px = k / s;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#fdfcf8";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const backdrop = backdropOf(shot);
  const aim = aimOf(plan, s);
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 1.4 * k;
  if (backdrop === "focus" || backdrop === "beta") {
    const r = Math.hypot(canvas.width, canvas.height);
    for (let i = 0; i < 28; i += 1) {
      const a = (i / 28) * TAU + hash(`${shot.index}:${i}`) * 0.1;
      ctx.beginPath();
      ctx.moveTo(aim.x + Math.cos(a) * aim.r * 2, aim.y + Math.sin(a) * aim.r * 2);
      ctx.lineTo(aim.x + Math.cos(a) * r, aim.y + Math.sin(a) * r);
      ctx.stroke();
    }
  } else if (backdrop === "speed") {
    for (let i = 0; i < 14; i += 1) {
      const y = ((i + 0.5) / 14) * canvas.height;
      ctx.beginPath();
      ctx.moveTo(canvas.width * hash(`a${i}`) * 0.3, y);
      ctx.lineTo(canvas.width * (0.7 + hash(`b${i}`) * 0.3), y);
      ctx.stroke();
    }
  } else if (backdrop === "gloom") {
    for (let i = 0; i < 16; i += 1) {
      const x = ((i + 0.5) / 16) * canvas.width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height * (0.25 + hash(`g${i}`) * 0.3));
      ctx.stroke();
    }
  } else if (!["white", "black", "void", "roses", "sky", "gloom"].includes(shot.location)) {
    const horizon = (930 - view.y) * s;
    ctx.setLineDash([10 * k, 8 * k]);
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(canvas.width, horizon);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
  const order = [...staged].sort((a, b) => a.u - b.u);
  for (const place of order) {
    roughFigure(ctx, episode, place, px);
  }
  const held = propsAt(shot, plan.t, staged, (id) => buildOf(episode, id), (id) => modelledOf(episode, id));
  for (const prop of held) {
    roughProp(ctx, prop, px);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const f of plan.figures) {
    const name = (episode.cast[f.id]?.name ?? f.id).split(" ")[0]?.toUpperCase() ?? f.id;
    const x = (f.face.x - view.x) * s;
    const y = (f.face.y - view.y + f.face.r * 1.25) * s + 12 * k;
    label(ctx, `${name} · ${f.staged.subject.expr}`, x, Math.min(canvas.height - 14 * k, y), 15 * k, PENCIL);
  }
};

/** Draw a panel's picture into its own canvas, which spans the panel's box at `k` canvas pixels per page pixel. */
export const drawPicture = (canvas: HTMLCanvasElement, episode: Episode, plan: Plan, mode: PictureMode, k: number, fade = false) => {
  if (mode === "name") {
    drawRough(canvas, episode, plan, k);
  } else {
    drawFinal(canvas, episode, plan, k, fade);
  }
};

export type { Figure };
