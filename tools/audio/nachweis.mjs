/** Schreibt die fertigen Dateien nach public/audio und den Nachweis nach src/audio/takes.ts. */
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const file = (name) => `${name.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')}.webm`;
/** Was mit den Aufnahmen geschah. CC BY verlangt, Änderungen zu nennen. */
const edit = (r) => [
  { schlag: r.aus.some(([, p]) => Array.isArray(p) || p?.n) ? 'Stellen ausgeschnitten' : 'beschnitten', schleife: 'zur nahtlosen Schleife geblendet', ton: 'Einzeltöne beschnitten', stück: 'beschnitten und ausgeblendet' }[r.art],
  'Rumpeln entfernt', r.lp && 'Höhen begrenzt', r.rausch && 'Rauschen gesenkt', r.ebnen && 'Pegel geebnet', !r.stereo && 'auf Mono gemischt', 'Lautheit angeglichen',
].filter(Boolean).join(', ');
/** Wert als TypeScript. Anführungszeichen im Text werden zu typografischen, dann braucht nichts ein Fluchtzeichen. */
const ts = (v) => JSON.stringify(v).replace(/"([A-Za-z_]\w*)":/g, '$1:').replace(/'/g, '’').replace(/\\"/g, '“').replace(/"/g, "'").replace(/,/g, ', ').replace(/, {2}/g, ', ').replace(/([a-z0-9]):(?=['[t{\d])/gi, '$1: ');
const key = (k) => (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(k) ? k : `'${k}'`);
const lines = (entries) => entries.map(([k, v]) => `  ${key(k)}: ${ts(v)},`).join('\n');

export function nachweis({ quellen, source, rezept, info, webm, ziel }) {
  const out = join(ziel, 'public/audio'), takes = {}, used = new Set();
  mkdirSync(out, { recursive: true });
  mkdirSync(join(ziel, 'src/audio'), { recursive: true });
  let bytes = 0;
  for (const [name, r] of Object.entries(rezept)) {
    const b = webm(name), { parts, tones } = info(name), from = [...new Set(r.aus.map(([n]) => source(n).quelle))];
    for (const id of from) used.add(id);
    writeFileSync(join(out, file(name)), b);
    bytes += b.length;
    takes[name] = {
      file: file(name), sha256: createHash('sha256').update(b).digest('hex'), ...(r.titel && { title: r.titel }), ...(r.art === 'stück' && { piece: true }), ...(r.art === 'schleife' && { loop: true }),
      parts, ...(tones && { tones }), from, edit: edit(r),
    };
  }
  const files = new Set(Object.values(takes).map((t) => t.file));
  for (const f of readdirSync(out)) if (f.endsWith('.webm') && !files.has(f)) rmSync(join(out, f));
  const named = Object.entries(quellen).filter(([id]) => used.has(id)).sort(([a], [b]) => (a < b ? -1 : 1));
  writeFileSync(join(ziel, 'src/audio/takes.ts'), head + lines(named) + middle + lines(Object.entries(takes)) + foot);
  return `${files.size} Klänge aus ${named.length} Quellen, ${(bytes / 1e6).toFixed(2)} MB`;
}

const head = `/**
 * Nachweis aller Tonaufnahmen: Woher, von wem, unter welcher Lizenz, was daran verändert wurde, mit Prüfsumme der Datei in public/audio.
 * Erzeugt von tools/audio; bitte nicht von Hand ändern. CC BY verlangt, dass \`SOURCES\` in der Oberfläche nachzulesen ist.
 */
export type Source = {
  title: string; author: string;
  /** Seite, auf der die Lizenz steht */
  page: string;
  licence: string; licenceUrl?: string;
  /** Vom Urheber gewünschter Wortlaut der Nennung */
  credit?: string;
};
export type Take = {
  file: string; sha256: string;
  title?: string;
  /** Beginn und Dauer jeder Fassung in Sekunden */
  parts: readonly (readonly [at: number, seconds: number])[];
  loop?: true;
  /** Ganzes Musikstück */
  piece?: true;
  /** Instrument: MIDI-Nummer je Fassung */
  tones?: readonly number[];
  from: readonly SourceId[];
  edit: string;
};

const list = <K extends string>(s: Record<K, Source>): Record<K, Source> => s;
export const SOURCES = list({
`;
const middle = `
});
export type SourceId = keyof typeof SOURCES;

const takes = <K extends string>(t: Record<K, Take>): Record<K, Take> => t;
export const TAKES = takes({
`;
const foot = `
});
export type TakeName = keyof typeof TAKES;
`;
