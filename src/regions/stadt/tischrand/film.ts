import { SNOWMAN, TWEEZERS } from '../../../world/layout.ts';
import { between, dolly, fahrt, nurBei, orbit, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  orbit('pinzette', 18, [TWEEZERS[0], 3.4, TWEEZERS[1]], 17, 2.4, 5, 0.75, -0.3, (w) => (between(w, 10, 15.2) ? 1.8 : 0), { about: 'ort:pinzette', zeigt: ['ding:großesding'] }),
  // Er allein steht nur da. Mit Kindern drumherum ist er einer von ihnen.
  dolly('schneemann', 17, [9.6, 3.2, 82], [2, 2.8, 79.5], [SNOWMAN[0], 1.9, SNOWMAN[1]], [SNOWMAN[0], 1.9, SNOWMAN[1]], nurBei(SNOWMAN[0], SNOWMAN[1], 7, 1.8, undefined, (w) => between(w, 8, 16.4)), { about: 'ort:schneemann', hochkant: fahrt([9, 5.4, 94], [3, 4.6, 91], [SNOWMAN[0] - 0.6, 1.9, SNOWMAN[1]], [SNOWMAN[0] - 0.8, 1.9, SNOWMAN[1]]) }),
];
