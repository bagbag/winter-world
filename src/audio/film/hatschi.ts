import { SCHUB, TRÖÖT } from '../../regions/klemmenau/katzenwarte/schnupfen.ts';
import type { World } from '../../sim/world.ts';
import type { FilmTon } from './filmton.ts';
import { instrumente, type Stück } from './stueck.ts';
import type { Folgenton, Szene } from './szenen.ts';

/** Folge 2. „Ha-a-aaa …“: Die Melodie klettert Stufe um Stufe und bleibt oben stehen. Dort hält das Fagott vor jedem Nieser die Luft an. */
export const SCHNUPFEN: Stück = {
  tempo: 108, gain: 0.95,
  spuren: {
    fagott: { noten: "c'4 d' e' | g'2 e'4 | c' d' e' | d'2. | c'4 d' e' | g'2 a'4 | g' f' d' | c'2.", klang: [['fagott', -12, 0.34, 0.86]] },
    /** Die Maus spielt dasselbe, winzig und hoch. */
    piccolo: { noten: "c'4 d' e' | g'2 e'4 | c' d' e' | d'2. | c'4 d' e' | g'2 a'4 | g' f' d' | c'2.", klang: [['piccolo', 24, 0.1, 0.7]] },
    harfe: { noten: "c4 g g | c g g | c g g | g, d d | c g g | e c' c' | g, f f | c g r", klang: [['harfe', 0, 0.15, 1]] },
  },
};
const GEMÜTLICH = ['fagott', 'harfe'], WINZIG = ['piccolo', 'harfe'];
const meer = (k: number) => (id: string): number => (/^(hafen\/meer|leuchtturm\/brandung)/.test(id) ? k : 0);

/** Immer kürzer Luft holen, dann der Nieser. Alles hängt an der Katze, so passt es auch, wenn der Schnitt anders liegt. */
const HOLT = [[0.1, 0.26, 1], [1.75, 0.34, 1.2], [3.2, 0.3, 1.5], [4.35, 0.34, 1.7], [5.3, 0.36, 2]] as const;
/** Sie hat keine Zeit mehr: Der Nieser kommt nach zwei Sekunden. */
const HOLT_SCHNELL = [[0.1, 0.3, 1.45], [1.05, 0.36, 1.9]] as const;
const niest = (f: FilmTon, w: World, holt: typeof HOLT | typeof HOLT_SCHNELL = HOLT): void => {
  const tut = w.regie.lage('katze')?.haltung, luft = tut === 'holt Luft mit Flocke' || tut === 'holt Luft';
  if (luft || tut === 'niest') f.musik.halte(0.2);
  if (luft) {
    // Haaa, haaa, ha, ha: immer kürzer. So kommt der Nieser nie aus der Stille.
    for (const [nach, stärke, tempo] of holt) f.sobald('katze', tut, nach, () => f.laut('luftholen', stärke, { tempo }));
  }
  f.sobald('katze', 'niest', 0, () => {
    f.laut('niesen', 0.5, { tempo: 0.88 });
    f.nah(['wumms', 0.1, 0.16, 0.5, 260]);
  });
  // Dann rieselt es.
  f.sobald('katze', 'niest', 1.5, () => [96, 91, 93, 88, 91, 86, 84].forEach((m, i) => f.töne('klangstab', [m], 0.5, 0.07 - i * 0.006, i * 0.17 + (i % 2) * 0.05)));
};
/** Wie bei der Katze, nur winzig. */
const mausNiest = (f: FilmTon, w: World): void => {
  const tut = w.regie.lage('nachbarin')?.haltung;
  if (tut === 'holt Luft' || tut === 'niest') f.musik.halte(0.12);
  if (tut === 'holt Luft') for (const [nach, tempo] of [[0.1, 2.3], [1.2, 2.5], [2.2, 2.8], [3, 3.1], [3.55, 3.4]] as const) f.sobald('nachbarin', tut, nach, () => f.laut('luftholen', 0.12, { tempo }));
  f.sobald('nachbarin', 'niest', 0, () => { f.laut('niesen', 0.17, { tempo: 2.4 }); f.töne('klangstab', [100, 96, 98], 0.12, 0.05, 0.5); });
};
/** Trööööt! Wie ein Schiffshorn, aber gutmütig: Tuba, Fagott und Horn blasen denselben Ton. */
const trötet = (f: FilmTon): void => {
  f.sobald('katze', 'schnäuzt', 2.05, () => f.laut('luftholen', 0.36, { tempo: 1.5 }));
  f.sobald('katze', 'schnäuzt', TRÖÖT.ab, () => { for (const [take, midi, stärke] of [['tuba', 41, 0.36], ['fagott', 53, 0.26], ['waldhorn', 53, 0.2]] as const) f.töne(take, [midi], (TRÖÖT.bis - TRÖÖT.ab) / 1.9, stärke); });
};
/** Ruft `tu` auf, wenn das Tuch so viele Sekunden zu ihr unterwegs ist. */
const zieht = (f: FilmTon, w: World, zeiten: readonly number[], tu: (i: number) => void): void => {
  const l = w.regie.lage('tuch');
  if (l?.haltung === 'zur Nase') zeiten.forEach((nach, i) => f.sobald('tuch', l.haltung, nach, () => tu(i)));
};
/** Erst wenn es das Tuch heranzieht (14,5 Sekunden nach dem Losreißen), wird der Sog groß. Er läuft über die Schnitte hinweg. */
const mitLuft = (f: FilmTon, w: World): void => zieht(f, w, [14.5, 15.7, 16.7], (i) => f.laut('luftholen', 0.26 + i * 0.05, { tempo: 1 + i * 0.15 }));
/** Das Tuch hat sich losgerissen. */
const fliegtDavon = (w: World): boolean => w.regie.stand('tuch')?.station === 'segel';

const szenen: Record<string, Szene> = {
  '1.1': { beginn: (f) => f.töne('klangstab', [91, 96], 0.42, 0.1, 0.9) },
  '1.2': { welt: meer(0.3), musik: { stück: SCHNUPFEN, mit: GEMÜTLICH, warte: 0.3 } },
  '1.3': { musik: { stück: SCHNUPFEN, mit: GEMÜTLICH }, weiter: niest },
  '1.4': { welt: meer(0.3), musik: { stück: SCHNUPFEN, mit: GEMÜTLICH }, weiter: niest },
  // Ein höflicher Ton, ein Schniefen, dann kommt die Melodie wieder. Nach einer Blende beginnt sie neu, sonst holt `weiter` sie zurück.
  '1.5': { welt: meer(0.45), musik: { stück: SCHNUPFEN, mit: GEMÜTLICH, laut: 0.8, warte: 3 }, beginn: (f) => { f.töne('klangstab', [76, 79], 0.3, 0.14, 0.2); f.laut('schniefen', 0.2, { nach: 1.5, tempo: 0.7 }); f.musik.weiter(3); } },
  '2.1': { welt: meer(0.4), weiter: (f, w) => { niest(f, w); f.sobald('katze', 'niest', 1.1, () => f.laut('sausen', 0.34, { tempo: 0.85 })); } },
  '2.2': { welt: meer(0.8), beginn: (f) => { f.laut('sausen', 0.26, { nach: 0.2 }); f.nah(['knarren', 0.7, 0.24, 0.8], ['boot', 1.1, 0.3, 0.9], ['knarren', 2.3, 0.2, 0.95], ['boot', 3, 0.24, 1.05], ['knarren', 4.1, 0.16, 0.85]); } },
  // Erst nur ein kleiner Hügel, der schnarcht.
  '2.3': {
    welt: meer(0.2), beginn: (f) => f.laut('schnarchen', 0.12, { nach: 0.1, tempo: 2 }),
    weiter: (f) => {
      f.sobald('nachbarin', 'geweckt', 0.05, () => { f.laut('sausen', 0.13, { tempo: 1.4 }); [100, 96, 98, 93, 96].forEach((m, i) => f.töne('klangstab', [m], 0.4, 0.05, 0.25 + i * 0.1)); });
      f.sobald('nachbarin', 'geweckt', 1.5, () => f.laut('fiepen', 0.16));
    },
  },
  '2.3a': { welt: meer(0.2), weiter: (f, w) => niest(f, w, HOLT_SCHNELL) },
  // Sie überlegt. Beide Ohren steil: Pling!
  '2.4': { welt: meer(0.2), weiter: (f) => f.sobald('nachbarin', 'überlegt', 4.4, () => f.töne('klangstab', [88], 0.6, 0.2)) },
  // Zwei große Nicker, ja, ja. Sie zieht sich das Tuch herunter, und fort ist es.
  '2.5': {
    welt: meer(0.3), musik: { stück: SCHNUPFEN, mit: WINZIG, tempo: 1.12 },
    weiter: (f, w) => {
      const tut = w.regie.lage('nachbarin')?.haltung;
      if (tut === 'entschließt sich') [2.75, 3.45].forEach((nach, i) => f.sobald('nachbarin', tut, nach, () => f.töne('klangstab', [84 + i * 4], 0.4, 0.15)));
      if (tut === 'hält das Tuch') f.sobald('nachbarin', tut, 0, () => f.laut('flügel', 0.16, { tempo: 0.8 }));
      if (!fliegtDavon(w)) f.musik.halte(); else f.einmalImKapitel('fliegt', () => { f.laut('flügel', 0.3, { tempo: 0.55 }); f.musik.weiter(0.3); });
    },
  },
  // Huiii! Der Wind trägt es, und die Melodie der Maus fliegt mit.
  '2.6': {
    welt: meer(0.4), musik: { stück: SCHNUPFEN, mit: WINZIG, tempo: 1.25 },
    beginn: (f) => { f.laut('sausen', 0.32, { nach: 0.2, tempo: 1.1 }); f.laut('flügel', 0.2, { nach: 2.2, tempo: 0.5 }); f.musik.weiter(0.1); },
  },

  // Die Melodie der Maus, eilig
  '3.1': { welt: meer(0.5), musik: { stück: SCHNUPFEN, mit: WINZIG, tempo: 1.4, warte: 0.2 }, beginn: (f) => f.nah(['knarren', 0.4, 0.18, 0.9]) },
  // Haaa … und Nase zu: Zwei kleine Stöße bleiben stecken.
  '3.2': { weiter: (f, w) => { niest(f, w); for (const nach of [1.5, 2.5]) f.sobald('katze', 'verkneift', nach, () => f.laut('niesen', 0.12, { tempo: 1.9 })); } },
  // Sie pustet rückwärts: ein Sog, immer höher.
  '3.3': { welt: meer(0.2), weiter: (f, w) => zieht(f, w, [0.2, 1.9, 3.5, 4.9, 6.1], (i) => f.laut('sausen', 0.2 + i * 0.025, { tempo: 0.9 + i * 0.16 })) },
  // Ihr Atemzug lädt ein, dann holen die Maus und die Kinder mit Luft.
  '3.4': { weiter: (f, w) => {
    const tut = w.regie.lage('katze')?.haltung;
    if (tut === 'holt Luft') f.sobald('katze', tut, 0.1, () => f.laut('luftholen', 0.2, { tempo: 0.8 }));
    mitLuft(f, w);
  } },
  '3.4a': { weiter: (f, w) => { mausNiest(f, w); mitLuft(f, w); } },
  '3.4b': { weiter: mitLuft },
  // Der Sog bricht ab. Das Tuch sitzt, und es ist still.
  '4.1': { beginn: (f) => f.laut('luftholen', 0.26, { tempo: 0.7 }), weiter: (f) => { f.sobald('katze', 'lauscht', 0, () => f.laut('flügel', 0.16, { tempo: 0.5 })); trötet(f); } },
  '4.2': { weiter: trötet },
  // Ein einzelnes, ehrliches Klatschen, dazu schaukelt das Boot.
  '4.3': { welt: meer(0.4), beginn: (f) => f.nah(['boot', 0.2, 0.2, 0.9], ...[0.7, 1.35, 1.95, 2.5, 3.1].map((t, i) => ['pflaster', t, 0.34 - i * 0.03, 1.7 + (i % 2) * 0.12] as const)) },
  '4.4': { schnurren: 0.45, musik: { stück: SCHNUPFEN, mit: GEMÜTLICH, tempo: 0.86, laut: 0.85, warte: 0.9 }, beginn: (f) => f.töne('klangstab', [88], 0.6, 0.14, 0.2) },
  // Danke, liebe Maus! Sie nickt.
  '4.5': { welt: meer(0.2), musik: { stück: SCHNUPFEN, mit: WINZIG, laut: 0.8, warte: 0.2 }, weiter: (f) => f.sobald('nachbarin', 'nickt', 0.3, () => f.laut('fiepen', 0.17)) },

  // Ganz leise klappern die Zähne.
  '5.1': { welt: meer(0.2), weiter: (f) => f.sobald('nachbarin', 'friert', 0.3, () => f.nah(...Array.from({ length: 14 }, (_, i) => ['zahn', i * 0.1 + (i > 6 ? 0.25 : 0), 0.09, 1.9 + (i % 2) * 0.2] as const))) },
  // Wolle schleift über den Tisch, ganz vorsichtig.
  '5.1a': { welt: meer(0.2), weiter: (f) => f.sobald('katze', 'schiebt', SCHUB.ab, () => { f.laut('pinsel', 0.3, { tempo: 0.62 }); f.nah(['wumms', SCHUB.bis - SCHUB.ab, 0.1, 1.2, 700]); }) },
  '5.2': { welt: meer(0.5), musik: { stück: SCHNUPFEN, mit: GEMÜTLICH, warte: 0.2 } },
  '5.3': { welt: meer(0.2), musik: { stück: SCHNUPFEN, mit: WINZIG, laut: 0.75, warte: 1.6 }, weiter: (f) => f.sobald('nachbarin', 'nickt', 0.3, () => f.laut('fiepen', 0.17)) },
  '5.4': { welt: meer(0.15), musik: { stück: SCHNUPFEN, mit: WINZIG, laut: 0.75 }, weiter: mausNiest },
  '5.4a': { welt: meer(0.15), musik: { stück: SCHNUPFEN, mit: WINZIG, laut: 0.75 }, weiter: mausNiest },
  // Ein einziger Paukenschlag, rund und tief. Er soll sie erschrecken und nicht die Kinder.
  '5.5': { weiter: (f) => f.sobald('katze', 'erschrickt', 0.05, () => f.nah(['wumms', 0, 0.42, 0.7, 380])) },
  // Die Maus nickt, und zum ersten Mal spielen Fagott und Piccolo zusammen, bis zum Schlusston.
  '5.6': { welt: meer(0.2), weiter: (f) => f.sobald('nachbarin', 'nickt', 0.1, () => {
    for (const [take, hub, stärke] of [['fagott', -12, 0.32], ['piccolo', 24, 0.1], ['harfe', 0, 0.2]] as const) f.töne(take, [67, 65, 62, 60].map((m) => m + hub), 0.5, stärke);
  }) },
};
const alle = instrumente(SCHNUPFEN);
export const hatschi: Folgenton = {
  szenen,
  vorrat: { 1: [...alle, 'klangstab', 'wumms'], 2: [...alle, 'klangstab', 'wumms', 'knarren', 'boot'], 3: [...alle, 'wumms', 'klangstab', 'knarren'], 4: [...alle, 'tuba', 'waldhorn', 'klangstab', 'pflaster', 'boot', 'schnurren'], 5: [...alle, 'klangstab', 'zahn', 'wumms'] },
  laute: { 1: ['luftholen', 'niesen', 'schniefen'], 2: ['luftholen', 'niesen', 'sausen', 'fiepen', 'flügel', 'schnarchen'], 3: ['luftholen', 'niesen', 'sausen'], 4: ['luftholen', 'flügel', 'fiepen'], 5: ['luftholen', 'niesen', 'fiepen', 'pinsel'] },
};
