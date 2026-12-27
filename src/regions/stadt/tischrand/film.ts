import { SNOWMAN, TWEEZERS } from '../../../world/layout.ts';
import { between, dolly, orbit, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  orbit('pinzette', 18, [TWEEZERS[0], 3.4, TWEEZERS[1]], 17, 2.4, 5, 0.75, -0.3, (w) => (between(w, 10.5, 15.5) ? 1.8 : 0.3)),
  dolly('schneemann', 17, [15, 3.6, 81], [3, 4, 82], [SNOWMAN[0], 1.4, SNOWMAN[1]], [SNOWMAN[0], 1.4, SNOWMAN[1]], (w) => (between(w, 13.8, 17.4) ? 1.8 : 0.2)),
];
