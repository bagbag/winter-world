import * as THREE from 'three';
import { TAU, clamp, damp } from '../../../core/math.ts';
import { Geo } from '../../../view/geo.ts';
import { matDouble, matStatic } from '../../../view/material.ts';
import { KIND } from '../../../view/windows.ts';
import { PEAK } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { dusk, facing } from '../../place.ts';
import { SNOW } from '../farben.ts';

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
    const oy = PEAK.y;
    const dome = new THREE.Group();
    g.at(86.4, oy, -45.4, 0, () => {
      g.cyl(2.5, 2.7, 0.6, 0, -0.35, 0, 0x7a746e, {}, 16);
      g.cyl(2.2, 2.3, 2.3, 0, 0.1, 0, 0xe8e2d6, {}, 16);
      g.torus(2.25, 0.12, 0, 2.4, 0, 0x4c5560, { rx: Math.PI / 2 });
      g.box(3.4, 2, 2.4, -3, 0, 0.6, 0xe8e2d6);
      g.box(3.7, 0.2, 2.7, -3, 2, 0.6, 0x4c5560);
      g.box(3.6, 0.2, 2.6, -3, 2.15, 0.6, SNOW);
      g.box(0.8, 1.5, 0.1, -3, 0, 1.82, 0x31506e, { snow: 0 });
    });
    site.window({ m: facing(82.5, oy + 1.15, -43.58, 0), w: 0.7, h: 0.8, kind: KIND.regal }, dusk);
    const dg = new Geo();
    dg.q = site.q;
    // Kuppel mit Spalt nach vorn (+z)
    const shell = new THREE.SphereGeometry(1, 30, 12, Math.PI * 0.5 + 0.24, TAU - 0.48, 0, Math.PI / 2).toNonIndexed();
    dg.add(shell, 0, 0, 0, 2.2, 2.2, 2.2, 0xcfd6dd, { snow: 0.55 });
    dome.add(dg.mesh(matDouble));
    const tg = new Geo();
    tg.snow = 0;
    tg.cyl(0.42, 0.34, 3.3, 0, -0.9, 0, 0x2f4a63, { rx: 0 }, 14);
    tg.cyl(0.47, 0.47, 0.28, 0, 2.2, 0, 0xe2b64c, {}, 14);
    tg.cyl(0.38, 0.38, 0.03, 0, 2.47, 0, 0x9fd8ff, { glow: -0.9 }, 14);
    const tube = tg.mesh(matStatic);
    tube.position.y = 0.5;
    dome.add(tube);
    dome.position.set(86.4, oy + 2.4, -45.4);
    site.lamp({ x: 84, z: -42.6, r: 6, color: 0xffc888, power: 0.45 });
    return {
      group: dome,
      // Die Kuppel folgt dem Großen Auge.
      update: (w, dt) => {
        const v = w.viewer, at = dome.position;
        let da = v.azimuth(at.x, at.z) - dome.rotation.y;
        da = ((((da + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
        dome.rotation.y += clamp(da, -1, 1) * Math.min(1, dt * 0.9);
        tube.rotation.x = damp(tube.rotation.x, Math.PI / 2 - v.elevation(at.x, at.y, at.z), 1, dt);
      },
    };
  },
};
