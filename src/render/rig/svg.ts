import { evenOdd } from './geometry';
import { resolveSymbol } from './sample';
import type { ArtSymbol, Paint, Palette, PathShape } from './types';

/** A palette key resolved through `palette`; literal '#...' colours pass through. Unknown keys are magenta. */
export function resolveColor(ref: string, palette: Palette): string {
  return ref.startsWith('#') ? ref : (palette[ref] ?? '#ff00ff');
}

const r = (v: number) => String(Math.round(v * 1000) / 1000);
const DEF_ID = /(?<=[\s<])id\s*=\s*(["'])([^"']+)\1/g;
const REF_URL = /\burl\(\s*(["']?)#([^)"'\s]+)\1\s*\)/gi;
const REF_HREF = /(?<=\s)((?:xlink:)?href)\s*=\s*(["'])#([^"']+)\2/g;

function hashSvg(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x050c5d1f;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Prefixes every `id` defined in an SVG and every internal `#id` reference to it with `prefix`, so inline SVGs
 * placed in the same document do not resolve each other's gradients, filters, or clip paths.
 */
export function scopeSvgIds(markup: string, prefix: string): string {
  const safe = prefix.replace(/[^a-zA-Z0-9_-]/g, '-');
  const defined = new Set<string>();
  for (const m of markup.matchAll(DEF_ID)) defined.add(m[2]!);
  if (defined.size === 0) return markup;
  return markup
    .replace(DEF_ID, (_, q: string, id: string) => `id=${q}${safe}-${id}${q}`)
    .replace(REF_URL, (full, q: string, id: string) =>
      defined.has(id) ? `url(${q}#${safe}-${id}${q})` : full,
    )
    .replace(REF_HREF, (full, attr: string, q: string, id: string) =>
      defined.has(id) ? `${attr}=${q}#${safe}-${id}${q}` : full,
    );
}

/**
 * Standalone SVG markup for symbols drawn on top of each other (first is backmost), e.g. a head icon. Movie-clip
 * symbols show their first frame.
 */
export function symbolsToSvg(
  symbols: Record<string, ArtSymbol>,
  layers: string[],
  palette: Palette,
  viewBox: [number, number, number, number],
): string {
  const defs: string[] = [];
  const paint = (p: Paint): string => {
    if (typeof p === 'string') return resolveColor(p, palette);
    const id = `g${defs.length}`;
    const stops = p.stops
      .map(
        (s) =>
          `<stop offset="${r(s.offset)}" stop-color="${resolveColor(s.color, palette)}"${s.alpha === undefined ? '' : ` stop-opacity="${r(s.alpha)}"`}/>`,
      )
      .join('');
    defs.push(
      p.type === 'radial'
        ? `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${r(p.cx)}" cy="${r(p.cy)}" r="${r(p.r)}">${stops}</radialGradient>`
        : `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r(p.x0)}" y1="${r(p.y0)}" x2="${r(p.x1)}" y2="${r(p.y1)}">${stops}</linearGradient>`,
    );
    return `url(#${id})`;
  };
  const element = (d: string, fill: string, stroke?: PathShape['stroke']) =>
    `<path d="${d}" fill="${fill}" fill-rule="evenodd"${
      stroke
        ? ` stroke="${resolveColor(stroke.color, palette)}" stroke-width="${r(stroke.width)}" stroke-linecap="round" stroke-linejoin="round"`
        : ''
    }/>`;
  // Pixi's SVG reader, which draws the match HUD's portraits, cuts every second piece of a path out as a hole. So a fill
  // in separate pieces gets an element for each, and only real holes share one. It also cuts holes out of an element's
  // stroke and not its fill, so a fill with a hole gets its stroke in an element of its own.
  const path = ({ d, fill, stroke }: PathShape) => {
    if (fill === undefined) return element(d, 'none', stroke);
    const color = paint(fill);
    const pieces = evenOdd(d);
    if (pieces.length < 2 && !(stroke && pieces[0]!.length > 1)) return element(d, color, stroke);
    return (
      pieces.map((p) => element(p.join(''), color)).join('') + (stroke ? element(d, 'none', stroke) : '')
    );
  };
  const body = layers
    .map((name) => {
      const leaf = resolveSymbol(symbols, name, 0);
      const sym = leaf ? symbols[leaf] : undefined;
      return Array.isArray(sym) ? sym.map(path).join('') : '';
    })
    .join('');
  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.map(r).join(' ')}"><defs>${defs.join('')}</defs>${body}</svg>`;
  return defs.length > 0 ? scopeSvgIds(raw, `s${hashSvg(raw)}`) : raw;
}
