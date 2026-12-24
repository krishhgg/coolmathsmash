// Two builds served side by side: `new` (the branch) and `base` (what it is compared with).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
export const { REPO, BASE, WORK, OUT, FIGHTER } = process.env;
const { chromium } = createRequire(`${REPO}/package.json`)('@playwright/test');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm' };
export const URLS = { base: 'http://127.0.0.1:4702', new: 'http://127.0.0.1:4701' };
const serve = (dir, port) => new Promise((done) => {
  const s = http.createServer((q, r) => {
    let p = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  }).listen(port, '127.0.0.1', () => done(s));
});
export async function session(fn) {
  const servers = await Promise.all([serve(`${WORK}/dist-new`, 4701), serve(`${WORK}/dist-base`, 4702)]);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-rasterization'] });
  try { return await fn(browser); } finally { await browser.close(); for (const s of servers) { s.close(); s.closeAllConnections(); } }
}
export async function open(browser, url, opts = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, ...opts });
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); process.exitCode = 1; });
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page;
}
export const save = (name, buf) => { fs.mkdirSync(path.dirname(`${OUT}/${name}`), { recursive: true }); fs.writeFileSync(`${OUT}/${name}`, buf); };
/** The fighter's art module, read from source: clip names, lengths and palettes. */
export async function readArt(root = REPO) {
  const { createServer } = await import(`${REPO}/node_modules/vite/dist/node/index.js`);
  const v = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
  try { return (await v.ssrLoadModule(`/src/fighters/${FIGHTER}/art/index.ts`)).art; } finally { await v.close(); }
}
