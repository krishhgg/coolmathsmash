// What a clip costs the first time it plays, on a quiet machine: the art bundled as the game ships it, 15 fresh processes, medians.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { FIGHTER, REPO, WORK } from '../lib.mjs';
const { build } = await import(`${REPO}/node_modules/vite/dist/node/index.js`);
const entry = `${REPO}/src/firstplay-entry.ts`;
fs.writeFileSync(entry, `export { art } from './fighters/${FIGHTER}/art/index';\nexport { samplePose } from './render/rig/sample';\n`);
await build({ root: REPO, configFile: false, logLevel: 'error', ssr: { noExternal: true }, build: { ssr: entry, outDir: `${WORK}/first`, emptyOutDir: true, minify: true, rollupOptions: { output: { entryFileNames: 'm.mjs', inlineDynamicImports: true } } } });
const code = `const {art,samplePose}=await import('file://${WORK}/first/m.mjs');for(const c of ['idle','walk','run','jump'])for(let f=0;f<60;f++)samplePose(art,c,f,f);const o={};
const names=Object.keys(art.clips);const n=+process.argv[1];for(let i=0;i<names.length;i++){const k=names[(i*37+n*11)%names.length];const t=performance.now();art.clips[k].keys.length;o[k]=performance.now()-t}console.log(JSON.stringify(o))`;
const T = {};
for (let i = 0; i < 15; i++) { const r = spawnSync(process.execPath, ['--input-type=module', '-e', code, String(i)], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); for (const [k, v] of Object.entries(JSON.parse(r.stdout))) (T[k] ??= []).push(v); }
const med = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
const rows = Object.entries(T).map(([k, v]) => [k, med(v), Math.max(...v)]).sort((a, b) => b[1] - a[1]);
console.log(rows.length, 'clips, all', rows.reduce((s, r) => s + r[1], 0).toFixed(0), 'ms;', rows.filter((r) => r[1] > 8).length, 'over 8 ms');
console.log(rows.slice(0, 16).map(([k, m, x]) => `${k} ${m.toFixed(1)} (worst ${x.toFixed(1)})`).join(', '));
