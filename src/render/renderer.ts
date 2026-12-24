import { Application, Container, Graphics, RenderTexture, Sprite } from 'pixi.js';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../config';
import { getFighter } from '../fighters/registry';
import type { MatchState } from '../sim/match';
import { getStage } from '../stages/registry';
import type { StageView } from '../stages/battlefield/view';
import type { StageGeometry } from '../sim/stage';
import { tetherOrigin } from '../sim/actions/tether';
import { activeHitboxes, hurtbox } from '../sim/combat/hits';
import { Camera } from './camera';
import { drawChargeGlows } from './chargeGlow';
import { EventLog } from './debug/eventLog';
import { drawEntityBoxes, EntityView, layerFighters } from './entities';
import { InputDisplay } from './debug/inputDisplay';
import { drawMobility } from './debug/mobility';
import { FighterView, fighterArt, pickCostumes } from './fighterView';
import { MatchHud, OverheadTags, TAG_LIFT } from './hud';
import { drawIconsWith } from './hud/icon';
import { placeholderStage } from './placeholderStage';
import { ReticleView } from './reticle';
import { drawStagePieces } from './stagePieces';
import { TetherLineView } from './tetherLine';
import { createMatchWarmup, warmupKey, type MatchWarmup, type WarmupPort } from './rig/warmup';
import { flipScreenY, tagY, viewFlip } from './viewFlip';
import { paint } from './vfx/paint';
import { fighterFx, Vfx } from './vfx/system';
import { VfxView } from './vfx/view';
import { Zoom, zoomFlashShapes, zoomFocus } from './zoom';

/** Stage art: src/stages/<id>/view.ts exports createStageView (docs/stages.md). Stages without one draw flat. */
const STAGE_VIEWS = import.meta.glob<{ createStageView: () => StageView }>('../stages/*/view.ts', {
  eager: true,
});

/**
 * `full` draws a stage's painted backdrop; `lite` leaves it flat (the clear colour) so tests and captures on software
 * GPUs stay fast. `lite` also draws the effects without filters and with less fill (docs/vfx.md); everything else in
 * the world (stage, fighters) and the HUD draw the same in both.
 */
export type RenderQuality = 'full' | 'lite';

export interface Overlays {
  inputs: boolean;
  /** Action names over fighters. */
  actions: boolean;
  /** Hurtboxes (yellow), active hitboxes (red) and grab boxes (purple). */
  hitboxes: boolean;
  /** The latest sim events. */
  events: boolean;
}

/** Has everything under `root` that shows from a cached texture draw that texture again on the next render. */
function redrawCached(root: Container): void {
  if (root.isCachedAsTexture) root.updateCacheTexture();
  root.children.forEach(redrawCached);
}

export class Renderer {
  /** Screen-space stage backdrop, drawn into `backdrop` rather than straight to the screen. */
  readonly background = new Container();
  readonly world = new Container();
  /** The backdrop and the world, mirrored top to bottom about the screen's middle by a move's view flip (viewFlip.ts). */
  private readonly turned = new Container();
  readonly hud = new Container();
  readonly debug = new Container();
  readonly overlays: Overlays = { inputs: false, actions: false, hitboxes: false, events: false };
  readonly eventLog = new EventLog();
  readonly camera = new Camera();
  readonly vfx = new Vfx();
  readonly zoom = new Zoom();
  private readonly vfxView: VfxView;
  private readonly inputDisplay = new InputDisplay();
  readonly matchHud = new MatchHud();
  private readonly tags = new OverheadTags();
  private readonly stageLayer = new Container();
  private readonly stagePieces = new Graphics();
  /** The Special and Finish Zoom flash, in screen pixels behind the fighters (like the KO blast). */
  private readonly zoomFlash = new Graphics();
  private readonly fighterLayer = new Container({ sortableChildren: true });
  /** Every fighter's `under` slots (FighterView.under), drawn under all the fighters. */
  private readonly underLayer = new Container();
  /** Fighters standing in a raft, under its rim (EntityView.fronts); layerFighters moves them in and out. */
  private readonly boatLayer = new Container({ sortableChildren: true });
  private readonly foregroundLayer = new Container();
  private stageView: StageView | null = null;
  /**
   * The backdrop renders at half resolution: its layers are soft parallax scenery, and drawn at full size they
   * cost a software renderer (CI's SwiftShader, low-end Chromebooks) four times the fill for no visible gain.
   */
  private readonly backdrop = RenderTexture.create({
    width: VIEW_WIDTH,
    height: VIEW_HEIGHT,
    resolution: 0.5,
    antialias: true,
  });
  private readonly boxes = new Graphics();
  private readonly entities = new EntityView();
  private readonly reticles = new ReticleView();
  private readonly tetherLines = new TetherLineView();
  private readonly glows = new Graphics();
  private fighters: FighterView[] = [];
  /** Fighter id each view was built for; a transform swaps the view. */
  private fighterIds: string[] = [];
  /** Palette per port, picked when the match starts; a transformed fighter keeps its port's costume name. */
  private costumes: string[] = [];
  private stageId = '';
  private stage: StageGeometry | null = null;
  private matchKey: unknown = null;
  private warmup: MatchWarmup | null = null;

  private constructor(
    readonly app: Application,
    readonly quality: RenderQuality,
  ) {
    this.vfxView = new VfxView(quality === 'lite');
    this.world.addChild(
      this.stageLayer,
      this.stagePieces,
      this.zoomFlash,
      this.vfxView.screen,
      this.vfxView.behind,
      this.glows,
      this.tetherLines.behind,
      this.entities.back,
      this.underLayer,
      this.boatLayer,
      this.entities.fronts,
      this.fighterLayer,
      this.entities.container,
      this.reticles.container,
      this.tetherLines.front,
      this.vfxView.front,
      this.foregroundLayer,
      this.boxes,
    );
    const backdrop = new Sprite(this.backdrop);
    backdrop.visible = quality === 'full';
    this.turned.addChild(backdrop, this.world);
    this.turned.pivot.y = this.turned.y = VIEW_HEIGHT / 2;
    app.stage.addChild(this.turned, this.hud, this.debug);
    this.debug.addChild(this.inputDisplay.container, this.eventLog.container);
    this.hud.addChild(this.tags.container, this.matchHud.hud.container);
  }

  static async create(parent: HTMLElement, quality: RenderQuality = 'full'): Promise<Renderer> {
    const app = new Application();
    await app.init({
      width: VIEW_WIDTH,
      height: VIEW_HEIGHT,
      background: '#4fb3ff',
      antialias: true,
      preference: 'webgl',
      preserveDrawingBuffer: true,
      autoStart: false,
    });
    parent.appendChild(app.canvas);
    drawIconsWith(app.renderer);
    const renderer = new Renderer(app, quality);
    // A browser that loses the WebGL context loses the textures stages cache their still art in.
    app.renderer.runners.contextChange.add({
      contextChange: () => [renderer.background, renderer.world].forEach(redrawCached),
    });
    return renderer;
  }

  /** Starts or keeps a warmup queue for `ports`; replaces it when fighters or costumes change. */
  prepareWarmup(ports: readonly WarmupPort[]): void {
    const key = warmupKey(ports);
    if (this.warmup && this.warmup.key === key) return;
    this.warmup?.cancel();
    this.warmup = key ? createMatchWarmup(ports) : null;
  }

  /** Runs up to `budgetMs` of queued clip and drawing warmup; returns true while work remains. */
  stepWarmup(budgetMs: number): boolean {
    return this.warmup ? this.warmup.step(budgetMs) : false;
  }

  /** Stops any in-flight warmup queue and releases its references. */
  stopWarmup(): void {
    this.warmup?.cancel();
    this.warmup = null;
  }

  private sync(state: MatchState): void {
    if (this.stageId !== state.config.stage) {
      this.stageId = state.config.stage;
      this.stage = getStage(state.config.stage);
      for (const layer of [this.background, this.stageLayer, this.foregroundLayer])
        layer.removeChildren().forEach((c) => c.destroy({ children: true }));
      const create = STAGE_VIEWS[`../stages/${state.config.stage}/view.ts`]?.createStageView;
      this.stageView = create ? create() : null;
      if (this.stageView) {
        this.background.addChild(this.stageView.background);
        this.stageLayer.addChild(this.stageView.world);
        if (this.stageView.foreground) this.foregroundLayer.addChild(this.stageView.foreground);
      } else this.stageLayer.addChild(placeholderStage(this.stage));
    }
    if (this.matchKey !== state.config) {
      this.matchKey = state.config;
      this.fighterLayer.removeChildren();
      this.boatLayer.removeChildren();
      this.underLayer.removeChildren();
      this.fighters = [];
      this.fighterIds = [];
      this.costumes = pickCostumes(state.config, (id) => fighterArt(getFighter(id)));
    }
    state.fighters.forEach((f, i) => {
      if (this.fighterIds[i] === f.fighter) return;
      const view = new FighterView(
        getFighter(f.fighter),
        f.port,
        this.costumes[f.port],
        this.quality === 'lite',
      );
      const old = this.fighters[i];
      // A transformed fighter's old view may stand in a raft (boatLayer): the new one takes its place there.
      const parent = old?.container.parent;
      if (old && parent) parent.replaceChild(old.container, view.container);
      else this.fighterLayer.addChild(view.container);
      if (old?.under.parent) this.underLayer.replaceChild(old.under, view.under);
      else this.underLayer.addChild(view.under);
      this.fighters[i] = view;
      this.fighterIds[i] = f.fighter;
    });
  }

  /**
   * Advance the camera and the HUD and VFX timing by the frame just simulated; Game.step calls this after every frame.
   */
  stepCamera(state: MatchState): void {
    this.camera.step(state, getStage(state.config.stage));
    this.matchHud.step(state);
    this.vfx.step(state);
    this.zoom.step(state);
    for (const e of state.events) {
      if (e.type === 'parry')
        this.fighters[state.fighters.findIndex((f) => f.port === e.victim)]?.parried(state.frame);
    }
  }

  /** Draw `state`; `alpha` interpolates between the previous and current simulated frame. */
  render(state: MatchState, alpha: number): void {
    this.sync(state);
    const fx = this.vfx.at(state);
    const zoom = this.zoom.at(state);
    const view = this.camera.viewFor(state, this.stage!, zoom && zoomFocus(zoom, state.frame));
    const flip = viewFlip(state, alpha);
    this.turned.scale.y = flip;
    this.world.scale.set(view.zoom);
    this.world.position.set(VIEW_WIDTH / 2 - view.x * view.zoom, VIEW_HEIGHT / 2 + view.y * view.zoom);
    for (const screen of [this.vfxView.screen, this.zoomFlash]) {
      screen.scale.set(1 / view.zoom);
      screen.position.set(-this.world.x / view.zoom, -this.world.y / view.zoom);
    }
    this.zoomFlash.clear();
    if (zoom) paint(this.zoomFlash, zoomFlashShapes(zoom, state.frame, view, this.quality === 'lite'));
    this.stageView?.update(state.frame, view);
    this.stageView?.pieces?.(state.stage, alpha);
    drawStagePieces(this.stagePieces, this.stage!, state, alpha, !this.stageView?.pieces);
    drawChargeGlows(this.glows, state, alpha);
    state.fighters.forEach((f, i) =>
      this.fighters[i]?.update(
        f,
        alpha,
        state.frame,
        this.overlays.actions,
        fx ? fighterFx(fx, f, state.frame) : {},
      ),
    );
    this.entities.draw(state, alpha, this.costumes);
    this.reticles.draw(state, alpha, this.costumes);
    this.tetherLines.draw(state, alpha, this.costumes);
    layerFighters(
      state,
      this.fighters.map((v) => v?.container),
      this.boatLayer,
      this.fighterLayer,
    );
    this.vfxView.draw(fx, state, view, alpha);
    this.drawBoxes(state);
    this.tags.update(
      state.fighters.map((f, i) => {
        const v = this.fighters[i];
        const at = v?.container.position;
        return {
          port: f.port,
          cpu: this.matchHud.cpus.has(f.port),
          visible: !!v?.container.visible,
          x: this.world.position.x + (at?.x ?? 0) * view.zoom,
          y: tagY(
            this.world.position.y + ((at?.y ?? 0) - (v?.top ?? 0) - TAG_LIFT) * view.zoom,
            this.world.position.y + ((at?.y ?? 0) + TAG_LIFT) * view.zoom,
            flip,
            VIEW_HEIGHT,
          ),
        };
      }),
    );
    this.matchHud.update(
      state,
      state.fighters.map((f) => ({
        x: VIEW_WIDTH / 2 + (f.pos.x - view.x) * view.zoom,
        y: flipScreenY(
          VIEW_HEIGHT / 2 - (f.pos.y + getFighter(f.fighter).stats.height / 2 - view.y) * view.zoom,
          flip,
          VIEW_HEIGHT,
        ),
      })),
      this.costumes,
    );
    this.inputDisplay.container.visible = this.overlays.inputs;
    if (this.overlays.inputs) this.inputDisplay.update(state.players);
    this.eventLog.container.visible = this.overlays.events;
    if (this.overlays.events) this.eventLog.update(state);
    if (this.quality === 'full')
      this.app.renderer.render({ container: this.background, target: this.backdrop, clear: true });
    this.app.render();
  }

  /** Hitbox overlay, in world units (y down inside the world container). */
  private drawBoxes(state: MatchState): void {
    const g = this.boxes;
    g.clear();
    if (!this.overlays.hitboxes) return;
    for (const f of state.fighters) {
      if (f.action === 'ko' || f.action === 'out') continue;
      const def = getFighter(f.fighter);
      const h = hurtbox(f, def.stats);
      const hw = h.hw ?? 0;
      g.roundRect(h.x - hw - h.r, -h.y2 - h.r, (hw + h.r) * 2, h.y2 - h.y1 + h.r * 2, h.r).fill({
        color: '#ffe14a',
        alpha: 0.35,
      });
      for (const b of activeHitboxes(f))
        g.circle(b.x, -b.y, b.box.radius).fill({ color: b.box.grab ? '#a33cff' : '#ff2a2a', alpha: 0.55 });
      drawMobility(g, f, def);
      const o = tetherOrigin(f);
      if (f.tether) {
        g.moveTo(o.x, -o.y)
          .lineTo(f.tether.anchor.x, -f.tether.anchor.y)
          .stroke({ color: '#00c2a8', width: 0.8 });
        g.circle(f.tether.anchor.x, -f.tether.anchor.y, 1.5).fill('#00c2a8');
      } else if (f.aim) {
        g.circle(o.x + f.aim.x, -(o.y + f.aim.y), 3).stroke({ color: '#00c2a8', width: 0.8 });
      }
    }
    drawEntityBoxes(g, state);
  }
}
