import { dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  dolly('bahnhof', 20, [-34, 5.2, 62], [2, 4.4, 61], [-20, 1.5, 45], [-8, 1.6, 45], (w) => (w.rail.trains.some((t) => t.stop === 'bahnhof') ? 3 : 0.7)),
  {
    id: 'eilig', dur: 17, alive: (w) => w.people.eilig.visible, ap: 1.3, want: (w) => (w.people.eilig.visible ? 3.4 : 0),
    frame: (u, w, p, l) => {
      const e = w.people.eilig;
      l.set(e.x, e.y + 0.9, e.z);
      p.set(e.x + 6 - u * 3, e.y + 7.5, e.z + 10.5);
    },
  },
];
