type Ctx2D = CanvasRenderingContext2D;

/**
 * A grown man standing against the light, drawn as one shape for shots where
 * a figure is only an outline. The rig's heads are large, as drawn anime heads
 * are, and a rig figure filled black reads as a boy; this one is eight heads
 * tall, with shoulders, a knee-length open coat, light between the arm and the
 * body and between the legs.
 *
 * Points are in figure units: x across from the centre line, y from the crown
 * (0) to the floor (1), both as fractions of the figure's height.
 */
type Pt = readonly [number, number];

const COAT: Pt[] = [
  [-0.024, 0.118],
  [-0.05, 0.142],
  [-0.128, 0.16],
  [-0.142, 0.19],
  [-0.108, 0.25],
  [-0.09, 0.4],
  [-0.112, 0.61],
  [-0.026, 0.622],
  [-0.004, 0.55],
  [0.022, 0.625],
  [0.135, 0.606],
  [0.094, 0.4],
  [0.108, 0.25],
  [0.142, 0.19],
  [0.128, 0.16],
  [0.05, 0.142],
  [0.024, 0.118],
];

const ARMS: Pt[][] = [
  [
    [-0.142, 0.175],
    [-0.168, 0.36],
    [-0.158, 0.5],
    [-0.162, 0.552],
    [-0.14, 0.566],
    [-0.126, 0.5],
    [-0.128, 0.36],
    [-0.106, 0.22],
  ],
  [
    [0.142, 0.175],
    [0.163, 0.36],
    [0.15, 0.5],
    [0.152, 0.55],
    [0.13, 0.562],
    [0.118, 0.5],
    [0.124, 0.36],
    [0.106, 0.22],
  ],
];

const LEGS: Pt[][] = [
  [
    [-0.1, 0.58],
    [-0.104, 0.8],
    [-0.098, 0.955],
    [-0.135, 0.99],
    [-0.13, 1],
    [-0.052, 1],
    [-0.05, 0.955],
    [-0.036, 0.8],
    [-0.012, 0.58],
  ],
  [
    [0.1, 0.58],
    [0.096, 0.8],
    [0.086, 0.955],
    [0.118, 0.992],
    [0.112, 1],
    [0.04, 1],
    [0.04, 0.955],
    [0.03, 0.8],
    [0.012, 0.58],
  ],
];

/** Short hair with a little lift at the crown, so the head is not a ball. */
const HAIR: Pt[] = [
  [-0.05, 0.07],
  [-0.056, 0.03],
  [-0.036, 0.002],
  [-0.006, -0.008],
  [0.014, 0.001],
  [0.03, -0.006],
  [0.05, 0.022],
  [0.053, 0.07],
];

const trace = (ctx: Ctx2D, points: Pt[], x: number, top: number, h: number) => {
  ctx.beginPath();
  for (const [i, point] of points.entries()) {
    const px = x + point[0] * h;
    const py = top + point[1] * h;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();
};

/** The man, `h` pixels tall, standing with his feet at `feet` on the centre line `x`. */
export const drawStandingMan = (ctx: Ctx2D, x: number, feet: number, h: number) => {
  const top = feet - h;
  ctx.save();
  // one opaque shape: whatever fill the caller left behind must not show through where the pieces overlap
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#000000";
  for (const leg of LEGS) {
    trace(ctx, leg, x, top, h);
  }
  for (const arm of ARMS) {
    trace(ctx, arm, x, top, h);
  }
  trace(ctx, COAT, x, top, h);
  // head, ears and hair
  ctx.beginPath();
  ctx.ellipse(x, top + 0.066 * h, 0.046 * h, 0.06 * h, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * 0.047 * h, top + 0.074 * h, 0.009 * h, 0.016 * h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  trace(ctx, HAIR, x, top, h);
  ctx.restore();
};
