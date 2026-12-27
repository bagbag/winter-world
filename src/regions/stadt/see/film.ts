import { between, dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  dolly('see', 22, [58, 7, 58], [92, 5.5, 57], [74, 0, 34], [80, 0, 30], (w) => (between(w, 10, 20) ? 1.2 : 0.3)),
  dolly('see-tief', 26, [84, 13, 62], [70, 17, 58], [78, -0.3, 33], [78, -0.3, 34], (w) => w.events.deep * 4),
];
