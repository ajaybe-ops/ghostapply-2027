#!/usr/bin/env node
/**
 * Give the local dev server a real-looking domain instead of `localhost`.
 *
 *   pnpm domain:add            → http://ghostapply.local:3000
 *   pnpm domain:add apply.test → http://apply.test:3000
 *   pnpm domain:remove         → remove the GhostApply entry again
 *
 * The script writes one tagged line to the OS hosts file and is safe to run
 * twice. It only ever touches its own lines (`# GhostApply 2027`), so your
 * existing hosts entries are never rewritten.
 *
 * Writing to the hosts file needs elevated permissions on most systems:
 *   - Windows: run the terminal as Administrator.
 *   - macOS / Linux: `sudo pnpm domain:add`.
 * If permission is denied the script explains exactly what to add by hand.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const isWindows = process.platform === 'win32';
const HOSTS_FILE = isWindows
  ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'drivers', 'etc', 'hosts')
  : '/etc/hosts';
const MARKER = '# GhostApply 2027';
const DEFAULT_HOST = 'ghostapply.local';

const action = process.argv[2] ?? 'add';
const host = (process.argv[3] ?? DEFAULT_HOST).toLowerCase();

if (!/^[a-z0-9.-]+$/.test(host) || host.startsWith('.') || host.endsWith('.')) {
  console.error(`[domain] "${host}" is not a valid hostname.`);
  process.exit(1);
}

if (!existsSync(HOSTS_FILE)) {
  console.error(`[domain] cannot find a hosts file at ${HOSTS_FILE}`);
  process.exit(1);
}

const original = readFileSync(HOSTS_FILE, 'utf8');
const ours = original.split(/\r?\n/).filter((line) => line.includes(MARKER));

function writeHosts(next) {
  // Keep the file's existing line endings so Windows does not rewrite it.
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  writeFileSync(HOSTS_FILE, next.join(eol).replace(/\s+$/, '') + eol, 'utf8');
}

if (action === 'remove' || action === 'delete') {
  if (ours.length === 0) {
    console.log('[domain] nothing to remove — no GhostApply entries in the hosts file.');
    process.exit(0);
  }
  const remaining = original.split(/\r?\n/).filter((line) => !line.includes(MARKER));
  writeHosts(remaining);
  console.log(`[domain] removed ${ours.length} GhostApply entr${ours.length === 1 ? 'y' : 'ies'}.`);
  process.exit(0);
}

if (action !== 'add') {
  console.error(`[domain] unknown action "${action}". Use add or remove.`);
  process.exit(1);
}

const mapping = `127.0.0.1 ${host} ${MARKER}`;
const already = ours.some((line) => line.trim().split(/\s+/)[1] === host);

if (already) {
  console.log(`[domain] ${host} is already mapped.`);
} else {
  try {
    const lines = original.split(/\r?\n/);
    // Drop the trailing empty element so we append exactly one clean line.
    if (lines.at(-1) === '') lines.pop();
    writeHosts([...lines, mapping]);
    console.log(`[domain] added "${mapping}" to ${HOSTS_FILE}`);
  } catch (error) {
    const code = error && typeof error === 'object' ? error.code : undefined;
    console.error(`[domain] could not write ${HOSTS_FILE}${code ? ` (${code})` : ''}.`);
    console.error('');
    console.error('  Add this line by hand, then re-run the dev server:');
    console.error(`    127.0.0.1 ${host}`);
    console.error('');
    console.error(
      isWindows
        ? '  Open Notepad as Administrator → C:\\Windows\\System32\\drivers\\etc\\hosts'
        : '  Run this again with sudo: sudo pnpm domain:add ' + host,
    );
    process.exit(1);
  }
}

console.log('');
console.log(`  Dev URL:  http://${host}:3000`);
console.log('');
console.log('  Point the app at it so auth redirects and emails use the same origin:');
console.log(`    app/.env.local   NEXT_PUBLIC_APP_URL=http://${host}:3000`);
console.log(`    worker/.env      APP_URL=http://${host}:3000`);
console.log('');
console.log('  When Supabase Auth is configured, add this redirect URL there too:');
console.log(`    http://${host}:3000/**`);
console.log('');
console.log('  Undo at any time with:  pnpm domain:remove');
