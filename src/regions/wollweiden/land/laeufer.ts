import * as THREE from 'three';
import type { XZ } from '../../../core/path.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Site } from '../../contract.ts';
import { querschnitte, stücke, verlauf, type Quer } from '../../wegband.ts';
import { C, knit, type V3 } from '../spinnerei/kit.ts';
import { LÄUFER } from './lage.ts';

/** Fußwege als gestrickte Läufer: cremefarben mit einem Zopf aus Senf und Rand in Petrol. */
const HALB = 0.8, DICK = 0.06, SCHRITT = 0.9, STÜCK = 12, SPALTEN = 5;
const farbe = (i: number, r: number): number => (i === 0 || i === SPALTEN - 1 ? C.petrol : i === 2 && r % 4 < 2 ? C.senf : C.creme);
/** Punkt auf dem Läufer: `v` längs in Querschnitten, `u` quer von −1 bis 1 */
const punkt = (q: readonly Quer[], u: number, v: number, hoch = DICK): V3 => {
  const i = Math.min(q.length - 2, Math.floor(v)), t = v - i, a = q[i]!, b = q[i + 1]!, k = u * HALB, x = a.x + (b.x - a.x) * t + (a.nx + (b.nx - a.nx) * t) * k, z = a.z + (b.z - a.z) * t + (a.nz + (b.nz - a.nz) * t) * k;
  return [x, heightAt(x, z) + hoch, z];
};
function band(g: Geo, q: readonly Quer[], hoch: number): void {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color(), n = q.length - 1;
  const vier = (p: readonly V3[], up: V3, hex: number, dunkler = 0.8) => { c.set(hex).multiplyScalar(dunkler); for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...p[k]!); nor.push(...up); col.push(c.r, c.g, c.b); } };
  for (let i = 0; i < n; i++) {
    for (const [a, b, hex] of [[-1, -0.6, C.petrol], [-0.6, 0.6, C.creme], [0.6, 1, C.petrol]] as const) vier([punkt(q, a, i, hoch), punkt(q, b, i, hoch), punkt(q, b, i + 1, hoch), punkt(q, a, i + 1, hoch)], [0, 1, 0], hex);
    for (const s of [-1, 1]) { const w = [punkt(q, s, i, hoch), punkt(q, s, i + 1, hoch), punkt(q, s, i + 1, -0.25), punkt(q, s, i, -0.25)]; vier(s > 0 ? w : w.reverse(), [q[i]!.nx * s, 0, q[i]!.nz * s], C.petrol, 0.75); }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, { snow: 0.1 });
}
/** `offen`: wo ein Läufer liegen darf, zusätzlich zu Straße und Gleis */
export function läufer(site: Site, offen: (x: number, z: number) => boolean): void {
  // Wo sich zwei Läufer kreuzen, liegt jeder ein paar Millimeter anders hoch.
  for (const [lage, namen] of LÄUFER.entries()) for (const q of stücke(querschnitte(verlauf(namen), SCHRITT), STÜCK, offen)) {
    const n = q.length - 1, m: XZ = [q[n >> 1]!.x, q[n >> 1]!.z];
    const hoch = DICK + (lage % 3) * 0.004;
    band(site.g, q, hoch);
    site.near(...m, (g) => knit(g, SPALTEN, Math.round(n * 1.35), (u, v) => punkt(q, u * 2 - 1, v * n, hoch + 0.005), farbe, 'maschen', { snow: 0.1, lift: 0.05 }), { until: 75 });
  }
}
