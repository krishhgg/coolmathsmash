import { allFighters } from '../../fighters/registry';
import type { FighterDef } from '../../fighters/types';
import { MAX_ZOOM } from '../camera';
import { fighterArt, pickCostumes } from '../fighterView';
import type { ArtSymbol, FighterArt, Palette, PropArt } from './types';
import { symbolContext } from './view';

export interface WarmupPort {
  fighter: string;
  costume?: string;
}

export interface MatchWarmup {
  /** Canonical key of the lineup this queue warms. */
  readonly key: string;
  /** True once all queued clips and drawings have run, or after `cancel()`. */
  readonly done: boolean;
  /**
   * Runs queued work until `budgetMs` has elapsed (always advancing at least one item when `budgetMs > 0` and
   * not done). Returns true if more work remains.
   */
  step(budgetMs: number, now?: () => number): boolean;
  /** Drops remaining work; subsequent `step` calls do nothing. */
  cancel(): void;
}

const TIER0_EXACT = new Set([
  'idle',
  'walk',
  'dash',
  'run',
  'runBrake',
  'turn',
  'crouch',
  'jumpSquat',
  'jump',
  'doubleJump',
  'fall',
  'land',
  'shield',
  'shieldStun',
  'shieldDrop',
  'spotDodge',
  'roll',
  'rollBack',
  'techRoll',
  'techRollBack',
  'airDodge',
  'grab',
  'dashGrab',
  'pivotGrab',
  'pummel',
  'fthrow',
  'bthrow',
  'uthrow',
  'dthrow',
]);

const TIER2_EXACT = new Set([
  'hitstun',
  'tumble',
  'down',
  'downBound',
  'getup',
  'getupAttack',
  'getupRoll',
  'getupRollBack',
  'techInPlace',
  'grabbed',
  'dizzy',
  'dizzyWake',
  'shieldBreak',
  'trumped',
  'ko',
  'respawn',
  'out',
]);

/**
 * Priority tier for a clip name:
 * 0: idle, movement, dodges, normals, grabs/throws
 * 1: specials (plus fighter props, reticle, and tether line)
 * 2: hitstun, tumble, knockdown, ledge
 * 3: Final Smash and taunts
 */
export function clipTier(name: string): 0 | 1 | 2 | 3 {
  if (/^(finalSmash|taunt)/.test(name)) return 3;
  if (TIER2_EXACT.has(name)) return 2;
  if (/^(neutralB|sideB|upB|downB)/.test(name)) return 1;
  if (/^(ledge|getup|hitstun|tumble|dizzy|shieldBreak|down)/.test(name)) return 2;
  if (
    TIER0_EXACT.has(name) ||
    /^(jab|ftilt|utilt|dtilt|dashAttack|nair|fair|bair|uair|dair|fsmash|usmash|dsmash|grab|dashGrab|pivotGrab|pummel|[fbu]throw|dthrow|roll|techRoll|airDodge|spotDodge|shield|jump|run)/.test(
      name,
    )
  )
    return 0;
  return 1;
}

/** Canonical key for a lineup after costume resolution, so stage select and countdown share one queue. */
export function warmupKey(
  ports: readonly WarmupPort[],
  lookup: (id: string) => FighterDef | undefined = (id) => allFighters()[id],
): string {
  const resolved = resolvePorts(ports, lookup);
  return resolved.map((p) => `${p.fighter}:${p.costume}`).join('|');
}

function resolvePorts(
  ports: readonly WarmupPort[],
  lookup: (id: string) => FighterDef | undefined,
): { fighter: string; costume: string }[] {
  const valid = ports.filter((p) => lookup(p.fighter) !== undefined);
  if (!valid.length) return [];
  const costumes = pickCostumes({ seed: 0, stage: '', stocks: 1, ports: valid }, (id) => {
    const def = lookup(id);
    return def ? fighterArt(def) : undefined;
  });
  return valid.map((p, i) => ({ fighter: p.fighter, costume: costumes[i] ?? 'default' }));
}

interface SymbolRef {
  table: Record<string, ArtSymbol>;
  name: string;
  scale: number;
  depth: number;
}

interface FighterEntry {
  art: FighterArt;
  costume: string;
  palette: Palette;
  tiers: [string[], string[], string[], string[]];
  cursor: [number, number, number, number];
  defaultsQueued: boolean;
  propsQueued: boolean;
  /** Enqueued symbol names per (symbol table, scale), so repeated swaps and shared prop tables queue once. */
  queued: Map<Record<string, ArtSymbol>, Map<number, Set<string>>>;
  pending: SymbolRef[];
  pendingHead: number;
}

function enqueueSymbol(
  entry: FighterEntry,
  table: Record<string, ArtSymbol>,
  name: string | null | undefined,
  scale: number,
  depth = 0,
): void {
  if (!name || depth >= 8) return;
  let byScale = entry.queued.get(table);
  if (!byScale) {
    byScale = new Map();
    entry.queued.set(table, byScale);
  }
  let names = byScale.get(scale);
  if (!names) {
    names = new Set();
    byScale.set(scale, names);
  }
  if (names.has(name)) return;
  names.add(name);
  entry.pending.push({ table, name, scale, depth });
}

function enqueueProp(entry: FighterEntry, prop: PropArt | undefined): void {
  if (!prop) return;
  const scale = MAX_ZOOM * prop.scale;
  enqueueSymbol(entry, prop.symbols, prop.symbol, scale);
  enqueueSymbol(entry, prop.symbols, prop.front, scale);
  if (prop.stack) for (const name of prop.stack) enqueueSymbol(entry, prop.symbols, name, scale);
}

function enqueueTether(entry: FighterEntry): void {
  const tether = entry.art.tetherLine;
  if (!tether) return;
  enqueueSymbol(entry, tether.symbols, tether.line, MAX_ZOOM);
  enqueueSymbol(entry, tether.symbols, tether.tip, MAX_ZOOM);
}

/**
 * Incremental warmup queue for a match's fighters and the costumes they wear, plus any transform forms they can
 * reach. Takes one fighter at a time in turn within each tier: idle/movement/normals first, then specials and
 * props, then hitstun and ledge, then Final Smash and taunts. Never touches simulation state.
 */
export function createMatchWarmup(
  ports: readonly WarmupPort[],
  lookup: (id: string) => FighterDef | undefined = (id) => allFighters()[id],
): MatchWarmup {
  const resolved = resolvePorts(ports, lookup);
  const key = resolved.map((p) => `${p.fighter}:${p.costume}`).join('|');
  const seenEntries = new Set<string>();
  const entries: FighterEntry[] = [];

  const addEntry = (fighterId: string, costumeName: string) => {
    const def = lookup(fighterId);
    const art = def && fighterArt(def);
    if (!art) return;
    const costume = art.palettes[costumeName] ? costumeName : 'default';
    const idKey = `${fighterId}:${costume}`;
    if (seenEntries.has(idKey)) return;
    seenEntries.add(idKey);
    const palette = art.palettes[costume] ?? art.palettes.default;
    const tiers: [string[], string[], string[], string[]] = [[], [], [], []];
    // Object.keys reads clip names without triggering lazy clip getters.
    for (const name of Object.keys(art.clips)) {
      tiers[clipTier(name)].push(name);
    }
    // Put `idle` first in tier 0 so every fighter's standing pose warms before movement and attacks.
    const idleAt = tiers[0].indexOf('idle');
    if (idleAt > 0) {
      tiers[0].splice(idleAt, 1);
      tiers[0].unshift('idle');
    }
    entries.push({
      art,
      costume,
      palette,
      tiers,
      cursor: [0, 0, 0, 0],
      defaultsQueued: false,
      propsQueued: false,
      queued: new Map(),
      pending: [],
      pendingHead: 0,
    });
  };

  // Starting fighters first, then any forms they can transform or switch into (transitively), in the port's costume.
  for (const p of resolved) addEntry(p.fighter, p.costume);
  const frontier = [...resolved];
  const visitedForms = new Set(resolved.map((p) => `${p.fighter}:${p.costume}`));
  while (frontier.length) {
    const cur = frontier.shift()!;
    const def = lookup(cur.fighter);
    if (!def) continue;
    const nextForms: string[] = [...(def.forms ?? [])];
    if (def.moves) {
      for (const move of Object.values(def.moves)) {
        if (move.transform?.into) nextForms.push(move.transform.into);
      }
    }
    for (const into of nextForms) {
      const fKey = `${into}:${cur.costume}`;
      if (visitedForms.has(fKey)) continue;
      visitedForms.add(fKey);
      addEntry(into, cur.costume);
      frontier.push({ fighter: into, costume: cur.costume });
    }
  }

  let tier: 0 | 1 | 2 | 3 = 0;
  let fighterIdx = 0;
  let finished = entries.length === 0;

  const runSymbolRef = (entry: FighterEntry, ref: SymbolRef): boolean => {
    const sym = ref.table[ref.name];
    if (!sym) return false;
    if (Array.isArray(sym)) {
      symbolContext(ref.table, ref.name, entry.palette, ref.scale);
      return true;
    }
    for (const next of sym.loop) {
      enqueueSymbol(entry, ref.table, next, ref.scale, ref.depth + 1);
    }
    return true;
  };

  const hasPending = (entry: FighterEntry) => entry.pendingHead < entry.pending.length;

  const entryHasTierWork = (entry: FighterEntry, t: 0 | 1 | 2 | 3): boolean =>
    hasPending(entry) ||
    (t === 0 && !entry.defaultsQueued) ||
    (t === 1 && !entry.propsQueued) ||
    entry.cursor[t] < entry.tiers[t].length;

  /** Runs one unit of work (one clip read or one symbol context build). Returns false when all work is done. */
  const runOne = (): boolean => {
    outer: while (!finished) {
      let checked = 0;
      while (checked < entries.length && !entryHasTierWork(entries[fighterIdx]!, tier)) {
        fighterIdx = (fighterIdx + 1) % entries.length;
        checked++;
      }
      if (checked === entries.length) {
        if (tier === 3) {
          finished = true;
          return false;
        }
        tier = (tier + 1) as 0 | 1 | 2 | 3;
        fighterIdx = 0;
        continue;
      }

      const entry = entries[fighterIdx]!;
      while (entry.pendingHead < entry.pending.length) {
        const ref = entry.pending[entry.pendingHead++]!;
        const didWork = runSymbolRef(entry, ref);
        if (entry.pendingHead === entry.pending.length) {
          entry.pending.length = 0;
          entry.pendingHead = 0;
          fighterIdx = (fighterIdx + 1) % entries.length;
          if (!didWork) continue outer;
        }
        if (didWork) return true;
      }

      if (tier === 0 && !entry.defaultsQueued) {
        entry.defaultsQueued = true;
        const dress = entry.art.costumeSwaps?.[entry.costume];
        for (const slot of entry.art.rig.slots) {
          const own = dress?.[slot.name];
          enqueueSymbol(entry, entry.art.rig.symbols, own !== undefined ? own : slot.symbol, MAX_ZOOM);
        }
        if (!hasPending(entry)) fighterIdx = (fighterIdx + 1) % entries.length;
        continue;
      }

      if (tier === 1 && !entry.propsQueued) {
        entry.propsQueued = true;
        if (entry.art.projectiles) {
          for (const prop of Object.values(entry.art.projectiles)) enqueueProp(entry, prop);
        }
        enqueueProp(entry, entry.art.reticle);
        enqueueTether(entry);
        if (!hasPending(entry)) fighterIdx = (fighterIdx + 1) % entries.length;
        continue;
      }

      const idx = entry.cursor[tier];
      if (idx < entry.tiers[tier].length) {
        const clipName = entry.tiers[tier][idx]!;
        entry.cursor[tier] = idx + 1;
        const clip = entry.art.clips[clipName];
        if (clip) {
          if (clip.swaps) {
            for (const sym of Object.values(clip.swaps)) {
              enqueueSymbol(entry, entry.art.rig.symbols, sym, MAX_ZOOM);
            }
          }
          for (const k of clip.keys) {
            if (k.swaps) {
              for (const sym of Object.values(k.swaps)) {
                enqueueSymbol(entry, entry.art.rig.symbols, sym, MAX_ZOOM);
              }
            }
          }
        }
        if (!hasPending(entry)) fighterIdx = (fighterIdx + 1) % entries.length;
        return true;
      }
    }
    return false;
  };

  return {
    key,
    get done() {
      return finished;
    },
    step(budgetMs, now = () => performance.now()) {
      if (finished || !(budgetMs > 0)) return !finished;
      const start = now();
      do {
        if (!runOne()) break;
      } while (now() - start < budgetMs);
      return !finished;
    },
    cancel() {
      finished = true;
      entries.length = 0;
    },
  };
}
