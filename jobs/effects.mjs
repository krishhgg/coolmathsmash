// The fighter's effects in the match, before and after: crops at match size on a light and a dark stage, both ways, and two GIFs.
import { readFileSync } from 'node:fs';
import { FIGHTER, URLS, open, save, session } from '../lib.mjs';
const enc = readFileSync(new URL('../node_modules/gifenc/dist/gifenc.js', import.meta.url), 'utf8');
const down = { y: -100, buttons: 2 };
const STILLS = { smash: [{ cx: 100 }, 17], upsmash: [{ cy: 100 }, 12], special: [{ buttons: 2 }, 20], 'swap-1': [down, 12], 'swap-2': [down, 16], 'swap-3': [down, 18], 'swap-4': [down, 20], 'swap-5': [down, 22] };
const FINALS = [30, 50, 70, 90, 110];
const setup = () => {
  const s = window.__smash; s.setManual(true); const none = { x: 0, y: 0, cx: 0, cy: 0, buttons: 0 };
  window.__set = (who, stage, side, apart = 30) => { s.newMatch({ seed: 2, stage, stocks: 3, ports: [{ fighter: who }, { fighter: 'redball' }] }); s.patch(0, { pos: { x: -10 * side, y: 0 }, facing: side }); s.patch(1, { pos: { x: (apart - 10) * side, y: 0 }, facing: -side }); s.step(40, [none, none]); };
  window.__press = (input, side, frames, held = 2) => { for (let i = 0; i < frames; i++) s.step(1, [i < held ? { ...none, ...input, cx: (input.cx ?? 0) * side, x: (input.x ?? 0) * side } : none, none]); };
  window.__grab = async (x, y, w, h, W, H) => { await s.render(); const src = document.querySelector('#app canvas'); const k = src.width / 1280; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, x * k, y * k, w * k, h * k, 0, 0, W, H); return c.toDataURL('image/png'); };
};
const moves = [[{ cx: 100 }, 44], [{ buttons: 2 }, 44], [{ x: 100, buttons: 2 }, 56], [{ cy: 100 }, 44], [down, 56], [down, 56]];
await session(async (b) => {
  const got = Object.fromEntries(await Promise.all(['base', 'new'].map(async (v) => {
    const p = await open(b, `${URLS[v]}/?harness&quality=full`); await p.evaluate(setup);
    const r = await p.evaluate(async ({ FIGHTER, STILLS, FINALS, moves }) => {
      const stills = {}, gif = [], final = [], s = window.__smash;
      for (const stage of ['worlds-hardest-game', 'papas-pizzeria']) for (const side of [1, -1]) for (const [name, [input, at]] of Object.entries(STILLS)) { __set(FIGHTER, stage, side); __press(input, side, at, 1); stills[`${stage === 'papas-pizzeria' ? 'dark' : 'light'}-${side > 0 ? 'right' : 'left'}-${name}`] = await __grab(side > 0 ? 470 : 550, 290, 260, 150, 260, 150); }
      for (const stage of ['worlds-hardest-game', 'papas-pizzeria']) for (const at of FINALS) { __set(FIGHTER, stage, 1, 60); s.patch(0, { finalReady: true }); __press({ buttons: 2 }, 1, at); stills[`${stage === 'papas-pizzeria' ? 'dark' : 'light'}-final-${at}`] = await __grab(0, 0, 1280, 720, 640, 360); }
      const log = []; __set(FIGHTER, 'battlefield', 1, 34);
      for (const [input, n] of moves) { for (let f = 0; f < n; f += 2) { __press(f < 2 ? input : {}, 1, 2); gif.push(await __grab(380, 180, 480, 270, 480, 270)); } const f = s.getState().fighters[0]; log.push(`${f.fighter} ${f.action}`); }
      __set(FIGHTER, 'battlefield', 1, 60); s.patch(0, { finalReady: true }); for (let f = 0; f < 135; f += 3) { __press(f < 3 ? { buttons: 2 } : {}, 1, 3); final.push(await __grab(0, 0, 1280, 720, 480, 270)); }
      return { stills, gif, final, log, hash: s.hash() };
    }, { FIGHTER, STILLS, FINALS, moves });
    await p.close(); return [v, r];
  })));
  console.log('same state', got.base.hash === got.new.hash, got.new.log.join(', '));
  if (got.base.hash !== got.new.hash) process.exitCode = 1;
  for (const v of ['base', 'new']) for (const [n, d] of Object.entries(got[v].stills)) save(`effects/${v}-${n}.png`, Buffer.from(d.split(',')[1], 'base64'));
  const page = await b.newPage({ viewport: { width: 1640, height: 900 } }); page.setDefaultTimeout(240000);
  const sheet = async (name, keys, w) => { await page.setContent(`<!doctype html><style>body{margin:0;padding:10px;background:#14161b;color:#eee;font:600 14px system-ui;width:max-content}.r{display:flex;gap:4px;margin-bottom:4px;align-items:center}b{width:52px}img{width:${w}px;display:block;image-rendering:auto}</style>${keys.map((row) => ['base', 'new'].map((v) => `<div class=r><b>${v === 'base' ? 'Before' : 'After'}</b>${row.map((k) => `<img src="${got[v].stills[k]}">`).join('')}</div>`).join('')).join('<br>')}`); await page.locator('body').screenshot({ path: undefined }).then((buf) => save(`${name}.png`, buf)); };
  const n = Object.keys(STILLS), hits = n.slice(0, 3), swap = n.slice(3);
  for (const s of ['light', 'dark']) { await sheet(`hits-${s}`, [hits.flatMap((k) => [`${s}-right-${k}`, `${s}-left-${k}`])], 260); await sheet(`swap-${s}`, [swap.map((k) => `${s}-right-${k}`), swap.map((k) => `${s}-left-${k}`)], 312); }
  await sheet('final', [FINALS.map((a) => `light-final-${a}`), FINALS.map((a) => `dark-final-${a}`)], 360);
  await page.close();
  const p = await b.newPage(); p.setDefaultTimeout(240000); await p.setContent('<body></body>'); await p.addScriptTag({ content: `var module={exports:{}},exports=module.exports;${enc};window.gifenc=module.exports;` });
  for (const [name, delay] of [['gif', 33], ['final', 50]]) {
    const out = await p.evaluate(async ({ a, c, delay }) => { const W = 480, H = 270; const { GIFEncoder, quantize, applyPalette } = window.gifenc; const g = GIFEncoder(); const cv = document.createElement('canvas'); cv.width = W * 2 + 4; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true });
      const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; });
      for (let i = 0; i < a.length; i++) { const [l, r] = await Promise.all([load(a[i]), load(c[i])]); x.fillStyle = '#111'; x.fillRect(0, 0, cv.width, H); x.drawImage(l, 0, 0); x.drawImage(r, W + 4, 0); x.font = '600 15px sans-serif'; for (const [t, at] of [['Before', 10], ['After', W + 14]]) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(at - 5, 6, 60, 23); x.fillStyle = '#fff'; x.fillText(t, at, 23); }
        const d = x.getImageData(0, 0, cv.width, H).data; const pal = quantize(d, 256); g.writeFrame(applyPalette(d, pal), cv.width, H, { palette: pal, delay }); }
      g.finish(); const u = g.bytes(); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, { a: got.base[name], c: got.new[name], delay });
    const buf = Buffer.from(out, 'base64'); save(name === 'gif' ? 'moves.gif' : 'final.gif', buf); console.log(name, (buf.length / 1e6).toFixed(1), 'MB', got.new[name].length, 'frames');
  }
});
