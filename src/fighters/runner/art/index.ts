import type { AnimClip, FighterArt, Key } from '../../../render/rig/types';
import { LEDGE_ATTACK, LEDGE_CLIMB, LEDGE_ROLL } from '../../../sim/constants';
import { attacks } from './attacks';
import { boxDropClips } from './box-drop';
import { LEDGE_GRIP, clips } from './clips';
import { finalSmashClips, tunnelFlipView } from './finalSmash';
import { costumeSwaps, palettes } from './palettes';
import { charging, followThrough } from './motion';
import { shortTurns, turnovers } from './poses';
import { portrait } from './portrait';
import { rig } from './rig';
import { strafeDashClips } from './strafe-dash';

/**
 * Ground clips whose tweens between planted poses dip a foot or a knee into the floor: keyed on every frame and
 * lifted there (motion.ts).
 */
const FLOORED = new Set([
  'run',
  'runBrake',
  'dash',
  'utilt',
  'getupAttack',
  'dashGrab',
  'spotDodge',
  'grabRelease',
  'jabRapid',
  'ftilt',
  'dtilt',
  'fsmash',
  'usmash',
  'dsmash',
  'pivotGrab',
  'pummel',
  'fthrow',
  'sideB',
  'neutralB',
  'dashAttack',
  'bthrow',
  'finalSmash',
]);

/** Clips that keep her down on the floor from start to end. */
const RESTING = new Set([
  ...['down', 'getupStand', 'techInPlace', 'rollForward', 'rollBack'],
  ...['techRoll', 'techRollBack', 'getupRoll', 'getupRollBack'],
]);

/** Clips with no floor under them, whose antennae may swing below her feet. */
const AIRBORNE =
  /^(jump|doubleJump|fall|helpless|tumble|hitstun|airDodge|ledge.*|upB|respawn|grabbed|shieldBreak|nair|fair|bair|uair|dair|.*Air)$/;

/** The frame the engine has her standing on the stage from, in the clips that climb up to it. */
const UP_FROM_LEDGE: Record<string, number> = {
  ledgeClimb: LEDGE_CLIMB.moveEnd,
  ledgeRoll: LEDGE_ROLL.moveEnd,
  ledgeAttack: LEDGE_ATTACK.moveEnd,
};

/** `clip` with its keys worked out the first time something plays it: a millisecond or three then, and none at load. */
function onDemand(clip: AnimClip, bake: () => AnimClip): AnimClip {
  let keys: Key[] | undefined;
  return {
    ...clip,
    get keys() {
      return (keys ??= bake().keys);
    },
  };
}

/** Every clip turns each part the short way. Box Drop's stay as they are keyed, since she is a crate for most of them. */
const drawn = Object.fromEntries(
  Object.entries({ ...clips, ...attacks, ...boxDropClips, ...strafeDashClips, ...finalSmashClips }).map(
    ([name, clip]) => {
      const footing = {
        landed: UP_FROM_LEDGE[name] ?? (AIRBORNE.test(name) ? Infinity : 0),
        floored: FLOORED.has(name),
        resting: RESTING.has(name),
        gripping: name.startsWith('ledge'),
      };
      const turned = () => (name.startsWith('downB') ? clip.keys : shortTurns(turnovers(clip.keys)));
      return [name, onDemand(clip, () => followThrough({ ...clip, keys: turned() }, footing))];
    },
  ),
);

/** The frame each smash waits on while it charges (moves.ts `charge`, counted from 0), and how long it can wait. */
const HOLDS = { fsmash: 7, usmash: 5, dsmash: 2 };
const CHARGE = 60;
for (const [move, hold] of Object.entries(HOLDS)) {
  const clip = drawn[move]!;
  drawn[`${move}Charge`] = onDemand({ length: CHARGE, swaps: clip.swaps, keys: [] }, () =>
    charging(clip, hold, CHARGE),
  );
}

const costumeIcons = Object.fromEntries(
  Object.entries(palettes).map(([name, palette]) => [name, portrait(palette, costumeSwaps[name])]),
);

/** The Runner (Run, Run 2 and Run 3, Joseph Cloutier, 2008-2014), drawn from scratch. Plain data: no Pixi. */
export const art: FighterArt = {
  height: 13,
  rig,
  clips: drawn,
  palettes,
  costumeSwaps,
  ledgeGrip: LEDGE_GRIP,
  viewFlips: { finalSmash: tunnelFlipView },
  icon: costumeIcons.default!,
  costumeIcons,
};
