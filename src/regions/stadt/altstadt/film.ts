import { houseOf } from '../../../world/layout.ts';
import { between, dolly, type Shot } from '../../shots.ts';

const bake = houseOf('bäckerei');
export const shots: readonly Shot[] = [
  // Rechts von der Laterne und vor den Buden: Weiter links oder hinten schöbe sich der Mast quer durchs Bild.
  dolly('bäcker', 16, [bake.x + 6.8, 3, bake.z - 10.4], [bake.x + 2.8, 2.5, bake.z - 10.4], [bake.x + 0.5, 2.2, bake.z - 4], [bake.x, 2.1, bake.z - 4], (w) => (between(w, 3.4, 6.5) ? 4 : 0.2), { free: true, ap: 1.3, erste: true }),
  {
    id: 'laternen', dur: 24, about: 'person:laternenliese', alive: (w) => w.people.list.some((q) => q.name === 'Laternenliese' && q.visible), ap: 1.2, want: (w) => (w.events.procession && w.people.list.some((q) => q.name === 'Laternenliese' && q.visible) ? 5 : 0),
    frame: (u, w, p, l) => {
      const q = w.people.list.find((k) => k.name === 'Laternenliese')!;
      l.set(q.x, 1, q.z);
      p.set(q.x + 8 - u * 5, 6, q.z + 14);
    },
  },
];
