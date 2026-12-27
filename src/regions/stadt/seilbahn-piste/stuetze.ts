import * as THREE from 'three';
import { PROPS, CABLE_LEN } from '../../../sim/cableway.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { C, DRY, model, snowPad } from '../bergdorf/kit.ts';
import { B, rolle } from './kit.ts';
import { GIPFEL, HALF, MITTE, TAL, at } from './seil.ts';

/** Seil liegt oben auf den Rollen */
const R = 0.14, TIEF = R + 0.045;

/** Rollen unter dem Seil, gehalten von innen: Außen greift das Gehänge der Gondel vorbei. `mitte` ist die Achse zwischen den Seilen. */
function rollen(g: Geo, s: number, mitte: V3, reach: number, ankerY: number): void {
  const p = new THREE.Vector3(), n = Math.round((reach * 2) / 0.32), list: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const ry = at(s - reach + (i / n) * reach * 2, p), x = p.x - mitte[0], y = p.y - mitte[1] - TIEF, z = p.z - mitte[2], side = Math.sign(x * Math.cos(ry) - z * Math.sin(ry)) || 1;
    g.at(x, y, z, ry, () => rolle(g, R, 0, 0, 0));
    list.push([x - side * Math.cos(ry) * 0.12, y, z + side * Math.sin(ry) * 0.12]);
  }
  for (let i = 1; i <= n; i++) g.beam(list[i - 1]!, list[i]!, 0.04, B.gruen, { snow: 0.3 });
  const m = list[n >> 1]!;
  g.beam([m[0]!, m[1]!, m[2]!], [m[0]!, ankerY, m[2]!], 0.05, B.gruen, { snow: 0.2 });
}
/** Bogenlänge der Stelle, an der das Seil (Hin- oder Rückweg) dem Punkt am nächsten ist */
function nearest(x: number, z: number): number {
  let best = 0, d = 1e9;
  const p = new THREE.Vector3();
  for (let s = 0; s < CABLE_LEN; s += 0.1) {
    at(s, p);
    const q = Math.hypot(p.x - x, p.z - z);
    if (q < d) [best, d] = [s, q];
  }
  return best;
}

/** Gittermast mit Ausleger. Er steht zwischen den Seilen, der Ausleger liegt über ihnen. */
export function stuetze(x: number, z: number, dir: number, o: { reach: number; slim?: boolean; foot?: number }): { model: Model; at: V3 } {
  const y = heightAt(x, z), nx = Math.cos(dir) * HALF, nz = -Math.sin(dir) * HALF, ends = [nearest(x - nx, z - nz), nearest(x + nx, z + nz)], p = new THREE.Vector3();
  const top = Math.max(...ends.map((s) => { at(s, p); return p.y; })) - y, arm = top + 0.55, w0 = o.slim ? 0.14 : Math.min(0.62, 0.3 + arm * 0.022), w1 = o.slim ? 0.1 : 0.2;
  const width = (v: number) => w0 + (w1 - w0) * (v / arm), n = Math.max(2, Math.round(arm / 1.15));
  const corner = (k: number, v: number): V3 => { const w = width(v), a = k & 1 ? 1 : -1, b = k & 2 ? 1 : -1; return [a * w, v, b * w]; };
  return {
    at: [x, y, z],
    model: model<void>({
      name: 'stütze', area: { x0: -1.9, x1: 1.9, z0: -1.9, z1: 1.9, top: arm + 0.5 },
      base: (g) => {
        g.at(0, 0, 0, dir, () => {
          if (!o.slim) g.box(w0 * 2 + 0.5, 3.4, w0 * 2 + 0.5, 0, -3.15, 0, C.stein);
          if (o.slim) g.cyl(0.09, 0.13, arm + 0.6, 0, -0.6, 0, B.gruen, {}, 8);
          else for (let k = 0; k < 4; k++) g.beam(corner(k, 0), corner(k, arm), 0.055, B.gruen);
          g.box(HALF * 2 - 0.1, 0.16, 0.2, 0, arm - 0.02, 0, B.gruen).box(HALF * 2 - 0.2, 0.1, 0.24, 0, arm + 0.14, 0, C.schnee);
          for (const s of [-1, 1]) g.beam([s * w1, arm - 0.6, 0], [s * 0.72, arm, 0], 0.04, B.gruen);
        });
        for (const s of ends) rollen(g, s, [x, y, z], o.reach, arm);
      },
      detail: (g) => g.at(0, 0, 0, dir, () => {
        if (o.slim) return;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * arm, b = ((i + 1) / n) * arm;
          for (const [k, l] of [[0, 1], [1, 3], [3, 2], [2, 0]] as const) g.beam(corner(k, i % 2 ? b : a), corner(l, i % 2 ? a : b), 0.024, B.gruen).beam(corner(k, b), corner(l, b), 0.02, B.gruen);
        }
        // Steigleiter
        for (const s of [-1, 1]) g.beam([s * 0.13, 0.2, width(0) + 0.05], [s * 0.13, arm, width(arm) + 0.05], 0.018, B.stahl, DRY);
        for (let v = 0.4; v < arm; v += 0.27) g.beam([-0.13, v, width(v) + 0.05], [0.13, v, width(v) + 0.05], 0.014, B.stahl, DRY);
        snowPad(g, w0 * 2 + 0.4, w0 * 2 + 0.4, 0.12, 0, 0.24, 0, { n: 10, seed: arm });
        for (const s of [-1, 1]) g.cyl(0.1, 0.1, 0.14, s * 0.9, arm + 0.2, 0, C.eisen, DRY, 7).ball(0.08, s * 0.9, arm + 0.38, 0, 0xff5a3a, { glow: 2.4, snow: 0 }, 6);
      }),
    }),
  };
}

const on = (a: typeof TAL, b: typeof TAL, t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dir: Math.atan2(b.x - a.x, b.z - a.z) });
/** Eine Stütze je Eintrag in PROPS, dazu die schlanke vor dem Bahnsteig der Mittelstation */
export const STUETZEN = [
  ...[[TAL, MITTE], [MITTE, GIPFEL]].flatMap(([a, b], i) => PROPS[i]!.map(([t], k, l) => { const p = on(a!, b!, t); return stuetze(p.x, p.z, p.dir, { reach: k === l.length - 1 ? 1.1 : 0.7 }); })),
  stuetze(MITTE.x - 0.37, MITTE.z + 1.95, Math.atan2(MITTE.x - TAL.x, MITTE.z - TAL.z), { reach: 0.35, slim: true }),
];
