#!/usr/bin/env node
/**
 * One-command local development: Next.js + FastAPI together.
 *
 *   pnpm dev
 *
 * - Prefers `worker/.venv`, otherwise falls back to `python` on PATH.
 * - Refuses to start if :3000 or :8001 is already taken, and tells you which
 *   process to kill, instead of failing halfway through.
 * - Ctrl+C stops both children, including grandchildren on Windows.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const root = process.cwd();
const isWindows = process.platform === 'win32';
const WEB_PORT = 3000;
const WORKER_PORT = 8001;

function pythonBinary() {
  const venv = isWindows
    ? path.join(root, 'worker', '.venv', 'Scripts', 'python.exe')
    : path.join(root, 'worker', '.venv', 'bin', 'python');
  return existsSync(venv) ? venv : isWindows ? 'python' : 'python3';
}

function portIsFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, '127.0.0.1');
  });
}

const children = [];
let shuttingDown = false;

function quoteWinArg(value) {
  return /[\s"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function run(name, command, args, options = {}) {
  // Node 26 deprecates passing an args array together with shell:true. On
  // Windows we pass one pre-quoted command line instead; POSIX needs no shell.
  const [file, fileArgs] = isWindows
    ? [[command, ...args].map(quoteWinArg).join(' '), []]
    : [command, args];
  const child = spawn(file, fileArgs, {
    cwd: root,
    stdio: 'inherit',
    shell: isWindows,
    ...options,
  });
  child.on('error', (error) => {
    console.error(`[dev] could not start ${name}: ${error.message}`);
    shutdown(1);
  });
  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    const how = signal ? `signal ${signal}` : `code ${code}`;
    console.error(`[dev] ${name} exited with ${how}`);
    // A dev server dying is always fatal for the pair; stop the other one.
    shutdown(code && code !== 0 ? code : 1);
  });
  children.push({ name, child });
  return child;
}

function killTree(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (isWindows && child.pid) {
    // cmd.exe -> pnpm -> next / python; kill the whole tree.
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  try {
    child.kill('SIGTERM');
  } catch {
    // already gone
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const { child } of children) killTree(child);
  setTimeout(() => process.exit(code), 300);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('SIGBREAK', () => shutdown(0));

const [webFree, workerFree] = await Promise.all([
  portIsFree(WEB_PORT),
  portIsFree(WORKER_PORT),
]);

if (!webFree) {
  console.error(
    `[dev] port ${WEB_PORT} is already in use. Stop that process first:\n` +
      (isWindows
        ? `      netstat -ano | findstr :${WEB_PORT}   then   taskkill /PID <pid> /T /F`
        : `      lsof -i :${WEB_PORT}`),
  );
  process.exit(1);
}
if (!workerFree) {
  console.error(
    `[dev] port ${WORKER_PORT} is already in use. Stop that process first:\n` +
      (isWindows
        ? `      netstat -ano | findstr :${WORKER_PORT}   then   taskkill /PID <pid> /T /F`
        : `      lsof -i :${WORKER_PORT}`),
  );
  process.exit(1);
}

const missing = [];
if (!existsSync(path.join(root, 'app', '.env.local'))) missing.push('app/.env.local');
if (!existsSync(path.join(root, 'worker', '.env'))) missing.push('worker/.env');
if (missing.length > 0) {
  console.warn(
    `[dev] warning: ${missing.join(' and ')} missing.\n` +
      '       The landing page will render, but sign-in and the pipeline need\n' +
      '       Supabase credentials and a shared worker secret. Run:\n' +
      '         pnpm setup:env\n' +
      '       then fill the Supabase values it asks for and restart.',
  );
}

console.log(`[dev] web    http://localhost:${WEB_PORT}`);
run('web', 'pnpm', ['--filter', '@ghostapply/web', 'dev']);

console.log(`[dev] worker http://127.0.0.1:${WORKER_PORT}`);
// Run from worker/ so it picks up worker/.env (see worker/app/core/config.py),
// and watch only the source tree — not .venv, which churns constantly.
run(
  'worker',
  pythonBinary(),
  ['-m', 'uvicorn', 'app.main:app', '--reload', '--reload-dir', 'app', '--port', String(WORKER_PORT)],
  { cwd: path.join(root, 'worker') },
);
