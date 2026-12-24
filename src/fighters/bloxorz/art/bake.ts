import { ease } from '../../../render/rig/sample';
import type { AnimClip, BonePose, Ease, Key, PathShape } from '../../../render/rig/types';
import { tipSpeed } from '../tipping';
import { COLLAR_W, SOCKET } from './body';
import {
  ANGLE_STEP,
  DEPTH,
  FAST_TURN,
  HALF_H,
  HALF_W,
  angleName,
  area,
  dot,
  placed,
  turn,
  wide,
  wideFront,
  type Pt,
} from './geom';
import { CORE_W, RAY, emberName, seamRun, type Ember, type Power } from './glow';
import { lazy } from './lazy';
import { SLOT_Z, rig } from './rig';
import { symbols } from './symbols';
import { CHIP_FRAMES, DUST_FRAMES } from './timing';
import { WEAR_SLOTS, WEAR_UNDER } from './wear';

/**
 * Authoring for Bloxorz block's clips. A clip is written as a function from frame to where the block is drawn
 * (`Place`), the light inside it and its effects, and baked into one key per frame, so a tip can follow the
 * simulation exactly and every frame gets the sides drawn for its angle. Rig space: y down, feet at the origin, facing
 * right; turns are degrees, clockwise on screen (a forward tip is positive).
 *
 * The block is stone and steel, so it never squashes. Its two cubes slide apart on the rods that join them (`gap`)
 * or knock out of line (`head`, `foot`), and that takes the place of squash and stretch.
 */

export interface Form {
  /** The block's own turn in this form: 0 standing, 90 lying. */
  base: 0 | 90;
  /** Half its width and height on screen at rest. */
  hw: number;
  hh: number;
}

export const STAND: Form = { base: 0, hw: HALF_W, hh: HALF_H };
export const LIE: Form = { base: 90, hw: HALF_H, hh: HALF_W };
export const other = (form: Form): Form => (form === STAND ? LIE : STAND);

/** How far a cube is knocked out of its place, in the block's own space, turned about the cube's middle. */
export interface Knock {
  x?: number;
  y?: number;
  rot?: number;
}

/** Where the block is drawn: a turn of `rot` about the pivot (px, py), the block's centre (ox, oy) from it. */
export interface Place {
  px: number;
  py: number;
  rot: number;
  ox: number;
  oy: number;
  /** The block's own turn (its form's base, plus any extra). */
  base: number;
  /** How far the two cubes have slid apart along the block. Negative telescopes them into the collar. */
  gap: number;
  head?: Knock;
  foot?: Knock;
}

export interface Opts {
  x?: number;
  lift?: number;
  gap?: number;
  head?: Knock;
  foot?: Knock;
}

/** The furthest the collar lets the cubes close up. */
export const CLOSED = -1.3;
const slide = (gap = 0) => Math.max(CLOSED, gap);

/** Half extents of `form` on screen with its cubes `gap` apart. */
function extents(form: Form, gap: number): [number, number] {
  return form.base === 0 ? [HALF_W, HALF_H + gap / 2] : [HALF_H + gap / 2, HALF_W];
}

/**
 * The block of `form` turned `deg` about its bottom edge on `side` (1 its front edge, -1 its back edge), `deg`
 * >= 0 tipping it towards that side. This is how a block tips, rocks and topples.
 */
export function edge(form: Form, side: 1 | -1, deg: number, o: Opts = {}): Place {
  const gap = slide(o.gap);
  const [a, b] = extents(form, gap);
  return {
    px: (o.x ?? 0) + side * a,
    py: -(o.lift ?? 0),
    rot: side * deg,
    ox: -side * a,
    oy: -b,
    base: form.base,
    gap,
    head: o.head,
    foot: o.foot,
  };
}

/** Rocking: positive `deg` tips it onto its front edge, negative onto its back edge. */
export const rock = (form: Form, deg: number, o: Opts = {}): Place =>
  deg >= 0 ? edge(form, 1, deg, o) : edge(form, -1, -deg, o);

/** At rest in `form`, standing on the floor (or `lift` above it). */
export const rest = (form: Form, o: Opts = {}): Place => edge(form, 1, 0, o);

/** Turned `deg` about its own centre at (x, y). */
export function spin(form: Form, x: number, y: number, deg: number, o: Opts = {}): Place {
  return {
    px: x,
    py: y,
    rot: deg,
    ox: 0,
    oy: 0,
    base: form.base,
    gap: slide(o.gap),
    head: o.head,
    foot: o.foot,
  };
}

/** Turned `deg` about its centre, its lowest corner on the floor and its centre at `x`: a turn in place. */
export function ground(form: Form, deg: number, o: Opts = {}): Place {
  const r = ((form.base + deg) * Math.PI) / 180;
  const low = HALF_W * Math.abs(Math.sin(r)) + (HALF_H + slide(o.gap) / 2) * Math.abs(Math.cos(r));
  return spin(form, o.x ?? 0, -low - (o.lift ?? 0), deg, o);
}

/** The block's centre in rig space. */
export function centre(p: Place): Pt {
  const [x, y] = turn([p.ox, p.oy], p.rot);
  return [p.px + x, p.py + y];
}

/**
 * The block turned half a lap about its own centre. Its drawing is the same half a lap round (body.ts), so a
 * block that has just turned over to 180 carries on from there instead of jumping back to 0.
 */
export const half = (p: Place): Place => ({
  ...p,
  base: p.base + 180,
  head: turned(p.foot),
  foot: turned(p.head),
});
const turned = (k?: Knock): Knock | undefined => k && { x: -(k.x ?? 0), y: -(k.y ?? 0), rot: k.rot };

/** Moves the whole place. */
export const shift = (p: Place, dx: number, dy = 0): Place => ({ ...p, px: p.px + dx, py: p.py + dy });

/** Turns the whole place `deg` about the point (qx, qy). */
export function about(p: Place, qx: number, qy: number, deg: number): Place {
  const [x, y] = turn([p.px - qx, p.py - qy], deg);
  return { ...p, px: qx + x, py: qy + y, rot: p.rot + deg };
}

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const lerpKnock = (a: Knock | undefined, b: Knock | undefined, u: number): Knock | undefined =>
  a || b
    ? {
        x: lerp(a?.x ?? 0, b?.x ?? 0, u),
        y: lerp(a?.y ?? 0, b?.y ?? 0, u),
        rot: lerp(a?.rot ?? 0, b?.rot ?? 0, u),
      }
    : undefined;

/** In between two places, by their centres and turns (for moves that change pivot). */
export function blend(a: Place, b: Place, u: number): Place {
  const [[ax, ay], [bx, by]] = [centre(a), centre(b)];
  return {
    px: lerp(ax, bx, u),
    py: lerp(ay, by, u),
    rot: lerp(a.rot + a.base, b.rot + b.base, u) - a.base,
    ox: 0,
    oy: 0,
    base: a.base,
    gap: lerp(a.gap, b.gap, u),
    head: lerpKnock(a.head, b.head, u),
    foot: lerpKnock(a.foot, b.foot, u),
  };
}

/** Value at frame `f` of a keyed track: [frame, value, ease to the next key]. */
export type Track = [number, number, Ease?][];
export function tl(f: number, keys: Track): number {
  const first = keys[0]!;
  if (f <= first[0]) return first[1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [f0, v0, e = 'inOut'] = keys[i]!;
    const [f1, v1] = keys[i + 1]!;
    if (f <= f1) return v0 + (v1 - v0) * ease(e, (f - f0) / (f1 - f0 || 1));
  }
  return keys[keys.length - 1]![1];
}

/** How far the simulation has moved the block `t` frames into a tip lasting `frames` (tip.ts's tipFrame). */
export function tipOffset(t: number, frames: number): number {
  let sums = OFFSETS.get(frames);
  if (!sums) {
    let x = 0;
    sums = Array.from({ length: frames }, (_, k) => (x += tipSpeed(k, frames)));
    OFFSETS.set(frames, sums);
  }
  return t < 0 ? 0 : sums[Math.min(t, frames - 1)]!;
}
const OFFSETS = new Map<number, number[]>();

/**
 * A block of `from` tipping forward over its leading bottom edge, drawn relative to the fighter's origin once the
 * simulation has moved it `offset` units from where the tip began. The pivot stays on the floor where the tip
 * began and the turn is solved so the block's centre sits on the origin: a - a cos t + b sin t = offset.
 */
export function tip(from: Form, offset: number): Place {
  const { hw: a, hh: b } = from;
  const t = Math.atan2(a, b) + Math.asin(Math.min(1, (offset - a) / Math.hypot(a, b)));
  return edge(from, 1, Math.max(0, (t * 180) / Math.PI), { x: -offset });
}

/** The form a tip lasting `frames` began in, for `form`'s art drawing its frame `t`: the simulation flips it midway. */
const tippedFrom = (form: Form, t: number, frames: number) =>
  t < Math.floor(frames / 2) ? form : other(form);

/**
 * Frame `t` (from 0) of a tip lasting `frames`, drawn by `form`'s art: the simulation flips the form at the
 * balance point, so the first half is `form` tipping away and the second half the other form tipping onto it.
 */
export function tipFrame(form: Form, t: number, frames: number): Place {
  return tip(tippedFrom(form, t, frames), tipOffset(t, frames));
}

/**
 * Where the block was `back` frames before frame `t` of that tip, seen from where the fighter is on frame `t`: the
 * block swings about an edge that stays put on the floor while the simulation carries the fighter along.
 */
export function tipTrail(form: Form, t: number, frames: number): (back: number) => Place {
  const from = tippedFrom(form, t, frames);
  const now = tipOffset(t, frames);
  return (back) => {
    const f = Math.max(-1, t - back);
    const k = Math.floor(f);
    const then = lerp(tipOffset(k, frames), tipOffset(k + 1, frames), f - k);
    return shift(tip(from, then), then - now);
  };
}

/**
 * The settle after a heavy landing, `k` frames after it. Standing, the cubes slam together and rebound on their rods.
 * Lying, the far cube lands a beat late and rattles down. `amount` scales it.
 */
export function settle(form: Form, k: number, o: Opts = {}, amount = 1): Place {
  if (form === STAND) {
    const gap =
      amount *
      tl(k, [
        [0, -1.2, 'out'],
        [3, 1.1, 'in'],
        [6, -0.35, 'out'],
        [8, 0.15],
        [10, 0],
      ]);
    return rest(form, { ...o, gap: k >= 10 ? 0 : gap });
  }
  const hop =
    amount *
    tl(k, [
      [0, 0, 'out'],
      [2, 1.1, 'in'],
      [5, 0, 'out'],
      [6, 0.3, 'in'],
      [8, 0],
    ]);
  if (hop < 0.02) return rest(form, o);
  // Lying, the block's x runs up the screen backwards: a knock of -x lifts a cube off the floor.
  return rest(form, {
    ...o,
    foot: { ...o.foot, x: (o.foot?.x ?? 0) - hop, rot: (o.foot?.rot ?? 0) + hop * 1.6 },
  });
}

export interface Fx {
  sym: string;
  x: number;
  y: number;
  rot?: number;
  sx?: number;
  sy?: number;
}

export type FxSlot = 'back' | 'dustA' | 'dustB' | 'hitA' | 'hitB' | 'chips' | 'starA' | 'starB';
export const FX_BONES: Record<FxSlot, string> = {
  back: 'fx1',
  dustA: 'fx2',
  dustB: 'fx3',
  hitA: 'fx4',
  hitB: 'fx5',
  starA: 'fx6',
  starB: 'fx7',
  chips: 'fx8',
};

/** The light inside the block: what shape its ember burns in and how strongly. */
export interface Light {
  ember: Ember | null;
  power: Power;
  /** The radius of the pool of light it throws on the block. */
  halo?: number;
  /** Where in its socket the ember floats: units forward and down. */
  look?: Pt;
  /** The ember's size. */
  size?: number;
  /** Rays bursting from the socket, by size. */
  rays?: number;
  /** Which cube holds it, 0 the head to 1 the foot, instead of the one that is up. */
  at?: number;
}

export const light = (ember: Ember | null, power: Power, more: Partial<Light> = {}): Light => ({
  ember,
  power,
  ...more,
});
export const CALM = light('calm', 1);

/** One of the two cubes on its own, after the block splits (taunt, Final Smash): its centre, its turn, its light. */
export interface Cube {
  x: number;
  y: number;
  rot: number;
  light?: Light;
}

export interface Frame {
  block: Place;
  light?: Light;
  fx?: Partial<Record<FxSlot, Fx | undefined>>;
  /** Shown instead of the block: the two cubes it splits into, the head and the foot. */
  cubes?: [Cube, Cube];
  /** Draws the block in its `under` slots, under every fighter, instead of over them (the Final Smash's topple). */
  under?: boolean;
  /** Bones and slots outside the block and its effects (the Final Smash's level tiles), posed as given. */
  extra?: { pose: Record<string, BonePose>; swaps: Record<string, string | null> };
  /**
   * Where the block was `back` frames ago, for the smear behind a fast corner. Default: the clip's own earlier
   * frames. False leaves the smear out.
   */
  trail?: ((back: number) => Place) | false;
}

/** A dust puff `age` frames old, lasting `life`: it billows, drifts away along `dir` and breaks up. */
export function puff(x: number, y: number, age: number, dir: 1 | -1, size = 1, life = 12): Fx | undefined {
  if (age < 0 || age >= life) return undefined;
  const u = age / life;
  const s = size * (0.75 + 0.5 * Math.sqrt(u));
  return {
    sym: `dust${Math.min(DUST_FRAMES - 1, Math.floor(u * DUST_FRAMES))}`,
    x: x + dir * (age * 0.45 + 1.5 * Math.sqrt(u)),
    y,
    sx: dir * s,
    sy: s,
  };
}

/** Chips of rust struck off at (x, y), `age` frames ago. */
export function chips(x: number, y: number, age: number, size = 1, dir: 1 | -1 = 1): Fx | undefined {
  if (age < 0 || age >= CHIP_FRAMES * 2) return undefined;
  return { sym: `chips${age >> 1}`, x, y, sx: dir * size, sy: size };
}

/** Puffs out from both bottom corners of a block that just slammed down, half-width `hw` either side of `x`. */
export function landing(x: number, hw: number, age: number, size = 1, life = 12): Frame['fx'] {
  return { dustA: puff(x + hw, 0, age, 1, size, life), dustB: puff(x - hw, 0, age, -1, size, life) };
}

const unwrap = (prev: number | undefined, v: number) => {
  if (prev === undefined) return v;
  while (v - prev > 180) v -= 360;
  while (prev - v > 180) v += 360;
  return v;
};
const mod = (v: number, n: number) => ((v % n) + n) % n;

/**
 * How much of the light is in the foot at `deg`: it stays in the cube that is up, or in front when neither is. It has
 * crossed over by the 122 degrees a lying block hangs from a ledge at.
 */
function flow(deg: number): number {
  const a = mod(deg, 360);
  const cross = (from: number) => Math.min(1, Math.max(0, (a - from) / 25));
  return cross(95) - cross(275);
}

/** The ember leans with a block that leans a little, and stays level in one that turns over. */
export function level(deg: number): number {
  const a = mod(deg + 45, 90) - 45;
  return a * Math.cos((2 * a * Math.PI) / 180);
}

/** A cube's own frame: the block-space origin it is drawn from (rig space) and its turn. */
interface Seat {
  x: number;
  y: number;
  deg: number;
}

/** The two cubes of a block at `p`, slid apart and knocked about. */
function seats(p: Place): [Seat, Seat] {
  const deg = p.rot + p.base;
  const [cx, cy] = centre(p);
  return ([-1, 1] as const).map((s): Seat => {
    const k = (s < 0 ? p.head : p.foot) ?? {};
    const rot = k.rot ?? 0;
    // Turned about the cube's own middle, 6 from the block's.
    const mid: Pt = [k.x ?? 0, s * (HALF_W + p.gap / 2) + (k.y ?? 0)];
    const [ax, ay] = turn([0, s * HALF_W], rot);
    const [x, y] = turn([mid[0] - ax, mid[1] - ay], deg);
    return { x: cx + x, y: cy + y, deg: deg + rot };
  }) as [Seat, Seat];
}

const cubeSeat = (c: Cube, s: 1 | -1): Seat => {
  const [x, y] = turn([0, s * HALF_W], c.rot);
  return { x: c.x - x, y: c.y - y, deg: c.rot };
};

/** Whether the block's cubes are where they sit when it is whole. */
const whole = (p: Place) => {
  const still = (k?: Knock) => !k || Math.abs(k.x ?? 0) + Math.abs(k.y ?? 0) + Math.abs(k.rot ?? 0) < 0.02;
  return Math.abs(p.gap) < 0.04 && still(p.head) && still(p.foot);
};

/** The head's ember in the head's space, and the foot's. */
const EYES: [Pt, Pt] = [SOCKET, [-SOCKET[0], -SOCKET[1]]];

/** How far back a smear reaches, in frames, and how fast a corner has to go to leave one, in units a frame. */
const REACH = 2.6;
const FAST = 5;

/**
 * The smear behind a block moving from `past` to `now`: a ribbon that tapers back along the path of its fastest corner
 * (two, when it spins about its middle), and the ember's own trail of light, in rig space. Null when it is slow. The
 * outlines are only worked out when the smear is drawn. `eye` is the cube the ember burns in, 0 the head and 1 the foot.
 */
function smear(now: Place, past: (back: number) => Place, eye: 0 | 1 | null): (() => PathShape[]) | null {
  const steps = 9;
  // No corner can have moved further than its cube's middle did plus its swing about it.
  const swung = (a: Seat, b: Seat) =>
    Math.hypot(a.x - b.x, a.y - b.y) + (Math.abs(a.deg - b.deg) * Math.PI * Math.hypot(HALF_W, HALF_H)) / 180;
  const [ends, starts] = [seats(now), seats(past(REACH))];
  if (Math.max(swung(ends[0], starts[0]), swung(ends[1], starts[1])) < FAST * REACH * 0.5) return null;
  // A cube that has come to rest leaves no trail, however fast it got there.
  const before = seats(past(1));
  const still = ends.map((end, i) => swung(end, before[i]!) < 0.5);
  const path = Array.from({ length: steps + 1 }, (_, i) => (i ? past((REACH * i) / steps) : now));
  const cubes = path.map(seats);
  /**
   * The path back from a point on the head (0) or the foot (1), wherever its cube has been knocked, as far as the
   * swing goes: a wind-up the other way is no part of it.
   */
  const track = (cube: 0 | 1, at: Pt): Pt[] => {
    const pts = cubes.map((pair): Pt => {
      const { x, y, deg } = pair[cube];
      const [u, v] = turn(at, deg);
      return [x + u, y + v];
    });
    const step = (i: number): Pt => [pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]];
    // A swing's path never bends by more than 40 degrees from one step to the next.
    const bends = (a: Pt, b: Pt) => dot(a, b) < 0.77 * Math.hypot(...a) * Math.hypot(...b);
    if (still[cube]) return pts.slice(0, 1);
    const back = pts.findIndex((_, i) => i > 1 && bends(step(i), step(i - 1)));
    return back < 0 ? pts : pts.slice(0, back);
  };
  const length = (pts: Pt[]) =>
    pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - pts[i]![0], q[1] - pts[i]![1]), 0);
  const trails = [
    [-HALF_W, -HALF_H],
    [HALF_W, -HALF_H],
    [HALF_W, HALF_H],
    [-HALF_W, HALF_H],
  ].map(([x, y]) => track(y! < 0 ? 0 : 1, [x!, y!]));
  const lengths = trails.map(length);
  const longest = Math.max(...lengths);
  if (longest < FAST * REACH) return null;
  return () => smearShapes(path, trails, lengths, eye === null || still[eye] ? null : track(eye, EYES[eye]));
}

/** The ribbons along the longest of `trails`, tapering back along `path`, and the ember's along `eye`. */
function smearShapes(path: Place[], trails: Pt[][], lengths: number[], eye: Pt[] | null): PathShape[] {
  const longest = Math.max(...lengths);
  const ribbon = (pts: Pt[], width: number, from = 0): Pt[] => {
    const steps = pts.length - 1;
    const inner = pts.map((q, i): Pt => {
      const [cx, cy] = centre(path[i]!);
      const [dx, dy] = [cx - q[0], cy - q[1]];
      const w = (from + width * (1 - i / steps) ** 0.8) / (Math.hypot(dx, dy) || 1);
      return [q[0] + dx * w, q[1] + dy * w];
    });
    const outer = pts.map((q, i): Pt => {
      const [cx, cy] = centre(path[i]!);
      const [dx, dy] = [cx - q[0], cy - q[1]];
      const w = from / (Math.hypot(dx, dy) || 1);
      return [q[0] + dx * w, q[1] + dy * w];
    });
    return [...outer, ...inner.reverse()];
  };
  const shapes = trails
    .map((pts, i) => ({ pts, i, len: lengths[i]! }))
    .filter(({ len }) => len > longest * 0.97)
    .slice(0, 3)
    .filter(({ i }, _, all) => i === all[0]!.i || i === (all[0]!.i + 2) % 4)
    .flatMap(({ pts }) => [area(ribbon(pts, 6.4), 'smear'), area(ribbon(pts, 1.5, 0.3), 'smearHi')]);
  if (eye) {
    const steps = eye.length - 1;
    const wide = (w: number): Pt[] => {
      const side = (s: 1 | -1) =>
        eye.map((q, i): Pt => {
          const [a, b] = [eye[Math.max(0, i - 1)]!, eye[Math.min(steps, i + 1)]!];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const h = (s * w * (1 - i / steps)) / len;
          return [q[0] - (b[1] - a[1]) * h, q[1] + (b[0] - a[0]) * h];
        });
      return [...side(1), ...side(-1).reverse()];
    };
    shapes.push(area(wide(1.9), 'glowSoft'), area(wide(1), 'ember'));
  }
  return shapes;
}

const uniform = (s: number) => ({ sx: s, sy: s });

let clips = 0;

/**
 * A clip with one key per frame (0 to `length`, or to `length - 1` for loops), as `at` draws them. The keys are baked the
 * first time the clip plays, and with them the drawings only it uses: the smears of its fast frames and, if it is ever
 * drawn `under` the other fighters, the block as it lies there.
 */
export function bake(
  length: number,
  loop: boolean,
  at: (frame: number) => Frame,
  { under = false } = {},
): AnimClip {
  const id = `c${clips++}-`;
  const own: Record<string, () => PathShape[]> = {};
  let keys: Key[] | undefined;
  const made = () =>
    (keys ??= bakeKeys(length, loop, at, (name, shapes) => {
      own[name] = shapes;
      return id + name;
    }));
  for (let f = 0; f <= (loop ? length - 1 : length); f++)
    for (const kind of under ? ['smear', ...UNDER] : ['smear'])
      lazy(symbols, `${id}${kind}-${f}`, () => {
        made();
        return own[`${kind}-${f}`]?.() ?? [];
      });
  return {
    length,
    loop,
    get keys() {
      return made();
    },
  };
}

const UNDER = ['faceUnder', 'lightUnder'] as const;
/** The slots the cubes themselves are drawn in. What a costume wears goes over them and the light over that. */
const CUBES = ['bevel', 'bevelA', 'bevelB', 'core', 'face', 'mateFace', 'reliefA', 'reliefB'];

/**
 * Moves the whole block into its `under` slots: everything it shows in its other slots, merged into one drawing of the
 * cubes and one of their light. It throws no rays there: they would shine out over the fighter lying on it.
 */
function lay(
  pose: Record<string, BonePose>,
  swaps: Record<string, string | null>,
  z: Record<string, number>,
  add: (name: string, shapes: () => PathShape[]) => string,
) {
  const shown = rig.slots
    .filter((s) => swaps[s.name] && !(s.decor && s.name !== 'halo'))
    .sort((a, b) => (z[a.name] ?? SLOT_Z[a.name]!) - (z[b.name] ?? SLOT_Z[b.name]!));
  const layers = shown.map(({ name, bone }) => {
    const b = pose[bone] ?? {};
    const local = [b.x ?? 0, b.y ?? 0, b.rot ?? 0, b.sx ?? 1, b.sy ?? 1] as const;
    const symbol = swaps[name]!;
    swaps[name] = null;
    return { name, symbol, at: local, onBlock: bone === 'block' };
  });
  for (const slot of ['smear', 'rays', 'haloB']) swaps[slot] = null;
  const { x = 0, y = 0, rot = 0 } = pose.pivot!;
  const draw = (part: typeof layers) => () =>
    part.flatMap(({ symbol, at, onBlock }) => {
      const art = symbols[symbol]!;
      // A looping ember lies there on its first frame.
      const shapes = (Array.isArray(art) ? art : symbols[art.loop[0]!]) as PathShape[];
      const [bx, by, deg, sx, sy] = at;
      const inPivot = placed(shapes, bx, by, deg, sx, sy);
      return onBlock ? placed(inPivot, x, y, rot) : inPivot;
    });
  swaps.faceUnder = add('faceUnder', draw(layers.filter(({ name }) => CUBES.includes(name))));
  swaps.lightUnder = add('lightUnder', draw(layers.filter(({ name }) => !CUBES.includes(name))));
}

function bakeKeys(
  length: number,
  loop: boolean,
  at: (frame: number) => Frame,
  add: (name: string, shapes: () => PathShape[]) => string,
): Key[] {
  const keys: Key[] = [];
  const frames: Frame[] = Array.from({ length: loop ? length : length + 1 }, (_, f) => at(f));
  /** Turns that carry on from the last frame drawn, so no part ever spins back the long way round. */
  const last: Record<string, number> = {};
  const on = (bone: string, v: number) => (last[bone] = unwrap(last[bone], v));
  /** How the head and the foot are turned on each frame, and the most either turns in a frame going into or out of it. */
  const turns = frames.map(({ cubes, block }) =>
    cubes ? cubes.map((c) => c.rot) : seats(block).map((seat) => seat.deg),
  );
  const rate = (f: number) =>
    Math.max(
      ...[f - 1, f + 1].flatMap((g) => {
        const near = turns[loop ? mod(g, length) : g];
        return near ? turns[f]!.map((v, i) => Math.abs(mod(v - near[i]! + 90, 180) - 90)) : [0];
      }),
    );
  frames.forEach((frame, f) => {
    const { block: p, fx = {}, cubes, extra, under = false, light: glow = CALM } = frame;
    const deg = p.rot + p.base;
    const pose: Record<string, BonePose> = {};
    const swaps: Record<string, string | null> = {};
    const z: Record<string, number> = {};
    const [cx, cy] = centre(p);
    const joined = !cubes && whole(p);
    const [head, foot] = cubes ? [cubeSeat(cubes[0], -1), cubeSeat(cubes[1], 1)] : seats(p);

    pose.pivot = { x: p.px, y: p.py, rot: on('pivot', p.rot) };
    pose.block = { x: p.ox, y: p.oy, rot: p.base };
    // The sides of a block that turns fast are drawn at wider steps, and so is the light on the front at any speed.
    const step = rate(f) >= FAST_TURN ? wide : (v: number) => Math.round(v / ANGLE_STEP) * ANGLE_STEP;
    /**
     * Puts each cube's own drawings in their slots, the one further back last: its sides, its face and its relief, then
     * what a costume wears on it and its lit lines and socket, so none of them shows through the other cube.
     */
    const part = (slots: [string, string][], headLast: boolean) => {
      const layers = [head, foot].map((seat, i) => {
        const [bevel, face] = slots[i]!;
        swaps[bevel] = angleName('cubeBevel', step(seat.deg + 180 * i));
        swaps[face] = i ? 'footFace' : 'headFace';
        return [bevel, face, ...['relief', 'wear', 'lines', 'lit'].map((slot) => slot + 'AB'[i])];
      });
      if (!headLast) layers.reverse();
      [...layers[1]!, 'core', ...layers[0]!].forEach((slot, n) => (z[slot] = SLOT_Z.bevel! + 0.05 * n));
    };
    swaps.reliefA = angleName('cubeRelief', wideFront(head.deg, step(head.deg)));
    swaps.reliefB = angleName('cubeRelief', wideFront(foot.deg + 180, step(foot.deg + 180)));
    if (cubes) {
      pose.cubeA = { x: head.x, y: head.y, rot: on('cubeA', head.deg) };
      pose.cubeB = { x: foot.x, y: foot.y, rot: on('cubeB', foot.deg) };
      // Whichever sits further back along the 3/4 view's depth draws last: it covers the other's back faces.
      part(
        [
          ['bevelA', 'cubeA'],
          ['bevelB', 'cubeB'],
        ],
        dot([cubes[0].x - cubes[1].x, cubes[0].y - cubes[1].y], DEPTH) > 0,
      );
    } else if (joined) {
      swaps.bevel = angleName('bevel', step(deg));
      swaps.face = 'face';
    } else {
      // The cube nearer the floor stays on the `block` bone and the other rides on `mate`. Whichever sits further back
      // along the depth draws last, over the rods and the light between them.
      const low = foot.y + turn([0, HALF_W], foot.deg)[1] >= head.y + turn([0, -HALF_W], head.deg)[1] - 0.01;
      const [near, far] = low ? [foot, head] : [head, foot];
      const [x, y] = turn([near.x - p.px, near.y - p.py], -p.rot);
      pose.block = { x, y, rot: near.deg - p.rot };
      pose.mate = { x: far.x, y: far.y, rot: on('mate', far.deg) };
      const headLast = dot(turn([0, -1], head.deg), DEPTH) > 0;
      part(
        [low ? ['bevelA', 'mateFace'] : ['bevel', 'face'], ['bevelB', low ? 'face' : 'mateFace']],
        headLast,
      );
      // The core stands square on the collar of the cube that draws first, whose end shows, and runs on under the other's
      // as far as it has to when the two are tilted. Knocked sideways, it narrows to what both collars still cover.
      const from = headLast ? foot : head;
      const to = headLast ? head : foot;
      const [across, along] = turn([to.x - from.x, to.y - from.y], -from.deg);
      const span = headLast ? -along : along;
      const narrow = Math.min(1, (COLLAR_W + 0.1 - Math.abs(across) / 2) / CORE_W);
      if (span > 0.05 && p.gap > 0 && narrow > 0.3) {
        const more = CORE_W * Math.abs(Math.tan(((to.deg - from.deg) * Math.PI) / 180));
        const [x, y] = turn([across / 2, ((headLast ? -1 : 1) * (span + more)) / 2], from.deg);
        pose.core = {
          x: from.x + x,
          y: from.y + y,
          rot: on('core', from.deg),
          sx: narrow,
          sy: span + more + 0.3,
        };
        swaps.core = 'core';
      }
    }

    // The light: which socket holds the ember, how its floor and lines are lit, and the seam.
    const share = glow.at ?? flow(deg);
    ([head, foot] as const).forEach((seat, i) => {
      const bone = i ? 'sockB' : 'sockA';
      pose[bone] = { x: seat.x, y: seat.y, rot: on(bone, seat.deg + 180 * i) };
    });
    // A costume wears its own drawing on both cubes (wear.ts), in the slots on whichever layer the block is on.
    for (const slot of under ? WEAR_SLOTS : WEAR_UNDER) swaps[slot] = null;
    const kindle = (id: 'A' | 'B', seat: Seat, l: Light, amount: number) => {
      const i = id === 'A' ? 0 : 1;
      const [ex, ey] = turn(EYES[i], seat.deg);
      const [lx, ly] = l.look ?? [0.25, 0];
      const spot = { x: seat.x + ex, y: seat.y + ey };
      const lean = level(seat.deg);
      // Placed even while it is out, so it goes out in its socket when a clip plays between two frames.
      pose[`ember${id}`] = {
        x: spot.x + lx,
        y: spot.y + ly,
        rot: lean,
        ...uniform((l.size ?? 1) * (0.4 + 0.6 * amount)),
      };
      if (amount < 0.05 || !l.power) return;
      swaps[`lit${id}`] = `lit${l.power}`;
      if (l.power > 1) swaps[`lines${id}`] = `lines${l.power}`;
      if (!l.ember) return;
      swaps[`ember${id}`] = emberName(l.ember);
      // The pool of light stops at the floor, and so do the rays.
      const room = Math.max(2.5, -spot.y);
      const halo = Math.min(room, (l.halo ?? [0, 4.6, 6, 7.5, 9.5][l.power]!) * amount);
      if (halo > 0.3 && amount >= 0.5) {
        const bone = cubes && i ? 'haloB' : 'halo';
        pose[bone] = { ...spot, ...uniform(halo) };
        swaps[bone] = 'halo';
      }
      if (l.rays && amount >= 0.5) {
        pose.rays = { ...spot, rot: lean, ...uniform(Math.min(l.rays, room / RAY)) };
        swaps.rays = 'rays';
      }
    };
    if (cubes) {
      kindle('A', head, cubes[0].light ?? glow, 1);
      kindle('B', foot, cubes[1].light ?? glow, 1);
    } else {
      kindle('A', head, glow, 1 - share);
      kindle('B', foot, glow, share);
      // The seam shows where one collar still sits over the other. As the cubes part it thins out over the core.
      const shear = joined ? 0 : Math.abs(dot([head.x - foot.x, head.y - foot.y], turn([1, 0], deg)));
      const overlap = 1 - shear / 10;
      const shut = Math.min(1, 1 - (p.gap - 0.3) / 1.7);
      const shows = shut > 0.05 && overlap > 0.1;
      // As the ember crosses, the seam lights up round it.
      const crossing = share > 0.05 && share < 0.95;
      const power = Math.min(4, glow.power + (crossing ? 2 : 0)) as Power;
      const at: Pt = joined ? [cx, cy] : [(head.x + foot.x) / 2, (head.y + foot.y) / 2];
      pose.seam = {
        x: at[0],
        y: at[1],
        rot: on('seam', deg),
        sx: Math.max(0.1, overlap),
        sy: Math.max(0.05, shut),
      };
      if (shows) swaps.seam = `seam${power}`;
      // It runs back along whichever side is in view, each on its own bone, so it never slides across from one to the other.
      const reach = Math.max(0.05, shut * (1 - shear));
      const run = seamRun(step(deg));
      for (const [bone, side] of [
        ['seamRight', 1],
        ['seamLeft', -1],
      ] as const) {
        const [ex, ey] = turn([side * COLLAR_W, 0], deg);
        const seen = dot(turn([side, 0], deg), DEPTH) > 0;
        pose[bone] = {
          x: at[0] + ex,
          y: at[1] + ey,
          rot: run.rot + deg - step(deg),
          sx: run.sx * reach,
          sy: seen ? run.sy * reach : 0.01,
        };
        if (shows && seen && reach > 0.05) swaps[bone] = `seamSide${power}`;
      }
    }

    if (!cubes && !under && frame.trail !== false) {
      const past =
        frame.trail ??
        ((back: number) => {
          const t = loop ? mod(f - back, length) : Math.max(0, f - back);
          const k = Math.floor(t);
          const a = frames[k]!.block;
          const b = frames[loop ? (k + 1) % length : Math.min(length, k + 1)]!.block;
          // A loop that spins starts over a lap back.
          const lap = Math.round((b.rot + b.base - a.rot - a.base) / 360) * 360;
          return blend(a, { ...b, rot: b.rot - lap }, t - k);
        });
      const shapes = smear(p, past, glow.ember && glow.power ? (share > 0.5 ? 1 : 0) : null);
      if (shapes) swaps.smear = add(`smear-${f}`, shapes);
    }

    if (under) lay(pose, swaps, z, (name, shapes) => add(`${name}-${f}`, shapes));

    for (const [slot, bone] of Object.entries(FX_BONES) as [FxSlot, string][]) {
      const e = fx[slot];
      if (!e) continue;
      swaps[slot] = e.sym;
      pose[bone] = { x: e.x, y: e.y, rot: e.rot ?? 0, sx: e.sx ?? 1, sy: e.sy ?? 1 };
    }
    if (extra) {
      Object.assign(pose, extra.pose);
      Object.assign(swaps, extra.swaps);
    }
    keys.push({ frame: f, pose, ease: 'linear', swaps, ...(Object.keys(z).length ? { z } : { z: {} }) });
  });
  // A directional air dodge plays its clip between the frames too. A part that shows for the last time stays put there.
  for (let f = keys.length - 1; f >= 0; f--) {
    const next = keys[f + 1] ?? (loop ? keys[0] : undefined);
    if (next) next.pose = { ...keys[f]!.pose, ...next.pose };
  }
  return keys;
}
