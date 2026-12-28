import { houseOf } from '../../../world/layout.ts';
import { between, dolly, type Shot } from '../../shots.ts';

const bake = houseOf('bäckerei');
export const shots: readonly Shot[] = [
  dolly('bäcker', 16, [bake.x - 7.5, 3.4, bake.z - 13], [bake.x - 1.5, 2.6, bake.z - 11.4], [bake.x, 2, bake.z - 2], [bake.x, 1.6, bake.z - 2], (w) => (between(w, 3.4, 6.5) ? 4 : 0.2), { free: true, ap: 1.3, erste: true }),
  {
    id: 'laternen', dur: 24, about: 'person:laternenliese', alive: (w) => w.people.list.some((q) => q.name === 'Laternenliese' && q.visible), ap: 1.2, want: (w) => (w.events.procession && w.people.list.some((q) => q.name === 'Laternenliese' && q.visible) ? 5 : 0),
    frame: (u, w, p, l) => {
      const q = w.people.list.find((k) => k.name === 'Laternenliese')!;
      l.set(q.x, 1, q.z);
      p.set(q.x + 8 - u * 5, 10.5, q.z + 13);
    },
  },
];
