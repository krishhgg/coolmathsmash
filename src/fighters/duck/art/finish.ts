import type { Pose } from '../../../render/rig/author';
import { flattenPath } from '../../../render/rig/geometry';
import { continuous } from '../../../render/rig/keys';
import { samplePose, type Affine } from '../../../render/rig/sample';
import type { AnimClip, Key } from '../../../render/rig/types';
import { DEG, NECK_REACH, footing, leg, neckShadow, world } from './poses';
import { rig } from './rig';

/**
 * What follows from a clip's keys, worked out on every frame: feet kept on the floor, the neck stretched from chest to
 * head, the feathers and costume tails that lag behind him, and which side of a wing shows. Clips are finished when they
 * first play (clips.ts).
 */

interface Finish {
  /**
   * How he meets the floor: `lift` raises all of him when something would dip below it (rolls, getting up), `feet`
   * raises only the foot that dips. Left out for clips in the air.
   */
  floor?: 'lift' | 'feet';
  /** The first frame that stands on the floor, for a ledge getup the engine has yet to move onto the stage. */
  from?: number;
  /** How the engine moves him while it plays, in units a frame (y down), for the pull on whatever hangs loose. */
  wind?: readonly [number, number] | ((frame: number) => readonly [number, number]);
  /** Whether his feet hang loose where the clip doesn't pick a drawing for them. */
  loose?: boolean;
}

/** The corners round the outside of a drawing, and how far the furthest is from its origin. */
interface Hull {
  points: number[];
  reach: number;
}
const hulls = new Map<string, Hull>();
function hullOf(symbol: string): Hull {
  const known = hulls.get(symbol);
  if (known) return known;
  const shapes = rig.symbols[symbol];
  const pts: [number, number][] = [];
  if (Array.isArray(shapes))
    for (const { d } of shapes)
      for (const p of flattenPath(d, 4)) for (let i = 0; i < p.length; i += 2) pts.push([p[i]!, p[i + 1]!]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (from: readonly [number, number][]) => {
    const out: [number, number][] = [];
    for (const [x, y] of from) {
      for (; out.length > 1; out.pop()) {
        const [[ax, ay], [bx, by]] = [out.at(-2)!, out.at(-1)!];
        if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) > 0) break;
      }
      out.push([x, y]);
    }
    return out;
  };
  const points = [...side(pts), ...side(pts.reverse())].flat();
  const hull = { points, reach: Math.max(0, ...pts.map(([x, y]) => Math.hypot(x, y))) };
  hulls.set(symbol, hull);
  return hull;
}
/** The lowest point of `symbol` drawn with `m`, or -Infinity when all of it is above `floor`. */
function lowest(m: Affine, symbol: string | null | undefined, floor = 0): number {
  let y = -Infinity;
  if (!symbol) return y;
  const { points, reach } = hullOf(symbol);
  if (m.ty + reach * Math.hypot(m.b, m.d) < floor) return y;
  for (let i = 0; i < points.length; i += 2) y = Math.max(y, m.b * points[i]! + m.d * points[i + 1]! + m.ty);
  return y;
}

/** `m` turned by `deg` about its own origin. */
function spun(m: Affine, deg: number): Affine {
  const [c, s] = [Math.cos(deg / DEG), Math.sin(deg / DEG)];
  return { ...m, a: m.a * c + m.c * s, b: m.b * c + m.d * s, c: m.c * c - m.a * s, d: m.d * c - m.b * s };
}

type Symbols = Record<string, string | null | undefined>;

/**
 * Raises any leg whose foot would dip below the floor until it rests on it, the leg folding to reach and the foot
 * keeping its angle. It works on the duck at his own size, facing right: the base only grows, squashes or mirrors him
 * about his feet, which keeps the floor where it is.
 */
function plantFeet(pose: Pose, symbols: Symbols): Pose {
  const { sx = 1, sy = 1 } = pose.base ?? {};
  const flat: Pose = { ...pose, base: { ...pose.base, sx: 1, sy: 1 } };
  let p = flat;
  for (const side of ['B', 'F'] as const)
    for (let i = 0; i < 4; i++) {
      const dip = lowest(world(p, `foot${side}`)[`foot${side}`]!, symbols[`foot${side}`]);
      if (dip <= 0.01) break;
      const { to, toe } = footing(p, side);
      p = leg(p, side, [to[0], to[1] - dip], toe);
    }
  return p === flat ? pose : { ...p, base: { ...p.base, sx, sy } };
}

/** Lifts the whole duck when any part of him is below the floor. */
function standUp(pose: Pose, symbols: Symbols): Pose {
  const w = world(pose);
  let dip = 0;
  for (const { name, bone, decor } of rig.slots)
    if (!decor && bone !== 'neck') dip = Math.max(dip, lowest(w[bone]!, symbols[name]));
  return dip > 0 ? { ...pose, base: { ...pose.base, y: (pose.base?.y ?? 0) - dip } } : pose;
}

/** The furthest the neck turns in a frame. */
const QUICK = 52;
const CHEST = [0.2, -1.15] as const;
const SKULL = [-0.1, 0.45] as const;
/** Stretches the neck from the top of the chest to the head, thinner the further it goes. */
function neckOf(
  pose: Pose,
  last: number | undefined,
): { x: number; y: number; rot: number; sx: number; sy: number } {
  const w = world({ ...pose, base: {}, root: {} }, 'head');
  const on = (m: Affine, [x, y]: readonly [number, number]) =>
    [m.a * x + m.c * y + m.tx, m.b * x + m.d * y + m.ty] as const;
  const [x, y] = on(w.body!, CHEST);
  const [hx, hy] = on(w.head!, SKULL);
  const d = Math.hypot(hx - x, hy - y);
  const to = Math.atan2(hy - y, hx - x) * DEG;
  // With the head tucked into the belly the neck has nowhere to go, so it keeps the angle it had.
  const sure = last === undefined ? 1 : Math.min(1, Math.max(0, (d - 0.35) / 0.9));
  const from = last ?? to;
  const bend = (to + 360 * Math.round((from - to) / 360) - from) * sure;
  const rot = from + Math.max(-QUICK, Math.min(QUICK, bend));
  return { x, y, rot, sx: Math.max(0.35, d), sy: Math.max(0.58, Math.min(1, 1.2 - d * 0.13)) };
}

/**
 * Whatever hangs loose: the angle it points at from its parent, how far the air and his own movement push it, how far
 * it may swing, and how heavily it hangs.
 */
const LOOSE: Record<string, { rest: number; push: number; most: number; hang: number }> = {
  tuft: { rest: -118, push: 15, most: 42, hang: 0 },
  tail: { rest: -168, push: 9, most: 26, hang: 0 },
  hatTail: { rest: 180, push: 26, most: 60, hang: 1.1 },
  wearTail: { rest: 180, push: 26, most: 58, hang: 1.0 },
};

/** The longest drawing that hangs from each of them, in any costume. */
const HANGING: Record<string, string> = {
  tuft: 'tuft',
  tail: 'tail',
  hatTail: 'headbandTail',
  wearTail: 'scarfTail',
};
/** No costume's tail or headgear reaches further than this from its bone. */
const WORN_REACH = 5.2;
/** What sits on his head, by bone. */
const HATS = { crown: ['crown'], crest: ['crest'], hat: ['headband', 'goggles'] };
/** How far headgear is pushed down onto his head at most. */
const SQUASHED = 1.15;

/** Upside down in a roll, or flat on his back, the floor pushes in his headgear instead of letting it through. */
function pressHats(pose: Pose): void {
  // Each sits on the head's own centre, so they share its transform.
  const m = world(pose, 'head').head!;
  if (m.ty + WORN_REACH * Math.hypot(m.b, m.d) < 0) return;
  const det = m.a * m.d - m.b * m.c;
  for (const [bone, drawings] of Object.entries(HATS)) {
    const dip = Math.min(SQUASHED, Math.max(...drawings.map((hat) => lowest(m, hat))));
    // Straight up on screen, in the head's frame.
    if (dip > 0) pose[bone] = { ...pose[bone], x: (m.c * dip) / det, y: (-m.a * dip) / det };
  }
}

/**
 * Swings whatever hangs loose behind the movement of what it hangs from. `floorFrom` is the first frame with a floor
 * under it, which nothing swings through.
 */
function sway(poses: Pose[], clip: AnimClip, wind: NonNullable<Finish['wind']>, floorFrom: number): void {
  const blow = typeof wind === 'function' ? wind : () => wind;
  const worlds = poses.map((pose) => world(pose, ...Object.keys(LOOSE)));
  const m = poses.length;
  const parents = Object.fromEntries(rig.bones.map((b) => [b.name, b.parent!]));
  for (const [bone, { rest, push, most, hang }] of Object.entries(LOOSE)) {
    let [turn, speed] = [NaN, 0];
    const cycle = clip.loop ? m - 1 : m;
    const from = clip.loop ? -2 * cycle : 0;
    for (let k = from; k < m; k++) {
      const i = ((k % cycle) + cycle) % cycle;
      const at = k === m - 1 ? m - 1 : i;
      const before = clip.loop ? (i + cycle - 1) % cycle : Math.max(0, i - 1);
      const [now, was] = [worlds[i]![bone]!, worlds[before]![bone]!];
      const [bx, by] = blow(i);
      const [vx, vy] = [now.tx - was.tx + bx, now.ty - was.ty + by];
      const up = worlds[i]![parents[bone]!]!;
      const mirror = up.a * up.d - up.b * up.c < 0 ? -1 : 1;
      const facing =
        (Math.atan2(up.b, up.a) * DEG + mirror * (rest + (Number.isFinite(turn) ? turn : 0))) / DEG;
      const [dx, dy] = [Math.cos(facing), Math.sin(facing)];
      // The air drags it against his movement, and cloth also hangs.
      const pull = mirror * push * (dx * (hang - vy) + dy * vx);
      const goal = Math.max(-most, Math.min(most, (Number.isFinite(turn) ? turn * 0.35 : 0) + pull));
      if (!Number.isFinite(turn)) turn = goal;
      speed = Math.max(-13, Math.min(13, (speed + (goal - turn) * 0.16) * 0.8));
      turn += speed;
      if (i >= floorFrom) {
        const m = worlds[i]![bone]!;
        const near = m.ty + WORN_REACH * Math.hypot(m.b, m.d) > 0;
        const dip = (by: number) => (near ? lowest(spun(m, by), HANGING[bone]) : 0);
        let least = dip(turn);
        const hung = turn;
        for (let up = 6; up <= 180 && least > 0.04; up += 6)
          for (const by of [hung - up, hung + up]) {
            const y = dip(by);
            if (y < least - 0.01) [least, turn] = [y, by];
          }
      }
      if (k >= 0) {
        const pose = poses[at]!;
        pose[bone] = { ...pose[bone], rot: Math.round(((pose[bone]?.rot ?? 0) + turn) * 100) / 100 };
      }
    }
    if (clip.loop) poses[m - 1]![bone] = { ...poses[0]![bone] };
  }
}

/** The drawings of a wing by the way it points on screen: back, up, forwards, down. */
const SIDES: Record<string, readonly [string, string, string, string]> = {
  wingOpen: ['wingOpen', 'wingUp', 'wingFront', 'wingDown'],
  wingCurl: ['wingCurl', 'wingCurl', 'wingCurlF', 'wingCurlF'],
  wingPoint: ['wingPoint', 'wingPoint', 'wingPointF', 'wingPointF'],
  evoWing: ['evoWing', 'evoWingUp', 'evoWingFront', 'evoWingDown'],
};
/** Which of the four a wing at world angle `to` shows, holding on to the last one a little past the corner. */
function quarter(to: number, last: number | undefined): number {
  const deg = (((to + 180) % 360) + 360) % 360;
  if (last !== undefined) {
    const off = Math.abs(((deg - last * 90 + 540) % 360) - 180);
    if (off < 57) return last;
  }
  return Math.round(deg / 90) % 4;
}

const FEET = ['footB', 'footF'] as const;

/** `keys` with each effect left where the last key put it, on the keys that don't move it. */
function held(keys: Key[]): Key[] {
  const put: Pose = {};
  return keys.map((k) => {
    if (!k.pose) return k;
    for (const name of ['fx1', 'fx2', 'fx3']) if (k.pose[name]) put[name] = k.pose[name];
    return { ...k, pose: { ...put, ...k.pose } };
  });
}

/** `clip` finished: one key a frame, with everything above worked out. */
export function finish(
  source: AnimClip,
  { floor, from = 0, wind = [0, 0], loose = false }: Finish = {},
): AnimClip {
  const clip: AnimClip = {
    ...source,
    keys: continuous(rig, held(source.keys), { onScreen: true, keep: ['base', 'body'] }),
  };
  const art = {
    rig: { ...rig, slots: [] },
    clips: { clip },
    palettes: { default: {} },
    height: 0,
    icon: '',
  };
  const defaults = Object.fromEntries(rig.slots.map((s) => [s.name, s.symbol]));
  const worn: Symbols[] = [];
  const order: Key['z'][] = [];
  const poses: Pose[] = [];
  let swaps: Key['swaps'];
  let z: Key['z'];
  let next = 0;
  for (let frame = 0; frame <= clip.length; frame++) {
    for (; next < clip.keys.length && clip.keys[next]!.frame <= frame; next++) {
      swaps = clip.keys[next]!.swaps ?? swaps;
      z = clip.keys[next]!.z ?? z;
    }
    // A key's set is all he shows: what it leaves out goes back to how he stands.
    const picked: Symbols = { ...(swaps ?? clip.swaps) };
    if (loose) for (const foot of FEET) picked[foot] ??= 'footLimp';
    const { local } = samplePose(
      art,
      'clip',
      clip.loop && frame === clip.length ? clip.length - 1e-6 : frame,
      0,
    );
    let pose: Pose = {};
    for (const { name, x, y, rot = 0, sx = 1, sy = 1 } of rig.bones) {
      const p = local[name]!;
      pose[name] = { x: p.x - x, y: p.y - y, rot: p.rot - rot, sx: p.sx / sx, sy: p.sy / sy };
    }
    if (floor && frame >= from) {
      const shown = { ...defaults, ...picked };
      if (floor === 'feet') pose = plantFeet(pose, shown);
      pose = standUp(pose, shown);
      pressHats(pose);
    }
    poses.push(pose);
    worn.push(picked);
    order.push(z);
  }
  let bend: number | undefined;
  let before: Pose | undefined;
  for (const pose of poses) {
    // Planting a foot works its angles out afresh, so each takes the whole turns nearest the last frame's.
    for (const { name } of rig.bones)
      if (before && name !== 'base' && name !== 'body')
        pose[name]!.rot! += 360 * Math.round((before[name]!.rot! - pose[name]!.rot!) / 360);
    before = pose;
    pose.neck = neckOf(pose, bend);
    bend = pose.neck.rot;
  }
  sway(poses, clip, wind, floor ? from : Infinity);
  const sides: Record<string, number | undefined> = {};
  const showSides = (frame: number): Symbols => {
    const pose = poses[frame]!;
    const w = world({ ...pose, base: { ...pose.base, sx: Math.abs(pose.base?.sx ?? 1) } }, 'wingB', 'wingF');
    const on = { ...worn[frame] };
    for (const slot of ['wingF', 'wingB']) {
      const set = SIDES[on[slot] ?? ''];
      if (!set) continue;
      const m = w[slot]!;
      const side = quarter(Math.atan2(-m.b, -m.a) * DEG, sides[slot]);
      sides[slot] = side;
      on[slot] = set[side]!;
    }
    return on;
  };
  // A loop starts with the sides its last time round ended on, so none of them turns over at the seam.
  if (clip.loop) for (let frame = 0; frame < clip.length; frame++) showSides(frame);
  const keys: Key[] = [];
  let shown = '';
  let layers: Key['z'];
  poses.forEach((pose, frame) => {
    const on = showSides(frame);
    if (on.neck === undefined && Math.hypot(pose.head?.x ?? 0, pose.head?.y ?? 0) > NECK_REACH)
      on.neck = 'neckLong';
    const out: Key = { frame, pose, ease: 'linear' };
    const wears = JSON.stringify(on);
    if (wears !== shown) out.swaps = on as Record<string, string | null>;
    shown = wears;
    if (order[frame] !== layers) out.z = order[frame] ?? {};
    layers = order[frame];
    keys.push(out);
  });
  return neckShadow({
    length: clip.length,
    keys,
    ...(clip.loop && { loop: true }),
    ...(clip.active && { active: clip.active }),
  });
}

/** A clip as it is keyed, and how to finish it. */
export type Take = () => [clip: AnimClip, how?: Finish];
