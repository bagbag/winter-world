import { BufferGeometry, Float32BufferAttribute, type Object3D } from 'three';
import { smooth } from '../../../core/math.ts';
import type { Draw } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { punkt } from '../ort.ts';
import { RAD, STAND } from './masse.ts';

/* Was das Mühlrad beim Anstupsen herausschleudert: Blätter, und beim dritten Mal Papierflieger. */

/** Vier Sätze zu drei Blättern: So fliegen bei schnellem Tippen die alten zu Ende, während neue kommen. */
export const SÄTZE = 4, JE_TIPP = 3;
const [X, Z] = punkt(STAND.papiermuehle, RAD.x, RAD.z), Y = STAND.papiermuehle.y + RAD.y + RAD.r * 0.8, DRY = { snow: 0, glow: 0.12 };
const FARBEN = [0xf4efe4, 0xe9dcbc, 0x8fb4da] as const;
export const blatt = (i: number): Draw => (g) => {
  g.box(1.1, 0.03, 0.8, 0, 0, 0, FARBEN[i % 3]!, DRY);
  for (const z of [-0.22, 0, 0.22]) g.box(0.8, 0.045, 0.05, 0, -0.007, z, 0x3a5a86, DRY);
};
export const flieger = (i: number): Draw => (g) => {
  const farbe = [0xf4efe4, 0xef9fb0, 0x8fb4da][i]!;
  // Zwei Flügel und ein Kiel, Spitze nach +z, jede Fläche von beiden Seiten
  const p: number[] = [], drei = (a: V3, b: V3, c: V3): void => void p.push(...a, ...b, ...c, ...a, ...c, ...b);
  for (const x of [-1, 1]) drei([0, 0, 1.5], [0, 0, -1], [x * 0.95, 0.28, -1]);
  drei([0, 0, 1.5], [0, 0, -1], [0, -0.42, -1]);
  const form = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(p, 3));
  form.computeVertexNormals();
  g.add(form, 0, 0, 0, 1, 1, 1, farbe, DRY);
};
export function fliegt(o: Object3D, i: number, t: number, ruhig: boolean): void {
  const s = t - 0.08 - (i % JE_TIPP) * 0.16, dauer = 3.1;
  o.visible = s > 0 && s < dauer;
  if (!o.visible) return;
  const a = -0.9 + ((i * 0.618) % 1) * 1.9, v = 3.2 + (i % 4) * 0.6, brems = 1 - Math.exp(-s * 0.9);
  o.position.set(X + Math.sin(a) * v * brems * 1.3 + Math.sin(s * 3 + i) * 0.35, Y + 6.4 * brems - 3.1 * s, Z + 1.6 + Math.cos(a) * v * brems * 1.3);
  const k = ruhig ? 0.2 : 1;
  o.rotation.set(Math.sin(s * 3.1 + i) * 0.7 * k + 0.5, a + s * 1.4 * k, Math.sin(s * 2.3 + i * 2) * 0.8 * k);
  o.scale.setScalar(Math.min(1, s * 6, (dauer - s) * 3));
}
/** Steigt vor der Mühle auf, zieht eine Schleife und segelt davon */
export function segelt(o: Object3D, i: number, t: number): void {
  const s = t - 0.2 - i * 0.45, dauer = 4.6;
  o.visible = s > 0 && s < dauer;
  if (!o.visible) return;
  const ort = (u: number): [number, number, number] => { const k = u * 1.25 + i * 0.3; return [X + Math.sin(k) * (4 + i) + u * 1.4, Y + 3 * smooth(0, 1.6, u) + Math.sin(u * 2) * 0.7 - i * 0.7, Z + 2 + (1 - Math.cos(k)) * 3.4]; };
  const [x, y, z] = ort(s), [nx, ny, nz] = ort(s + 0.05);
  o.position.set(x, y, z);
  o.rotation.set(-Math.atan2(ny - y, Math.hypot(nx - x, nz - z)), Math.atan2(nx - x, nz - z), Math.sin(s * 2.4) * 0.35, 'YXZ');
  o.scale.setScalar(1.15 * Math.min(1, s * 5, (dauer - s) * 2.5));
}
