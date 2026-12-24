// Rebuilds both trees with a switch that hides rig slots, and counts what WebGL is asked to draw.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { BASE, REPO, WORK, open } from '../lib.mjs';
export function build() {
  for (const [root, out] of [[REPO, 'dist-new'], [BASE, 'dist-base']]) {
    const f = `${root}/src/render/rig/view.ts`, a = 'g.visible = name !== null && name !== undefined;', s = fs.readFileSync(f, 'utf8');
    if (s.split(a).length !== 2) throw new Error('view.ts changed');
    fs.writeFileSync(f, s.replace(a, 'g.visible = name !== null && name !== undefined && !(globalThis as any).__hide?.(slot.name);'));
    execFileSync('npx', ['vite', 'build', '--logLevel', 'error', '--minify', 'false', '--outDir', `${WORK}/${out}`, '--emptyOutDir'], { cwd: root, stdio: 'inherit' });
  }
}
export async function page(b, url) {
  const p = await open(b, `${url}/?harness&quality=full`);
  await p.evaluate(async () => {
    const s = window.__smash; s.setManual(true); s.newMatch({ seed: 11, stage: 'battlefield', ports: Array.from({ length: 4 }, () => ({ fighter: 'bloxorz' })) });
    for (let k = 0; k < 4; k++) s.setCpu(k, { level: 9, seed: 40 + k });
    const gl = document.querySelector('#app canvas').getContext('webgl2'), n = (window.__n = { draws: 0, idx: 0, buf: 0, tex: 0 });
    const wrap = (k, f) => { const o = gl[k].bind(gl); gl[k] = (...a) => { f(a); return o(...a); }; };
    wrap('drawElements', (a) => { n.draws++; n.idx += a[1]; }); wrap('drawArrays', (a) => { n.draws++; n.idx += a[2]; }); wrap('drawElementsInstanced', (a) => { n.draws++; n.idx += a[1] * a[4]; });
    wrap('bufferData', (a) => { n.buf += a[1]?.byteLength ?? 0; }); wrap('bufferSubData', (a) => { n.buf += a[2]?.byteLength ?? 0; }); wrap('texImage2D', () => { n.tex++; });
    const px = new Uint8Array(4);
    window.__draw = async () => { Object.assign(n, { draws: 0, idx: 0, buf: 0, tex: 0 }); const t = performance.now(); await s.render(); const js = performance.now() - t; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return { js, all: performance.now() - t, ...n }; };
    for (let i = 0; i < 100; i++) s.step(1); await window.__draw();
  });
  return p;
}
export const med = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
