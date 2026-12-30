import type { World } from '../../../sim/world.ts';
import { between, dolly, fahrt, jemand, orbit, type Shot } from '../../shots.ts';

/** Spielt die Musik noch, wenn die Kamera ankommt? Um diese Stunden hört sie auf. */
const spielt = (w: World): boolean => !!w.market.music && ![12.6, 16.7, 21].some((h) => h > w.hour && h - w.hour < 0.9);
/** Sitzt jemand auf einem Pferd oder steht dafür an? Ohne Kinder wirkt das Karussell verlassen, auch wenn es sich dreht. */
const reitet = ({ market: { carousel: c } }: World): boolean => c.seats.some(Boolean) || c.line.length > 0;
export const shots: readonly Shot[] = [
  dolly('markt', 22, [-31, 9, 26], [-26, 7.5, 25], [-16, 2, 4], [-12, 2.4, 3], () => 1.4, { about: 'ort:markt', zeigt: ['ding:markttanne'] }),
  dolly('markt-gasse', 20, [-24.6, 2.3, 9.3], [-17.6, 2.1, 9.5], [-19.6, 1.4, 4.5], [-11.5, 1.6, 2.5], (w) => (between(w, 10, 20.4) && reitet(w) ? 1.5 : 0), { free: true, about: 'ort:markt', ap: 1.3, zeigt: ['ding:markttanne'],
    // Quer endet der Weg an der Tanne. Hochkant verdeckte sie das halbe Bild, darum geht es hinüber zu Glühwein und Losbude.
    hochkant: fahrt([-25.4, 2.5, 10.6], [-24.2, 2.3, 8.6], [-21, 1.5, 0], [-20.4, 1.5, 0]) }),
  // Um neun ist Schluss, und schon der Flug braucht eine halbe Stunde der Uhr.
  dolly('markt-karussell', 17, [-16.5, 2.7, 11], [-17.4, 2.5, 10.2], [-18.6, 1.2, 5.9], [-18.6, 1.2, 5.8], { want: (w) => (reitet(w) && w.hour < 20.4 ? 1.5 : 0), alive: reitet }, { free: true, about: 'ort:markt', ap: 1.3, erste: 1, zeigt: ['ding:karussell'],
    // Hochkant steht sie weiter weg, sonst ritten die Kinder die halbe Zeit außerhalb des Bilds.
    hochkant: fahrt([-17.6, 3.4, 12.6], [-18.4, 3.2, 12.2], [-19.4, 1.2, 5.2], [-19.5, 1.1, 5.2]) }),
  dolly('markt-bühne', 20, [1, 2.3, 8.4], [-3.6, 1.75, 7.2], [-1.9, 1.15, 3.6], [-1.9, 1.2, 3.4], { want: (w) => (spielt(w) ? 3 : 0), alive: (w) => jemand(w, -1.9, 3.6, 2.2) }, { free: true, about: 'ort:markt', ap: 1.3, erste: 1 }),
  dolly('markt-morgen', 20, [-24.6, 3.3, 3.4], [-16.4, 2.9, 2.3], [-20.5, 1.5, -1.5], [-14.5, 1.5, -1.6], (w) => (between(w, 9, 10) ? 3 : 0), { free: true, about: 'ort:markt', ap: 1.1 }),
  orbit('baum', 20, [-12, 6.4, 5], 21, 6.5, 9.5, 0.5, -0.65, (w) => (w.daylight < 0.4 ? 1.3 : 0.4), { auftakt: true, about: 'region:stadt' }),
];
