import * as THREE from 'three';

export type Field = (x: number, y: number, z: number) => number;
export const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * h * k * (1 / 6);
};
export const ellipsoid = (x: number, y: number, z: number, rx: number, ry: number, rz: number): number => {
  const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
export const capsule = (x: number, y: number, z: number, a: readonly number[], b: readonly number[], ra: number, rb: number): number => {
  const px = x - a[0]!, py = y - a[1]!, pz = z - a[2]!, bx = b[0]! - a[0]!, by = b[1]! - a[1]!, bz = b[2]! - a[2]!;
  const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
};

/** Weiche organische Form aus einem Abstandsfeld (Surface Nets). */
export function surface(f: Field, min: readonly [number, number, number], max: readonly [number, number, number], step: number, color: (x: number, y: number, z: number, n: THREE.Vector3) => THREE.Color): THREE.BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i]! - min[i]!) / step) + 1) as [number, number, number];
  const [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(min[0] + i * step, min[1] + j * step, min[2] + k * step);
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  const N = new THREE.Vector3();
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        // Fast alle Zellen liegen ganz innen oder ganz außen.
        const o = at(i, j, k), innen = v[o]! < 0;
        if (v[o + 1]! < 0 === innen && v[o + nx]! < 0 === innen && v[o + nx + 1]! < 0 === innen && v[o + ny * nx]! < 0 === innen && v[o + ny * nx + 1]! < 0 === innen && v[o + ny * nx + nx]! < 0 === innen && v[o + ny * nx + nx + 1]! < 0 === innen) continue;
        let sx = 0, sy = 0, sz = 0, c = 0;
        const edge = (a: [number, number, number], b: [number, number, number]) => {
          const va = v[at(i + a[0], j + a[1], k + a[2])]!, vb = v[at(i + b[0], j + b[1], k + b[2])]!;
          if (va < 0 === vb < 0) return;
          const t = va / (va - vb);
          sx += a[0] + (b[0] - a[0]) * t;
          sy += a[1] + (b[1] - a[1]) * t;
          sz += a[2] + (b[2] - a[2]) * t;
          c++;
        };
        for (const p of [0, 1]) for (const q of [0, 1]) {
          edge([0, p, q], [1, p, q]);
          edge([p, 0, q], [p, 1, q]);
          edge([p, q, 0], [p, q, 1]);
        }
        const x = min[0] + (i + sx / c) * step, y = min[1] + (j + sy / c) * step, z = min[2] + (k + sz / c) * step, e = step * 0.5;
        N.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
        id[at(i, j, k)] = pos.length / 3;
        pos.push(x, y, z);
        nor.push(N.x, N.y, N.z);
        const q = color(x, y, z, N);
        col.push(q.r, q.g, q.b);
      }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = v[at(i, j, k)]! < 0;
        if (o !== v[at(i + 1, j, k)]! < 0) quad(id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!, !o);
        if (o !== v[at(i, j + 1, k)]! < 0) quad(id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, id[at(i, j, k - 1)]!, !o);
        if (o !== v[at(i, j, k + 1)]! < 0) quad(id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!, !o);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
