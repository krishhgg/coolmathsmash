import { SHADE_SIDE, band } from '../../../render/rig/shade';
import type { Paint, PathShape } from '../../../render/rig/types';
import {
  LINE,
  arc,
  blob,
  capsule,
  ellipse,
  ink,
  inkedFill,
  n,
  part,
  poly,
  type Part,
  type Pt,
} from './shapes';

/**
 * Snail Bob, drawn from scratch in the Snail Bob games' Flash look and lit like the rest of the cast, from the upper
 * left (docs/art-style.md): a soft gradient and a glossy highlight on the shell, and three greens on the body. Each part
 * is drawn in its own bone's space (y down, facing right).
 *
 * A shaded form is filled with its shadow colour, and the part the light reaches is drawn over it. The outlines sit
 * where they did and all the shading, the shell's heavier line too, stays inside the forms. So none of it changes how
 * far down a part reaches, and motion.ts keeps his lowest point on the floor by that.
 */

const fill = (d: string, paint: Paint): PathShape => ({ d, fill: paint });
/** The outline round the shell and the eyes, half of it outside the form. */
const EDGE = 0.36;

/* ---------------------------------------------------------------- shell (shell bone: the shell's centre) */

const SHELL = blob([
  [-0.7, -4.9],
  [1.9, -4.35],
  [3.6, -2.5],
  [4.15, 0.4],
  [3.55, 3.45],
  [0.3, 4.2],
  [-3.2, 3.95],
  [-4.6, 1.7],
  [-4.55, -1.5],
  [-3.15, -3.95],
]);

/**
 * The dome with the light on `lit`, brightest round (cx, cy), and the rest of it in shadow. Its outline is heavier
 * towards the angle `shade`, inwards from the stroke.
 */
const dome = (lit: string, cx: number, cy: number, shade: number): PathShape[] => [
  fill(SHELL, 'shellLo'),
  fill(lit, {
    type: 'radial',
    cx,
    cy,
    r: 8.6,
    stops: [
      { offset: 0, color: 'shellHi' },
      { offset: 0.45, color: 'shell' },
      { offset: 1, color: 'shellLo' },
    ],
  }),
  ink(SHELL, EDGE),
  fill(band(SHELL, { towards: shade, width: 0.24, spread: 100, inset: 0.08, samples: 36 }), 'line'),
];

/** The shell dome: a tall rounded cap, flatter where it rests on the body, in shadow low on the right. */
export const shell = dome(
  blob([
    [-0.7, -4.8],
    [1.5, -4.28],
    [2.7, -2.6],
    [2.85, 0.1],
    [1.85, 2.3],
    [-0.6, 3.55],
    [-3.15, 3.8],
    [-4.5, 1.7],
    [-4.45, -1.5],
    [-3.08, -3.86],
  ]),
  -1.9,
  -2.9,
  SHADE_SIDE,
);
/** The glossy highlight, on its own slot so spins can hide it. */
export const gloss: PathShape[] = [
  fill(ellipse(-2.05, -3.45, 1.4, 0.48, -34), 'gloss'),
  fill(ellipse(-3.6, -2.05, 0.3, 0.24, -62), 'gloss'),
];

/** The same for a shell turned on its back edge, as he hangs from a ledge: still lit from the upper left there. */
export const shellHung = dome(
  blob([
    [-0.7, -4.8],
    [1.85, -4.26],
    [3.5, -2.45],
    [4.05, 0.4],
    [3.45, 3.35],
    [0.5, 4.1],
    [-1.7, 3.0],
    [-3.05, 1.0],
    [-3.3, -1.4],
    [-2.5, -3.6],
  ]),
  2.1,
  -2.6,
  SHADE_SIDE + 90,
);
export const glossHung: PathShape[] = [
  fill(ellipse(1.8, -3.3, 1.4, 0.48, 32), 'gloss'),
  fill(ellipse(3.35, -1.75, 0.3, 0.24, 62), 'gloss'),
];

/** And for a shell upside down, as he plunges on it. */
export const shellOver = dome(
  blob([
    [-0.3, -3.75],
    [1.9, -4.2],
    [3.5, -2.45],
    [4.05, 0.4],
    [3.45, 3.35],
    [0.3, 4.1],
    [-2.9, 3.8],
    [-3.3, 1.7],
    [-3.1, -0.7],
    [-2.0, -2.7],
  ]),
  2.4,
  1.4,
  SHADE_SIDE + 180,
);
/** One mark, as high up as the shell's mouth leaves room for. */
export const glossOver: PathShape[] = [fill(ellipse(3.42, 0.32, 0.95, 0.4, 84), 'gloss')];

/** And tipped forward on its front edge, as he slides on it. He hides the gloss there. */
export const shellTipped = dome(
  blob([
    [-0.7, -4.8],
    [0.9, -4.3],
    [1.7, -2.6],
    [2.2, -0.2],
    [2.55, 2.2],
    [0.1, 4.1],
    [-3.12, 3.86],
    [-4.5, 1.7],
    [-4.45, -1.5],
    [-3.08, -3.86],
  ]),
  -2.4,
  1.9,
  SHADE_SIDE - 90,
);

/**
 * The spiral: one broad band (about 1.6 turns) that widens as it winds out from the centre at the origin to its
 * outer end at angle `end` (degrees, 90 = down), as on the games' shells, with lighter segment ticks across it.
 */
export function spiralBand(
  r0: number,
  r1: number,
  w0: number,
  w1: number,
  turns: number,
  end: number,
): PathShape[] {
  const total = turns * Math.PI * 2;
  const steps = 56;
  const at = (i: number, side: number): Pt => {
    const t = i / steps;
    const a = (end * Math.PI) / 180 + total * (1 - t);
    const r = r0 + (r1 - r0) * t + side * (w0 + (w1 - w0) * t) * 0.5;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const idx = Array.from({ length: steps + 1 }, (_, i) => i);
  const coil = poly([...idx.map((i) => at(i, 1)), ...[...idx].reverse().map((i) => at(i, -1))]);
  const ticks = idx
    .filter((i) => i > 14 && i % 6 === 0 && i < steps)
    .map((i) => {
      const [ox, oy] = at(i, 0.55);
      const [ix, iy] = at(i, -0.55);
      return `M${ox.toFixed(3)} ${oy.toFixed(3)}L${ix.toFixed(3)} ${iy.toFixed(3)}`;
    })
    .join('');
  return [inkedFill(coil, 'spiral', LINE * 1.1), { d: ticks, stroke: { color: 'spiralHi', width: 0.1 } }];
}

/** The spiral (on the spin bone, so shell moves can spin it). */
export const spiral: PathShape[] = spiralBand(0.15, 2.75, 0.35, 1.15, 1.6, 70);
/**
 * The spiral turned a further quarter, half and three quarters clockwise: the cels of Shell Spin's rev, which
 * spins on the match clock while the move holds its rev frame.
 */
export const spiral2 = spiralBand(0.15, 2.75, 0.35, 1.15, 1.6, 160);
export const spiral3 = spiralBand(0.15, 2.75, 0.35, 1.15, 1.6, 250);
export const spiral4 = spiralBand(0.15, 2.75, 0.35, 1.15, 1.6, 340);

/** The lip: the wide, ridged mantle band where the shell rests on the body. */
const LIP = blob([
  [-3.8, 2.85, true],
  [-1.6, 4.15],
  [1.4, 4.4],
  [3.85, 3.75],
  [4.6, 2.3, true],
  [3.9, 1.95],
  [3.0, 2.75],
  [1.3, 3.2],
  [-1.5, 3.05],
]);
/** The light along the lip's upper edge. */
const LIP_TOP = blob([
  [-3.3, 2.96, true],
  [-1.5, 3.14],
  [1.3, 3.3],
  [3.06, 2.85],
  [3.92, 2.08, true],
  [4.32, 2.3, true],
  [3.3, 3.14],
  [1.4, 3.66],
  [-1.4, 3.5],
]);
export const lip: PathShape[] = [
  fill(LIP, 'lip'),
  fill(LIP_TOP, 'lipHi'),
  ink(LIP, LINE * 1.2),
  ink(
    'M-2.6 3.3Q-2.3 3.75 -2.05 3.9M-0.6 3.35Q-0.45 3.9 -0.3 4.2M1.1 3.35Q1.2 3.9 1.3 4.3M2.7 3.05Q2.95 3.5 3.1 3.9',
    0.12,
  ),
];

/** The shell's mouth from the side, dark inside: Bob pulled in, with his eyes peeking out (or not). */
const HOLE = ellipse(2.55, 2.7, 1.8, 1.1, -26);
export const lipHole: PathShape[] = [...lip, inkedFill(HOLE, 'hole', LINE * 1.2)];
export const lipPeek: PathShape[] = [
  ...lipHole,
  inkedFill(ellipse(1.95, 2.75, 0.55, 0.62), 'eye', 0.18),
  inkedFill(ellipse(3.0, 2.35, 0.55, 0.62), 'eye', 0.18),
  fill(ellipse(2.17, 2.8, 0.24, 0.3), 'pupil'),
  fill(ellipse(3.22, 2.4, 0.24, 0.3), 'pupil'),
];

/* ---------------------------------------------------------------- body (foot bone at the feet) */

const FRONT_X = 4.35;
const TAIL_X = -5.95;
/** Height of the frill bumps under the body: the body's own underside sits this far above the ground. */
const FRILL = 1.0;

/** The slug body: front rising into the neck, tail tapering back; the shell hides its top. */
const FOOT = `${blob(
  [
    [FRONT_X, -FRILL],
    [4.8, -1.2],
    [4.1, -1.95],
    [2.0, -2.35],
    [-1.0, -2.25],
    [-3.6, -1.75],
    [-5.2, -1.05],
    [TAIL_X, -0.3, true],
  ],
  false,
)}Q-5.2 -${FRILL} -4.6 -${FRILL}L${FRONT_X} -${FRILL}Z`;

/** The shadow of the shell along his back. */
const UNDER_SHELL = blob([
  [-4.5, -1.33, true],
  [-3.4, -1.75],
  [-1.0, -2.2],
  [2.0, -2.3],
  [3.9, -1.98, true],
  [2.2, -1.72],
  [-0.8, -1.6],
  [-3.0, -1.45],
]);

/** The lighter belly band along the underside. */
const BELLY = `M${FRONT_X} -${FRILL}L4.55 -1.12Q-0.6 -1.45 -4.9 -1.0L-4.6 -${FRILL}Z`;

/**
 * The frilly underside: a skirt of rounded, back-swept teeth hanging below the body, as on the games' Bob. A ripple
 * runs back along it (`phase` 0 to 1, one tooth-triplet per cycle), so crawls flip through the phases like cels.
 */
function skirt(phase: number): string {
  const teeth = 9;
  const x0 = 4.15;
  const x1 = -5.5;
  const w = (x0 - x1) / teeth;
  let d = `M${x0 + 0.1} ${-FRILL - 0.35}L${x0} ${-FRILL}`;
  for (let k = 0; k < teeth; k++) {
    const a = x0 - k * w;
    const wave = phase < 0 ? (k % 2 ? 0.86 : 1) : 0.8 + 0.2 * Math.cos(Math.PI * 2 * (k / 3 - phase));
    const ty = -FRILL + FRILL * Math.min(1, 0.55 + k * 0.15) * wave;
    const lean = phase < 0 ? 0 : 0.12 * Math.sin(Math.PI * 2 * (k / 3 - phase));
    d += `Q${n(a - w * 0.08)} ${n(ty)} ${n(a - w * (0.62 + lean))} ${n(ty)}Q${n(a - w * 0.86)} ${n(ty - 0.08)} ${n(a - w)} ${n(-FRILL)}`;
  }
  return `${d}L${x1 + 0.6} ${-FRILL - 0.3}Z`;
}

const footPart = (phase: number): Part => ({
  line: [inkedFill(skirt(phase), 'frill', LINE * 1.2), ...part(FOOT, []).line],
  fill: [
    fill(FOOT, 'body'),
    fill(UNDER_SHELL, 'bodySh'),
    fill(BELLY, 'belly'),
    fill(
      blob([
        [-5.45, -0.76],
        [-4.2, -1.44],
        [-2.9, -1.83],
        [-4.35, -1.3],
      ]),
      'bodyHi',
    ),
    fill(ellipse(-4.3, -1.2, 0.34, 0.18, -18), 'spot'),
    fill(ellipse(-3.1, -1.63, 0.3, 0.18, -10), 'spot'),
    fill(ellipse(-5.02, -1.0, 0.13, 0.065, -22), 'spot'),
  ],
});

export const foot = footPart(-1);
/** The crawl cels: the skirt's ripple a third of a cycle apart. */
export const foot1 = footPart(0);
export const foot2 = footPart(1 / 3);
export const foot3 = footPart(2 / 3);

/* ---------------------------------------------------------------- neck and head */

const NECK = capsule([0, -0.6], [0.8, -2.8], 1.2, 1.15);
/** The lit part of the neck: a thinner tube along its back edge. */
const NECK_LIT = capsule([-0.23, -0.68], [0.57, -2.88], 0.955, 0.905);
/** The shadow of the head on the neck. */
const CHIN = blob([
  [-0.62, -2.3, true],
  [1.5, -2.6, true],
  [1.6, -1.6],
  [1.35, -1.22, true],
  [0.5, -1.1],
  [-0.2, -1.5],
  [-0.66, -2.0, true],
]);
/** The neck rising from the front of the body (neck bone at its base); inked along its back over the shell. */
export const neck: Part = part(NECK, [
  fill(NECK, 'bodySh'),
  fill(NECK_LIT, 'body'),
  fill(CHIN, 'bodySh'),
  fill(ellipse(-0.5, -0.95, 0.3, 0.62, 14), 'bodyHi'),
  fill(ellipse(0.75, -1.2, 0.28, 0.18), 'spot'),
  ink('M-0.28 -3.19L-0.85 -1.75'),
]);

/** The head's points, the first four of them on the edge the light reaches. */
const headBlob = (front: readonly Pt[]) =>
  blob(
    [[-1.6, 0.3] as Pt, [-1.4, -0.95] as Pt, [-0.2, -1.6] as Pt, [1.25, -1.3] as Pt, ...front].map(
      ([x, y]) => [x * 1.12, y * 1.1] as const,
    ),
  );
const HEAD = headBlob([
  [2.0, -0.45],
  [2.25, 0.35],
  [1.8, 1.05],
  [0.6, 1.35],
  [-0.8, 1.15],
]);
const HEAD_LIT = headBlob([
  [1.8, -0.5],
  [1.7, 0.2],
  [1.1, 0.68],
  [0.1, 0.92],
  [-0.9, 0.88],
]);
/** The head: a round green blob with a little snout, mouth at the front (head bone at its centre). */
export const head: Part = part(HEAD, [
  fill(HEAD, 'bodySh'),
  fill(HEAD_LIT, 'body'),
  fill(ellipse(-0.35, -0.75, 0.72, 0.42, -20), 'bodyHi'),
  fill(ellipse(1.75, 0.2, 0.28, 0.2, 20), 'bodyLo'),
]);

/* ---------------------------------------------------------------- eyestalks and eyes */

export const STALK = 2.45;
/**
 * The lit part of a limb from the origin to (0, `to`): it leaves the shadow on the edge away from `side` (-1 left, 1
 * right), and hardly any round the near end, so two segments join without a dark ring.
 */
const litTube = (to: number, r0: number, r1: number, side: 1 | -1 = -1) =>
  capsule([side * 0.1 * r0, 0], [side * 0.2 * r1, to], 0.9 * r0, 0.8 * r1);
const stalkPart = (r0: number, r1: number, top = -STALK + 0.1, over: PathShape[] = []): Part => {
  const d = capsule([0, 0], [0, -STALK], r0, r1);
  return part(d, [
    fill(d, 'bodySh'),
    fill(litTube(-STALK, r0, r1), 'body'),
    ...over,
    fill(capsule([-0.2, -0.2], [-0.2, top], r0 * 0.3, r1 * 0.28), 'bodyHi'),
  ]);
};
export const stalkLow = stalkPart(0.58, 0.5);
/** The upper half, with the shadow of the eye on it. */
export const stalkHigh = stalkPart(0.5, 0.48, -STALK + 0.95, [
  fill(`M-0.48 ${-STALK}L0.48 ${-STALK}L0.48 -1.62Q0 -1.3 -0.48 -1.62Z`, 'bodySh'),
]);

/** The eyes sit on the stalk tips: tall ovals drawn around (0, -EYE_Y) in the eye bone's space. */
export const EYE_Y = 1.35;
const EX = 1.3;
const EY = 1.72;
const EYE = ellipse(0, -EYE_Y, EX, EY);
/** The pink rim inside the outline all the way round, thicker at the sides, as in the games' art. */
const WHITE = ellipse(0.06, -EYE_Y + 0.06, EX * 0.81, EY * 0.86);
const RIM = `${EYE}${WHITE}`;

export const eye: PathShape[] = [
  fill(EYE, 'eyeLo'),
  fill(ellipse(-0.13, -EYE_Y - 0.19, EX * 0.8, EY * 0.84), 'eye'),
  fill(RIM, 'lid'),
  ink(EYE, EDGE),
];
/** Wide open for a startle or a hit: bigger whites, thin rim. */
const WIDE = ellipse(0, -EYE_Y - 0.15, EX * 1.1, EY * 1.1);
export const eyeWide: PathShape[] = [
  fill(WIDE, 'eyeLo'),
  fill(ellipse(-0.14, -EYE_Y - 0.34, EX * 0.95, EY * 0.95), 'eye'),
  fill(`${WIDE}${ellipse(0, -EYE_Y - 0.12, EX * 0.98, EY * 1.0)}`, 'lid'),
  ink(WIDE, EDGE),
];

/** Pupils (pupil bone, looking forward). */
export const pupil: PathShape[] = [
  fill(ellipse(0, 0, 0.56, 0.74), 'pupil'),
  fill(ellipse(-0.18, -0.3, 0.2, 0.2), 'eye'),
];
export const pupilSmall: PathShape[] = [fill(ellipse(0, 0, 0.3, 0.36), 'pupil')];

/** A small dark brow floating above the eye: `tilt` > 0 drops its front end (determined), `lift` raises it. */
const brow = (tilt: number, lift = 0, curve = 0.3): PathShape =>
  ink(
    `M${-EX * 0.75} ${-EYE_Y - EY - 0.35 - lift - tilt * 0.5}Q0 ${-EYE_Y - EY - 0.35 - lift - curve} ${EX * 0.75} ${-EYE_Y - EY - 0.35 - lift + tilt * 0.5}`,
    0.3,
  );

/** The eyelid as a band hanging from the eye's top edge down to a straight edge from (back, yb) to (front, yf). */
function lidShape(yb: number, yf: number, extra: PathShape[] = []): PathShape[] {
  const edge = (x: number) => -EYE_Y + yb + ((yf - yb) * (x + EX)) / (2 * EX);
  const d = poly(arc(0, -EYE_Y, EX, EY, 180, 360, 48).filter(([x, y]) => y <= edge(x)));
  return [fill(d, 'lid'), ...extra, ink(blob(arc(0, -EYE_Y, EX, EY, 180, 360, 12), false), EDGE)];
}

/** Normal: just the brows. */
export const lid: PathShape[] = [brow(0)];
/** Determined: the lid drops towards the face in a straight, inked edge, the brow slanting with it. */
export const lidAngry: PathShape[] = lidShape(-0.95, -0.1, [
  ink(`M${-EX} ${-EYE_Y - 0.95}L${EX} ${-EYE_Y - 0.1}`, 0.32),
  brow(0.9, -0.3, 0),
]);
/** Half shut and tired (dizzy). */
export const lidHalf: PathShape[] = lidShape(-0.25, -0.25, [
  ink(`M${-EX} ${-EYE_Y - 0.25}L${EX} ${-EYE_Y - 0.25}`, 0.22),
]);
/** Fully shut: a calm blink. */
export const lidShut: PathShape[] = [
  inkedFill(EYE, 'lid', EDGE),
  ink(`M${-EX * 0.8} ${-EYE_Y + 0.1}Q0 ${-EYE_Y + 0.7} ${EX * 0.8} ${-EYE_Y + 0.1}`, 0.24),
  brow(0, -0.1),
];
/** Startled or hurt: brows flung up and tilted in worry. */
export const lidUp: PathShape[] = [brow(-0.6, 0.55, 0.15)];

/* ---------------------------------------------------------------- mouths (mouth bone, on the snout) */

const SMILE = blob([
  [-1.05, -0.2, true],
  [0.05, 0.02],
  [1.2, -0.5, true],
  [1.0, 0.25],
  [0.15, 0.78],
  [-0.65, 0.45],
]);
/** The big friendly grin of the games' art: teeth on top, tongue below. */
export const smile: PathShape[] = [
  fill(SMILE, 'mouth'),
  fill(
    blob([
      [-0.85, -0.12, true],
      [0.05, 0.08],
      [1.05, -0.38, true],
      [0.98, -0.12],
      [0.08, 0.32],
      [-0.68, 0.1],
    ]),
    'teeth',
  ),
  fill(ellipse(0.18, 0.56, 0.48, 0.2, -8), 'tongue'),
  ink(SMILE, LINE * 1.3),
  ink('M-1.05 -0.2L-1.3 -0.42', 0.18),
];

const GRIN = blob([
  [-0.95, -0.15, true],
  [0.1, 0.0],
  [1.15, -0.45, true],
  [1.05, 0.05],
  [0.1, 0.42],
  [-0.75, 0.25],
]);
/** Gritted teeth: effort. */
export const grin: PathShape[] = [
  fill(GRIN, 'teeth'),
  ink('M-0.85 0.05Q0.15 0.28 1.1 -0.2', 0.12),
  ...[-0.4, 0.15, 0.65].map((x) => ink(`M${x} ${-0.05 - x * 0.12}L${x} ${0.3 - x * 0.12}`, 0.1)),
  ink(GRIN, LINE * 1.3),
];

/** A small wobbly open mouth: hurt. */
export const ouch: PathShape[] = [
  inkedFill(
    blob([
      [-0.6, 0.2],
      [0.2, -0.2],
      [0.95, 0.0],
      [0.7, 0.55],
      [-0.1, 0.62],
    ]),
    'mouth',
    LINE * 1.3,
  ),
  fill(ellipse(0.2, 0.42, 0.3, 0.12), 'tongue'),
];

/** An open \u201cO\u201d: startled, as in the spikes art. */
export const gasp: PathShape[] = [
  inkedFill(ellipse(0.25, 0.25, 0.55, 0.62, -10), 'mouth', LINE * 1.3),
  fill(ellipse(0.28, 0.55, 0.32, 0.18), 'tongue'),
];

/** A closed little smile (idle blink, calm). */
export const grinClosed: PathShape[] = [
  ink('M-1.05 -0.15Q0.1 0.45 1.2 -0.45', LINE * 1.3),
  ink('M-1.05 -0.15L-1.28 -0.4', 0.18),
];

/* ---------------------------------------------------------------- arms (hidden at rest: he pops them out to punch) */

export const UPPER_ARM = 1.0;
export const FORE_ARM = 1.0;
const ARM_R = 0.4;
/**
 * The lit part of a segment of his arm. It is drawn hanging down, but he only shows his arms to reach forward or up, so
 * the edge the light finds is the right one (+x), as it is on the fist and the hand.
 */
const litArm = (to: number, r0: number, r1: number) => fill(litTube(to, r0, r1, 1), 'body');
/** A round form's own ellipse, `k` of the size, moved to touch its edge at the angle `deg` where the light comes from. */
const litRound = (y: number, rx: number, ry: number, deg: number, k: number) => {
  const a = (deg * Math.PI) / 180;
  return ellipse((1 - k) * rx * Math.cos(a), y + (1 - k) * ry * Math.sin(a), rx * k, ry * k);
};
export const upperArm: Part = (() => {
  const d = capsule([0, 0], [0, UPPER_ARM], ARM_R, ARM_R * 0.92);
  return part(d, [fill(d, 'bodySh'), litArm(UPPER_ARM, ARM_R, ARM_R * 0.92)]);
})();
const WRIST = capsule([0, 0], [0, FORE_ARM - 0.45], ARM_R * 0.92, ARM_R * 0.9);
const wrist = [fill(WRIST, 'bodySh'), litArm(FORE_ARM - 0.45, ARM_R * 0.92, ARM_R * 0.9)];
/** A forearm ending in a round fist with a knuckle crease. */
export const fist: Part = (() => {
  const ball = ellipse(0, FORE_ARM - 0.1, 0.66, 0.6);
  return part(`${WRIST}${ball}`, [
    ...wrist,
    fill(ball, 'bodySh'),
    fill(litRound(FORE_ARM - 0.1, 0.66, 0.6, 20, 0.83), 'body'),
    fill(ellipse(0.46, FORE_ARM - 0.04, 0.1, 0.2, -8), 'bodyHi'),
    ink(`M0.42 ${FORE_ARM - 0.4}Q0.16 ${FORE_ARM + 0.05} 0.4 ${FORE_ARM + 0.28}`, 0.13),
  ]);
})();
/** An open hand with a thumb, for grabbing. */
export const hand: Part = (() => {
  const palm = ellipse(0, FORE_ARM - 0.1, 0.62, 0.66);
  const thumb = capsule([0.36, FORE_ARM - 0.42], [0.8, FORE_ARM - 0.7], 0.2, 0.17);
  return part(`${WRIST}${palm}${thumb}`, [
    ...wrist,
    fill(palm, 'bodySh'),
    fill(litRound(FORE_ARM - 0.1, 0.62, 0.66, 20, 0.84), 'body'),
    fill(thumb, 'body'),
  ]);
})();
