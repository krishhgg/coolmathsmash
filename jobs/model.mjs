// The Block's model sheet, one lab shot per cell so nothing is cut off, and every clip of the lying form.
import { URLS, open, save, session } from '../lib.mjs';
const pics = {};
const LYING = 'bloxorz-lying';
const P = (label, clip, f, o = {}) => ({ label, clip, f, z: 9, fighter: 'bloxorz', pal: 'default', v: 'new', ...o });
const rows = [
  [P('Portrait', 'idle', 0, { z: 19, w: 440, h: 620 }), P('Before', 'idle', 0, { v: 'base', z: 19, w: 440, h: 620 }),
    P('Forward smash, impact', 'fsmash', 19, { z: 14, w: 880, h: 620, dx: 170 })],
  [P('Run', 'run', 4), P('Jump', 'jump', 2, { z: 8 }), P('Up smash, impact', 'usmash', 14, { z: 6.6 }), P('Hit', 'hitstun', 2, { z: 8 }), P('Forward air', 'fair', 12, { z: 8, dx: 75 }), P('Down', 'down', 0)].map((p) => ({ ...p, w: 288, h: 330 })),
  [P('Calm', 'idle', 0), P('Effort', 'utilt', 6), P('Hurt', 'hitstun', 6), P('Winning', 'taunt', 56)].map((p) => ({ ...p, z: 19, w: 437, h: 330, face: 1 })),
  [P('Down smash', 'dsmash', 13), P('Down tilt', 'dtilt', 8), P('Taunt', 'taunt', 28), P('Up special', 'upB', 20)].map((p) => ({ ...p, w: 437, h: 300 })),
  [P('Lying: idle', 'idle', 0), P('Lying: forward tilt', 'ftilt', 8), P('Lying: back air', 'bair', 12, { dy: 50 }), P('Lying: tumble', 'tumble', 4, { dy: 50 })].map((p) => ({ ...p, fighter: LYING, w: 437, h: 300 })),
  ['fragile', 'stone', 'monolith'].flatMap((pal) => [P(pal[0].toUpperCase() + pal.slice(1), 'idle', 0, { pal, w: 200 }), P('', 'fsmash', 19, { pal, w: 373, dx: 178 })]).map((p) => ({ ...p, h: 300 })),
];
await session(async (b) => {
  const cells = rows.flat();
  const todo = cells.map((c, i) => [c, i]);
  await Promise.all(Array.from({ length: 3 }, async () => { for (let j; (j = todo.shift()); ) {
    const [c, i] = j;
    const p = await open(b, `${URLS[c.v]}/lab.html?scene=fighter&fighter=${c.fighter}&clip=${c.clip}&frame=${c.f}&zoom=${c.z}&palette=${c.pal}`, { deviceScaleFactor: 2 });
    const buf = await p.screenshot({ clip: { x: 0, y: 30, width: 1280, height: 690 } });
    pics[i] = buf.toString('base64'); save(`model/${c.fighter}-${c.clip}-${c.f}-${c.pal}-${c.v}.png`, buf); await p.close();
  } }));
  const match = {};
  for (const v of ['base', 'new']) {
    const p = await open(b, `${URLS[v]}/?harness&quality=full`);
    const run = (script, until) => p.evaluate(async ([script, until]) => {
      const s = window.__smash; s.newMatch({ seed: 5, stage: 'battlefield', ports: [{ fighter: 'bloxorz' }, { fighter: 'papa-louie' }] });
      s.patch(0, { pos: { x: -14, y: 0 }, facing: 1 }); s.patch(1, { pos: { x: 13, y: 0 }, facing: -1, damage: 40 });
      s.runScript(script, until); await s.render();
    }, [script, until]);
    await run([], 150); match[`${v}-idle`] = (await p.screenshot()).toString('base64');
    await run([{ port: 0, from: 110, to: 114, cx: 100 }], 134); match[`${v}-smash`] = (await p.screenshot()).toString('base64');
    await p.close();
  }
  // The lab stands a fighter at x 640 with its feet at y 591 of 720.
  let n = 0;
  const cell = (c) => { const i = n++; const top = c.face ? 591 - 30 - 21 * c.z - c.h * 0.42 : 591 - 30 - c.h + 46 + (c.dy ?? 0); const left = 640 + (c.dx ?? 0) - c.w / 2;
    return `<figure style="width:${c.w}px;height:${c.h}px;background-image:url(data:image/png;base64,${pics[i]});background-size:1280px auto;background-position:${-left}px ${-top}px"><figcaption>${c.label}</figcaption></figure>`; };
  const big = (k, l) => `<figure style="width:888px;height:500px;background-image:url(data:image/png;base64,${match[k]});background-size:888px auto"><figcaption>${l}</figcaption></figure>`;
  const page = await b.newPage({ viewport: { width: 1810, height: 800 } });
  await page.setContent(`<style>body{margin:0;padding:12px;background:#15181f;color:#e8ecf4;font:500 15px system-ui}.r{display:flex;gap:10px;margin-bottom:10px}figure{margin:0;position:relative;flex:none;background-color:#2b2f3a;background-repeat:no-repeat}figcaption{position:absolute;left:10px;top:8px;text-shadow:0 1px 3px #000}</style>${rows.map((r) => `<div class=r>${r.map(cell).join('')}</div>`).join('')}<div class=r>${big('base-idle', 'Before, in a match on Battlefield')}${big('new-idle', 'After')}</div><div class=r>${big('base-smash', 'Before: forward smash')}${big('new-smash', 'After: forward smash')}</div>`);
  save('model.png', await page.screenshot({ fullPage: true }));
});
