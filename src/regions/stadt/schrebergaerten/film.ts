import { dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  dolly('gärten', 17, [-26, 3.6, 82.5], [-17, 3.2, 81], [-20, 0.9, 70], [-15, 0.9, 70], () => 0.7),
];
