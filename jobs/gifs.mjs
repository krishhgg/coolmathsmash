// Two GIFs, before and after side by side: Fireboy's moves on Battlefield, and the swap both ways up close.
import { readFileSync } from 'node:fs';
import { URLS, open, save, session } from '../lib.mjs';
const enc = readFileSync(new URL('../node_modules/gifenc/dist/gifenc.js', import.meta.url), 'utf8');
const down = { y: -100, buttons: 2 };
const film = async (b, v, o) => { const p = await open(b, `${URLS[v]}/?harness&quality=full`, { deviceScaleFactor: o.dpr });
  const r = await p.evaluate(async ({ moves, box, W, H, step }) => {
    const s = window.__smash; s.setManual(true); const none = { x: 0, y: 0, cx: 0, cy: 0, buttons: 0 }; const pics = [];
    s.newMatch({ seed: 2, stage: 'battlefield', stocks: 3, ports: [{ fighter: 'fireboy' }, { fighter: 'redball' }] }); s.patch(0, { pos: { x: -10, y: 0 }, facing: 1 }); s.patch(1, { pos: { x: 24, y: 0 }, facing: -1 }); s.step(60, [none, none]);
    const src = document.querySelector('#app canvas'); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    for (const [input, n] of moves) for (let f = 0; f < n; f += step) { for (let i = 0; i < step; i++) s.step(1, [f + i < 2 ? { ...none, ...input } : none, none]); await s.render(); const k = src.width / 1280; g.drawImage(src, box[0] * k, box[1] * k, box[2] * k, box[3] * k, 0, 0, W, H); pics.push(c.toDataURL('image/png')); }
    return { pics, hash: s.hash(), width: src.width };
  }, o); await p.close(); return r; };
await session(async (b) => {
  for (const o of [
    { name: 'moves', dpr: 1, box: [230, 170, 480, 270], W: 480, H: 270, step: 2, delay: 40, moves: [[{ cx: 100 }, 40], [{ buttons: 2 }, 44], [{ cy: 100 }, 44], [down, 54], [down, 54]] },
    { name: 'swap', dpr: 2, box: [290, 246, 220, 190], W: 440, H: 380, step: 2, delay: 60, moves: [[down, 56], [down, 56]] },
  ]) {
    const [a, c] = await Promise.all(['base', 'new'].map((v) => film(b, v, o))); console.log(o.name, 'same state', a.hash === c.hash, 'canvas', c.width);
    const p = await b.newPage(); p.setDefaultTimeout(240000); await p.setContent('<body></body>'); await p.addScriptTag({ content: `var module={exports:{}},exports=module.exports;${enc};window.gifenc=module.exports;` });
    const out = await p.evaluate(async ({ a, c, W, H, delay }) => { const { GIFEncoder, quantize, applyPalette } = window.gifenc; const g = GIFEncoder(); const cv = document.createElement('canvas'); cv.width = W * 2 + 4; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true });
      const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; }); let mid;
      for (let i = 0; i < a.length; i++) { const [l, r] = await Promise.all([load(a[i]), load(c[i])]); x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, H); x.drawImage(l, 0, 0); x.drawImage(r, W + 4, 0); x.font = '600 15px sans-serif'; for (const [t, at] of [['Before', 10], ['After', W + 14]]) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(at - 5, 6, 60, 23); x.fillStyle = '#fff'; x.fillText(t, at, 23); }
        const d = x.getImageData(0, 0, cv.width, H).data; const pal = quantize(d, 256); g.writeFrame(applyPalette(d, pal), cv.width, H, { palette: pal, delay }); }
      g.finish(); const u = g.bytes(); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, { a: a.pics, c: c.pics, W: o.W, H: o.H, delay: o.delay });
    const buf = Buffer.from(out, 'base64'); save(`${o.name}.gif`, buf); console.log(o.name, (buf.length / 1e6).toFixed(1), 'MB', c.pics.length, 'frames'); await p.close();
  }
});
