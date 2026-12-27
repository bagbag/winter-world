import * as THREE from 'three';
import { TAU } from '../core/math.ts';
import { heightAt } from '../world/layout.ts';
import { Geo } from './geo.ts';
import { matStatic, paint } from './material.ts';
import type { View } from './view.ts';

export type Tree = { x: number; z: number; s: number; kind: number; ry: number };
/** Baum in drei Feinheiten, 0 nah. Fuß bei y = 0. */
export type TreeShape = (g: Geo, level: 0 | 1 | 2) => void;

/** Höhe eines Baums in Bildpunkten, ab der die nächstfeinere Form gilt */
const FINE = 110, MIDDLE = 40;
/** Breite des Übergangs als Anteil des Abstands */
const BAND = 0.1;
const TALL = 4.4;
const CELL = 40;

/** Punktmuster für den Übergang: Beide Formen zusammen decken jeden Bildpunkt genau einmal. */
const matBand = ((): THREE.Material => {
  const m = paint();
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade; flat varying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying float vFade;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { ivec2 p = ivec2(gl_FragCoord.xy) & 3; int k = ((p.x ^ p.y) & 1)*8 + (p.y & 1)*4 + (((p.x ^ p.y) >> 1) & 1)*2 + ((p.y >> 1) & 1);
        float t = (float(k)+0.5)/16.0; if (vFade > 0.0 ? t > vFade : t <= 1.0+vFade) discard; }`);
  };
  m.customProgramCacheKey = () => 'übergang' + key;
  return m;
})();

class Bin {
  readonly mesh: THREE.InstancedMesh;
  readonly caster: THREE.InstancedMesh | null;
  private fade: THREE.InstancedBufferAttribute | null = null;
  n = 0;
  c = 0;
  constructor(shape: THREE.BufferGeometry, room: number, band: boolean) {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
    if (band) g.setAttribute('aFade', (this.fade = new THREE.InstancedBufferAttribute(new Float32Array(room), 1)));
    this.mesh = new THREE.InstancedMesh(g, band ? matBand : matStatic, room);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.caster = band ? null : new THREE.InstancedMesh(shape, matStatic, room);
    if (!this.caster) return;
    const q = this.caster;
    q.castShadow = true;
    q.frustumCulled = false;
    q.onBeforeRender = () => (q.count = 0);
    q.onBeforeShadow = () => (q.count = this.c);
  }
  see(m: Float32Array, i: number, fade = 0): void {
    (this.mesh.instanceMatrix.array as Float32Array).set(m.subarray(i * 16, i * 16 + 16), this.n * 16);
    this.fade?.setX(this.n, fade);
    this.n++;
  }
  cast(m: Float32Array, i: number): void {
    (this.caster!.instanceMatrix.array as Float32Array).set(m.subarray(i * 16, i * 16 + 16), this.c++ * 16);
  }
  begin(): void {
    this.n = this.c = 0;
  }
  end(): void {
    const send = (a: THREE.InstancedBufferAttribute, n: number) => {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    };
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) send(this.mesh.instanceMatrix, this.n);
    if (this.n && this.fade) send(this.fade, this.n);
    if (this.caster && this.c) send(this.caster.instanceMatrix, this.c);
  }
}

/** Alle Bäume des Tisches in höchstens 15 Zeichenaufrufen, dazu 3 für Schatten. */
export class Forest {
  readonly group = new THREE.Group();
  readonly far: THREE.InstancedMesh[] = [];
  /** 1 wie vorgesehen, 0 zeichnet überall die feinste Form */
  coarse = 1;
  private solid: Bin[][] = [];
  private band: Bin[][] = [];
  private m: Float32Array;
  private list: Tree[];
  private cells: { from: number; to: number; ball: THREE.Sphere }[] = [];

  constructor(trees: readonly Tree[], shapes: readonly TreeShape[]) {
    const key = (t: Tree) => Math.floor(t.x / CELL) * 1000 + Math.floor(t.z / CELL);
    this.list = [...trees].sort((a, b) => key(a) - key(b));
    this.m = new Float32Array(this.list.length * 16);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    this.list.forEach((t, i) => {
      const h = heightAt(t.x, t.z) - 0.05;
      m.compose(p.set(t.x, h, t.z), q.setFromAxisAngle(up, t.ry), s.set(t.s, t.s * (0.9 + ((i * 7) % 5) * 0.06), t.s)).toArray(this.m, i * 16);
      const last = this.cells[this.cells.length - 1];
      if (last && key(this.list[last.from]!) === key(t)) last.to = i + 1;
      else this.cells.push({ from: i, to: i + 1, ball: new THREE.Sphere() });
    });
    const box = new THREE.Box3();
    for (const c of this.cells) {
      box.makeEmpty();
      for (let i = c.from; i < c.to; i++) box.expandByPoint(p.set(this.m[i * 16 + 12]!, this.m[i * 16 + 13]! + 3, this.m[i * 16 + 14]!));
      box.expandByScalar(4).getBoundingSphere(c.ball);
    }
    shapes.forEach((shape, k) => {
      const room = Math.max(1, this.list.filter((t) => t.kind === k).length);
      const geo = ([0, 1, 2] as const).map((l) => {
        const g = new Geo();
        shape(g, l);
        return g.build();
      });
      this.solid.push(geo.map((g) => new Bin(g, room, false)));
      this.band.push(geo.map((g) => new Bin(g, room, true)));
      for (const b of [...this.solid[k]!, ...this.band[k]!]) {
        this.group.add(b.mesh);
        if (b.caster) this.group.add(b.caster);
      }
      const far = new THREE.InstancedMesh(geo[2]!, new THREE.MeshDepthMaterial(), room);
      let n = 0;
      this.list.forEach((t, i) => {
        if (t.kind === k) far.setMatrixAt(n++, m.fromArray(this.m, i * 16));
      });
      far.count = n;
      this.far.push(far);
    });
  }

  select(v: View, light: THREE.Frustum): void {
    for (const k of this.solid) for (const b of k) b.begin();
    for (const k of this.band) for (const b of k) b.begin();
    // Abstand, in dem ein Baum der Größe 1 die Grenzhöhe erreicht
    const d0 = TALL / (FINE * v.px), d1 = TALL / (MIDDLE * v.px), { x, y, z } = v.pos;
    for (const c of this.cells) {
      const seen = v.frustum.intersectsSphere(c.ball), casts = light.intersectsSphere(c.ball);
      if (!seen && !casts) continue;
      for (let i = c.from; i < c.to; i++) {
        const t = this.list[i]!, o = i * 16;
        const d = (Math.hypot(this.m[o + 12]! - x, this.m[o + 13]! + 2 - y, this.m[o + 14]! - z) / t.s) * this.coarse;
        const near = d < d0 * (1 + BAND);
        const edge = near ? d0 : d1, level = d < d0 ? 0 : d < d1 ? 1 : 2, f = (d - edge) / (edge * BAND) + 0.5;
        const solid = this.solid[t.kind]!, band = this.band[t.kind]!;
        // Immer dieselbe Form im Schatten: Ein Wechsel dort spränge, während das Bild noch weich überblendet.
        if (casts) solid[2]!.cast(this.m, i);
        if (!seen) continue;
        if (f > 0 && f < 1) {
          const fine = near ? 0 : 1;
          band[fine]!.see(this.m, i, 1 - f);
          band[fine + 1]!.see(this.m, i, -f);
        } else solid[level]!.see(this.m, i);
      }
    }
    for (const k of this.solid) for (const b of k) b.end();
    for (const k of this.band) for (const b of k) b.end();
  }
}

/** Einfacher Kranz für die Ferne: grüner Kegel mit Schneesaum. Farbmittel und Umriss wie der feine Kranz. */
function skirt(sides: number, color: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], green = new THREE.Color(color), rim = green.clone().lerp(new THREE.Color(0xe4ebf5), 0.42), top = green.clone().multiplyScalar(0.8);
  const at = (i: number, r: number, y: number) => [Math.cos((i / sides) * TAU) * r, y, Math.sin((i / sides) * TAU) * r];
  const tri = (p: number[][], c: THREE.Color[]) => p.forEach((q, k) => (pos.push(...q), col.push(c[k]!.r, c[k]!.g, c[k]!.b)));
  for (let i = 0; i < sides; i++) {
    const a = at(i, 0.58, 0.41), b = at(i + 1, 0.58, 0.41), c = at(i, 1, 0), d = at(i + 1, 1, 0);
    tri([[0, 1, 0], b, a], [top, green, green]);
    tri([a, b, d], [green, green, rim]);
    tri([a, d, c], [green, rim, rim]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Tannen und Laubbaum der Stadt. `brush` liefert die feinen Kränze. */
export function townTrees(brush: (n: number, k: number, color: number) => THREE.BufferGeometry): TreeShape[] {
  const fir = (k: 0 | 1): TreeShape => (g, level) => {
    const tiers = k ? 5 : 4;
    g.snow = 0.3;
    if (level < 2) g.cyl(0.13, 0.2, 0.9, 0, -0.25, 0, 0x4f3625, {}, level ? 4 : 6);
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, r = (k ? 0.95 : 1.35) * (1 - t * 0.78), y = 0.42 + i * (k ? 0.86 : 0.8);
      const green = [0x1d4029, 0x22492f, 0x28523a, 0x2d5a41, 0x346349][i]!;
      const shape = level === 0 ? brush(16, 0.26, green) : level === 1 ? brush(10, 0.26, green) : skirt(5, green);
      g.add(shape, 0, y, 0, r, 1.5 - t * 0.35, r, 0xffffff, { ry: i * 1.1 + k, snow: 0 });
    }
  };
  const bare: TreeShape = (g, level) => {
    g.snow = 0.7;
    g.cyl(0.09, 0.16, 1.5, 0, -0.1, 0, 0x4b3b31, {}, level ? 4 : 7);
    const twig = (a: number[], b: number[], r: number, c: number) => (level ? void blade(g, a, b, r, c) : void g.beam(a, b, r, c));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 1 + i * 0.13, l = 1.15 - i * 0.06, e = [Math.cos(a) * l, y + 0.95, Math.sin(a) * l];
      if (level < 2 || i % 2 === 0) twig([0, y, 0], e, level === 2 ? 0.075 : 0.05, 0x4b3b31);
      if (level < 2) for (const s of [-0.6, 0.5]) twig([e[0]! * 0.6, y + 0.57, e[2]! * 0.6], [Math.cos(a + s) * l * 1.05, y + 1.35, Math.sin(a + s) * l * 1.05], 0.028, 0x5a493d);
    }
    const n = level === 2 ? 5 : 10;
    for (let i = 0; i < n; i++) {
      const j = level === 2 ? i * 2 : i, x = Math.cos(j * 2.4) * (0.55 + (j % 3) * 0.24), z = Math.sin(j * 2.4) * (0.55 + (j % 3) * 0.24), y = 1.95 + (j % 4) * 0.18;
      if (level) g.add(lump(), x, y, z, level === 2 ? 0.22 : 0.17, level === 2 ? 0.13 : 0.1, level === 2 ? 0.22 : 0.17, 0xe4ebf5);
      else g.ball(0.17, x, y, z, 0xe4ebf5, { sy: 0.6 }, 6);
    }
  };
  return [fir(0), fir(1), bare];
}
let octa: THREE.BufferGeometry | null = null;
const lump = (): THREE.BufferGeometry => (octa ??= new THREE.OctahedronGeometry(1));
/** Zweig als dreikantiger Span statt sechskantigem Balken */
let prism: THREE.BufferGeometry | null = null;
function blade(g: Geo, a: readonly number[], b: readonly number[], r: number, color: number): void {
  prism ??= new THREE.CylinderGeometry(1, 1, 1, 3, 1, true).rotateX(Math.PI / 2).toNonIndexed();
  const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!, l = Math.hypot(dx, dy, dz);
  g.add(prism, (a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2, (a[2]! + b[2]!) / 2, r * 1.15, r * 1.15, l, color, { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}
