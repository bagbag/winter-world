import type { Griffe } from '../../contract.ts';
import { ELEFANT, SEKUNDEN as ELEFANT_MERKT } from './eisspiel.ts';
import { GARTENBAHN, SEKUNDEN as BAHN_MERKT } from './meisenzug.ts';
import { SEKUNDEN as ZWERGE_MERKEN, ZWERGE } from './zwergenspiel.ts';

export const griffe: Griffe = {
  [ZWERGE.id]: {
    sekunden: ZWERGE_MERKEN, weit: 9, stets: ZWERGE.stets,
    sagt: (w, { mal }) => ZWERGE.satz(w, mal, ['Ertappt! Gartenzwerge bewegen sich nie. Nur einer hat es verschlafen.', 'Wie sind die da hinaufgekommen? Keiner sagt etwas.', 'Alle stehen still. Nur der Letzte hat nicht aufgepasst.'], 'Psst! Die Zwerge üben schon das nächste Stillstehen.'),
  },
  [ELEFANT.id]: {
    sekunden: ELEFANT_MERKT, weit: 9, stets: ELEFANT.stets,
    sagt: (w, { mal }) => ELEFANT.satz(w, mal, ['Schlürf, schlürf, prrrust! Der kleine Pinguin hat jetzt eine Mütze.', 'Der Eisblock hat Füße! Und Rhythmus.', 'Haaatschi! Oh. Er war noch nicht angezogen.'], 'Gleich! Der Elefant hat nur eine Nase.'),
  },
  [GARTENBAHN.id]: {
    sekunden: BAHN_MERKT, weit: 9, stets: GARTENBAHN.stets,
    sagt: (w, { mal }) => GARTENBAHN.satz(w, mal, ['Eine Meise fährt mit. Eine Fahrkarte hat sie nicht.', 'Noch zwei! Jetzt ist der Zug voll.', 'Alle flattern zugleich, und die Gartenbahn hebt ab!'], 'Tut, tut! Bitte warten, bis alle ausgestiegen sind.'),
  },
};
