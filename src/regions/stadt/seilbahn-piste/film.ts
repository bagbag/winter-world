import * as THREE from 'three';
import { between, dolly, type Shot } from '../../shots.ts';
import { cabinAt } from './seil.ts';

const g = new THREE.Vector3();
export const shots: readonly Shot[] = [
  {
    id: 'gondel', dur: 24, about: 'ort:seilbahn', ap: 0.8, want: (w) => (w.daylight > 0.3 ? 1.1 : 0.4),
    frame: (u, w, p, l) => {
      cabinAt(w, 0, g);
      l.set(g.x, g.y - 1.5, g.z);
      p.set(g.x - 13 + u * 5, g.y + 1 + u * 2.5, g.z + 13);
    },
  },
  dolly('piste', 18, [112, 13, 8], [106, 16, 12], [95, 10, -22], [94, 8, -20], (w) => (between(w, 8.7, 16.3) ? 1.1 : 0)),
];
