import type { Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  {
    id: 'laternen', dur: 24, about: 'person:laternenliese', alive: (w) => w.people.list.some((q) => q.name === 'Laternenliese' && q.visible), ap: 1.2, want: (w) => (w.events.procession && w.people.list.some((q) => q.name === 'Laternenliese' && q.visible) ? 5 : 0),
    frame: (u, w, p, l) => {
      const q = w.people.list.find((k) => k.name === 'Laternenliese')!;
      l.set(q.x, 1, q.z);
      p.set(q.x + 8 - u * 5, 6, q.z + 14);
    },
  },
];
