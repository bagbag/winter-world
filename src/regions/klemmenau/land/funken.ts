import { clamp, smooth } from '../../../core/math.ts';
import { Path } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import { copperLines } from '../../../world/table/copper.ts';
import { forestAt } from '../../../world/table/forest.ts';
import { landRoads, ring } from '../../../world/table/index.ts';
import { Nearby } from '../../../world/table/network.ts';
import type { Block } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { EIGEN } from '../dienst.ts';
import { amDraht } from '../umspannwerk/index.ts';

/*
 * Der Strom, wie Kinder ihn sich denken: Funken rennen über die Kupferbahnen der Platine und springen in die Lötaugen,
 * Perlen laufen auf den Drähten zur Stadt und zur Siedlung. Fällt der Strom aus, ist alles weg.
 */
/** Ein Funkenstern, der einen gezackten Blitz hinter sich herzieht: je Glied Größe und Rückstand in Sekunden. Die Glieder schließen aneinander an, siehe `GLIED`. */
export const SCHWEIF = [[0.85, 0], [1, 0.08], [0.72, 0.25], [0.46, 0.38]] as const;
const TEMPO = 13, SPRUNG = 0.75, HOCH = 1.1;
/** Länge eines Blitzglieds der Größe 1: der Weg bis zum nächsten */
export const GLIED = 2.2;

const imWeg = (b: Block, x: number, z: number): boolean => {
  const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = x - b.x, dz = z - b.z;
  return b.solid && Math.abs(dx * c - dz * s) < b.w / 2 + DICK && Math.abs(dx * s + dz * c) < b.d / 2 + DICK;
};
/** Was einem Funken außer Straßen, Gleis und Wald im Weg steht. Einzelne Bäume und Pfosten sind Kreise. */
export type Hindernisse = { readonly blocks: readonly Block[]; readonly runde: readonly { readonly x: number; readonly z: number; readonly r: number }[] };
/** Eine Bahn und je Stützstelle, wie groß ein Funke dort ist. Vor jedem Hindernis taucht er in die Platine und kommt dahinter wieder heraus: Strom geht unter der Straße durch. */
export type Bahn = { readonly p: Path; readonly frei: readonly number[] };
export const DICK = 0.9, TAUCHT = 1.6;
const wege = new Nearby([ring, ...landRoads.map((r) => r.path)], 3.4), hit = { d: 0, path: 0, i: 0 };
export const gesperrt = (h: Hindernisse, x: number, z: number): boolean =>
  wege.find(x, z, hit) || forestAt(x, z) > 0.05 || h.blocks.some((b) => imWeg(b, x, z)) || h.runde.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + DICK);
/** Lange Bahnen, die überwiegend frei sind, die freiesten zuerst und nie zwei nebeneinander. Die erste Linie ist der Rahmen, er läuft durch fremdes Land. */
export function bahnen(h: Hindernisse): Bahn[] {
  const alle = copperLines.slice(1).map((l, i) => {
    const p = new Path(l), weit = Array.from(p.xs, (x, k) => (p.len > 24 && !gesperrt(h, x, p.zs[k]!) ? Infinity : 0));
    for (let k = 1; k < p.n; k++) weit[k] = Math.min(weit[k]!, weit[k - 1]! + p.step);
    for (let k = p.n - 2; k >= 0; k--) weit[k] = Math.min(weit[k]!, weit[k + 1]! + p.step);
    const frei = weit.map((d) => smooth(0, TAUCHT, d));
    return { i, p, frei, anteil: frei.filter((k) => k > 0.5).length / p.n };
  });
  const genommen = new Set<number>();
  for (const b of alle.filter((b) => b.anteil > 0.55).sort((a, b) => b.anteil - a.anteil)) if (!genommen.has(b.i - 1) && !genommen.has(b.i + 1)) genommen.add(b.i);
  return alle.filter((b) => genommen.has(b.i));
}
/** Größe eines Funkens am Weg `s` */
export const größe = ({ p, frei }: Bahn, s: number): number => {
  const f = clamp(s / p.step, 0, p.n - 1), i = Math.min(p.n - 2, Math.floor(f));
  return frei[i]! + (frei[i + 1]! - frei[i]!) * (f - i);
};
/** Lage auf der Bahn: Weg, Höhe über dem Boden und Größe. null: Er steckt gerade in der Leitung. Bei `ruhig` springt er nicht, er gleitet nur. */
export function funke(len: number, nr: number, t: number, ruhig = false): { readonly s: number; readonly hoch: number; readonly k: number } | null {
  const lauf = len / TEMPO, runde = lauf + 2 * SPRUNG + 1 + (nr % 3) * 0.7, u = (((t + nr * 2.7) % runde) + runde) % runde;
  if (u > lauf + 2 * SPRUNG) return null;
  const hoch = ruhig ? 0 : 1;
  // Heraus aus dem einen Lötauge, dicht über das Kupfer, am Ende ein Satz ins andere
  if (u < SPRUNG) return { s: 0, hoch: hoch * HOCH * 0.6 * Math.sin((u / SPRUNG) * Math.PI), k: smooth(0, 0.2, u) };
  if (u < SPRUNG + lauf) { const d = u - SPRUNG; return { s: d * TEMPO, hoch: 0, k: 1 }; }
  const d = (u - SPRUNG - lauf) / SPRUNG;
  return { s: len, hoch: hoch * HOCH * Math.sin(d * Math.PI), k: smooth(1, 0.8, d) };
}
/** Je Drahtweg: Perlen im gleichen Abstand, die hintereinander herlaufen */
export type Drahtweg = readonly (readonly [a: V3, b: V3, sag?: number])[];
export const PERLE = 0.42, ABSTAND = 8;
const DRAHTTEMPO = 9;
export const weglänge = (w: Drahtweg): number => w.reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[2] - a[2]), 0);
export function perle(w: Drahtweg, len: number, nr: number, anzahl: number, t: number): { readonly at: V3; readonly k: number } {
  const s = (((t * DRAHTTEMPO + (nr * len) / anzahl) % len) + len) % len;
  let rest = s;
  for (const [a, b, sag] of w) {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (rest <= l) return { at: amDraht(a, b, rest / l, sag), k: clamp(Math.min(s, len - s) / 1.5) };
    rest -= l;
  }
  return { at: w.at(-1)![1], k: 0 };
}
/** 0…1: so groß sind Funken und Perlen gerade */
export const stromstärke = (w: World): number => w.power.level[EIGEN]!;
