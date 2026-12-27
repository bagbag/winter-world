import * as THREE from 'three';
import { Geo } from './geo.ts';
import { paint } from './material.ts';

type Part = (g: Geo) => void;

/** Wie `matStatic`, aber für `BatchedMesh`: Lampenlicht und Schnee brauchen die Weltlage jedes Teils. */
function matBatched(): THREE.MeshStandardMaterial {
  const m = paint({ roughness: 0.6 });
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#ifdef USE_INSTANCING\n          wp4 = instanceMatrix * wp4;', '#ifdef USE_BATCHING\n          wp4 = batchingMatrix * wp4;\n        #endif\n        #ifdef USE_INSTANCING\n          wp4 = instanceMatrix * wp4;');
  };
  m.customProgramCacheKey = () => 'gebündelt' + key;
  return m;
}
let shared: THREE.MeshStandardMaterial | null = null;

/**
 * Viele kleine bewegliche Dinge verschiedener Form in einem Zeichenaufruf.
 * Je Bild: `begin()`, beliebig oft `put(name, lage)`, `end()`.
 */
export class Props {
  readonly mesh: THREE.BatchedMesh;
  private ids = new Map<string, number>();
  private at: number[] = [];
  private n = 0;
  private shown = 0;
  private max: number;

  constructor(parts: Record<string, Part>, max: number, snow = 0, q = 2) {
    this.max = max;
    const built = Object.entries(parts).map(([k, fn]) => {
      const g = new Geo();
      g.snow = snow;
      g.q = q;
      fn(g);
      return [k, g.build()] as const;
    });
    this.mesh = new THREE.BatchedMesh(max, built.reduce((s, [, g]) => s + g.getAttribute('position').count, 0), 0, (shared ??= matBatched()));
    for (const [k, g] of built) this.ids.set(k, this.mesh.addGeometry(g));
    const first = this.ids.values().next().value!;
    for (let i = 0; i < max; i++) {
      this.mesh.addInstance(first);
      this.mesh.setVisibleAt(i, false);
      this.at.push(first);
    }
    this.mesh.perObjectFrustumCulled = false;
    this.mesh.sortObjects = false;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  has(name: string): boolean {
    return this.ids.has(name);
  }
  begin(): void {
    this.n = 0;
  }
  put(name: string, m: THREE.Matrix4): void {
    const id = this.ids.get(name);
    if (id === undefined || this.n >= this.max) return;
    const i = this.n++;
    if (this.at[i] !== id) this.mesh.setGeometryIdAt(i, (this.at[i] = id));
    if (i >= this.shown) this.mesh.setVisibleAt(i, true);
    this.mesh.setMatrixAt(i, m);
  }
  end(): void {
    for (let i = this.n; i < this.shown; i++) this.mesh.setVisibleAt(i, false);
    this.shown = this.n;
  }
}

let heartG: THREE.BufferGeometry | null = null;
export function heart(): THREE.BufferGeometry {
  if (heartG) return heartG;
  const s = new THREE.Shape();
  s.moveTo(0, -1);
  s.bezierCurveTo(-1.6, 0.1, -0.9, 1.2, 0, 0.5);
  s.bezierCurveTo(0.9, 1.2, 1.6, 0.1, 0, -1);
  heartG = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 5 });
  if (heartG.index) heartG = heartG.toNonIndexed();
  return heartG;
}

/** Ware, wie sie in der Auslage steht und in der Hand liegt; Ursprung ist die Standfläche. */
export const mug: Part = (g) => {
  g.cyl(0.055, 0.045, 0.12, 0, 0, 0, 0xb5342f, {}, 9);
  g.cyl(0.058, 0.058, 0.02, 0, 0.1, 0, 0xf4efe6, {}, 9);
  g.torus(0.035, 0.011, 0.062, 0.06, 0, 0xb5342f);
};
export const cone: Part = (g) => {
  g.cone(0.085, -0.2, 0, 0.1, 0, 0xf0e2c4, {}, 8);
  g.cone(0.087, -0.06, 0, 0.17, 0, 0xc23a35, {}, 8);
  for (let i = 0; i < 6; i++) g.ball(0.03, Math.cos(i * 1.05) * 0.04, 0.21 + (i % 2) * 0.02, Math.sin(i * 1.05) * 0.04, 0x8a4a22, { sz: 1.4, ry: i }, 5);
};
export const candle = (c: number, h: number): Part => (g) => {
  g.cyl(0.05, 0.05, h, 0, 0, 0, c, {}, 8);
  g.ball(0.028, 0, h + 0.035, 0, 0xffb648, { glow: -3.4, sy: 1.8 }, 6);
};
export const bun: Part = (g) => {
  g.ball(0.075, 0, 0.04, 0, 0xd9a662, { sx: 1.9, sy: 0.62 }, 8);
  g.cyl(0.032, 0.032, 0.36, 0, -0.12, 0.02, 0x9a4526, { rz: Math.PI / 2 }, 7);
  g.beam([-0.11, 0.105, 0.03], [0.11, 0.105, 0.02], 0.012, 0xe9bd3a);
};
export const teddy: Part = (g) => {
  g.ball(0.085, 0, 0.09, 0, 0xa8703c, {}, 8);
  g.ball(0.065, 0, 0.22, 0.01, 0xa8703c, {}, 8);
  g.ball(0.03, 0, 0.205, 0.062, 0xe6c79a, {}, 6);
  for (const s of [-1, 1]) {
    g.ball(0.026, s * 0.05, 0.275, 0, 0xa8703c, {}, 6);
    g.ball(0.032, s * 0.075, 0.12, 0.045, 0xa8703c, { sz: 1.5 }, 6);
    g.ball(0.036, s * 0.055, 0.03, 0.075, 0xa8703c, { sz: 1.5 }, 6);
  }
  g.torus(0.045, 0.016, 0, 0.16, 0.005, 0xc23a35, { rx: Math.PI / 2 });
};
export const gingerheart: Part = (g) => {
  g.add(heart(), 0, 0.14, -0.02, 0.12, 0.13, 0.08, 0xf4ece0);
  g.add(heart(), 0, 0.142, -0.012, 0.098, 0.105, 0.08, 0x7a4122);
  g.add(heart(), 0, 0.15, -0.002, 0.04, 0.04, 0.08, 0xe05a6a);
};
