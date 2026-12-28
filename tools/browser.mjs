#!/usr/bin/env node
// Höchstens zwölf Läufe zugleich, davon höchstens vier mit Browser, der Reihe nach, über alle Arbeitskopien hinweg.
//
//   npm run -s browser -- node mein-skript.mjs ...     ein Platz
//   npm run -s browser -- --alone node messen.mjs ...  alle Plätze, für Zeitmessungen
//   npm run -s browser -- --status
//
// Gilt für Browser und für rechenintensive Tests. Nach 10 Sekunden eigener Rechenzeit wird der Lauf samt Browser beendet,
// damit alle schnell drankommen. Warten auf einen ausgelasteten Rechner zählt nicht mit, nach 60 Sekunden ist aber Schluss.
// Längeres in mehrere Läufe teilen. Ein Test, der ganze Tage simuliert, nennt mehr in seiner ersten Zeile: `// Rechenzeit: 25 s`.
// Browser nur ohne Fenster (headless), ein sichtbarer beendet den Lauf.
// Vorbild: marchin-sqaures/tooling/browser-run.sh. macOS hat kein flock, deshalb Sperrdateien mit Prozessnummer.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { constants } from 'node:os';
import { join, resolve } from 'node:path';

const SLOTS = 12, PICTURES = 4, longest = 30;
const dir = process.env.BROWSER_LOCKS ?? '/tmp/weihnachtswelt-browser', queue = join(dir, 'queue');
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

const cwd = process.env.INIT_CWD ?? process.cwd();
const asked = args.includes('--test') ? args.filter((a) => a.endsWith('.test.ts')).map((f) => {
  try {
    return Number(/^\/\/ Rechenzeit: (\d+) s/.exec(readFileSync(resolve(cwd, f), 'utf8'))?.[1] ?? 0);
  } catch {
    return 0; // node --test meldet die fehlende Datei selbst
  }
}) : [];
const limit = Math.min(longest, Math.max(10, ...asked)), wall = limit * 6;

// Was kein bekannter Rechenlauf ist, zählt als Browser. Browser bekommen nur die ersten Plätze, das schont die Grafikkarte.
const picture = !alone && !args.some((a) => a === '--test' || a === 'tsc');
const me = JSON.stringify({ picture, alone, pid: process.pid, since: Date.now(), limit: wall, run: `${alone ? '[allein] ' : ''}${args.join(' ').slice(0, 160)}` });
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
/** Bisherige Rechenzeit in Sekunden, über alle lebenden Nachfahren */
const worked = (root) => execFileSync('ps', ['-o', 'time=', '-p', family(root).join(',')], { encoding: 'utf8' })
  .trim().split('\n').reduce((sum, t) => sum + t.trim().split(/[:-]/).reduce((a, n) => a * 60 + Number(n), 0), 0);
const visible = (root) => execFileSync('ps', ['-ww', '-o', 'command=', '-p', family(root).join(',')], { encoding: 'utf8' })
  .split('\n').some((c) => /\/MacOS\/[^/]*Chrom/.test(c) && !/--type=|headless/.test(c));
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
  const queued = tickets(), ahead = queued.slice(0, Math.max(0, queued.indexOf(ticket))).map((t) => read(join(queue, t)) ?? {});
  // Browser und Rechenläufe stehen je in eigener Reihe. Hinter einem Lauf, der alle Plätze braucht, warten beide.
  if (alone ? !ahead.length : !ahead.some((a) => a.alone || !a.picture === !picture)) {
    const open = picture ? slots.slice(0, PICTURES) : ahead.length ? slots.slice(PICTURES) : slots.toReversed();
    for (const s of open) {
      if (mine.includes(s)) continue;
      const h = read(s);
      let stale = h && (!alive(h.pid) || Date.now() - h.since > (h.limit + 20) * 1000);
      if (!h) try { stale = Date.now() - statSync(s).mtimeMs > 5000; } catch { /* frei */ }
      // Aufräumen darf nur, wer ganz vorn steht, sonst löschte einer den frischen Platz des anderen.
      if (stale && !ahead.length) rmSync(s, { force: true });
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

const begun = Date.now();
// Nachrangig, damit der Rechner nebenher benutzbar bleibt. Node merkt sich übersetzte Module, das spart jedem Lauf Rechenzeit.
const env = { NODE_COMPILE_CACHE: '/tmp/weihnachtswelt-node', ...process.env };
child = spawn('nice', ['-n', '15', ...args], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
child.stdout.pipe(process.stdout);
child.stderr.pipe(process.stderr);
child.on('error', (e) => {
  console.error(`[browser] ${e.message}`);
  process.exit(127);
});
child.on('close', (code, sig) => stopping || process.exit(code ?? 128 + (constants.signals[sig] ?? 0)));
const late = (why) => {
  console.error(`[browser] beendet: ${why}, bitte in kürzere Läufe teilen`);
  void stop(124);
};
setInterval(() => {
  if (stopping) return;
  const time = (Date.now() - begun) / 1000;
  let seen = false;
  try {
    if (time > wall) return late(`Frist von ${wall} s erreicht`);
    if (time > limit && worked(child.pid) > limit) return late(`${limit} s Rechenzeit verbraucht`);
    seen = visible(child.pid);
  } catch {
    // Lauf ist gerade zu Ende gegangen
  }
  if (seen) {
    console.error('[browser] beendet: sichtbarer Browser, bitte mit headless: true starten');
    void stop(125);
  }
}, 1000);
