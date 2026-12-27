import { dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  dolly('ruine', 18, [-62, 19, -8], [-72, 15, -11], [-80, 9.5, -33], [-79, 9.5, -33], (w) => (w.daylight < 0.5 ? 0.8 : 0.3)),
];
