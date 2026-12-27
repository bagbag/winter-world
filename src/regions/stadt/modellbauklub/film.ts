import { houseOf } from '../../../world/layout.ts';
import { dolly, type Shot } from '../../shots.ts';

const club = houseOf('club');
export const shots: readonly Shot[] = [
  dolly('klub', 18, [club.x + 6, 14.5, club.z + 9], [club.x - 4.5, 12.6, club.z + 7.5], [club.x, 3, club.z], [club.x, 3, club.z], () => 0.9, { ap: 1.2 }),
];
