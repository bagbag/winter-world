/**
 * Baut public/audio und src/audio/takes.ts aus den Originalaufnahmen neu. Anleitung: docs/audio.md
 *
 *   npm run -s browser -- node tools/audio/bauen.mjs <Arbeitsordner> [Ziel]
 *
 * <Arbeitsordner>/quellen enthält die Originale, daneben entstehen roh/, fertig/ und webm/. Jeder Aufruf arbeitet einige
 * Sekunden und macht beim nächsten Mal dort weiter. Erst wenn alles fertig ist, schreibt er ins Ziel, sonst das Projekt.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { klangbrowser } from './browser.mjs';
import { nachweis } from './nachweis.mjs';
import { REZEPT } from './rezept.mjs';
import { schneide } from './schnitt.mjs';

const [work, ziel = fileURLToPath(new URL('../../', import.meta.url))] = process.argv.slice(2);
if (!work) {
  console.error('Aufruf: npm run -s browser -- node tools/audio/bauen.mjs <Arbeitsordner> [Ziel]');
  process.exit(2);
}
const { quellen, dateien } = JSON.parse(readFileSync(new URL('quellen.json', import.meta.url), 'utf8'));
const dir = Object.fromEntries(['quellen', 'roh', 'fertig', 'webm'].map((n) => [n, join(resolve(work), n)]));
for (const d of Object.values(dir)) mkdirSync(d, { recursive: true });
/** Ein Lauf endet nach zehn Sekunden. So viel davon ist zum Arbeiten da, der Rest für das Stück, das gerade läuft. */
const end = Date.now() + 5500, late = () => Date.now() > end;

/* ---------------------------------------------------------- Originale */
/** Name einer Aufnahme: Pfad ohne Endung, „/“ und Leerzeichen als „~“. Bei Archiven steht vorn der Name des Archivs. */
const found = new Map();
(function walk(d, prefix) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) walk(join(d, e.name), `${prefix}${e.name}/`);
    else if (/\.(ogg|mp3|wav|flac)$/i.test(e.name)) found.set(`${prefix}${e.name}`.replace(/\.[^.]+$/, '').replace(/[/ ]/g, '~'), join(d, e.name));
  }
})(dir.quellen, '');
const source = (name) => dateien[name.split('~')[0]] ?? fail(`${name} fehlt in quellen.json`);
function fail(text) {
  throw new Error(text);
}
const raws = [...new Set(Object.values(REZEPT).flatMap((r) => r.aus.map(([name]) => name)))];
const missing = new Set(raws.filter((n) => !found.has(n) && !existsSync(join(dir.roh, `${n}.f32`))).map((n) => n.split('~')[0]));
if (missing.size) {
  console.log(`Es fehlen ${missing.size} Aufnahmen in ${dir.quellen}:`);
  for (const n of missing) console.log(`  ${n}${dateien[n].archiv ? '/ (Archiv, entpackt)' : ''}  ${dateien[n].url}`);
  process.exit(1);
}

/* ------------------------------------------------- Schritt für Schritt */
const pcm = (path) => {
  const b = readFileSync(path);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
const save = (folder, name, samples, info) => {
  writeFileSync(join(dir[folder], `${name}.f32`), Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
  // Zuletzt geschrieben: Steht diese Datei, ist auch der Klang vollständig.
  writeFileSync(join(dir[folder], `${name}.json`), JSON.stringify(info));
};
const info = (folder, name) => JSON.parse(readFileSync(join(dir[folder], `${name}.json`), 'utf8'));
const has = (folder, file) => existsSync(join(dir[folder], file));

let browser = null;
const audio = async () => (browser ??= await klangbrowser());
const load = (name) => ({ ...info('roh', name), samples: pcm(join(dir.roh, `${name}.f32`)) });
const steps = [
  ['Originale dekodiert', raws, (n) => has('roh', `${n}.json`), async (n) => {
    const { erste, bis = 120 } = source(n), b = readFileSync(found.get(n)), r = await (await audio()).decode(erste ? b.subarray(0, erste) : b, bis);
    save('roh', n, r.samples, { channels: r.channels });
  }],
  // Das Rezept steht im Ergebnis: Wer es ändert, bekommt genau diesen Klang neu.
  ['Klänge geschnitten', Object.keys(REZEPT), (n) => has('fertig', `${n}.json`) && info('fertig', n).rezept === JSON.stringify(REZEPT[n]), (n) => {
    const { samples, ...rest } = schneide(REZEPT[n], load);
    save('fertig', n, samples, { ...rest, rezept: JSON.stringify(REZEPT[n]) });
  }],
  ['Klänge kodiert', Object.keys(REZEPT), (n) => has('webm', `${n}.json`) && info('webm', n).rezept === JSON.stringify(REZEPT[n]), async (n) => {
    const { channels, art } = info('fertig', n);
    writeFileSync(join(dir.webm, `${n}.webm`), await (await audio()).encode(pcm(join(dir.fertig, `${n}.f32`)), channels, channels > 1 ? 68 : { schlag: 64, schleife: 52, ton: 56, stück: 56 }[art]));
    writeFileSync(join(dir.webm, `${n}.json`), JSON.stringify({ rezept: JSON.stringify(REZEPT[n]) }));
  }],
];
let ready = true;
try {
  for (const [title, names, done, work] of steps) {
    let open = names.filter((n) => !done(n));
    while (open.length && !late()) await work(open.shift());
    console.log(`${title}: ${names.length - open.length} von ${names.length}`);
    if (open.length) {
      ready = false;
      break;
    }
  }
} finally {
  await browser?.close();
}
if (ready) console.log(nachweis({ quellen, source, rezept: REZEPT, info: (n) => info('fertig', n), webm: (n) => readFileSync(join(dir.webm, `${n}.webm`)), ziel }));
else console.log('Noch nicht fertig: denselben Befehl noch einmal ausführen.');
