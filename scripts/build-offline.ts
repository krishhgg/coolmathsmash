/**
 * Build the self-contained offline hand-in package into `dist-offline/`:
 *   - `dist-offline/Coolmath-Smash.html` (single HTML file with JS, CSS, fonts, and all 87 MP3s embedded)
 *   - `dist-offline/Controls.txt` (copied from `docs/Controls.txt`)
 *   - `dist-offline/Coolmath-Smash.zip` (deterministic ZIP containing only those two files)
 *
 *   npm run build:offline
 */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'vite';
import { createZip } from './lib/zip.ts';

const AUDIO_FETCH_EXPR = 'fetch(`${import.meta.env.BASE_URL}audio/${path}`).then((r) => r.arrayBuffer())';

const LICENSE_FILES = [
  'src/ui/fonts/Nunito-OFL.txt',
  'src/render/hud/fonts/LilitaOne-OFL.txt',
  'node_modules/pixi.js/LICENSE',
  'node_modules/vite/LICENSE.md',
] as const;

const CONTROLS_SOURCE = 'docs/Controls.txt';

function codePointCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Collect every MP3 under `public/audio/` as base64, sorted by normalized relative path. */
export async function collectAudioFiles(publicDir: string): Promise<Record<string, string>> {
  const entries = await readdir(publicDir, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(publicDir, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .sort(codePointCompare);

  const sounds: Record<string, string> = {};
  for (const rel of files) {
    if (!rel.startsWith('audio/') || !rel.endsWith('.mp3')) {
      throw new Error(`Unexpected asset in public/ not handled by offline build: ${rel}`);
    }
    const audioPath = rel.slice('audio/'.length);
    const bytes = await readFile(join(publicDir, rel));
    sounds[audioPath] = bytes.toString('base64');
  }

  if (Object.keys(sounds).length === 0) {
    throw new Error(`No audio files found under ${join(publicDir, 'audio')}`);
  }
  return sounds;
}

/** Inline the single CSS asset, single JS chunk, and license notices into Vite's generated HTML shell. */
export function inlineBundle(html: string, css: string, js: string, notices: readonly string[]): string {
  if (/<\/style/i.test(css)) {
    throw new Error('CSS bundle contains a closing </style tag');
  }

  const stylesheetMatch = /<link\b[^>]*\brel="stylesheet"[^>]*>/i.exec(html);
  if (!stylesheetMatch) {
    throw new Error('Built HTML is missing the stylesheet <link> tag');
  }
  const scriptMatch = /<script\b[^>]*\bsrc=[^>]*><\/script>/i.exec(html);
  if (!scriptMatch) {
    throw new Error('Built HTML is missing the module <script> tag');
  }
  const closingHtmlMatch = /<\/html>/i.exec(html);
  if (!closingHtmlMatch) {
    throw new Error('Built HTML is missing closing </html> tag');
  }

  // Verify the HTML shell has no other external <script src> or <link href> tags before splicing payloads in.
  const shellWithoutMatchedTags = [stylesheetMatch, scriptMatch]
    .sort((a, b) => b.index - a.index)
    .reduce((acc, m) => acc.slice(0, m.index) + acc.slice(m.index + m[0].length), html);
  if (/<script\b[^>]*\bsrc=|<link\b[^>]*\bhref=/i.test(shellWithoutMatchedTags)) {
    throw new Error('Offline HTML still references an external script or link asset');
  }

  const safeJs = js.replaceAll(/<\/script/gi, '<\\/script');
  const safeNotices = notices
    .map((text) => text.replace(/-{2,}/g, (run) => [...run].join(' ')))
    .join('\n\n')
    .trim();

  const splices: { start: number; end: number; text: string }[] = [
    {
      start: stylesheetMatch.index,
      end: stylesheetMatch.index + stylesheetMatch[0].length,
      text: `<style>${css}</style>`,
    },
    {
      start: scriptMatch.index,
      end: scriptMatch.index + scriptMatch[0].length,
      text: `<script type="module">${safeJs}</script>`,
    },
    {
      start: closingHtmlMatch.index,
      end: closingHtmlMatch.index + closingHtmlMatch[0].length,
      text: `<!--\n${safeNotices}\n-->\n</html>`,
    },
  ];
  splices.sort((a, b) => b.start - a.start);
  let doc = html;
  for (const s of splices) {
    doc = doc.slice(0, s.start) + s.text + doc.slice(s.end);
  }
  return doc;
}

export interface OfflineBuildResult {
  outDir: string;
  htmlPath: string;
  controlsPath: string;
  zipPath: string;
  audioCount: number;
  htmlBytes: number;
  controlsBytes: number;
  zipBytes: number;
}

export async function buildOffline(root: string): Promise<OfflineBuildResult> {
  const sounds = await collectAudioFiles(join(root, 'public'));
  let replacedAudioLoader = false;

  const embedAudioPlugin: Plugin = {
    name: 'embed-offline-audio',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replaceAll('\\', '/').endsWith('/src/audio/engine.ts')) return null;
      if (!code.includes(AUDIO_FETCH_EXPR)) {
        throw new Error('Could not locate audio loader expression in src/audio/engine.ts');
      }
      replacedAudioLoader = true;
      const helper = [
        `const __OFFLINE_AUDIO: Record<string, string> = ${JSON.stringify(sounds)};`,
        'function __decodeOfflineAudio(path: string): Promise<ArrayBuffer> {',
        '  const b64 = __OFFLINE_AUDIO[path];',
        '  if (!b64) return Promise.reject(new Error(`Missing embedded audio: ${path}`));',
        '  const raw = atob(b64);',
        '  const bytes = new Uint8Array(raw.length);',
        '  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);',
        '  return Promise.resolve(bytes.buffer);',
        '}',
      ].join('\n');
      return `${helper}\n${code.replace(AUDIO_FETCH_EXPR, () => '__decodeOfflineAudio(path)')}`;
    },
  };

  const built = await build({
    root,
    configFile: false,
    publicDir: false,
    base: './',
    logLevel: 'warn',
    plugins: [embedAudioPlugin],
    build: {
      target: 'es2022',
      write: false,
      sourcemap: false,
      assetsInlineLimit: 10_000_000,
      modulePreload: false,
      cssCodeSplit: false,
      chunkSizeWarningLimit: 20_000,
      rolldownOptions: {
        input: resolve(root, 'index.html'),
        output: { codeSplitting: false },
      },
    },
  });

  if (!replacedAudioLoader) {
    throw new Error('Offline audio plugin did not transform src/audio/engine.ts');
  }

  const outputs = Array.isArray(built) ? built : 'output' in built ? [built] : [];
  const files = outputs.flatMap((entry) => entry.output);
  const chunks = files.filter((item) => item.type === 'chunk');
  const assets = files.filter((item) => item.type === 'asset');
  const cssAssets = assets.filter((item) => item.fileName.endsWith('.css'));
  const htmlAsset = assets.find((item) => item.fileName === 'index.html');

  if (files.length !== 3 || chunks.length !== 1 || cssAssets.length !== 1 || !htmlAsset) {
    const names = files.map((item) => item.fileName).join(', ');
    throw new Error(`Expected exactly 1 HTML, 1 JS chunk, and 1 CSS asset; got [${names}]`);
  }

  const htmlSource =
    typeof htmlAsset.source === 'string' ? htmlAsset.source : Buffer.from(htmlAsset.source).toString('utf8');
  const cssSource =
    typeof cssAssets[0]!.source === 'string'
      ? cssAssets[0]!.source
      : Buffer.from(cssAssets[0]!.source).toString('utf8');
  const jsCode = chunks[0]!.code;

  const notices = await Promise.all(LICENSE_FILES.map((rel) => readFile(join(root, rel), 'utf8')));
  const offlineHtml = inlineBundle(htmlSource, cssSource, jsCode, notices);
  const htmlBuf = Buffer.from(offlineHtml, 'utf8');
  const controlsBuf = await readFile(join(root, CONTROLS_SOURCE));
  const zipBuf = createZip([
    { name: 'Coolmath-Smash.html', data: htmlBuf },
    { name: 'Controls.txt', data: controlsBuf },
  ]);

  const outDir = join(root, 'dist-offline');
  const htmlPath = join(outDir, 'Coolmath-Smash.html');
  const controlsPath = join(outDir, 'Controls.txt');
  const zipPath = join(outDir, 'Coolmath-Smash.zip');

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await Promise.all([
    writeFile(htmlPath, htmlBuf),
    writeFile(controlsPath, controlsBuf),
    writeFile(zipPath, zipBuf),
  ]);

  return {
    outDir,
    htmlPath,
    controlsPath,
    zipPath,
    audioCount: Object.keys(sounds).length,
    htmlBytes: htmlBuf.length,
    controlsBytes: controlsBuf.length,
    zipBytes: zipBuf.length,
  };
}

const isEntry = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntry) {
  const root = resolve(import.meta.dirname, '..');
  const result = await buildOffline(root);
  const mb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  console.log(`Embedded ${result.audioCount} audio files.`);
  console.log(`  ${relative(root, result.htmlPath)} (${mb(result.htmlBytes)})`);
  console.log(`  ${relative(root, result.controlsPath)} (${result.controlsBytes} bytes)`);
  console.log(`  ${relative(root, result.zipPath)} (${mb(result.zipBytes)})`);
}
