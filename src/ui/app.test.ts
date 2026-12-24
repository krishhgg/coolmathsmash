import { describe, expect, it, vi } from 'vitest';
import { hashState } from '../engine/hash';
import { neutralInput, quantizeAxis } from '../input/types';
import { createMatch, stepMatch } from '../sim/match';
import { App, type Route, type Screen, type ScreenDef } from './app';
import type { MenuEvent } from './input';
import type { UiLayer } from './layer';
import { applyLiveSettings } from './screens/match';

interface FakeElement {
  classes: Set<string>;
  classList: {
    add(...names: string[]): void;
    remove(...names: string[]): void;
    contains(name: string): boolean;
  };
  parent: FakeRoot | null;
  remove(): void;
}

interface FakeRoot {
  children: FakeElement[];
  append(el: FakeElement): void;
}

function fakeRoot(): FakeRoot {
  const root: FakeRoot = {
    children: [],
    append(el: FakeElement) {
      if (el.parent) el.remove();
      el.parent = root;
      root.children.push(el);
    },
  };
  return root;
}

function fakeEl(): FakeElement {
  const classes = new Set<string>();
  const el: FakeElement = {
    classes,
    classList: {
      add(...names: string[]) {
        for (const n of names) classes.add(n);
      },
      remove(...names: string[]) {
        for (const n of names) classes.delete(n);
      },
      contains(name: string) {
        return classes.has(name);
      },
    },
    parent: null,
    remove() {
      if (!el.parent) return;
      const i = el.parent.children.indexOf(el);
      if (i >= 0) el.parent.children.splice(i, 1);
      el.parent = null;
    },
  };
  return el;
}

function makePad(pressed: number[] = []) {
  return {
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({
      pressed: pressed.includes(i),
      value: pressed.includes(i) ? 1 : 0,
    })),
  };
}

describe('App overlay lifecycle', () => {
  it('opens and closes overlays over a match without leaving the match or leaking events', () => {
    const root = fakeRoot();
    const layer = { root } as unknown as UiLayer;

    let matchEnters = 0;
    let matchLeaves = 0;
    let matchUpdates = 0;
    const matchInputs: MenuEvent[] = [];

    let overlayEnters = 0;
    let overlayLeaves = 0;
    let overlayUpdates = 0;
    const overlayInputs: MenuEvent[] = [];
    const overlayClose: { fn: (() => void) | null } = { fn: null };
    const seenTitles: (string | undefined)[] = [];
    let capturing = false;

    const screens: Partial<Record<Route, ScreenDef>> = {
      match: {
        route: 'match',
        needsGame: true,
        create: () => ({
          el: fakeEl() as unknown as HTMLElement,
          enter: () => {
            matchEnters++;
          },
          leave: () => {
            matchLeaves++;
          },
          input: (e) => {
            matchInputs.push(e);
          },
          update: () => {
            matchUpdates++;
          },
        }),
      },
      controls: {
        route: 'controls',
        create: (_, opts) => {
          overlayClose.fn = opts?.onBack ?? null;
          seenTitles.push(opts?.title);
          return {
            el: fakeEl() as unknown as HTMLElement,
            enter: () => {
              overlayEnters++;
            },
            leave: () => {
              overlayLeaves++;
            },
            input: (e) => {
              overlayInputs.push(e);
              if (e.action === 'back') {
                if (capturing) capturing = false;
                else opts?.onBack?.();
              }
            },
            update: () => {
              overlayUpdates++;
            },
          };
        },
      },
      options: {
        route: 'options',
        create: (_, opts) => {
          seenTitles.push(opts?.title);
          return {
            el: fakeEl() as unknown as HTMLElement,
            input: (e) => {
              if (e.action === 'back') opts?.onBack?.();
            },
          };
        },
      },
    };

    const app = new App(layer, screens);
    app.go('match');
    expect(matchEnters).toBe(1);
    expect(matchLeaves).toBe(0);
    expect(root.children).toHaveLength(1);

    // Opening a needsGame route as an overlay is refused.
    expect(app.openOverlay('match')).toBe(false);
    expect(root.children).toHaveLength(1);

    let onCloseCalls = 0;
    expect(app.openOverlay('controls', () => onCloseCalls++)).toBe(true);
    expect(app.route).toBe('match');
    expect(matchEnters).toBe(1);
    expect(matchLeaves).toBe(0);
    expect(overlayEnters).toBe(1);
    expect(overlayLeaves).toBe(0);
    expect(root.children).toHaveLength(2);
    expect(root.children[1]!.classList.contains('is-overlay')).toBe(true);

    // While capturing, back only cancels capture and stays on the overlay.
    capturing = true;
    app.input.keyDown('Escape', 10);
    app.tick(10);
    app.input.keyUp('Escape');
    expect(capturing).toBe(false);
    expect(overlayLeaves).toBe(0);
    expect(onCloseCalls).toBe(0);
    expect(matchInputs).toHaveLength(0);
    expect(overlayUpdates).toBe(1);
    expect(matchUpdates).toBe(0);

    // A second Escape (alongside a trailing queued key in the same tick) closes the overlay and drops the trailing key.
    app.input.keyDown('Escape', 20);
    app.input.keyDown('KeyF', 20);
    app.tick(20);
    app.input.keyUp('Escape');
    app.input.keyUp('KeyF');
    expect(overlayLeaves).toBe(1);
    expect(onCloseCalls).toBe(1);
    expect(matchLeaves).toBe(0);
    expect(matchInputs).toHaveLength(0);
    expect(root.children).toHaveLength(1);

    // Calling the stale close callback again is a no-op.
    overlayClose.fn?.();
    expect(overlayLeaves).toBe(1);
    expect(onCloseCalls).toBe(1);

    // Subsequent input goes back to the match screen.
    app.input.keyDown('KeyF', 30);
    app.tick(30);
    app.input.keyUp('KeyF');
    expect(matchInputs).toEqual([{ device: 'kb1', action: 'confirm' }]);
    expect(overlayInputs).toHaveLength(2);

    // An overlay forwards a custom title (such as Settings from pause), while go() leaves opts undefined.
    expect(app.openOverlay('options', undefined, 'Settings')).toBe(true);
    app.go('options');
    expect(seenTitles).toEqual([undefined, 'Settings', undefined]);
  });

  it('uses standard gamepad menu buttons inside an overlay even when Pause is rebound to B', () => {
    const root = fakeRoot();
    const layer = { root } as unknown as UiLayer;
    const matchActions: string[] = [];
    const overlayActions: string[] = [];

    const screens: Partial<Record<Route, ScreenDef>> = {
      match: {
        route: 'match',
        needsGame: true,
        create: () => ({
          el: fakeEl() as unknown as HTMLElement,
          input: (e) => matchActions.push(e.action),
        }),
      },
      options: {
        route: 'options',
        create: (_, opts) => ({
          el: fakeEl() as unknown as HTMLElement,
          input: (e) => {
            overlayActions.push(e.action);
            if (e.action === 'back') opts?.onBack?.();
          },
        }),
      },
    };

    const app = new App(layer, screens);
    app.settings.gamepad.start = [1]; // B button rebound to Pause
    app.go('match');

    let padState: ReturnType<typeof makePad> = makePad([1]);
    vi.stubGlobal('navigator', { getGamepads: () => [padState] });
    try {
      // On match, button 1 acts as start (rebound Pause).
      app.tick(10);
      expect(matchActions).toEqual(['start']);

      padState = makePad([]);
      app.tick(20);

      // Inside an overlay over match, button 1 acts as standard menu back, closing the overlay.
      let closed = 0;
      expect(app.openOverlay('options', () => closed++)).toBe(true);
      padState = makePad([1]);
      app.tick(30);
      expect(overlayActions).toEqual(['back']);
      expect(closed).toBe(1);
      // Holding B into the next frame does not also fire on the match screen.
      app.tick(40);
      expect(matchActions).toEqual(['start']);

      // Releasing and pressing B again on the match screen acts as start again.
      padState = makePad([]);
      app.tick(50);
      padState = makePad([1]);
      app.tick(60);
      expect(matchActions).toEqual(['start', 'start']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('leaves zero leaked listeners or extra elements after ten open-close round trips and on route changes', () => {
    const root = fakeRoot();
    const layer = { root } as unknown as UiLayer;
    let activeListeners = 0;
    let matchLeaves = 0;
    const activeClose: { fn: (() => void) | null } = { fn: null };

    const makeOverlay = (route: 'options' | 'controls'): ScreenDef => ({
      route,
      create: (_, opts): Screen => {
        activeClose.fn = opts?.onBack ?? null;
        return {
          el: fakeEl() as unknown as HTMLElement,
          input: () => {},
          enter: () => {
            activeListeners++;
          },
          leave: () => {
            activeListeners--;
          },
        };
      },
    });

    const screens: Partial<Record<Route, ScreenDef>> = {
      match: {
        route: 'match',
        needsGame: true,
        create: () => ({
          el: fakeEl() as unknown as HTMLElement,
          input: () => {},
          leave: () => {
            matchLeaves++;
          },
        }),
      },
      css: {
        route: 'css',
        create: () => ({ el: fakeEl() as unknown as HTMLElement, input: () => {} }),
      },
      options: makeOverlay('options'),
      controls: makeOverlay('controls'),
    };

    const app = new App(layer, screens);
    app.go('match');

    for (let i = 0; i < 10; i++) {
      let returned = false;
      expect(app.openOverlay(i % 2 === 0 ? 'controls' : 'options', () => (returned = true))).toBe(true);
      expect(activeListeners).toBe(1);
      expect(root.children).toHaveLength(2);
      activeClose.fn?.();
      expect(returned).toBe(true);
      expect(activeListeners).toBe(0);
      expect(root.children).toHaveLength(1);
    }
    expect(matchLeaves).toBe(0);

    // Navigating away via go() while an overlay is open still runs overlay.leave() without calling onClose.
    let closedAfterGo = false;
    app.openOverlay('options', () => (closedAfterGo = true));
    expect(activeListeners).toBe(1);
    app.go('css');
    expect(activeListeners).toBe(0);
    expect(closedAfterGo).toBe(false);
    expect(matchLeaves).toBe(1);
    expect(root.children).toHaveLength(1);
  });
});

describe('applyLiveSettings', () => {
  it('keeps the match state hash unchanged when tapJump did not change', () => {
    const state = createMatch({
      seed: 42,
      stage: 'battlefield',
      stocks: 3,
      ports: [
        { fighter: 'fireboy', tapJump: true },
        { fighter: 'johnny', tapJump: true },
      ],
    });
    for (let i = 0; i < 10; i++) stepMatch(state, [neutralInput(), neutralInput()]);
    const before = hashState(state);
    applyLiveSettings(state, { tapJump: true });
    expect(hashState(state)).toBe(before);
  });

  it('applies tapJump changes to every player immediately without advancing the match', () => {
    const state = createMatch({
      seed: 42,
      stage: 'battlefield',
      stocks: 3,
      ports: [
        { fighter: 'fireboy', tapJump: true },
        { fighter: 'johnny', tapJump: true },
      ],
    });
    // Settle both fighters on the ground.
    for (let i = 0; i < 20; i++) stepMatch(state, [neutralInput(), neutralInput()]);
    const frameAtPause = state.frame;
    const rngAtPause = state.rng;

    // Turning tapJump off applies to every port and leaves frame and rng untouched.
    applyLiveSettings(state, { tapJump: false });
    expect(state.frame).toBe(frameAtPause);
    expect(state.rng).toBe(rngAtPause);
    expect(state.players.map((p) => p.tapJump)).toEqual([false, false]);

    // Flicking up on both ports does not jump while tapJump is off.
    const up = { ...neutralInput(), y: quantizeAxis(1) };
    stepMatch(state, [up, up]);
    expect(state.fighters.map((f) => f.action)).toEqual(['idle', 'idle']);

    // Return to neutral, turn tapJump back on, and flick up: both fighters jump at once.
    stepMatch(state, [neutralInput(), neutralInput()]);
    applyLiveSettings(state, { tapJump: true });
    expect(state.players.map((p) => p.tapJump)).toEqual([true, true]);
    stepMatch(state, [up, up]);
    expect(state.fighters.map((f) => f.action)).toEqual(['jumpSquat', 'jumpSquat']);
  });
});
