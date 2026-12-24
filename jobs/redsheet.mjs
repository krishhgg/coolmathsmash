// The model sheet: portrait, faces, key poses, costumes and match size, before and after, with labels.
import { URLS, open, save, session } from '../lib.mjs';
const P = ['blue', 'green', 'yellow', 'pink', 'purple', 'evil']; const g = 8; const pics = {}; const need = new Map();
const lab = (v, clip, frame, zoom, palette = 'default') => { const k = `${v}-${clip}-${frame}-${zoom}-${palette}`; need.set(k, `${URLS[v]}/lab.html?scene=fighter&fighter=redball&clip=${clip}&frame=${frame}&zoom=${zoom}&palette=${palette}`); return k; };
const cls = (k) => 'i' + k.replace(/\W/g, '_');
const tile = (k, cx, cy, w, h, s, label) => ({ k, html: `<div class="t ${cls(k)}" style="width:${w}px;height:${h}px;background-size:${1280 * s}px ${720 * s}px;background-position:${w / 2 - cx * s}px ${h / 2 - cy * s}px"><span>${label}</span></div>` });
const row = (...x) => `<div class=r>${x.map((t) => t.html ?? t).join('')}</div>`; const col = (...x) => `<div class=c>${x.join('')}</div>`;
let body = '';
await session(async (b) => {
  // Where the lab puts the ball's feet, measured on the first shot: the floor line's height on the page.
  const FLOOR = +(process.env.FLOOR || 590); const at = (zoom, units) => FLOOR - zoom * units;
  const pose = (v, c, f, label, w, dx = 0, z = 14, h = 290, up = 9) => tile(lab(v, c, f, z), 640 + dx, at(z, up), w, h, 1, label);
  const face = (c, f, label, up = 5.4, s = 0.78) => tile(lab('new', c, f, 24), 640, at(24, up), 232, 262, s, label);
  const cost = (v, p) => tile(lab(v, 'idle', 20, 14, p), 640, at(14, 6), 222, 200, 1, (v === 'base' ? 'Before: ' : '') + (p === 'evil' ? 'Evil Box' : p[0].toUpperCase() + p.slice(1)));
  const match = (v, k, label) => tile(`match-${v}-${k}`, 640, 440, 392, 330, 1.25, label);
  body = [
    row(tile(lab('base', 'idle', 0, 40), 640, at(40, 5.4), 440, 532, 0.86, 'Before'), tile(lab('new', 'idle', 0, 40), 640, at(40, 5.4), 640, 532, 1.06, 'After'), col(row(face('idle', 20, 'Calm'), face('dsmashCharge', 52, 'Effort', 8, 0.62)), row(face('hitstun', 8, 'Hurt'), face('taunt', 56, 'Winning')))),
    row(pose('new', 'idle', 20, 'Idle', 200), pose('new', 'run', 6, 'Run', 250, -20), pose('new', 'jump', 2, 'Jump', 180), pose('new', 'fsmash', 15, 'Forward smash, impact', 400, 10), pose('new', 'usmash', 11, 'Up smash, impact', 254), pose('new', 'hitstun', 2, 'Hit', 260)),
    row(pose('base', 'idle', 20, 'Before: idle', 200), pose('base', 'run', 6, 'Before: run', 250, -20), pose('base', 'jump', 2, 'Before: jump', 180), pose('base', 'fsmash', 15, 'Before: forward smash', 400, 10), pose('base', 'usmash', 11, 'Before: up smash', 254), pose('base', 'hitstun', 2, 'Before: hit', 260)),
    row(pose('new', 'dsmash', 9, 'Down smash, impact', 440), pose('new', 'nair', 6, 'Neutral air', 240, 0, 14, 290, 7), pose('new', 'sideB', 14, 'Tongue Lash', 400, 130, 10), pose('new', 'ledgeHang', 24, 'Ledge', 220, 10), pose('new', 'finalSmash', 29, 'Final Smash', 252, 0, 12)),
    row(...P.map((p) => cost('new', p)), cost('new', 'default')), row(...P.map((p) => cost('base', p)), cost('base', 'default')),
    row(match('base', 'idle', 'Before, at match size'), match('new', 'idle', 'After, at match size'), match('base', 'smash', 'Before, smash'), match('new', 'smash', 'After, smash')),
  ].join('');
  const list = [...need]; const page = await open(b, list[0][1]);
  for (const [k, url] of list) { await page.goto(url, { waitUntil: 'commit' }); await page.waitForFunction(() => document.body.dataset.ready === 'true'); const s = await page.screenshot(); pics[k] = s.toString('base64'); if (/idle-(0|20)-|dsmashCharge/.test(k)) save(`shots/${k}.png`, s); }
  await page.close();
  for (const v of ['base', 'new']) { const p = await open(b, `${URLS[v]}/?harness&quality=full`);
    for (const [k, until] of [['idle', 105], ['smash', 128]]) { await p.evaluate(async (until) => { const s = window.__smash; s.newMatch({ seed: 5, stage: 'battlefield', ports: [{ fighter: 'redball' }, { fighter: 'papa-louie' }] }); s.patch(0, { pos: { x: -14, y: 0 }, facing: 1 }); s.patch(1, { pos: { x: 10, y: 0 }, facing: -1, damage: 40 }); s.runScript([{ port: 0, from: 110, to: 114, cx: 100 }], until); await s.render(); }, until); const s = await p.screenshot(); pics[`match-${v}-${k}`] = s.toString('base64'); }
    await p.close(); }
  const css = Object.entries(pics).map(([k, d]) => `.${cls(k)}{background-image:url(data:image/png;base64,${d})}`).join('');
  const page2 = await b.newPage({ viewport: { width: 1592, height: 800 } });
  await page2.setContent(`<style>body{margin:0;background:#14161b;color:#eceae4;font:500 15px system-ui,sans-serif;width:1592px}.r{display:flex;gap:${g}px}.c{display:flex;flex-direction:column;gap:${g}px}body>.r{margin-bottom:${g}px}.t{position:relative;background-color:#2c2f3a;background-repeat:no-repeat;overflow:hidden;flex:none}.t span{position:absolute;left:10px;top:7px;text-shadow:0 1px 3px #0009}${css}</style>${body}`, { waitUntil: 'load' });
  save('redball-sheet.png', await page2.screenshot({ fullPage: true }));
});
