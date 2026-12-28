import { gewuenscht } from '../../../sim/wunsch.ts';
import { within } from '../../../sim/fabrikmass.ts';
import { NIGHT } from '../../../sim/workshop.ts';
import type { World } from '../../../sim/world.ts';
import type { Griffe } from '../../contract.ts';

const nachts = (w: World): boolean => within(w.hour, ...NIGHT);
const kruemel = (w: World): string | null =>
  nachts(w) ? 'Pst. Lehrling Krümel schläft in seiner Kiste.' : w.workshop.topRun > 0.5 ? 'Lehrling Krümel flitzt gerade dem Kreisel nach.' : w.workshop.surprise >= 0 || w.workshop.topRun >= 0 ? 'Lehrling Krümel hat gerade alle Hände voll zu tun.' : null;

export const griffe: Griffe = {
  // Sekunden: Zeit zum Überlegen, bis das Rad steht und der Brief losfliegt
  'ding:wunschrad': { sekunden: 4.5, nein: (w) => w.workshop.wunsch.unterwegs, sagt: (w) => gewuenscht(w.workshop.wunsch.kind) },
  'ding:farbtopf': { sekunden: 4.5, nein: (w) => w.workshop.wunsch.unterwegs, sagt: (_, { mal }) => (mal > 1 ? 'Noch eine Farbe. Jede ist die schönste.' : 'Umgerührt. In dieser Farbe wird dein Wunsch angemalt.') },
  'ding:dampfpfeife': {
    sekunden: 3.5, nein: (w) => (w.workshop.whistle >= 0 ? 'Die Pfeife holt noch Luft.' : null),
    tut: (w) => void w.workshop.dampfpfeife(), sagt: (w) => (nachts(w) ? 'Tuut! Nebenan murmelt jemand im Schlaf.' : 'Tuut! Alle Wichtel winken.'),
  },
  'ding:kakaoglocke': {
    sekunden: 4, nein: (w) => (w.workshop.cocoa >= 0 ? 'Es ist schon Pause. Erst austrinken.' : nachts(w) ? 'Alle schlafen. Kakao gibt es morgen wieder.' : null),
    tut: (w) => void w.workshop.kakaopause(), sagt: () => 'Bimmel! Kakao für alle.',
  },
  'ding:werkskreisel': { sekunden: 4, nein: kruemel, tut: (w) => void w.workshop.kreiselAnstossen(), sagt: () => 'Huch, da saust er davon! Lehrling Krümel rennt hinterher.' },
  'ding:krümelkiste': { sekunden: 4, nein: kruemel, tut: (w) => void w.workshop.ueberraschungspaket(), sagt: () => 'Lehrling Krümel klettert hinein. Ob das gut geht?' },
};
