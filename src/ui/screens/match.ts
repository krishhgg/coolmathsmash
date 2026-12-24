import { audio } from '../../audio';
import type { Game } from '../../game';
import { padSlots } from '../../input/gamepad';
import { pausePrompts } from '../../session/controls';
import { padIndex, readDevice } from '../../session/devices';
import { COUNTDOWN_FRAMES, MatchSession, countdownCallout, formatClock } from '../../session/match';
import type { Settings } from '../../session/settings';
import { resolveMatch } from '../../session/setup';
import type { MatchState } from '../../sim/match';
import type { Flow, Screen, ScreenDef } from '../app';
import { calloutPose, calloutSvg } from '../art/callouts';
import { h, svg } from '../dom';
import { isDirection, type MenuEvent } from '../input';
import { Focus } from '../nav';
import './match.css';

/**
 * The seed Restart hands to the next match screen. Restart replays the same battle, like retrying in Ultimate: the
 * seed resolves Random fighters, costumes and stage exactly as before. Rematch and a new start draw a fresh seed, as
 * Ultimate re-rolls Random for every new battle.
 */
let restartSeed: number | null = null;

export const screen: ScreenDef = {
  route: 'match',
  needsGame: true,
  create: (flow) => {
    const seed = restartSeed ?? newSeed();
    restartSeed = null;
    return matchScreen(flow, flow.game!, seed);
  },
};

/** Frames the match keeps running after the deciding KO, before it freezes under GAME!. */
const FREEZE_AFTER = 40;
/** How long GAME! stays up before the results. */
const RESULTS_AFTER_MS = 2600;

const ANNOUNCE = { '3': 'three', '2': 'two', '1': 'one', 'GO!': 'go' } as const;

const ICONS = {
  resume: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" stroke-width="5"/><path d="M16 12 L28 20 L16 28 Z" fill="currentColor"/></svg>`,
  controls: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><path d="M11 11 H29 C34.5 11 37 17.5 37 24.5 C37 29.5 34 32 30.5 30 L26.5 26.5 H13.5 L9.5 30 C6 32 3 29.5 3 24.5 C3 17.5 5.5 11 11 11 Z" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/><path d="M13 15.5 V22.5 M9.5 19 H16.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="25.5" cy="20.5" r="2.2" fill="currentColor"/><circle cx="29.5" cy="17" r="2.2" fill="currentColor"/></svg>`,
  settings: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="9.5" fill="none" stroke="currentColor" stroke-width="4.6"/><path d="M20 4 V9 M20 31 V36 M4 20 H9 M31 20 H36 M8.7 8.7 L12.3 12.3 M27.7 27.7 L31.3 31.3 M31.3 8.7 L27.7 12.3 M12.3 27.7 L8.7 31.3" fill="none" stroke="currentColor" stroke-width="4.8" stroke-linecap="butt"/></svg>`,
  restart: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><path d="M31 20 A11 11 0 1 1 26 10.8" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M22 4 L32 10 L22 16 Z" fill="currentColor"/></svg>`,
  quit: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><path d="M18 6 H8 V34 H18" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M15 20 H30 M24 13 L31 20 L24 27" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

type PauseAction = keyof typeof ICONS;

const LABELS: Record<PauseAction, string> = {
  resume: 'Resume',
  controls: 'Controls',
  settings: 'Settings',
  restart: 'Restart',
  quit: 'Quit',
};

/** Apply settings that can change mid-match while paused (tap jump) to every player port. */
export function applyLiveSettings(state: MatchState, settings: Pick<Settings, 'tapJump'>): void {
  for (const player of state.players) player.tapJump = settings.tapJump;
}

/** A fresh seed per match (random fighters, stage, CPUs); it is saved in the match config, so replays stay exact. */
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]! >>> 1;

/**
 * A match from the current setup: controllers and CPUs, the 3-2-1-GO! countdown, the clock,
 * a pause menu, and GAME! (or TIME!) before the results.
 */
export function matchScreen(flow: Flow, game: Game, seed = newSeed()): Screen {
  const setup = structuredClone(flow.setup);
  const match = resolveMatch(setup, seed, flow.settings.tapJump);
  const session = new MatchSession(match, setup.rules);

  const countdown = h('div', { class: 'callout-slot is-countdown' });
  const finale = h('div', { class: 'callout-slot is-finale' });
  const clockMain = h('span', { class: 'clock-main' });
  const clockCs = h('span', { class: 'clock-cs' });
  const clock = h('div', { class: 'match-clock', hidden: setup.rules.minutes <= 0 }, clockMain, clockCs);

  const itemByAction = {} as Record<PauseAction, HTMLButtonElement>;
  const items = (Object.keys(ICONS) as PauseAction[]).map((act) => {
    const button = h(
      'button',
      { class: 'pause-item', data: { nav: '', act }, on: { click: () => pauseAction(act) } },
      h('span', { class: 'pause-icon' }, svg(ICONS[act])),
      h('span', null, LABELS[act]),
    );
    itemByAction[act] = button;
    return button;
  });
  const tip = h('div', { class: 'pause-tip' });
  const panel = h('div', { class: 'pause-panel' }, items, tip);
  const pauseLayer = h(
    'div',
    { class: 'pause-layer', hidden: true },
    h('div', { class: 'pause-plate' }, 'PAUSE'),
    panel,
  );
  const focus = new Focus(panel);
  focus.hover();

  const el = h('div', { class: 'match-screen' }, countdown, finale, clock, pauseLayer);

  let shown: string | null = null;
  let paused = false;
  let finaleAt = -1;
  let unsubscribe = () => {};

  /** The tip from the saved bindings, with the gamepad's buttons only while a pad is plugged in or playing. */
  function showTip(): void {
    const pad =
      padSlots().some((p) => p !== null) ||
      match.controllers.some((c) => c.kind === 'human' && c.device !== null && padIndex(c.device) >= 0);
    const prompts = pausePrompts(flow.settings.keyboard[0], pad ? flow.settings.gamepad : null);
    tip.replaceChildren(
      h('span', null, h('b', null, '↑↓'), ' Move'),
      h('span', null, h('b', null, prompts.select), ' Select'),
      h('span', null, h('b', null, prompts.resume), ' Resume'),
    );
  }

  function pause(): void {
    if (paused || session.phase === 'over') return;
    paused = true;
    game.loop.stop();
    game.keyboard.clear();
    showTip();
    pauseLayer.hidden = false;
    focus.set(items[0]!);
    audio.ui('select');
  }

  function resume(): void {
    if (!paused) return;
    paused = false;
    applyLiveSettings(game.state, flow.settings);
    game.keyboard.clear();
    game.loop.start();
    pauseLayer.hidden = true;
    audio.ui('back');
  }

  function returnFromOverlay(act: 'controls' | 'settings'): void {
    if (!paused) return;
    showTip();
    pauseLayer.hidden = false;
    focus.set(itemByAction[act]);
  }

  function openSubScreen(act: 'controls' | 'settings', route: 'controls' | 'options', title?: string): void {
    if (!paused) return;
    pauseLayer.hidden = true;
    if (!flow.openOverlay?.(route, () => returnFromOverlay(act), title)) {
      pauseLayer.hidden = false;
    }
  }

  function pauseAction(act: PauseAction): void {
    if (act === 'resume') resume();
    else if (act === 'controls') openSubScreen('controls', 'controls');
    else if (act === 'settings') openSubScreen('settings', 'options', 'Settings');
    else if (act === 'restart') {
      restartSeed = seed;
      flow.go('match');
    } else flow.go('css');
  }

  function toResults(): void {
    if (!session.result) return;
    flow.lastMatch = { result: session.result, setup };
    flow.go('results');
  }

  return {
    el,
    enter() {
      game.newMatch(match.config);
      game.renderer.prepareWarmup(match.config.ports);
      game.renderer.matchHud.cpus = new Set(
        match.controllers.flatMap((c, port) => (c.kind === 'cpu' ? [port] : [])),
      );
      game.inputSource = () => {
        const pads = padSlots();
        return session.inputs(game.state, (device) => readDevice(device, game.keyboard, pads, flow.settings));
      };
      unsubscribe = game.onEvents((_, state) => {
        session.observe(state);
        if (session.phase === 'over' && state.frame >= session.overFrame + FREEZE_AFTER) {
          game.manual = true;
        }
      });
      game.manual = false;
      game.loop.start();
      audio.music(match.config.stage);
    },
    leave() {
      unsubscribe();
      game.loop.stop();
      game.renderer.stopWarmup();
      game.inputSource = null;
      game.manual = false;
      game.renderer.matchHud.cpus = new Set();
    },
    input(e: MenuEvent) {
      if (paused) {
        if (isDirection(e.action)) focus.move(e.action);
        else if (e.action === 'confirm') focus.current?.click();
        else if (e.action === 'start' || e.action === 'back') resume();
        return;
      }
      if (e.action === 'start' || (e.device === 'keys' && e.action === 'back')) pause();
    },
    update(now) {
      const state = game.state;
      if (!paused) {
        if (session.phase === 'countdown' && state.frame < COUNTDOWN_FRAMES) game.renderer.stepWarmup(4);
        else game.renderer.stopWarmup();
      }
      const callout = session.phase === 'over' ? null : countdownCallout(state.frame);
      const label = callout?.label ?? null;
      if (label !== shown) {
        shown = label;
        countdown.replaceChildren(
          ...(label ? [svg(calloutSvg(label, label === 'GO!' ? 'count' : 'steel'), 'callout')] : []),
        );
        countdown.dataset.label = label ?? '';
        if (label) audio.announce(ANNOUNCE[label]);
      }
      const art = countdown.firstElementChild as SVGSVGElement | null;
      if (callout && art) {
        const pose = calloutPose(callout);
        art.style.transform = pose.transform;
        art.style.opacity = String(pose.opacity);
      }
      const left = session.timeLeft(state);
      if (left !== null) {
        // Write the text only when it changes: a write every frame (7:00.00 all through the countdown and the pause
        // menu) forces a layout and a repaint each frame.
        const t = formatClock(left);
        if (clockMain.textContent !== t.main) clockMain.textContent = t.main;
        if (clockCs.textContent !== t.hundredths) clockCs.textContent = t.hundredths;
        clock.classList.toggle('is-low', left <= 10 * 60);
      }
      if (session.phase === 'over' && finaleAt < 0) {
        finaleAt = now;
        finale.replaceChildren(
          h('div', { class: 'finale-streaks' }),
          svg(
            calloutSvg(
              session.reason === 'time' ? 'TIME!' : 'GAME!',
              session.reason === 'time' ? 'time' : 'game',
            ),
            'callout',
          ),
        );
        audio.announce(session.reason === 'time' ? 'time' : 'game');
      }
      if (finaleAt >= 0 && now - finaleAt >= RESULTS_AFTER_MS) toResults();
    },
  };
}
