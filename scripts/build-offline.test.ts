import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { crc32, inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { KEYBOARD_BINDINGS } from '../src/input/bindings';
import { inlineBundle } from './build-offline';
import { createZip } from './lib/zip';

const ROOT = resolve(import.meta.dirname, '..');

/** Parse a PKZIP archive written by createZip and return its entries with decompressed payloads. */
function readZip(archive: Buffer): Map<string, Buffer> {
  const eocdOffset = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  expect(eocdOffset).toBeGreaterThanOrEqual(0);
  const totalEntries = archive.readUInt16LE(eocdOffset + 10);
  const centralSize = archive.readUInt32LE(eocdOffset + 12);
  const centralOffset = archive.readUInt32LE(eocdOffset + 16);
  expect(centralOffset + centralSize).toBe(eocdOffset);

  const out = new Map<string, Buffer>();
  let cursor = centralOffset;
  for (let i = 0; i < totalEntries; i++) {
    expect(archive.readUInt32LE(cursor)).toBe(0x02014b50);
    const method = archive.readUInt16LE(cursor + 10);
    const expectedCrc = archive.readUInt32LE(cursor + 16);
    const compressedSize = archive.readUInt32LE(cursor + 20);
    const uncompressedSize = archive.readUInt32LE(cursor + 24);
    const nameLen = archive.readUInt16LE(cursor + 28);
    const extraLen = archive.readUInt16LE(cursor + 30);
    const commentLen = archive.readUInt16LE(cursor + 32);
    const localOffset = archive.readUInt32LE(cursor + 42);
    const name = archive.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    cursor += 46 + nameLen + extraLen + commentLen;

    expect(archive.readUInt32LE(localOffset)).toBe(0x04034b50);
    const localNameLen = archive.readUInt16LE(localOffset + 26);
    const localExtraLen = archive.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const compressed = archive.subarray(dataStart, dataStart + compressedSize);
    const data = method === 8 ? inflateRawSync(compressed) : Buffer.from(compressed);
    expect(data.length).toBe(uncompressedSize);
    expect(crc32(data) >>> 0).toBe(expectedCrc);
    out.set(name, data);
  }
  expect(cursor).toBe(eocdOffset);
  return out;
}

describe('createZip', () => {
  it('round-trips files with valid CRCs and produces byte-identical archives across runs', () => {
    const entries = [
      { name: 'Coolmath-Smash.html', data: Buffer.from('<!doctype html><html><body>ok</body></html>') },
      { name: 'Controls.txt', data: Buffer.from('Move: W A S D\n') },
    ];
    const first = createZip(entries);
    const second = createZip(entries);
    expect(first.equals(second)).toBe(true);

    const parsed = readZip(first);
    expect([...parsed.keys()]).toEqual(['Coolmath-Smash.html', 'Controls.txt']);
    expect(parsed.get('Coolmath-Smash.html')?.toString('utf8')).toBe(
      '<!doctype html><html><body>ok</body></html>',
    );
    expect(parsed.get('Controls.txt')?.toString('utf8')).toBe('Move: W A S D\n');
  });
});

describe('inlineBundle', () => {
  it('inlines CSS, JS (preserving $& and escaping </script>), and license notices with no external tags', () => {
    const html = [
      '<!doctype html>',
      '<html lang="en">',
      '<head>',
      '<script type="module" crossorigin src="./assets/main.js"></script>',
      '<link rel="stylesheet" crossorigin href="./assets/main.css">',
      '</head>',
      '<body><div id="app"></div></body>',
      '</html>',
    ].join('\n');
    const js = 'const s = "$& </html> <style></style> </script> test"; console.log(s);';
    const css = 'body { color: #fff; }';
    const out = inlineBundle(html, css, js, [
      'MIT -- notice <link href="https://example.com">',
      '--- divider ---> ----',
    ]);
    expect(out).toContain('<style>body { color: #fff; }</style>');
    expect(out).toContain(
      '<script type="module">const s = "$& </html> <style></style> <\\/script> test"; console.log(s);</script>',
    );
    expect(out).toContain(
      '<!--\nMIT - - notice <link href="https://example.com">\n\n- - - divider - - -> - - - -\n-->\n</html>',
    );
    const commentBody = /<!--\n([\s\S]*?)\n-->\n<\/html>/.exec(out)?.[1];
    expect(commentBody).toBeDefined();
    expect(commentBody).not.toContain('--');
    expect(out).not.toContain('src="./assets/main.js"');
    expect(out).not.toContain('href="./assets/main.css"');
  });

  it('rejects an HTML shell with extra external script or link tags', () => {
    const html = [
      '<!doctype html>',
      '<html><head>',
      '<script type="module" src="./assets/main.js"></script>',
      '<link rel="stylesheet" href="./assets/main.css">',
      '<link rel="icon" href="./favicon.ico">',
      '</head><body></body></html>',
    ].join('\n');
    expect(() => inlineBundle(html, 'body{}', 'console.log(1)', ['MIT'])).toThrow(/external script or link/);
  });
});

describe('controls documentation', () => {
  it('documents every active default keyboard binding in docs/Controls.txt, README.md, and docs/controls.md', () => {
    const controlsTxt = readFileSync(join(ROOT, 'docs', 'Controls.txt'), 'utf8');
    const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
    const controlsMd = readFileSync(join(ROOT, 'docs', 'controls.md'), 'utf8');
    const labelFor = (code: string): string => {
      const map: Record<string, string> = {
        KeyW: 'W',
        KeyA: 'A',
        KeyS: 'S',
        KeyD: 'D',
        ShiftLeft: 'Left Shift',
        ShiftRight: 'Right Shift',
        ArrowUp: 'Arrow keys',
        ArrowDown: 'Arrow keys',
        ArrowLeft: 'Arrow keys',
        ArrowRight: 'Arrow keys',
        Escape: 'Esc',
        Enter: 'Enter',
        NumpadEnter: 'Numpad Enter',
      };
      if (map[code]) return map[code];
      if (code.startsWith('Key')) return code.slice(3);
      if (code.startsWith('Numpad')) return `Numpad ${code.slice(6)}`;
      return code;
    };

    for (const binding of KEYBOARD_BINDINGS) {
      const activeButtons = Object.entries(binding.buttons)
        .filter(([name]) => name !== 'taunt')
        .flatMap(([, codes]) => codes ?? []);
      const activeCodes = [
        ...binding.up,
        ...binding.down,
        ...binding.left,
        ...binding.right,
        ...binding.walk,
        ...activeButtons,
      ];
      for (const code of activeCodes) {
        const label = labelFor(code);
        expect(controlsTxt).toContain(label);
        expect(readme).toContain(label);
        expect(controlsMd).toContain(label);
      }
      for (const code of binding.buttons.taunt ?? []) {
        expect(controlsMd).toContain(labelFor(code));
      }
    }
  });
});
