import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, test } from 'node:test';
import { FADEN, fadenschild } from '../src/regions/faden.ts';
import en from '../src/regions/faden.en.ts';
import { beimWechsel, ENGLISCH_FERTIG, fehlt, nth, stelle, t, type Texte } from '../src/sprache/index.ts';

type Meldung = { readonly art: string; readonly datei: string; readonly was: string };
const { prüfe, OFFEN } = (await import(new URL('../tools/sprache.mjs', import.meta.url).href)) as { OFFEN: readonly string[]; prüfe(o?: { root?: string; offen?: readonly string[] }): Promise<{ fehler: readonly Meldung[]; hinweise: readonly Meldung[] }> };

afterEach(() => stelle('de'));

/** Schwierige Fälle, wörtlich aus dem Quelltext */
const EN: Texte = {
  'Bäcker Krume': 'Baker Crumb', 'Ableserin Quecksilber': 'Dial-Reader Mercury', 'Haus Wolle': 'Woolley House', Wolle: 'Wool', Schnee: 'Snow', heute: 'today', übermorgen: 'the day after tomorrow',
  'Herr Eilig verpasste {0}. „Knapp“, sagte er.': 'Mr Scurry missed {0}. “Close,” he said.', 'einen Zug': 'a train', 'seinen {0}. Zug': (n) => `his ${nth(n)} train`,
  'ist verreist und kommt {0} zurück. {1}': 'away, and back {0}. {1}', 'Gerade {0}': 'Right now, {0}', 'Schläft bei {0} auf dem Sofa': 'Asleep on {0}’s sofa', 'gießt Kerzen': 'pouring candles',
  '{0} ist {1}. {2}': '{0} is {1}. {2}', '{0} ist {1}.': '{0} is {1}.', daheim: 'at home', 'Wartet noch auf ein Päckchen.': 'Still waiting for a parcel.',
  'Das Große Auge verweilte {0} Sekunden {1}. {2}': 'The Big Eye lingered {1} for {0} seconds. {2}', 'über dem Bahnhof': 'over the station', 'Niemand traute sich zu winken.': 'Nobody dared to wave.',
  'verkauft {0}': (w) => `selling ${w.toLowerCase()}`, 'bringt ein Päckchen zu {0}': 'taking a parcel to {0}', 'Zurzeit {0} Einheiten hoch.': 'Currently {0} units tall.', 'Pst.\nWir singen\ngerade.': 'Shh.\nWe are\nsinging.', 'Nie gezeigt': null,
};

test('t: ganze Sätze, Muster in Mustern, Zählwörter, andere Reihenfolge', () => {
  stelle('en', EN);
  for (const [de, en] of [
    ['Pst.\nWir singen\ngerade.', 'Shh.\nWe are\nsinging.'],
    ['Herr Eilig verpasste seinen 22. Zug. „Knapp“, sagte er.', 'Mr Scurry missed his 22nd train. “Close,” he said.'],
    ['Herr Eilig verpasste einen Zug. „Knapp“, sagte er.', 'Mr Scurry missed a train. “Close,” he said.'],
    ['ist verreist und kommt übermorgen zurück. Gerade gießt Kerzen', 'away, and back the day after tomorrow. Right now, pouring candles'],
    ['ist verreist und kommt heute zurück. Schläft bei Ableserin Quecksilber auf dem Sofa', 'away, and back today. Asleep on Dial-Reader Mercury’s sofa'],
    ['Bäcker Krume ist daheim.', 'Baker Crumb is at home.'],
    ['Bäcker Krume ist daheim. Wartet noch auf ein Päckchen.', 'Baker Crumb is at home. Still waiting for a parcel.'],
    ['Das Große Auge verweilte 41 Sekunden über dem Bahnhof. Niemand traute sich zu winken.', 'The Big Eye lingered over the station for 41 seconds. Nobody dared to wave.'],
    ['Zurzeit 6,2 Einheiten hoch.', 'Currently 6.2 units tall.'],
    ['17:30', '17:30'],
    // Name und Wort: Der ganze Name steht für sich im Wörterbuch.
    ['bringt ein Päckchen zu Haus Wolle', 'taking a parcel to Woolley House'], ['verkauft Wolle', 'selling wool'], ['Wolle', 'Wool'],
  ] as const) assert.equal(t(de), en);
  assert.deepEqual([...fehlt], []);
  assert.deepEqual(['1', '2', '3', '11', '12', '13', '21', '111', '122'].map(nth), ['1st', '2nd', '3rd', '11th', '12th', '13th', '21st', '111th', '122nd']);
});

test('t: Unbekanntes bleibt ganz deutsch und wird gemeldet, Deutsch bleibt unberührt', () => {
  assert.equal(t('verkauft Schnee'), 'verkauft Schnee');
  stelle('en', EN);
  for (const s of ['verkauft Zuckerwatte', 'Nie gezeigt']) assert.equal(t(s), s);
  assert.deepEqual([...fehlt], ['verkauft Zuckerwatte', 'Nie gezeigt']);
  // Ein Muster ohne eigenen Text setzt nur Namen zusammen und verdeckt sonst nichts.
  stelle('en', { '{0} {1}': '{0} {1}', Jörg: 'Jory', Wolle: 'Woolley', strickt: 'knitting', Schnee: 'Snow', 'im Bett': 'in bed' });
  assert.equal(t('Jörg Wolle'), 'Jory Woolley');
  for (const s of ['strickt Wolle', 'Schnee im Bett']) assert.equal(t(s), s);
});

test('Der rote Faden: fünfzehn Schilder ergeben in beiden Sprachen den ganzen Satz', () => {
  const schilder = Array.from({ length: 15 }, (_, i) => fadenschild(i + 1)), lies = () => schilder.map((s) => s()).join(' ');
  assert.equal(lies(), FADEN);
  stelle('en', en);
  assert.equal(lies(), 'For you, because you look so closely, even when nothing is happening. Be back soon.');
  assert.deepEqual([...fehlt], []);
});

test('t: Kartenfelder, Kennzeichen und Tasten bleiben und fehlen nicht', () => {
  stelle('en', EN);
  for (const s of ['B4', 'OT-1', 'W-24', 'Q, E', 'G']) assert.equal(t(s), s);
  assert.deepEqual([...fehlt], []);
});

test('beimWechsel ruft nach dem Wechsel und lässt sich abmelden', () => {
  const da: string[] = [], ab = beimWechsel(() => da.push(t('Schnee')));
  stelle('en', EN);
  stelle('de');
  ab();
  stelle('en', EN);
  assert.deepEqual(da, ['Snow', 'Schnee']);
});

/** Kleines Projekt aus wenigen Dateien prüfen */
async function probe(dateien: Record<string, string>, offen: readonly string[] = []) {
  const root = mkdtempSync(join(tmpdir(), 'sprache-'));
  try {
    writeFileSync(join(root, 'package.json'), '{"type":"module"}');
    for (const [f, inhalt] of Object.entries(dateien)) {
      mkdirSync(dirname(join(root, f)), { recursive: true });
      writeFileSync(join(root, f), inhalt);
    }
    return await prüfe({ root, offen });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
const arten = (l: readonly Meldung[]) => l.map((m) => m.art);
const SEE = 'src/regions/stadt/see/build.ts', SEE_EN = 'src/regions/stadt/see/en.ts';

test('Prüfung: vollständig übersetzt ist grün', async () => {
  const r = await probe({
    [SEE]: 'export const a = { notes: ["zieht einen Stiefel heraus"], text: `wartet mit ${1} auf den Biss` }; const LAST = ["Wolle"]; export const h = `Haus ${LAST[0]}`; export const b = "Bauteil Nr. sieben";',
    [SEE_EN]: 'export default { "zieht einen Stiefel heraus": "pulling out a boot", "wartet mit {0} auf den Biss": (n) => `waiting with ${n}`, "Haus Wolle": "Woolley House", "Haus {0}": "House {0}", Wolle: "Wool", "Bauteil Nr. sieben": null };',
  });
  assert.deepEqual(r.fehler, []);
});

test('Prüfung: Fehlendes und Verwaistes ist rot, in offenen Ordnern nur ein Hinweis', async () => {
  const dateien = { [SEE]: 'export const s = { text: "Baden ab Juli" };', [SEE_EN]: 'export default { "Baden ab Juni": "Swimming from June" };' };
  assert.deepEqual(arten((await probe(dateien)).fehler).sort(), ['fehlt', 'verwaist']);
  const offen = await probe(dateien, ['src/regions/stadt']);
  assert.deepEqual(offen.fehler, []);
  assert.deepEqual(arten(offen.hinweise).sort(), ['fehlt', 'verwaist']);
  // Ein neuer Ordner daneben ist sofort streng.
  assert.ok((await probe({ 'src/regions/mond/build.ts': dateien[SEE] }, ['src/regions/stadt', 'src/regions/*.ts'])).fehler.length);
});

test('Prüfung: Bindestrichnamen und aus Namen gelöste Berufe sind nicht verwaist, Titel von Aufnahmen kein Text', async () => {
  const r = await probe({
    'src/sim/people.ts': 'const l = ["Häkel-Hanne", "Bergbahner Haken"]; const TITLES = /^(Bäcker|Senn)\\b/; for (const n of ["Kuno"]) add(n + ", Paketdienst");', 'src/audio/takes.ts': 'export const T = { a: { title: "Winter in den Bergen", author: "Jemand Anders" } };',
    'src/sprache/namen.en.ts': 'export default { "Häkel-Hanne": "Crochet Connie", "Bergbahner Haken": "Zip Driver Clasp", "Bäcker": "Baker", "Senn": "Cheesemaker", "Kuno, Paketdienst": "Kuno, Parcel Service", "Kuno": "Kuno", "Paketdienst": "Parcel Service" };',
  });
  assert.deepEqual(r.fehler, []);
});

test('Prüfung: Aufrufe in Shadern und Kennungen in Mengen sind kein Text, ähnliche Sätze schon', async () => {
  const r = await probe({
    'src/view/a.ts': `const g = { grund: 'kiesgrund(p, tiefe)' }, t = { done: new Set(['kragenknopf']) };
      const s = { text: 'grundlos (oder?)' }, d = { done: 'gestrichen' }, m = { menge: new Set(['Bitte nicht wecken']) };`,
  });
  assert.deepEqual(r.fehler.map((m) => m.was), ['Zeile 2: „grundlos (oder?)“', 'Zeile 2: „gestrichen“', 'Zeile 2: „Bitte nicht wecken“']);
});

test('Prüfung: null gilt nur im eigenen Ordner', async () => {
  const r = await probe({ [SEE]: 'export const s = "Ein Bauteil";', 'src/view/a.ts': 'export const s = "Ein Bauteil";', [SEE_EN]: 'export default { "Ein Bauteil": null };' });
  assert.deepEqual(r.fehler.map((m) => [m.art, m.datei]), [['fehlt', 'src/view/a.ts']]);
});

test('Prüfung: zwei Übersetzungen für denselben Schlüssel sind immer rot und nennen beide Dateien', async () => {
  const dateien = { 'src/sprache/namen.en.ts': 'export default { Wolle: "Woolley" };', [SEE_EN]: 'export default { Wolle: "Wool" };' };
  const { fehler } = await probe(dateien, ['src/regions/stadt']);
  assert.deepEqual(arten(fehler), ['zwei Übersetzungen']);
  assert.match(`${fehler[0]!.datei} ${fehler[0]!.was}`, /namen\.en\.ts/);
  assert.match(`${fehler[0]!.datei} ${fehler[0]!.was}`, /see\/en\.ts/);
  const gleich = await probe({ ...dateien, [SEE_EN]: 'export default { Wolle: "Woolley" };' }, ['src/regions/stadt']);
  assert.deepEqual(gleich.fehler, []);
});

test('Prüfung: falsche Lücken und Sprache in der Welt sind immer rot, abweichende Namen im übersetzten Ordner', async () => {
  const offen = ['src/regions/stadt', 'src/sim'];
  const r = await probe({
    [SEE_EN]: 'export default { "{0} von {1}": "{0} of", "{1} vor {0}": "{1} before {0}", "Leer": "" };',
    'src/sim/port.ts': "import { t } from '../sprache/index.ts';", 'src/sim/people.ts': "import { t } from '../sprache/index.ts';", 'src/sim/people.en.ts': 'export default {};',
  }, offen);
  assert.deepEqual(r.fehler.map((m) => [m.art, m.datei]), [['Sprache in der Welt', 'src/sim/people.ts'], ['Lücken', SEE_EN], ['Lücken', SEE_EN], ['leer', SEE_EN]]);
  const namen = await probe({ 'src/sprache/namen.en.ts': 'export default { "Herr Eilig": "Mr Scurry" };', [SEE]: 'export const n = ["Herr Eilig", "Herr Eilig rennt"];', [SEE_EN]: 'export default { "Herr Eilig rennt": "Mr Rush runs" };' });
  assert.deepEqual(arten(namen.fehler), ['Name']);
});

test('Das Projekt selbst: keine Fehler', async () => {
  const { fehler } = await prüfe();
  assert.deepEqual(fehler.map((m) => `${m.art} · ${m.datei} · ${m.was}`), []);
});

test('Der Umschalter erscheint genau dann, wenn kein Ordner mehr offen ist', () => assert.equal(ENGLISCH_FERTIG, OFFEN.length === 0));
