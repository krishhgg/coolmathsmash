import {
  Color,
  Container,
  FillGradient,
  Graphics,
  GraphicsContext,
  Matrix,
  Rectangle,
  Sprite,
  type LineCap,
  type LineJoin,
  type Renderer,
  type Texture,
} from 'pixi.js';
import { smoothCurves } from '../rig/view';

/** Neutral head used until a fighter ships its own icon. */
export const PLACEHOLDER_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<path d="M50 9 C77 9 91 29 91 53 C91 79 72 95 50 95 C28 95 9 79 9 53 C9 29 23 9 50 9 Z" fill="#ddd6c6" stroke="#1b1712" stroke-width="5"/>
<path d="M17 47 C19 25 34 14 50 14 C67 14 81 25 83 47 C73 33 62 29 50 29 C38 29 27 33 17 47 Z" fill="#bdb5a3"/>
<path d="M70 60 C78 72 72 86 58 90 C72 80 75 70 70 60 Z" fill="#c4bba9"/>
<ellipse cx="37" cy="55" rx="6" ry="9" fill="#1b1712"/>
<ellipse cx="63" cy="55" rx="6" ry="9" fill="#1b1712"/>
<circle cx="39" cy="51" r="2.3" fill="#ffffff"/>
<circle cx="65" cy="51" r="2.3" fill="#ffffff"/>
<path d="M39 74 Q50 81 61 74" fill="none" stroke="#1b1712" stroke-width="4"/>
</svg>`;

/** An icon drawn to a texture, with the place of its top left corner and the box the drawing fills, from the centre. */
interface Picture {
  texture: Texture;
  left: number;
  top: number;
  bounds: Rectangle;
}

interface IconArt {
  context: GraphicsContext;
  x: number;
  y: number;
  w: number;
  h: number;
  /** By the opacity its shapes are drawn at. */
  pictures: Map<number, Picture>;
}

/** Built icons by SVG, then by drawn size: a portrait's curves need more points than a stock's. */
const cache = new Map<string, Map<number, IconArt>>();

/** Texture pixels per HUD pixel, so a portrait stays sharp when it tilts and shakes. */
const PICTURE_RESOLUTION = 2;
let renderer: Renderer | undefined;
/** Renderers whose lost contexts already lead to a redraw. */
const watched = new WeakSet<Renderer>();

/**
 * Gives `iconView` the renderer to draw icons with. A detailed head is thousands of triangles and four cards show up to
 * sixteen icons, so each icon is drawn to a texture once and shown from there. A browser that loses the WebGL context
 * loses those textures too, so they are drawn again when it comes back. Without a renderer the icons draw as shapes.
 */
export function drawIconsWith(next: Renderer): void {
  if (next === renderer) return;
  renderer = next;
  cache.clear();
  if (watched.has(next)) return;
  watched.add(next);
  next.runners.contextChange.add({
    contextChange: () => {
      if (next === renderer) redrawPictures(next);
    },
  });
}

/** The value `attr` takes in the SVG, when every element that sets it sets the same one. */
function onlyValue(svg: string, attr: string): string | undefined {
  const values = new Set(Array.from(svg.matchAll(new RegExp(`${attr}="([a-z]+)"`, 'g')), (m) => m[1]));
  return values.size === 1 ? [...values][0] : undefined;
}

/**
 * Pixi's SVG reader strokes every line with miter joins and butt caps, whatever the SVG says. Fighter icons ask
 * for round ones (as the rig strokes in game), and miters on a jagged outline such as Fluffy's fur spike out up
 * to ten half-widths past the drawing. Put back the join and cap the SVG names, when it names one for all. Runs
 * on a context fresh from `svg()`, before anything has measured or drawn it.
 */
function restoreStrokeShape(context: GraphicsContext, svg: string): void {
  const join = onlyValue(svg, 'stroke-linejoin') as LineJoin | undefined;
  const cap = onlyValue(svg, 'stroke-linecap') as LineCap | undefined;
  if (!join && !cap) return;
  for (const step of context.instructions)
    if (step.action === 'stroke')
      step.data.style = {
        ...step.data.style,
        join: join ?? step.data.style.join,
        cap: cap ?? step.data.style.cap,
      };
}

/**
 * `svg` without the fill rule on paths that are only a line. Pixi's SVG reader takes the rule as a sign of holes even
 * when nothing is filled, and cuts pieces out of the line, or out of the shape drawn before it.
 */
export function wholeLines(svg: string): string {
  return svg.replace(/<path\b[^>]*>/g, (path) =>
    attribute(path, 'fill') === 'none' ? path.replace(/\sfill-rule\s*=\s*["'][^"']*["']/, '') : path,
  );
}

/** The value a tag gives `name`, as an attribute or in its inline style. */
function attribute(tag: string, name: string): string | undefined {
  return new RegExp(`[\\s;"']${name}\\s*(?:=\\s*["']|:)\\s*([^"';]+)`).exec(tag)?.[1]?.trim();
}

/**
 * Pixi's SVG reader drops `stop-opacity`, so a gradient that fades to nothing comes out solid. It keeps nothing that
 * says which stop is which either, so this puts each stop's place in `colors` where its color was. `restoreStops`
 * swaps the real colors, opacity included, back in.
 */
export function markStops(svg: string): { marked: string; colors: string[] } {
  const colors: string[] = [];
  if (!svg.includes('stop-opacity')) return { marked: svg, colors };
  const marked = svg.replace(/<stop\b[^>]*>/g, (stop) => {
    const text = attribute(stop, 'stop-opacity') ?? '1';
    const opacity = parseFloat(text) / (text.endsWith('%') ? 100 : 1);
    const color = new Color(attribute(stop, 'stop-color') ?? '#000000');
    const place = colors.push(color.setAlpha(color.alpha * opacity).toHexa()) - 1;
    return stop
      .replace(/\sstop-color\s*=\s*["'][^"']*["']/, '')
      .replace('<stop', `<stop stop-color="#${place.toString(16).padStart(6, '0')}"`);
  });
  return { marked, colors };
}

/** Gives the gradients of a context read from `markStops`' SVG their real colors. */
export function restoreStops(context: GraphicsContext, colors: readonly string[]): void {
  if (!colors.length) return;
  const done = new Set<FillGradient>();
  for (const step of context.instructions) {
    if (step.action === 'texture') continue;
    const gradient = step.data.style.fill;
    if (!(gradient instanceof FillGradient)) continue;
    if (!done.has(gradient)) {
      done.add(gradient);
      for (const stop of gradient.colorStops) stop.color = colors[parseInt(stop.color.slice(1, 7), 16)]!;
      // Pixi painted the gradient's texture as it read the shape, and only paints one that has none.
      gradient.texture.destroy(true);
      (gradient as { texture: Texture | null }).texture = null;
      gradient.buildGradient();
    }
    Object.assign(step.data.style, { texture: gradient.texture, matrix: gradient.transform });
  }
}

/**
 * Pixi's SVG reader lets a curve stray up to half a unit, which in an icon a few units wide shows as corners. Smooths
 * them for `scale` pixels per unit. Like restoreStrokeShape, it runs on a context nothing has measured or drawn.
 */
export function smoothIcon(context: GraphicsContext, scale: number): void {
  for (const step of context.instructions) {
    if (step.action === 'texture') continue;
    if (step.data.path) smoothCurves(step.data.path, scale);
    if (step.data.hole) smoothCurves(step.data.hole, scale);
  }
}

function iconArt(svg: string, size: number): IconArt {
  let sizes = cache.get(svg);
  if (!sizes) cache.set(svg, (sizes = new Map<number, IconArt>()));
  let art = sizes.get(size);
  if (!art) {
    const vb = /viewBox\s*=\s*["']\s*([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([-\d.eE]+)/.exec(
      svg,
    );
    const [x, y, w, h] = vb ? vb.slice(1, 5).map(Number) : [0, 0, 100, 100];
    const { marked, colors } = markStops(svg);
    const context = new GraphicsContext().svg(wholeLines(marked));
    restoreStops(context, colors);
    restoreStrokeShape(context, svg);
    smoothIcon(context, size / Math.max(w!, h!));
    art = { context, x: x!, y: y!, w: w!, h: h!, pictures: new Map() };
    sizes.set(size, art);
  }
  return art;
}

/** The icon's shapes, each at `fade` opacity, scaled and centred for a `size` square. */
function iconShapes(art: IconArt, size: number, fade: number): Container {
  const g = new Graphics(art.context);
  g.alpha = fade;
  const s = size / Math.max(art.w, art.h);
  g.scale.set(s);
  g.position.set(-(art.x + art.w / 2) * s, -(art.y + art.h / 2) * s);
  const holder = new Container();
  holder.addChild(g);
  return holder;
}

function drawPicture(shapes: Container, by: Renderer): Picture {
  const { x, y, width, height } = shapes.getLocalBounds();
  // A clear pixel all round, so the edge stays smooth when the card tilts the icon.
  const left = Math.floor(x) - 1;
  const top = Math.floor(y) - 1;
  const frame = new Rectangle(left, top, Math.ceil(x + width) + 1 - left, Math.ceil(y + height) + 1 - top);
  const texture = by.textureGenerator.generateTexture({
    target: shapes,
    frame,
    resolution: PICTURE_RESOLUTION,
    antialias: true,
  });
  shapes.destroy({ children: true });
  return { texture, left, top, bounds: new Rectangle(x, y, width, height) };
}

/** Draws every cached picture again into the texture its sprites already show. */
function redrawPictures(by: Renderer): void {
  for (const sizes of cache.values())
    for (const [size, art] of sizes)
      for (const [fade, { texture, left, top }] of art.pictures) {
        const shapes = iconShapes(art, size, fade);
        by.render({
          container: shapes,
          target: texture,
          transform: new Matrix().translate(-left, -top),
          clearColor: [0, 0, 0, 0],
        });
        shapes.destroy({ children: true });
      }
}

/**
 * The icon scaled so its viewBox fits a `size` square centred on the returned container's origin. Pixi's SVG
 * reader does not apply `transform` attributes, so an icon SVG must give its paths in viewBox coordinates. Call it
 * between frames, not while Pixi renders one: the first view of an icon at each size draws its texture. Every view
 * shares that texture, so destroy one with `{ children: true }` and never with `true`.
 *
 * `fade` draws each shape see-through, so an eye on a face comes out more solid than the face around it. The view's own
 * `alpha` would fade the whole icon evenly instead.
 */
export function iconView(svg: string | undefined, size: number, fade = 1): Container {
  const art = iconArt(svg ?? PLACEHOLDER_ICON, size);
  if (!renderer) return iconShapes(art, size, fade);
  let picture = art.pictures.get(fade);
  if (!picture) art.pictures.set(fade, (picture = drawPicture(iconShapes(art, size, fade), renderer)));
  const { texture, left, top, bounds } = picture;
  const sprite = new Sprite(texture);
  sprite.position.set(left, top);
  const holder = new Container({ boundsArea: bounds });
  holder.addChild(sprite);
  return holder;
}
