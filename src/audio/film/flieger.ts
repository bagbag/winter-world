import { KAI, VORBEI } from '../../folge/flieger.ts';
import { FLIEGER, unterwegs } from '../../folge/flug.ts';
import { GEBLENDET, blinken } from '../../view/folk/acts.ts';
import type { FilmTon } from './filmton.ts';
import { instrumente, type Stück } from './stueck.ts';
import type { Folgenton, Szene } from './szenen.ts';
import { ZEICHEN_KLÄNGE } from './weise.ts';

/** Folge 4. Drei Töne hinauf sind eine Frage: „Bist du da?“ Drei hinab sind die Antwort: „Ja, bin da.“ Zusammen ist es das Lied. */
const FRAGE = [74, 78, 81] as const, ANTWORT = [81, 78, 74] as const;
export const RUF: Stück = {
  tempo: 92, gain: 0.85,
  spuren: {
    flöte: { noten: "d'4 fis' a'2 | b'4 a' g'2 | d'4 fis' a'2 | a'4 fis' d'2", klang: [['flöte', 12, 0.27, 0.88]] },
    harfe: { noten: "d4 a d' a | g b d' b | d a d' a | a, g d a", klang: [['harfe', 0, 0.2, 1]] },
  },
};
const fragt = (f: FilmTon, nach: number, stärke = 0.22): void => f.töne('flöte', FRAGE, 0.42, stärke, nach);
const wusch = (f: FilmTon, stärke: number): void => f.laut('sausen', stärke, { tempo: 2.1 });
/** Ein Ton je Blinken, hoch und hell wie das Licht. Quast brummt ihn auf dem Fagott mit. */
const blink = (f: FilmTon, midi: number, quast: number): void => {
  f.ton(midi);
  if (quast) f.töne('fagott', [midi - 24], 0.55, quast);
};
/** Dreimal wird es hell: beim ersten Mal nach `ab` Sekunden, dann alle `takt`. */
const antwortet = (f: FilmTon, ab: number, takt: number, quast: number): void =>
  f.stufen(Math.min(3, Math.floor((f.dauert - ab) / takt) + 1), (n) => blink(f, ANTWORT[n - 1]!, quast), Math.max(0, Math.floor((f.dauert - ab) / takt)));
const QUAST = 'Leuchtturmwärter Quast', FALZ = 'Fliegerkind Falz', KOMMA = 'Schulkind Komma';
/** Sekunden von Hell zu Hell: Quasts Löffel in 3.5, der Turm in 4.2 (folge/flieger.ts) */
const HELL = 2.4, BLINK = 1.25;
/** Oben auf dem Turm, und nachts auf der Rampe */
const OBEN = [['meer', 0.1, 1, 800], ['wind', 0.05, 1, 900]] as const, NACHT = [['wind', 0.06, 0.95, 800]] as const;
const WIND = [['wind', 0.15, 1, 1100]] as const;

const szenen: Record<string, Szene> = {
  '1.1': { beginn: (f) => fragt(f, 0.5), weiter: (f) => f.stufen(Math.floor((f.dauert + 0.4) / 1.7), (n) => f.laut('pinsel', 0.13, { tempo: n % 2 ? 1.7 : 1.5 }), 0) },
  // Wind in den Seiten. Drüben bei Komma klirrt eine Tasse.
  '1.2': { grund: WIND },
  '1.2a': { grund: WIND, beginn: (f) => f.nah(['becher', 1.1, 0.14, 1.1, 3000]) },
  '1.3': {
    grund: [['wind', 0.09, 1, 900]], beginn: (f) => f.nah(['papier', 0.15, 0.3, 1.1], ['papier', 1.1, 0.24, 1.3]),
    weiter: (f, w) => { if (w.regie.stand(FLIEGER)) f.einmalImKapitel('klick', () => f.nah(['zahn', 0, 0.34, 0.9])); },
  },
  // Die Rampe hinauf und davon
  '1.3a': { grund: WIND, beginn: (f) => f.laut('sausen', 0.34, { tempo: 1.7 }) },
  '1.4': { grund: WIND, weiter: (f, w) => { if (unterwegs(w, 'fort') >= VORBEI - 0.55) f.einmal('wusch', () => wusch(f, 0.3)); } },
  // Oh! Zwei Töne hinunter, und mit den Händen kommt ein ratloses Hm.
  '1.4a': { grund: WIND, beginn: (f) => { f.töne('flöte', [78, 74], 0.3, 0.2, 0.3); f.laut('hm', 0.22, { nach: 1.5, tempo: 1.35 }); } },
  '2.1': { grund: [['wind', 0.11, 1.05, 1300]], musik: { stück: RUF, warte: 0.3 } },
  // Ein leises Tipp auf dem Hut, und Herr Eilig hat seine eigenen zwei Töne.
  '2.2': { grund: [['wind', 0.04, 1, 900]], weiter: (f, w) => { if (w.regie.ist(FLIEGER, 'hut')) f.einmalImKapitel('hut', () => { f.nah(['papier', 0, 0.2, 1.6], ['wumms', 0.02, 0.1, 1.6, 900]); f.weise.zeichen(0.35); }); } },
  '2.3': {
    grund: [['wind', 0.05, 1, 900], ['meer', 0.12, 1, 900]],
    weiter: (f, w) => {
      const t = unterwegs(w, 'meer');
      if (t >= 6.2) f.einmalImKapitel('pfeife', () => f.nah(['trillerpfeife', 0, 0.1, 0.92, 3200]));
      if (t >= KAI - 0.5) f.einmalImKapitel('drüber', () => wusch(f, 0.28));
    },
  },
  '2.4': { grund: [['wind', 0.1, 1, 1200], ['meer', 0.06, 0.9, 700]], beginn: (f) => fragt(f, 1, 0.14) },

  // Quast fragt auch, jeden Abend. Es kommt nichts zurück.
  '3.1': { grund: OBEN, beginn: (f) => f.töne('fagott', FRAGE.map((m) => m - 24), 0.5, 0.24, 2.4) },
  '3.2': { grund: OBEN, weiter: (f, w) => { if (w.regie.ist(FLIEGER, 'gelandet')) f.einmal('landet', () => { f.nah(['papier', 0, 0.26, 1.5], ['papier', 0.16, 0.14, 1.8]); fragt(f, 0.9); }); } },
  '3.3': { grund: OBEN, musik: { stück: RUF, mit: ['harfe'], tempo: 0.75, laut: 0.8, warte: 1.1 }, beginn: (f) => f.nah(['papier', 0.1, 0.3, 1], ['papier', 0.6, 0.22, 1.25]) },
  '3.3a': {
    grund: OBEN, musik: { stück: RUF, tempo: 0.75, laut: 0.6 },
    weiter: (f, w) => { if (w.regie.stand(QUAST)?.station === 'drückt') f.einmal('drückt', () => { f.nah(['papier', 0.15, 0.2, 0.9]); f.laut('seufzer', 0.2, { nach: 1, tempo: 0.8 }); }); },
  },
  // Der Löffel ist lange nicht gedreht worden. Er leuchtet Quast ins Gesicht, und der grüßt mit der Mütze sein eigenes Licht.
  '3.4': {
    grund: OBEN, beginn: (f) => { f.laut('quietschen', 0.2, { nach: 0.15, tempo: 0.8 }); f.nah(['knarren', 0.2, 0.2, 1.5], ['knarren', 1.5, 0.16, 1.75]); },
    weiter: (f) => {
      if (f.dauert > GEBLENDET) f.einmal('geblendet', () => f.töne('klangstab', [89, 93], 0.12, 0.17));
      if (f.dauert > GEBLENDET + 2) f.einmal('gruß', () => f.töne('fagott', [57, 62, 50], 0.3, 0.26));
    },
  },
  // Hell, dunkel: Jedes Mal, wenn es wieder hell wird, kommt ein Ton der Antwort.
  '3.5': {
    grund: OBEN,
    weiter: (f) => {
      antwortet(f, 3, HELL, 0.24);
      f.einmal(`stiel${Math.floor((f.dauert - 0.7) / (HELL / 2))}`, () => f.dauert > 0.7 && f.nah(['knarren', 0, 0.09, 2]));
    },
  },

  // Dieselbe Frage, kleiner und langsamer. Niemand antwortet.
  '4.1': { grund: NACHT, beginn: (f) => f.töne('flöte', FRAGE, 0.6, 0.13, 1.6) },
  '4.2': { grund: NACHT, weiter: (f) => antwortet(f, 1.65, BLINK, 0) },
  '4.2a': { grund: OBEN, weiter: (f) => antwortet(f, 1.45, BLINK, 0.22) },
  // Falz deckt die Lampe zu, Papier streift das Glas. Wird sie wieder hell, hüpft Falz, und die Frage steigt mit.
  '4.3': {
    grund: NACHT,
    weiter: (f, w) => {
      const s = w.regie.stand(FALZ);
      if (s?.station !== 'blinkt') return;
      const { zu, hopp } = blinken(w.time - s.seit);
      // Das nächste Mal, das noch nicht geklungen hat
      const n = FRAGE.findIndex((_, i) => !f.war(`hell${i}`));
      if (n < 0) return;
      if (zu > 0) f.einmal(`zu${n}`, () => f.nah(['papier', 0, 0.2, 1.5]));
      if (hopp > 0 && f.war(`zu${n}`)) f.einmal(`hell${n}`, () => f.töne('flöte', [FRAGE[n]!], 0.4, 0.17 + n * 0.05));
    },
  },
  '4.4': {
    grund: NACHT,
    weiter: (f, w) => {
      const p = w.people.list.find((q) => q.name === KOMMA);
      if (p) f.gang(KOMMA, p, 0.5, (n) => f.nah(['holz', 0, 0.17, n % 2 ? 1.5 : 1.7, 2600]));
      // Frage und Antwort, gleich hintereinander
      if (w.regie.ist(KOMMA, 'da')) f.einmal('da', () => { f.töne('flöte', FRAGE, 0.24, 0.22, 0.2); f.töne('harfe', ANTWORT.map((m) => m - 12), 0.24, 0.24, 1.1); });
    },
  },
  // Das ganze Lied, einmal, bis das Bild zugeht.
  '4.5': { grund: NACHT, musik: { stück: RUF, tempo: 0.86, warte: 0.5 }, weiter: (f) => { if (f.dauert > 12.9) f.einmal('aus', () => f.musik.aus(0.8)); } },
};
const lied = instrumente(RUF), oben = [...lied, 'klangstab', 'meer', 'wind', 'papier', 'knarren', 'fagott'] as const;
export const flieger: Folgenton = {
  szenen,
  vorrat: { 1: [...lied, 'wind', 'becher', 'papier', 'zahn'], 2: [...lied, ...ZEICHEN_KLÄNGE, 'wind', 'meer', 'papier', 'wumms', 'trillerpfeife'], 3: oben, 4: [...oben, 'holz'] },
  laute: { 1: ['pinsel', 'sausen', 'hm'], 2: ['sausen'], 3: ['quietschen', 'seufzer'] },
};
