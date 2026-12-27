import * as THREE from 'three';
import { pose } from '../core/path.ts';
import { HALF_X, HALF_Z, heightAt, houseOf, houses, lakeDist, railMain, roads } from '../world/layout.ts';
import type { World } from '../sim/world.ts';
import type { Figure } from './folk/folk.ts';
import { Geo } from './geo.ts';
import type { Lights } from './lightmap.ts';
import { matInterior } from './material.ts';

/** Im Modellbauklub steht diese Anlage noch einmal. Ihre Züge fahren synchron, ihre Katze auch. */
export class Club {
  readonly group = new THREE.Group();
  readonly members: Figure[] = [];
  private trains: THREE.Object3D[] = [];
  private cat: THREE.Object3D;
  private k: number;
  private o = pose();

  constructor(w: World, light: Lights) {
    const h = houseOf('club');
    const wide = h.w - 1.5;
    this.k = wide / (HALF_X * 2);
    const k = this.k, y = h.y + 2.3;
    this.group.position.set(h.x, y, h.z);
    this.group.rotation.y = h.ry;
    const g = new Geo();
    g.snow = 0;
    const top = 0.72, tw = HALF_X * 2 * k, td = HALF_Z * 2 * k;
    g.box(tw + 0.24, 0.1, td + 0.24, 0, top - 0.13, 0, 0x8a5a34);
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.12, top - 0.1, 0.12, (x * tw) / 2, 0, (z * td) / 2, 0x5e3b22);
    // Lampe, Regal, Hocker
    g.box(h.w - 0.8, 0.06, 0.3, 0, 1.35, -h.d / 2 + 0.4, 0x7a5236);
    for (let i = 0; i < 11; i++) g.box(0.24, 0.2 + (i % 3) * 0.07, 0.22, -h.w / 2 + 0.8 + i * 0.44, 1.41, -h.d / 2 + 0.4, [0x8c2f2b, 0x35506b, 0xb98a3a, 0x2f5d4a][i % 4]!);
    g.cyl(0.16, 0.16, 0.42, tw / 2 - 0.2, 0, td / 2 + 0.55, 0x9b3b2f, {}, 9);
    // Zwerg-Häuser und -Bäume
    const s = (v: number) => v * k;
    for (const q of houses) g.box(s(q.w), s(q.floors * 2 + 2), s(q.d), s(q.x), top + s(q.y), s(q.z), [0xd9a35e, 0xc9735a, 0xe9dcc0, 0x9b4f3b][q.id % 4]!, { ry: q.ry });
    g.cone(s(3), s(11), s(-12), top, s(5), 0x1f4d30, { glow: -0.4 }, 7);
    g.box(s(4), s(18), s(4), s(-22), top, s(-16), 0xd8cdb8);
    for (let i = 0; i < 70; i++) {
      const x = -112 + ((i * 37) % 50), z = -56 + ((i * 53) % 92);
      if (roads.every((r) => r.path.nearest(x, z).d > 5) && railMain.nearest(x, z).d > 5) g.cone(s(1.8), s(5), s(x), top + s(heightAt(x, z)), s(z), 0x28523a, {}, 5);
    }
    g.ball(0.1, 0, 2.3, 0, 0xffdca0, { glow: -3 }, 8);
    this.group.add(g.mesh(matInterior, false, false));

    const nx = 72, nz = 46, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color();
    for (let b = 0; b <= nz; b++)
      for (let a = 0; a <= nx; a++) {
        const x = (a / nx - 0.5) * HALF_X * 2, z = (b / nz - 0.5) * HALF_Z * 2, e = heightAt(x, z);
        pos.push(x * k, top + e * k, z * k);
        const road = roads.some((r) => r.path.nearest(x, z).d < 2.6), rail = railMain.nearest(x, z).d < 1.8;
        c.set(lakeDist(x, z) < 1 ? 0x4f8a9c : road ? 0x4a4b52 : rail ? 0x6a5a48 : e > 5 && Math.abs(heightAt(x + 2, z) - heightAt(x - 2, z)) > 3.4 ? 0x8a868c : 0xe6edf6);
        col.push(c.r, c.g, c.b);
        if (a < nx && b < nz) {
          const i = b * (nx + 1) + a;
          idx.push(i, i + nx + 1, i + 1, i + 1, i + nx + 1, i + nx + 2);
        }
      }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    tg.setAttribute('aMat', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 4), 4));
    tg.setIndex(idx);
    tg.computeVertexNormals();
    this.group.add(new THREE.Mesh(tg, matInterior));

    w.rail.trains.forEach((t) =>
      t.cars.forEach((q) => {
        const b = new Geo();
        b.snow = 0;
        b.box(0.05, 0.05, q.len * k, 0, 0, 0, t.kind === 'güter' ? 0x2f6b4a : t.kind === 'personen' ? 0x7d2b2b : 0xe0552e, { glow: -0.25 });
        const m = b.mesh(matInterior, false, false);
        this.group.add(m);
        this.trains.push(m);
      }),
    );
    const cg = new Geo();
    cg.snow = 0;
    cg.ball(0.17, 0, 0, 0, 0xb8692f, {}, 10);
    for (const s2 of [-1, 1]) {
      cg.cone(0.07, 0.15, 0, 0.11, s2 * 0.1, 0xb8692f, {}, 5);
      cg.ball(0.035, -0.14, 0.03, s2 * 0.065, 0xe0a82a, { glow: -0.6 }, 6);
    }
    cg.ball(0.24, 0.12, -0.35, 0, 0xb8692f, { sy: 1.2 }, 10);
    this.cat = cg.mesh(matInterior, false, false);
    this.group.add(this.cat);

    const L = (lx: number, lz: number): [number, number] => [h.x + lx * Math.cos(h.ry) + lz * Math.sin(h.ry), h.z - lx * Math.sin(h.ry) + lz * Math.cos(h.ry)];
    for (const [lx, lz, dir, coat] of [[-1.1, td / 2 + 0.5, Math.PI, 0.6], [0.7, td / 2 + 0.55, Math.PI + 0.2, 0.33], [-0.2, -td / 2 - 0.42, 0, 0.05]] as const) {
      const [x, z] = L(lx, lz);
      this.members.push({ x, y, z, heading: h.ry + dir, phase: lx * 7, size: 1, coat, hat: 0.1 + coat, pose: 'schau', hold: '', carry: false, alpha: 1 });
    }
    light.add(h.x, h.z, 4.5, 0xffb765, h.quarter, 0.5);
  }

  update(w: World, dt: number): void {
    let i = 0;
    w.rail.trains.forEach((t) =>
      t.cars.forEach((_, c) => {
        w.rail.carPose(t, c, this.o);
        const m = this.trains[i++]!;
        const under = heightAt(this.o.x, this.o.z) > 5;
        m.visible = !under;
        m.position.set(this.o.x * this.k, 0.73, this.o.z * this.k);
        m.rotation.y = Math.atan2(this.o.dx, this.o.dz);
      }),
    );
    const t = w.events.t.katze!;
    this.cat.visible = t >= 0;
    if (t >= 0) {
      const u = Math.min(1, t / 5) * Math.min(1, Math.max(0, (33 - t) / 5));
      this.cat.position.set(138 * this.k + 0.02, 0.4 + u * 0.62, 19 * this.k);
      this.cat.rotation.y = Math.sin(t * 0.5) * 0.4;
    }
    for (const m of this.members) {
      m.phase += dt;
      m.pose = t > 3 && t < 28 ? 'wink' : 'schau';
    }
  }
}
