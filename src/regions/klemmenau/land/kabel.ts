import * as THREE from 'three';
import type { XZ } from '../../../core/path.ts';
import { heightAt, poi, walk } from '../../../world/layout.ts';
import { landRoads, ring } from '../../../world/table/index.ts';
import type { Geo } from '../../../view/geo.ts';
import { C } from '../umspannwerk/kit.ts';
import { KABEL, STECKER } from './lage.ts';

/** Fußwege als Flachbandkabel: sechs graue Adern, die erste rot. So flach, dass niemand darin einsinkt. */
const ADER = 0.3, ADERN = 6, HALB = (ADER * ADERN) / 2, DICK = 0.05, SCHRITT = 1.2, STÜCK = 10;
/** Vor Fahrbahn und Bohlen hört das Kabel auf. */
const FAHRBAHN = 2.75, GLEIS = 1.9;
const tone = [0xc0392e, 0xb9bfc4, 0xa6adb3, 0xb9bfc4, 0xa6adb3, 0xb9bfc4].map((c) => new THREE.Color(c)), rand = new THREE.Color(0x7f868c);

/** Verlauf über mehrere Wegpunkte, aus dem Wegenetz gelesen */
export function verlauf(namen: readonly string[]): XZ[] {
  const out: XZ[] = [];
  namen.slice(1).forEach((b, i) => {
    const a = namen[i]!, l = walk[poi[a]!]!.links.find((q) => q.to === poi[b]!);
    if (!l) throw new Error(`Klemmenau: kein Weg von ${a} nach ${b}`);
    out.push(...l.pts.slice(out.length ? 1 : 0));
  });
  // Vom Wegpunkt am Halt geht es ein Stück zurück. Dort wendet man, das Kabel nicht.
  return out.filter(([x, z], i) => { const a = out[i - 1], b = out[i + 1]; return !a || !b || (x - a[0]) * (b[0] - x) + (z - a[1]) * (b[1] - z) > -0.9 * Math.hypot(x - a[0], z - a[1]) * Math.hypot(b[0] - x, b[1] - z); });
}
const frei = (x: number, z: number): boolean => ring.nearest(x, z).d > GLEIS && landRoads.every((r) => r.path.nearest(x, z).d > FAHRBAHN);

type Quer = { readonly x: number; readonly z: number; readonly nx: number; readonly nz: number };
/** Querschnitte alle `SCHRITT`, an Ecken auf Gehrung */
function querschnitte(p: readonly XZ[]): Quer[] {
  const out: Quer[] = [], dir = p.slice(1).map(([x, z], i) => { const dx = x - p[i]![0], dz = z - p[i]![1], l = Math.hypot(dx, dz); return [dx / l, dz / l, l] as const; });
  dir.forEach(([dx, dz, l], i) => {
    const a = p[i]!, vor = dir[i - 1] ?? [dx, dz], k = 1 / Math.max(0.6, (1 + vor[0] * dx + vor[1] * dz) / 2), n = Math.max(1, Math.round(l / SCHRITT));
    out.push({ x: a[0], z: a[1], nx: (-(vor[1] + dz) / 2) * k, nz: ((vor[0] + dx) / 2) * k });
    for (let j = 1; j < n; j++) out.push({ x: a[0] + (dx * l * j) / n, z: a[1] + (dz * l * j) / n, nx: -dz, nz: dx });
  });
  const [dx, dz] = dir.at(-1)!, e = p.at(-1)!;
  out.push({ x: e[0], z: e[1], nx: -dz, nz: dx });
  return out;
}
type Punkt = readonly [number, number, number];
function band(g: Geo, q: readonly Quer[]): void {
  const m = q[q.length >> 1]!, pos: number[] = [], nor: number[] = [], col: number[] = [];
  const ecke = (s: Quer, k: number, tief = 0): Punkt => { const x = s.x + s.nx * k, z = s.z + s.nz * k; return [x - m.x, heightAt(x, z) + DICK - tief, z - m.z]; };
  const fläche = (a: Punkt, b: Punkt, c: Punkt, d: Punkt, n: Punkt, t: THREE.Color) => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); nor.push(...n); col.push(t.r, t.g, t.b); } };
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1]!, b = q[i]!;
    for (let k = 0; k < ADERN; k++) { const u = -HALB + k * ADER, v = u + ADER; fläche(ecke(a, u), ecke(a, v), ecke(b, v), ecke(b, u), [0, 1, 0], tone[k]!); }
    fläche(ecke(a, HALB), ecke(a, HALB, 0.3), ecke(b, HALB, 0.3), ecke(b, HALB), [a.nx, 0, a.nz], rand);
    fläche(ecke(a, -HALB), ecke(b, -HALB), ecke(b, -HALB, 0.3), ecke(a, -HALB, 0.3), [-a.nx, 0, -a.nz], tone[0]!);
  }
  const s = new THREE.BufferGeometry();
  s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  s.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  s.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(s, m.x, 0, m.z, 1, 1, 1, 0xffffff, { snow: 0.12 });
}
export function kabelwege(g: Geo): void {
  for (const namen of KABEL) {
    let teil: Quer[] = [];
    const ab = () => { if (teil.length > 1) band(g, teil); };
    for (const s of querschnitte(verlauf(namen))) {
      if (!frei(s.x, s.z)) { ab(); teil = []; continue; }
      teil.push(s);
      if (teil.length > STÜCK) { ab(); teil = [s]; }
    }
    ab();
  }
  for (const name of STECKER) {
    const { x, z } = walk[poi[name]!]!;
    g.box(2.3, 0.4, 2.3, x, heightAt(x, z) - 0.32, z, C.chip, { snow: 0.25 });
    for (const s of [-1, 1]) g.box(1.7, 0.02, 0.16, x, heightAt(x, z) + 0.08, z + s * 0.8, C.kupferHell, { snow: 0.1 });
  }
}
