import { getFighter } from '../../fighters/registry';
import { flattenPath } from '../../render/rig/geometry';
import { scopeSvgIds } from '../../render/rig/svg';
import { DEVICES, deviceLabel, keyboardIndex, type DeviceId } from '../../session/devices';
import { costumeColors, fighterCostumes, fighterIcon, rosterTiles } from '../../session/roster';
import { INFINITE_STOCKS } from '../../sim/constants';
import {
  CPU_LEVELS,
  MAX_PLAYERS,
  RANDOM,
  cpuSlot,
  cycleCostume,
  humanSlot,
  humansFirst,
  isReady,
  joinHuman,
  pickFighter,
  type MatchSetup,
  type SlotSetup,
} from '../../session/setup';
import { audio } from '../../audio';
import type { Flow, Screen, ScreenDef } from '../app';
import { CPU_SVG, GAMEPAD_SVG, HAND_SVG, KEYBOARD_SVG, SILHOUETTE_SVG } from '../art/icons';
import { h, svg } from '../dom';
import { isDirection, type MenuDevice, type MenuEvent } from '../input';
import { navigable, neighbour } from '../nav';
import { backTab, footerHints, headerPlate } from '../widgets';
import './characterSelect.css';

/** A player's hand: where it points (a `data-key`) and the CPU token it carries, if any. */
interface Hand {
  key: string;
  carrying: number | null;
}

const slotLabel = (s: SlotSetup, i: number) => (s.kind === 'cpu' ? 'CPU' : `P${i + 1}`);

/**
 * The portrait grid's band (Ultimate's top half; .css-grid places it at y 60-408, and .css-ready takes the lane below
 * it so the banner never covers a name), 4 px between tiles.
 */
const GRID = { width: 1248, height: 348, gap: 4 };
/** Where a placed token sits inside its tile, by slot: a 2x2 block from the top-left of the portrait. */
const TOKEN_INSET = 6;
const TOKEN_STEP = 33;
/** Hands are drawn 48 px wide; the glove's fingertip is 3 px in from its corner. */
const HAND_TIP = 3;
const HAND_STEP = 24;
/** The name strip along the bottom of a tile, as a share of its height. Tokens and the cursor tip stay above it. */
const NAME_STRIP = 0.24;

/** Columns and rows that fill the grid band with tiles closest to a 1.3:1 portrait. */
function gridShape(count: number): { cols: number; rows: number; tileW: number; tileH: number } {
  let best = { cols: count, rows: 1, tileW: 0, tileH: 0, miss: Infinity };
  for (let rows = 1; rows <= 4; rows++) {
    const cols = Math.ceil(count / rows);
    const tileW = (GRID.width - (cols - 1) * GRID.gap) / cols;
    const tileH = (GRID.height - (rows - 1) * GRID.gap) / rows;
    const miss = Math.abs(Math.log(tileW / tileH / 1.3));
    if (miss < best.miss) best = { cols, rows, tileW, tileH, miss };
  }
  return best;
}

export function rulesSummary(setup: MatchSetup): string {
  const { stocks, minutes } = setup.rules;
  const stock = stocks >= INFINITE_STOCKS ? 'Infinite Stock' : `${stocks} Stock`;
  return minutes > 0 ? `${stock} · ${minutes}:00` : stock;
}

/**
 * Whether `actor` (a human slot index, -1 for nobody, or 'mouse') may edit panel `slot`.
 * On a shared computer the mouse edits any panel; keyboard and gamepad hands edit only their own panel and CPUs.
 */
export function canEditPanel(slots: readonly SlotSetup[], actor: number | 'mouse', slot: number): boolean {
  const target = slots[slot];
  if (!target) return false;
  return actor === 'mouse' || actor === slot || target.kind === 'cpu';
}

const SVG_ATTR = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const SVG_CONTAINER = /<(svg|g)\b([^>]*)>/gi;
const SVG_SHAPE = /<(path|circle|ellipse|rect|line|polygon|polyline)\b([^>]*?)\/?>/gi;
const PORTRAIT_PAD = 0.03;
const PORTRAIT_CACHE = new Map<string, string>();
const PORTRAIT_CACHE_MAX = 512;

const round3 = (v: number) => String(Math.round(v * 1000) / 1000);

function parseSvgAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of raw.matchAll(SVG_ATTR)) attrs[m[1]!.toLowerCase()] = m[2] ?? m[3] ?? '';
  return attrs;
}

/**
 * Drawn bounds `[minX, minY, maxX, maxY]` of an SVG portrait in user coordinates, including stroke half-widths.
 * Returns null if the markup has transforms, inherited container strokes/styles, unsupported path commands (A, S, T),
 * non-shape elements, or no drawable shapes.
 */
export function svgDrawnBounds(markup: string): [number, number, number, number] | null {
  const body = markup.replace(/<!--[\s\S]*?-->/g, '').replace(/<defs\b[\s\S]*?<\/defs>/gi, '');
  if (/\b(?:transform|style)\s*=/i.test(body) || /<(?:use|text|image)\b/i.test(body)) return null;
  for (const match of body.matchAll(SVG_CONTAINER)) {
    const attrs = parseSvgAttrs(match[2]!);
    const stroke = attrs.stroke;
    if (
      (stroke !== undefined && stroke !== '' && stroke !== 'none') ||
      attrs['stroke-width'] !== undefined ||
      attrs.fill === 'none'
    )
      return null;
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const include = (x0: number, y0: number, x1: number, y1: number, pad: number) => {
    if (!Number.isFinite(x0 + y0 + x1 + y1)) return;
    minX = Math.min(minX, x0 - pad);
    minY = Math.min(minY, y0 - pad);
    maxX = Math.max(maxX, x1 + pad);
    maxY = Math.max(maxY, y1 + pad);
  };
  for (const match of body.matchAll(SVG_SHAPE)) {
    const tag = match[1]!.toLowerCase();
    const attrs = parseSvgAttrs(match[2]!);
    const stroke = attrs.stroke;
    const hasStroke = stroke !== undefined && stroke !== '' && stroke !== 'none';
    if (attrs.fill === 'none' && !hasStroke) continue;
    const sw = hasStroke ? Number(attrs['stroke-width'] ?? 1) : 0;
    const pad = Number.isFinite(sw) && sw > 0 ? sw / 2 : 0;
    switch (tag) {
      case 'path': {
        if (!attrs.d) continue;
        // flattenPath only tokenizes M L H V Q C Z commands and plain decimals; fall back on A, S, T, + or exponents.
        const commands = attrs.d.replace(/-?(?:\d+\.?\d*|\.\d+)/g, '').replace(/[\s,]+/g, '');
        if (/[^MLHVQCZmlhvqcz]/.test(commands)) return null;
        let polys: number[][];
        try {
          polys = flattenPath(attrs.d, 12);
        } catch {
          return null;
        }
        for (const poly of polys)
          for (let i = 0; i < poly.length; i += 2)
            include(poly[i]!, poly[i + 1]!, poly[i]!, poly[i + 1]!, pad);
        break;
      }
      case 'circle': {
        const cx = Number(attrs.cx ?? 0);
        const cy = Number(attrs.cy ?? 0);
        const r = Number(attrs.r ?? 0);
        if (r > 0) include(cx - r, cy - r, cx + r, cy + r, pad);
        break;
      }
      case 'ellipse': {
        const cx = Number(attrs.cx ?? 0);
        const cy = Number(attrs.cy ?? 0);
        const rx = Number(attrs.rx ?? 0);
        const ry = Number(attrs.ry ?? 0);
        if (rx > 0 && ry > 0) include(cx - rx, cy - ry, cx + rx, cy + ry, pad);
        break;
      }
      case 'rect': {
        const x = Number(attrs.x ?? 0);
        const y = Number(attrs.y ?? 0);
        const w = Number(attrs.width ?? 0);
        const h = Number(attrs.height ?? 0);
        if (w > 0 && h > 0) include(x, y, x + w, y + h, pad);
        break;
      }
      case 'line': {
        const x1 = Number(attrs.x1 ?? 0);
        const y1 = Number(attrs.y1 ?? 0);
        const x2 = Number(attrs.x2 ?? 0);
        const y2 = Number(attrs.y2 ?? 0);
        include(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2), pad);
        break;
      }
      case 'polygon':
      case 'polyline': {
        const nums = (attrs.points ?? '').match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)?.map(Number) ?? [];
        for (let i = 0; i + 1 < nums.length; i += 2)
          include(nums[i]!, nums[i + 1]!, nums[i]!, nums[i + 1]!, pad);
        break;
      }
    }
  }
  return maxX > minX && maxY > minY ? [minX, minY, maxX, maxY] : null;
}

/**
 * Tightens an SVG portrait's viewBox to its drawn bounds plus a small margin, so every fighter fills its portrait
 * frame evenly without clipping or relying on per-fighter CSS offsets.
 */
export function framePortraitSvg(markup: string): string {
  const cached = PORTRAIT_CACHE.get(markup);
  if (cached !== undefined) return cached;
  const bounds = svgDrawnBounds(markup);
  let framed = markup;
  if (bounds) {
    const [x0, y0, x1, y1] = bounds;
    const w = x1 - x0;
    const h = y1 - y0;
    const pad = Math.max(w, h) * PORTRAIT_PAD;
    const vb = [x0 - pad, y0 - pad, w + 2 * pad, h + 2 * pad].map(round3).join(' ');
    framed = markup.replace(/<svg\b([^>]*)>/i, (_, attrs: string) =>
      /\bviewBox\s*=/i.test(attrs)
        ? `<svg${attrs.replace(/\bviewBox\s*=\s*(?:"[^"]*"|'[^']*')/i, `viewBox="${vb}"`)}>`
        : `<svg${attrs} viewBox="${vb}">`,
    );
  }
  if (PORTRAIT_CACHE.size >= PORTRAIT_CACHE_MAX) PORTRAIT_CACHE.clear();
  PORTRAIT_CACHE.set(markup, framed);
  return framed;
}

function portrait(fighter: string | null, className: string, costume?: string, scope?: string): HTMLElement {
  if (fighter === RANDOM) return h('span', { class: `${className} is-random` }, '?');
  const icon = fighter ? fighterIcon(fighter, costume) : undefined;
  const framed = framePortraitSvg(icon ?? SILHOUETTE_SVG);
  return h(
    'span',
    { class: className, data: { fighter: fighter ?? '' } },
    svg(scope ? scopeSvgIds(framed, scope) : framed),
  );
}

export const screen: ScreenDef = {
  route: 'css',
  create: characterSelectScreen,
  presets: {
    /** 1v1: P1 picked Fireboy against a level 9 CPU on Random; Ready to fight shows. */
    '2p': ({ setup }) => {
      pickFighter(setup, 0, 'fireboy');
      setup.slots[1]!.level = 9;
    },
    /** P1 picked, P2 on a gamepad still choosing, two CPUs. */
    '4p': ({ setup }) => {
      setup.slots = [humanSlot('kb1'), humanSlot('pad1'), cpuSlot(5), cpuSlot(9)];
      pickFighter(setup, 0, 'fireboy');
      pickFighter(setup, 2, 'fireboy');
    },
  },
};

/**
 * The character select, after Ultimate's: a portrait grid read from the fighter registry (plus Random) over one panel
 * per player. Every human gets a hand cursor driven by their own controller; confirm on a portrait picks it, confirm
 * on a CPU panel picks up its token to choose for it, back puts a pick down again. A controller nobody owns joins by
 * pressing confirm. "Ready to fight" appears once every human has picked.
 */
export function characterSelectScreen(flow: Flow): Screen {
  const setup = flow.setup;
  const hands = new Map<number, Hand>();
  const mouse: Hand = { key: '', carrying: null };

  const grid = h('div', { class: 'css-grid' });
  const panels = h('div', { class: 'css-panels' });
  const cursors = h('div', { class: 'css-cursors' });
  const header = headerPlate('');
  const ready = h(
    'button',
    { class: 'css-ready', data: { nav: '', key: 'ready' } },
    h('span', { class: 'css-ready-text' }, 'Ready to fight'),
    h('span', { class: 'css-ready-hint' }, 'Enter · Start'),
  );
  const el = h(
    'div',
    { class: 'css-screen bg-menu' },
    backTab(() => flow.go('main')),
    header,
    grid,
    panels,
    ready,
    cursors,
    footerHints([
      ['Pick', 'F · J · A'],
      ['Undo', 'G · K · B'],
      ['Costume', 'R/T · U/I · L/R'],
      ['Join', 'press a button'],
    ]),
  );

  const roster = [...rosterTiles(), { id: RANDOM, name: 'Random' }];
  const ids = roster.flatMap((t) => (t.id && t.id !== RANDOM ? [t.id] : []));
  const shape = gridShape(roster.length);
  const tiles = roster.map((t, n) =>
    h(
      'button',
      {
        class: t.id ? 'css-tile' : 'css-tile is-locked',
        data: { nav: '', key: t.id ? `tile:${t.id}` : `locked:${n}` },
        style: `--name-size: ${Math.min(shape.tileW * 0.13, (shape.tileW - 14) / (t.name.length * 0.6))}px`,
      },
      portrait(t.id, 'css-tile-art', undefined, `tile-${n}`),
      h('span', { class: 'css-tile-name' }, t.name),
    ),
  );
  grid.style.setProperty('--tile-w', `${shape.tileW}px`);
  grid.style.setProperty('--tile-h', `${shape.tileH}px`);
  grid.append(...tiles);

  const humanOf = (device: MenuDevice) =>
    setup.slots.findIndex((s) => s.kind === 'human' && s.device === device);
  /** The slot the mouse and the keyboard-wide keys act for: the first human on a keyboard, else the first human. */
  const mouseSlot = () => {
    const kb = setup.slots.findIndex(
      (s) => s.kind === 'human' && s.device !== null && keyboardIndex(s.device) >= 0,
    );
    return kb >= 0 ? kb : setup.slots.findIndex((s) => s.kind === 'human');
  };
  const freeDevices = (except = -1) =>
    DEVICES.filter((d) => !setup.slots.some((s, i) => i !== except && s.kind === 'human' && s.device === d));
  const find = (key: string) => el.querySelector<HTMLElement>(`[data-key="${key}"]`);
  const tileKey = (s: SlotSetup) => `tile:${s.fighter ?? ids[0] ?? RANDOM}`;

  function syncHands(): void {
    const humans = new Set<number>();
    setup.slots.forEach((s, i) => {
      if (s.kind !== 'human') return;
      humans.add(i);
      if (!hands.has(i)) hands.set(i, { key: tileKey(s), carrying: null });
    });
    for (const i of [...hands.keys()]) if (!humans.has(i)) hands.delete(i);
    for (const hand of [...hands.values(), mouse])
      if (hand.carrying !== null && setup.slots[hand.carrying]?.kind !== 'cpu') hand.carrying = null;
  }

  /**
   * The slots were rearranged (`from[n]` is the old index of the slot now at `n`): move every hand, carried token and
   * panel a hand points at along with its slot. A hand whose slot left goes too; one pointing at a panel that left
   * keeps the index, which is now the panel that took its place.
   */
  function followSlots(from: number[]): void {
    const to = new Map(from.map((old, n) => [old, n]));
    const follow = (hand: Hand) => {
      if (hand.carrying !== null) hand.carrying = to.get(hand.carrying) ?? null;
      hand.key = hand.key.replace(/^panel:(\d+)/, (_, n: string) => `panel:${to.get(Number(n)) ?? n}`);
    };
    const moved = [...hands.entries()];
    hands.clear();
    for (const [slot, hand] of moved) {
      follow(hand);
      const now = to.get(slot);
      if (now !== undefined) hands.set(now, hand);
    }
    follow(mouse);
  }

  function removeSlot(i: number): void {
    const from = setup.slots.flatMap((_, n) => (n === i ? [] : [n]));
    setup.slots.splice(i, 1);
    followSlots(from);
  }

  function start(): void {
    if (isReady(setup)) flow.go('stages');
    else audio.ui('error');
  }

  /** A new controller takes the next human port; the CPUs shift up a slot and keep their settings. */
  function join(device: DeviceId): void {
    const from = joinHuman(setup, device);
    if (!from) return audio.ui('error');
    followSlots(from);
    audio.ui('select');
    render();
  }

  /** Do what the element under `key` does, for `actor` (a slot index, or -1 for nobody) holding `hand`. */
  function activate(key: string, actor: number, hand: Hand, fromMouse = false): void {
    const [kind, a, b] = key.split(':');
    if (kind === 'ready') return start();
    if (kind === 'locked') return audio.ui('error');
    if (kind === 'add') {
      if (setup.slots.length >= MAX_PLAYERS) return audio.ui('error');
      setup.slots.push(cpuSlot());
      audio.ui('toggle');
      return render();
    }
    if (kind === 'tile') {
      const target = hand.carrying ?? actor;
      if (target < 0 || !setup.slots[target]) return;
      pickFighter(setup, target, a!);
      hand.carrying = null;
      audio.ui('select');
      if (a !== RANDOM) audio.announce(`fighter:${a}`);
      return render();
    }
    if (kind !== 'panel') return;
    const slot = Number(a);
    const s = setup.slots[slot];
    if (!s || !canEditPanel(setup.slots, fromMouse ? 'mouse' : actor, slot)) return;
    switch (b) {
      case 'type':
        if (s.kind === 'human')
          setup.slots[slot] = { ...cpuSlot(s.level), fighter: s.fighter ?? RANDOM, costume: s.costume };
        else {
          const device = freeDevices(slot)[0];
          if (!device) return;
          setup.slots[slot] = {
            ...humanSlot(device),
            fighter: s.fighter === RANDOM ? null : s.fighter,
            costume: s.costume,
          };
        }
        followSlots(humansFirst(setup));
        break;
      case 'remove':
        removeSlot(slot);
        break;
      case 'down':
        s.level = Math.max(1, s.level - 1);
        break;
      case 'up':
        s.level = Math.min(CPU_LEVELS, s.level + 1);
        break;
      case 'device': {
        const free = freeDevices(slot);
        s.device = free[(free.indexOf(s.device!) + 1) % free.length] ?? s.device;
        break;
      }
      case 'prev':
      case 'next':
        cycleCostume(setup, slot, b === 'next' ? 1 : -1);
        break;
      case 'token':
        if (s.kind === 'cpu') hand.carrying = hand.carrying === slot ? null : slot;
        break;
    }
    audio.ui(b === 'remove' ? 'back' : b === 'token' ? 'select' : 'toggle');
    render();
  }

  function input(e: MenuEvent): void {
    if (e.device === 'keys') {
      if (e.action === 'start') start();
      else if (e.action === 'back') flow.go('main');
      else if (e.action === 'confirm') {
        const slot = mouseSlot();
        const hand = hands.get(slot);
        if (hand) activate(hand.key, slot, hand);
      }
      return;
    }
    const slot = humanOf(e.device);
    if (slot < 0) {
      if (e.action === 'confirm' || e.action === 'start') join(e.device);
      else if (e.action === 'back') flow.go('main');
      return;
    }
    const hand = hands.get(slot)!;
    const s = setup.slots[slot]!;
    if (isDirection(e.action)) {
      const from = find(hand.key) ?? tiles[0]!;
      const next = neighbour(from, e.action, navigable(el), el);
      if (next?.dataset.key) {
        hand.key = next.dataset.key;
        audio.ui('move');
      }
      return placeCursors();
    }
    switch (e.action) {
      case 'confirm':
        return activate(hand.key, slot, hand);
      case 'start':
        return start();
      case 'back':
        if (hand.carrying !== null) hand.carrying = null;
        else if (s.fighter !== null) {
          hand.key = tileKey(s);
          s.fighter = null;
        } else return flow.go('main');
        audio.ui('back');
        return render();
      case 'prev':
      case 'next':
        cycleCostume(setup, slot, e.action === 'next' ? 1 : -1);
        audio.ui('toggle');
        return render();
    }
  }

  function panel(s: SlotSetup, i: number): HTMLElement {
    const label = slotLabel(s, i);
    const name =
      s.fighter === null
        ? s.kind === 'cpu'
          ? 'Random'
          : 'Choose'
        : s.fighter === RANDOM
          ? 'Random'
          : getFighter(s.fighter).name;
    const costumes = s.fighter && s.fighter !== RANDOM ? fighterCostumes(s.fighter) : [];
    const btn = (key: string, cls: string, ...children: (Node | string)[]) =>
      h('button', { class: cls, data: { nav: '', key: `panel:${i}:${key}` } }, ...children);
    return h(
      'div',
      { class: `css-panel is-${s.kind} port-${i + 1}`, style: `--port: var(--p${i + 1})` },
      h('div', { class: 'css-panel-bg' }),
      ...(s.kind === 'cpu'
        ? [
            h(
              'button',
              {
                class: 'css-panel-art',
                'aria-label': 'Choose for CPU',
                data: { nav: '', key: `panel:${i}:token` },
              },
              portrait(s.fighter, 'css-panel-portrait', s.costume, `panel-${i}`),
            ),
            h('span', { class: 'css-token-hint', 'aria-hidden': 'true' }, 'Choose for CPU'),
          ]
        : [
            h(
              'div',
              { class: 'css-panel-art' },
              portrait(s.fighter, 'css-panel-portrait', s.costume, `panel-${i}`),
            ),
          ]),
      h(
        'div',
        { class: 'css-panel-top' },
        btn('type', 'css-type', s.kind === 'cpu' ? 'CPU' : 'Player'),
        btn('remove', 'css-remove', '✕'),
      ),
      s.kind === 'cpu'
        ? h(
            'div',
            { class: 'css-level' },
            h('span', { class: 'css-level-label' }, 'Lv.'),
            btn('down', 'css-step', '−'),
            h('span', { class: 'css-level-value' }, String(s.level)),
            btn('up', 'css-step', '+'),
          )
        : btn(
            'device',
            'css-device',
            svg(s.device && keyboardIndex(s.device) >= 0 ? KEYBOARD_SVG : GAMEPAD_SVG),
            s.device ? deviceLabel(s.device) : 'No controller',
          ),
      costumes.length > 1
        ? h(
            'div',
            { class: 'css-costumes' },
            btn('prev', 'css-step', '‹'),
            costumes.map((c) =>
              h('span', {
                class: `css-swatch${c === s.costume ? ' is-on' : ''}`,
                style: `--a: ${costumeColors(s.fighter!, c)[0] ?? '#888'}; --b: ${costumeColors(s.fighter!, c)[1] ?? '#444'}`,
              }),
            ),
            btn('next', 'css-step', '›'),
          )
        : null,
      h('div', { class: 'css-name', style: `--chars:${name.length}` }, name),
      h(
        'div',
        { class: 'css-plate' },
        h(
          'span',
          { class: 'css-plate-icon' },
          svg(
            s.kind === 'cpu'
              ? CPU_SVG
              : s.device && keyboardIndex(s.device) >= 0
                ? KEYBOARD_SVG
                : GAMEPAD_SVG,
          ),
        ),
        h('span', { class: 'css-plate-label' }, label),
      ),
    );
  }

  function coin(s: SlotSetup, i: number): HTMLElement {
    return h('div', { class: `css-coin is-${s.kind}`, style: `--port: var(--p${i + 1})` }, slotLabel(s, i));
  }

  /** Where an element sits in the screen's 1280x720 space. */
  function box(target: HTMLElement): { x: number; y: number; w: number; h: number } {
    const r = target.getBoundingClientRect();
    const root = el.getBoundingClientRect();
    const k = root.width / el.offsetWidth || 1;
    return { x: (r.left - root.left) / k, y: (r.top - root.top) / k, w: r.width / k, h: r.height / k };
  }

  function placeCursors(): void {
    cursors.replaceChildren();
    for (const t of el.querySelectorAll('.is-pointed')) t.classList.remove('is-pointed');
    setup.slots.forEach((s, i) => {
      if (s.fighter === null || [...hands.values(), mouse].some((hd) => hd.carrying === i)) return;
      const tile = find(tileKey(s));
      if (!tile) return;
      const b = box(tile);
      const c = coin(s, i);
      c.style.transform = `translate(${b.x + TOKEN_INSET + (i % 2) * TOKEN_STEP}px, ${b.y + TOKEN_INSET + Math.floor(i / 2) * TOKEN_STEP}px)`;
      cursors.append(c);
    });
    const pointing = new Map<string, number>();
    for (const [slot, hand] of hands) {
      const target = find(hand.key) ?? tiles[0]!;
      hand.key = target.dataset.key!;
      target.classList.add('is-pointed');
      const n = pointing.get(hand.key) ?? 0;
      pointing.set(hand.key, n + 1);
      const b = box(target);
      const onTile = target.classList.contains('css-tile');
      const tipX = b.x + b.w * (onTile ? 0.5 : 0.55) + (n % 2) * HAND_STEP;
      const tipY = onTile
        ? Math.min(b.y + b.h * 0.32 + Math.floor(n / 2) * HAND_STEP, b.y + b.h * (1 - NAME_STRIP) - 6)
        : b.y + b.h * 0.5 + Math.floor(n / 2) * HAND_STEP;
      const glove = h(
        'div',
        { class: 'css-hand', style: `--port: var(--p${slot + 1})` },
        svg(HAND_SVG),
        h('span', null, `P${slot + 1}`),
      );
      glove.style.transform = `translate(${tipX - HAND_TIP}px, ${tipY - HAND_TIP}px)`;
      if (hand.carrying !== null) glove.append(coin(setup.slots[hand.carrying]!, hand.carrying));
      cursors.append(glove);
    }
  }

  function render(): void {
    syncHands();
    header.querySelector('span')!.textContent = rulesSummary(setup);
    panels.replaceChildren(
      ...setup.slots.map(panel),
      setup.slots.length < MAX_PLAYERS
        ? h(
            'button',
            { class: 'css-add', data: { nav: '', key: 'add' }, title: 'Add a CPU' },
            h('b', null, '+'),
            'CPU',
          )
        : '',
    );
    panels.style.setProperty('--panels', String(Math.max(2, setup.slots.length)));
    ready.hidden = !isReady(setup);
    placeCursors();
  }

  el.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-key]');
    if (!target || !el.contains(target)) return;
    const slot = mouseSlot();
    activate(target.dataset.key!, slot, hands.get(slot) ?? mouse, true);
  });

  return {
    el,
    input,
    enter: () => {
      render();
      requestAnimationFrame(placeCursors);
    },
  };
}
