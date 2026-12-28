import * as THREE from 'three';
import type { Geo, Opt } from '../../view/geo.ts';
import type { V3 } from '../model.ts';

/** Lage auf der Fläche; darf etwas über 0…1 hinaus gefragt werden, denn jede Masche greift in die Reihe davor und danach. */
type Lage = (u: number, v: number) => V3;
/** Stützstellen je Maschenbein, längs und quer */
export type Feinheit = readonly [längs: number, quer: number];
const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), T = new THREE.Vector3(), c = new THREE.Color();

/**
 * Rechte Maschen als dicke, runde Garnbeine: je Masche zwei, die sich unten treffen und oben auseinanderlaufen. Sie berühren ihre
 * Nachbarn und liegen über dem Kopf der vorigen Reihe, so bleibt keine Lücke. Schauseite ist u × v, Reihen wachsen mit v.
 */
export function maschen(g: Geo, nu: number, nv: number, at: Lage, farbe: (i: number, r: number) => number, dick: number, [m, q]: Feinheit, o: Opt = {}): void {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (let r = 0; r < nv; r++) for (let i = 0; i < nu; i++) {
    const p = at(i / nu, (r + 0.5) / nv), e = at((i + 1) / nu, (r + 0.5) / nv), a = at((i + 0.5) / nu, r / nv), b = at((i + 0.5) / nu, (r + 1) / nv);
    A.set(e[0] - p[0], e[1] - p[1], e[2] - p[2]);
    N.crossVectors(A, B.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])).normalize();
    A.normalize();
    c.set(farbe(i, r));
    for (const s of [-1, 1]) {
      const netz: { p: V3; n: V3; k: number }[][] = [];
      for (let l = 0; l <= m; l++) {
        const t = l / m, bauch = Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08));
        const x = 0.5 + s * (0.05 + 0.22 * Math.sin((t * Math.PI) / 2) + 0.07 * t * t), y = -0.3 + 1.42 * t, breit = 0.13 + 0.15 * bauch, hoch = dick * (0.2 + 0.8 * bauch);
        netz.push(Array.from({ length: q + 1 }, (_, j) => {
          const w = (j / q) * 2 - 1, φ = w * 1.35, f = at((i + x + w * breit) / nu, (r + y) / nv), h = hoch * Math.cos(φ) + 0.01;
          T.copy(N).multiplyScalar(Math.cos(φ)).addScaledVector(A, Math.sin(φ)).addScaledVector(B, ((0.5 - t) * -0.7) / B.length()).normalize();
          return { p: [f[0] + N.x * h, f[1] + N.y * h, f[2] + N.z * h], n: [T.x, T.y, T.z], k: 1.06 - 0.42 * w * w - 0.16 * (1 - bauch) };
        }));
      }
      for (let l = 0; l < m; l++) for (let j = 0; j < q; j++) {
        const [k, d, u, v] = [netz[l]![j]!, netz[l]![j + 1]!, netz[l + 1]![j + 1]!, netz[l + 1]![j]!];
        for (const z of [k, d, u, k, u, v]) pos.push(...z.p), nor.push(...z.n), col.push(c.r * z.k, c.g * z.k, c.b * z.k);
      }
    }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, o);
}
