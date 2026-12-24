import { expect, test, type Page } from '@playwright/test';
import { Btn } from '../src/input/types';

/** Menu input is read once per animation frame, so wait two frames after a key press. */
const nextFrame = (page: Page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

const pressMenu = async (page: Page, code: string) => {
  await page.keyboard.press(code);
  await nextFrame(page);
};

const holdAtGo = (page: Page) =>
  page.evaluate(() => {
    const h = window.__smash!;
    h.setManual(true);
    h.step(Math.max(0, 180 - h.frame()));
  });

const waitSimFrames = async (page: Page, delta: number) => {
  const start = await page.evaluate(() => window.__smash!.frame());
  await expect
    .poll(() => page.evaluate(() => window.__smash!.frame()), { timeout: 30_000 })
    .toBeGreaterThanOrEqual(start + delta);
};

async function startTwoPlayerMatch(page: Page): Promise<void> {
  await page.goto('/?debug&quality=lite');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await pressMenu(page, 'Enter');
  await expect(page.locator('.main-menu')).toBeVisible();
  await pressMenu(page, 'Enter');
  await expect(page.locator('.css-screen')).toBeVisible();
  await page.locator('[data-key="tile:fireboy"]').click();
  // Switch slot 2 from CPU to Keyboard 2 (P2) and pick a fighter with P2's Attack key (J).
  await page.locator('[data-key="panel:1:type"]').click();
  await pressMenu(page, 'KeyJ');
  await expect(page.locator('.css-ready')).toBeVisible();
  await pressMenu(page, 'Enter');
  await expect(page.locator('.ss-screen')).toBeVisible();
  await page.locator('.ss-tile[data-stage="battlefield"]').click();
  await expect(page.locator('.match-screen')).toBeVisible({ timeout: 30_000 });
  await holdAtGo(page);
  // Advance a short beat past GO! so the match clock is actively running below 7:00.
  await page.evaluate(() => window.__smash!.step(90));
  await page.evaluate(() => window.__smash!.setManual(false));
  await waitSimFrames(page, 2);
}

async function openPause(page: Page): Promise<void> {
  await page.keyboard.down('Escape');
  await expect(page.locator('.pause-layer')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('Escape');
  await nextFrame(page);
}

test('pause menu opens Controls and Settings over a frozen match via keyboard, gamepad and mouse with unchanged hash', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await startTwoPlayerMatch(page);
  await openPause(page);

  await expect(page.locator('.pause-item')).toHaveText(['Resume', 'Controls', 'Settings', 'Restart', 'Quit']);
  await expect(page.locator('.pause-item.is-focus')).toHaveText('Resume');

  const hashAtPause = await page.evaluate(() => window.__smash!.hash());
  const frameAtPause = await page.evaluate(() => window.__smash!.frame());
  const clockAtPause = (await page.locator('.match-clock').textContent())?.trim();

  // Keyboard: navigate to Controls, open it, test Escape cancelling capture, rebind Attack, return to pause.
  await pressMenu(page, 'ArrowDown');
  await expect(page.locator('.pause-item.is-focus')).toHaveText('Controls');
  await pressMenu(page, 'KeyF');
  await expect(page.locator('.controls-screen.is-overlay')).toBeVisible();
  await expect(page.locator('.pause-layer')).toBeHidden();
  await expect(page.locator('.match-screen')).toHaveCount(1);

  const attackRow = page.locator('.ctl-row[data-key="attack"]');
  await attackRow.click();
  await expect(attackRow).toHaveClass(/is-capturing/);
  // Escape while capturing cancels capture and leaves the Controls screen open.
  await pressMenu(page, 'Escape');
  await expect(attackRow).not.toHaveClass(/is-capturing/);
  await expect(attackRow.locator('.chip')).toHaveText(['F']);
  await expect(page.locator('.controls-screen')).toBeVisible();
  await expect(page.locator('.pause-layer')).toBeHidden();

  // Rebind Attack to Q, then press Escape to return to pause with focus on Controls.
  await attackRow.click();
  await expect(attackRow).toHaveClass(/is-capturing/);
  await pressMenu(page, 'KeyQ');
  await expect(attackRow.locator('.chip')).toHaveText(['Q']);
  await pressMenu(page, 'Escape');
  await expect(page.locator('.controls-screen')).toHaveCount(0);
  await expect(page.locator('.pause-layer')).toBeVisible();
  await expect(page.locator('.pause-item.is-focus')).toHaveText('Controls');
  await expect(page.locator('.pause-tip span')).toHaveText(['↑↓ Move', 'Q Select', 'Esc Resume']);

  // Mouse: click Settings, adjust Music volume, click Back tab to return with focus on Settings.
  await page.locator('.pause-item[data-act="settings"]').click();
  await expect(page.locator('.options-screen.is-overlay')).toBeVisible();
  await expect(page.locator('.options-screen .header-plate')).toHaveText('Settings');
  await expect(page.locator('.pause-layer')).toBeHidden();
  await page.locator('.opt-row[data-option="music"]').hover();
  await pressMenu(page, 'ArrowLeft');
  await expect(page.locator('.opt-row[data-option="music"]')).toContainText('60%');
  await page.locator('.options-screen .back-tab').click();
  await expect(page.locator('.options-screen')).toHaveCount(0);
  await expect(page.locator('.pause-layer')).toBeVisible();
  await expect(page.locator('.pause-item.is-focus')).toHaveText('Settings');

  // Gamepad: fake standard pad opens both Controls and Settings with A and returns with B.
  await page.evaluate(() => {
    const pad = {
      id: 'Test pad',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    (window as unknown as { testPad: typeof pad }).testPad = pad;
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  const tapPad = async (button: number) => {
    await page.evaluate((b) => {
      const btn = (window as unknown as { testPad: { buttons: { pressed: boolean; value: number }[] } })
        .testPad.buttons[b]!;
      btn.pressed = true;
      btn.value = 1;
    }, button);
    await nextFrame(page);
    await page.evaluate((b) => {
      const btn = (window as unknown as { testPad: { buttons: { pressed: boolean; value: number }[] } })
        .testPad.buttons[b]!;
      btn.pressed = false;
      btn.value = 0;
    }, button);
    await nextFrame(page);
  };

  // Focus is on Settings: press A (0) to open Settings, then B (1) to return to pause with Settings focused.
  await tapPad(0);
  await expect(page.locator('.options-screen.is-overlay')).toBeVisible();
  await tapPad(1);
  await expect(page.locator('.options-screen')).toHaveCount(0);
  await expect(page.locator('.pause-layer')).toBeVisible();
  await expect(page.locator('.pause-item.is-focus')).toHaveText('Settings');

  // D-pad Up (12) moves to Controls; A opens Controls, B returns with Controls focused.
  await tapPad(12);
  await expect(page.locator('.pause-item.is-focus')).toHaveText('Controls');
  await tapPad(0);
  await expect(page.locator('.controls-screen.is-overlay')).toBeVisible();
  await tapPad(1);
  await expect(page.locator('.controls-screen')).toHaveCount(0);
  await expect(page.locator('.pause-layer')).toBeVisible();
  await expect(page.locator('.pause-item.is-focus')).toHaveText('Controls');

  // Freeze stepping right before resuming so we can verify the exact match hash and clock on resume.
  await page.evaluate(() => window.__smash!.setManual(true));
  await tapPad(1);
  await expect(page.locator('.pause-layer')).toBeHidden();
  expect(await page.evaluate(() => window.__smash!.hash())).toBe(hashAtPause);
  expect(await page.evaluate(() => window.__smash!.frame())).toBe(frameAtPause);
  expect((await page.locator('.match-clock').textContent())?.trim()).toBe(clockAtPause);

  // Unfreeze and confirm the match continues from that exact frame.
  await page.evaluate(() => window.__smash!.setManual(false));
  await waitSimFrames(page, 2);
  expect(errors).toEqual([]);
});

test('volume change updates the live audio bus, rebound keys and tap jump apply on resume, and all three persist after reload', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // Record every GainNode created by AudioContext and its last setTargetAtTime target (music bus is index 2).
  await page.addInitScript(() => {
    const gains: { node: GainNode; target: number }[] = [];
    const desc = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'createGain');
    const origCreateGain = desc?.value as (this: BaseAudioContext) => GainNode;
    BaseAudioContext.prototype.createGain = function (this: BaseAudioContext) {
      const node = origCreateGain.call(this);
      const entry = { node, target: node.gain.value };
      const origTarget = node.gain.setTargetAtTime.bind(node.gain);
      node.gain.setTargetAtTime = (target: number, startTime: number, timeConstant: number) => {
        entry.target = target;
        return origTarget(target, startTime, timeConstant);
      };
      gains.push(entry);
      return node;
    };
    (window as unknown as { __audioGains: typeof gains }).__audioGains = gains;
  });

  const musicBusGain = () =>
    page.evaluate(() => {
      const entry = (window as unknown as { __audioGains: { node: GainNode; target: number }[] })
        .__audioGains[2];
      return entry ? { value: entry.node.gain.value, target: entry.target } : null;
    });

  await startTwoPlayerMatch(page);

  // AudioEngine creates [master, duckNode, music, sfx, voice]. Default music gain = 0.8^2 * 0.7^2 = 0.3136.
  const initialGain = await musicBusGain();
  expect(initialGain).not.toBeNull();
  expect(initialGain!.value).toBeCloseTo(0.8 ** 2 * 0.7 ** 2, 4);

  await openPause(page);

  // Open Settings: lower music from 70% to 40%, test Mute on/off, and toggle Tap jump Off.
  await page.locator('.pause-item[data-act="settings"]').click();
  await expect(page.locator('.options-screen.is-overlay')).toBeVisible();
  await page.locator('.opt-row[data-option="music"]').hover();
  for (let i = 0; i < 3; i++) await pressMenu(page, 'ArrowLeft');
  await expect(page.locator('.opt-row[data-option="music"]')).toContainText('40%');

  const loweredExpected = 0.8 ** 2 * 0.4 ** 2;
  await expect.poll(async () => (await musicBusGain())!.target).toBeCloseTo(loweredExpected, 4);
  await expect.poll(async () => (await musicBusGain())!.value).toBeCloseTo(loweredExpected, 2);

  await page.locator('.opt-row[data-option="muted"]').click();
  await expect(page.locator('.opt-row[data-option="muted"]')).toContainText('On');
  await expect.poll(async () => (await musicBusGain())!.target).toBe(0);
  await expect.poll(async () => (await musicBusGain())!.value).toBeCloseTo(0, 2);

  await page.locator('.opt-row[data-option="muted"]').click();
  await expect(page.locator('.opt-row[data-option="muted"]')).toContainText('Off');
  await expect.poll(async () => (await musicBusGain())!.target).toBeCloseTo(loweredExpected, 4);

  await page.locator('.opt-row[data-option="tapJump"]').click();
  await expect(page.locator('.opt-row[data-option="tapJump"]')).toContainText('Off');
  await pressMenu(page, 'Escape');
  await expect(page.locator('.pause-layer')).toBeVisible();

  // Open Controls: rebind P1 Attack to KeyQ and P2 Attack to KeyM.
  await page.locator('.pause-item[data-act="controls"]').click();
  await expect(page.locator('.controls-screen.is-overlay')).toBeVisible();
  await page.locator('.ctl-row[data-key="attack"]').click();
  await expect(page.locator('.ctl-row[data-key="attack"]')).toHaveClass(/is-capturing/);
  await pressMenu(page, 'KeyQ');
  await expect(page.locator('.ctl-row[data-key="attack"] .chip')).toHaveText(['Q']);

  await page.locator('.ctl-tab[data-tab="kb2"]').click();
  await page.locator('.ctl-row[data-key="attack"]').click();
  await expect(page.locator('.ctl-row[data-key="attack"]')).toHaveClass(/is-capturing/);
  await pressMenu(page, 'KeyM');
  await expect(page.locator('.ctl-row[data-key="attack"] .chip')).toHaveText(['M']);
  await pressMenu(page, 'Escape');
  await expect(page.locator('.pause-layer')).toBeVisible();

  // Resume match.
  await page.locator('.pause-item[data-act="resume"]').click();
  await expect(page.locator('.pause-layer')).toBeHidden();

  // Tap jump is now off for both players: pressing Up does not trigger jump for P1 or P2.
  expect(await page.evaluate(() => window.__smash!.getState().players.map((p) => p.tapJump))).toEqual([
    false,
    false,
  ]);
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ArrowUp');
  await waitSimFrames(page, 6);
  const actionsAfterUp = await page.evaluate(() =>
    window.__smash!.getState().fighters.map((f) => ({ action: f.action, grounded: f.ground !== null })),
  );
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ArrowUp');
  expect(actionsAfterUp).toEqual([
    { action: 'idle', grounded: true },
    { action: 'idle', grounded: true },
  ]);

  // Rebound attack keys work immediately for both P1 (KeyQ) and P2 (KeyM).
  await page.keyboard.down('KeyQ');
  await page.keyboard.down('KeyM');
  await expect
    .poll(
      () =>
        page.evaluate(
          (bit) =>
            window.__smash!.getState().players.map((p) => (p.control.cur.buttons & (bit as number)) !== 0),
          Btn.Attack,
        ),
      { timeout: 15_000 },
    )
    .toEqual([true, true]);
  await page.keyboard.up('KeyQ');
  await page.keyboard.up('KeyM');

  // Reload the page and confirm volume, tap jump, and both rebound keys persist; main menu routes still work.
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await pressMenu(page, 'Enter');
  await expect(page.locator('.main-menu')).toBeVisible();

  await page.locator('.tile-options').click();
  await expect(page.locator('.options-screen')).toBeVisible();
  await expect(page.locator('.options-screen')).not.toHaveClass(/is-overlay/);
  await expect(page.locator('.options-screen .header-plate')).toHaveText('Options');
  await expect(page.locator('.opt-row[data-option="music"]')).toContainText('40%');
  await expect(page.locator('.opt-row[data-option="tapJump"]')).toContainText('Off');
  expect((await musicBusGain())!.value).toBeCloseTo(loweredExpected, 3);
  await pressMenu(page, 'Escape');
  await expect(page.locator('.main-menu')).toBeVisible();

  await page.locator('.tile-controls').click();
  await expect(page.locator('.controls-screen')).toBeVisible();
  await expect(page.locator('.controls-screen')).not.toHaveClass(/is-overlay/);
  await page.locator('.ctl-tab[data-tab="kb1"]').click();
  await expect(page.locator('.ctl-row[data-key="attack"] .chip')).toHaveText(['Q']);
  await page.locator('.ctl-tab[data-tab="kb2"]').click();
  await expect(page.locator('.ctl-row[data-key="attack"] .chip')).toHaveText(['M']);
  await pressMenu(page, 'Escape');
  await expect(page.locator('.main-menu')).toBeVisible();
  expect(errors).toEqual([]);
});

test('ten consecutive pause-overlay round trips leave no duplicate listeners, no stuck keys and one match running', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.addInitScript(() => {
    const counts = { winKeydown: 0, docFullscreen: 0 };
    const origWinAdd = window.addEventListener.bind(window);
    const origWinRem = window.removeEventListener.bind(window);
    window.addEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      opts?: unknown,
    ) => {
      if (type === 'keydown') counts.winKeydown++;
      return origWinAdd(type, listener, opts as AddEventListenerOptions);
    }) as typeof window.addEventListener;
    window.removeEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      opts?: unknown,
    ) => {
      if (type === 'keydown') counts.winKeydown--;
      return origWinRem(type, listener, opts as EventListenerOptions);
    }) as typeof window.removeEventListener;

    const origDocAdd = document.addEventListener.bind(document);
    const origDocRem = document.removeEventListener.bind(document);
    document.addEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      opts?: unknown,
    ) => {
      if (type === 'fullscreenchange') counts.docFullscreen++;
      return origDocAdd(type, listener, opts as AddEventListenerOptions);
    }) as typeof document.addEventListener;
    document.removeEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      opts?: unknown,
    ) => {
      if (type === 'fullscreenchange') counts.docFullscreen--;
      return origDocRem(type, listener, opts as EventListenerOptions);
    }) as typeof document.removeEventListener;

    (window as unknown as { __listenerCounts: typeof counts }).__listenerCounts = counts;
  });

  await startTwoPlayerMatch(page);
  const baseline = await page.evaluate(() => ({
    ...(window as unknown as { __listenerCounts: { winKeydown: number; docFullscreen: number } })
      .__listenerCounts,
  }));

  for (let i = 0; i < 10; i++) {
    await openPause(page);
    if (i % 2 === 0) {
      await page.locator('.pause-item[data-act="controls"]').click();
      await expect(page.locator('.controls-screen.is-overlay')).toBeVisible();
      await pressMenu(page, 'Escape');
      await expect(page.locator('.controls-screen')).toHaveCount(0);
      await expect(page.locator('.pause-item.is-focus')).toHaveText('Controls');
    } else {
      await page.locator('.pause-item[data-act="settings"]').click();
      await expect(page.locator('.options-screen.is-overlay')).toBeVisible();
      await pressMenu(page, 'Escape');
      await expect(page.locator('.options-screen')).toHaveCount(0);
      await expect(page.locator('.pause-item.is-focus')).toHaveText('Settings');
    }
    await page.locator('.pause-item[data-act="resume"]').click();
    await expect(page.locator('.pause-layer')).toBeHidden();
  }

  const after = await page.evaluate(() => ({
    ...(window as unknown as { __listenerCounts: { winKeydown: number; docFullscreen: number } })
      .__listenerCounts,
  }));
  expect(after).toEqual(baseline);
  await expect(page.locator('.match-screen')).toHaveCount(1);
  await expect(page.locator('.controls-screen')).toHaveCount(0);
  await expect(page.locator('.options-screen')).toHaveCount(0);

  // Step real frames with no keys pressed and verify zero stuck keys and one active match progressing.
  const f0 = await page.evaluate(() => window.__smash!.frame());
  await waitSimFrames(page, 4);
  const state = await page.evaluate(() => {
    const s = window.__smash!.getState();
    return {
      frame: s.frame,
      inputs: s.players.map((p) => p.control.cur),
    };
  });
  expect(state.frame).toBeGreaterThan(f0);
  for (const cur of state.inputs) {
    expect(cur).toEqual({ x: 0, y: 0, cx: 0, cy: 0, buttons: 0 });
  }
  expect(errors).toEqual([]);
});

test('pause menu, Settings and Controls fit without clipping at 1280x720 and a small window', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await startTwoPlayerMatch(page);
  await openPause(page);

  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 640, height: 360 },
    { width: 800, height: 480 },
  ]) {
    await page.setViewportSize(viewport);
    await nextFrame(page);
    await nextFrame(page);

    const checkVisibleInside = async (selectors: string[]) => {
      for (const sel of selectors) {
        const box = await page.locator(sel).boundingBox();
        expect(box, `${sel} at ${viewport.width}x${viewport.height}`).not.toBeNull();
        expect(box!.x, `${sel} left`).toBeGreaterThanOrEqual(-1);
        expect(box!.y, `${sel} top`).toBeGreaterThanOrEqual(-1);
        expect(box!.x + box!.width, `${sel} right`).toBeLessThanOrEqual(viewport.width + 1);
        expect(box!.y + box!.height, `${sel} bottom`).toBeLessThanOrEqual(viewport.height + 1);
      }
    };

    await checkVisibleInside(['.pause-plate', '.pause-panel', '.pause-item[data-act="quit"]', '.pause-tip']);

    await page.locator('.pause-item[data-act="settings"]').click();
    await expect(page.locator('.options-screen.is-overlay')).toBeVisible();
    await checkVisibleInside([
      '.options-screen .back-tab',
      '.options-screen .header-plate',
      '.opt-list',
      '.opt-side',
      '.opt-row[data-option="reset"]',
      '.options-screen .footer-hints',
    ]);
    expect(await page.locator('.opt-list').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
    await pressMenu(page, 'Escape');
    await expect(page.locator('.pause-layer')).toBeVisible();

    await page.locator('.pause-item[data-act="controls"]').click();
    await expect(page.locator('.controls-screen.is-overlay')).toBeVisible();
    await checkVisibleInside([
      '.controls-screen .back-tab',
      '.controls-screen .header-plate',
      '.ctl-tabs',
      '.ctl-list',
      '.ctl-side',
      '.ctl-reset',
      '.controls-screen .footer-hints',
    ]);
    expect(await page.locator('.ctl-list').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
    await pressMenu(page, 'Escape');
    await expect(page.locator('.pause-layer')).toBeVisible();
  }
});
