import type { FighterDef } from '../../fighters/types';
import { describe, expect, it } from 'vitest';
import { MAX_ZOOM } from '../camera';
import type { AnimClip, ArtSymbol, FighterArt, PathShape } from './types';
import { createRigView, symbolContext } from './view';
import { clipTier, createMatchWarmup, warmupKey } from './warmup';

const BOX: PathShape[] = [{ d: 'M0 0L2 0L2 2L0 2Z', fill: 'main' }];

function makeSpyFighter(
  id: string,
  opts: { transformInto?: string; forms?: readonly string[]; onClip?: (entry: string) => void } = {},
) {
  const clipsRead: string[] = [];
  const symsRead: string[] = [];
  const propRead: string[] = [];
  const reticleRead: string[] = [];
  const tetherRead: string[] = [];
  const symbols: Record<string, ArtSymbol> = {};
  const lazySym = (name: string, val: ArtSymbol = BOX) => {
    let made: ArtSymbol | undefined;
    Object.defineProperty(symbols, name, {
      enumerable: true,
      get: () => {
        if (!made) {
          symsRead.push(name);
          made = val;
        }
        return made;
      },
    });
  };
  lazySym('body');
  lazySym('defaultHat');
  lazySym('altHat');
  lazySym('unusedHat');
  lazySym('walkStep');
  lazySym('jabFx');
  lazySym('specialFx');
  lazySym('hurtFace');
  lazySym('fsAura');
  lazySym('unusedSym');
  lazySym('blinkA');
  lazySym('blinkB');
  symbols.blink = { loop: ['blinkA', 'blinkB', 'blinkA'], fps: 12 };

  const clips: Record<string, AnimClip> = {};
  const lazyClip = (name: string, clip: AnimClip) => {
    let made: AnimClip | undefined;
    Object.defineProperty(clips, name, {
      enumerable: true,
      get: () => {
        if (!made) {
          clipsRead.push(name);
          opts.onClip?.(`${id}:${name}`);
          made = clip;
        }
        return made;
      },
    });
  };
  // Multi-keyframe repeated swaps plus a missing symbol name exercise deduplication and round-robin turn order.
  lazyClip('idle', {
    length: 10,
    keys: [
      { frame: 0, swaps: { head: 'blink' } },
      { frame: 5, swaps: { head: 'blink', fx: 'missingSymbol' } },
    ],
  });
  lazyClip('walk', {
    length: 10,
    keys: [
      { frame: 0, swaps: { fx: 'walkStep' } },
      { frame: 5, swaps: { fx: 'walkStep' } },
    ],
  });
  lazyClip('jab', { length: 6, keys: [{ frame: 0, swaps: { fx: 'jabFx' } }] });
  lazyClip('neutralB', { length: 12, keys: [{ frame: 0, swaps: { fx: 'specialFx' } }] });
  lazyClip('hitstun', { length: 8, keys: [{ frame: 0, swaps: { head: 'hurtFace' } }] });
  lazyClip('ledgeHang', { length: 4, keys: [{ frame: 0 }] });
  lazyClip('finalSmash', { length: 30, keys: [{ frame: 0, swaps: { fx: 'fsAura' } }] });
  lazyClip('taunt', { length: 20, keys: [{ frame: 0 }] });

  const makeLazyTable = (log: string[], names: string[]) => {
    const tbl: Record<string, ArtSymbol> = {};
    for (const name of names) {
      let made: ArtSymbol | undefined;
      Object.defineProperty(tbl, name, {
        enumerable: true,
        get: () => {
          if (!made) {
            log.push(name);
            made = BOX;
          }
          return made;
        },
      });
    }
    return tbl;
  };
  const propSymbols = makeLazyTable(propRead, ['shot', 'shotFront', 'stack1', 'stack2', 'unusedProp']);
  const reticleSymbols = makeLazyTable(reticleRead, ['aim']);
  const tetherSymbols = makeLazyTable(tetherRead, ['cord', 'tip']);

  let altPaletteReads = 0;
  const altPalette: Record<string, string> = {};
  Object.defineProperty(altPalette, 'main', {
    enumerable: true,
    get: () => {
      altPaletteReads++;
      return '#00ff00';
    },
  });

  let unwornPaletteRead = false;
  const unwornPalette: Record<string, string> = {};
  Object.defineProperty(unwornPalette, 'main', {
    enumerable: true,
    get: () => {
      unwornPaletteRead = true;
      return '#0000ff';
    },
  });

  const art: FighterArt = {
    height: 10,
    icon: '',
    palettes: {
      default: { main: '#ff0000' },
      alt: altPalette,
      bare: { main: '#ffff00' },
      unworn: unwornPalette,
    },
    costumeSwaps: {
      alt: { hat: 'altHat' },
      bare: { hat: null },
      unworn: { hat: 'unusedHat' },
    },
    rig: {
      bones: [{ name: 'root', x: 0, y: 0 }],
      slots: [
        { name: 'body', bone: 'root', symbol: 'body' },
        { name: 'head', bone: 'root', symbol: null },
        { name: 'hat', bone: 'root', symbol: 'defaultHat' },
        { name: 'fx', bone: 'root', symbol: null },
      ],
      symbols,
    },
    clips,
    projectiles: {
      fireball: {
        symbols: propSymbols,
        symbol: 'shot',
        front: 'shotFront',
        stack: ['stack1', 'stack2'],
        scale: 2,
      },
    },
    reticle: { symbols: reticleSymbols, symbol: 'aim', scale: 1.5 },
    tetherLine: { moves: ['neutralB'], symbols: tetherSymbols, line: 'cord', tip: 'tip' },
  };

  const def = {
    id,
    name: id,
    art,
    stats: { width: 8, height: 10 },
    forms: opts.forms,
    moves: opts.transformInto ? { downB: { transform: { frame: 10, into: opts.transformInto } } } : {},
  } as unknown as FighterDef;

  return {
    def,
    art,
    clipsRead,
    symsRead,
    propRead,
    reticleRead,
    tetherRead,
    altPaletteReads: () => altPaletteReads,
    wasUnwornPaletteRead: () => unwornPaletteRead,
  };
}

describe('MatchWarmup', () => {
  it('classifies clip tiers in order: normals, specials, hitstun/ledge, Final Smash/taunt', () => {
    expect(clipTier('idle')).toBe(0);
    expect(clipTier('run')).toBe(0);
    expect(clipTier('fsmash')).toBe(0);
    expect(clipTier('techRollBack')).toBe(0);
    expect(clipTier('neutralB')).toBe(1);
    expect(clipTier('downBAir')).toBe(1);
    expect(clipTier('hitstun')).toBe(2);
    expect(clipTier('ledgeClimb')).toBe(2);
    expect(clipTier('downBound')).toBe(2);
    expect(clipTier('finalSmash')).toBe(3);
    expect(clipTier('finalSmashCinematic')).toBe(3);
    expect(clipTier('taunt')).toBe(3);
  });

  it('visits only the match fighters, transforms, forms, props and worn costumes, caching contexts in round-robin tier order', () => {
    const log: string[] = [];
    const onClip = (entry: string) => log.push(entry);
    const alpha = makeSpyFighter('alpha', { transformInto: 'alphaForm', onClip });
    const alphaForm = makeSpyFighter('alphaForm', { onClip });
    const beta = makeSpyFighter('beta', { forms: ['betaAltForm'], onClip });
    const betaAltForm = makeSpyFighter('betaAltForm', { onClip });
    const benched = makeSpyFighter('benched', { onClip });
    const roster: Record<string, FighterDef> = {
      alpha: alpha.def,
      alphaForm: alphaForm.def,
      beta: beta.def,
      betaAltForm: betaAltForm.def,
      benched: benched.def,
    };
    const lookup = (id: string) => roster[id];

    const warmup = createMatchWarmup(
      [
        { fighter: 'alpha', costume: 'alt' },
        { fighter: 'beta', costume: 'bare' },
      ],
      lookup,
    );
    expect(warmup.done).toBe(false);
    while (!warmup.done) warmup.step(50);

    // Benched fighter was never touched.
    expect(benched.clipsRead).toEqual([]);
    expect(benched.symsRead).toEqual([]);
    expect(benched.propRead).toEqual([]);

    // Only worn costumes and reachable symbols/props/reticle/tether were touched.
    expect(alpha.symsRead).toContain('altHat');
    expect(alpha.symsRead).toContain('blinkA');
    expect(alpha.symsRead).toContain('blinkB');
    expect(alpha.symsRead).not.toContain('defaultHat');
    expect(alpha.symsRead).not.toContain('unusedHat');
    expect(alpha.symsRead).not.toContain('unusedSym');
    expect(alpha.wasUnwornPaletteRead()).toBe(false);
    expect(alpha.propRead).toEqual(['shot', 'shotFront', 'stack1', 'stack2']);
    expect(alpha.reticleRead).toEqual(['aim']);
    expect(alpha.tetherRead).toEqual(['cord', 'tip']);

    // Costume swap with `null` hides default slot symbol so it is not warmed.
    expect(beta.symsRead).not.toContain('defaultHat');
    expect(beta.symsRead).not.toContain('altHat');

    // Both `move.transform` and `def.forms` (e.g. Bloxorz -> Lying) inherit their port's costume.
    expect(alphaForm.symsRead).toContain('altHat');
    expect(alphaForm.symsRead).not.toContain('unusedHat');
    expect(alphaForm.clipsRead).toContain('idle');
    expect(betaAltForm.symsRead).not.toContain('defaultHat');
    expect(betaAltForm.clipsRead).toContain('idle');

    // Strict round-robin within tier 0 even with repeated swaps and a missing symbol:
    // every fighter gets `idle` before any fighter gets `walk`, and every fighter gets `walk` before `jab`.
    const idx = (entry: string) => log.indexOf(entry);
    const ids = ['alpha', 'beta', 'alphaForm', 'betaAltForm'];
    expect(Math.max(...ids.map((id) => idx(`${id}:idle`)))).toBeLessThan(
      Math.min(...ids.map((id) => idx(`${id}:walk`))),
    );
    expect(Math.max(...ids.map((id) => idx(`${id}:walk`)))).toBeLessThan(
      Math.min(...ids.map((id) => idx(`${id}:jab`))),
    );

    // Tier order across all four fighters: T0 < T1 < T2 < T3.
    const maxT0 = Math.max(...ids.map((id) => idx(`${id}:jab`)));
    const minT1 = Math.min(...ids.map((id) => idx(`${id}:neutralB`)));
    const maxT1 = Math.max(...ids.map((id) => idx(`${id}:neutralB`)));
    const minT2 = Math.min(...ids.map((id) => idx(`${id}:hitstun`)));
    const maxT2 = Math.max(...ids.map((id) => idx(`${id}:ledgeHang`)));
    const minT3 = Math.min(...ids.map((id) => idx(`${id}:finalSmash`)));
    expect(maxT0).toBeLessThan(minT1);
    expect(maxT1).toBeLessThan(minT2);
    expect(maxT2).toBeLessThan(minT3);

    // Verify contexts were actually cached during warmup at rig MAX_ZOOM and prop/reticle/tether scales
    // (zero additional palette reads when symbolContext is called afterwards).
    const readsAfterWarmup = alpha.altPaletteReads();
    expect(readsAfterWarmup).toBeGreaterThan(0);
    symbolContext(alpha.art.rig.symbols, 'body', alpha.art.palettes.alt!, MAX_ZOOM);
    symbolContext(alpha.art.projectiles!.fireball!.symbols, 'shot', alpha.art.palettes.alt!, MAX_ZOOM * 2);
    symbolContext(
      alpha.art.projectiles!.fireball!.symbols,
      'shotFront',
      alpha.art.palettes.alt!,
      MAX_ZOOM * 2,
    );
    symbolContext(alpha.art.projectiles!.fireball!.symbols, 'stack2', alpha.art.palettes.alt!, MAX_ZOOM * 2);
    symbolContext(alpha.art.reticle!.symbols, 'aim', alpha.art.palettes.alt!, MAX_ZOOM * 1.5);
    symbolContext(alpha.art.tetherLine!.symbols, 'tip', alpha.art.palettes.alt!, MAX_ZOOM);
    expect(alpha.altPaletteReads()).toBe(readsAfterWarmup);
  });

  it('stops at its time budget, ignores non-positive budgets, does nothing when cancelled/finished, and leaves unbuilt art lazy', () => {
    const a = makeSpyFighter('a');
    const b = makeSpyFighter('b');
    const lookup = (id: string) => ({ a: a.def, b: b.def })[id];

    let clock = 0;
    const fakeNow = () => {
      clock += 2;
      return clock;
    };
    const q = createMatchWarmup([{ fighter: 'a' }, { fighter: 'b' }], lookup);

    // Non-positive or NaN budgets run nothing.
    expect(q.step(0, fakeNow)).toBe(true);
    expect(q.step(-5, fakeNow)).toBe(true);
    expect(q.step(NaN, fakeNow)).toBe(true);
    expect(a.clipsRead.length + b.clipsRead.length).toBe(0);

    // Budget of 4 ms runs 1-2 items and stops while work remains.
    expect(q.step(4, fakeNow)).toBe(true);
    expect(q.done).toBe(false);
    const partialClips = a.clipsRead.length + b.clipsRead.length;
    expect(partialClips).toBeLessThan(16);

    // Replacing/cancelling stops all further work.
    q.cancel();
    expect(q.done).toBe(true);
    expect(q.step(50)).toBe(false);
    expect(a.clipsRead.length + b.clipsRead.length).toBe(partialClips);

    // A match that starts early without finishing warmup still draws every clip and symbol lazily as today.
    const view = createRigView(b.art, 'default', MAX_ZOOM);
    view.pose('finalSmash', 0, 0);
    expect(b.clipsRead).toContain('finalSmash');
    expect(b.symsRead).toContain('fsAura');

    // A finished queue does nothing on extra step calls.
    const q2 = createMatchWarmup([{ fighter: 'a' }], lookup);
    while (q2.step(50));
    expect(q2.done).toBe(true);
    expect(q2.step(50)).toBe(false);
  });

  it('produces a stable lineup key and changes key when a fighter or costume changes', () => {
    const a = makeSpyFighter('a');
    const b = makeSpyFighter('b');
    const lookup = (id: string) => ({ a: a.def, b: b.def })[id];
    const k1 = warmupKey(
      [
        { fighter: 'a', costume: 'default' },
        { fighter: 'b', costume: 'default' },
      ],
      lookup,
    );
    const k2 = warmupKey(
      [
        { fighter: 'a', costume: 'default' },
        { fighter: 'b', costume: 'alt' },
      ],
      lookup,
    );
    const k3 = warmupKey(
      [
        { fighter: 'a', costume: 'default' },
        { fighter: 'a', costume: 'default' },
      ],
      lookup,
    );
    expect(k1).not.toBe(k2);
    expect(k3).toBe('a:default|a:alt');
  });
});
