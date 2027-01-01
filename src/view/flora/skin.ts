import * as THREE from 'three';
import type { Geo } from '../geo.ts';
import type { Stuff } from '../surface.ts';

export type P3 = readonly [number, number, number];
export const mix3 = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const add3 = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const unit3 = (a: P3): P3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const cross3 = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const color = (hex: number): THREE.Color => new THREE.Color(hex);

/** Liegender Schnee, heller als das Lampenlicht und kühler als Papier */
export const SNOW = color(0xe4ebf5), SNOW_SHADE = color(0xc3d0e2);

/** Freie Dreiecke mit eigener Farbe. Die Drehrichtung ergibt sich aus der Seite, von der man sie sieht. */
export class Skin {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  get triangles(): number {
    return this.pos.length / 9;
  }
  /** `out` zeigt vom Körper weg; `soft` mischt die Normale dorthin und nimmt der Fläche die Kante. */
  tri(a: P3, b: P3, c: P3, out: P3, color: THREE.Color, soft = 0): void {
    const n = unit3(cross3([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    const back = dot3(n, out) < 0, f: P3 = back ? [-n[0], -n[1], -n[2]] : n;
    const m = soft ? unit3(add3([f[0] * (1 - soft), f[1] * (1 - soft), f[2] * (1 - soft)], unit3(out), soft)) : f;
    for (const p of back ? [a, c, b] : [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(m[0], m[1], m[2]);
      this.col.push(color.r, color.g, color.b);
    }
  }
  /** Dreieck mit eigener Normale je Ecke, für runde Formen */
  round(a: P3, b: P3, c: P3, na: P3, nb: P3, nc: P3, color: THREE.Color): void {
    const n = cross3([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    const back = dot3(n, add3(add3(na, nb), nc)) < 0;
    for (const [p, m] of back ? ([[a, na], [c, nc], [b, nb]] as const) : ([[a, na], [b, nb], [c, nc]] as const)) {
      this.pos.push(...p);
      this.nor.push(...m);
      this.col.push(color.r, color.g, color.b);
    }
  }
  /** Dreieck mit eigener Normale und Farbe je Ecke: Licht und Schnee laufen weich über die Kanten. */
  blend(v: readonly (readonly [P3, P3, THREE.Color])[]): void {
    const [a, b, c] = v as [(typeof v)[0], (typeof v)[0], (typeof v)[0]];
    const n = cross3([b[0][0] - a[0][0], b[0][1] - a[0][1], b[0][2] - a[0][2]], [c[0][0] - a[0][0], c[0][1] - a[0][1], c[0][2] - a[0][2]]);
    const back = dot3(n, add3(add3(a[1], b[1]), c[1])) < 0;
    for (const [q, m, k] of back ? [a, c, b] : [a, b, c]) {
      this.pos.push(...q);
      this.nor.push(...unit3(m));
      this.col.push(k.r, k.g, k.b);
    }
  }
  quad(a: P3, b: P3, c: P3, d: P3, out: P3, color: THREE.Color, soft = 0): void {
    this.tri(a, b, c, out, color, soft);
    this.tri(a, c, d, out, color, soft);
  }
  /** Ins Netz übernehmen; `snow` sagt, wie viel frischer Schnee zusätzlich liegen bleibt. */
  into(g: Geo, snow: number, stuff?: Stuff): void {
    if (!this.pos.length) return;
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    b.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    // Ursprung in die eigene Mitte: Danach ordnet der Kern die Teile den Kacheln zu.
    b.computeBoundingBox();
    const o = b.boundingBox!.getCenter(new THREE.Vector3());
    b.translate(-o.x, -o.y, -o.z);
    g.add(b, o.x, o.y, o.z, 1, 1, 1, 0xffffff, stuff ? { snow, stuff } : { snow });
  }
}

/** Baum in drei Feinheiten, 0 nah. Fuß bei y = 0, bei Größe 1 rund 4,4 hoch. `schlicht`: nur für die Schattenkarte, da zählen weder Farben noch Wölbung eines Kranzes. */
export type TreeShape = (g: Geo, level: 0 | 1 | 2, schlicht?: boolean) => void;
