import { dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  dolly('gärten', 17, [-26, 3.6, 82.5], [-9, 3.2, 82], [-20, 0.9, 70], [-12, 0.9, 70], () => 0.7),
];
