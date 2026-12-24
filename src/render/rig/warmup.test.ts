import type { FighterDef } from '../../fighters/types';
import { describe, expect, it } from 'vitest';
import { MAX_ZOOM } from '../camera';
import type { AnimClip, ArtSymbol, FighterArt, PathShape } from './types';
import { createRigView, symbolContext } from './view';
import { clipTier, createMatchWarmup, warmupKey } from './warmup';

const BOX: PathShape[] = [{ d: 'M0 0L2 0L2 2L0 2Z', fill: 'main' }];

function makeSpyFighter(id: string, opts: { transformInto?: string } = {}) {
  const clipsRead: string[] = [];
  const symsRead: string[] = [];
  const propRead: string[] = [];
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
  lazySym('altHat');
  lazySym('unusedHat');
  lazySym('jabFx');
  lazySym('specialFx');
  lazySym('hurtFace');
  lazySym('fsAura');
  lazySym('unusedSym');
  lazySym('blinkA');
  lazySym('blinkB');
  symbols.blink = { loop: ['blinkA', 'blinkB'], fps: 12 };

  const clips: Record<string, AnimClip> = {};
  const lazyClip = (name: string, clip: AnimClip) => {
    let made: AnimClip | undefined;
    Object.defineProperty(clips, name, {
      enumerable: true,
      get: () => {
        if (!made) {
          clipsRead.push(name);
          made = clip;
        }
        return made;
      },
    });
  };
  lazyClip('idle', { length: 10, keys: [{ frame: 0, swaps: { head: 'blink' } }] });
  lazyClip('jab', { length: 6, keys: [{ frame: 0, swaps: { fx: 'jabFx' } }] });
  lazyClip('neutralB', { length: 12, keys: [{ frame: 0, swaps: { fx: 'specialFx' } }] });
  lazyClip('hitstun', { length: 8, keys: [{ frame: 0, swaps: { head: 'hurtFace' } }] });
  lazyClip('ledgeHang', { length: 4, keys: [{ frame: 0 }] });
  lazyClip('finalSmash', { length: 30, keys: [{ frame: 0, swaps: { fx: 'fsAura' } }] });
  lazyClip('taunt', { length: 20, keys: [{ frame: 0 }] });

  const propSymbols: Record<string, ArtSymbol> = {};
  const lazyProp = (name: string) => {
    let made: ArtSymbol | undefined;
    Object.defineProperty(propSymbols, name, {
      enumerable: true,
      get: () => {
        if (!made) {
          propRead.push(name);
          made = BOX;
        }
        return made;
      },
    });
  };
  lazyProp('shot');
  lazyProp('unusedProp');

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
      alt: { main: '#00ff00' },
      unworn: unwornPalette,
    },
    costumeSwaps: {
      alt: { hat: 'altHat' },
      unworn: { hat: 'unusedHat' },
    },
    rig: {
      bones: [{ name: 'root', x: 0, y: 0 }],
      slots: [
        { name: 'body', bone: 'root', symbol: 'body' },
        { name: 'head', bone: 'root', symbol: null },
        { name: 'hat', bone: 'root', symbol: null },
        { name: 'fx', bone: 'root', symbol: null },
      ],
      symbols,
    },
    clips,
    projectiles: {
      fireball: { symbols: propSymbols, symbol: 'shot', scale: 2 },
    },
  };

  const def = {
    id,
    name: id,
    art,
    stats: { width: 8, height: 10 },
    moves: opts.transformInto ? { downB: { transform: { frame: 10, into: opts.transformInto } } } : {},
  } as unknown as FighterDef;

  return {
    def,
    art,
    clipsRead,
    symsRead,
    propRead,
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

  it('visits only the match fighters, transforms, props and worn costumes, and orders tiers across fighters', () => {
    const alpha = makeSpyFighter('alpha', { transformInto: 'alphaForm' });
    const alphaForm = makeSpyFighter('alphaForm');
    const beta = makeSpyFighter('beta');
    const benched = makeSpyFighter('benched');
    const roster: Record<string, FighterDef> = {
      alpha: alpha.def,
      alphaForm: alphaForm.def,
      beta: beta.def,
      benched: benched.def,
    };
    const lookup = (id: string) => roster[id];

    const log: string[] = [];
    const wrapClips = (id: string, art: FighterArt) => {
      for (const name of Object.keys(art.clips)) {
        const desc = Object.getOwnPropertyDescriptor(art.clips, name)!;
        Object.defineProperty(art.clips, name, {
          enumerable: true,
          get: () => {
            log.push(`${id}:${name}`);
            return desc.get!.call(art.clips);
          },
        });
      }
    };
    wrapClips('alpha', alpha.art);
    wrapClips('alphaForm', alphaForm.art);
    wrapClips('beta', beta.art);

    const warmup = createMatchWarmup(
      [
        { fighter: 'alpha', costume: 'alt' },
        { fighter: 'beta', costume: 'default' },
      ],
      lookup,
    );
    expect(warmup.done).toBe(false);
    while (!warmup.done) warmup.step(50);

    // Benched fighter was never touched.
    expect(benched.clipsRead).toEqual([]);
    expect(benched.symsRead).toEqual([]);
    expect(benched.propRead).toEqual([]);

    // Only worn costumes and reachable symbols/props were touched; unused symbols and unworn costume swaps were skipped.
    expect(alpha.symsRead).toContain('altHat');
    expect(alpha.symsRead).toContain('blinkA');
    expect(alpha.symsRead).toContain('blinkB');
    expect(alpha.symsRead).not.toContain('unusedHat');
    expect(alpha.symsRead).not.toContain('unusedSym');
    expect(alpha.wasUnwornPaletteRead()).toBe(false);
    expect(alpha.propRead).toEqual(['shot']);

    // Transform partner inherited alpha's `alt` costume and warmed its clips/symbols too.
    expect(alphaForm.symsRead).toContain('altHat');
    expect(alphaForm.symsRead).not.toContain('unusedHat');
    expect(alphaForm.clipsRead).toContain('idle');

    // Tier order: everyone's tier 0 (idle, jab) finishes before anyone's tier 1 (neutralB),
    // before tier 2 (hitstun, ledgeHang), before tier 3 (finalSmash, taunt).
    const idx = (entry: string) => log.indexOf(entry);
    const maxT0 = Math.max(idx('alpha:jab'), idx('beta:jab'), idx('alphaForm:jab'));
    const minT1 = Math.min(idx('alpha:neutralB'), idx('beta:neutralB'), idx('alphaForm:neutralB'));
    const maxT1 = Math.max(idx('alpha:neutralB'), idx('beta:neutralB'), idx('alphaForm:neutralB'));
    const minT2 = Math.min(idx('alpha:hitstun'), idx('beta:hitstun'), idx('alphaForm:hitstun'));
    const maxT2 = Math.max(idx('alpha:ledgeHang'), idx('beta:ledgeHang'), idx('alphaForm:ledgeHang'));
    const minT3 = Math.min(idx('alpha:finalSmash'), idx('beta:finalSmash'), idx('alphaForm:finalSmash'));
    expect(maxT0).toBeLessThan(minT1);
    expect(maxT1).toBeLessThan(minT2);
    expect(maxT2).toBeLessThan(minT3);

    // Built contexts exist for worn palettes at MAX_ZOOM (and prop scale).
    const before = symbolContext(alpha.art.rig.symbols, 'body', alpha.art.palettes.alt!, MAX_ZOOM);
    expect(before.instructions.length).toBeGreaterThan(0);
  });

  it('stops at its time budget, does nothing when replaced or finished, and leaves unbuilt art working on first use', () => {
    const a = makeSpyFighter('a');
    const b = makeSpyFighter('b');
    const lookup = (id: string) => ({ a: a.def, b: b.def })[id];

    let clock = 0;
    const fakeNow = () => {
      clock += 2;
      return clock;
    };
    const q = createMatchWarmup([{ fighter: 'a' }, { fighter: 'b' }], lookup);
    // Budget of 4 ms runs 1-2 items and stops while work remains.
    expect(q.step(4, fakeNow)).toBe(true);
    expect(q.done).toBe(false);
    const partialClips = a.clipsRead.length + b.clipsRead.length;
    expect(partialClips).toBeLessThan(14);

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
