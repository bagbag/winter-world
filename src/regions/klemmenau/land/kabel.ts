import * as THREE from 'three';
import { heightAt, poi, walk } from '../../../world/layout.ts';
import type { Geo } from '../../../view/geo.ts';
import { querschnitte, stücke, verlauf, type Quer } from '../../wegband.ts';
import { C } from '../umspannwerk/kit.ts';
import { KABEL, STECKER } from './lage.ts';

/** Fußwege als Flachbandkabel: sechs graue Adern, die erste rot. So flach, dass niemand darin einsinkt. */
const ADER = 0.3, ADERN = 6, HALB = (ADER * ADERN) / 2, DICK = 0.05, SCHRITT = 1.2, STÜCK = 10;
const tone = [0xc0392e, 0xb9bfc4, 0xa6adb3, 0xb9bfc4, 0xa6adb3, 0xb9bfc4].map((c) => new THREE.Color(c)), rand = new THREE.Color(0x7f868c);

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
  for (const namen of KABEL) for (const q of stücke(querschnitte(verlauf(namen), SCHRITT), STÜCK)) band(g, q);
  for (const name of STECKER) {
    const { x, z } = walk[poi[name]!]!;
    g.box(2.3, 0.4, 2.3, x, heightAt(x, z) - 0.32, z, C.chip, { snow: 0.25 });
    for (const s of [-1, 1]) g.box(1.7, 0.02, 0.16, x, heightAt(x, z) + 0.08, z + s * 0.8, C.kupferHell, { snow: 0.1 });
  }
}
