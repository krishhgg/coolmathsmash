import { expect, test } from '@playwright/test';

test('hud scene renders 2 and 4 players and accepts new players', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const players of [2, 4]) {
    await page.goto(`/lab.html?scene=hud&players=${players}`);
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  }
  await page.evaluate(async () => {
    await window.__lab!.call(
      'set',
      [
        { port: 0, name: 'Fireboy', damage: 12.5, stocks: 2, maxStocks: 3, eliminated: false, hitFrame: 10 },
        { port: 1, name: 'Watergirl', damage: 0, stocks: 0, maxStocks: 3, eliminated: true, hitFrame: -1 },
        { port: 2, name: 'Bob', damage: 99, stocks: 7, maxStocks: 8, eliminated: false, hitFrame: -1 },
      ],
      12,
    );
  });
  expect(errors).toEqual([]);
});

test('the match shows the damage HUD, so the hud scenarios capture', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?harness');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const results = await page.evaluate(async () => {
    const s = window.__smash!;
    return [await s.runScenario('hud'), await s.runScenario('hud-hit')];
  });
  for (const r of results) expect(r).toMatchObject({ status: 'captured' });
  expect(errors).toEqual([]);
});

test('an icon whose gradients fade to nothing stays see-through where they do', async ({ page }) => {
  await page.goto('/lab.html?scene=hud&players=2');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  // Two squares side by side: one fades from left to right, the other from its middle to its edge.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs>
<linearGradient id="a" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
<radialGradient id="b" gradientUnits="userSpaceOnUse" cx="150" cy="50" r="50"><stop offset="0" stop-color="#ff0000" stop-opacity="1"/><stop offset="1" stop-color="#ff0000" stop-opacity="0"/></radialGradient></defs>
<path d="M0 0L100 0L100 100L0 100Z" fill="url(#a)" fill-rule="evenodd"/><path d="M100 0L200 0L200 100L100 100Z" fill="url(#b)" fill-rule="evenodd"/></svg>`;
  const alpha = (await page.evaluate(
    (icon) =>
      window.__lab!.call('iconAlpha', icon, 200, [
        [5, 50],
        [50, 50],
        [95, 50],
        [150, 50],
        [175, 50],
        [195, 50],
        [50, 150],
      ]),
    svg,
  )) as number[];
  const [left, half, right, middle, between, edge, empty] = alpha as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  expect(left).toBeGreaterThan(225);
  expect(half).toBeGreaterThan(110);
  expect(half).toBeLessThan(145);
  expect(right).toBeLessThan(30);
  expect(middle).toBeGreaterThan(235);
  expect(between).toBeGreaterThan(110);
  expect(between).toBeLessThan(145);
  expect(edge).toBeLessThan(40);
  expect(empty).toBe(0);
});

test('an icon keeps every piece of a line', async ({ page }) => {
  await page.goto('/lab.html?scene=hud&players=2');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const alpha = await page.evaluate(() =>
    window.__lab!.call(
      'iconAlpha',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M8 16L56 16M16 48L48 48" fill="none" fill-rule="evenodd" stroke="#000000" stroke-width="8"/></svg>`,
      64,
      [
        [32, 16],
        [32, 32],
        [32, 48],
      ],
    ),
  );
  expect(alpha).toEqual([255, 0, 255]);
});

test('a faded icon is more solid where its shapes overlap', async ({ page }) => {
  await page.goto('/lab.html?scene=hud&players=2');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const [one, two, none] = (await page.evaluate(() =>
    window.__lab!.call(
      'iconAlpha',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M0 0L64 0L64 32L0 32Z" fill="#ff0000"/><path d="M32 0L64 0L64 32L32 32Z" fill="#ffffff"/></svg>`,
      64,
      [
        [16, 16],
        [48, 16],
        [16, 48],
      ],
      0.2,
    ),
  )) as [number, number, number];
  // 0.2 of the whole, then 0.2 of what the first shape let through as well.
  expect(Math.abs(one - 0.2 * 255)).toBeLessThan(3);
  expect(Math.abs(two - 0.36 * 255)).toBeLessThan(3);
  expect(none).toBe(0);
});

test('icons come back after the browser loses the WebGL context', async ({ page }) => {
  await page.goto('/lab.html?scene=hud&players=2');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  // A plain half and a half that is see-through all over, whose gradient has a texture of its own to lose.
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="a" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="64" y2="0"><stop offset="0" stop-color="#00ff00" stop-opacity="0.5"/><stop offset="1" stop-color="#0000ff" stop-opacity="0.5"/></linearGradient></defs>
<path d="M0 0L32 0L32 32L0 32Z" fill="#ff0000"/><path d="M32 0L64 0L64 32L32 32Z" fill="url(#a)"/></svg>`;
  const alpha = () =>
    page.evaluate(
      (svg) =>
        window.__lab!.call('iconAlpha', svg, 64, [
          [16, 16],
          [48, 16],
          [16, 48],
        ]),
      icon,
    ) as Promise<[number, number, number]>;
  const before = await alpha();
  expect(before[0]).toBe(255);
  expect(Math.abs(before[1] - 128)).toBeLessThan(3);
  expect(before[2]).toBe(0);
  await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')!;
    const lose = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    const lost = new Promise((done) => canvas.addEventListener('webglcontextlost', done, { once: true }));
    lose.loseContext();
    await lost;
    // The browser lets a page ask for the context back only after its lost event is over.
    await new Promise((done) => setTimeout(done));
    const back = new Promise((done) => canvas.addEventListener('webglcontextrestored', done, { once: true }));
    lose.restoreContext();
    await back;
  });
  // The same view as before, as on a card that stayed on screen.
  expect(await alpha()).toEqual(before);
});

test("every fighter's card icon is centred in and fits the portrait and stock boxes", async ({ page }) => {
  await page.goto('/lab.html?scene=hud&players=2');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const icons = (await page.evaluate(() => window.__lab!.call('iconBounds'))) as {
    id: string;
    box: string;
    size: number;
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
  expect(new Set(icons.map((i) => i.id))).toContain('snailbob');
  const problems: string[] = [];
  for (const { id, box, size, x, y, width, height } of icons) {
    const half = size / 2;
    const where = `${id} ${box} (box ±${half.toFixed(1)}): x ${x.toFixed(1)}..${(x + width).toFixed(1)}, y ${y.toFixed(1)}..${(y + height).toFixed(1)}`;
    const slack = size * 0.01;
    if (x < -half - slack || y < -half - slack || x + width > half + slack || y + height > half + slack)
      problems.push(`${where} spills out of the box`);
    if (Math.abs(x + width / 2) > size * 0.05 || Math.abs(y + height / 2) > size * 0.05)
      problems.push(`${where} is off centre`);
  }
  expect(problems).toEqual([]);
});
