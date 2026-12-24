// Plays through the real menus (?debug&quality=full), waits 5 seconds on stage select while measuring stalls and
// memory, runs the real countdown to GO!, and then times 900 frames of 4-CPU play on both base and branch.
import { URLS, open, save, session } from '../lib.mjs';

const FRAMES = 900;
const CHUNK = 60;
const STAGE_WAIT_MS = 5000;
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];

async function heapMB(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  const used = metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0;
  const total = metrics.find((m) => m.name === 'JSHeapTotalSize')?.value ?? 0;
  return { usedMB: used / 1048576, totalMB: total / 1048576 };
}

export const smoothMenus = (label, fighters, seed) =>
  session(async (browser) => {
    const run = async (v) => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      page.setDefaultTimeout(60_000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
      });

      // Fix the match seed so base and new play the exact same 4-CPU battle through real menus.
      await page.addInitScript((s) => {
        const orig = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = (arr) => {
          if (arr instanceof Uint32Array && arr.length === 1) {
            arr[0] = s >>> 0;
            return arr;
          }
          return orig(arr);
        };
      }, seed);

      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Performance.enable');

      await page.goto(`${URLS[v]}/?debug&quality=full`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.body.dataset.ready === 'true');
      await page.locator('.title-screen').waitFor({ state: 'visible' });
      await page.keyboard.press('Enter');
      await page.locator('.main-menu').waitFor({ state: 'visible' });
      await page.keyboard.press('Enter');
      await page.locator('.css-screen').waitFor({ state: 'visible' });

      // Convert P1 from human to CPU, add two more CPU slots, pick all 4 fighters at Lv.9.
      await page.locator('[data-key="panel:0:type"]').click();
      await page.locator('[data-key="add"]').click();
      await page.locator('[data-key="add"]').click();
      for (let i = 0; i < fighters.length; i++) {
        await page.locator(`[data-key="panel:${i}:token"]`).click();
        await page.locator(`[data-key="tile:${fighters[i]}"]`).click();
        for (let k = 0; k < 6; k++) await page.locator(`[data-key="panel:${i}:up"]`).click();
      }
      await page.locator('.css-ready').waitFor({ state: 'visible' });

      const memBefore = await heapMB(cdp);

      // Enter stage select, monitor rAF frame gaps for 5 seconds.
      await page.locator('.css-ready').click();
      await page.locator('.ss-screen').waitFor({ state: 'visible' });

      const stageStats = await page.evaluate(
        (waitMs) =>
          new Promise((resolve) => {
            const gaps = [];
            let prev = performance.now();
            const start = prev;
            const tick = (now) => {
              gaps.push(now - prev);
              prev = now;
              if (now - start >= waitMs) {
                const sorted = [...gaps].sort((a, b) => b - a);
                resolve({
                  frames: gaps.length,
                  elapsed: now - start,
                  maxStall: sorted[0] ?? 0,
                  top5: sorted.slice(0, 5),
                });
                return;
              }
              requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }),
        STAGE_WAIT_MS,
      );

      const memAfterStage = await heapMB(cdp);

      // Click Coolmath Battlefield to start the match with the real countdown.
      await page.locator('.ss-tile[data-stage="battlefield"]').click();
      await page.locator('.match-screen').waitFor({ state: 'visible' });

      // Let the real countdown loop advance through countdown frames so countdown warmup ticks naturally,
      // then switch to deterministic per-frame timing right at GO! (frame 180) with the exact same 4 Lv.9 CPUs.
      await page.waitForFunction(() => window.__smash && window.__smash.frame() >= 165, { timeout: 120_000 });
      await page.evaluate((wantFighters) => {
        const s = window.__smash;
        s.setManual(true);
        const cfg = s.getState().config;
        const got = cfg.ports.map((p) => p.fighter);
        if (got.join(',') !== wantFighters.join(',')) {
          throw new Error(`Expected fighters ${wantFighters.join(',')}, got ${got.join(',')}`);
        }
        while (s.frame() < 180) s.step(1);
        for (let k = 0; k < cfg.ports.length; k++) {
          s.setCpu(k, { level: 9, seed: (cfg.seed ^ ((k + 1) * 0x9e3779b1)) | 0 });
        }
        window.__seen = new Set();
        const g = WebGL2RenderingContext.prototype;
        window.__n = [0, 0];
        for (const [f, at] of [
          ['drawElements', 1],
          ['drawElementsInstanced', 1],
          ['drawArrays', 2],
          ['drawArraysInstanced', 2],
        ]) {
          const o = g[f];
          g[f] = function (...a) {
            window.__n[0]++;
            window.__n[1] += a[at];
            return o.apply(this, a);
          };
        }
      }, fighters);

      const rows = [];
      for (let f = 0; f < FRAMES; f += CHUNK) {
        rows.push(
          ...(await page.evaluate(async (n) => {
            const s = window.__smash;
            const out = [];
            const gl = document.querySelector('#app canvas').getContext('webgl2');
            const px = new Uint8Array(4);
            for (let i = 0; i < n; i++) {
              const t0 = performance.now();
              s.step(1);
              const t1 = performance.now();
              const r = s.render();
              const sync = performance.now() - t1;
              await r;
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
              const st = s.getState();
              const fresh = st.fighters
                .map((fg) => `${fg.fighter}:${fg.move ?? fg.action}`)
                .filter((k) => !window.__seen.has(k) && window.__seen.add(k));
              out.push({ f: s.frame(), ms: t1 - t0 + sync, fresh });
            }
            return out;
          }, CHUNK)),
        );
      }

      const memAfter = await heapMB(cdp);
      const n = await page.evaluate(() => window.__n);
      const hash = await page.evaluate(() => window.__smash.hash());
      const stateFighters = await page.evaluate(() =>
        window.__smash.getState().fighters.map((fg) => `${fg.fighter}(${fg.stocks}s,${Math.round(fg.damage)}%)`),
      );
      save(`${label}-${v}.png`, await page.screenshot());
      await cdp.detach();
      await page.close();
      return { rows, n, hash, stateFighters, stageStats, memBefore, memAfterStage, memAfter, errors };
    };

    const res = { base: await run('base'), new: await run('new') };
    for (const v of ['base', 'new']) {
      const { rows, n, stageStats, memBefore, memAfterStage, memAfter, stateFighters, errors } = res[v];
      const ms = rows.map((r) => r.ms);
      const over = (x) => ms.filter((m) => m > x).length;
      console.log(
        `${label} (${fighters.join('+')}) ${v}: median ${pct(ms, 0.5).toFixed(1)}, 95th ${pct(ms, 0.95).toFixed(1)}, 99th ${pct(ms, 0.99).toFixed(1)}, slowest ${Math.max(...ms).toFixed(1)} ms; over 8 ms ${over(8)}, over 16.7 ms ${over(16.7)}, over 33 ms ${over(33)} of ${ms.length}; ${Math.round(n[0] / ms.length)} calls and ${Math.round(n[1] / ms.length)} corners a frame`,
      );
      console.log(
        `   stage select 5s: ${stageStats.frames} frames in ${Math.round(stageStats.elapsed)} ms, longest stall ${stageStats.maxStall.toFixed(1)} ms (top5: ${stageStats.top5.map((x) => x.toFixed(1)).join(', ')})`,
      );
      console.log(
        `   JS heap used: before ${memBefore.usedMB.toFixed(1)} MB -> after stage select ${memAfterStage.usedMB.toFixed(1)} MB -> after 900f ${memAfter.usedMB.toFixed(1)} MB (total ${memAfter.totalMB.toFixed(1)} MB)`,
      );
      console.log(`   end state: ${stateFighters.join(', ')}${errors.length ? ` | ERRORS: ${errors.join('; ')}` : ''}`);
      for (const r of [...rows].sort((x, y) => y.ms - x.ms).slice(0, 8)) {
        console.log(`   frame ${r.f}: ${r.ms.toFixed(1)} ms${r.fresh.length ? `, first ${r.fresh.join(' ')}` : ''}`);
      }
    }
    const baseOver = res.base.rows.filter((r) => r.ms > 16.7).length;
    const newOver = res.new.rows.filter((r) => r.ms > 16.7).length;
    console.log(
      `COMPARE ${label}: frames > 16.7 ms ${baseOver} -> ${newOver} (${baseOver ? (((newOver - baseOver) / baseOver) * 100).toFixed(1) : '0.0'}%); same state: ${res.base.hash === res.new.hash}`,
    );
    save(`${label}.json`, JSON.stringify(res));
    if (res.base.hash !== res.new.hash || res.base.errors.length || res.new.errors.length) {
      process.exitCode = 1;
    }
  });
