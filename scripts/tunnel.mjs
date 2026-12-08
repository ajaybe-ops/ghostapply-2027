#!/usr/bin/env node
/**
 * Public HTTPS URL for the dev server, with no account and no card.
 *
 *   pnpm tunnel        # in a second terminal while `pnpm dev` is running
 *
 * Uses a Cloudflare "quick tunnel". The hostname is random, changes on every
 * start, and only lives as long as this process. For a permanent domain use
 * the Vercel + Render path in docs/DEPLOY.md, or a named Cloudflare tunnel.
 */
import { spawn, spawnSync } from 'node:child_process';

const port = process.env.PORT ?? '3000';
const isWindows = process.platform === 'win32';
const target = `http://localhost:${port}`;

const args = ['dlx', 'cloudflared@latest', 'tunnel', '--url', target, '--no-autoupdate'];
const [file, fileArgs] = isWindows
  ? [['pnpm', ...args].map((value) => (/[\s"]/.test(value) ? `"${value}"` : value)).join(' '), []]
  : ['pnpm', args];

console.log(`[tunnel] forwarding ${target} → public HTTPS (no account needed)`);

const child = spawn(file, fileArgs, {
  cwd: process.cwd(),
  shell: isWindows,
  stdio: ['ignore', 'pipe', 'pipe'],
});

let announced = false;

function scan(chunk) {
  const text = chunk.toString();
  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (match && !announced) {
    announced = true;
    console.log('');
    console.log(`  Public URL:  ${match[0]}`);
    console.log('');
    console.log('  Ctrl+C stops the tunnel. The URL is different next time.');
    console.log('');
  }
  if (/\b(ERR|FTL)\b/.test(text)) process.stderr.write(`[tunnel] ${text}`);
}

child.stdout.on('data', scan);
child.stderr.on('data', scan);
child.on('error', (error) => {
  console.error(`[tunnel] failed to start: ${error.message}`);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 0));

function stop() {
  if (isWindows && child.pid) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
  process.exit(0);
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
