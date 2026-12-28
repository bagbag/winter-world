import type { World } from '../../../sim/world.ts';
import { dolly, type Shot } from '../../shots.ts';

/** Zwischen Wald und Markt läuft er frei über die Straße. Davor und danach stünde die Kamera im Haus oder zwischen Buden. */
const strasse = (w: World): boolean => { const f = w.people.fox; return f.visible && f.x > -68 && f.x < -29 && f.z > -2; };

export const shots: readonly Shot[] = [
  dolly('wald', 20, [-58, 6.5, 45], [-64, 4.6, 45.5], [-67.5, 1.4, 34], [-67.5, 1.2, 35], (w) => (w.daylight > 0.3 ? 0.7 : 0.2)),
  dolly('lichtung', 18, [-80, 6.5, 0], [-85, 4.6, -4], [-86, 1.4, -17], [-90, 1.8, -18], (w) => (w.daylight < 0.5 ? 0.5 : 0.4)),
  {
    id: 'fuchs', dur: 18, about: 'person:der-fuchs', alive: strasse, ap: 0.9, pause: 300, want: (w) => (strasse(w) ? 34 : 0),
    frame: (u, w, p, l) => {
      const f = w.people.fox;
      l.set(f.x, f.y + 0.4, f.z);
      p.set(f.x + 4.2 - u * 1.4, f.y + 1.6, f.z + 5.4);
    },
  },
];
