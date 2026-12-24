// The whole cast on one floor line: enlarged from the lab, and at match size on Battlefield.
import { URLS, open, save, session } from '../lib.mjs';
const CAST = ['duck', 'papa-louie', 'fireboy', 'watergirl', 'runner', 'redball', 'bloxorz', 'bloxorz-lying', 'fluffy', 'johnny', 'bob-the-robber', 'wheely', 'raftwars', 'snailbob'];
const ZOOM = 20, FLOOR = Math.round(720 * 0.82), BG = '#2a2f3a';
await session(async (b) => {
  const big = [];
  for (const id of CAST) {
    const p = await open(b, `${URLS.new}/lab.html?scene=fighter&fighter=${id}&clip=idle&frame=0&zoom=${ZOOM}`);
    const png = await p.screenshot(); save(`raw/${id}.png`, png); big.push(png.toString('base64')); await p.close();
  }
  const p = await open(b, `${URLS.new}/?harness&quality=full`);
  const small = [];
  for (let i = 0; i < CAST.length; i += 4) {
    const ids = CAST.slice(i, i + 4);
    // Always four, so the camera is the same in every shot.
    const four = [...ids, ...CAST.filter((id) => !ids.includes(id))].slice(0, 4);
    const at = await p.evaluate(async (four) => {
      const s = window.__smash; s.newMatch({ seed: 5, stage: 'battlefield', ports: four.map((fighter) => ({ fighter })) });
      four.forEach((_, i) => s.patch(i, { pos: { x: -36 + 24 * i, y: 0 }, facing: 1 }));
      s.runScript([], 150); await s.render();
      return s.getState().fighters.map((f) => [f.pos.x, f.pos.y, f.action]);
    }, four);
    console.log(four.join(' '), JSON.stringify(at));
    const png = await p.screenshot(); save(`raw/match-${i / 4}.png`, png); small.push({ png: png.toString('base64'), n: ids.length });
  }
  await p.close();
  const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('console', (m) => console.log(m.text())); page.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); process.exitCode = 1; });
  await page.setContent(`<style>body{margin:0;background:${BG}}canvas{display:block}</style>`);
  await page.evaluate(async ({ big, small, CAST, ZOOM, FLOOR, BG }) => {
    const load = (d) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `data:image/png;base64,${d}`; });
    const add = (w, h, id) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.id = id; document.body.append(c); return c.getContext('2d'); };
    const cells = [];
    for (const [k, d] of big.entries()) {
      const im = await load(d), t = document.createElement('canvas'); t.width = im.width; t.height = im.height;
      const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const px = g.getImageData(0, 40, im.width, FLOOR - 42).data; let x0 = 1e9, x1 = 0, y0 = 1e9;
      for (let y = 0; y < FLOOR - 42; y++) for (let x = 0; x < im.width; x++) { const o = 4 * (y * im.width + x); if (Math.abs(px[o] - 42) + Math.abs(px[o + 1] - 47) + Math.abs(px[o + 2] - 58) > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; } }
      cells.push({ im, x0: x0 - 14, w: x1 - x0 + 29, top: y0 + 40 });
      console.log(`${CAST[k]}: idle ${((x1 - x0 + 1) / ZOOM).toFixed(1)} wide, ${((FLOOR - y0 - 40) / ZOOM).toFixed(1)} tall`);
    }
    const top = Math.min(...cells.map((c) => c.top)) - 16, H = FLOOR + 14 - top;
    const g = add(cells.reduce((s, c) => s + c.w, 0), H + 26, 'big'); g.fillStyle = BG; g.fillRect(0, 0, 9999, 9999); g.font = '600 15px system-ui'; g.textAlign = 'center';
    let x = 0; for (const [k, c] of cells.entries()) { g.drawImage(c.im, c.x0, top, c.w, H, x, 0, c.w, H); g.fillStyle = '#fff'; g.fillText(CAST[k], x + c.w / 2, H + 18); x += c.w; }
    // Match shots: 24 units a fighter at the camera's closest zoom.
    const W = 128, cut = { y: 250, h: 260 }, m = add(W * CAST.length + 32, cut.h, 'small'); let mx = 0;
    for (const [i, s] of small.entries()) { const im = await load(s.png), w = W * s.n + (i === 1 ? 32 : 0); m.drawImage(im, 640 - 2 * W, cut.y, w, cut.h, mx, 0, w, cut.h); mx += w; }
  }, { big, small, CAST, ZOOM, FLOOR, BG });
  for (const id of ['big', 'small']) save(`lineup-${id}.png`, Buffer.from((await page.evaluate((id) => document.getElementById(id).toDataURL('image/png'), id)).split(',')[1], 'base64'));
});
