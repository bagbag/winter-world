import type { Jetzt } from '../contract.ts';
import { tut } from '../dabei.ts';
import { laeutet } from './bibliothek/zustand.ts';
import { druckerei } from './druckerei/zustand.ts';

export const jetzt: readonly Jetzt[] = [
  { id: 'schulglocke', text: 'In der Dorfschule läutet es', at: 'ort:dorfschule', weight: 2, when: laeutet },
  { id: 'papierflieger', text: 'An der Rampe starten Papierflieger', at: 'ort:fliegerrampe', weight: 4, when: tut('buecherkuppen/bibliothek:starten') },
  { id: 'zeitungsdruck', text: 'Die Zeitung von heute wird gedruckt', at: 'ort:druckerei', weight: 3, when: (w) => druckerei(w).druckt },
];
