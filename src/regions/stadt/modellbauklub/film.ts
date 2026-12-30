import { between, dolly, type Shot } from '../../shots.ts';
import { TISCH } from './masse.ts';

/** Über die Mauerkrone hinein auf die Anlage, solange dort gebastelt wird */
export const shots: readonly Shot[] = [
  dolly('klub', 17, [13, 10.6, 30], [11, 8.6, 27], [10.4, TISCH.y + 1.1, 20.8], [10, TISCH.y + 1, 20.6], (w) => (between(w, 10, 21.4) ? 1 : 0), { about: 'ort:klub', ap: 0.2 }),
];
