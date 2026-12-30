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
const noch = (w: World): number => { const f = w.people.fox, bald = gleich(w); return bald || kommt(w) ? bald + Math.max(0, RAND.z - f.z) / 1.8 + 12 : strasse(w) ? (f.hold === 'wurst' ? f.x + 68 : -46 - f.x) / 2.4 : 0; };

export const shots: readonly Shot[] = [
  dolly('wald', 20, [-58, 6.5, 45], [-64, 4.6, 45.5], [-67.5, 1.4, 34], [-67.5, 1.2, 35], (w) => (w.daylight > 0.3 ? 0.7 : 0.2)),
  dolly('lichtung', 18, [-80, 6.5, 0], [-85, 4.6, -4], [-86, 1.4, -17], [-90, 1.8, -18], (w) => (w.daylight < 0.5 ? 0.5 : 0.4)),
  {
    id: 'fuchs', dur: 18, about: 'person:der-fuchs', ap: 0.9, pause: 300, ...selten(34, noch),
    frame: (u, w, p, l) => {
      const f = w.people.fox, x = Math.max(f.x, RAND.x), z = Math.max(f.z, RAND.z);
      l.set(x, f.y + 0.4, z);
      p.set(x + 4.2 - u * 1.4, f.y + 1.6, z + 5.4);
    },
  },
];
