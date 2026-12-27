import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Geo } from '../../../view/geo.ts';
import { setPose, type Part } from '../../model.ts';
import { begins, ends, type Step } from './ablauf.ts';
import { NEAR_PARTS, type Bauplatz } from './haus.ts';

/** Ein Bauplatz während eines ganzen Schritts: alles Ruhende in höchstens zwei Netzen, dazu die paar Teile, die sich bewegen. */
export type Montage = { readonly fest: THREE.BufferGeometry | null; readonly nah: THREE.BufferGeometry | null; readonly lose: readonly Part[] };

export function montage(p: Bauplatz, step: Step, q = 5): Montage {
  const a = begins(step), b = ends(step), mid = p.pose({ bau: (a + b) / 2 }), probes = [0.02, 0.2, 0.4, 0.6, 0.8, 0.98].map((t) => p.pose({ bau: a + (b - a) * t }));
  const fest: THREE.BufferGeometry[] = [], nah: THREE.BufferGeometry[] = [], lose: Part[] = [], o = new THREE.Object3D();
  for (const part of p.parts) {
    const key = JSON.stringify(mid[part.name]), seen = probes.filter((s) => s[part.name]!.show !== false);
    if (!seen.length) continue;
    if (probes.some((s) => JSON.stringify(s[part.name]) !== key)) {
      lose.push(part);
      continue;
    }
    const g = new Geo();
    g.q = q;
    part.draw(g);
    setPose(o, part, mid[part.name]);
    o.updateMatrix();
    (NEAR_PARTS.has(part.name) ? nah : fest).push(g.build().applyMatrix4(o.matrix));
  }
  const one = (list: THREE.BufferGeometry[]) => {
    const g = list.length ? mergeGeometries(list) : null;
    list.forEach((x) => x.dispose());
    return g;
  };
  return { fest: one(fest), nah: one(nah), lose };
}
