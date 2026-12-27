import * as THREE from 'three';
import { paint } from '../../../view/material.ts';

/** Fensterglas: aufgesehen fast unsichtbar, streifend hell. Nimmt Lampenlicht und Nebel wie alles andere an. */
export function glassMaterial(): THREE.MeshStandardMaterial {
  const m = paint({
    snow: false, roughness: 0.14, side: THREE.DoubleSide, lamp: 0.8,
    frag: 'diffuseColor.a = 0.045 + 0.42 * pow(1.0 - abs(dot(wn, normalize(cameraPosition - vWp))), 2.4);',
  });
  m.transparent = true;
  m.depthWrite = false;
  return m;
}
