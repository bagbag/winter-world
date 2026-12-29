import type { World } from '../../../sim/world.ts';
import type { Griff, Griffe } from '../../contract.ts';
import { BILD_WACH } from './masse.ts';
import { buch } from './zustand.ts';

/** `flach`: Das Bild lag noch, der Tipp hat es aufgeklappt. */
const bild = (i: number, flach: string, steht: string, wieder: string, drittes: string): Griff => ({
  sekunden: BILD_WACH, weit: 16,
  sagt: (w: World, { mal }) => (mal % 3 === 0 ? drittes : mal % 3 === 2 ? wieder : mal > 1 ? 'Und gleich noch einmal!' : buch(w).bilder[i]!.auf ? steht : flach),
});
export const griffe: Griffe = {
  'ding:papierschiff': bild(0, 'Klapp! Ein Schiff aus Papier. Leinen los!', 'Klapp, zu. Klapp, auf. Das Schiff schaukelt los.', 'Ahoi! Hohe Wellen auf Seite zwei.', 'Hoppla, gekentert! Papier kann zum Glück schwimmen.'),
  'ding:papierburg': bild(1, 'Klapp! Eine Burg. Und das Tor geht auf.', 'Klapp, zu. Klapp, auf. Die Zugbrücke fällt herunter.', 'Rumms, die Zugbrücke! Wer möchte herein?', 'Kuckuck! Der Ritter hat sich hinter der Mauer versteckt.'),
  'ding:papierdrache': bild(2, 'Klapp! Ein Drache. Er pustet nur Papierwolken.', 'Klapp, zu. Klapp, auf. Der Drache pustet.', 'Pffft! Der Drache pustet, so doll er kann.', 'Ha… ha… hatschi! Der Drache hat geniest.'),
};
