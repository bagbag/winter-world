import * as THREE from 'three';
import { Geo } from '../../../view/geo.ts';
import { matMoving } from '../../../view/material.ts';

export function snowman(): THREE.Mesh {
  const g = new Geo();
  g.snow = 0.6;
  g.ball(0.62, 0, 0.5, 0, 0xeaf0f8, {}, 18);
  g.ball(0.45, 0, 1.3, 0, 0xeaf0f8, {}, 16);
  g.ball(0.32, 0, 1.93, 0, 0xeaf0f8, {}, 14);
  g.cone(0.06, 0.4, 0, 1.72, 0.45, 0xe07a2a, { rx: Math.PI / 2, snow: 0 }, 7);
  for (const k of [-1, 1]) {
    g.ball(0.04, k * 0.11, 2.02, 0.29, 0x1b1512, { snow: 0 }, 6);
    g.beam([k * 0.4, 1.4, 0], [k * 0.95, 1.75, 0.1], 0.03, 0x4a3426, { snow: 0 });
    g.beam([k * 0.8, 1.64, 0.07], [k * 0.86, 1.88, 0.12], 0.02, 0x4a3426, { snow: 0 });
  }
  for (let i = 0; i < 3; i++) g.ball(0.05, 0, 1.12 + i * 0.17, 0.44 - Math.abs(i - 1) * 0.03, 0x1b1512, { snow: 0 }, 6);
  g.torus(0.3, 0.08, 0, 1.66, 0, 0xb5342f, { rx: Math.PI / 2, snow: 0 });
  g.box(0.13, 0.5, 0.06, 0.2, 1.15, 0.4, 0xb5342f, { snow: 0 });
  return g.mesh(matMoving);
}
/** Unterkante der Krempe auf seinem Kopf */
export const HUT = 2.17;
/** Der Zylinder ist ein eigenes Netz: Er fliegt, wenn ein Schneeball trifft. */
export function zylinder(): THREE.Mesh {
  const g = new Geo();
  g.snow = 0.6;
  // Schwarz ginge nachts vor dem dunklen Zimmer unter. Das rote Band und die Sterne darauf leuchten ein wenig.
  g.cyl(0.35, 0.35, 0.05, 0, 0, 0, 0x4a4f66, { glow: 0.12 }, 16);
  g.cyl(0.22, 0.24, 0.42, 0, 0.03, 0, 0x4a4f66, { glow: 0.12 }, 16);
  g.cyl(0.246, 0.25, 0.17, 0, 0.05, 0, 0xd8342c, { snow: 0, glow: 0.55 }, 16);
  for (let i = 0; i < 6; i++) g.ball(0.04, Math.cos((i / 6) * Math.PI * 2) * 0.25, 0.135, Math.sin((i / 6) * Math.PI * 2) * 0.25, 0xffd978, { snow: 0, glow: 1 }, 6);
  return g.mesh(matMoving);
}
