// Every costume standing in a real match, before and after: matchsize.png (native size and 3x) and the ink's width in pixels.
import { URLS, open, save, session } from '../lib.mjs';
const P = ['default', 'blue', 'green', 'yellow', 'pink', 'purple', 'evil']; const V = ['base', 'new']; const NAME = { base: 'Before', new: 'After' }; const crops = {}; const W = 84, H = 84;
await session(async (b) => {
  for (const v of V) { const p = await open(b, `${URLS[v]}/?harness&quality=full`);
    for (const c of P) { await p.evaluate(async (c) => { const s = window.__smash; s.newMatch({ seed: 5, stage: 'battlefield', ports: [{ fighter: 'redball', costume: c }, { fighter: 'papa-louie' }] }); s.patch(0, { pos: { x: -14, y: 0 }, facing: 1 }); s.patch(1, { pos: { x: 10, y: 0 }, facing: -1 }); s.runScript([], 105); await s.render(); }, c);
      const full = await p.screenshot(); if (c === 'default') save(`full-${v}.png`, full); const cut = await p.screenshot({ clip: { x: 575 - W / 2, y: 392 - H / 2, width: W, height: H } }); crops[`${v}-${c}`] = cut.toString('base64'); save(`crops/${v}-${c}.png`, cut); }
    await p.close(); }
  const page = await b.newPage({ viewport: { width: 7 * 252 + 6 * 6 + 24, height: 400 } });
  const row = (v, k) => `<div class=r>${P.map((c) => `<div class=t style="width:252px;height:${H * k}px"><img style="width:${W * k}px" src="data:image/png;base64,${crops[`${v}-${c}`]}"></div>`).join('')}<b>${NAME[v]}</b></div>`;
  await page.setContent(`<style>body{margin:0;padding:12px;background:#14161b;color:#fff;font:600 17px system-ui}.r{display:flex;gap:6px;margin-bottom:6px;position:relative}.t{display:flex;justify-content:center;background:#1d2027}img{image-rendering:pixelated;display:block}b{position:absolute;left:8px;top:5px;text-shadow:0 1px 3px #000,0 0 2px #000}</style>${row('base', 3)}${row('new', 3)}${row('base', 1)}${row('new', 1)}`, { waitUntil: 'load' });
  save('matchsize.png', await page.screenshot({ fullPage: true })); await page.close();
});
