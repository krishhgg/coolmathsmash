import { URLS, open, session, save } from '../lib.mjs';
export const lost = (...stages) => session(async (b) => {
  for (const stage of stages) for (const v of ['base', 'new']) {
    const p = await open(b, `${URLS[v]}/?harness&quality=full`);
    const r = await p.evaluate(async (stage) => {
      const s = window.__smash, c = document.querySelector('#app canvas');
      const pic = async () => { await s.render(); const o = new OffscreenCanvas(c.width, c.height).getContext('2d'); o.drawImage(c, 0, 0); return [o.getImageData(0, 0, c.width, c.height).data, c.toDataURL()]; };
      s.setManual(true); s.newMatch({ seed: 7, stage, ports: ['johnny', 'duck', 'wheely', 'bob-the-robber'].map((fighter) => ({ fighter })) });
      for (let k = 0; k < 4; k++) s.setCpu(k, { level: 9, seed: 70 + k });
      s.step(420);
      const [a, ua] = await pic();
      const l = c.getContext('webgl2').getExtension('WEBGL_lose_context');
      const gone = new Promise((d) => c.addEventListener('webglcontextlost', d, { once: true })); l.loseContext(); await gone;
      await new Promise((d) => setTimeout(d));
      const back = new Promise((d) => c.addEventListener('webglcontextrestored', d, { once: true })); l.restoreContext(); await back;
      const [z, uz] = await pic();
      let n = 0; for (let i = 0; i < a.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(a[i + k] - z[i + k]) > 8)) n++;
      return { n, ua, uz };
    }, stage);
    console.log(`${stage} ${v}: ${r.n} pixels of 921600 change after the context is lost and restored`);
    for (const [n, u] of [['before', r.ua], ['after', r.uz]]) save(`${stage}-${v}-${n}.png`, Buffer.from(u.split(',')[1], 'base64'));
    if (v === 'new' && r.n) process.exitCode = 1;
    await p.close();
  }
});
