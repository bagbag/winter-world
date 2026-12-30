import type { World } from '../../../sim/world.ts';
import { HOUR } from '../../../sim/visit.ts';
import { dolly, selten, type Shot } from '../../shots.ts';

/** Zwischen Wald und Markt läuft er frei über die Straße. Davor und danach stünde die Kamera im Haus oder zwischen Buden. */
const strasse = (w: World): boolean => { const f = w.people.fox; return f.visible && f.x > -68 && f.x < -29 && f.z > -2; };
/** Von seinem Bau kommt er durchs Unterholz an den Waldrand. Dort wartet die Kamera schon. */
const RAND = { x: -68, z: -1.5 };
const kommt = (w: World): boolean => { const f = w.people.fox; return f.visible && f.hold !== 'wurst' && f.x < -60 && !strasse(w); };
/** Um 22.6 Uhr verlässt er den Bau. Kurz vorher fliegt die Kamera schon los, sonst käme sie zu spät. In s bis dahin. */
const gleich = (w: World): number => { const f = w.people.fox, s = (22.6 - w.hour) * HOUR; return !f.visible && s > 0 && s < 5.5 ? s : 0; };
/** So lange lohnt es sich noch, in s: zum Markt bis vor die ersten Häuser, zwischen denen kein Flug wieder herausführt, mit der Wurst bis zum Wald */
const noch = (w: World): number => { const f = w.people.fox, bald = gleich(w); return bald || kommt(w) ? bald + Math.max(0, RAND.z - f.z) / 1.8 + 12 : strasse(w) ? (f.hold === 'wurst' ? f.x + 68 : -52 - f.x) / 2.4 : 0; };

export const shots: readonly Shot[] = [
  // Nah an der Futterkrippe, solange Rehe daran fressen. Ohne sie ist hier nur Schnee.
  dolly('wald', 17, [-61.2, 3.5, 41.2], [-62.8, 3, 39.6], [-69, 1.4, 34], [-69.2, 1.3, 34], { want: (w) => (w.people.wild.guests > 0 ? 2.4 : 0), alive: (w) => w.people.wild.guests > 0 }, { about: null }),
  {
    id: 'fuchs', dur: 14, about: 'person:der-fuchs', ap: 0.9, free: true, pause: 300, ...selten(34, noch),
    frame: (u, w, p, l) => {
      const f = w.people.fox, x = Math.max(f.x, RAND.x), z = Math.max(f.z, RAND.z);
      l.set(x, f.y + 0.4, z);
      // Weiter links ginge der Anflug dicht an einer Hauswand entlang, weiter rechts stünde das nächste Dach davor.
      // Auf der Straße fahren Autos, sie bleibt über deren Dach.
      p.set(x + 5.6 - u * 1.4, f.y + 2.7, z + 5);
    },
  },
];
