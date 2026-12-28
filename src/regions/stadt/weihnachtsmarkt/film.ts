import { between, dolly, orbit, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  dolly('markt', 22, [-31, 9, 26], [-26, 7.5, 25], [-16, 2, 4], [-12, 2.4, 3], () => 1.4),
  dolly('markt-gasse', 20, [-24.6, 2.3, 9.3], [-17.6, 2.1, 9.5], [-19.6, 1.4, 4.5], [-11.5, 1.6, 2.5], (w) => (between(w, 10, 22) ? 1.5 : 0.2), { free: true, ap: 1.3, erste: true }),
  orbit('markt-karussell', 17, [-19.6, 1.05, 5], 4.6, 1.55, 1.4, -0.75, 0.6, (w) => (w.market.carousel.phase === 'fahrt' ? 1.6 : 0), { free: true, ap: 1.3 }),
  dolly('markt-bühne', 20, [1, 2.3, 8.4], [-3.6, 1.75, 7.2], [-1.9, 1.15, 3.6], [-1.9, 1.2, 3.4], (w) => (w.market.music ? 3 : 0), { free: true, ap: 1.3, erste: true }),
  dolly('markt-theke', 15, [1.3, 1.9, 2.2], [-0.4, 1.75, 1.7], [-2.4, 1.2, -1], [-2.6, 1.2, -1], (w) => (w.market.booths[3]!.line.length ? 1.3 : 0), { free: true, ap: 1.4 }),
  dolly('markt-morgen', 20, [-24.6, 3.3, 3.4], [-16.4, 2.9, 2.3], [-20.5, 1.5, -1.5], [-14.5, 1.5, -1.6], (w) => (between(w, 9, 10.4) ? 3 : 0), { free: true, ap: 1.1 }),
  orbit('baum', 20, [-12, 6.4, 5], 21, 6.5, 9.5, 0.5, -0.65, (w) => (w.daylight < 0.4 ? 1.3 : 0.4), { auftakt: true, about: 'region:stadt' }),
];
