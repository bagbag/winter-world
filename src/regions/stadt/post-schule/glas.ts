import * as THREE from 'three';
import { Geo } from '../../../view/geo.ts';
import { paint } from '../../../view/material.ts';
import type { V3 } from '../../model.ts';
import type { Scheibe } from './kit.ts';

const FLÄCHE = new THREE.PlaneGeometry(1, 1).toNonIndexed();
/** Alle Scheiben in einem Netz: aufgesehen fast unsichtbar, streifend hell */
export function scheiben(list: readonly { readonly at: V3; readonly glas: readonly Scheibe[] }[]): THREE.Mesh {
  const g = new Geo(), m = paint({
    snow: false, roughness: 0.14, side: THREE.DoubleSide, lamp: 0.6,
    frag: 'diffuseColor.a = 0.05 + 0.4 * pow(1.0 - abs(dot(wn, normalize(cameraPosition - vWp))), 2.4);',
  });
  m.transparent = true;
  m.depthWrite = false;
  for (const { at, glas } of list) for (const s of glas) g.add(FLÄCHE, at[0] + s.at[0], at[1] + s.at[1], at[2] + s.at[2], s.w, s.h, 1, 0xd8e6ee, { ry: s.ry, snow: 0 });
  const mesh = g.mesh(m, false);
  mesh.renderOrder = 3;
  return mesh;
}
