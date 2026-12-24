// The same CPU match on both builds, side by side, 15 frames a second: match-<seed>.gif for three seeds. FOE, SEEDS and START change them.
import { readFileSync } from 'node:fs';
import { FIGHTER, URLS, open, save, session } from '../lib.mjs';
const foe = process.env.FOE || (FIGHTER === 'runner' ? 'redball' : 'runner'); const start = +(process.env.START || 240), count = 60, W = 560, H = 315;
const enc = readFileSync(new URL('../node_modules/gifenc/dist/gifenc.js', import.meta.url), 'utf8');
await session(async (b) => { for (const seed of (process.env.SEEDS || '5,11,23').split(',').map(Number)) {
  const all = await Promise.all([URLS.base, URLS.new].map(async (url) => {
    const p = await open(b, `${url}/?harness&quality=full`);
    const r = await p.evaluate(async ({ ids, seed, start, count, W, H }) => {
      const s = window.__smash; s.setManual(true); s.newMatch({ seed, stage: 'battlefield', stocks: 3, ports: ids.map((fighter) => ({ fighter })) }); ids.forEach((_, i) => s.setCpu(i, { level: 9, seed: seed * 7 + i })); s.step(start);
      const src = document.querySelector('#app canvas'); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; const pics = [];
      for (let i = 0; i < count; i++) { s.step(4); await s.render(); x.drawImage(src, src.width * 0.2, src.height * 0.2, src.width * 0.6, src.height * 0.6, 0, 0, W, H); pics.push(c.toDataURL('image/png')); }
      return { pics, hash: s.hash(), shot: src.toDataURL('image/png') };
    }, { ids: [FIGHTER, foe], seed, start, count, W, H });
    await p.close(); return r;
  }));
  const same = all[0].hash === all[1].hash; console.log(`seed ${seed}: match state ${same ? 'the same' : 'DIFFERENT'} on both builds`); if (!same) process.exitCode = 1;
  const p = await b.newPage(); p.setDefaultTimeout(240000); await p.setContent('<body></body>'); await p.addScriptTag({ content: `var module={exports:{}},exports=module.exports;${enc};window.gifenc=module.exports;` });
  const gif = await p.evaluate(async ({ a, c, W, H }) => {
    const { GIFEncoder, quantize, applyPalette } = window.gifenc; const g = GIFEncoder(); const cv = document.createElement('canvas'); cv.width = W * 2 + 4; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true });
    const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; });
    for (let i = 0; i < a.length; i++) { const [l, r] = await Promise.all([load(a[i]), load(c[i])]); x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, H); x.drawImage(l, 0, 0); x.drawImage(r, W + 4, 0); x.font = '600 16px sans-serif';
      for (const [t, at] of [['Before', 10], ['After', W + 14]]) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(at - 5, 6, 62, 24); x.fillStyle = '#fff'; x.fillText(t, at, 24); }
      const d = x.getImageData(0, 0, cv.width, H).data; const pal = quantize(d, 256); g.writeFrame(applyPalette(d, pal), cv.width, H, { palette: pal, delay: 67 }); }
    g.finish(); const u = g.bytes(); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
  }, { a: all[0].pics, c: all[1].pics, W, H });
  save(`match-${seed}.gif`, Buffer.from(gif, 'base64')); save(`match-${seed}-end.png`, Buffer.from(all[1].shot.split(',')[1], 'base64')); await p.close();
} });
