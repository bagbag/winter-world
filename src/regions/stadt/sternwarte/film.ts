import { lerp } from '../../../core/math.ts';
import type { Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  {
    id: 'sternwarte', dur: 20, about: 'ort:sternwarte', ap: 0.9, want: () => 0.9, zeigt: ['ding:fernrohr'],
    frame: (u, _, p, l) => {
      l.set(85, 38.4, -44.6);
      p.set(lerp(70, 92, u), lerp(43, 41, u), lerp(-24, -20, u));
    },
  },
];
