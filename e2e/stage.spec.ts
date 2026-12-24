import { expect, test } from '@playwright/test';

test('stage scene renders at a camera and toggles the collision overlay', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/lab.html?scene=stage&x=0&y=20&zoom=4.5&collision=1');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(async () => {
    await window.__lab!.call('camera', -170, -80, 9);
    await window.__lab!.call('frame', 600);
    await window.__lab!.call('collision', false);
    await window.__lab!.call('camera', 170, 130, 2.5);
  });
  expect(errors).toEqual([]);
});

test('the game paints the stage backdrop at full quality and leaves the sky flat at lite', async ({
  page,
}) => {
  const corner = async (url: string) => {
    await page.goto(url);
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    return page.evaluate(async () => {
      const s = window.__smash!;
      s.newMatch();
      s.runScript([], 1);
      await s.render();
      const probe = document.createElement('canvas').getContext('2d')!;
      probe.drawImage(document.querySelector('canvas')!, 20, 20, 1, 1, 0, 0, 1, 1);
      return [...probe.getImageData(0, 0, 1, 1).data];
    });
  };
  const flatSky = [0x4f, 0xb3, 0xff, 255];
  expect(await corner('/?harness')).toEqual(flatSky);
  expect(await corner('/?harness&quality=full')).not.toEqual(flatSky);
});

// Both keep their still art in a cached texture, which goes when the browser loses the WebGL context.
for (const stage of ['battlefield', 'snail-bob-construction'])
  test(`${stage} looks the same after the browser loses the WebGL context`, async ({ page }) => {
    await page.goto('/?harness&quality=full');
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    const changed = await page.evaluate(async (stage) => {
      const s = window.__smash!;
      const canvas = document.querySelector('canvas')!;
      const picture = async () => {
        await s.render();
        const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d')!;
        copy.drawImage(canvas, 0, 0);
        return copy.getImageData(0, 0, canvas.width, canvas.height).data;
      };
      s.newMatch({ stage });
      s.runScript([], 1);
      const before = await picture();
      const lose = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
      const lost = new Promise((done) => canvas.addEventListener('webglcontextlost', done, { once: true }));
      lose.loseContext();
      await lost;
      // The browser lets a page ask for the context back only after its lost event is over.
      await new Promise((done) => setTimeout(done));
      const back = new Promise((done) =>
        canvas.addEventListener('webglcontextrestored', done, { once: true }),
      );
      lose.restoreContext();
      await back;
      const after = await picture();
      let pixels = 0;
      for (let i = 0; i < before.length; i += 4)
        if ([0, 1, 2].some((k) => Math.abs(before[i + k]! - after[i + k]!) > 8)) pixels++;
      return pixels;
    }, stage);
    expect(changed).toBe(0);
  });
