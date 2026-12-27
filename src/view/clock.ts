import * as THREE from 'three';
import { TAU } from '../core/math.ts';
import { Geo } from './geo.ts';
import { matStatic } from './material.ts';

/** Beleuchtetes Zifferblatt mit Zeigern, Vorderseite nach +z */
export class Clock {
  readonly group = new THREE.Group();
  private hands: THREE.Object3D[];

  constructor(x: number, y: number, z: number, ry: number, r: number, q: number) {
    const g = new Geo();
    g.q = q;
    g.snow = 0;
    g.cyl(r, r, 0.08, 0, 0, 0, 0xf7edd4, { rx: Math.PI / 2, glow: 0.55 }, 24);
    g.torus(r, r * 0.09, 0, 0.04, 0.02, 0x6a4a22);
    for (let i = 0; i < 12; i++) g.box(r * 0.07, r * 0.2, 0.03, Math.sin((i * TAU) / 12) * r * 0.78, 0.04 + Math.cos((i * TAU) / 12) * r * 0.78 - r * 0.1, 0.05, 0x3a2a1c);
    this.group.add(g.mesh(matStatic, false));
    this.hands = [0.5, 0.76].map((l, i) => {
      const h = new Geo();
      h.snow = 0;
      h.box(r * (i ? 0.07 : 0.11), r * l, 0.03, 0, -r * 0.08, 0, 0x1d1510);
      const m = h.mesh(matStatic, false);
      m.position.set(0, 0.04, 0.09 + i * 0.03);
      this.group.add(m);
      return m;
    });
    this.group.position.set(x, y, z);
    this.group.rotation.y = ry;
  }
  set(hour: number): void {
    this.hands[0]!.rotation.z = (-hour / 12) * TAU;
    this.hands[1]!.rotation.z = -(hour % 1) * TAU;
  }
}
