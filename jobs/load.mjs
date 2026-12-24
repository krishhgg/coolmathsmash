// Fresh processes importing the fighter's module, both builds in turn, bundled as the game ships it. The limit is 100 ms more.
import { spawnSync } from 'node:child_process';
import { BASE, FIGHTER, REPO, WORK } from '../lib.mjs';
const { build } = await import(`${REPO}/node_modules/vite/dist/node/index.js`); const V = { base: BASE, new: REPO }, T = { base: [], new: [] };
for (const [v, root] of Object.entries(V)) await build({ root, configFile: false, logLevel: 'error', ssr: { noExternal: true }, build: { ssr: `${root}/src/fighters/${FIGHTER}/index.ts`, outDir: `${WORK}/load-${v}`, emptyOutDir: true, minify: true, rollupOptions: { output: { entryFileNames: 'm.mjs', inlineDynamicImports: true } } } });
for (let i = 0; i < 21; i++) for (const v of i % 2 ? ['new', 'base'] : ['base', 'new']) { const r = spawnSync(process.execPath, ['-e', `const t=performance.now();import(${JSON.stringify(`file://${WORK}/load-${v}/m.mjs`)}).then(()=>console.log(performance.now()-t))`], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); T[v].push(+r.stdout); }
const med = (a) => [...a].sort((p, q) => p - q)[a.length >> 1]; const [a, z] = [med(T.base), med(T.new)];
console.log(`import median of 21: ${a.toFixed(1)} ms before, ${z.toFixed(1)} ms after (${z >= a ? '+' : ''}${(z - a).toFixed(1)} ms)`); if (z - a > 100) { console.log('OVER the 100 ms limit'); process.exitCode = 1; }
