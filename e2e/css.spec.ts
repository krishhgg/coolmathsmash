import { expect, test, type Locator, type Page } from '@playwright/test';

/** Tile names and player panels the Ready to fight banner overlaps (KRI-44: it used to hide the second row). */
const underBanner = (page: Page) =>
  page.evaluate(() => {
    const r = document.querySelector('.css-ready')!.getBoundingClientRect();
    return [...document.querySelectorAll('.css-tile-name, .css-panel')]
      .filter((n) => {
        const b = n.getBoundingClientRect();
        return b.left < r.right && r.left < b.right && b.top < r.bottom && r.top < b.bottom;
      })
      .map((n) => n.textContent);
  });

const plates = (page: Page) => page.locator('.css-plate-label');

test('character select: pick, join a second keyboard as P2, add and remove a CPU', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('.main-menu')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.css-screen')).toBeVisible();
  await expect(page.locator('.css-panel')).toHaveCount(2);
  await expect(page.locator('.css-ready')).toBeHidden();

  const firstTile = (await page.locator('.css-tile-name').first().textContent())!;
  await page.keyboard.press('KeyF');
  await expect(page.locator('.css-panel').first().locator('.css-name')).toHaveText(firstTile);
  await expect(page.locator('.css-ready')).toBeVisible();
  expect(await underBanner(page)).toEqual([]);

  // The second human takes P2 ahead of the CPU, which moves to the third panel with its level.
  await page.locator('[data-key="panel:1:up"]').click();
  await page.keyboard.press('KeyJ');
  await expect(page.locator('.css-panel')).toHaveCount(3);
  await expect(plates(page)).toHaveText(['P1', 'P2', 'CPU']);
  await expect(page.locator('.css-panel').nth(1)).toContainText('Keyboard 2');
  await expect(page.locator('.css-panel').nth(2).locator('.css-level-value')).toHaveText('4');
  await expect(page.locator('.css-hand > span')).toHaveText(['P1', 'P2']);
  await expect(page.locator('.css-ready')).toBeHidden();

  await page.keyboard.press('KeyG');
  await expect(page.locator('.css-panel').first().locator('.css-name')).toHaveText('Choose');

  await page.locator('.css-add').click();
  await expect(page.locator('.css-panel')).toHaveCount(4);
  await expect(page.locator('.css-add')).toHaveCount(0);
  await page.locator('.css-panel').nth(3).locator('.css-remove').click();
  await expect(page.locator('.css-panel')).toHaveCount(3);

  await page.keyboard.press('Escape');
  await expect(page.locator('.main-menu')).toBeVisible();
  expect(errors).toEqual([]);
});

/** What a path is filled with: its colour, or its gradient's colours, because each icon has its own gradient ids. */
const paintOf = (path: Locator) =>
  path.evaluate((p) => {
    const fill = p.getAttribute('fill')!;
    const id = /^url\(#(.+)\)$/.exec(fill)?.[1];
    if (!id) return fill;
    return [...document.getElementById(id)!.children]
      .map((stop) => stop.getAttribute('stop-color'))
      .join(' ');
  });

test('Fireboy shows the chosen colour and fits above his name in every panel size', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('.main-menu')).toBeVisible();
  await page.keyboard.press('Enter');
  const tile = page.locator('[data-key="tile:fireboy"]');
  await tile.click();
  const panel = page.locator('.css-panel').first();
  const flame = panel.locator('.css-panel-portrait path').first();
  const red = await paintOf(flame);
  expect(red).toMatch(/^#[0-9a-f]{6}( #[0-9a-f]{6})*$/);
  await page.locator('[data-key="panel:0:next"]').click();
  await expect.poll(() => paintOf(flame)).not.toBe(red);
  await expect.poll(() => paintOf(tile.locator('path').first())).toBe(red);
  for (const count of [2, 3, 4]) {
    if (count > 2) await page.locator('.css-add').click();
    await expect(page.locator('.css-panel')).toHaveCount(count);
    const fits = await panel.evaluate((p) => {
      const head = p.querySelector('.css-panel-portrait svg')!.getBoundingClientRect();
      return (
        head.top >= p.getBoundingClientRect().top &&
        head.bottom <= p.querySelector('.css-name')!.getBoundingClientRect().top
      );
    });
    expect(fits, `${count} players`).toBe(true);
  }
});

test('every fighter portrait fits clear of names, buttons and costumes in 2, 3 and 4 player cards', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('.main-menu')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.css-screen')).toBeVisible();
  await page.evaluate(() => {
    for (const a of document.getAnimations()) a.finish();
  });

  const fighterKeys = await page
    .locator('.css-tile:not(.is-locked)')
    .evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.key!).filter((k) => k !== 'tile:random'));
  expect(fighterKeys.length).toBeGreaterThanOrEqual(12);

  const panel = page.locator('.css-panel').first();
  for (const count of [2, 3, 4]) {
    if (count > 2) await page.locator('.css-add').click();
    await expect(page.locator('.css-panel')).toHaveCount(count);
    for (const key of fighterKeys) {
      await page.locator(`[data-key="${key}"]`).click();
      const issue = await panel.evaluate((p) => {
        const pr = p.getBoundingClientRect();
        const svg = p.querySelector<SVGSVGElement>('.css-panel-portrait svg')!;
        const bb = svg.getBBox();
        const ctm = svg.getScreenCTM()!;
        const toScreen = (x: number, y: number) => {
          const pt = svg.createSVGPoint();
          pt.x = x;
          pt.y = y;
          return pt.matrixTransform(ctm);
        };
        const tl = toScreen(bb.x, bb.y);
        const br = toScreen(bb.x + bb.width, bb.y + bb.height);
        const drawn = { left: tl.x, top: tl.y, right: br.x, bottom: br.y };
        const tol = 0.5;
        if (drawn.left < pr.left - tol || drawn.top < pr.top - tol) return 'clipped at top-left';
        if (drawn.right > pr.right + tol || drawn.bottom > pr.bottom + tol) return 'clipped at bottom-right';
        for (const sel of [
          '.css-name',
          '.css-plate',
          '.css-type',
          '.css-remove',
          '.css-device',
          '.css-costumes',
        ]) {
          const el = p.querySelector(sel);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          if (
            drawn.left < r.right - tol &&
            r.left < drawn.right - tol &&
            drawn.top < r.bottom - tol &&
            r.top < drawn.bottom - tol
          )
            return `overlaps ${sel}`;
        }
        return null;
      });
      expect(issue, `${key} in ${count}P`).toBeNull();
      const nameClip = await panel.evaluate((p) => {
        const pr = p.getBoundingClientRect();
        const name = p.querySelector<HTMLElement>('.css-name')!;
        const range = document.createRange();
        range.selectNodeContents(name);
        const tr = range.getBoundingClientRect();
        const strokeHalf = parseFloat(getComputedStyle(name).webkitTextStrokeWidth) / 2 || 4.5;
        if (tr.left - strokeHalf < pr.left || tr.right + strokeHalf > pr.right)
          return `text "${name.textContent}" [${(tr.left - pr.left).toFixed(1)}..${(tr.right - pr.left).toFixed(1)}] clips panel [0..${pr.width.toFixed(1)}]`;
        if (name.scrollWidth > name.clientWidth + 1)
          return `text "${name.textContent}" overflows box (${name.scrollWidth} > ${name.clientWidth})`;
        return null;
      });
      expect(nameClip, `${key} name in ${count}P`).toBeNull();
    }
    // Check a CPU panel with a picked fighter and its hovered Choose for CPU hint as well.
    await page.locator('[data-key="panel:1:token"]').click();
    await page.locator('[data-key="tile:snailbob"]').click();
    const cpuPanel = page.locator('.css-panel').nth(1);
    await cpuPanel.locator('[data-key="panel:1:token"]').hover();
    const cpuIssue = await cpuPanel.evaluate((p) => {
      const pr = p.getBoundingClientRect();
      const svg = p.querySelector<SVGSVGElement>('.css-panel-portrait svg')!;
      const bb = svg.getBBox();
      const ctm = svg.getScreenCTM()!;
      const toScreen = (x: number, y: number) => {
        const pt = svg.createSVGPoint();
        pt.x = x;
        pt.y = y;
        return pt.matrixTransform(ctm);
      };
      const tl = toScreen(bb.x, bb.y);
      const br = toScreen(bb.x + bb.width, bb.y + bb.height);
      const drawn = { left: tl.x, top: tl.y, right: br.x, bottom: br.y };
      const tol = 0.5;
      if (drawn.left < pr.left - tol || drawn.top < pr.top - tol) return 'clipped at top-left';
      if (drawn.right > pr.right + tol || drawn.bottom > pr.bottom + tol) return 'clipped at bottom-right';
      for (const sel of [
        '.css-name',
        '.css-plate',
        '.css-type',
        '.css-remove',
        '.css-level',
        '.css-costumes',
        '.css-token-hint',
      ]) {
        const el = p.querySelector(sel);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (
          drawn.left < r.right - tol &&
          r.left < drawn.right - tol &&
          drawn.top < r.bottom - tol &&
          r.top < drawn.bottom - tol
        )
          return `overlaps ${sel}`;
      }
      const hint = p.querySelector('.css-token-hint');
      if (!hint || getComputedStyle(hint).opacity !== '1') return 'hint not visible on hover';
      const hr = hint.getBoundingClientRect();
      for (const sel of ['.css-level', '.css-costumes', '.css-name', '.css-plate']) {
        const el = p.querySelector(sel);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (
          hr.left < r.right - tol &&
          r.left < hr.right - tol &&
          hr.top < r.bottom - tol &&
          r.top < hr.bottom - tol
        )
          return `hint overlaps ${sel}`;
      }
      return null;
    });
    expect(cpuIssue, `CPU snailbob in ${count}P`).toBeNull();
  }
});

test('results card portraits are not clipped inside their frames', async ({ page }) => {
  for (const preset of ['cards-2p', 'cards-4p']) {
    await page.goto(`/lab.html?scene=menu&screen=results&preset=${preset}`);
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await expect(page.locator('.result-card').first()).toBeVisible();
    await page.evaluate(() => {
      for (const a of document.getAnimations()) a.finish();
    });
    const clipped = await page.locator('.card-art').evaluateAll((arts) =>
      arts.flatMap((art) => {
        const fighter = (art as HTMLElement).dataset.fighter ?? '';
        const ar = art.getBoundingClientRect();
        const svg = art.querySelector<SVGSVGElement>('svg')!;
        const bb = svg.getBBox();
        const ctm = svg.getScreenCTM()!;
        const toScreen = (x: number, y: number) => {
          const pt = svg.createSVGPoint();
          pt.x = x;
          pt.y = y;
          return pt.matrixTransform(ctm);
        };
        const tl = toScreen(bb.x, bb.y);
        const br = toScreen(bb.x + bb.width, bb.y + bb.height);
        const tol = 0.5;
        const ok =
          tl.x >= ar.left - tol && tl.y >= ar.top - tol && br.x <= ar.right + tol && br.y <= ar.bottom + tol;
        return ok
          ? []
          : [`${fighter} (top=${(tl.y - ar.top).toFixed(1)}, bottom=${(ar.bottom - br.y).toFixed(1)})`];
      }),
    );
    expect(clipped, preset).toEqual([]);
  }
});

test('every portrait gradient url(#...) resolves to a gradient inside that same SVG', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('.main-menu')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.css-screen')).toBeVisible();

  // Fill all 4 player panels alongside all 12 roster tiles, picking gradient fighters (including a mirror).
  await page.locator('[data-key="tile:redball"]').click();
  await page.locator('.css-add').click();
  await page.locator('.css-add').click();
  await expect(page.locator('.css-panel')).toHaveCount(4);
  await page.locator('[data-key="panel:1:token"]').click();
  await page.locator('[data-key="tile:fluffy"]').click();
  await page.locator('[data-key="panel:2:token"]').click();
  await page.locator('[data-key="tile:snailbob"]').click();
  await page.locator('[data-key="panel:3:token"]').click();
  await page.locator('[data-key="tile:redball"]').click();

  const checkScreen = () =>
    page.evaluate(() => {
      const svgs = [
        ...document.querySelectorAll<SVGSVGElement>(
          '.css-tile-art svg, .css-panel-portrait svg, .winner-art svg, .runner-art svg, .card-art svg, .winner-place svg, .runner-place svg, .card-place svg',
        ),
      ];
      const issues: string[] = [];
      const seenIds = new Set<string>();
      let refCount = 0;
      for (const svg of svgs) {
        for (const grad of svg.querySelectorAll('linearGradient[id], radialGradient[id]')) {
          const id = grad.getAttribute('id')!;
          if (seenIds.has(id)) issues.push(`duplicate gradient id #${id}`);
          seenIds.add(id);
        }
        for (const el of svg.querySelectorAll('*')) {
          for (const attr of Array.from(el.attributes)) {
            for (const m of attr.value.matchAll(/\burl\(\s*["']?#([^)"'\s]+)["']?\s*\)/g)) {
              refCount++;
              const id = m[1]!;
              const target = document.getElementById(id);
              if (!target) {
                issues.push(`missing target for url(#${id})`);
              } else if (!svg.contains(target)) {
                issues.push(`url(#${id}) resolved outside its own SVG`);
              } else if (!/^(linear|radial)gradient$/i.test(target.tagName)) {
                issues.push(`url(#${id}) resolved to <${target.tagName}> instead of a gradient`);
              }
            }
          }
        }
      }
      return { svgs: svgs.length, refCount, issues };
    });

  const cssCheck = await checkScreen();
  expect(cssCheck.svgs).toBe(16);
  expect(cssCheck.refCount).toBeGreaterThanOrEqual(7);
  expect(cssCheck.issues).toEqual([]);

  // Also check the results cards view (which keeps a blurred winner clone in the DOM).
  await page.goto('/lab.html?scene=menu&screen=results&preset=cards-4p');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(page.locator('.result-card')).toHaveCount(4);
  const resCheck = await checkScreen();
  expect(resCheck.refCount).toBeGreaterThan(0);
  expect(resCheck.issues).toEqual([]);
});

test('special/B backs out: first undoes a pick, then leaves for the main menu', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('.main-menu')).toBeVisible();
  await page.keyboard.press('KeyD');
  await expect(page.locator('.tile-controls')).toHaveClass(/is-focus/);
  await page.keyboard.press('KeyA');
  await expect(page.locator('.menu-tile.is-focus')).toContainText('Smash');
  await page.keyboard.press('Enter');
  await expect(page.locator('.css-screen')).toBeVisible();
  await page.keyboard.press('KeyF');
  await expect(page.locator('.css-ready')).toBeVisible();
  await page.keyboard.press('KeyG');
  await expect(page.locator('.css-ready')).toBeHidden();
  await expect(page.locator('.css-screen')).toBeVisible();
  await page.keyboard.press('KeyG');
  await expect(page.locator('.main-menu')).toBeVisible();
});

test('the planned roster fills the grid; locked fighters cannot be picked', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('.main-menu')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.css-screen')).toBeVisible();
  await expect(page.locator('.css-tile-name').first()).toHaveText('Papa Louie');
  await expect(page.locator('.css-tile-name').last()).toHaveText('Random');

  const name = page.locator('.css-panel').first().locator('.css-name');
  const locked = page.locator('.css-tile.is-locked');
  if ((await locked.count()) > 0) {
    await locked.first().click();
    await expect(name).toHaveText('Choose');
    await expect(page.locator('.css-ready')).toBeHidden();
  }

  const open = page.locator('.css-tile:not(.is-locked)').nth(1);
  const openName = (await open.locator('.css-tile-name').textContent())!;
  await open.click();
  await expect(name).toHaveText(openName);
  await expect(page.locator('.css-ready')).toBeVisible();
  expect(await underBanner(page)).toEqual([]);
  await page.locator('.css-ready').click();
  await expect(page.locator('.ss-screen')).toBeVisible();
});

test('a gamepad that presses A joins as P2, ahead of the CPU', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('.main-menu')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.css-screen')).toBeVisible();
  await expect(plates(page)).toHaveText(['P1', 'CPU']);

  await page.evaluate(() => {
    const pad = {
      id: 'Test pad',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({
        pressed: i === 0,
        touched: false,
        value: +(i === 0),
      })),
    };
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  await expect(plates(page)).toHaveText(['P1', 'P2', 'CPU']);
  await expect(page.locator('.css-panel').nth(1)).toContainText('Gamepad 1');
});

test('mouse edits any player panel while P2 keys still cannot edit P1', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Enter');
  await expect(page.locator('.main-menu')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.css-screen')).toBeVisible();

  // Join P2 on Keyboard 2, and pick fighters for both players so costume arrows show.
  await page.locator('[data-key="tile:fireboy"]').click();
  await page.keyboard.press('KeyJ');
  await expect(plates(page)).toHaveText(['P1', 'P2', 'CPU']);
  await expect(page.locator('[data-key="panel:1:device"]')).toContainText('Keyboard 2');
  await page.keyboard.press('KeyJ');
  await expect(page.locator('.css-panel').nth(1).locator('.css-name')).toHaveText('Papa Louie');

  const activeSwatch = (panelIndex: number) =>
    page
      .locator('.css-panel')
      .nth(panelIndex)
      .locator('.css-swatch')
      .evaluateAll((els) => els.findIndex((el) => el.classList.contains('is-on')));

  // Real mouse clicks on P2's costume arrows cycle P2's costume.
  const p2Swatch0 = await activeSwatch(1);
  await page.locator('[data-key="panel:1:next"]').click();
  const p2Swatch1 = await activeSwatch(1);
  expect(p2Swatch1).not.toBe(p2Swatch0);
  await page.locator('[data-key="panel:1:prev"]').click();
  expect(await activeSwatch(1)).toBe(p2Swatch0);

  // Real mouse clicks on P2's device pill cycle P2's device and return to Keyboard 2.
  await page.locator('[data-key="panel:1:device"]').click();
  await expect(page.locator('[data-key="panel:1:device"]')).toContainText('Gamepad 1');
  for (let i = 0; i < 6; i++) {
    if (((await page.locator('[data-key="panel:1:device"]').textContent()) ?? '').includes('Keyboard 2'))
      break;
    await page.locator('[data-key="panel:1:device"]').click();
  }
  await expect(page.locator('[data-key="panel:1:device"]')).toContainText('Keyboard 2');

  // P2's own keys still cannot edit P1's panel controls (move P2's hand cursor onto P1's panel and press J).
  const p1Before = {
    plates: await plates(page).allTextContents(),
    device: await page.locator('[data-key="panel:0:device"]').textContent(),
    swatch: await activeSwatch(0),
    type: await page.locator('[data-key="panel:0:type"]').textContent(),
  };
  // Move P2's hand across P1's panel controls, waiting two animation frames per key so App.tick drains each press.
  const tick = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
  const hitP1Controls = new Set<string>();
  for (const key of [
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowRight',
    'ArrowUp',
    'ArrowUp',
    'ArrowLeft',
  ]) {
    await page.keyboard.press(key);
    await tick();
    const pointed = await page
      .locator('.css-panel')
      .first()
      .locator('[data-key^="panel:0:"].is-pointed')
      .evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.key!));
    if (pointed.length > 0) {
      for (const k of pointed) hitP1Controls.add(k);
      await page.keyboard.press('KeyJ');
      await tick();
    }
  }
  expect([...hitP1Controls].sort()).toEqual([
    'panel:0:device',
    'panel:0:next',
    'panel:0:prev',
    'panel:0:remove',
    'panel:0:type',
  ]);
  expect(await plates(page).allTextContents()).toEqual(p1Before.plates);
  expect(await page.locator('[data-key="panel:0:device"]').textContent()).toBe(p1Before.device);
  expect(await activeSwatch(0)).toBe(p1Before.swatch);
  expect(await page.locator('[data-key="panel:0:type"]').textContent()).toBe(p1Before.type);

  // Real mouse clicks on P2's Player toggle convert P2 to CPU and back to Player.
  await page.locator('[data-key="panel:1:type"]').click();
  await expect(plates(page)).toHaveText(['P1', 'CPU', 'CPU']);
  await page.locator('[data-key="panel:1:type"]').click();
  await expect(plates(page)).toHaveText(['P1', 'P2', 'CPU']);

  // Real mouse click on P2's X button removes P2.
  await page.locator('[data-key="panel:1:remove"]').click();
  await expect(page.locator('.css-panel')).toHaveCount(2);
  await expect(plates(page)).toHaveText(['P1', 'CPU']);

  // Re-join P2 and confirm P1's panel controls still respond to real mouse clicks too.
  await page.keyboard.press('KeyJ');
  await expect(plates(page)).toHaveText(['P1', 'P2', 'CPU']);
  const p1Swatch0 = await activeSwatch(0);
  await page.locator('[data-key="panel:0:next"]').click();
  expect(await activeSwatch(0)).not.toBe(p1Swatch0);
  await page.locator('[data-key="panel:0:prev"]').click();
  expect(await activeSwatch(0)).toBe(p1Swatch0);
  await page.locator('[data-key="panel:0:device"]').click();
  await expect(page.locator('[data-key="panel:0:device"]')).toContainText('Gamepad 1');
  await page.locator('[data-key="panel:0:type"]').click();
  await expect(plates(page)).toHaveText(['P1', 'CPU', 'CPU']);
  await page.locator('[data-key="panel:0:remove"]').click();
  await expect(plates(page)).toHaveText(['CPU', 'CPU']);
});
