import { KAI, VORBEI } from '../../folge/flieger.ts';
import { FLIEGER, unterwegs } from '../../folge/flug.ts';
import type { FilmTon } from './filmton.ts';
import { instrumente, type Stück } from './stueck.ts';
import type { Folgenton, Szene } from './szenen.ts';
import { ZEICHEN_KLÄNGE } from './weise.ts';

/** Folge 4. Drei Töne hinauf sind eine Frage: „Bist du da?“ Drei hinab sind die Antwort: „Ja, bin da.“ Zusammen ist es das Lied. */
const FRAGE = [74, 78, 81] as const;
export const RUF: Stück = {
  tempo: 92, gain: 0.85,
  spuren: {
    flöte: { noten: "d'4 fis' a'2 | b'4 a' g'2 | d'4 fis' a'2 | a'4 fis' d'2", klang: [['flöte', 12, 0.27, 0.88]] },
    harfe: { noten: "d4 a d' a | g b d' b | d a d' a | a, g d a", klang: [['harfe', 0, 0.2, 1]] },
  },
};
const fragt = (f: FilmTon, nach: number, stärke = 0.22): void => f.töne('flöte', FRAGE, 0.42, stärke, nach);
const wusch = (f: FilmTon, stärke: number): void => f.laut('sausen', stärke, { tempo: 2.1 });
const WIND = [['wind', 0.15, 1, 1100]] as const;

const szenen: Record<string, Szene> = {
  '1.1': { beginn: (f) => fragt(f, 0.5), weiter: (f) => f.stufen(Math.floor((f.dauert + 0.4) / 1.7), (n) => f.laut('pinsel', 0.13, { tempo: n % 2 ? 1.7 : 1.5 }), 0) },
  // Wind in den Seiten, drinnen klirrt eine Tasse.
  '1.2': { grund: WIND, beginn: (f) => f.nah(['becher', 1.1, 0.14, 1.1, 3000]) },
  '1.3': {
    grund: [['wind', 0.09, 1, 900]], beginn: (f) => f.nah(['papier', 0.15, 0.3, 1.1], ['papier', 1.1, 0.24, 1.3]),
    weiter: (f, w) => {
      if (w.regie.stand(FLIEGER)) f.einmalImKapitel('klick', () => f.nah(['zahn', 0, 0.34, 0.9]));
      if (unterwegs(w, 'fort') >= 0) f.einmalImKapitel('zisch', () => f.laut('sausen', 0.34, { tempo: 2.6 }));
    },
  },
  '1.4': { grund: WIND, weiter: (f, w) => { if (unterwegs(w, 'fort') >= VORBEI - 0.55) f.einmal('wusch', () => wusch(f, 0.3)); } },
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
};
const lied = instrumente(RUF);
export const flieger: Folgenton = {
  szenen,
  vorrat: { 1: [...lied, 'wind', 'becher', 'papier', 'zahn'], 2: [...lied, ...ZEICHEN_KLÄNGE, 'wind', 'meer', 'papier', 'wumms', 'trillerpfeife'] },
  laute: { 1: ['pinsel', 'sausen'], 2: ['sausen'] },
};
