import * as THREE from 'three';
import { between, type Shot } from '../../shots.ts';
import { cabinAt } from './seil.ts';

const g = new THREE.Vector3();
export const shots: readonly Shot[] = [
  {
    id: 'gondel', dur: 24, about: 'ort:seilbahn', ap: 0.8, want: (w) => (between(w, 8, 15.6) ? 1 : 0),
    frame: (u, w, p, l) => {
      cabinAt(w, 0, g);
      l.set(g.x, g.y - 1.5, g.z);
      p.set(g.x - 8.5 + u * 3, g.y + 0.5 + u * 1.5, g.z + 9);
    },
  },
];
