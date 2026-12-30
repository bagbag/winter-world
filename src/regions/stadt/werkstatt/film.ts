import { between, dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  // Nachts schlafen hier alle. Rundgang vor dem Schnitt: erst das Ganze, dann der Weg eines Geschenks durch die mittlere Etage
  dolly('werkstatt', 28, [-104, 7.5, 119], [-78, 5.5, 108], [-91, 4.6, 70], [-83, 4.8, 70], (w) => (between(w, 6, 21.5) ? 1.7 : 0), { free: true, about: 'ort:werkstatt', ap: 0.55 }),
  dolly('werkstatt-band', 26, [-108, 7.6, 87.5], [-74, 7.4, 87.5], [-106, 6.7, 70], [-76, 6.7, 70], (w) => (between(w, 6, 21.5) ? 1.2 : 0), { free: true, about: 'ort:werkstatt', ap: 0.7 }),
];
