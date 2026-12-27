import { dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  dolly('wald', 20, [-58, 6.5, 45], [-64, 4.6, 45.5], [-67.5, 1.4, 34], [-67.5, 1.2, 35], () => 0.7),
  {
    id: 'fuchs', dur: 18, alive: (w) => w.people.fox.visible, ap: 1.3, want: (w) => (w.people.fox.visible ? 3 : 0),
    frame: (u, w, p, l) => {
      const f = w.people.fox;
      l.set(f.x, f.y + 0.5, f.z);
      p.set(f.x + 6 - u * 2, f.y + 7, f.z + 8.5);
    },
  },
];
