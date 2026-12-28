import type { Jetzt } from '../contract.ts';
import { ABFAHRTEN, liegt } from './fahrplan.ts';
import { KAHN, mehlLadung } from './flotte.ts';
import { craneRuns } from './hafen/dienst.ts';
import { wal } from './wal.ts';
import { basket, burning } from './leuchtturm/dienst.ts';

export const jetzt: readonly Jetzt[] = [
  { id: 'ablegen', text: 'Im Hafen legt gleich die Fähre ab', at: 'ort:hafen', weight: 4, when: (w) => ABFAHRTEN.some((h) => w.hour > h - 0.35 && w.hour < h) },
  { id: 'fähre-insel', text: 'Die Fähre liegt am Leuchtturm', at: 'ort:leuchtturm', weight: 3, when: (w) => liegt(w.hour) === 'insel' },
  { id: 'mehlkahn', text: 'Der Mehlkahn kommt vollbeladen zurück', at: 'ort:hafen', weight: 3, when: (w) => mehlLadung(w.hour) > 0.99 && KAHN.stand(w.hour).halt === null },
  { id: 'wal', text: 'Im Harzmeer leuchtet etwas. Es bewegt sich', at: 'ort:luftblase', weight: 4, when: (w) => (wal(w.hour)?.kraft ?? 0) > 0.5 },
  { id: 'essenskorb', text: 'Das Abendbrot fährt den Leuchtturm hinauf', at: 'ort:leuchtturm', weight: 4, when: (w) => w.hour > 12 && basket(w.hour) > 0 && basket(w.hour) < 1 },
  { id: 'hafenkran', text: 'Am Hafen schwenkt der Kran', at: 'ort:hafen', weight: 2, when: craneRuns },
  { id: 'leuchtturm', text: 'Der Leuchtturm leuchtet', at: 'ort:leuchtturm', weight: 2, when: burning },
];
