import type { World } from '../../../sim/world.ts';
import type { Griff, Griffe } from '../../contract.ts';
import { RÄDER, SEKUNDEN, ding, lied, wach, weckt, type Rad } from './kronkorken.ts';

const TUUT: Readonly<Record<Rad, string>> = {
  gelb: 'Tuuut! Das gelbe Rad gehört dem Garnrollen-Kamin. Er singt am tiefsten.', blau: 'Tuuut! Das blaue Rad weckt den Blumentopf-Kamin.',
  rot: 'Tuuut! Das rote Rad gehört der Suppendose.', petrol: 'Tuuut! Das grüne Rad weckt den Trinkhalm. Er singt am höchsten.',
};
const dreht = (rad: Rad): Griff => ({
  sekunden: SEKUNDEN, weit: 14, tut: weckt,
  sagt: (w: World, { mal }) => {
    const l = lied(w), n = wach(w);
    if (l !== null) return l < 0.05 ? 'Alle vier sind wach! Und jetzt spielen sie von allein.' : 'Tuuut! Du spielst mit, und die Kamine freuen sich.';
    if (mal % 3 === 0) return 'Hicks! Jetzt hat der Kamin Schluckauf.';
    if (mal % 3 === 2) return 'Tuuut! Derselbe Ton, ein dickerer Ring.';
    return n === 3 ? 'Drei Kamine sind wach. Einer schläft noch.' : n === 2 ? 'Zwei Räder, zwei Töne. Daraus wird bald ein Lied.' : TUUT[rad];
  },
});
export const griffe: Griffe = {
  'ding:blasebalg': {
    sekunden: 5, weit: 20,
    sagt: (_, { mal, wer }) =>
      mal > 5 ? 'Puh! Der Ofen sagt danke. Ihm ist jetzt warm genug.' : mal > 2 ? 'Pffft! Da fliegen die Funken.' : mal > 1 ? 'Pffft! Gleich noch einmal, dann fliegt etwas.' : wer.length ? 'Pffft! Der Ofen glüht auf. Einmal weniger pumpen für die anderen.' : 'Pffft! Der Ofen holt tief Luft und glüht auf.',
  },
  ...Object.fromEntries(RÄDER.map(({ rad }) => [ding(rad), dreht(rad)])),
};
