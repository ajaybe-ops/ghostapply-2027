#!/usr/bin/env node
/**
 * One-command local development: Next.js + FastAPI together.
 *
 *   pnpm dev
 *
 * Prefers `worker/.venv` when present, otherwise falls back to `python` on PATH.
 * Ctrl+C stops both children.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const isWindows = process.platform === 'win32';

function pythonBinary() {
  const venv = isWindows
    ? path.join(root, 'worker', '.venv', 'Scripts', 'python.exe')
    : path.join(root, 'worker', '.venv', 'bin', 'python');
  return existsSync(venv) ? venv : isWindows ? 'python' : 'python3';
}

const children = [];

function run(name, command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: isWindows,
    ...options,
  });
  child.on('exit', (code) => {
    if (code !== 0 && !shuttingDown) {
      console.error(`[dev] ${name} exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });
  children.push(child);
  return child;
}

let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 300);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('[dev] starting web on http://localhost:3000');
run('web', 'pnpm', ['--filter', '@ghostapply/web', 'dev']);

console.log('[dev] starting worker on http://127.0.0.1:8001');
run(pythonBinary(), [ '-m', 'uvicorn', 'app.main:app', '--reload', '--port', '8001', '--app-dir', 'worker' ], {
  cwd: root,
});
