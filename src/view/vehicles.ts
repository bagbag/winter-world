import * as THREE from 'three';
import { pose } from '../core/path.ts';
import type { CarKind } from '../sim/rail.ts';
import type { VehicleKind } from '../sim/traffic.ts';
import type { World } from '../sim/world.ts';
import { Geo } from './geo.ts';
import type { Lamp } from './lightmap.ts';
import { matMoving } from './material.ts';

const TRACK_Y = 0.27;
const GLASS = 0x27323c;
const LIT = 0xffbd72;

function wheels(g: Geo, len: number, r = 0.27, axles = [0.16, 0.3, 0.7, 0.84]): void {
  for (const f of axles)
    for (const s of [-1, 1]) g.cyl(r, r, 0.14, s * 0.56, TRACK_Y + r - 0.07, (0.5 - f) * len, 0x2a2a2e, { rz: Math.PI / 2 }, 12);
  g.box(0.9, 0.24, len * 0.86, 0, TRACK_Y + 0.24, 0, 0x2d2d32);
  for (const s of [-1, 1]) g.box(0.14, 0.14, 0.34, 0, TRACK_Y + 0.42, s * (len / 2 + 0.06), 0x3a3a40);
}

function railCar(kind: CarKind, len: number): { root: THREE.Group; spin: THREE.Object3D[]; rod: THREE.Object3D | null } {
  const root = new THREE.Group();
  const g = new Geo();
  g.snow = 0;
  const spin: THREE.Object3D[] = [];
  let rod: THREE.Object3D | null = null;
  const windowsRow = (n: number, y: number, h: number, w: number, L: number) => {
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) g.box(0.03, h, (L / n) * 0.66, s * (w / 2 + 0.005), y, ((i + 0.5) / n - 0.5) * L, LIT, { glow: 0.85 });
  };
  switch (kind) {
    case 'dampflok': {
      const K = 0x1e2a26, R = 0xa8322b, B = 0xd8a94a;
      g.box(1.3, 0.2, len * 0.94, 0, 0.78, 0, R);
      g.cyl(0.62, 0.62, 3.6, 0, -0.18, 0.75, K, { rx: Math.PI / 2 }, 18);
      boilerTop(g, K, B);
      g.box(1.56, 1.35, 1.5, 0, 0.98, -1.95, K);
      g.box(1.74, 0.12, 1.85, 0, 2.38, -1.95, 0x35443e);
      for (const s of [-1, 1]) g.box(0.03, 0.55, 0.7, s * 0.79, 1.65, -1.85, LIT, { glow: 1.3 });
      for (const s of [-1, 1]) g.box(0.36, 0.42, 0.03, s * 0.46, 1.78, -1.18, LIT, { glow: 1.1 });
      g.box(1.5, 0.16, 0.2, 0, 0.62, len / 2, R);
      for (const s of [-1, 1]) g.cyl(0.14, 0.14, 0.12, s * 0.48, 0.66, len / 2 + 0.12, 0x55585f, { rx: Math.PI / 2 });
      for (const [x, y] of [[-0.46, 1.02], [0.46, 1.02], [0, 2.0]] as const) g.cyl(0.13, 0.13, 0.12, x, y, len / 2 - 0.18, 0xfff0c0, { rx: Math.PI / 2, glow: -3.2 });
      g.torus(0.32, 0.055, 0, 1.6, len / 2 - 0.2, 0x2c5b34);
      g.ball(0.06, 0, 1.3, len / 2 - 0.14, 0xc22d2d, {}, 6);
      for (const s of [-1, 1]) g.cyl(0.2, 0.2, 0.7, s * 0.68, 0.45, 1.85, K, { rx: Math.PI / 2 });
      for (const s of [-1, 1]) g.cyl(0.24, 0.24, 0.12, s * 0.56, TRACK_Y + 0.18, 2.3, R, { rz: Math.PI / 2 }, 12);
      g.box(0.9, 0.2, 4, 0, 0.55, 0, 0x2d2d32);
      for (const z of [1.1, 0, -1.1])
        for (const s of [-1, 1]) {
          const wg = new Geo();
          wg.snow = 0;
          wg.torus(0.46, 0.07, 0, 0, 0, R, { ry: Math.PI / 2 });
          for (let k = 0; k < 6; k++) wg.box(0.07, 0.9, 0.06, 0, -0.45, 0, R, { rx: (k / 6) * Math.PI });
          wg.box(0.1, 0.2, 0.3, 0, -0.1, 0.16, 0x7d2620);
          const w = wg.mesh(matMoving);
          w.position.set(s * 0.6, TRACK_Y + 0.48, z);
          root.add(w);
          spin.push(w);
        }
      const rg = new Geo();
      rg.snow = 0;
      for (const s of [-1, 1]) rg.box(0.06, 0.1, 2.6, s * 0.72, -0.05, 0, 0xc9ced4);
      rod = rg.mesh(matMoving);
      root.add(rod);
      break;
    }
    case 'tender':
      wheels(g, len, 0.27, [0.22, 0.78]);
      g.box(1.5, 1.05, len * 0.95, 0, 0.75, 0, 0x1e2a26);
      g.box(1.3, 0.2, len * 0.8, 0, 1.75, 0, 0x15171a);
      for (let i = 0; i < 9; i++) g.ball(0.2, (i % 3 - 1) * 0.36, 1.95, (Math.floor(i / 3) - 1) * 0.6, 0x15171a, {}, 5);
      g.box(1.53, 0.07, len * 0.96, 0, 1.4, 0, 0xd8a94a);
      break;
    case 'wagen':
    case 'gepäck': {
      const c = kind === 'wagen' ? 0x7d2b2b : 0x2f4f40;
      wheels(g, len);
      g.box(1.62, 0.72, len, 0, 0.72, 0, c);
      g.box(1.62, 0.18, len, 0, 2.02, 0, c);
      g.box(1.5, 1.3, len - 0.12, 0, 0.8, 0, 0x5b4632);
      g.box(1.66, 0.06, len + 0.02, 0, 1.42, 0, 0xe0c48a);
      if (kind === 'wagen') {
        windowsRow(7, 1.5, 0.5, 1.56, len * 0.84);
        for (let i = 0; i <= 7; i++) for (const s of [-1, 1]) g.box(0.08, 0.6, 0.18, s * 0.79, 1.46, (i / 7 - 0.5) * len * 0.84, c);
      } else {
        g.box(1.62, 0.6, len, 0, 1.44, 0, c);
        for (const s of [-1, 1]) g.box(0.05, 1.05, 1.5, s * 0.82, 0.86, 0, 0x3f6a56);
      }
      for (const s of [-1, 1]) g.box(1.6, 1.35, 0.1, 0, 0.75, s * (len / 2 - 0.05), c);
      archedRoof(g, len);
      if (kind === 'gepäck') for (const s of [-1, 1]) g.ball(0.09, s * 0.6, 1, -len / 2 - 0.03, 0xff3a24, { glow: -3 }, 6);
      break;
    }
    case 'elok': {
      const G = 0x2f6b4a;
      wheels(g, len);
      g.box(1.56, 1.35, len * 0.62, 0, 0.75, 0, G);
      for (const s of [-1, 1]) {
        g.box(1.4, 0.8, len * 0.2, 0, 0.75, s * len * 0.4, G);
        g.box(1.42, 0.1, len * 0.2, 0, 1.2, s * len * 0.4, 0xe0c48a);
        g.box(1.2, 0.5, 0.04, 0, 1.45, s * (len * 0.31 + 0.01), LIT, { glow: 1.2 });
        for (const x of [-0.45, 0.45]) g.cyl(0.11, 0.11, 0.08, x, 1, s * (len / 2 + 0.01), s > 0 ? 0xfff0c0 : 0xff3a24, { rx: Math.PI / 2, glow: -2.8 });
      }
      for (const s of [-1, 1]) for (const z of [-0.9, 0.9]) g.box(0.03, 0.46, 0.8, s * 0.785, 1.45, z, LIT, { glow: 1.2 });
      g.box(1.64, 0.14, len * 0.66, 0, 2.1, 0, 0x4a4f55);
      g.box(1, 0.2, 1.4, 0, 2.2, 0, 0x3a3f45);
      g.torus(0.3, 0.06, 0, 1.05, len / 2 + 0.05, 0xd8a94a);
      break;
    }
    case 'güter':
      wheels(g, len, 0.27, [0.2, 0.8]);
      g.box(1.7, 0.14, len, 0, 0.8, 0, 0x7a5236);
      for (const s of [-1, 1]) {
        g.box(0.08, 0.42, len, s * 0.83, 0.92, 0, 0xa8322b);
        g.box(1.7, 0.42, 0.08, 0, 0.92, s * (len / 2 - 0.04), 0xa8322b);
      }
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.box(0.1, 0.46, 0.08, s * 0.85, 0.9, (i / 4 - 0.5) * (len - 0.2), 0xe0c48a);
      break;
    case 'schlusslicht':
      wheels(g, len, 0.27, [0.22, 0.78]);
      g.box(1.5, 1.2, len * 0.72, 0, 0.75, 0, 0xa8322b);
      g.box(1.7, 0.14, len, 0, 0.72, 0, 0x7a5236);
      g.box(1.66, 0.12, len * 0.86, 0, 1.95, 0, 0x4a4f55);
      for (const s of [-1, 1]) g.box(0.03, 0.44, 0.7, s * 0.76, 1.3, 0, LIT, { glow: 1.6 });
      g.box(0.16, 0.5, 0.16, 0.4, 2, 0.4, 0x33363b);
      for (const s of [-1, 1]) g.ball(0.09, s * 0.6, 1.05, -len / 2 - 0.02, 0xff3a24, { glow: -3 }, 6);
      break;
    case 'triebwagen': {
      const R = 0xb8352e, C = 0xf0e2c4;
      wheels(g, len);
      g.box(1.62, 0.72, len * 0.96, 0, 0.72, 0, R);
      g.box(1.56, 0.75, len * 0.94, 0, 1.4, 0, C);
      windowsRow(6, 1.5, 0.5, 1.56, len * 0.76);
      for (const s of [-1, 1]) {
        g.box(1.3, 0.52, 0.06, 0, 1.48, s * (len * 0.47 + 0.01), LIT, { glow: 1.1 });
        for (const x of [-0.5, 0.5]) g.cyl(0.11, 0.11, 0.07, x, 0.96, s * len * 0.485, s > 0 ? 0xfff0c0 : 0xff3a24, { rx: Math.PI / 2, glow: -2.8 });
      }
      archedRoof(g, len * 0.96, 0x8b9197);
      break;
    }
  }
  const m = g.mesh(matMoving);
  root.add(m);
  return { root, spin, rod };
}

/** Flach gewölbtes Dach samt Schneestreifen */
function archedRoof(g: Geo, len: number, color = 0x4a4f55): void {
  g.box(1.7, 0.1, len + 0.08, 0, 2.17, 0, color);
  g.box(1.3, 0.1, len + 0.04, 0, 2.26, 0, color);
  g.box(1.1, 0.06, len - 0.3, 0, 2.35, 0, 0xe6edf6);
}
/** Schornstein, Dome und Messingringe */
function boilerTop(g: Geo, K: number, B: number): void {
  g.cyl(0.3, 0.2, 0.75, 0, 2.1, 2.0, K, {}, 14);
  g.torus(0.3, 0.05, 0, 2.86, 2.0, B, { rx: Math.PI / 2 });
  g.cyl(0.25, 0.28, 0.32, 0, 2.12, 0.9, B, {}, 12);
  g.ball(0.25, 0, 2.44, 0.9, B, { sy: 0.7 }, 10);
  g.cyl(0.18, 0.22, 0.3, 0, 2.12, 0, K, {}, 10);
  g.ball(0.12, 0, 2.4, -0.7, B, {}, 8);
}

function roadCar(kind: VehicleKind, len: number, hue: number): THREE.Group {
  const root = new THREE.Group();
  const g = new Geo();
  g.snow = 0;
  const c = new THREE.Color().setHSL(hue, 0.5, 0.42).getHex();
  const wheel = (z: number, r = 0.27) => {
    for (const s of [-1, 1]) {
      g.cyl(r, r, 0.2, s * 0.62, r - 0.1, z, 0x1c1c20, { rz: Math.PI / 2 }, 12);
      g.cyl(r * 0.5, r * 0.5, 0.22, s * 0.62, r - 0.11, z, 0xc9ced4, { rz: Math.PI / 2 }, 8);
    }
  };
  const F = len / 2;
  const heads = (y: number, x = 0.5) => {
    for (const s of [-1, 1]) {
      g.cyl(0.11, 0.11, 0.07, s * x, y - 0.03, F, 0xfff0c0, { rx: Math.PI / 2, glow: 3 });
      g.box(0.16, 0.12, 0.05, s * x, y - 0.06, -F, 0xff3a24, { glow: 2.2 });
    }
  };
  if (kind === 'pkw' || kind === 'kombi') {
    const wag = kind === 'kombi';
    wheel(F - 0.55);
    wheel(-F + 0.55);
    g.box(1.34, 0.44, len, 0, 0.26, 0, c);
    g.box(1.28, 0.12, len * 0.96, 0, 0.68, 0, c);
    const L = wag ? len * 0.68 : len * 0.52, z = wag ? -len * 0.12 : -len * 0.04;
    g.box(1.12, 0.46, L, 0, 0.76, z, GLASS);
    g.box(1.16, 0.09, L * 0.92, 0, 1.2, z, c);
    for (const s of [-1, 1]) for (const k of [-0.48, 0, 0.48]) g.box(0.07, 0.46, 0.08, s * 0.55, 0.76, z + k * L, c);
    g.box(1.4, 0.12, 0.1, 0, 0.28, F, 0xc9ced4);
    g.box(1.4, 0.12, 0.1, 0, 0.28, -F, 0xc9ced4);
    if (hue > 0.5 && !wag) {
      // Baum auf dem Dach
      for (let i = 0; i < 4; i++) g.cone(0.4 - i * 0.07, 0.62, 0, 1.22, -0.75 + i * 0.42, 0x22492f, { rx: Math.PI / 2 }, 8);
    }
    if (wag) for (const s of [-0.2, 0.2]) g.box(0.09, 0.05, 1.8, s, 1.33, z, [0xb5342f, 0xd9a83a][s > 0 ? 1 : 0]!);
    heads(0.52);
  } else if (kind === 'lieferwagen') {
    wheel(F - 0.7, 0.3);
    wheel(-F + 0.7, 0.3);
    const body = hue < 0.2 ? 0xa8322b : 0x2f6b4a;
    g.box(1.46, 1.5, len * 0.66, 0, 0.32, -len * 0.17, body);
    g.box(1.4, 0.66, len * 0.34, 0, 0.32, len * 0.33, body);
    g.box(1.36, 0.66, len * 0.2, 0, 0.95, len * 0.24, GLASS);
    g.box(1.42, 0.1, len * 0.26, 0, 1.58, len * 0.2, body);
    // Geschenkband rundum
    g.box(1.5, 1.52, 0.2, 0, 0.33, -len * 0.17, 0xf0dca8);
    g.box(0.2, 0.04, len * 0.67, 0, 1.82, -len * 0.17, 0xf0dca8);
    for (const s of [-1, 1]) g.ball(0.2, s * 0.2, 1.95, -len * 0.17, 0xf0dca8, { sx: 1.2, sy: 0.6 }, 8);
    heads(0.62);
  } else if (kind === 'räumer') {
    wheel(F - 1.1, 0.38);
    wheel(-F + 0.65, 0.38);
    const O = 0xe08a2a;
    g.box(1.4, 0.6, len * 0.86, 0, 0.42, -0.15, O);
    g.box(1.3, 0.95, 1.1, 0, 1, 0.55, O);
    g.box(1.22, 0.55, 1.16, 0, 1.22, 0.55, GLASS);
    g.box(1.36, 0.1, 1.2, 0, 1.92, 0.55, O);
    g.box(1.3, 0.62, 1.5, 0, 1, -0.9, 0x8a8f96);
    for (let i = 0; i < 6; i++) g.ball(0.26, (i % 2 - 0.5) * 0.6, 1.62, -0.45 - Math.floor(i / 2) * 0.45, 0xb9a58a, { sy: 0.5 }, 6);
    g.box(2.05, 0.62, 0.12, 0, 0.1, F + 0.02, 0xd8dde2, { rx: -0.25 });
    for (let i = -4; i <= 4; i += 2) g.box(0.2, 0.64, 0.02, i * 0.23, 0.1, F + 0.11, 0xc23a35, { rx: -0.25 });
    g.cyl(0.12, 0.12, 0.18, 0, 2.02, 0.55, 0xffa22a, { glow: 3 });
    heads(0.86, 0.42);
  } else {
    wheel(F - 0.6);
    wheel(-F + 0.6);
    g.box(1.4, 0.8, len, 0, 0.3, 0, 0x2f63a0);
    g.box(1.3, 0.55, len * 0.72, 0, 1.1, -len * 0.12, 0xe9e2d2);
    g.box(1.24, 0.46, 0.5, 0, 1.12, len * 0.25, GLASS);
    g.beam([-0.3, 1.75, -1.3], [-0.3, 1.75, 1.1], 0.04, 0xc9ced4);
    g.beam([0.3, 1.75, -1.3], [0.3, 1.75, 1.1], 0.04, 0xc9ced4);
    for (let i = 0; i < 7; i++) g.box(0.6, 0.05, 0.05, 0, 1.73, -1.2 + i * 0.36, 0xc9ced4);
    g.box(0.34, 0.34, 0.03, 0, 0.55, -F - 0.02, 0xe9b83a, { rz: Math.PI / 4 });
    heads(0.62);
  }
  root.add(g.mesh(matMoving));
  return root;
}
/** Lichtfarben: Wagen, Scheinwerfer, Rücklicht, Rundumleuchte */
const LAMP = [0xffd29a, 0xffe2b0, 0xff3010, 0xff9a20].map((c) => new THREE.Color(c));

export class Vehicles {
  readonly group = new THREE.Group();
  readonly trains: { root: THREE.Group; spin: THREE.Object3D[]; rod: THREE.Object3D | null }[][];
  readonly cars: THREE.Group[];
  readonly lamps: Lamp[] = [];
  readonly tracks: { x: number; z: number; ry: number; w: number; l: number; k: number }[] = [];
  private o = pose();
  private spin = 0;
  private n = 0;

  constructor(w: World) {
    this.trains = w.rail.trains.map((t) => t.cars.map((c) => {
      const r = railCar(c.kind, c.len);
      this.group.add(r.root);
      return r;
    }));
    this.cars = w.traffic.cars.map((c) => {
      const r = roadCar(c.kind, c.len, c.hue);
      this.group.add(r);
      return r;
    });
    // Höchstbedarf: je Zug ein Scheinwerfer und ein Licht pro Wagen, je Auto vorn, hinten und Rundumleuchte
    const most = w.rail.trains.reduce((n, t) => n + 1 + t.cars.length, 0) + w.traffic.cars.length * 3;
    for (let i = 0; i < most; i++) this.lamps.push({ x: 0, z: 0, r: 1, color: LAMP[0]!, q: -1, power: 0 });
  }
  private lamp(x: number, z: number, r: number, power: number, kind: number): void {
    const l = this.lamps[this.n];
    if (!l) return;
    this.n++;
    l.color = LAMP[kind]!;
    l.x = x;
    l.z = z;
    l.r = r;
    l.power = power;
  }
  update(w: World, dt: number): void {
    const o = this.o;
    this.n = 0;
    this.tracks.length = 0;
    w.rail.trains.forEach((t, i) => {
      if (i === 0) this.spin += (t.v * dt) / 0.48;
      t.cars.forEach((_, k) => {
        w.rail.carPose(t, k, o);
        const r = this.trains[i]![k]!;
        r.root.position.set(o.x, 0, o.z);
        r.root.rotation.y = Math.atan2(o.dx, o.dz);
        for (const s of r.spin) s.rotation.x = this.spin;
        if (r.rod) r.rod.position.set(0, 0.75 - Math.sin(this.spin) * 0.22, Math.cos(this.spin) * 0.22);
        if (k === 0) this.lamp(o.x + o.dx * 5.6, o.z + o.dz * 5.6, 5.5, 0.9, 1);
        if (t.kind !== 'güter' || k === 0) this.lamp(o.x, o.z, 4, 0.34, 0);
      });
    });
    w.traffic.cars.forEach((c, i) => {
      w.traffic.pose(c, o);
      const r = this.cars[i]!;
      r.position.set(o.x, Math.sin(w.time * 9 + i) * 0.006 * c.v, o.z);
      r.rotation.y = Math.atan2(o.dx, o.dz);
      if (c.light > 0.02) {
        this.lamp(o.x + o.dx * (c.len / 2 + 2.3), o.z + o.dz * (c.len / 2 + 2.3), 3.4, 1.0 * c.light, 1);
        this.lamp(o.x - o.dx * (c.len / 2 + 0.5), o.z - o.dz * (c.len / 2 + 0.5), 1.4, (c.braking ? 0.8 : 0.35) * c.light, 2);
        if (c.kind === 'räumer') this.lamp(o.x, o.z, 4.4, (0.5 + 0.3 * Math.sin(w.time * 3)) * c.light, 3);
      }
      if (c.v > 0.1) {
        const ry = Math.atan2(o.dx, o.dz);
        if (c.kind === 'räumer') this.tracks.push({ x: o.x + o.dx * c.len * 0.5, z: o.z + o.dz * c.len * 0.5, ry, w: 2.5, l: 1.1, k: 0.6 });
        else for (const s of [-0.62, 0.62]) this.tracks.push({ x: o.x - o.dz * s, z: o.z + o.dx * s, ry, w: 0.42, l: 1.2, k: Math.min(0.5, 0.5 * dt * c.v) });
      }
    });
    while (this.n < this.lamps.length) this.lamps[this.n++]!.power = 0;
  }
}
