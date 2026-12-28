import { orbit, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  orbit('bergdorf', 22, [64.5, 12.6, -25], 22, 6, 4.5, -0.55, 0.35, () => 1),
];
