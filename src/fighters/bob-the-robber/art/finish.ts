import { flattenPath } from '../../../render/rig/geometry';
import {
  samplePose,
  worldTransforms,
  type Affine,
  type BoneTransform,
  type RigPose,
} from '../../../render/rig/sample';
import { KEY_LIGHT } from '../../../render/rig/shade';
import type { AnimClip, BonePose, FighterArt, Key } from '../../../render/rig/types';
import { BENDS } from './hat';
import { SACK_TURNS } from './parts';
import { rig } from './rig';

/**
 * The pass every clip goes through the first time it plays: it is keyed on every frame, and what follows his body is
 * worked out from how the body moves. The feather lags behind his head and whips past it, the cap slides and lifts when he
 * is thrown, the black outfit's scarf streams out, coins spill when the sack lands a hit, and limbs and props turn over as they
 * swing so their shaded side stays away from the light. Clips marked by `floorContact` are set on the floor here too.
 */

/** How a clip meets the floor: `settle` also lowers him onto it; `decals` name drawings left out of the measure. */
interface Floor {
  settle: boolean;
  decals: readonly string[];
}
export type Grounded = AnimClip & { floor?: Floor };

/** Clips on his feet that are only kept from sinking: a tween between two planted poses dips a shoe below the floor. */
const STANDING =
  /^(idle|dash|run|runBrake|jumpSquat|land|shield|shieldDrop|jab[23]?|[fud]tilt|dashAttack|fsmash|[fud]smashCharge|neutralB|grabHold|pummel)$/;

type Pt = readonly [number, number];
type Spring = { at: number; v: number };

const REST = Object.fromEntries(rig.bones.map((b) => [b.name, b]));
/** The bones his body carries: all but the root and the free effect bones. */
const CARRIED = rig.bones.reduce<string[]>(
  (all, { name, parent }) => (name === 'body' || all.includes(parent ?? '') ? [...all, name] : all),
  [],
);
const SLOT = Object.fromEntries(rig.slots.map((s) => [s.name, s]));

const clamp = (v: number, low: number, high = -low) =>
  Math.max(Math.min(low, high), Math.min(Math.max(low, high), v));
const short = (deg: number) => deg - 360 * Math.round(deg / 360);
const rad = (deg: number) => (deg * Math.PI) / 180;
const flips = (m: Affine) => m.a * m.d - m.b * m.c < 0;
/** Which way a bone's +x axis points on screen, in degrees. */
const heading = (m: Affine) => Math.atan2(m.b, m.a) / rad(1);
/** A direction on screen as the space of `m` sees it. */
const inside = (m: Affine, deg: number): number => {
  const [x, y] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  const det = m.a * m.d - m.b * m.c || 1;
  return Math.atan2((m.a * y - m.b * x) / det, (m.d * x - m.c * y) / det) / rad(1);
};

// Measuring against the floor -----------------------------------------------------------------------------------

const hulls = new Map<string, Pt[]>();
/** The convex hull of a drawing: only it can hold the drawing's lowest point. */
function hull(symbol: string): Pt[] {
  const known = hulls.get(symbol);
  if (known) return known;
  const pts: [number, number][] = [];
  const drawn = rig.symbols[symbol];
  if (Array.isArray(drawn))
    for (const { d } of drawn)
      for (const p of flattenPath(d, 4)) for (let i = 0; i < p.length; i += 2) pts.push([p[i]!, p[i + 1]!]);
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (run: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of run) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2]!, out[out.length - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out;
  };
  const found = [...half(pts), ...half(pts.reverse())];
  hulls.set(symbol, found);
  return found;
}

/** How far any point of a drawing lies from its bone. */
const spans = new Map<string, number>();
function span(symbol: string): number {
  let far = spans.get(symbol);
  if (far === undefined) spans.set(symbol, (far = Math.max(0, ...hull(symbol).map((p) => Math.hypot(...p)))));
  return far;
}

/**
 * How far down (rig y) a drawing reaches when it is drawn through `m`, or `atLeast` if that is further: most drawings
 * are nowhere near the floor, and their distance from it settles that.
 */
function depth(symbol: string, m: Affine, atLeast = -Infinity): number {
  if (m.ty + Math.hypot(m.b, m.d) * span(symbol) <= atLeast) return atLeast;
  let low = -Infinity;
  for (const [x, y] of hull(symbol)) low = Math.max(low, m.b * x + m.d * y);
  return Math.max(atLeast, low + m.ty);
}

/** `m` with its own bone turned `deg` and scaled on top. */
const turnedBy = (m: Affine, deg: number, sx = 1, sy = sx): Affine => {
  const [c, s] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  return {
    ...m,
    a: (m.a * c + m.c * s) * sx,
    b: (m.b * c + m.d * s) * sx,
    c: (m.c * c - m.a * s) * sy,
    d: (m.d * c - m.b * s) * sy,
  };
};

/** A bone placed by `t` on a parent that is drawn through `m`. */
const attached = (m: Affine, t: BoneTransform): Affine => {
  const [tx, ty] = [m.a * t.x + m.c * t.y + m.tx, m.b * t.x + m.d * t.y + m.ty];
  return turnedBy({ ...m, tx, ty }, t.rot, t.sx, t.sy);
};

/** What can touch the floor: all but the parts that bend out of its way on their own, and the coins. */
const SOLID = rig.slots.filter(({ name }) => !['feather', 'coin1', 'coin2'].includes(name));

/** The lowest point of everything drawn in `pose` but `decals` and the loose parts. */
function lowest(pose: RigPose, decals: readonly string[]): number {
  let low = -Infinity;
  for (const { name, bone } of SOLID) {
    const symbol = pose.symbols[name];
    if (!symbol || decals.some((d) => symbol.startsWith(d))) continue;
    low = depth(symbol, pose.world[bone]!, low);
  }
  return low;
}

const scratch = (clip: AnimClip): FighterArt => ({
  rig,
  clips: { it: clip },
  palettes: { default: {} },
  height: 0,
  icon: '',
});

/** How far `pose` has to move up (or down) for its lowest drawn part to rest on the floor. */
export const sunk = (keyed: Key): number =>
  lowest(samplePose(scratch({ length: 0, keys: [keyed] }), 'it', 0, 0), []);

// What follows his body ---------------------------------------------------------------------------------------

/** One frame of a damped spring towards `to`, thrown by `kick`, never further than `reach` from it. */
function pull(s: Spring, to: number, kick: number, stiff: number, damp: number, reach: number): void {
  s.v = clamp((s.v + (to - s.at) * stiff + kick) * (1 - damp), 26);
  s.at = to + clamp(s.at + s.v - to, reach);
}

/** The wind of a clip's own travel, which the clip doesn't hold: how far it lays the feather back, and the scarf's angle. */
const WIND: [RegExp, { feather: number; scarf: number }][] = [
  [/^(run|dash|dashAttack|dashGrab|sideB)$/, { feather: -26, scarf: -4 }],
  [/^(jump|doubleJump|upB|ledgeJump)$/, { feather: -20, scarf: -72 }],
  [/^(fall|helpless|dair|airDodge|respawn)$/, { feather: 18, scarf: 44 }],
  [/^(walk|runBrake)$/, { feather: -8, scarf: -46 }],
  [/^(hitstun|tumble)$/, { feather: 10, scarf: 12 }],
];
const CALM = { feather: 0, scarf: -64 };

/**
 * Turning round takes him past the camera over a few frames, whatever its keys do in between: he keeps his whole width
 * until `frames` before the middle of the turn, shows his front within `front` of it, and narrows to no less than
 * `body` of his width and `head` of his head's, so he never thins to a sliver. His head comes upright on the way.
 */
const TURNING = { frames: 2, front: 1.1, body: 0.6, head: 0.86 };
/** The front view of what a slot of his head shows. */
const frontOf = (symbol: string) => {
  const front = symbol.replace('3q', 'Front');
  return rig.symbols[front] ? front : 'faceFront';
};

/** What a costume puts on his head is drawn twice, from the side and from the front. */
const HEADGEAR = [
  ['gear', 'gearFront'],
  ['pin', 'pinFront'],
] as const;
/** Under this much of its size, the sack is drawn without the fist round its neck, which would shrink with it. */
const WHOLE_SACK = 0.95;

const LIMBS = ['armB', 'foreB', 'armF', 'foreF', 'thighB', 'shinB', 'thighF', 'shinF'];

/** Coins thrown out of the sack by a hit: the clip, the frame, and which way each flies. */
const SPILLS: Record<string, { frame: number; throws: [number, number][] }> = {
  dashAttack: {
    frame: 9,
    throws: [
      [0.34, -0.62],
      [0.16, -0.8],
    ],
  },
  dair: {
    frame: 14,
    throws: [
      [0.36, -0.5],
      [-0.3, -0.62],
    ],
  },
};
const FLIGHT = 17;

/** By this many frames the springs have forgotten how they started. */
const SETTLED = 90;
/** How far the explorer's brim can fold, and the turns tried, nearest first, to swing a loose part clear of the floor. */
const FOLDS = Array.from({ length: 21 }, (_, k) => k / 20);
const TRIES = Array.from({ length: 61 }, (_, k) => (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 6);

const same = (a: Record<string, unknown> = {}, b: Record<string, unknown> = {}): boolean => {
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => a[name] === b[name]);
};

/**
 * `clip` under its own `name`, keyed on every frame. A frame's swaps and draw order are written out wherever they change.
 */
function bake(name: string, clip: Grounded): Key[] {
  const { loop, floor = STANDING.test(name) ? { settle: false, decals: [] } : undefined } = clip;
  const art = scratch(clip);
  const count = clip.length + 1;
  const wind = WIND.find(([is]) => is.test(name))?.[1] ?? CALM;
  const lifts: number[] = [];
  /** The moments he is edge-on to the camera as he turns round, in frames. */
  const edges: number[] = [];
  const poses = Array.from({ length: count }, (_, f) => samplePose(art, 'it', f, f));
  const widths = poses.map((pose) => pose.local.body!.sx);
  widths.forEach((w, f) => {
    const next = widths[f + 1] ?? w;
    if (w === 0 || w * next < 0) edges.push(f + (w && w / (w - next)));
  });
  /** His width on each frame with the narrowing of a turn left out: whatever else sizes him, as rolling up does, stays. */
  const full = widths.map(Math.abs);
  for (const edge of edges)
    for (const [from, way] of [
      [Math.floor(edge), -1],
      [Math.floor(edge) + 1, 1],
    ] as const) {
      let to = from;
      while (full[to + way]! > full[to]!) to += way;
      for (let f = from; f !== to; f += way) full[f] = full[to]!;
    }
  /** The front views shown on the frames he is edge-on. */
  const fronts: Record<number, Record<string, string>> = {};
  poses.forEach((pose, f) => {
    const { body, head } = pose.local;
    const near = Math.min(...edges.map((e) => Math.abs(e - f)), TURNING.frames);
    if (edges.length) {
      const wide = TURNING.body + (1 - TURNING.body) * (near / TURNING.frames) ** 2;
      body!.sx = (body!.sx < 0 ? -1 : 1) * wide * full[f]!;
      head!.sx *= Math.max(wide, TURNING.head) / wide;
      pose.world = worldTransforms(rig, pose.local);
    }
    if (near < TURNING.front) {
      const { c, d } = pose.world.head!;
      const tilt = Math.atan2(-c, d) / rad(1);
      head!.rot -= Math.sign(body!.sx) * tilt * (1 - near / TURNING.front);
      pose.world = worldTransforms(rig, pose.local);
      fronts[f] = {};
      for (const slot of ['head', 'face', 'hat'])
        if (pose.symbols[slot]) pose.symbols[slot] = fronts[f][slot] = frontOf(pose.symbols[slot]);
    }
    const deep = floor ? lowest(pose, floor.decals) : 0;
    lifts[f] = floor?.settle ? deep : Math.max(0, deep);
    for (const bone of CARRIED) pose.world[bone]!.ty -= lifts[f];
  });
  const onFloor = !!floor;
  /** Whether he faces the other way on the frame after `f`. */
  const turns = (f: number) => (poses[f + 1]?.local.body!.sx ?? 1) * poses[f]!.local.body!.sx < 0;

  // The springs, run round a loop until they repeat themselves.
  const feather: Spring = { at: wind.feather, v: 0 };
  const whip: Spring = { at: 0, v: 0 };
  const slide: Spring = { at: 0, v: 0 };
  const rise: Spring = { at: 0, v: 0 };
  const tail: Spring = { at: wind.scarf, v: 0 };
  let [vx, vy, spin] = [0, 0, 0];
  let bent = wind.feather;
  const turnedOver: Record<string, number> = {};
  const out: { pose: Record<string, BonePose>; swaps: Record<string, string | null>; flip: boolean }[] = [];
  const cycle = loop ? clip.length : count;
  /** The frames a loop's springs run before the round that is kept. */
  const warm = loop ? cycle * Math.ceil(SETTLED / cycle) : 0;
  for (let i = 0; i < warm + count; i++) {
    const f = i % cycle;
    const pose = poses[f]!;
    const was = poses[i ? (f + cycle - 1) % cycle : 0]!;
    const [head, before] = [pose.world.head!, was.world.head!];
    const cut = flips(head) !== flips(before);
    const way = flips(head) ? -1 : 1;
    const turn = cut ? 0 : clamp(short(heading(head) - heading(before)) * way, 50);
    const [dx, dy] = cut ? [vx, vy] : [head.tx - before.tx, head.ty - before.ty];
    const [ax, ay] = [clamp(dx - vx, 2.2), clamp(dy - vy, 2.2)];
    const twist = turn - spin;
    [vx, vy, spin] = [dx, dy, turn];

    const set: Record<string, BonePose> = {};
    const swaps: Record<string, string | null> = { ...fronts[f] };
    const seenFrom = pose.symbols.head === 'headFront' ? 0 : 1;
    for (const views of HEADGEAR) swaps[views[seenFrom]] = null;

    // The cap: it rides up when his head drops away from under it, and lags his turns.
    const hat = pose.world.hat!;
    const size = Math.hypot(hat.c, hat.d) || 1;
    pull(rise, 0, -clamp((ax * hat.c + ay * hat.d) / size, 0, 1.6) * 0.34, 0.3, 0.32, 0.55);
    pull(slide, 0, -twist * 0.16 - clamp((ax * hat.a + ay * hat.b) / size, 1.6) * 1.3, 0.26, 0.3, 8);
    const worn = pose.symbols.hat;
    // Less of it where he rolls over his cap, which would push it through the floor.
    const loose =
      onFloor && worn
        ? [1, 0.7, 0.4, 0.2].find((k) => {
            const up = Math.min(0.06, rise.at) * k;
            return depth(worn, turnedBy({ ...hat, ty: hat.ty + hat.d * up }, slide.at * k), 0) < 0.05;
          })
        : 1;
    set.hat = { y: Math.min(0.06, rise.at) * (loose ?? 0), rot: slide.at * (loose ?? 0) };
    if (onFloor && worn) {
      // The explorer's brim is wider than the cap: it tips up and folds where the floor is in its way.
      const m = turnedBy({ ...hat, ty: hat.ty + hat.d * set.hat.y! }, set.hat.rot!);
      const fold = (t: number, side: number) => ({ rot: 14 * t * side, sx: 1 - 0.4 * t, sy: 1 - 0.3 * t });
      const least = (side: number) => {
        const t = FOLDS.find((t) => {
          const { rot, sx, sy } = fold(t, side);
          return depth('explorerBrim', turnedBy(m, rot, sx, sy), 0) < 0.05;
        });
        return t ?? 1;
      };
      const [back, fore] = [least(1), least(-1)];
      if (back || fore) set.brim = back <= fore ? fold(back, 1) : fold(fore, -1);
    }

    // The feather: its quill swings about the fold, and the bend above it whips after the quill.
    const { hat: under } = pose.local;
    const capped = { ...under!, y: under!.y + set.hat.y!, rot: under!.rot + set.hat.rot! };
    const quill = attached(attached(head, capped), pose.local.feather!);
    const across = -clamp((ax * quill.a + ay * quill.b) / (Math.hypot(quill.a, quill.b) || 1), 2);
    const speed = feather.v;
    pull(feather, wind.feather, across * 7 - twist * 0.5, 0.15, 0.24, 34);
    pull(
      whip,
      clamp(wind.feather * 0.9, 34),
      across * 10 - twist * 0.7 - (feather.v - speed) * 0.8,
      0.13,
      0.18,
      44,
    );
    let lean = feather.at;
    let long = 1;
    /** Never further than it can be seen to swing in a frame, on top of his head's own turn. */
    const swung = (to: number) => clamp(to, bent - clamp(50 + turn, 10, 40), bent + clamp(50 - turn, 10, 40));
    let bend = BENDS.reduce(
      (best, b, k) => (Math.abs(b - 12 - whip.at) < Math.abs(BENDS[best]! - 12 - whip.at) ? k : best),
      0,
    );
    if (onFloor) {
      // Folded away from the floor the way that turns it least from where it was.
      const deep = (deg: number, k: number, long = 1) =>
        depth(`feather${k}`, turnedBy(quill, deg, long), 0) - 0.05;
      if (deep(lean, bend) > 0) {
        const free = TRIES.slice(0, 41).find((t) => Math.abs(bent + t) <= 130 && deep(bent + t, 3) <= 0);
        if (free !== undefined) [lean, bend] = [bent + free, 3];
      }
      if (i) lean = swung(lean);
      // Where he rolls right over it, it is squashed under him.
      if (deep(lean, bend) > 0)
        long = [0.8, 0.6, 0.45, 0.3, 0.15].find((s) => deep(lean, bend, s) <= 0) ?? 0.02;
    } else if (i) lean = swung(lean);
    bent = lean;
    set.feather = { rot: lean, ...(long < 1 && { sx: long, sy: long }) };
    if (pose.symbols.feather) swaps.feather = `feather${bend}`;

    // The scarf's tail hangs from the knot at his nape whatever his body does.
    const torso = pose.world.torso!;
    pull(tail, wind.scarf, clamp(-ax * 5 + ay * 9, 16), 0.12, 0.2, 60);
    const level = short(tail.at - heading(torso) * (flips(torso) ? -1 : 1));
    let hung = short(level - (REST.scarf!.rot ?? 0));
    let full = 1;
    if (onFloor) {
      // Laid along the floor where it would hang through it, and pulled up short under him.
      const knot = pose.world.scarf!;
      const deep = (deg: number, k = 1) =>
        Math.max(...[0, 1, 2, 3].map((n) => depth(`scarfTail${n}`, turnedBy(knot, deg, k), 0))) - 0.05;
      if (deep(hung) > 0) {
        for (full of [1, 0.8, 0.6, 0.45, 0.3, 0.15]) {
          const free = TRIES.find((t) => deep(hung + t, full) <= 0);
          if (free === undefined) continue;
          hung += free;
          break;
        }
      }
    }
    set.scarf = { rot: hung, ...(full < 1 && { sx: full, sy: full }) };

    // Shade falls to the lower right, on a limb's +x side. A hand keeps its thumb up, or forward if it hangs.
    let flip = false;
    const face = (bone: string, axis: 'x' | 'y', toward: Pt, margin: number) => {
      const m = pose.world[bone]!;
      const [x, y] = axis === 'x' ? [m.a, m.b] : [m.c, m.d];
      const cos = (x * toward[0] + y * toward[1]) / (Math.hypot(x, y) || 1);
      const last = turnedOver[bone];
      const now = last && Math.abs(cos) <= margin ? last : cos < 0 ? -1 : 1;
      if (last && last !== now) flip = true;
      turnedOver[bone] = now;
      if (now < 0) set[bone] = { ...set[bone], ...(axis === 'x' ? { sx: -1 } : { sy: -1 }) };
    };
    for (const bone of LIMBS) face(bone, 'x', [0.62, 0.79], 0.2);
    /** The same for a hand or what it holds, while it shows: hidden, it would only hold up the frames round it. */
    const held = (slot: string, ...how: [string, 'x' | 'y', Pt, number]) => {
      if (pose.symbols[slot]) face(...how);
      else delete turnedOver[how[0]];
    };
    if (pose.symbols.sack && Math.abs(pose.local.sackH!.sx) < WHOLE_SACK) {
      pose.symbols.sack = 'swag0';
      pose.symbols.handB = swaps.handB = 'fist';
    }
    held('handB', 'palmB', 'x', [0.45, -0.9], 0.25);
    held('handF', 'palmF', 'x', [0.45, -0.9], 0.25);
    held('baton', 'baton', 'y', [0.62, 0.79], 0.12);
    held('gun', 'gun', 'y', [0, 1], 0.1);

    // The sack is drawn lit from eight sides, and the one that fits the way it hangs is shown.
    for (const slot of ['sack', 'sackBack'])
      if (pose.symbols[slot]) {
        const prefix = pose.symbols[slot].slice(0, 4);
        const turnOf = inside(pose.world[SLOT[slot]!.bone]!, KEY_LIGHT) - KEY_LIGHT;
        const k = Math.round((turnOf / 360) * SACK_TURNS);
        swaps[slot] = `${prefix}${((k % SACK_TURNS) + SACK_TURNS) % SACK_TURNS}`;
      }
    if (i >= warm) out[i - warm] = { pose: set, swaps, flip };
  }

  /** The smear being shown: the frame it came on, where it last was at its full size, and how far it has broken up. */
  let stroke: { from: number; at: BonePose; name: string; gone: number } | undefined;
  const spill = SPILLS[name];
  const mouth = spill && poses[spill.frame]!.world.sackH!;
  /** The smear the clip asked for on the last frame: each one is drawn once. */
  let lastSmear: string | null | undefined;
  let shown: Record<string, string | null> | undefined;
  let order: Key['z'];
  const authored = [...clip.keys];
  let [worn, over]: [Key['swaps'], Key['z']] = [undefined, undefined];
  /** Whether the pose is held until the clip's next key. */
  let step = false;
  const keys: Key[] = poses.map((sampled, f) => {
    for (const k of authored)
      if (k.frame === f) {
        if (k.swaps) worn = k.swaps;
        if (k.z) over = k.z;
        if (k.pose) step = k.ease === 'step';
      }
    const { pose: set, swaps } = out[f]!;
    const dressed: Record<string, string | null> = { ...worn, ...swaps };
    const pose: Record<string, BonePose> = {};
    for (const { name: bone, x, y, rot = 0, sx = 1, sy = 1 } of rig.bones) {
      const p = sampled.local[bone]!;
      const add = set[bone];
      const now: Required<BonePose> = {
        x: p.x - x + (add?.x ?? 0),
        y: p.y - y + (add?.y ?? 0) - (bone === 'body' ? lifts[f]! : 0),
        rot: p.rot - rot + (add?.rot ?? 0),
        sx: (p.sx / sx) * (add?.sx ?? 1),
        sy: (p.sy / sy) * (add?.sy ?? 1),
      };
      if (now.x || now.y || now.rot || now.sx !== 1 || now.sy !== 1) pose[bone] = now;
    }
    if (spill && mouth && f >= spill.frame && f < spill.frame + FLIGHT)
      spill.throws.forEach(([sx, sy], j) => {
        const t = f - spill.frame;
        const left = Math.min(1, (FLIGHT - t) / 5);
        pose[`coin${j + 1}`] = {
          x: mouth.tx + mouth.c * 3 + sx * t,
          y: Math.min(-0.7, mouth.ty + mouth.d * 3 + sy * t + 0.032 * t * t),
          rot: 24 * t * Math.sign(sx),
          sx: left,
          sy: left,
        };
        dressed[`coin${j + 1}`] = 'coin';
      });
    // A smear stays whole for up to four frames of its strike, where the swing left it, then breaks up over two.
    const swing = dressed.smear;
    if (swing && swing !== lastSmear) stroke = { from: f, at: pose.fxS!, name: swing, gone: 0 };
    if (stroke) {
      const now = pose.fxS;
      const whole = !!now && Math.abs(now.sx ?? 1) >= Math.abs(stroke.at.sx ?? 1) * 0.95;
      const striking =
        !clip.active || name === 'finalSmashCinematic' || clip.active.some(([a, b]) => f >= a - 2 && f <= b);
      if (swing && striking && f - stroke.from < 4) {
        if (whole) stroke.at = now;
      } else stroke.gone++;
      dressed.smear =
        stroke.gone > 2 ? null : stroke.gone ? `${stroke.name}Out${stroke.gone - 1}` : stroke.name;
      if (stroke.gone <= 2) pose.fxS = stroke.at;
      if (stroke.gone > 2 && !swing) stroke = undefined;
    }
    lastSmear = swing;
    const key: Key = {
      frame: f,
      pose,
      // A part about to turn over is held for the frame, so it can't tween through nothing.
      ease: step || out[f + 1]?.flip || turns(f) ? 'step' : 'linear',
      ...(!same(dressed, shown) && { swaps: dressed }),
      ...(over && !same(over, order) && { z: over }),
    };
    [shown, order] = [dressed, over];
    return key;
  });
  return keys;
}

/** Every clip in `clips` finished the first time something reads its keys: a few milliseconds then, and none at load. */
export function finished(clips: Record<string, Grounded>): Record<string, AnimClip> {
  return Object.fromEntries(
    Object.entries(clips).map(([name, clip]) => {
      let keys: Key[] | undefined;
      const { length, loop, swaps, active, reel } = clip;
      return [
        name,
        {
          length,
          ...(loop && { loop }),
          ...(swaps && { swaps }),
          ...(active && { active }),
          ...(reel !== undefined && { reel }),
          get keys() {
            return (keys ??= bake(name, clip));
          },
        },
      ];
    }),
  );
}
