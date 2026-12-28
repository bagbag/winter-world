/** Der Saum der Decke: gerippte Wulst, liegende Fransen, Streichhölzer als Heringe. An Straße und Gleis hört er auf. */
import * as THREE from 'three';
import type { XZ } from '../../../core/path.ts';
import { heightAt } from '../../../world/layout.ts';
import { WOLLSAUM } from '../../../world/table/index.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Site } from '../../contract.ts';
import { frei } from '../../wegband.ts';
import { C } from '../../streichholzwald/kit.ts';
import { surface, yarn } from '../../wollweiden/schafweide/kit.ts';
import { along } from '../../wollweiden/schafweide/strick.ts';
import { maschen } from '../maschen.ts';
import type { V3 } from '../../model.ts';
import { ZUNGE } from './lage.ts';

const CREME = 0xeed6b6, WEIN = 0x7d2c39, ROT = 0xb4585f, SALBEI = 0x71896f, STAHL = 0xc3ccd2, MESSING = 0xd6a63f;
const RADIUS = 0.62, FRANSEN = [CREME, WEIN, CREME, SALBEI] as const;
type Punkt = ReturnType<typeof along>[number];

/** Die Nordkante bis zum Ring. Was dahinter liegt, gehört zur Naht am Harzmeer. */
const roh = WOLLSAUM.filter(([x, z]) => x < -149 && z < 101);
/** An der Ecke etwas gerundet, sonst klafft dort die Wulst. Die Farbkante bleibt darunter. */
const nord = [0, 1, 2, 3].reduce((l) => l.map((p, i): XZ => { const a = l[i - 1], b = l[i + 1]; return a && b ? [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4] : p; }), roh);
/** Zusammenhängende Stücke ohne Straße, Gleis und Strickplatz, je höchstens `stück` Punkte lang */
export function teile(schritt: number, stück = Infinity): Punkt[][] {
  const out: Punkt[][] = [];
  let l: Punkt[] = [];
  // Ein kurzer Rest kommt zum Stück davor, sonst bliebe der Saum dort kahl.
  const ab = (): void => { const vor = out.at(-1); if (l.length > 3) out.push(l); else if (l.length > 1 && vor?.at(-1) === l[0]) vor!.push(...l.slice(1)); };
  for (const p of along(nord, schritt, heightAt)) {
    const [x, , z] = p.p;
    if (!frei(x, z) || (x > ZUNGE.x0 + 0.3 && x < ZUNGE.x1 - 0.3)) { ab(); l = []; continue; }
    l.push(p);
    if (l.length > stück) { ab(); l = [p]; }
  }
  ab();
  return out;
}
/** Punkt neben dem Saum: `raus` in den Schnee, `längs` am Saum entlang */
const neben = ({ p, dx, dz }: Punkt, raus: number, längs = 0, hoch = 0): V3 => { const x = p[0] + dz * raus + dx * längs, z = p[2] - dx * raus + dz * längs; return [x, heightAt(x, z) + hoch, z]; };

/** Wulst mit Rippen, oben rund, unten im Schnee */
const wulst = (l: readonly Punkt[], t: number, v: number, dick: number): V3 => {
  const n = l.length - 1, i = Math.max(0, Math.min(n - 1, Math.floor(t))), a = l[i]!, b = l[i + 1]!, k = t - i, w = (v * 1.3 - 0.15) * Math.PI, raus = Math.cos(w) * dick;
  return [a.p[0] + (b.p[0] - a.p[0]) * k + a.dz * raus, a.p[1] + (b.p[1] - a.p[1]) * k + Math.sin(w) * dick * 0.82, a.p[2] + (b.p[2] - a.p[2]) * k - a.dx * raus];
};
/** Knopf, liegt flach. Den Faden bringt die Nähe. */
function knopf(g: Geo, color: number): void {
  g.cyl(1.35, 1.25, 0.22, 0, 0, 0, color, { snow: 0.15 }, 14);
  for (const s of [-1, 1]) g.beam([-0.42, 0.25, s * 0.42], [0.42, 0.25, -s * 0.42], 0.11, CREME, { snow: 0 });
}
/** Fern und nah dieselbe Farbe am selben Ort */
const fransenfarbe = ({ p }: Punkt): number => FRANSEN[Math.abs(Math.round((p[0] - p[2]) / 1.5)) % FRANSEN.length]!;
/** Drei Fäden je Franse, liegen auf dem Schnee. Punkte von der Wulst nach außen. */
const fäden = (q: Punkt, i: number): V3[][] => [-1, 0, 1].map((s) => [neben(q, 0.7, s * 0.1, 0.17), neben(q, 1.5, s * 0.3, 0.13), neben(q, 2.4 + ((i + s) % 3) * 0.12, s * 0.42 + (i % 2) * 0.12, 0.1)]);
/** Aus der Ferne flache Streifen, die Rundung kommt aus der Nähe dazu */
function fransen(g: Geo, l: readonly Punkt[]): void {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color();
  l.forEach((q, i) => {
    c.set(fransenfarbe(q));
    for (const f of fäden(q, i)) f.slice(1).forEach((b, k) => {
      const a = f[k]!, w = 0.075, seit = (p: V3, s: number): V3 => [p[0] + q.dx * w * s, p[1], p[2] + q.dz * w * s];
      for (const p of [seit(a, -1), seit(a, 1), seit(b, 1), seit(a, -1), seit(b, 1), seit(b, -1)]) pos.push(...p), nor.push(0, 1, 0), col.push(c.r, c.g, c.b);
    });
  });
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, { snow: 0.15 });
}
/** Sicherheitsnadel, liegt entlang x */
export function sicherheitsnadel(g: Geo): void {
  const o = { snow: 0.1, sides: 4 };
  yarn(g, [[2.6, 0.12, 0.62], [-2.3, 0.12, 0.62], [-3.1, 0.12, 0.5], [-3.3, 0.12, 0], [-3.1, 0.12, -0.5], [-2.3, 0.12, -0.6], [2.7, 0.12, -0.5]], 0.13, STAHL, { ...o, n: 15 });
  g.box(1.5, 0.42, 1.75, 3, -0.08, 0, MESSING, { snow: 0.15 });
}
export function saum(site: Site): void {
  const { g } = site;
  for (const l of teile(1.5)) fransen(g, l.slice(1, -1));
  for (const l of teile(2)) {
    const n = l.length - 1;
    for (const { p } of [l[0]!, l[n]!]) if (p[0] > -379) g.ball(RADIUS, ...p, CREME, { snow: 0.2 }, 8);
    surface(g, n, 3, (u, v) => wulst(l, u * n, v, RADIUS), CREME, { flip: true, snow: 0.2, tint: (i) => (i % 2 ? CREME : 0xc9a982) });
  }
  // Heringe: Streichhölzer, schräg in den Schnee gesteckt. Wer Wolle hütet, nimmt abgebrannte.
  const heringe = teile(9).flatMap((l) => l.slice(0, -1)).filter(({ p }) => Math.abs(p[0] - (ZUNGE.x0 + ZUNGE.x1) / 2) > 20);
  heringe.forEach((q, i) => {
    const a = neben(q, 1.6, 1, -0.4), b = neben(q, 3, 1.1, 2), c: V3 = [0, 1, 2].map((k) => b[k]! + (b[k]! - a[k]!) * 0.18) as unknown as V3;
    g.beam(a, b, 0.17, C.span, { snow: 0.1 }).beam(b, c, 0.24, i % 3 ? 0x2b2526 : C.kopf, { snow: 0.1 });
  });
  // An Straße und Gleis steckt je eine Nadel im Saum, davor schließt ein Knopf ab.
  const alle = teile(1.5);
  for (const [i, l] of alle.entries()) for (const ende of [0, 1] as const) {
    const q = ende ? l.at(-1)! : l[0]!, [x, y, z] = q.p;
    if (x < -379 || (Math.abs(x - (ZUNGE.x0 + ZUNGE.x1) / 2) < 14)) continue;
    const s = ende ? -1 : 1;
    if (x < -200) g.at(...neben(q, -1.9, s * 1.9, 0.12), 0, () => knopf(g, i % 2 ? 0xf0b93a : 0x2f6e72));
    // Die Nadel liegt gerade auf der Wulst, also auf deren höchster Stelle darunter.
    const ry = Math.atan2(-q.dz, q.dx) + 0.5 * s, u = x + q.dx * s * 6.2, v = z + q.dz * s * 6.2, auf = [-3.3, -1.6, 0, 1.6, 3.6].map((k) => heightAt(u + Math.cos(ry) * k, v - Math.sin(ry) * k));
    g.at(u, Math.max(...auf, y) + 0.5, v, ry, () => sicherheitsnadel(g));
  }
  // Nah: Maschen auf der Wulst, Fäden in den Fransen, Schlaufen um die Hölzer
  for (const l of teile(1.5, 26)) {
    const m = l[l.length >> 1]!, n = l.length - 1;
    site.near(m.p[0], m.p[2], (d) => {
      const at = (u: number, v: number): V3 => wulst(l, u * n, 0.94 - v * 0.88, RADIUS * 1.03);
      maschen(d, Math.round(n * 1.2), 2, at, (c) => (c % 4 < 2 ? CREME : 0xd8bd97), 0.17, [3, 3], { snow: 0.1 });
      l.slice(1, -1).forEach((q, i) => {
        const c = fransenfarbe(q);
        d.ball(0.24, ...neben(q, 0.8, 0, 0.2), c, { snow: 0.1 }, 4);
        for (const f of fäden(q, i)) yarn(d, f, 0.075, c, { n: 2, sides: 3 });
      });
    }, { until: 80 });
  }
  for (const q of heringe) site.near(q.p[0], q.p[2], (d) => yarn(d, [neben(q, 0.2, 0.6, 0.5), neben(q, 1.6, 0.8, 0.55), neben(q, 2.25, 1.1, 0.72), neben(q, 1.6, 1.35, 0.55), neben(q, 0.2, 1.5, 0.5)], 0.08, ROT, { n: 8, sides: 3 }), { until: 80 });
}
