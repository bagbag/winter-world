#!/usr/bin/env node
// Höchstens fünf Browserläufe zugleich, der Reihe nach, über alle Arbeitskopien hinweg.
//
//   npm run -s browser -- node mein-skript.mjs ...     ein Platz
//   npm run -s browser -- --alone node messen.mjs ...  alle Plätze, für Zeitmessungen
//   npm run -s browser -- --status
//
// Nach 15 Minuten oder 3 Minuten ohne Ausgabe wird der Lauf samt Browser beendet (BROWSER_LIMIT, BROWSER_SILENCE in Sekunden).
// Vorbild: marchin-sqaures/tooling/browser-run.sh. macOS hat kein flock, deshalb Sperrdateien mit Prozessnummer.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { constants } from 'node:os';
import { join } from 'node:path';

const SLOTS = 5;
const dir = process.env.BROWSER_LOCKS ?? '/tmp/weihnachtswelt-browser', queue = join(dir, 'queue');
const limit = Number(process.env.BROWSER_LIMIT ?? 900), silence = Number(process.env.BROWSER_SILENCE ?? 180);
const slots = Array.from({ length: SLOTS }, (_, i) => join(dir, `slot-${i + 1}`));
mkdirSync(queue, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** @returns {{pid: number, since: number, limit: number, run: string} | null} */
const read = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM'; // lebt, gehört aber einer anderen Sandbox
  }
};
const tickets = () => readdirSync(queue).filter((f) => !f.startsWith('.')).sort();
const age = (since) => `${Math.round((Date.now() - since) / 1000)} s`;
const status = () => {
  slots.forEach((s, i) => {
    const h = read(s);
    console.log(`Platz ${i + 1}: ${h ? `Prozess ${h.pid} seit ${age(h.since)}: ${h.run}` : 'frei'}`);
  });
  tickets().forEach((t, i) => console.log(`wartet ${i + 1}: ${read(join(queue, t))?.run ?? '?'}`));
};

const args = process.argv.slice(2);
if (args[0] === '--status') {
  status();
  process.exit(0);
}
const alone = args[0] === '--alone';
if (alone) args.shift();
if (!args.length) {
  console.error('Aufruf: npm run -s browser -- [--alone] <Befehl> [Argumente] | --status');
  process.exit(2);
}

const me = JSON.stringify({ pid: process.pid, since: Date.now(), limit, run: `${alone ? '[allein] ' : ''}${args.join(' ').slice(0, 160)}` });
const ticket = `${Date.now()}-${process.pid}`, mine = [];
let child = null;
process.on('exit', () => {
  rmSync(join(queue, ticket), { force: true });
  for (const s of mine) rmSync(s, { force: true });
});

/** Alle Nachfahren; Playwright gibt dem Browser eine eigene Prozessgruppe, die Gruppe allein genügt also nicht. */
const family = (root) => {
  const kids = new Map();
  for (const l of execFileSync('ps', ['-axo', 'pid=,ppid='], { encoding: 'utf8' }).trim().split('\n')) {
    const [p, pp] = l.trim().split(/\s+/).map(Number);
    kids.set(pp, [...(kids.get(pp) ?? []), p]);
  }
  const out = [root];
  for (let i = 0; i < out.length; i++) out.push(...(kids.get(out[i]) ?? []));
  return out;
};
const signal = (pids, sig) => pids.forEach((p) => {
  try {
    process.kill(p, sig);
  } catch {
    // schon beendet
  }
});
let stopping = false;
const stop = async (code) => {
  if (stopping) return;
  stopping = true;
  if (child && child.exitCode === null && child.signalCode === null) {
    const all = family(child.pid);
    signal([child.pid], 'SIGTERM');
    for (let i = 0; i < 25 && all.some(alive); i++) await sleep(200);
    signal(all, 'SIGKILL');
  }
  process.exit(code);
};
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => void stop(128 + constants.signals[s]));

writeFileSync(join(queue, ticket), me);
for (let waited = 0; ; waited++) {
  for (const t of tickets()) if (!alive(Number(t.split('-')[1]))) rmSync(join(queue, t), { force: true });
  // Nur wer vorn steht, räumt auf und nimmt Plätze. So kommt auch ein Lauf, der alle braucht, an die Reihe.
  if (tickets()[0] === ticket) {
    for (const s of slots) {
      if (mine.includes(s)) continue;
      const h = read(s);
      let stale = h && (!alive(h.pid) || Date.now() - h.since > (h.limit + 120) * 1000);
      if (!h) try { stale = Date.now() - statSync(s).mtimeMs > 5000; } catch { /* frei */ }
      if (stale) rmSync(s, { force: true });
      try {
        writeFileSync(s, me, { flag: 'wx' });
        mine.push(s);
      } catch (e) {
        if (e.code !== 'EEXIST') throw e;
      }
      if (!alone && mine.length) break;
    }
    if (mine.length === (alone ? SLOTS : 1)) break;
  }
  if (waited % 60 === 0) console.error(`[browser] warte auf ${alone ? 'alle Plätze' : 'einen Platz'}, Stelle ${tickets().indexOf(ticket) + 1}`);
  await sleep(1000);
}
rmSync(join(queue, ticket), { force: true });
// Die Frist zählt ab Zuteilung, nicht ab dem Anstellen.
for (const s of mine) writeFileSync(s, JSON.stringify({ ...JSON.parse(me), since: Date.now() }));

let heard = Date.now();
const begun = heard;
child = spawn(args[0], args.slice(1), { cwd: process.env.INIT_CWD ?? process.cwd(), stdio: ['ignore', 'pipe', 'pipe'] });
for (const [from, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) from.on('data', (d) => {
  heard = Date.now();
  to.write(d);
});
child.on('error', (e) => {
  console.error(`[browser] ${e.message}`);
  process.exit(127);
});
child.on('close', (code, sig) => stopping || process.exit(code ?? 128 + (constants.signals[sig] ?? 0)));
setInterval(() => {
  const why = Date.now() - heard > silence * 1000 ? `${silence} s ohne Ausgabe` : Date.now() - begun > limit * 1000 ? `Frist von ${limit} s erreicht` : '';
  if (why && !stopping) {
    console.error(`[browser] beendet: ${why}`);
    void stop(124);
  }
}, 1000);
