// Match-size frames of rolls and turns, one after another, and the forward smash's cord on every stage.
import { readdirSync, existsSync } from 'node:fs';
import { REPO, URLS, open, save, session } from '../lib.mjs';
const Z = 1280 / 240, W = 150, H = 110;
const stages = readdirSync(`${REPO}/src/stages`).filter((d) => existsSync(`${REPO}/src/stages/${d}/geometry.ts`));
const RIM = [0x8f, 0xd8, 0xff];
const MOVES = {
  roll: { script: [{ port: 0, from: 160, to: 200, buttons: ['shield'] }, { port: 0, from: 166, to: 170, x: 100 }], from: 164, count: 40 },
  rollBack: { script: [{ port: 0, from: 160, to: 200, buttons: ['shield'] }, { port: 0, from: 166, to: 170, x: -100 }], from: 164, count: 40 },
  turn: { script: [{ port: 0, from: 160, to: 163, x: -40 }, { port: 0, from: 172, to: 175, x: 40 }], from: 158, count: 30 },
  runTurn: { script: [{ port: 0, from: 160, to: 186, x: 100 }, { port: 0, from: 186, to: 220, x: -100 }], from: 176, count: 50 },
};
const url = (b) => Buffer.from(b.split(',')[1], 'base64');
await session(async (b) => {
  await Promise.all(['new', 'base'].map(async (v) => {
    const p = await open(b, `${URLS[v]}/?harness&quality=full`);
    for (const [name, m] of Object.entries(MOVES)) {
      const r = await p.evaluate(async ({ m, Z, W, H, RIM }) => {
        const s = window.__smash; s.setManual(true); s.newMatch({ seed: 5, stage: 'battlefield', ports: [{ fighter: 'fluffy' }, { fighter: 'redball' }] });
        s.patch(0, { pos: { x: -40, y: 0 }, facing: 1 }); s.patch(1, { pos: { x: 34, y: 0 }, facing: -1 });
        const src = document.querySelector('#app canvas'), k = src.width / 1280;
        s.runScript(m.script, 120);
        const mid = () => { const f = s.getState().fighters; return (f[0].pos.x + f[1].pos.x) / 2; };
        let cam = mid();
        const cols = 10, rows = Math.ceil(m.count / cols), c = document.createElement('canvas'); c.width = cols * W * 2; c.height = rows * H * 2;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.font = '600 18px sans-serif'; x.fillStyle = '#fff';
        const t = document.createElement('canvas'); t.width = W; t.height = H; const tx = t.getContext('2d', { willReadFrequently: true });
        const rim = [], act = [];
        for (let f = 121; f < m.from + m.count; f++) {
          s.runScript(m.script, f); await s.render(); cam += 0.12 * (mid() - cam);
          if (f < m.from) continue;
          const me = s.getState().fighters[0], i = f - m.from;
          const cx = 640 + (me.pos.x - cam) * Z, cy = 426 - me.pos.y * Z;
          tx.drawImage(src, Math.round(cx - W / 2) * k, Math.round(cy - H + 14) * k, W * k, H * k, 0, 0, W, H);
          const d = tx.getImageData(0, 0, W, H).data; let n = 0;
          for (let j = 0; j < d.length; j += 4) if (Math.hypot(d[j] - RIM[0], d[j + 1] - RIM[1], d[j + 2] - RIM[2]) < 26) n++;
          rim.push(n); act.push(`${me.action}@${me.actionFrame}`);
          x.drawImage(t, (i % cols) * W * 2, Math.floor(i / cols) * H * 2, W * 2, H * 2); x.fillText(act.at(-1), (i % cols) * W * 2 + 6, Math.floor(i / cols) * H * 2 + 20);
        }
        return { pic: c.toDataURL('image/png'), rim, act };
      }, { m, Z, W, H, RIM });
      save(`look/${v}-${name}.png`, url(r.pic)); console.log(`${v} ${name}: pixels in the rim color, frame by frame: ${r.rim.join(' ')}`);
    }
    const r = await p.evaluate(async ({ stages }) => {
      const s = window.__smash, src = document.querySelector('#app canvas'), out = [];
      for (const stage of stages) {
        s.newMatch({ seed: 5, stage, ports: [{ fighter: 'fluffy' }, { fighter: 'redball' }] });
        s.patch(0, { pos: { x: -20, y: 0 }, facing: 1 }); s.patch(1, { pos: { x: 45, y: 0 }, facing: -1 });
        s.runScript([{ port: 0, from: 110, to: 114, cx: 100 }], 128); await s.render();
        const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
        x.drawImage(src, src.width * 0.2, src.height * 0.2, src.width * 0.6, src.height * 0.6, 0, 0, 640, 360);
        const d = x.getImageData(0, 0, 640, 360).data; let l = 0; for (let j = 0; j < d.length; j += 4) l += 0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2];
        out.push({ stage, light: l / (d.length / 4), pic: c.toDataURL('image/png') });
      }
      return out.sort((a, b) => a.light - b.light);
    }, { stages });
    for (const { stage, light, pic } of r) { save(`look/stage-${stage}-${v}.png`, url(pic)); console.log(`${v} ${stage}: mean brightness ${light.toFixed(0)}`); }
    const page = await b.newPage({ viewport: { width: 1960, height: 800 } });
    await page.setContent(`<body style="margin:0;background:#111;color:#fff;font:600 15px system-ui;display:grid;grid-template-columns:repeat(3,650px);gap:4px">${r.map((o) => `<div>${o.stage} ${o.light.toFixed(0)}<br><img src="${o.pic}"></div>`).join('')}`);
    save(`look/stages-${v}.png`, await page.screenshot({ fullPage: true })); await page.close(); await p.close();
  }));
});
