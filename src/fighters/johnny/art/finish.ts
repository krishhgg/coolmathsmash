import { KEY_LIGHT } from '../../../render/rig/shade';
import type { AnimClip, Key } from '../../../render/rig/types';
import { TURNS, type Turn } from './body';
import { browOf } from './head';
import { LIT, litName } from './parts';
import { rig } from './rig';
import {
  BODY,
  BONE,
  LOCAL,
  Reel,
  WORLD,
  lowestOf,
  measured,
  poseOf,
  worldFrom,
  type Local,
  type World,
} from './sampler';

/**
 * The last pass over every clip, after its poses are authored. It adds what follows from the poses: which drawing of
 * each limb is lit from the upper left on that frame, the brows that go with the face, and the hair, which whips
 * behind the head's moves on a spring and settles.
 */

const DEG = 180 / Math.PI;
const wrap = (deg: number) => deg - 360 * Math.round(deg / 360);

const [LIGHT_X, LIGHT_Y] = [Math.cos(KEY_LIGHT / DEG), Math.sin(KEY_LIGHT / DEG)];

/** How far (degrees) a limb's bone has turned the key light, seen from the bone: 0 when it hangs straight down. */
function turnOf(m: World, bone: number): number {
  const [a, b, c, d] = [m[bone]!, m[bone + 1]!, m[bone + 2]!, m[bone + 3]!];
  const det = a * d - b * c;
  return KEY_LIGHT - Math.atan2((a * LIGHT_Y - b * LIGHT_X) / det, (d * LIGHT_X - c * LIGHT_Y) / det) * DEG;
}

/** The quarter turn nearest `deg`, staying on `was` until it is well past half way, so a limb never flickers. */
function quarter(deg: number, was: Turn | undefined): Turn {
  if (was !== undefined && Math.abs(wrap(deg - was)) < 58) return was;
  return TURNS.reduce((a, b) => (Math.abs(wrap(deg - b)) < Math.abs(wrap(deg - a)) ? b : a));
}

const LIMBS = rig.slots
  .filter((s) => s.symbol && LIT.has(s.symbol))
  .map((s) => ({ name: s.name, symbol: s.symbol!, bone: BONE[s.bone]! * WORLD }));
const HAIR_LINES = measured(/^(hair|curl)Line$/);
const HEAD = BONE.head! * WORLD;

/**
 * The air moving past him in clips whose travel the sim adds (units a frame, y down): the hair streams with it and
 * flutters.
 */
const WIND: Record<string, readonly [number, number]> = {
  walk: [-0.25, 0],
  dash: [-0.9, 0],
  run: [-1, 0],
  runBrake: [-0.4, 0],
  jump: [0, 0.7],
  doubleJump: [0, 0.5],
  fall: [0, -1],
  helpless: [0, -0.8],
  dair: [0, -0.8],
  airDodge: [0, -0.3],
  hitstun: [0.8, 0],
  shieldBreak: [0, 0.8],
  dashAttack: [-0.8, 0],
  finalSmash: [-0.5, 0],
};

interface Whip {
  hair: number;
  curl: number;
  stretch: number;
}

/** The hair's angles (degrees from its rest on the head) and stretch on each frame of a clip, from how the head moves. */
function whip(worlds: readonly World[], loop: boolean, wind: readonly [number, number]): Whip[] {
  const n = worlds.length;
  const head = worlds.map((m) => {
    const [a, b, c, d] = [m[HEAD]!, m[HEAD + 1]!, m[HEAD + 2]!, m[HEAD + 3]!];
    const side = a * d - b * c < 0 ? -1 : 1;
    return { side, angle: Math.atan2(b * side, a * side) * DEG, tx: m[HEAD + 4]!, ty: m[HEAD + 5]! };
  });
  const at = (f: number) => (loop ? head[((f % n) + n) % n]! : head[Math.min(Math.max(f, 0), n - 1)]!);
  const out: Whip[] = [];
  let [hair, hairV, curl, curlV] = [0, 0, 0, 0];
  const laps = loop ? 3 : 1;
  for (let f = 0; f < n * laps; f++) {
    // A clip that plays once starts with the hair at rest.
    if (!loop && f === 0) {
      out.push({ hair, curl, stretch: 0 });
      continue;
    }
    const [was, now, next] = [at(f - 1), at(f), at(f + 1)];
    const side = now.side;
    const phi = now.angle / DEG;
    // Across and along the hair on screen: it stands up from the head.
    const across: [number, number] = [Math.cos(phi) * side, Math.sin(phi)];
    const along: [number, number] = [Math.sin(phi) * side, -Math.cos(phi)];
    const flip = was.side !== side || next.side !== side;
    const accel: [number, number] = flip
      ? [0, 0]
      : [next.tx - 2 * now.tx + was.tx, next.ty - 2 * now.ty + was.ty];
    const spun = flip ? 0 : wrap(now.angle - was.angle) * side;
    const flutter =
      1 + 0.35 * Math.sin((f / (loop ? n : 24)) * 2 * Math.PI * (loop ? Math.max(1, Math.round(n / 12)) : 2));
    // The wind and its own weight: the hair sags to the side he is tipped to.
    const blown = (wind[0] * across[0] + wind[1] * across[1]) * 11 * flutter + 13 * across[1];
    const pull = (accel[0] * across[0] + accel[1] * across[1]) * 9;
    hairV += -0.3 * (hair - blown) - 0.36 * hairV - pull - 0.4 * spun;
    hairV = Math.max(-9, Math.min(9, hairV));
    hair = Math.max(-17, Math.min(17, hair + hairV));
    curlV += -0.2 * (curl - hair * 0.5 - blown * 0.35) - 0.25 * curlV - 0.8 * hairV * 0.25 - pull * 0.35;
    curlV = Math.max(-9, Math.min(9, curlV));
    curl = Math.max(-20, Math.min(20, curl + curlV));
    const lift = accel[0] * along[0] + accel[1] * along[1] + (wind[0] * along[0] + wind[1] * along[1]) * -0.5;
    if (f >= n * (laps - 1)) out.push({ hair, curl, stretch: Math.max(-0.12, Math.min(0.14, -lift * 0.12)) });
  }
  return out;
}

/** The narrowest a boot is drawn while it turns to point the other way. */
const TURNED = 0.75;
/** A boot's scale on one axis, kept from squashing flat as it passes through 0. */
const wide = (v: number) => (Math.abs(v) < TURNED ? (v < 0 ? -TURNED : TURNED) : v);
/** Where the boots' scales are in a drawing. */
const BOOT_SCALES = ['footB', 'footF'].flatMap((name) => [BONE[name]! * LOCAL + 3, BONE[name]! * LOCAL + 4]);
/** Whether a boot turns over between two drawings: it flips in one frame rather than squashing through. */
const flips = (a: Local, b: Local) => BOOT_SCALES.some((i) => a[i]! < 0 !== b[i]! < 0);

/** The face on frame `f`: the resting grin turns to clenched teeth from a move's first frame until its last hit. */
function faceOn(clip: AnimClip, face: string, f: number): string {
  return face === 'grit' && clip.active?.some(([from]) => f < from) ? 'effort' : face;
}

const HAIR = BONE.hair! * LOCAL;
const CURL = BONE.curl! * LOCAL;
const HAIR_Y = BONE.hair! * WORLD + 5;
const BODY_Y = BONE.body! * LOCAL + 1;
const SCRATCH: World = new Float64Array(rig.bones.length * WORLD);

/** `clip` with its limbs lit, its brows on and its hair moving. */
function finishClip(name: string, clip: AnimClip): AnimClip {
  const posed = new Set(clip.keys.filter((k) => k.pose).map((k) => k.frame));
  const last = clip.loop && !posed.has(clip.length) ? clip.length - 1 : clip.length;
  const reel = new Reel(clip);
  // The last key of a loop that is keyed through to its end: read as a loop, it would wrap to the start.
  const ended = clip.loop && last === clip.length ? new Reel({ ...clip, loop: false }) : reel;
  const locals = Array.from({ length: last + 1 }, (_, f) => (f === last ? ended : reel).local(f));
  const worlds = locals.map((local) => worldFrom(local));
  const swing = whip(ended === reel ? worlds : worlds.slice(0, -1), !!clip.loop, WIND[name] ?? [0, 0]);
  const turns: Record<string, Turn> = {};
  const keys: Key[] = [];
  let shown = '';
  let held: NonNullable<Key['swaps']> = {};
  let next = 0;
  for (let f = 0; f <= last; f++) {
    const world = worlds[f]!;
    const authored: Key[] = [];
    for (; next < clip.keys.length && clip.keys[next]!.frame <= f; next++) authored.push(clip.keys[next]!);
    held = authored.filter((k) => k.swaps).at(-1)?.swaps ?? held;
    // The limbs' light and the brows.
    const lit: Record<string, string | null> = {};
    for (const slot of LIMBS) {
      const symbol = held[slot.name] ?? clip.swaps?.[slot.name] ?? slot.symbol;
      if (!LIT.has(symbol)) continue;
      const turn = quarter(turnOf(world, slot.bone), turns[slot.name]);
      turns[slot.name] = turn;
      lit[slot.name] = litName(symbol, turn);
    }
    const face = faceOn(clip, held.face ?? clip.swaps?.face ?? 'grit', f);
    lit.face = face;
    lit.brow = browOf(face);
    const swaps = { ...held, ...lit };
    const wears = JSON.stringify(swaps);
    const z = authored.filter((k) => k.z).at(-1)?.z;
    // Every other frame carries the hair; the rest only where the clip was keyed.
    if (f % 2 && !posed.has(f) && f !== last && !flips(locals[f - 1]!, locals[f + 1]!)) {
      if (wears !== shown || z) keys.push({ frame: f, ...(wears !== shown && { swaps }), ...(z && { z }) });
      shown = wears;
      continue;
    }
    const { hair, curl, stretch } = swing[f % swing.length]!;
    const local = locals[f]!.slice();
    for (const i of BOOT_SCALES) local[i] = wide(local[i]!);
    const swayed = (k: number) => {
      local[HAIR + 2] = hair * k;
      local[HAIR + 3] = 1 - 0.4 * stretch * k;
      local[HAIR + 4] = 1 + stretch * k;
      local[CURL + 2] = curl * k;
    };
    swayed(1);
    // Close to the floor the hair stops at it.
    if (world[HAIR_Y]! >= -6) {
      const rest = Math.max(lowestOf(world, HAIR_LINES), 0) + 0.02;
      for (let k = 1; lowestOf(worldFrom(local, SCRATCH), HAIR_LINES) > rest && k > 0;) swayed((k -= 0.25));
    }
    // Resting on the floor he stays on it, whatever the hair he rolls over on or a turning boot now reaches.
    const worn = { ...clip.swaps, ...held };
    const low = lowestOf(world, BODY, worn);
    if (low > -0.3 && low < 0.5) {
      const now = lowestOf(worldFrom(local, SCRATCH), BODY, worn);
      if (Math.abs(now - low) > 0.02) local[BODY_Y]! += low - now;
    }
    const step = authored.filter((a) => a.pose).at(-1)?.ease === 'step';
    keys.push({
      frame: f,
      pose: poseOf(local),
      ease: step ? 'step' : 'linear',
      ...(wears !== shown && { swaps }),
      ...(z && { z }),
    });
    shown = wears;
  }
  return { ...clip, keys };
}

export const finish = (clips: Record<string, AnimClip>): Record<string, AnimClip> =>
  Object.fromEntries(Object.entries(clips).map(([name, clip]) => [name, finishClip(name, clip)]));
