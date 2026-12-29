import * as THREE from 'three';
import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Draw } from '../../contract.ts';
import { FORMEN } from './masse.ts';

/* Eisschollen: gebrochene Platten mit blauer Wand und Schnee darauf. Radius 1, der Wasserspiegel liegt bei y = 0. */
/** Ecke im Umriss: Winkel und Abstand; `wand` und `schnee` rücken sie weiter oben ein wenig, damit nichts gedrechselt aussieht. */
type Ecke = { readonly a: number; readonly r: number; readonly wand: number; readonly schnee: number };
const RAND: readonly (readonly Ecke[])[] = Array.from({ length: FORMEN }, (_, f) => {
  const r = makeRng(71 + f * 13), n = 6 + (f % 3), grob = Array.from({ length: n }, (_, i) => ({ a: ((i + r.range(-0.3, 0.3)) / n) * TAU, r: r.range(0.8, 1.06) * (1 + 0.17 * Math.cos(2 * (i / n) * TAU + f)) }));
  // Jede Bruchkante bekommt eine kleine Zacke, mal hinein, mal hinaus.
  return grob.flatMap((p, i) => {
    const q = grob[(i + 1) % n]!, b = q.a + (i === n - 1 ? TAU : 0), t = r.range(0.35, 0.65), x = Math.sin(p.a) * p.r * (1 - t) + Math.sin(b) * q.r * t, z = Math.cos(p.a) * p.r * (1 - t) + Math.cos(b) * q.r * t;
    return [p, { a: p.a + (b - p.a) * t, r: Math.hypot(x, z) * r.range(0.96, 1.07) }].map((e) => ({ ...e, wand: r.range(-0.035, 0.035), schnee: r.range(-0.09, 0.05) }));
  });
});
/** Umriss einer Form am Wasser, gegen den Uhrzeigersinn von oben */
export const umriss = (form: number): readonly (readonly [x: number, z: number])[] => RAND[form]!.map(({ a, r }) => [Math.sin(a) * r, Math.cos(a) * r]);

type Ring = { readonly k: number; readonly y: number; readonly wand?: number; readonly schnee?: number };
/** Bänder zwischen Ringen, kantig oder weich; `deckel` schließt oben in dieser Höhe. */
function mantel(g: Geo, f: number, ringe: readonly Ring[], farbe: number, o: Opt & { weich?: boolean; deckel?: number } = {}): void {
  const e = RAND[f]!, n = e.length, m = ringe.length - 1, pos: number[] = [], idx: number[] = [];
  for (const { k, y, wand = 0, schnee = 0 } of ringe) for (const c of e) { const r = c.r * (k + c.wand * wand + c.schnee * schnee); pos.push(Math.sin(c.a) * r, y + c.wand * wand * 0.6, Math.cos(c.a) * r); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); idx.push(a, b, b + n, a, b + n, a + n); }
  if (o.deckel !== undefined) { pos.push(0, o.deckel, 0); for (let i = 0; i < n; i++) idx.push(m * n + i, m * n + ((i + 1) % n), pos.length / 3 - 1); }
  let b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setIndex(idx);
  if (!o.weich) b = b.toNonIndexed();
  b.computeVertexNormals();
  g.add(o.weich ? b.toNonIndexed() : b, 0, 0, 0, 1, 1, 1, farbe, { snow: 0, ...o });
}
/** Schaukelt als Ganzes. Unten reicht sie so tief, dass beim Kippen nie ihr Boden auftaucht. */
export const schollen: readonly Draw[] = RAND.map((_, f) => (g) => {
  mantel(g, f, [{ k: 0.98, y: -0.5 }, { k: 1.02, y: 0.09 }], 0x3f93a8);
  mantel(g, f, [{ k: 1.02, y: 0.09 }, { k: 0.98, y: 0.24, wand: 1 }, { k: 0.96, y: 0.4 }], 0x9fd3e0, { deckel: 0.4 });
  mantel(g, f, [{ k: 0.89, y: 0.39, schnee: 1 }, { k: 0.86, y: 0.5, schnee: 1 }, { k: 0.72, y: 0.6, schnee: 0.8 }], 0xf6f9fd, { weich: true, deckel: 0.66, stuff: 'schnee' });
});
