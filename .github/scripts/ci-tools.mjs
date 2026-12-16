#!/usr/bin/env node
// Small, dependency-free helpers used by .github/workflows/ci.yml.
// Usage: node .github/scripts/ci-tools.mjs <discover|smoke>

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

const IGNORED_DIRS = new Set(['.git', 'node_modules']);

function walk(dir, visit) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      walk(join(dir, entry.name), visit);
    } else if (entry.isFile()) {
      visit(join(dir, entry.name));
    }
  }
}

function readPackage(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`package.json inválido em ${file}: ${error.message}`);
  }
}

function findApps(predicate) {
  const apps = [];
  walk('.', (file) => {
    if (basename(file) !== 'package.json') return;
    const dir = dirname(file);
    const pkg = readPackage(file);
    if (pkg?.scripts && typeof pkg.scripts === 'object' && predicate(pkg, dir)) {
      apps.push(dir === '.' ? '.' : dir.split('\\').join('/'));
    }
  });
  return [...new Set(apps)].sort();
}

function hasScript(pkg, name) {
  return typeof pkg.scripts?.[name] === 'string' && pkg.scripts[name].trim() !== '';
}

function discover() {
  const apps = findApps((pkg) => hasScript(pkg, 'test'));
  const ui = apps.filter((app) => existsSync(join(app, 'tests', 'ui.test.js')));
  console.log(`apps=${JSON.stringify(apps)}`);
  console.log(`ui=${JSON.stringify(ui)}`);
}

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

function freePort() {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolvePort(port));
    });
  });
}

async function stopProcess(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const signalGroup = (signal) => {
    try {
      if (process.platform === 'win32') child.kill(signal);
      else process.kill(-child.pid, signal);
    } catch {
      try { child.kill(signal); } catch { /* already gone */ }
    }
  };
  signalGroup('SIGTERM');
  const exited = await Promise.race([
    new Promise((resolveExit) => child.once('exit', () => resolveExit(true))),
    sleep(3000).then(() => false),
  ]);
  if (!exited) {
    signalGroup('SIGKILL');
    await Promise.race([
      new Promise((resolveExit) => child.once('exit', resolveExit)),
      sleep(2000),
    ]);
  }
}

async function smokeApp(app) {
  const port = await freePort();
  const dir = mkdtempSync(join(tmpdir(), 'ci-smoke-'));
  const env = {
    ...process.env,
    PORT: String(port),
    DATA_FILE: join(dir, 'state.json'),
  };
  for (const key of ['TLS_CERT', 'TLS_KEY', 'TEACHER_CODE', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
    delete env[key];
  }

  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const child = spawn(npm, ['start'], {
    cwd: resolve(app),
    env,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  let exit = null;
  child.once('exit', (code, signal) => { exit = { code, signal }; });

  try {
    const base = `http://127.0.0.1:${port}`;
    const deadline = Date.now() + 15000;
    let healthy = false;
    while (Date.now() < deadline) {
      if (exit) {
        throw new Error(`servidor terminou antes de arrancar (code=${exit.code}, signal=${exit.signal}):\n${output}`);
      }
      try {
        const res = await fetch(`${base}/api/health`);
        if (res.status === 200) {
          healthy = true;
          break;
        }
      } catch { /* still booting */ }
      await sleep(100);
    }
    if (!healthy) throw new Error(`/api/health não respondeu em 15s:\n${output}`);

    const home = await fetch(`${base}/`);
    if (home.status !== 200) throw new Error(`GET / devolveu HTTP ${home.status}`);
    const type = home.headers.get('content-type') || '';
    if (!type.includes('text/html')) throw new Error(`GET / devolveu Content-Type inesperado: ${type}`);
    const body = await home.text();
    if (!body.includes('<html')) throw new Error('GET / não devolveu HTML');
  } finally {
    await stopProcess(child);
    rmSync(dir, { recursive: true, force: true });
  }
}

async function smoke() {
  const apps = findApps((pkg, dir) => hasScript(pkg, 'start') && existsSync(join(dir, 'server', 'index.js')));
  if (apps.length === 0) {
    console.error('::error::Nenhuma aplicação com servidor para smoke test.');
    process.exitCode = 1;
    return;
  }
  let failed = 0;
  for (const app of apps) {
    try {
      await smokeApp(app);
      console.log(`smoke OK: ${app}`);
    } catch (error) {
      failed += 1;
      console.error(`::error::smoke falhou em ${app}: ${error.message}`);
    }
  }
  if (failed > 0) process.exitCode = 1;
}

const command = process.argv[2];
if (command === 'discover') discover();
else if (command === 'smoke') await smoke();
else {
  console.error('Uso: node .github/scripts/ci-tools.mjs <discover|smoke>');
  process.exitCode = 1;
}
