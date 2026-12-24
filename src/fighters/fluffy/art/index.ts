import { symbolsToSvg } from '../../../render/rig/svg';
import type { AnimClip, ArtSymbol, FighterArt, Paint, Palette, PathShape } from '../../../render/rig/types';
import { ATTACKS } from './attacks';
import { LOCOMOTION } from './clips';
import { FINAL_SMASH } from './finalSmash';
import { flatClaw } from './grabber';
import { palettes } from './palettes';
import { clearing, fitCord, onFloor, trail, turnFace } from './poses';
import { CENTRE, rig } from './rig';
import { SPECIALS, TARGET } from './specials';
import { LEDGE_GRIP, STATES } from './states';

/** Where the line leaves him in the lab: TETHER.handHeight of his 11-unit height, as tetherOrigin puts it. */
const HAND = 6.6;

/** `shapes` moved by (dx, dy). */
function shifted(shapes: PathShape[], dx: number, dy: number): PathShape[] {
  const paint = (p: Paint): Paint =>
    typeof p === 'string'
      ? p
      : p.type === 'radial'
        ? { ...p, cx: p.cx + dx, cy: p.cy + dy }
        : { ...p, x0: p.x0 + dx, y0: p.y0 + dy, x1: p.x1 + dx, y1: p.y1 + dy };
  return shapes.map((s) => ({
    ...s,
    d: s.d.replace(
      /(-?[\d.]+) (-?[\d.]+)/g,
      (_, x: string, y: string) => `${+(Number(x) + dx).toFixed(3)} ${+(Number(y) + dy).toFixed(3)}`,
    ),
    ...(s.fill !== undefined && { fill: paint(s.fill) }),
  }));
}

/** Clips in the air or on a ledge, which have no floor under them. */
const AIRBORNE = new Set(
  (
    'jump doubleJump fall helpless tumble hitstun airDodge respawn grabbed shieldBreak nair fair bair uair dair upB ' +
    'ledgeCatch ledgeHang ledgeClimb ledgeRoll ledgeAttack ledgeJump'
  ).split(' '),
);

/** Every clip, with what follows from its keys worked out: the cord for its length, loose hair, and his fur off the floor. */
const clips: Record<string, AnimClip> = Object.fromEntries(
  Object.entries({ ...LOCOMOTION, ...ATTACKS, ...STATES, ...SPECIALS, ...FINAL_SMASH }).map(
    ([name, clip]) => {
      const drawn = trail(turnFace(fitCord(clearing(clip))));
      // Fuzz Frenzy's swell lifts its halo with him.
      return [
        name,
        clip.loop || AIRBORNE.has(name) ? drawn : onFloor(drawn, name === 'finalSmash' ? 'root' : 'body'),
      ];
    },
  ),
);

const costumeSwaps: Record<string, Record<string, string | null>> = {
  candy: { wear: 'candyPin' },
  xmas: { hat: 'santaHat', hatTip: 'santaTip', lockA: null, lockB: null },
  halloween: { hat: 'witchHat', hatTip: 'witchTip', lockA: null, lockB: null },
  lime: { lockA: 'leafBig', lockB: 'leafSmall' },
};

/** Where each layer of the icon sits: its bone's place on the ball. */
const ICON: [slot: string, x: number, y: number][] = rig.slots
  .filter((s) =>
    [
      'lockB',
      'fur',
      'lockA',
      'coat',
      'wear',
      'bib',
      'hatTip',
      'hat',
      'eyeB',
      'irisB',
      'lidB',
      'eyeF',
      'irisF',
      'lidF',
      'mouth',
    ].includes(s.name),
  )
  .map((s) => {
    let [x, y] = [0, 0];
    for (
      let b = rig.bones.find((o) => o.name === s.bone);
      b && b.name !== 'body';
      b = rig.bones.find((o) => o.name === b.parent)
    ) {
      x += b.x;
      y += b.y;
    }
    return [s.name, x, y];
  });

const PALETTES: Record<string, Palette> = palettes;

/** Whether a shape has no see-through paint, which the match's icon reader would draw solid. */
const opaque = ({ fill }: PathShape) =>
  typeof fill !== 'object' || fill.stops.every((s) => (s.alpha ?? 1) === 1);

/** His head for the HUD and stock icons, at rest, in a costume. */
function iconFor(costume: string): string {
  const symbols: Record<string, ArtSymbol> = {};
  for (const [slot, x, y] of ICON) {
    const swap = costumeSwaps[costume]?.[slot];
    const name = swap === undefined ? rig.slots.find((s) => s.name === slot)!.symbol : swap;
    if (name) symbols[slot] = shifted((rig.symbols[name] as PathShape[]).filter(opaque), x, y);
  }
  const top = costumeSwaps[costume]?.hat ? 9.3 : 7.2;
  const size = top + CENTRE + 0.4;
  return symbolsToSvg(symbols, Object.keys(symbols), PALETTES[costume]!, [-size / 2 - 0.3, -top, size, size]);
}
const costumeIcons = Object.fromEntries(Object.keys(palettes).map((name) => [name, iconFor(name)]));

/** Fluffy (IQ Ball, Coolmath 2011; Catch the Candy, FedoIT 2011), drawn by hand in their style. Plain data. */
export const art: FighterArt = {
  height: 11,
  rig,
  clips,
  palettes,
  costumeSwaps,
  icon: costumeIcons.default!,
  costumeIcons,
  ledgeGrip: LEDGE_GRIP,
  projectiles: {
    /** Candy Frisbee's spinning candy (radius 2.2). */
    candy: { symbols: rig.symbols, symbol: 'candy', scale: 1 },
  },
  /**
   * IQ Ball's reticle for Point Grapple, drawn at the real aim in a match. The lab shows it on the clip's target
   * until frame 23, the latest the line anchors.
   */
  reticle: {
    symbols: rig.symbols,
    symbol: 'reticle',
    scale: 1,
    preview: { neutralB: { frame: 0, to: 23, x: TARGET[0], y: -TARGET[1] } },
  },
  /**
   * The grabber of Point Grapple and Quick Grapple, the rig's own line and tip drawings, drawn from his hand to the
   * line's real end in a match. The lab shows Point Grapple's flying at the clip's target from the shot on 12 and
   * holding there to 40, and Quick Grapple's flying 120 units straight up from the shot on 8 and holding there to
   * 28, through the reel pose.
   */
  tetherLine: {
    symbols: { line: rig.symbols.line!, tip: flatClaw() },
    line: 'line',
    tip: 'tip',
    moves: ['neutralB', 'upB'],
    preview: {
      neutralB: { frame: 12, to: 40, from: [0, HAND], end: [TARGET[0], -TARGET[1]], travel: 12 },
      upB: { frame: 8, to: 28, from: [0, HAND], end: [0, HAND + 120], travel: 10 },
    },
  },
};
