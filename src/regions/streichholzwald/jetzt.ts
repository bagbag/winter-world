import type { Jetzt } from '../contract.ts';
import { tut } from '../dabei.ts';
import { werk } from './saegewerk/life.ts';

export const jetzt: readonly Jetzt[] = [
  { id: 'gatter', text: 'Im Sägewerk werden aus Stämmen Leisten', at: 'ort:span', weight: 2, when: (w) => werk(w).läuft },
  { id: 'rutsche', text: 'Auf dem langen Span wird gerutscht', at: 'ort:langer-span', weight: 3, when: tut('streichholzwald/saegewerk:rutsche') },
];
