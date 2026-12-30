import { between, dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  // Am Tag brennt im Hof das Feuer, nachts ist es hier nur dunkel.
  dolly('ruine', 17, [-83.5, 14.8, -10.5], [-82.2, 13.2, -14.5], [-82, 11.8, -31], [-82, 11.8, -31], (w) => (between(w, 8, 15.6) ? 0.9 : 0), { about: 'ort:burgruine', zeigt: ['ding:turmladen'] }),
];
