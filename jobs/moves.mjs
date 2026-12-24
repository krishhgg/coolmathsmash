// moves.gif: six moves frame by frame, before and after. smash.gif: the Final Smash in a match, before and after. impact.png: one sheet of impact frames.
import { readFileSync } from 'node:fs';
import { FIGHTER, URLS, open, save, session } from '../lib.mjs';
const enc = readFileSync(new URL('../node_modules/gifenc/dist/gifenc.js', import.meta.url), 'utf8');
const SETS = { strikes: ['fsmash', 'usmash', 'dsmash', 'fair', 'bair', 'uair'], kitchen: ['sideB', 'dthrow', 'bthrow', 'utilt', 'nair', 'downB'] };
const toGif = async (b, name, a, c, W, H, delay) => {
  const p = await b.newPage(); p.setDefaultTimeout(240000); await p.setContent('<body></body>'); await p.addScriptTag({ content: `var module={exports:{}},exports=module.exports;${enc};window.gifenc=module.exports;` });
  const gif = await p.evaluate(async ({ a, c, W, H, delay }) => {
    const { GIFEncoder, quantize, applyPalette } = window.gifenc; const g = GIFEncoder(); const cv = document.createElement('canvas'); cv.width = W * 2 + 4; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
    const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; });
    for (let i = 0; i < a.length; i++) { const [l, r] = await Promise.all([load(a[i]), load(c[i])]); x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, H); x.drawImage(l, 0, 0, W, H); x.drawImage(r, W + 4, 0, W, H); x.font = '600 16px sans-serif';
      for (const [t, at] of [['Before', W / 2 - 30], ['After', W * 1.5 - 26]]) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(at - 5, H - 30, 62, 24); x.fillStyle = '#fff'; x.fillText(t, at, H - 12); }
      const d = x.getImageData(0, 0, cv.width, H).data; const pal = quantize(d, 256); g.writeFrame(applyPalette(d, pal), cv.width, H, { palette: pal, delay }); }
    g.finish(); const u = g.bytes(); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
  }, { a, c, W, H, delay });
  save(name, Buffer.from(gif, 'base64')); await p.close();
};
await session(async (b) => {
  for (const [set, clips] of Object.entries(SETS)) {
    const pics = {};
    for (const v of ['base', 'new']) {
      const p = await open(b, `${URLS[v]}/lab.html?scene=fighter&fighter=${FIGHTER}&sheet=1&flicker=1&zoom=11&states=idle@0`);
      const len = await p.evaluate(() => window.__lab.call('clips')); pics[v] = [];
      for (let f = 0; f < 44; f++) { await p.evaluate((s) => window.__lab.call('sheet', s), clips.map((c) => `${c}@${Math.min(f, len[c])}`)); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); pics[v].push(`data:image/png;base64,${(await p.screenshot()).toString('base64')}`); }
      await p.close();
    }
    await toGif(b, `moves-${set}.gif`, pics.base, pics.new, 640, 360, 60);
  }
  const shots = {}; const hashes = [];
  for (const v of ['base', 'new']) {
    const p = await open(b, `${URLS[v]}/?harness&quality=full`);
    const r = await p.evaluate(async () => {
      const s = window.__smash; const src = document.querySelector('#app canvas'); const pics = [];
      const name = 'papa-louie-final-smash';
      const first = await s.runScenario(name, { frame: 24 }); const seen = new Set();
      for (let i = 0; i < 80; i++) { const at = await s.stepScenario(3); seen.add(at.fighters[0].move); pics.push(src.toDataURL('image/png')); }
      return { pics, hash: s.hash(), move: [name, first.status, ...seen].join(' ') };
    });
    shots[v] = r.pics; hashes.push(r.hash); console.log(v, 'played', r.move); await p.close();
  }
  // effects.png: impact frames above, the Final Smash in a match below, before on the left and after on the right.
  const IMPACT = ['fsmash@13', 'usmash@11', 'dsmash@13', 'fair@11', 'bair@8', 'nair@6', 'sideB@21', 'dthrow@22'];
  const impact = {};
  for (const v of ['base', 'new']) { const p = await open(b, `${URLS[v]}/lab.html?scene=fighter&fighter=${FIGHTER}&sheet=1&zoom=11&states=${IMPACT.join(',')}`); impact[v] = `data:image/png;base64,${(await p.screenshot()).toString('base64')}`; await p.close(); }
  const page = await b.newPage({ viewport: { width: 1640, height: 800 } });
  const pair = (l, r) => `<div class=r><figure><img src="${l}"><figcaption>Before</figcaption></figure><figure><img src="${r}"><figcaption>After</figcaption></figure></div>`;
  await page.setContent(`<style>body{margin:0;padding:12px;background:#14161b;color:#eee;font:600 16px system-ui}.r{display:flex;gap:10px;margin-bottom:10px}figure{margin:0;position:relative;width:800px}img{width:100%;display:block}figcaption{position:absolute;left:10px;bottom:8px;text-shadow:0 1px 3px #000}</style>${pair(impact.base, impact.new)}${[6, 22, 45, 58].map((i) => pair(shots.base[i], shots.new[i])).join('')}`);
  save('effects.png', await page.screenshot({ fullPage: true }));
  for (let i = 0; i < 80; i += 6) save(`smash/${String(i).padStart(2, '0')}.png`, Buffer.from(shots.new[i].split(',')[1], 'base64'));
  console.log('Final Smash match state', hashes[0] === hashes[1] ? 'the same' : 'DIFFERENT');
  await toGif(b, 'smash.gif', shots.base, shots.new, 640, 360, 60);
});
