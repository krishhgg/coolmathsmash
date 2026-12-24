import type { FighterArt, PropArt } from '../../../render/rig/types';
import { aimedShotClips, aimedShotProp } from './aimedShot';
import { attacks, frameData } from './attacks';
import { duckRaftClips, duckRaftPopProp, duckRaftProp } from './duckRaft';
import { fullArsenalClips, fullArsenalProps } from './fullArsenal';
import { LEDGE_GRIP, clips } from './clips';
import { lazily } from './lazy';
import { alive } from './life';
import { palettes } from './palettes';
import { portrait } from './portrait';
import { shortTurns } from './poses';
import { edged, rig } from './rig';

/**
 * The thrown things, for the lab's sheets of the moves that fire them (a match draws its own entities): each
 * tennis ball and the grenade where it spawns, moving at its launch speed. A ball is 1.4 units in radius.
 */
const SHOTS: Record<string, string> = {
  jabBall: 'jab',
  shot: 'ftilt',
  lob: 'utilt',
  skip: 'dtilt',
  ringBall: 'nair',
  airShot: 'fair',
  recoilShot: 'bair',
  upShot: 'uair',
  downShot: 'dair',
  grenade: 'sideB',
};
const projectiles: Record<string, PropArt> = Object.fromEntries(
  Object.entries(SHOTS).map(([entity, move]) => {
    const { frame, x, y, vx, vy } = frameData.SPAWNS[move]![0]!;
    const grenade = entity === 'grenade';
    return [
      entity,
      {
        symbols: rig.symbols,
        symbol: grenade ? 'grenade' : 'fxBall',
        scale: grenade ? 1.5 : 1.4,
        preview: { [move]: { frame, x, y, vx, vy } },
      },
    ];
  }),
);

/** Every clip turns each part the short way round and gets its springs (life.ts), the first time it plays. */
const authored = { ...clips, ...attacks, ...aimedShotClips, ...duckRaftClips, ...fullArsenalClips };
const drawn = lazily(
  Object.fromEntries(
    Object.entries(authored).map(([name, clip]) => [
      name,
      () => alive(name, { ...clip, keys: shortTurns(clip.keys) }),
    ]),
  ),
);

/** Each costume's own hat and ring. */
const DRESSED = ['Sunset', 'Lagoon', 'Night', 'Cherry'] as const;
const costumeSwaps = Object.fromEntries(
  DRESSED.map((name) => [
    name.toLowerCase(),
    edged({ hat: `hat${name}`, ringBack: `ringBack${name}`, ringFront: `ringFront${name}` }),
  ]),
);

const portraits = lazily({
  default: () => portrait(palettes.default),
  ...Object.fromEntries(
    DRESSED.map((name) => [
      name.toLowerCase(),
      () => portrait(palettes[name.toLowerCase() as Lowercase<typeof name>], `hat${name}`),
    ]),
  ),
});

/** The Raft Wars kids, two kids of our own design drawn by hand in a Flash cartoon style. Plain data. */
export const art: FighterArt = {
  height: 13,
  rig,
  clips: drawn,
  palettes,
  costumeSwaps,
  ledgeGrip: LEDGE_GRIP,
  projectiles: {
    ...projectiles,
    aimedShot: aimedShotProp,
    duckRaft: duckRaftProp,
    duckRaftPop: duckRaftPopProp,
    ...fullArsenalProps,
  },
  /** Drawn when a menu or a match first asks for it. */
  get icon() {
    return portraits.default!;
  },
  costumeIcons: portraits,
};
