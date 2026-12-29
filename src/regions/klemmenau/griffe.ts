import type { Griffe } from '../contract.ts';
import { EIGEN, katze } from './dienst.ts';
import { TAKTGEBER } from './land/lage.ts';

export const griffe: Griffe = {
  // Aus geht es von Hand. Wieder an macht es Ohmke, wie nach jedem Ausfall.
  'ding:hauptschalter': {
    sekunden: 3, weit: 30,
    nein: (w) => (katze(w) >= 0 ? 'Psst. Erst wenn die Katze wieder weg ist.' : null),
    tut: (w) => { w.power.failed[EIGEN] = true; },
    sagt: (w, { mal }) => (mal > 2 ? 'Klack, klack! Es britzelt. Ohmke ist schon unterwegs.' : mal > 1 ? 'Klack! Dunkler wird es nicht. Ohmke kommt gleich.' : w.power.level[EIGEN]! < 0.5 ? 'Klack. Es ist schon dunkel. Ohmke ist unterwegs.' : 'Klack! Alles aus. Gleich kommt Ohmke und schaltet wieder ein.'),
  },
  'ding:spulenhaus': {
    sekunden: 6, weit: 24,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Zu schnell! Da fliegt die Unterhose von der Leine.' : mal % 3 === 2 ? 'Noch eine Runde! Herr Umlauf ruft: „Mir ist schwindlig!“' : 'Hui, das ganze Haus dreht sich! Die Tür kommt gleich wieder.'),
  },
  [TAKTGEBER]: {
    sekunden: 5, weit: 30,
    nein: (w) => (katze(w) >= 0 ? 'Psst. Er schaut gerade der echten Katze zu.' : w.power.level[EIGEN]! < 0.5 ? 'Er schläft. Ohne Strom hat er keinen Takt.' : null),
    sagt: (_, { mal }) => (mal > 5 ? 'Miau, miau, miau! Jetzt ist es bestimmt schon viel später.' : mal > 2 ? 'Er hüpft. Im Takt, versteht sich.' : 'Miau! Das heißt: genau jetzt.'),
  },
};
