import { URLS, open, save, session } from '../lib.mjs';

const COMPARE_SCRIPT = `
window.decodePng = async (b64) => {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(bmp, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  bmp.close();
  return { w: c.width, h: c.height, data };
};

window.countFighterPx = async (b64) => {
  const { w, h, data } = await window.decodePng(b64);
  const bgR = data[0], bgG = data[1], bgB = data[2];
  let count = 0;
  for (let y = 40; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (Math.abs(r - bgR) <= 2 && Math.abs(g - bgG) <= 2 && Math.abs(b - bgB) <= 2) continue;
      // Exclude the 2px lab ground bar (#8a8f9c) around y = 590.
      if (y >= 589 && y <= 593 && Math.abs(r - 0x8a) <= 3 && Math.abs(g - 0x8f) <= 3 && Math.abs(b - 0x9c) <= 3) continue;
      count++;
    }
  }
  return count;
};

window.comparePngs = async (aB64, bB64, hudTop = 585) => {
  const a = await window.decodePng(aB64);
  const b = await window.decodePng(bB64);
  let maxDiff = 0, maxX = 0, maxY = 0, maxA = [0, 0, 0], maxB = [0, 0, 0];
  let stageMaxDiff = 0, stageMaxX = 0, stageMaxY = 0;
  let gt8 = 0, stageGt8 = 0, gt24 = 0, stageGt24 = 0;
  const { w, h } = a;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const dr = Math.abs(a.data[i] - b.data[i]);
      const dg = Math.abs(a.data[i + 1] - b.data[i + 1]);
      const db = Math.abs(a.data[i + 2] - b.data[i + 2]);
      const d = Math.max(dr, dg, db);
      if (d > maxDiff) {
        maxDiff = d; maxX = x; maxY = y;
        maxA = [a.data[i], a.data[i + 1], a.data[i + 2]];
        maxB = [b.data[i], b.data[i + 1], b.data[i + 2]];
      }
      if (d > 8) gt8++;
      if (d > 24) gt24++;
      if (y < hudTop) {
        if (d > stageMaxDiff) { stageMaxDiff = d; stageMaxX = x; stageMaxY = y; }
        if (d > 8) stageGt8++;
        if (d > 24) stageGt24++;
      }
    }
  }
  return { maxDiff, maxX, maxY, maxA, maxB, gt8, gt24, stageMaxDiff, stageMaxX, stageMaxY, stageGt8, stageGt24 };
};

window.buildZoomSheet = async (rows) => {
  const rendered = [];
  let totalH = 12;
  let maxW = 600;
  for (const row of rows) {
    const a = await window.decodePng(row.base);
    const b = await window.decodePng(row.next);
    const bgR = a.data[0], bgG = a.data[1], bgB = a.data[2];
    let minX = a.w, minY = a.h, maxX = 0, maxY = 0;
    for (let y = 38; y < a.h; y++) {
      for (let x = 0; x < a.w; x++) {
        const i = (y * a.w + x) * 4;
        const r = a.data[i], g = a.data[i + 1], bl = a.data[i + 2];
        const isBg = Math.abs(r - bgR) <= 2 && Math.abs(g - bgG) <= 2 && Math.abs(bl - bgB) <= 2;
        const isBar = y >= 589 && y <= 593 && Math.abs(r - 0x8a) <= 3 && Math.abs(g - 0x8f) <= 3 && Math.abs(bl - 0x9c) <= 3;
        if (!isBg && !isBar) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX) { minX = 320; maxX = 960; minY = 120; maxY = 620; }
    const pad = 16;
    const x0 = Math.max(0, minX - pad), y0 = Math.max(36, minY - pad);
    const x1 = Math.min(a.w, maxX + pad + 1), y1 = Math.min(a.h, maxY + pad + 1);
    const cw = Math.min(560, x1 - x0), ch = Math.min(560, y1 - y0);
    const cx0 = x0 + Math.floor((x1 - x0 - cw) / 2);
    const cy0 = y0 + Math.floor((y1 - y0 - ch) / 2);
    rendered.push({ label: row.label, a, b, cx0, cy0, cw, ch });
    maxW = Math.max(maxW, cw * 3 + 32);
    totalH += ch + 30;
  }
  const c = document.createElement('canvas');
  c.width = maxW;
  c.height = totalH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14161b';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.font = '600 14px monospace';
  let curY = 8;
  for (const r of rendered) {
    ctx.fillStyle = '#e8ecf2';
    ctx.fillText(r.label, 10, curY + 14);
    curY += 20;
    const drawCrop = (src, dx) => {
      const img = ctx.createImageData(r.cw, r.ch);
      for (let y = 0; y < r.ch; y++) {
        const sOff = ((r.cy0 + y) * src.w + r.cx0) * 4;
        img.data.set(src.data.subarray(sOff, sOff + r.cw * 4), y * r.cw * 4);
      }
      ctx.putImageData(img, dx, curY);
    };
    drawCrop(r.a, 8);
    drawCrop(r.b, 16 + r.cw);
    const diffImg = ctx.createImageData(r.cw, r.ch);
    for (let y = 0; y < r.ch; y++) {
      for (let x = 0; x < r.cw; x++) {
        const si = ((r.cy0 + y) * r.a.w + (r.cx0 + x)) * 4;
        const di = (y * r.cw + x) * 4;
        const dr = Math.abs(r.a.data[si] - r.b.data[si]);
        const dg = Math.abs(r.a.data[si + 1] - r.b.data[si + 1]);
        const db = Math.abs(r.a.data[si + 2] - r.b.data[si + 2]);
        const d = Math.max(dr, dg, db);
        diffImg.data[di] = Math.min(255, d * 8);
        diffImg.data[di + 1] = d > 8 ? 255 : Math.min(255, d * 4);
        diffImg.data[di + 2] = d > 24 ? 255 : 0;
        diffImg.data[di + 3] = 255;
      }
    }
    ctx.putImageData(diffImg, 24 + r.cw * 2, curY);
    curY += r.ch + 10;
  }
  return c.toDataURL('image/png').split(',')[1];
};
`;

async function planStates(page, fighter) {
  return page.evaluate((f) => {
    const s = window.__smash;
    s.setManual(true);
    const ports = [{ fighter: f }, { fighter: f }];
    // Find a mid-run frame (after initial dash).
    s.newMatch({ seed: 5, stage: 'battlefield', ports });
    s.patch(0, { pos: { x: -55, y: 0 }, facing: 1 });
    s.patch(1, { pos: { x: 45, y: 0 }, facing: -1 });
    let runFrame = 132;
    const runSteps = [{ port: 0, from: 110, to: 155, x: 100 }];
    for (let t = 1; t <= 155; t++) {
      s.runScript(runSteps, t);
      const f0 = s.getState().fighters[0];
      if (f0.action === 'run' && f0.actionFrame >= 4) {
        runFrame = t;
        break;
      }
    }

    // Find fsmash impact and hitstun frames.
    let smashSetup = { p1x: 4, impactFrame: 126, hitstunFrame: 132, smashClipFrame: 16 };
    for (const p1x of [4, 0, 10, -3]) {
      s.newMatch({ seed: 5, stage: 'battlefield', ports });
      s.patch(0, { pos: { x: -10, y: 0 }, facing: 1 });
      s.patch(1, { pos: { x: p1x, y: 0 }, facing: -1, damage: 35 });
      let impactFrame = -1;
      let smashClipFrame = 16;
      let hitstunFrame = -1;
      const steps = [{ port: 0, from: 110, to: 113, cx: 100 }];
      for (let t = 1; t <= 170; t++) {
        s.runScript(steps, t);
        const st = s.getState();
        const f0 = st.fighters[0], f1 = st.fighters[1];
        if (impactFrame < 0 && (st.events.some((e) => e.type === 'hit') || f1.hitlag > 0)) {
          impactFrame = t;
          smashClipFrame = Math.max(1, f0.actionFrame);
        }
        if (impactFrame > 0 && hitstunFrame < 0 && f1.hitlag === 0 && (f1.action === 'hitstun' || f1.action === 'tumble')) {
          hitstunFrame = t + 2;
          break;
        }
      }
      if (impactFrame > 0) {
        smashSetup = {
          p1x,
          impactFrame,
          hitstunFrame: hitstunFrame > 0 ? hitstunFrame : impactFrame + 8,
          smashClipFrame,
        };
        break;
      }
    }

    // Find a clear active Final Smash frame.
    let fsSetup = { p1x: 4, frame: 145, clip: 'finalSmash', labFrame: 25 };
    for (const p1x of [4, -4, 14]) {
      s.newMatch({ seed: 5, stage: 'battlefield', ports });
      s.patch(0, { pos: { x: -18, y: 0 }, facing: 1, finalReady: true });
      s.patch(1, { pos: { x: p1x, y: 0 }, facing: -1, damage: 40 });
      const steps = [{ port: 0, from: 110, to: 113, buttons: ['special'] }];
      let best = null;
      for (let t = 1; t <= 320; t++) {
        s.runScript(steps, t);
        const st = s.getState();
        const f0 = st.fighters[0];
        if (f0.move === 'finalSmashCinematic') {
          if (!best || best.clip !== 'finalSmashCinematic') {
            best = { p1x, frame: t, clip: 'finalSmashCinematic', labFrame: f0.actionFrame };
          }
          if (f0.actionFrame === 30 || (f0.actionFrame >= 12 && st.events.some((e) => e.type === 'hit'))) {
            best = { p1x, frame: t, clip: 'finalSmashCinematic', labFrame: f0.actionFrame };
            break;
          }
        } else if (f0.move === 'finalSmash') {
          if (!best) best = { p1x, frame: t, clip: 'finalSmash', labFrame: f0.actionFrame };
          if (f0.actionFrame === 35 || (f0.actionFrame >= 10 && st.events.some((e) => e.type === 'hit'))) {
            best = { p1x, frame: t, clip: 'finalSmash', labFrame: f0.actionFrame };
          }
        }
      }
      if (best && (best.clip === 'finalSmashCinematic' || best.labFrame >= 10)) {
        fsSetup = best;
        break;
      }
    }
    return { runFrame, smashSetup, fsSetup };
  }, fighter);
}

async function renderMatchState(page, fighter, cfg) {
  await page.evaluate(async ([f, c]) => {
    const s = window.__smash;
    s.setManual(true);
    s.newMatch({ seed: 5, stage: 'battlefield', ports: [{ fighter: f }, { fighter: f }] });
    for (const [port, patch] of c.patches) s.patch(port, patch);
    s.runScript(c.steps, c.until);
    await s.render();
  }, [fighter, cfg]);
  return page.screenshot();
}

export async function runVisualDiff(fighters) {
  let failures = 0;
  let globalMaxDiff = 0;
  let globalMaxPct = 0;
  const summary = [];

  await session(async (browser) => {
    const helper = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await helper.setContent('<!doctype html><html><body></body></html>');
    await helper.addScriptTag({ content: COMPARE_SCRIPT });

    const baseMatch = await open(browser, `${URLS.base}/?harness&quality=full`);
    const newMatch = await open(browser, `${URLS.new}/?harness&quality=full`);

    for (const fighter of fighters) {
      const { runFrame, smashSetup, fsSetup } = await planStates(baseMatch, fighter);

      // Measure 1 fighter's exact pixel count at match zoom (MAX_ZOOM = 1280/240).
      const pxLab = await open(browser, `${URLS.base}/lab.html?scene=fighter&fighter=${fighter}&clip=idle&frame=0&zoom=5.3333`);
      const pxPng = await pxLab.screenshot();
      const fighterPx = await helper.evaluate((b64) => window.countFighterPx(b64), pxPng.toString('base64'));
      await pxLab.close();

      const matchCases = [
        {
          name: 'idle',
          patches: [[0, { pos: { x: -14, y: 0 }, facing: 1 }], [1, { pos: { x: 14, y: 0 }, facing: -1 }]],
          steps: [],
          until: 150,
        },
        {
          name: 'run',
          patches: [[0, { pos: { x: -55, y: 0 }, facing: 1 }], [1, { pos: { x: 45, y: 0 }, facing: -1 }]],
          steps: [{ port: 0, from: 110, to: 155, x: 100 }],
          until: runFrame,
        },
        {
          name: 'fsmash',
          patches: [[0, { pos: { x: -10, y: 0 }, facing: 1 }], [1, { pos: { x: smashSetup.p1x, y: 0 }, facing: -1, damage: 35 }]],
          steps: [{ port: 0, from: 110, to: 113, cx: 100 }],
          until: smashSetup.impactFrame,
        },
        {
          name: 'hitstun',
          patches: [[0, { pos: { x: -10, y: 0 }, facing: 1 }], [1, { pos: { x: smashSetup.p1x, y: 0 }, facing: -1, damage: 35 }]],
          steps: [{ port: 0, from: 110, to: 113, cx: 100 }],
          until: smashSetup.hitstunFrame,
        },
        {
          name: 'finalSmash',
          patches: [[0, { pos: { x: -18, y: 0 }, facing: 1, finalReady: true }], [1, { pos: { x: fsSetup.p1x, y: 0 }, facing: -1, damage: 40 }]],
          steps: [{ port: 0, from: 110, to: 113, buttons: ['special'] }],
          until: fsSetup.frame,
        },
      ];

      for (const mc of matchCases) {
        const baseBuf = await renderMatchState(baseMatch, fighter, mc);
        const newBuf = await renderMatchState(newMatch, fighter, mc);
        const r = await helper.evaluate(([a, b]) => window.comparePngs(a, b), [
          baseBuf.toString('base64'),
          newBuf.toString('base64'),
        ]);
        const denom = Math.max(1, fighterPx * 2);
        const pct = (r.gt8 / denom) * 100;
        const stagePct = (r.stageGt8 / denom) * 100;
        globalMaxDiff = Math.max(globalMaxDiff, r.maxDiff);
        globalMaxPct = Math.max(globalMaxPct, pct);
        const ok = r.maxDiff <= 24 && pct < 0.5;
        if (!ok) {
          failures++;
          save(`match-fail/${fighter}-${mc.name}-base.png`, baseBuf);
          save(`match-fail/${fighter}-${mc.name}-new.png`, newBuf);
        }
        if ((fighter === 'redball' || fighter === 'runner' || fighter === 'papa-louie') && mc.name === 'idle') {
          save(`samples/${fighter}-match-base.png`, baseBuf);
          save(`samples/${fighter}-match-new.png`, newBuf);
        }
        const line = `MATCH ${fighter.padEnd(14)} ${mc.name.padEnd(10)} | maxDiff=${String(r.maxDiff).padStart(3)} at (${r.maxX},${r.maxY}) [${r.maxA}->${r.maxB}] | gt8=${r.gt8} (${pct.toFixed(3)}% of 2x${fighterPx}px, stageMax=${r.stageMaxDiff}, stageGt8=${r.stageGt8} ${stagePct.toFixed(3)}%) ${ok ? 'OK' : 'FAIL'}`;
        console.log(line);
        summary.push(line);
      }

      // Lab at zoom 30 for all 5 states.
      const baseLab = await open(browser, `${URLS.base}/lab.html?scene=fighter&fighter=${fighter}&clip=idle&frame=0&zoom=30`);
      const newLab = await open(browser, `${URLS.new}/lab.html?scene=fighter&fighter=${fighter}&clip=idle&frame=0&zoom=30`);
      const clips = await baseLab.evaluate(() => window.__lab.call('clips'));
      const clamp = (clip, f) => Math.max(0, Math.min(f, clips[clip] ?? f));
      const fsClip = clips[fsSetup.clip] !== undefined ? fsSetup.clip : 'finalSmash';
      const labStates = [
        ['idle', 0],
        ['run', clamp('run', 6)],
        ['fsmash', clamp('fsmash', smashSetup.smashClipFrame)],
        ['hitstun', clamp('hitstun', 2)],
        [fsClip, clamp(fsClip, fsSetup.labFrame)],
      ];

      const sheetRows = [];
      for (const [clip, frame] of labStates) {
        await baseLab.evaluate(([c, f]) => window.__lab.call('show', c, f), [clip, frame]);
        await newLab.evaluate(([c, f]) => window.__lab.call('show', c, f), [clip, frame]);
        const bBuf = await baseLab.screenshot();
        const nBuf = await newLab.screenshot();
        const r = await helper.evaluate(([a, b]) => window.comparePngs(a, b, 720), [
          bBuf.toString('base64'),
          nBuf.toString('base64'),
        ]);
        const line = `ZOOM30 ${fighter.padEnd(13)} ${(clip + '@' + frame).padEnd(24)} | maxDiff=${String(r.maxDiff).padStart(3)} at (${r.maxX},${r.maxY}) gt8=${r.gt8} gt24=${r.gt24}`;
        console.log(line);
        sheetRows.push({
          label: `${fighter} ${clip}@${frame} (zoom 30) | Before / After / 8x Diff | maxDiff=${r.maxDiff}, gt8=${r.gt8}`,
          base: bBuf.toString('base64'),
          next: nBuf.toString('base64'),
        });
      }
      const sheetB64 = await helper.evaluate((rows) => window.buildZoomSheet(rows), sheetRows);
      save(`zoom30/${fighter}.png`, Buffer.from(sheetB64, 'base64'));
      await baseLab.close();
      await newLab.close();
    }

    await baseMatch.close();
    await newMatch.close();
    await helper.close();
  });

  console.log(`\nSUMMARY: ${fighters.length} fighters checked, globalMaxDiff=${globalMaxDiff}, globalMaxPct=${globalMaxPct.toFixed(3)}%, failures=${failures}`);
  if (failures > 0) process.exitCode = 1;
}
