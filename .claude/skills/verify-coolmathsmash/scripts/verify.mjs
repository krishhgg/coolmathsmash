#!/usr/bin/env node
/**
 * Verification helper for Coolmath Smash.
 *
 * Subcommands:
 *   launch   Build dist/ if needed and start vite preview on a configurable port.
 *   doctor   Read-only health check on the preview server started for this port.
 *   drive    Run Playwright against the live preview server and save screenshots.
 *   cleanup  Stop only the preview server started for this port; keep evidence.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const ROOT = resolve(import.meta.dirname, '..', '..', '..', '..');
const VITE_BIN = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const VIEWPORT = { width: 1280, height: 720 };
const CHROMIUM_ARGS = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--disable-gpu-rasterization',
];
const BUILD_INPUTS = ['src', 'public', 'index.html', 'lab.html', 'vite.config.ts', 'package-lock.json'];
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MIN_PNG_BYTES = 4096;

const RELEASE_STAGES = [
  ['battlefield', 'Coolmath Battlefield'],
  ['bloxorz-platform', 'Bloxorz Board'],
  ['bob-the-robber-level-1', "Bob's First Heist"],
  ['coolmath-planet', 'Coolmath Planet'],
  ['duck-life-world', 'Duck Life Course'],
  ['forest-temple', 'Forest Temple'],
  ['johnny-upgrade-boss', "Johnny's Level"],
  ['papas-pizzeria', "Papa's Pizzeria"],
  ['raft-wars-water', 'Raft War Lagoon'],
  ['run-tunnel', 'Run Tunnel'],
  ['snail-bob-construction', 'Construction Site'],
  ['wheely-trucks', 'Truck Convoy'],
  ['worlds-hardest-game', "World's Hardest Stage"],
];

const SELECTABLE_FIGHTERS = [
  ['papa-louie', 'Papa Louie'],
  ['fireboy', 'Fireboy'],
  ['runner', 'Runner'],
  ['bob-the-robber', 'Bob the Robber'],
  ['snailbob', 'Snail Bob'],
  ['redball', 'Red Ball'],
  ['duck', 'The Duck'],
  ['fluffy', 'Fluffy'],
  ['raftwars', 'Raft Wars Kids'],
  ['bloxorz', 'Bloxorz Block'],
  ['johnny', 'Johnny Upgrade'],
  ['wheely', 'Wheely'],
];

const SCENARIOS = [
  'match-loop',
  'local-multiplayer',
  'fighter-select',
  'stage-select',
  'cpu-items-final-smash',
  'pause-options-controls',
  'audio',
];

function usage() {
  return [
    'Usage:',
    '  verify.mjs launch  [--port 4173] [--build | --no-build] [--state <file>]',
    '  verify.mjs doctor  [--port 4173] [--state <file>]',
    '  verify.mjs drive   [--port 4173] [--scenario match-loop|all|<feature>] [--out <dir>] [--quality lite|full] [--state <file>]',
    '  verify.mjs cleanup [--port 4173] [--out <dir>] [--state <file>]',
    '',
    `Scenarios: ${SCENARIOS.join(', ')}, all`,
  ].join('\n');
}

function parsePort(raw) {
  const input = raw ?? process.env.VERIFY_PORT ?? process.env.PW_PORT ?? '4173';
  const port = Number(input);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error(`Invalid port "${input}": choose an integer between 1024 and 65535`);
  }
  return port;
}

function statePath(port, explicit) {
  return resolve(explicit ?? join(tmpdir(), `verify-coolmathsmash-${port}.json`));
}

function logPath(port) {
  return join(tmpdir(), `verify-coolmathsmash-${port}.log`);
}

function evidenceDir(port, explicit) {
  return resolve(ROOT, explicit ?? process.env.VERIFY_OUT ?? join('captures', `verify-${port}`));
}

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function sha256Text(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function gitSha() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'unknown';
  }
}

function newestMtime(path) {
  const st = statSync(path);
  if (!st.isDirectory()) return st.mtimeMs;
  let newest = st.mtimeMs;
  for (const name of readdirSync(path)) {
    newest = Math.max(newest, newestMtime(join(path, name)));
  }
  return newest;
}

function isDistStale() {
  const built = join(ROOT, 'dist', 'index.html');
  if (!existsSync(built)) return true;
  const builtTime = statSync(built).mtimeMs;
  for (const rel of BUILD_INPUTS) {
    const full = join(ROOT, rel);
    if (existsSync(full) && newestMtime(full) > builtTime) return true;
  }
  return false;
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 1) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function matchesPreviewArgs(argv, port) {
  const hasVite = argv.some((arg) => arg === 'vite.js' || arg.endsWith('/vite.js'));
  const hasPreview = argv.includes('preview');
  const portIndex = argv.indexOf('--port');
  const exactPort = portIndex >= 0 && argv[portIndex + 1] === String(port);
  return hasVite && hasPreview && exactPort;
}

/** Verify that a PID is the vite preview server launched from this checkout on this exact port. */
function inspectOwnedServer(pid, port) {
  if (!isPidAlive(pid)) return { ok: false, reason: `process ${pid} is not running` };
  if (process.platform === 'linux') {
    try {
      const procCwd = readlinkSync(`/proc/${pid}/cwd`);
      if (resolve(procCwd) !== ROOT) {
        return { ok: false, reason: `process ${pid} cwd is ${procCwd}, expected ${ROOT}` };
      }
      const argv = readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').filter(Boolean);
      if (!matchesPreviewArgs(argv, port)) {
        return { ok: false, reason: `process ${pid} command does not match vite preview on port ${port}` };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: `could not inspect /proc/${pid}: ${err.message}` };
    }
  }
  try {
    const line = execFileSync('ps', ['-o', 'command=', '-p', String(pid)], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const argv = line.split(/\s+/).filter(Boolean);
    if (!matchesPreviewArgs(argv, port)) {
      return { ok: false, reason: `process ${pid} command does not match vite preview on port ${port}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: `could not inspect process ${pid}: ${err.message}` };
  }
}

async function fetchStatus(url, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const body = await res.text();
    return { ok: res.ok, status: res.status, body };
  } catch (err) {
    return { ok: false, status: 0, body: '', error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchHead(url, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    const bytes = (await res.arrayBuffer()).byteLength;
    return { ok: res.ok, status: res.status, bytes };
  } catch (err) {
    return { ok: false, status: 0, bytes: 0, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function buildDist() {
  if (!existsSync(VITE_BIN)) {
    throw new Error(`Missing ${VITE_BIN}. Run "npm ci" first.`);
  }
  console.log('Building dist/ with vite build...');
  const res = spawnSync(process.execPath, [VITE_BIN, 'build'], { cwd: ROOT, stdio: 'inherit' });
  if (res.status !== 0) {
    throw new Error(`vite build failed with exit code ${res.status ?? 1}`);
  }
}

async function cmdLaunch(opts) {
  const port = parsePort(opts.port);
  const sFile = statePath(port, opts.state);
  const lFile = logPath(port);
  const url = `http://127.0.0.1:${port}`;

  if (!existsSync(join(ROOT, 'package.json'))) {
    throw new Error(`Could not find package.json at ${ROOT}`);
  }
  if (!existsSync(VITE_BIN)) {
    throw new Error(`Dependencies not installed (${VITE_BIN} missing). Run "npm ci" first.`);
  }

  if (existsSync(sFile)) {
    let existing = null;
    try {
      existing = JSON.parse(readFileSync(sFile, 'utf8'));
    } catch {
      // Unreadable state file will be replaced below.
    }
    if (existing?.pid && isPidAlive(existing.pid)) {
      const ownerCwd = existing.cwd ? resolve(existing.cwd) : null;
      if (ownerCwd && ownerCwd !== ROOT) {
        throw new Error(
          `Port ${port} is owned by another checkout (${ownerCwd}, pid ${existing.pid}). Pick another port with VERIFY_PORT or --port.`,
        );
      }
      const check = inspectOwnedServer(existing.pid, port);
      if (check.ok) {
        throw new Error(
          `Preview server for port ${port} is already running (pid ${existing.pid}). Run cleanup or pick another port with --port.`,
        );
      }
    }
    rmSync(sFile, { force: true });
  }

  const probe = await fetchStatus(`${url}/`, 800);
  if (probe.status > 0) {
    throw new Error(
      `Port ${port} is already in use by another process (HTTP ${probe.status}). Choose a free port with VERIFY_PORT or --port.`,
    );
  }

  if (opts.build || (!opts['no-build'] && isDistStale())) {
    buildDist();
  }
  const builtIndex = join(ROOT, 'dist', 'index.html');
  if (!existsSync(builtIndex)) {
    throw new Error('dist/index.html is missing. Re-run launch without --no-build.');
  }

  const indexHash = sha256File(builtIndex);
  const logFd = openSync(lFile, 'w');
  let child;
  try {
    child = spawn(
      process.execPath,
      [VITE_BIN, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
      { cwd: ROOT, detached: true, stdio: ['ignore', logFd, logFd] },
    );
  } finally {
    closeSync(logFd);
  }
  child.unref();

  const pid = child.pid;
  const deadline = Date.now() + 15_000;
  let ready = false;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) break;
    const res = await fetchStatus(`${url}/`, 1000);
    if (res.ok && res.body.includes('<title>Coolmath Smash</title>') && sha256Text(res.body) === indexHash) {
      ready = true;
      break;
    }
    await sleep(150);
  }

  if (!ready) {
    const owned = inspectOwnedServer(pid, port);
    if (owned.ok) {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        // Already exited.
      }
    }
    const tail = existsSync(lFile) ? readFileSync(lFile, 'utf8').trim() : '(no log output)';
    throw new Error(`Preview server failed to become ready on ${url}:\n${tail}`);
  }

  const state = {
    pid,
    port,
    url,
    cwd: ROOT,
    gitSha: gitSha(),
    indexHash,
    startedAt: new Date().toISOString(),
    logFile: lFile,
  };
  writeFileSync(sFile, `${JSON.stringify(state, null, 2)}\n`);
  console.log(`LAUNCH OK: ${url} (pid ${pid}, build ${state.gitSha}, state ${sFile})`);
}

async function runDoctorChecks(port, explicitState) {
  const sFile = statePath(port, explicitState);
  const failures = [];
  if (!existsSync(sFile)) {
    return {
      ok: false,
      state: null,
      failures: [`No verification server state at ${sFile}. Run launch first.`],
    };
  }
  let state;
  try {
    state = JSON.parse(readFileSync(sFile, 'utf8'));
  } catch (err) {
    return { ok: false, state: null, failures: [`Unreadable state file ${sFile}: ${err.message}`] };
  }
  if (!state.cwd || resolve(state.cwd) !== ROOT) {
    failures.push(`State file belongs to ${state.cwd || '(missing cwd)'}, not this checkout (${ROOT}).`);
  }
  const owned = inspectOwnedServer(state.pid, port);
  if (!owned.ok) failures.push(`Server process check failed: ${owned.reason}.`);

  const builtIndex = join(ROOT, 'dist', 'index.html');
  if (!existsSync(builtIndex)) {
    failures.push('dist/index.html is missing. Run launch to build dist/.');
  } else if (isDistStale()) {
    failures.push('dist/ is older than source files. Run cleanup and launch to rebuild.');
  }

  const url = `http://127.0.0.1:${port}`;
  const home = await fetchStatus(`${url}/`);
  if (!home.ok) {
    failures.push(`GET ${url}/ failed (status ${home.status}${home.error ? `: ${home.error}` : ''}).`);
  } else {
    if (!home.body.includes('<title>Coolmath Smash</title>')) {
      failures.push(`GET ${url}/ did not serve Coolmath Smash HTML.`);
    }
    if (existsSync(builtIndex) && sha256Text(home.body) !== sha256File(builtIndex)) {
      failures.push(`Served index.html on port ${port} does not match dist/index.html.`);
    }
  }

  const lab = await fetchStatus(`${url}/lab.html`);
  if (!lab.ok) {
    failures.push(`GET ${url}/lab.html failed (status ${lab.status}).`);
  }

  const audioProbe = await fetchHead(`${url}/audio/music/menu.mp3`);
  if (!audioProbe.ok || audioProbe.bytes <= 0) {
    failures.push(
      `GET ${url}/audio/music/menu.mp3 failed (status ${audioProbe.status}, bytes ${audioProbe.bytes}).`,
    );
  }

  const browserBin = chromium.executablePath();
  if (!browserBin || !existsSync(browserBin)) {
    failures.push(
      `Playwright Chromium binary not found (${browserBin || 'unset'}). Run "npx playwright install chromium".`,
    );
  }

  return { ok: failures.length === 0, state, failures };
}

async function cmdDoctor(opts) {
  const port = parsePort(opts.port);
  const res = await runDoctorChecks(port, opts.state);
  if (!res.ok) {
    console.error(`DOCTOR FAIL (port ${port}):`);
    for (const msg of res.failures) console.error(`  - ${msg}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `DOCTOR OK: ${res.state.url} (pid ${res.state.pid}, build ${res.state.gitSha}, dist synced, audio assets ready, chromium ready)`,
  );
}

async function cmdCleanup(opts) {
  const port = parsePort(opts.port);
  const sFile = statePath(port, opts.state);
  const lFile = logPath(port);
  const outDir = evidenceDir(port, opts.out);

  if (!existsSync(sFile)) {
    console.log(`CLEANUP OK: no active server state for port ${port}.`);
  } else {
    let state;
    try {
      state = JSON.parse(readFileSync(sFile, 'utf8'));
    } catch {
      state = null;
    }
    const ownerCwd = state?.cwd ? resolve(state.cwd) : null;
    if (ownerCwd && ownerCwd !== ROOT && state?.pid && isPidAlive(state.pid)) {
      throw new Error(
        `Refusing cleanup on port ${port}: server pid ${state.pid} belongs to another checkout (${ownerCwd}).`,
      );
    }
    let removeStateFiles = true;
    if (state?.pid) {
      const owned = inspectOwnedServer(state.pid, port);
      if (owned.ok) {
        process.kill(state.pid, 'SIGTERM');
        const deadline = Date.now() + 5000;
        while (Date.now() < deadline && isPidAlive(state.pid)) {
          await sleep(100);
        }
        if (isPidAlive(state.pid) && inspectOwnedServer(state.pid, port).ok) {
          process.kill(state.pid, 'SIGKILL');
          await sleep(150);
        }
        if (isPidAlive(state.pid)) {
          throw new Error(`Failed to stop preview server pid ${state.pid} on port ${port}`);
        }
        console.log(`CLEANUP OK: stopped preview server pid ${state.pid} on port ${port}.`);
      } else if (isPidAlive(state.pid)) {
        removeStateFiles = false;
        console.log(
          `CLEANUP OK: skipped signaling pid ${state.pid} (${owned.reason}); left state untouched.`,
        );
      } else {
        console.log(`CLEANUP OK: cleared stale state for exited pid ${state.pid} on port ${port}.`);
      }
    }
    if (removeStateFiles) {
      rmSync(sFile, { force: true });
      if (state?.logFile) rmSync(state.logFile, { force: true });
      rmSync(lFile, { force: true });
    }
  }

  if (existsSync(outDir)) {
    const pngs = countPngs(outDir);
    console.log(
      `Evidence preserved at ${relative(ROOT, outDir)} (${pngs} PNG file${pngs === 1 ? '' : 's'}).`,
    );
  }
}

function countPngs(dir) {
  let count = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) count += countPngs(p);
    else if (entry.name.endsWith('.png')) count++;
  }
  return count;
}

// ---------------------------------------------------------------------------
// Playwright driving helpers
// ---------------------------------------------------------------------------

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

async function waitForCondition(fn, timeoutMs, description) {
  const deadline = Date.now() + timeoutMs;
  let lastVal;
  while (Date.now() < deadline) {
    lastVal = await fn();
    if (lastVal) return lastVal;
    await sleep(60);
  }
  throw new Error(
    `Timed out after ${timeoutMs} ms waiting for: ${description} (last=${JSON.stringify(lastVal)})`,
  );
}

async function nextFrames(page, count = 2) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let left = n;
        const step = () => {
          if (--left <= 0) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    count,
  );
}

async function pressMenuKey(page, code) {
  await page.keyboard.press(code);
  await nextFrames(page, 2);
}

async function holdKeysUntil(page, codes, predicate, timeoutMs, description) {
  for (const code of codes) await page.keyboard.down(code);
  try {
    return await waitForCondition(predicate, timeoutMs, description);
  } finally {
    for (const code of [...codes].reverse()) {
      await page.keyboard.up(code).catch(() => {});
    }
  }
}

async function pulseKeyUntil(page, heldCodes, tapCode, predicate, timeoutMs, description) {
  for (const code of heldCodes) await page.keyboard.down(code);
  try {
    if (heldCodes.length > 0) await waitSimFrames(page, 2, 10_000).catch(() => {});
    const deadline = Date.now() + timeoutMs;
    let lastVal;
    while (Date.now() < deadline) {
      await page.keyboard.down(tapCode);
      await waitSimFrames(page, 2, Math.min(10_000, Math.max(1000, deadline - Date.now()))).catch(() => {});
      await page.keyboard.up(tapCode);
      const checkUntil = Math.min(deadline, Date.now() + 1200);
      while (Date.now() < checkUntil) {
        lastVal = await predicate();
        if (lastVal) return lastVal;
        await sleep(60);
      }
    }
    throw new Error(
      `Timed out after ${timeoutMs} ms waiting for: ${description} (last=${JSON.stringify(lastVal)})`,
    );
  } finally {
    await page.keyboard.up(tapCode).catch(() => {});
    for (const code of [...heldCodes].reverse()) {
      await page.keyboard.up(code).catch(() => {});
    }
  }
}

async function shot(page, outDir, filename) {
  const fullPath = join(outDir, filename);
  mkdirSync(resolve(fullPath, '..'), { recursive: true });
  const bytes = await page.screenshot({ path: fullPath, animations: 'disabled', timeout: 60_000 });
  assert(bytes.subarray(0, 8).equals(PNG_MAGIC), `Screenshot ${filename} is not a valid PNG`);
  assert(
    bytes.length >= MIN_PNG_BYTES,
    `Screenshot ${filename} is too small (${bytes.length} bytes), indicating a blank or broken render`,
  );
  return { file: filename, bytes: bytes.length };
}

async function bootPage(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.locator('body[data-ready="true"]').waitFor({ timeout: 60_000 });
  const canvas = page.locator('#app canvas');
  await canvas.waitFor({ state: 'visible', timeout: 30_000 });
  const box = await canvas.boundingBox();
  assert(
    box && box.width > 100 && box.height > 100,
    `Game canvas has invalid bounds: ${JSON.stringify(box)}`,
  );
}

async function openCssFromTitle(page, baseUrl, query = '') {
  await bootPage(page, `${baseUrl}/${query}`);
  await page.locator('.title-screen').waitFor({ state: 'visible', timeout: 15_000 });
  await pressMenuKey(page, 'Enter');
  await page.locator('.main-menu').waitFor({ state: 'visible', timeout: 15_000 });
  await pressMenuKey(page, 'Enter');
  await page.locator('.css-screen').waitFor({ state: 'visible', timeout: 15_000 });
}

async function holdCountdownAndAdvanceToGo(page, outDir, countdownShot, goShot, expectClockPrefix) {
  await page.evaluate(() => window.__smash.setManual(true));
  await page.locator('.callout-slot[data-label="3"] svg').waitFor({ state: 'visible', timeout: 30_000 });
  if (expectClockPrefix) {
    const clock = (await page.locator('.match-clock').textContent())?.trim() ?? '';
    assert(
      clock.startsWith(expectClockPrefix),
      `Expected clock starting at ${expectClockPrefix}, got "${clock}"`,
    );
  }
  const shots = [];
  if (countdownShot) shots.push(await shot(page, outDir, countdownShot));
  await page.evaluate(() => {
    const h = window.__smash;
    h.step(Math.max(0, 180 - h.frame()));
  });
  await page.locator('.callout-slot[data-label="GO!"]').waitFor({ state: 'attached', timeout: 30_000 });
  await page.evaluate(() => window.__smash.render());
  if (goShot) shots.push(await shot(page, outDir, goShot));
  await page.evaluate(() => window.__smash.setManual(false));
  return shots;
}

async function waitSimFrames(page, delta, timeoutMs = 30_000) {
  const start = await page.evaluate(() => window.__smash.frame());
  await waitForCondition(
    () => page.evaluate((target) => window.__smash.frame() >= target, start + delta),
    timeoutMs,
    `simulation advancing ${delta} frames from ${start}`,
  );
}

/**
 * Snapshot the state needed by the Coolmath Planet steering loop.
 */
async function readItemSnapshot(page) {
  return page.evaluate(() => {
    const st = window.__smash.getState();
    const p1 = st.fighters[0];
    const p2 = st.fighters[1];
    const planet = st.entities.find((e) => e.kind === 'item/coolmath-planet');
    return {
      frame: st.frame,
      advanced: 0,
      ready: p1.finalReady,
      cpuReady: p2?.finalReady ?? false,
      p1: {
        x: p1.pos.x,
        y: p1.pos.y,
        vx: p1.vel.x,
        vy: p1.vel.y,
        grounded: p1.ground !== null,
        onPlatform: p1.ground?.kind === 'platform' || p1.ground?.kind === 'entity',
        jumpsUsed: p1.jumpsUsed,
        action: p1.action,
        move: p1.move,
        hitstun: p1.hitstun,
        stocks: p1.stocks,
      },
      planet: planet
        ? {
            x: planet.pos.x,
            y: planet.pos.y,
            vx: planet.vel.x,
            vy: planet.vel.y,
            hp: planet.hp,
            age: planet.age,
          }
        : null,
    };
  });
}

/**
 * Unfreeze the live match loop for a single animation frame so FixedLoop steps 1 to 5 simulation frames
 * through game.inputSource (reading real KeyboardState events and the real CPU), then freeze again before
 * returning the updated state snapshot.
 */
async function advanceLiveTick(page, timeoutMs = 15_000) {
  return page.evaluate((limitMs) => {
    const h = window.__smash;
    const start = h.frame();
    const deadline = performance.now() + limitMs;
    h.setManual(false);
    return new Promise((resolve, reject) => {
      const check = () => {
        const now = h.frame();
        if (now > start) {
          h.setManual(true);
          const st = h.getState();
          const p1 = st.fighters[0];
          const p2 = st.fighters[1];
          const planet = st.entities.find((e) => e.kind === 'item/coolmath-planet');
          resolve({
            frame: now,
            advanced: now - start,
            ready: p1.finalReady,
            cpuReady: p2?.finalReady ?? false,
            p1: {
              x: p1.pos.x,
              y: p1.pos.y,
              vx: p1.vel.x,
              vy: p1.vel.y,
              grounded: p1.ground !== null,
              onPlatform: p1.ground?.kind === 'platform' || p1.ground?.kind === 'entity',
              jumpsUsed: p1.jumpsUsed,
              action: p1.action,
              move: p1.move,
              hitstun: p1.hitstun,
              stocks: p1.stocks,
            },
            planet: planet
              ? {
                  x: planet.pos.x,
                  y: planet.pos.y,
                  vx: planet.vel.x,
                  vy: planet.vel.y,
                  hp: planet.hp,
                  age: planet.age,
                }
              : null,
          });
          return;
        }
        if (performance.now() > deadline) {
          h.setManual(true);
          reject(new Error(`Simulation stalled at frame ${start} for ${limitMs} ms`));
          return;
        }
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });
  }, timeoutMs);
}

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

async function runMatchLoop(page, baseUrl, outDir, quality) {
  const steps = [];
  const record = async (name, fn) => {
    const t0 = Date.now();
    try {
      const detail = await fn();
      steps.push({ step: name, ok: true, ms: Date.now() - t0, ...detail });
      console.log(`  PASS  match-loop/${name} (${Date.now() - t0} ms)`);
    } catch (err) {
      throw new Error(`match-loop/${name}: ${err.message}`, { cause: err });
    }
  };

  await record('title', async () => {
    await bootPage(page, `${baseUrl}/?debug&quality=${quality}`);
    await page.locator('.title-screen').waitFor({ state: 'visible', timeout: 15_000 });
    const pressText = (await page.locator('.title-press').textContent())?.trim();
    assert(pressText === 'Press Start', `Expected title prompt "Press Start", got "${pressText}"`);
    return { shot: await shot(page, outDir, '01-title.png') };
  });

  await record('main-menu', async () => {
    await pressMenuKey(page, 'Enter');
    await page.locator('.main-menu').waitFor({ state: 'visible', timeout: 15_000 });
    const focused = (await page.locator('.menu-tile.is-focus').textContent())?.trim() ?? '';
    assert(focused.includes('Smash'), `Expected Smash tile focused on main menu, got "${focused}"`);
    return { shot: await shot(page, outDir, '02-main-menu.png') };
  });

  await record('character-select', async () => {
    await pressMenuKey(page, 'Enter');
    await page.locator('.css-screen').waitFor({ state: 'visible', timeout: 15_000 });
    assert((await page.locator('.css-panel').count()) === 2, 'Expected 2 default panels on character select');
    assert(await page.locator('.css-ready').isHidden(), 'Ready banner should stay hidden before P1 picks');

    // P1 picks Fireboy.
    await page.locator('[data-key="tile:fireboy"]').click();
    const p1Name = (await page.locator('.css-panel').nth(0).locator('.css-name').textContent())?.trim();
    assert(p1Name === 'Fireboy', `Expected P1 panel name "Fireboy", got "${p1Name}"`);

    // Convert slot 2 from CPU to P2 (Keyboard 2), then press J so P2 picks.
    await page.locator('[data-key="panel:1:type"]').click();
    const p2Text = (await page.locator('.css-panel').nth(1).textContent()) ?? '';
    assert(p2Text.includes('Keyboard 2'), `Expected slot 2 to show Keyboard 2, got "${p2Text}"`);
    assert(await page.locator('.css-ready').isHidden(), 'Ready banner should hide until P2 picks');

    await pressMenuKey(page, 'KeyJ');
    const p2Name = (await page.locator('.css-panel').nth(1).locator('.css-name').textContent())?.trim();
    assert(
      p2Name && p2Name !== 'Choose',
      `Expected P2 to pick a fighter after pressing J, still saw "${p2Name}"`,
    );
    await page.locator('.css-ready').waitFor({ state: 'visible', timeout: 10_000 });
    return { p1: p1Name, p2: p2Name, shot: await shot(page, outDir, '03-character-select.png') };
  });

  await record('stage-select', async () => {
    await pressMenuKey(page, 'Enter');
    await page.locator('.ss-screen').waitFor({ state: 'visible', timeout: 15_000 });
    // Focus the Stock rule row and step Stock from 3 to 1 with ArrowLeft (arrows animate horizontally while focused).
    await page.locator('.ss-rule[data-rule="stocks"]').hover();
    await pressMenuKey(page, 'ArrowLeft');
    await pressMenuKey(page, 'ArrowLeft');
    const pill = (await page.locator('.ss-pill-text').textContent())?.trim();
    assert(pill === '1 Stock · 7:00', `Expected rules pill "1 Stock · 7:00", got "${pill}"`);
    const s = await shot(page, outDir, '04-stage-select.png');
    await page.locator('.ss-tile[data-stage="battlefield"]').click();
    await page.locator('.match-screen').waitFor({ state: 'visible', timeout: 20_000 });
    return { pill, shot: s };
  });

  let firstSeed = 0;
  await record('match-countdown-and-go', async () => {
    const shots = await holdCountdownAndAdvanceToGo(page, outDir, '05-countdown.png', '06-go.png', '7:00');
    const cfg = await page.evaluate(() => window.__smash.getState().config);
    firstSeed = cfg.seed;
    assert(cfg.stage === 'battlefield', `Expected stage "battlefield", got "${cfg.stage}"`);
    assert(cfg.stocks === 1, `Expected 1 stock, got ${cfg.stocks}`);
    assert(
      cfg.ports[0]?.fighter === 'fireboy',
      `Expected P1 fighter "fireboy", got "${cfg.ports[0]?.fighter}"`,
    );
    return { seed: firstSeed, shots };
  });

  await record('match-live-input', async () => {
    const startX = await page.evaluate(() => window.__smash.getState().fighters[0].pos.x);
    await holdKeysUntil(
      page,
      ['KeyD'],
      () => page.evaluate((x0) => window.__smash.getState().fighters[0].pos.x > x0 + 25, startX),
      30_000,
      'P1 moving right with KeyD',
    );
    await holdKeysUntil(
      page,
      ['KeyF'],
      () => page.evaluate(() => window.__smash.getState().fighters[0].move !== null),
      15_000,
      'P1 attacking with KeyF',
    );
    return { shot: await shot(page, outDir, '07-match-play.png') };
  });

  await record('pause-and-resume', async () => {
    await holdKeysUntil(
      page,
      ['Escape'],
      () => page.locator('.pause-layer').isVisible(),
      15_000,
      'pause overlay opening via Escape',
    );
    const items = await page.locator('.pause-item').allTextContents();
    assert(
      items.join(',') === 'Resume,Controls,Settings,Restart,Quit',
      `Expected pause items Resume,Controls,Settings,Restart,Quit, got "${items.join(',')}"`,
    );
    const pausedFrame = await page.evaluate(() => window.__smash.frame());
    await sleep(300);
    const stillPaused = await page.evaluate(() => window.__smash.frame());
    assert(
      stillPaused === pausedFrame,
      `Simulation kept advancing while paused (${pausedFrame} -> ${stillPaused})`,
    );
    const s = await shot(page, outDir, '08-pause.png');

    await holdKeysUntil(
      page,
      ['Escape'],
      () => page.locator('.pause-layer').isHidden(),
      15_000,
      'pause overlay closing via Escape',
    );
    await waitForCondition(
      () => page.evaluate((f) => window.__smash.frame() > f, pausedFrame),
      15_000,
      'simulation resuming after unpause',
    );
    return { pausedFrame, shot: s };
  });

  await record('ko-and-game-callout', async () => {
    // Drive P2 off Coolmath Battlefield's right ledge with real ArrowRight (+ ArrowDown once past edge).
    await page.keyboard.down('ArrowRight');
    let holdingDown = false;
    try {
      await waitForCondition(
        async () => {
          const state = await page.evaluate(() => {
            const p2 = window.__smash.getState().fighters[1];
            return { x: p2.pos.x, stocks: p2.stocks };
          });
          if (!holdingDown && state.x > 82) {
            await page.keyboard.down('ArrowDown');
            holdingDown = true;
          }
          return page.locator('.is-finale svg.callout').isVisible();
        },
        60_000,
        'P2 KO and GAME! callout via real ArrowRight key press',
      );
    } finally {
      if (holdingDown) await page.keyboard.up('ArrowDown').catch(() => {});
      await page.keyboard.up('ArrowRight').catch(() => {});
    }
    const stocks = await page.evaluate(() => window.__smash.getState().fighters.map((f) => f.stocks));
    assert(stocks[0] === 1 && stocks[1] === 0, `Expected final stocks [1, 0], got ${JSON.stringify(stocks)}`);
    return { stocks, shot: await shot(page, outDir, '09-ko-game.png') };
  });

  await record('results-winner-and-cards', async () => {
    await page.locator('.results-screen[data-phase="winner"]').waitFor({ state: 'visible', timeout: 30_000 });
    const winnerName = (await page.locator('.winner-name').textContent())?.trim();
    assert(winnerName === 'Fireboy', `Expected winner "Fireboy", got "${winnerName}"`);
    const sWinner = await shot(page, outDir, '10-results-winner.png');

    await pressMenuKey(page, 'Enter');
    await page.locator('.results-screen[data-phase="cards"]').waitFor({ state: 'visible', timeout: 15_000 });
    const cardCount = await page.locator('.result-card').count();
    assert(cardCount === 2, `Expected 2 result cards, got ${cardCount}`);
    const fireboyCard = page.locator('.card-art[data-fighter="fireboy"]');
    await fireboyCard.waitFor({ state: 'visible', timeout: 5_000 });
    const focusedBtn = (await page.locator('.results-button.is-focus').textContent())?.trim();
    assert(focusedBtn === 'Rematch', `Expected "Rematch" focused on results cards, got "${focusedBtn}"`);
    const sCards = await shot(page, outDir, '11-results-cards.png');
    return { winnerName, shots: [sWinner, sCards] };
  });

  await record('rematch', async () => {
    await pressMenuKey(page, 'Enter');
    await page.locator('.match-screen').waitFor({ state: 'visible', timeout: 20_000 });
    await page.evaluate(() => window.__smash.setManual(true));
    await page.locator('.callout-slot[data-label="3"] svg').waitFor({ state: 'visible', timeout: 30_000 });
    const rematchState = await page.evaluate(() => ({
      seed: window.__smash.getState().config.seed,
      stocks: window.__smash.getState().fighters.map((f) => f.stocks),
    }));
    assert(
      rematchState.stocks[0] === 1 && rematchState.stocks[1] === 1,
      `Expected rematch stocks [1, 1], got ${JSON.stringify(rematchState.stocks)}`,
    );
    assert(rematchState.seed !== firstSeed, `Expected rematch to roll a new seed (still ${firstSeed})`);
    const s = await shot(page, outDir, '12-rematch.png');
    await page.evaluate(() => window.__smash.setManual(false));
    return { rematchSeed: rematchState.seed, shot: s };
  });

  await record('quit-to-character-select', async () => {
    await holdKeysUntil(
      page,
      ['Escape'],
      () => page.locator('.pause-layer').isVisible(),
      15_000,
      'pause overlay opening before Quit',
    );
    await page.getByRole('button', { name: 'Quit' }).click();
    await page.locator('.css-screen').waitFor({ state: 'visible', timeout: 15_000 });
    const panels = await page.locator('.css-panel').count();
    assert(panels === 2, `Expected 2 player panels after Quit, got ${panels}`);
    return { shot: await shot(page, outDir, '13-quit-css.png') };
  });

  return steps;
}

async function runLocalMultiplayer(page, baseUrl, outDir, quality) {
  const steps = [];
  await openCssFromTitle(page, baseUrl, `/?debug&quality=${quality}`);

  // Cycle P1's controller pill while P1 is the sole human, then return to Keyboard 1.
  const p1DeviceBtn = page.locator('[data-key="panel:0:device"]');
  const initialDevice = (await p1DeviceBtn.textContent())?.trim();
  await p1DeviceBtn.click();
  const cycledDevice = (await p1DeviceBtn.textContent())?.trim();
  assert(cycledDevice !== initialDevice, `Device cycle did not change from "${initialDevice}"`);
  for (let i = 0; i < 6; i++) {
    if (((await p1DeviceBtn.textContent()) ?? '').includes('Keyboard 1')) break;
    await p1DeviceBtn.click();
  }
  assert(
    ((await p1DeviceBtn.textContent()) ?? '').includes('Keyboard 1'),
    'Could not cycle P1 back to Keyboard 1',
  );

  // Path 1: P2 joins directly by pressing J (inserts P2 ahead of CPU -> 3 panels).
  await pressMenuKey(page, 'KeyJ');
  const platesAfterJ = await page.locator('.css-plate-label').allTextContents();
  assert(
    platesAfterJ.join(',') === 'P1,P2,CPU',
    `Direct J join should produce P1,P2,CPU, got ${platesAfterJ.join(',')}`,
  );
  const p2PanelText = (await page.locator('.css-panel').nth(1).textContent()) ?? '';
  assert(
    p2PanelText.includes('Keyboard 2'),
    `Direct J join should assign Keyboard 2 to panel 2, got "${p2PanelText}"`,
  );
  const handLabels = await page.locator('.css-hand > span').allTextContents();
  assert(
    handLabels.join(',') === 'P1,P2',
    `Direct J join should show P1 and P2 hand cursors, got ${handLabels.join(',')}`,
  );
  assert(await page.locator('.css-ready').isHidden(), 'Ready banner should stay hidden after P2 joins');
  const s1 = await shot(page, outDir, 'mp-01-join-j.png');
  steps.push({ step: 'direct-j-join', ok: true, plates: platesAfterJ, shot: s1 });

  // Add a 4th slot (+ CPU), confirm max 4 hides .css-add, then remove both CPUs for 1v1 human test.
  await page.locator('.css-add').click();
  assert((await page.locator('.css-panel').count()) === 4, 'Expected 4 panels after clicking + CPU');
  assert((await page.locator('.css-add').count()) === 0, '+ CPU button should disappear at 4 players');
  const s2 = await shot(page, outDir, 'mp-02-four-players.png');
  await page.locator('.css-panel').nth(3).locator('.css-remove').click();
  await page.locator('.css-panel').nth(2).locator('.css-remove').click();
  assert((await page.locator('.css-panel').count()) === 2, 'Expected 2 human panels after removing CPUs');

  // Pick both fighters and launch a live 2P match to confirm independent keyboard control.
  await page.locator('[data-key="tile:fireboy"]').click();
  assert(
    await page.locator('.css-ready').isHidden(),
    'Ready banner should stay hidden after P1 picks until P2 picks',
  );
  await pressMenuKey(page, 'KeyJ');
  await page.locator('.css-ready').waitFor({ state: 'visible', timeout: 10_000 });
  const s3 = await shot(page, outDir, 'mp-03-ready-2p.png');

  await pressMenuKey(page, 'Enter');
  await page.locator('.ss-screen').waitFor({ state: 'visible', timeout: 15_000 });
  await page.locator('.ss-tile[data-stage="battlefield"]').click();
  await page.locator('.match-screen').waitFor({ state: 'visible', timeout: 20_000 });
  await holdCountdownAndAdvanceToGo(page, outDir);

  const before = await page.evaluate(() => window.__smash.getState().fighters.map((f) => f.pos.x));
  await holdKeysUntil(
    page,
    ['KeyD', 'ArrowLeft'],
    () =>
      page.evaluate(([x0, x1]) => {
        const fs = window.__smash.getState().fighters;
        return fs[0].pos.x > x0 + 15 && fs[1].pos.x < x1 - 15;
      }, before),
    30_000,
    'both P1 (KeyD) and P2 (ArrowLeft) moving independently in match',
  );
  const s4 = await shot(page, outDir, 'mp-04-match-2p.png');
  steps.push({ step: 'both-players-control', ok: true, shots: [s2, s3, s4] });
  console.log('  PASS  local-multiplayer');
  return steps;
}

async function runFighterSelect(page, baseUrl, outDir, quality) {
  const steps = [];
  await openCssFromTitle(page, baseUrl, `/?debug&quality=${quality}`);

  assert((await page.locator('.css-tile.is-locked').count()) === 0, 'Expected zero locked fighter tiles');
  const tileKeys = await page.locator('.css-tile').evaluateAll((els) => els.map((el) => el.dataset.key));
  for (const [id] of SELECTABLE_FIGHTERS) {
    assert(tileKeys.includes(`tile:${id}`), `Missing fighter tile for "${id}"`);
  }
  assert(tileKeys.includes('tile:random'), 'Missing Random fighter tile');
  assert(!tileKeys.includes('tile:watergirl'), 'Watergirl should not appear as a selectable tile');

  // Pick, undo with G, re-pick Fireboy, cycle costume with T, and assign CPU mirror to confirm unique costumes.
  await page.locator('[data-key="tile:papa-louie"]').click();
  await pressMenuKey(page, 'KeyG');
  assert(
    (await page.locator('.css-panel').nth(0).locator('.css-name').textContent())?.trim() === 'Choose',
    'Pressing G did not undo P1 fighter pick',
  );
  await page.locator('[data-key="tile:fireboy"]').click();
  const p1Panel = page.locator('.css-panel').nth(0);
  const p1Portrait = p1Panel.locator('.css-panel-portrait[data-fighter="fireboy"]');
  await p1Portrait.waitFor({ state: 'visible', timeout: 5_000 });
  const tileFill = await page.locator('[data-key="tile:fireboy"] path').first().getAttribute('fill');
  const portraitFillBefore = await p1Portrait.locator('path').first().getAttribute('fill');
  const activeBefore = await p1Panel
    .locator('.css-swatch')
    .evaluateAll((els) => els.findIndex((el) => el.classList.contains('is-on')));
  await pressMenuKey(page, 'KeyT');
  const activeAfter = await p1Panel
    .locator('.css-swatch')
    .evaluateAll((els) => els.findIndex((el) => el.classList.contains('is-on')));
  assert(activeAfter !== activeBefore, 'Pressing T did not cycle Fireboy costume swatch');
  const portraitFillAfter = await p1Portrait.locator('path').first().getAttribute('fill');
  assert(
    portraitFillAfter !== portraitFillBefore,
    `Cycling Fireboy costume did not update the panel portrait fill (still ${portraitFillBefore})`,
  );
  const tileFillAfter = await page.locator('[data-key="tile:fireboy"] path').first().getAttribute('fill');
  assert(
    tileFillAfter === tileFill,
    `Roster tile fill should remain default after costume change (${tileFill} -> ${tileFillAfter})`,
  );

  // Assign Fireboy to the CPU via its token and verify the CPU takes a different costume swatch.
  await page.locator('[data-key="panel:1:token"]').click();
  await page.locator('[data-key="tile:fireboy"]').click();
  const cpuActive = await page
    .locator('.css-panel')
    .nth(1)
    .locator('.css-swatch')
    .evaluateAll((els) => els.findIndex((el) => el.classList.contains('is-on')));
  assert(cpuActive !== activeAfter, 'Mirror match CPU took the same costume swatch as P1');
  const s1 = await shot(page, outDir, 'fighter-01-grid-costume.png');
  steps.push({ step: 'roster-and-costumes', ok: true, count: SELECTABLE_FIGHTERS.length, shot: s1 });

  // Launch Battlefield and verify Fireboy -> Watergirl -> Fireboy swap with real S + G keys.
  await pressMenuKey(page, 'Enter');
  await page.locator('.ss-screen').waitFor({ state: 'visible', timeout: 15_000 });
  await page.locator('.ss-tile[data-stage="battlefield"]').click();
  await page.locator('.match-screen').waitFor({ state: 'visible', timeout: 20_000 });
  const goShots = await holdCountdownAndAdvanceToGo(page, outDir, null, 'fighter-02-fireboy.png');
  const s2 = goShots[0];

  const initialFighter = await page.evaluate(() => window.__smash.getState().fighters[0].fighter);
  assert(initialFighter === 'fireboy', `Expected P1 to start as fireboy, got "${initialFighter}"`);

  await pulseKeyUntil(
    page,
    ['KeyS'],
    'KeyG',
    () => page.evaluate(() => window.__smash.getState().fighters[0].fighter === 'watergirl'),
    30_000,
    'Fireboy swapping to Watergirl via S + G',
  );
  const s3 = await shot(page, outDir, 'fighter-03-watergirl.png');

  // Wait for swap FAF (51 frames from start, ~33 frames after transform), then swap back to Fireboy.
  await waitSimFrames(page, 40);
  await pulseKeyUntil(
    page,
    ['KeyS'],
    'KeyG',
    () => page.evaluate(() => window.__smash.getState().fighters[0].fighter === 'fireboy'),
    30_000,
    'Watergirl swapping back to Fireboy via S + G',
  );
  const s4 = await shot(page, outDir, 'fighter-04-swap-back.png');
  steps.push({ step: 'fireboy-watergirl-swap', ok: true, shots: [s2, s3, s4] });
  console.log('  PASS  fighter-select');
  return steps;
}

async function runStageSelect(page, baseUrl, outDir, quality) {
  const steps = [];
  // Open without ?debug so the stage list reflects the exact 13 release stages + Random.
  await openCssFromTitle(page, baseUrl, `/?quality=${quality}`);
  await page.locator('[data-key="tile:fireboy"]').click();
  await pressMenuKey(page, 'Enter');
  await page.locator('.ss-screen').waitFor({ state: 'visible', timeout: 15_000 });

  const tiles = await page.locator('.ss-tile').evaluateAll((els) =>
    els.map((el) => ({
      id: el.dataset.stage,
      name: el.querySelector('.ss-tile-name')?.textContent?.trim() ?? '',
    })),
  );
  assert(
    tiles.length === RELEASE_STAGES.length + 1,
    `Expected ${RELEASE_STAGES.length + 1} stage tiles (Random + 13 stages), got ${tiles.length}`,
  );
  assert(tiles[0]?.id === 'random', `Expected first tile to be random, got ${tiles[0]?.id}`);
  for (const [id, name] of RELEASE_STAGES) {
    const found = tiles.find((t) => t.id === id);
    assert(found, `Missing release stage tile "${id}"`);
    assert(found.name === name, `Stage "${id}" label mismatch: expected "${name}", got "${found.name}"`);
  }

  // Hover a few stages to confirm preview name updates cleanly.
  for (const [id, name] of [
    ['wheely-trucks', 'Truck Convoy'],
    ['papas-pizzeria', "Papa's Pizzeria"],
    ['worlds-hardest-game', "World's Hardest Stage"],
  ]) {
    await page.locator(`.ss-tile[data-stage="${id}"]`).hover();
    const preview = (await page.locator('.ss-preview-name').textContent())?.trim();
    assert(preview === name, `Hovering ${id} did not update preview name to "${name}" (got "${preview}")`);
  }
  const s1 = await shot(page, outDir, 'stage-01-grid.png');

  // Toggle rules (Stock 3 -> 4, Items Off -> On), verify pill and persistence across Back to CSS.
  await page.locator('.ss-rule[data-rule="stocks"]').hover();
  await pressMenuKey(page, 'ArrowRight');
  await page.locator('.ss-rule[data-rule="items"]').hover();
  await pressMenuKey(page, 'ArrowRight');
  assert(
    (await page.locator('.ss-pill-text').textContent())?.trim() === '4 Stock · 7:00',
    'Expected pill to update to 4 Stock · 7:00',
  );
  await page.locator('.ss-pill-badge').waitFor({ state: 'visible', timeout: 5_000 });
  const s2 = await shot(page, outDir, 'stage-02-rules.png');

  await page.locator('.ss-screen .back-tab').click();
  await page.locator('.css-screen').waitFor({ state: 'visible', timeout: 10_000 });
  assert(
    (await page.locator('.css-screen .header-plate').textContent())?.trim() === '4 Stock · 7:00',
    'Rules summary did not persist back to character select header plate',
  );
  await pressMenuKey(page, 'Enter');
  await page.locator('.ss-screen').waitFor({ state: 'visible', timeout: 10_000 });
  await page.locator('.ss-tile[data-stage="wheely-trucks"]').click();
  await page.locator('.match-screen').waitFor({ state: 'visible', timeout: 20_000 });
  const s3 = await shot(page, outDir, 'stage-03-match-loaded.png');
  steps.push({
    step: 'all-13-stages-and-rules',
    ok: true,
    stages: RELEASE_STAGES.length,
    shots: [s1, s2, s3],
  });
  console.log('  PASS  stage-select');
  return steps;
}

async function runCpuItemsFinalSmash(page, baseUrl, outDir, quality) {
  const steps = [];
  await openCssFromTitle(page, baseUrl, `/?debug&quality=${quality}`);
  await page.locator('[data-key="tile:fireboy"]').click();
  await page.locator('[data-key="panel:1:token"]').click();
  await page.locator('[data-key="tile:johnny"]').click();
  for (let lv = 4; lv <= 9; lv++) {
    await page.locator('[data-key="panel:1:up"]').click();
  }
  assert(
    (await page.locator('.css-level-value').textContent())?.trim() === '9',
    'Expected CPU level 9 on character select',
  );
  // Step back down to Level 1 for the item match so the CPU moves in live play without juggling P1 off the planet.
  for (let lv = 8; lv >= 1; lv--) {
    await page.locator('[data-key="panel:1:down"]').click();
  }
  assert(
    (await page.locator('.css-level-value').textContent())?.trim() === '1',
    'Expected CPU level 1 on character select',
  );
  await pressMenuKey(page, 'Enter');
  await page.locator('.ss-screen').waitFor({ state: 'visible', timeout: 15_000 });

  // Enable Items On, set Time to No Limit so a late RNG spawn never hits the clock, and pick Battlefield.
  await page.locator('.ss-rule[data-rule="items"]').hover();
  await pressMenuKey(page, 'ArrowRight');
  assert(
    (await page.locator('.ss-rule[data-rule="items"] .ss-rule-value').textContent())?.trim() === 'On',
    'Expected Items rule to toggle On',
  );
  await page.locator('.ss-rule[data-rule="minutes"]').hover();
  for (let i = 0; i < 3; i++) {
    await pressMenuKey(page, 'ArrowRight');
  }
  assert(
    (await page.locator('.ss-rule[data-rule="minutes"] .ss-rule-value').textContent())?.trim() === 'No Limit',
    'Expected Time rule to cycle to No Limit',
  );
  await page.locator('.ss-tile[data-stage="battlefield"]').click();
  await page.locator('.match-screen').waitFor({ state: 'visible', timeout: 20_000 });
  await holdCountdownAndAdvanceToGo(page, outDir);

  const cfg = await page.evaluate(() => window.__smash.getState().config);
  assert(cfg.items === true, `Expected config.items true, got ${cfg.items}`);

  // Confirm the CPU moves/acts under live frames after GO!.
  const cpuStart = await page.evaluate(() => {
    const f = window.__smash.getState().fighters[1];
    return { x: f.pos.x, action: f.action };
  });
  await waitForCondition(
    () =>
      page.evaluate((start) => {
        const f = window.__smash.getState().fighters[1];
        return Math.abs(f.pos.x - start.x) > 5 || f.action !== start.action;
      }, cpuStart),
    30_000,
    'CPU acting in live match',
  );

  const held = new Set();
  const setKey = async (code, down) => {
    if (down && !held.has(code)) {
      await page.keyboard.down(code);
      held.add(code);
    } else if (!down && held.has(code)) {
      await page.keyboard.up(code);
      held.delete(code);
    }
  };
  const releaseAll = async () => {
    for (const code of [...held].reverse()) {
      await page.keyboard.up(code).catch(() => {});
      held.delete(code);
    }
  };

  try {
    // Freeze before taking cpu-01-live.png so the CPU does not close in and hit AFK Fireboy during capture.
    await page.evaluate(() => {
      window.__smash.setManual(true);
      return window.__smash.render();
    });
    const s1 = await shot(page, outDir, 'cpu-01-live.png');
    steps.push({ step: 'cpu-live', ok: true, shot: s1 });

    // Hold the sim to advance past the 900-frame item lockout until a Coolmath Planet spawns naturally, then
    // steer Fireboy with real keys across frame-gated live ticks to break that planet without retrying.
    const spawned = await page.evaluate(() => {
      const h = window.__smash;
      h.setManual(true);
      const hasPlanet = () => h.getState().entities.find((e) => e.kind === 'item/coolmath-planet');
      let planet = hasPlanet();
      let stepped = 0;
      while (!planet && stepped < 45_000) {
        h.step(30);
        stepped += 30;
        planet = hasPlanet();
      }
      if (!planet) return null;
      // Wait until the planet decays naturally to <= 4 HP (so Fireboy's nair, 5% to 8%, breaks it in one hit)
      // while over the stage, capped at age 1140 so 180 to 240 frames remain before the 1320-frame expiry.
      while (
        planet &&
        (planet.hp > 4 || Math.abs(planet.pos.x) > 68 || planet.pos.y > 75) &&
        planet.age < 1140
      ) {
        const chunk = Math.min(planet.hp <= 6 ? 10 : 30, 1140 - planet.age);
        h.step(chunk);
        planet = hasPlanet();
      }
      return planet
        ? { id: planet.id, hp: planet.hp, age: planet.age, pos: planet.pos, frame: h.frame() }
        : null;
    });
    assert(spawned !== null, 'Coolmath Planet did not spawn with Items On within 45000 simulated frames');
    await page.evaluate(() => window.__smash.render());
    const s2 = await shot(page, outDir, 'cpu-02-planet-spawned.png');

    let broke = false;
    let failReason = '';
    let lastPlanet = { hp: spawned.hp, age: spawned.age };
    let snap = await readItemSnapshot(page);
    const breakDeadline = Date.now() + 30_000;
    while (Date.now() < breakDeadline) {
      if (snap.ready) {
        broke = true;
        break;
      }
      if (!snap.planet) {
        if (snap.cpuReady) {
          failReason = 'CPU broke the planet before Player 1';
        } else if (lastPlanet.age >= 1300) {
          failReason = `planet expired at hp=${lastPlanet.hp}`;
        } else {
          failReason = `planet left play at age=${lastPlanet.age} hp=${lastPlanet.hp} without granting Final Smash`;
        }
        break;
      }
      lastPlanet = { hp: snap.planet.hp, age: snap.planet.age };

      const { p1, planet } = snap;
      const dx = planet.x - p1.x;
      const dy = planet.y - (p1.y + 7.5);
      // Predict 3 frames ahead (nair startup is 3 frames; early hitbox 6.5 + planet radius 5 = 11.5).
      const fx3 = p1.x + p1.vx * 3;
      const fy3 = p1.y + 7.5 + p1.vy * 3 - (p1.grounded ? 0 : 0.5 * 0.09 * 9);
      const px3 = planet.x + planet.vx * 3;
      const py3 = planet.y + planet.vy * 3;
      const distNext = Math.hypot(px3 - fx3, py3 - fy3);

      const inHitstun = p1.action === 'hitstun' || (p1.action === 'tumble' && p1.hitstun > 0);
      const onLedge = p1.action === 'ledgeCatch' || p1.action === 'ledgeHang';
      const inLedgeAction = p1.action.startsWith('ledge');
      const offstage = !p1.grounded && Math.abs(p1.x) > 76;

      let wantLeft = false;
      let wantRight = false;
      let wantJump = false;
      let wantAttack = false;
      let wantDown = false;

      if (onLedge) {
        wantJump = !held.has('KeyH');
        wantLeft = p1.x > 0;
        wantRight = p1.x < 0;
      } else if (
        !p1.grounded &&
        p1.move === null &&
        !inHitstun &&
        !inLedgeAction &&
        (!offstage || p1.y > 0) &&
        !held.has('KeyF') &&
        distNext <= 11.5
      ) {
        // Release directional keys and hold KeyF for a live tick so nair (frames 3 to 27) connects cleanly.
        wantAttack = true;
      } else if (offstage) {
        wantLeft = p1.x > 0;
        wantRight = p1.x < 0;
        if (p1.y < 12 && p1.jumpsUsed < 2 && !inHitstun && !inLedgeAction && !held.has('KeyH')) {
          wantJump = true;
        }
      } else if (
        p1.grounded &&
        p1.onPlatform &&
        p1.action !== 'jumpSquat' &&
        p1.action !== 'land' &&
        p1.move === null &&
        dy <= -6 &&
        !held.has('KeyS')
      ) {
        // Planet is at or below the jump threshold on this platform: flick Down to drop through.
        wantDown = true;
      } else {
        // Steer horizontally toward the planet while keeping grounded movement inside Battlefield's deck.
        const tx = p1.grounded
          ? Math.max(-74, Math.min(74, planet.x))
          : Math.max(-76, Math.min(76, planet.x));
        const tdx = tx - p1.x;
        if (tdx < -4) wantLeft = true;
        else if (tdx > 4) wantRight = true;

        // Keep KeyH held during jumpSquat for a full hop (34 u), then release once airborne or landed so
        // every jump and double jump produces a fresh press edge.
        if (p1.action === 'jumpSquat') {
          wantJump = true;
        } else if (p1.grounded && p1.action !== 'land' && p1.move === null && !inHitstun) {
          if (!held.has('KeyH') && Math.abs(dx) < 34 && dy > -6) {
            wantJump = true;
          }
        } else if (!p1.grounded && p1.move === null && !inHitstun && !inLedgeAction) {
          if (!held.has('KeyH') && p1.jumpsUsed < 2 && Math.abs(dx) < 36 && dy > 10 && p1.vy <= 0.35) {
            wantJump = true;
          }
        }
      }

      await setKey('KeyA', wantLeft);
      await setKey('KeyD', wantRight);
      await setKey('KeyS', wantDown);
      await setKey('KeyH', wantJump);
      await setKey('KeyF', wantAttack);

      snap = await advanceLiveTick(page);
    }
    await releaseAll();
    if (!broke) {
      if (!failReason) {
        failReason = `timed out with planet at hp=${lastPlanet.hp} age=${lastPlanet.age}`;
      }
      throw new Error(`Failed to break the Coolmath Planet with real Fireboy inputs (${failReason})`);
    }

    // Capture the rainbow Final Smash glow while frozen on the breaking tick.
    await page.evaluate(() => window.__smash.render());
    const s3 = await shot(page, outDir, 'cpu-03-final-ready.png');

    // Press neutral Special (KeyG) with no direction held across frame-gated live ticks to unleash Final Smash.
    let finalMove = null;
    const finalDeadline = Date.now() + 20_000;
    let tapOn = true;
    while (Date.now() < finalDeadline) {
      await setKey('KeyG', tapOn);
      tapOn = !tapOn;
      const tick = await advanceLiveTick(page);
      if (tick.p1.move === 'finalSmash' || tick.p1.move === 'finalSmashAir') {
        finalMove = tick.p1.move;
        break;
      }
      if (!tick.ready) {
        throw new Error(
          `Lost Final Smash charge before activating (action=${tick.p1.action}, stocks=${tick.p1.stocks})`,
        );
      }
    }
    await releaseAll();
    if (!finalMove) {
      throw new Error('Timed out waiting for Fireboy to activate Final Smash via neutral KeyG');
    }
    await page.evaluate(() => window.__smash.render());
    const s4 = await shot(page, outDir, 'cpu-04-final-smash.png');
    steps.push({ step: 'planet-and-final-smash', ok: true, shots: [s2, s3, s4] });
    console.log('  PASS  cpu-items-final-smash');
    return steps;
  } finally {
    await releaseAll();
    await page.evaluate(() => window.__smash.setManual(false)).catch(() => {});
  }
}

async function runPauseOptionsControls(page, baseUrl, outDir, quality) {
  const steps = [];
  await bootPage(page, `${baseUrl}/?debug&quality=${quality}`);
  await page.locator('.title-screen').waitFor({ state: 'visible', timeout: 15_000 });
  await pressMenuKey(page, 'Enter');
  await page.locator('.main-menu').waitFor({ state: 'visible', timeout: 15_000 });

  // Open Options, adjust Master volume and Tap jump, verify localStorage, then test Reset confirm dialog.
  await page.locator('.tile-options').click();
  await page.locator('.options-screen').waitFor({ state: 'visible', timeout: 10_000 });
  assert(
    (await page.locator('.options-screen .header-plate').textContent())?.trim() === 'Options',
    'Main menu Options header should read Options',
  );
  await pressMenuKey(page, 'ArrowLeft');
  await pressMenuKey(page, 'ArrowLeft');
  const masterText = (await page.locator('.opt-row[data-option="master"]').textContent()) ?? '';
  assert(masterText.includes('60%'), `Expected Master volume 60%, got "${masterText}"`);
  await page.locator('.opt-row[data-option="tapJump"]').click();
  const tapText = (await page.locator('.opt-row[data-option="tapJump"]').textContent()) ?? '';
  assert(tapText.includes('Off'), `Expected Tap jump Off, got "${tapText}"`);
  const storedTap = await page.evaluate(
    () => JSON.parse(localStorage.getItem('coolmathsmash.settings.v1') ?? '{}').tapJump,
  );
  assert(storedTap === false, `Expected tapJump=false in localStorage, got ${storedTap}`);
  const s1 = await shot(page, outDir, 'poc-01-options.png');

  await page.locator('.opt-row[data-option="reset"]').click();
  await page.locator('.opt-dialog').waitFor({ state: 'visible', timeout: 5_000 });
  await page.locator('.opt-btn.is-danger').click();
  await page.locator('.opt-dialog').waitFor({ state: 'hidden', timeout: 5_000 });
  assert(
    ((await page.locator('.opt-row[data-option="master"]').textContent()) ?? '').includes('80%'),
    'Reset all settings did not restore Master volume to 80%',
  );
  assert(
    ((await page.locator('.opt-row[data-option="tapJump"]').textContent()) ?? '').includes('On'),
    'Reset all settings did not restore Tap jump to On',
  );
  const resetTap = await page.evaluate(
    () => JSON.parse(localStorage.getItem('coolmathsmash.settings.v1') ?? '{}').tapJump,
  );
  assert(resetTap === true, `Expected tapJump=true in localStorage after Reset, got ${resetTap}`);
  await pressMenuKey(page, 'Escape');
  await page.locator('.main-menu').waitFor({ state: 'visible', timeout: 10_000 });
  steps.push({ step: 'options-and-reset', ok: true, shot: s1 });

  // Open Controls, rebind Attack F -> Q, test menu-key refusal (Enter), switch tabs, then reset.
  await page.locator('.tile-controls').click();
  await page.locator('.controls-screen').waitFor({ state: 'visible', timeout: 10_000 });
  await page.locator('.ctl-row[data-key="attack"]').click();
  await page.locator('.ctl-row[data-key="attack"].is-capturing').waitFor({ timeout: 5_000 });
  await pressMenuKey(page, 'KeyQ');
  assert(
    (await page.locator('.ctl-row[data-key="attack"] .chip').textContent())?.trim() === 'Q',
    'Rebinding Attack to Q did not update the chip',
  );
  await page.locator('.ctl-row[data-key="attack"]').click();
  await page.locator('.ctl-row[data-key="attack"].is-capturing').waitFor({ timeout: 5_000 });
  await pressMenuKey(page, 'Enter');
  const notice = (await page.locator('.ctl-notice').textContent())?.trim() ?? '';
  assert(notice.includes('menu key'), `Expected menu key refusal notice, got "${notice}"`);
  const s2 = await shot(page, outDir, 'poc-02-controls.png');

  await page.locator('.ctl-tab[data-tab="kb2"]').click();
  await page.locator('.ctl-tab[data-tab="pad"]').click();
  await page.locator('.ctl-tab[data-tab="kb1"]').click();
  await page.locator('.ctl-reset').click();
  assert(
    (await page.locator('.ctl-row[data-key="attack"] .chip').textContent())?.trim() === 'F',
    'Reset Keyboard 1 did not restore Attack to F',
  );
  await pressMenuKey(page, 'Escape');
  await page.locator('.main-menu').waitFor({ state: 'visible', timeout: 10_000 });
  steps.push({ step: 'controls-rebind-and-reset', ok: true, shot: s2 });

  // Start a quick match and verify Pause -> Settings & Controls overlays, unchanged state on resume, live apply, Restart and Quit.
  await page.locator('.tile-smash').click();
  await page.locator('.css-screen').waitFor({ state: 'visible', timeout: 10_000 });
  await page.locator('[data-key="tile:fireboy"]').click();
  await pressMenuKey(page, 'Enter');
  await page.locator('.ss-screen').waitFor({ state: 'visible', timeout: 10_000 });
  await page.locator('.ss-tile[data-stage="battlefield"]').click();
  await page.locator('.match-screen').waitFor({ state: 'visible', timeout: 20_000 });
  await holdCountdownAndAdvanceToGo(page, outDir);
  await waitSimFrames(page, 4);
  const seed1 = await page.evaluate(() => window.__smash.getState().config.seed);

  await holdKeysUntil(
    page,
    ['Escape'],
    () => page.locator('.pause-layer').isVisible(),
    15_000,
    'pause layer opening',
  );
  const pauseItems = await page.locator('.pause-item').allTextContents();
  assert(
    pauseItems.join(',') === 'Resume,Controls,Settings,Restart,Quit',
    `Expected pause items Resume,Controls,Settings,Restart,Quit, got "${pauseItems.join(',')}"`,
  );
  const hashAtPause = await page.evaluate(() => window.__smash.hash());
  const frameAtPause = await page.evaluate(() => window.__smash.frame());
  const clockAtPause = (await page.locator('.match-clock').textContent())?.trim() ?? '';
  const s3 = await shot(page, outDir, 'poc-03-pause.png');

  // Open Settings from pause, lower Music volume, capture proof, and return to pause with focus on Settings.
  await page.locator('.pause-item[data-act="settings"]').click();
  await page.locator('.options-screen.is-overlay').waitFor({ state: 'visible', timeout: 10_000 });
  assert(
    (await page.locator('.options-screen .header-plate').textContent())?.trim() === 'Settings',
    'In-match Settings header should read Settings',
  );
  assert(
    await page.locator('.pause-layer').isHidden(),
    'Pause layer should hide while Settings overlay is open',
  );
  await page.locator('.opt-row[data-option="music"]').hover();
  await pressMenuKey(page, 'ArrowLeft');
  await pressMenuKey(page, 'ArrowLeft');
  assert(
    ((await page.locator('.opt-row[data-option="music"]').textContent()) ?? '').includes('50%'),
    'In-match Settings did not lower Music volume to 50%',
  );
  const s4 = await shot(page, outDir, 'poc-04-pause-settings.png');
  await pressMenuKey(page, 'Escape');
  await page.locator('.pause-layer').waitFor({ state: 'visible', timeout: 10_000 });
  assert(
    (await page.locator('.pause-item.is-focus').textContent())?.trim() === 'Settings',
    'Returning from in-match Settings did not keep focus on Settings',
  );

  // Open Controls from pause, verify Escape cancels capture only, rebind Attack F -> Q, capture proof, and return.
  await page.locator('.pause-item[data-act="controls"]').click();
  await page.locator('.controls-screen.is-overlay').waitFor({ state: 'visible', timeout: 10_000 });
  await page.locator('.ctl-row[data-key="attack"]').click();
  await page.locator('.ctl-row[data-key="attack"].is-capturing').waitFor({ timeout: 5_000 });
  await pressMenuKey(page, 'Escape');
  assert(
    await page.locator('.controls-screen').isVisible(),
    'Escape during key capture closed Controls instead of only cancelling capture',
  );
  await page.locator('.ctl-row[data-key="attack"]').click();
  await page.locator('.ctl-row[data-key="attack"].is-capturing').waitFor({ timeout: 5_000 });
  await pressMenuKey(page, 'KeyQ');
  assert(
    (await page.locator('.ctl-row[data-key="attack"] .chip').textContent())?.trim() === 'Q',
    'In-match Controls did not rebind Attack to Q',
  );
  const s5 = await shot(page, outDir, 'poc-05-pause-controls.png');
  await pressMenuKey(page, 'Escape');
  await page.locator('.pause-layer').waitFor({ state: 'visible', timeout: 10_000 });
  assert(
    (await page.locator('.pause-item.is-focus').textContent())?.trim() === 'Controls',
    'Returning from in-match Controls did not keep focus on Controls',
  );

  // Resume with manual hold so we verify the match state hash, frame and clock match the pause moment exactly.
  await page.evaluate(() => window.__smash.setManual(true));
  await pressMenuKey(page, 'Escape');
  await page.locator('.pause-layer').waitFor({ state: 'hidden', timeout: 10_000 });
  const hashAtResume = await page.evaluate(() => window.__smash.hash());
  const frameAtResume = await page.evaluate(() => window.__smash.frame());
  const clockAtResume = (await page.locator('.match-clock').textContent())?.trim() ?? '';
  assert(
    hashAtResume === hashAtPause && frameAtResume === frameAtPause && clockAtResume === clockAtPause,
    `State moved across pause overlays (hash ${hashAtPause}->${hashAtResume}, frame ${frameAtPause}->${frameAtResume}, clock ${clockAtPause}->${clockAtResume})`,
  );
  await page.evaluate(() => window.__smash.setManual(false));

  // Verify the rebound Attack key (Q) takes effect immediately in live play.
  await holdKeysUntil(
    page,
    ['KeyQ'],
    () => page.evaluate(() => (window.__smash.getState().players[0].control.cur.buttons & 1) !== 0),
    15_000,
    'rebound Attack key (KeyQ) registering after resume',
  );

  // Pause, toggle Tap jump Off in Settings, resume, and verify it applies to every player.
  await holdKeysUntil(
    page,
    ['Escape'],
    () => page.locator('.pause-layer').isVisible(),
    15_000,
    'pause layer opening for tap jump check',
  );
  await page.locator('.pause-item[data-act="settings"]').click();
  await page.locator('.options-screen.is-overlay').waitFor({ state: 'visible', timeout: 10_000 });
  await page.locator('.opt-row[data-option="tapJump"]').click();
  await pressMenuKey(page, 'Escape');
  await page.locator('.pause-layer').waitFor({ state: 'visible', timeout: 10_000 });
  await pressMenuKey(page, 'Escape');
  await page.locator('.pause-layer').waitFor({ state: 'hidden', timeout: 10_000 });
  const liveTapJump = await page.evaluate(() => window.__smash.getState().players.map((p) => p.tapJump));
  assert(
    liveTapJump.every((v) => v === false),
    `Expected live tapJump=false for every player after resume, got ${JSON.stringify(liveTapJump)}`,
  );

  await holdKeysUntil(
    page,
    ['Escape'],
    () => page.locator('.pause-layer').isVisible(),
    15_000,
    'pause layer opening for Restart',
  );
  await page.getByRole('button', { name: 'Restart' }).click();
  await waitForCondition(
    () => page.evaluate(() => window.__smash.frame() < 180),
    20_000,
    'Restart resetting match frame back into countdown',
  );
  const seed2 = await page.evaluate(() => window.__smash.getState().config.seed);
  assert(seed2 === seed1, `Restart changed match seed (${seed1} -> ${seed2})`);

  await holdKeysUntil(
    page,
    ['Escape'],
    () => page.locator('.pause-layer').isVisible(),
    15_000,
    'pause layer opening before Quit',
  );
  await page.getByRole('button', { name: 'Quit' }).click();
  await page.locator('.css-screen').waitFor({ state: 'visible', timeout: 15_000 });
  steps.push({ step: 'pause-overlays-restart-quit', ok: true, shots: [s3, s4, s5] });
  console.log('  PASS  pause-options-controls');
  return steps;
}

async function runAudio(page, baseUrl, outDir) {
  const steps = [];
  const audioWarnings = [];
  const failedAudio = [];
  const onConsole = (msg) => {
    if (msg.text().startsWith('audio:')) audioWarnings.push(msg.text());
  };
  const onResponse = (res) => {
    if (res.url().includes('/audio/') && res.status() >= 400) {
      failedAudio.push(`${res.status()} ${res.url()}`);
    }
  };
  page.on('console', onConsole);
  page.on('response', onResponse);

  try {
    // Part 1: Normal game boot (not ?harness) unlocks audio and persists audio settings via Options.
    await bootPage(page, `${baseUrl}/`);
    await page.locator('.title-screen').waitFor({ state: 'visible', timeout: 15_000 });
    await pressMenuKey(page, 'Enter');
    await page.locator('.main-menu').waitFor({ state: 'visible', timeout: 15_000 });
    await page.locator('.tile-options').click();
    await page.locator('.options-screen').waitFor({ state: 'visible', timeout: 10_000 });
    await page.locator('.opt-row[data-option="music"]').hover();
    await pressMenuKey(page, 'ArrowLeft');
    await pressMenuKey(page, 'ArrowLeft');
    await page.locator('.opt-row[data-option="muted"]').click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('coolmathsmash.audio') ?? '{}'));
    assert(saved.muted === true, `Expected muted=true in localStorage, got ${JSON.stringify(saved)}`);
    assert(saved.music === 0.5, `Expected music=0.5 in localStorage, got ${JSON.stringify(saved)}`);
    // Restore audio defaults.
    await page.locator('.opt-row[data-option="reset"]').click();
    await page.locator('.opt-btn.is-danger').click();
    steps.push({ step: 'options-audio-persistence', ok: true, saved });

    // Part 2: Sound test lab scene checks every sound effect, announcer line, and music selector.
    await bootPage(page, `${baseUrl}/lab.html?scene=sound`);
    const sfxCount = await page.locator('[data-sound]').count();
    const announceCount = await page.locator('[data-announce]').count();
    assert(sfxCount === 34, `Expected 34 sound buttons in sound test, got ${sfxCount}`);
    assert(announceCount === 27, `Expected 27 announcer buttons in sound test, got ${announceCount}`);
    await page.mouse.click(640, 700);
    await waitForCondition(
      () => page.evaluate(() => window.__lab.call('play', 'hit-heavy', 0.5)),
      15_000,
      'sound test playing hit-heavy after unlock click',
    );
    const missing = await page.evaluate(() => window.__lab.call('missing'));
    assert(missing.length === 0, `Audio files failed to load: ${missing.join(', ')}`);
    await page.locator('[data-announce="winner"]').click();
    await page.locator('select[data-music]').selectOption('battlefield');
    const s1 = await shot(page, outDir, 'audio-01-sound-test.png');
    assert(audioWarnings.length === 0, `Audio console warnings: ${audioWarnings.join('; ')}`);
    assert(failedAudio.length === 0, `Failed audio requests: ${failedAudio.join('; ')}`);
    steps.push({ step: 'sound-test-bank', ok: true, sfxCount, announceCount, shot: s1 });
    console.log('  PASS  audio');
  } finally {
    page.off('console', onConsole);
    page.off('response', onResponse);
  }
  return steps;
}

const RUNNERS = {
  'match-loop': runMatchLoop,
  'local-multiplayer': runLocalMultiplayer,
  'fighter-select': runFighterSelect,
  'stage-select': runStageSelect,
  'cpu-items-final-smash': runCpuItemsFinalSmash,
  'pause-options-controls': runPauseOptionsControls,
  audio: runAudio,
};

async function cmdDrive(opts) {
  const port = parsePort(opts.port);
  const scenario = opts.scenario ?? 'match-loop';
  const quality = opts.quality ?? 'lite';
  if (quality !== 'lite' && quality !== 'full') {
    throw new Error(`Invalid --quality "${quality}": use lite or full`);
  }
  const toRun = scenario === 'all' ? SCENARIOS : [scenario];
  for (const name of toRun) {
    if (!RUNNERS[name]) {
      throw new Error(`Unknown --scenario "${name}". Choose one of: ${SCENARIOS.join(', ')}, all`);
    }
  }

  const health = await runDoctorChecks(port, opts.state);
  if (!health.ok) {
    console.error(`DRIVE ABORTED: doctor failed on port ${port}:`);
    for (const msg of health.failures) console.error(`  - ${msg}`);
    process.exitCode = 1;
    return;
  }

  const outDir = evidenceDir(port, opts.out);
  mkdirSync(outDir, { recursive: true });
  const baseUrl = `http://127.0.0.1:${port}`;
  const startedAt = new Date().toISOString();
  const t0 = Date.now();

  const browser = await chromium.launch({ args: CHROMIUM_ARGS });
  const stopBrowser = async () => {
    await browser.close().catch(() => {});
  };
  const onSignal = (sig) => {
    void stopBrowser().finally(() => process.exit(sig === 'SIGINT' ? 130 : 143));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  const results = [];
  const failures = [];
  try {
    for (const name of toRun) {
      const scenarioOut = toRun.length > 1 ? join(outDir, name) : outDir;
      mkdirSync(scenarioOut, { recursive: true });
      const errors = [];
      let context = null;
      let page = null;

      const s0 = Date.now();
      try {
        context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
        page = await context.newPage();
        page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
        page.on('console', (m) => {
          if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
        });

        const steps = await RUNNERS[name](page, baseUrl, scenarioOut, quality);
        assert(errors.length === 0, `Runtime browser errors: ${errors.join('; ')}`);
        results.push({ scenario: name, ok: true, ms: Date.now() - s0, steps });
      } catch (err) {
        let failShot = null;
        if (page) {
          const shotPath = join(scenarioOut, `FAIL-${name}.png`);
          const captured = await page
            .screenshot({ path: shotPath, animations: 'disabled', timeout: 30_000 })
            .then(
              () => true,
              () => false,
            );
          if (captured) failShot = shotPath;
        }
        const msg = errors.length ? `${err.message} (browser errors: ${errors.join('; ')})` : err.message;
        const ms = Date.now() - s0;
        results.push({ scenario: name, ok: false, ms, error: msg, ...(failShot && { failShot }) });
        failures.push({ scenario: name, error: msg });
        console.error(`  FAIL  ${name} (${ms} ms): ${msg}`);
      } finally {
        if (context) await context.close().catch(() => {});
      }
    }
  } finally {
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    await stopBrowser();
  }

  const summary = {
    ok: failures.length === 0,
    port,
    baseUrl,
    quality,
    startedAt,
    durationMs: Date.now() - t0,
    outDir: relative(ROOT, outDir),
    results,
    ...(failures.length > 0 && { failure: failures[0], failures }),
  };
  writeFileSync(join(outDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

  if (toRun.length > 1) {
    const passed = results.filter((r) => r.ok).length;
    console.log(
      `\nScenario results (${passed}/${results.length} passed in ${((Date.now() - t0) / 1000).toFixed(1)}s):`,
    );
    for (const r of results) {
      const secs = (r.ms / 1000).toFixed(1);
      if (r.ok) console.log(`  PASS  ${r.scenario} (${secs}s)`);
      else console.log(`  FAIL  ${r.scenario} (${secs}s): ${r.error}`);
    }
  }

  if (failures.length > 0) {
    if (toRun.length === 1) {
      console.error(`FAIL [${failures[0].scenario}]: ${failures[0].error}`);
    } else {
      console.error(
        `DRIVE FAIL: ${failures.length} of ${results.length} scenarios failed (${failures.map((f) => f.scenario).join(', ')})`,
      );
    }
    console.error(`Failure evidence saved under ${relative(ROOT, outDir)}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `DRIVE OK: ${toRun.join(', ')} passed in ${((Date.now() - t0) / 1000).toFixed(1)}s. Evidence in ${relative(ROOT, outDir)}`,
  );
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === '-h' || command === '--help') {
    console.log(usage());
    return;
  }
  const { values } = parseArgs({
    args: rest,
    options: {
      port: { type: 'string' },
      state: { type: 'string' },
      out: { type: 'string' },
      scenario: { type: 'string' },
      quality: { type: 'string' },
      build: { type: 'boolean', default: false },
      'no-build': { type: 'boolean', default: false },
    },
  });

  switch (command) {
    case 'launch':
      await cmdLaunch(values);
      break;
    case 'doctor':
      await cmdDoctor(values);
      break;
    case 'drive':
      await cmdDrive(values);
      break;
    case 'cleanup':
      await cmdCleanup(values);
      break;
    default:
      throw new Error(`Unknown command "${command}".\n\n${usage()}`);
  }
}

try {
  await main();
} catch (err) {
  console.error(`ERROR: ${err.message}`);
  process.exitCode = 1;
}
