/** Die Wand im Schnitt: Schnee, Gips, Zeitungspapier, Rahmenholz, dahinter Bretter und Altpapier. */
import * as THREE from 'three';
import { clamp, lerp, makeRng, noise2 } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Draw } from '../../contract.ts';
import { HUE, dot, patch, sheet } from '../kit.ts';
import { FACE, LIP, RAIL, RIB, SCHILD, SHELL, STÜCKE, type Bay, type Stück } from './masse.ts';

const GIPS = 0xf1ebdf, PAPIER = 0xd9d1bd, ALT = 0xbdb196, HOLZ = 0xd0a164, HOLZ2 = 0xb98a50, SOCKEL = -7.2;
/** Reste, aus denen der Erbauer die Felder geschlossen hat: Kistenbretter in alten Farben */
const BRETT = [0xd8b683, 0xc79c63, 0x93b3a4, 0xd9c49a, 0x8fa9bd, 0xc98d6b, 0xe0cfa8] as const;
let offen: THREE.BufferGeometry | null = null;
/** Quader ohne Rückseite und Boden: Hier steht alles an einer Wand, und es sind Hunderte. y ist die Unterkante. */
export function tafel(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: Parameters<Geo['add']>[8] = {}): void {
  if (!offen) {
    offen = new THREE.BoxGeometry(1, 1, 1);
    const i = offen.getIndex()!.array;
    // Reihenfolge der Flächen in three: +x, −x, +y, −y, +z, −z
    offen.setIndex([...i.slice(0, 18), ...i.slice(24, 30)]);
    offen = offen.toNonIndexed();
  }
  g.add(offen, x, y + h / 2, z, w, h, d, color, o);
}
export type Top = (x: number) => number;
/** Gerissene Kante: große Fetzen, darin kleine Zacken */
const riss = (x: number, seed: number): number => (noise2(x * 0.42 + seed, seed) - 0.5) * 1.1 + (noise2(x * 2.6 + seed, 3 + seed) - 0.5) * 0.36;
/** Schneerand: wie weit er vorsteht und wie tief er hängt */
const vor = (x: number): number => (noise2(x * 0.5, 4) - 0.5) * 0.42 + (noise2(x * 1.7, 9) - 0.5) * 0.18;
const tief = (x: number): number => 0.16 + Math.max(0, noise2(x * 0.38, 17) - 0.3) * 1.15 + noise2(x * 1.6, 5) * 0.16;

/** Bahn entlang der Kante. Alle 20 Einheiten ein eigenes Teil, damit die Kamera nur zeichnet, was sie sieht. */
function bahn(g: Geo, key: string, { x0, x1 }: Stück, dx: number, nv: number, at: (x: number, v: number) => readonly [number, number, number], color: number, o: Parameters<typeof sheet>[6]): void {
  const n = Math.ceil((x1 - x0) / 20);
  for (let i = 0; i < n; i++) {
    const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n);
    sheet(g, `kante/${key}${a}`, Math.max(1, Math.round((b - a) / dx)), nv, (u, v) => at(lerp(a, b, u), v), color, { flip: true, ...o });
  }
}
/** Überbrückt die Fuge zum Gelände, wölbt sich über die Kante und hängt vorn herab. */
function schnee(g: Geo, s: Stück, top: Top): void {
  const nv = s.fein ? 5 : 3;
  bahn(g, 'schnee', s, s.fein ? 1 : 1.5, nv, (x, v) => {
    const h = top(x), out = vor(x) + s.back, low = tief(x), hinten = Math.min(73.8, 74.4 + s.back);
    const P: readonly (readonly [number, number])[] = s.fein
      ? [[hinten, h - 0.1], [74.6, h + 0.03], [75.5, h + 0.1], [LIP - 0.2 + out, h + 0.05], [LIP + 0.02 + out, h - low * 0.4], [LIP - 0.06 + out, h - low]]
      : [[hinten, h - 0.1], [75.4 + s.back, h + 0.1], [LIP + out, h - low * 0.2], [LIP - 0.04 + out, h - low]];
    const [z, y] = P[Math.round(v * nv)]!;
    return [x, y, z];
  }, 0xe8eef6, { snow: 1, stuff: 'schnee' });
}
/** Lage aus Gips oder Papier, unten abgerissen */
function lage(g: Geo, s: Stück, key: string, top: Top, y0: number, y1: number, z: number, color: number, seed: number, rauh: number): void {
  bahn(g, key, s, s.fein ? 0.75 : 1.15, 1, (x, v) => [x, top(x) + (v < 0.5 ? y0 : y1 + riss(x, seed) * rauh), z + s.back + (v < 0.5 ? 0 : (noise2(x * 1.3, seed) - 0.3) * 0.1)], color,
    { snow: 0.2, stuff: 'putz', tint: (u, v) => 0.9 + 0.14 * noise2(u * 7 + seed, seed * 2 + v) });
}
/** Wo die Platte zum Hügel wird: Zeitungsstreifen in Kleister, Reihe über Reihe, jede deckt die untere */
function hügel(g: Geo, s: Stück, top: Top): void {
  let a = Infinity, b = -Infinity, hoch = 0;
  for (let x = s.x0; x <= s.x1; x += 0.5) if (top(x) > 0.9) { a = Math.min(a, x); b = Math.max(b, x); hoch = Math.max(hoch, top(x)); }
  if (hoch < 2) return;
  const teil: Stück = { ...s, x0: Math.max(s.x0, a - 1), x1: Math.min(s.x1, b + 1) }, H = 1.7;
  for (let k = 0; RAIL.y1 + k * H < hoch; k++) {
    const u = RAIL.y1 + k * H;
    bahn(g, `hügel${k}`, teil, 0.95, 1, (x, v) => {
      const deckel = top(x) - 0.3;
      const y = Math.min(deckel, v < 0.5 ? u + H : Math.max(RAIL.y1, u - 0.6 + riss(x, 40 + k) * 0.7));
      // Am Deckel ohne Versatz: Sonst lägen dort die Säume aller höheren Reihen aufeinander.
      return [x, y, SHELL + s.back - 0.12 + k * 0.004 + (v < 0.5 || y >= deckel ? 0 : 0.07)];
    }, [0xc9bfa5, 0xe9e2d0, 0xa99f86, 0xd6cdb8, 0xbab39f][k % 5]!, { snow: 0.2, stuff: 'putz', tint: (q) => 0.92 + 0.12 * noise2(q * 9, k) });
  }
}
let knäuel: THREE.BufferGeometry[] | null = null;
/** Zerknüllte Zeitung: Kugel mit Falten, flach schattiert */
function knüll(g: Geo, r: number, x: number, y: number, z: number, color: number, k: number, ry: number): void {
  knäuel ??= [0, 1, 2].map((s) => {
    const b = new THREE.IcosahedronGeometry(1, 1), p = b.getAttribute('position') as THREE.BufferAttribute, rng = makeRng(700 + s), zug = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      // Gleiche Ecke, gleicher Zug: Spitzen und Kniffe statt runder Steine
      const v = [p.getX(i), p.getY(i), p.getZ(i)], k = v.map((q) => q.toFixed(2)).join(), f = zug.get(k) ?? rng.range(0.55, 1.2);
      zug.set(k, f);
      p.setXYZ(i, v[0]! * f, v[1]! * f, v[2]! * f);
    }
    b.computeVertexNormals();
    return b;
  });
  g.add(knäuel[k % 3]!, x, y, z, r, r, r, color, { ry, rx: k * 1.3, snow: 0.1 });
}
/** Papier füllt eine Fläche in versetzten Reihen. `z` ist die Vorderseite. */
export function füllung(g: Geo, x0: number, x1: number, y0: number, y1: number, z: number, seed: number, r = 0.85): void {
  const rng = makeRng(seed), rows = Math.max(1, Math.round((y1 - y0) / (r * 1.45)));
  for (let j = 0; j < rows; j++) for (let x = x0 + r * (j % 2 ? 0.9 : 0.4); x < x1; x += r * 1.65)
    knüll(g, r * rng.range(0.92, 1.2), clamp(x, x0 + r * 0.6, x1 - r * 0.6), y0 + ((j + 0.5) / rows) * (y1 - y0), z - r * 0.72, rng.pick([0xf2ecdd, 0xe6dfcd, PAPIER, 0xefe9da]), rng.int(3), rng() * 6);
}
const HÖHE = RAIL.y0 - SOCKEL;
type Pack = { readonly x: number; readonly y: number; readonly z: number; readonly w: number; readonly h: number; readonly ry: number; readonly rz: number; readonly color: number; readonly art: 'bündel' | 'titel' | 'karton' };
/** Altpapier, wie man es in den Keller stellt: verschieden hohe Stapel, schief, mit Lücken, dazwischen ein Karton oder eine Titelseite */
function stapel({ x0, x1 }: Bay, seed: number): readonly Pack[] {
  const rng = makeRng(seed), out: Pack[] = [];
  let vorher = 0;
  for (let x = x0 + 0.35; x < x1 - 1; ) {
    const w = Math.min(rng.range(1.25, 1.95), x1 - 0.3 - x), karton = rng() < 0.16;
    // Nachbarn sind nie gleich hoch.
    let voll = rng.range(-4.7, RAIL.y0 - 0.12);
    if (Math.abs(voll - vorher) < 0.45) voll += voll > -3.4 ? -0.8 : 0.8;
    vorher = voll;
    let schief = 0;
    for (let y = -5.7; y < voll - 0.25; ) {
      const h = Math.min(karton ? rng.range(1, 1.5) : rng.range(0.5, 1.15), voll - y);
      schief += rng.range(-0.05, 0.05);
      out.push({ x: x + w / 2 + rng.range(-0.1, 0.1) + schief * 2, y, z: FACE - 0.5 + rng.range(-0.1, 0.16), w: w - rng.range(0.08, 0.3), h: h - 0.03, ry: rng.range(-0.16, 0.16), rz: clamp(schief, -0.07, 0.07), color: karton ? rng.pick([HUE.card, 0xc99a63]) : rng.pick([0xe3dbc7, PAPIER, 0xc9c6bc, 0xddd0b2, 0xece5d5, ALT]), art: karton ? 'karton' : h > 0.85 && rng() < 0.5 ? 'titel' : 'bündel' });
      y += h;
    }
    x += w + (rng() < 0.3 ? rng.range(0.3, 0.75) : 0.03);
  }
  return out;
}
const packen = (g: Geo, b: Bay, seed: number): void => stapel(b, seed).forEach((p) => tafel(g, p.w, p.h, 0.82, p.x, p.y, p.z, p.color, { ry: p.ry, rz: p.rz, snow: 0.3 }));
/** Aus der Nähe: Bögen, rotes Band, Klebestreifen, Titelseiten */
function bedrucken(g: Geo, b: Bay, seed: number): void {
  const rng = makeRng(seed + 7);
  for (const { x, y, z, w, h, ry, rz, art } of stapel(b, seed)) g.at(x, y + h / 2, z, ry, () => {
    const v = 0.415, auf = (pw: number, ph: number, px: number, py: number, c: number, dz = 0) => patch(g, pw, ph, px * Math.cos(rz) - py * Math.sin(rz), px * Math.sin(rz) + py * Math.cos(rz), v + dz, c, { rz });
    if (art === 'karton') { auf(w, 0.14, 0, h * 0.18, 0xe6d3a4, 0.004); auf(0.3, 0.22, w * 0.25, -h * 0.22, 0xe9dfc8, 0.007); return; }
    if (art === 'titel') {
      auf(w - 0.08, h - 0.08, 0, 0, 0xf0eadb, 0.002);
      auf(w * 0.72, 0.11, 0, h / 2 - 0.16, 0x2c2a28, 0.006);
      auf(w * 0.4, h * 0.36, -w * 0.18, -0.02, rng.pick([0x8b8a86, 0x9aa7ab, 0xa7907c]), 0.006);
      for (let i = 0; i < 4; i++) auf(w * 0.3, 0.03, w * 0.25, h * 0.14 - i * 0.09, 0x6a665d, 0.006);
      return;
    }
    for (let q = -h / 2 + 0.13; q < h / 2 - 0.05; q += rng.range(0.1, 0.19)) auf(w - 0.02, 0.022, 0, q, rng.pick([0xa59c88, 0x8f8776, 0xf4eee0]), 0.003);
    auf(0.1, h, -w * rng.range(-0.25, 0.25), 0, rng() < 0.7 ? HUE.band : 0x3f6f9c, 0.008);
  });
}
function bretter(g: Geo, { x0, x1 }: Bay, seed: number, back = 0, breit = 1.7): void {
  const rng = makeRng(seed);
  for (let x = x0 + 0.2; x < x1 - 0.3; ) {
    let w = rng.range(0.9, breit);
    if (x1 - 0.2 - x - w < 0.6) w = x1 - 0.2 - x;
    tafel(g, w - 0.05, HÖHE + 0.3, 0.16, x + w / 2, SOCKEL, FACE + back - 0.08 + rng() * 0.07, rng.pick(BRETT), { stuff: 'holz', snow: 0.2 });
    x += w;
  }
}
/** Gedruckte Zeilen auf dem Papierrand */
function zeilen(g: Geo, x: number, y: number, z: number, w: number): void {
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) patch(g, w * (i === 3 ? 0.6 : 1), 0.035, x + k * (w + 0.18) - (i === 3 ? w * 0.2 : 0), y - i * 0.085, z, 0x5b574e);
}
/** Eiszapfen am Schneerand, in Gruppen. Große gehören zum Umriss, kleine kommen aus der Nähe dazu. */
function zapfen(g: Geo, s: Stück, top: Top, small: boolean): void {
  const rng = makeRng((small ? 502 : 501) + Math.round(s.x0)), sparsam = s.fein ? 1 : 1.6;
  for (let x = s.x0 + 0.3; x < s.x1; x += (small ? rng.range(0.25, 0.7) : rng.range(0.7, 2.2)) * sparsam) {
    const dense = noise2(x * 0.22, 63);
    if (dense < 0.45) continue;
    const l = (small ? rng.range(0.12, 0.34) : rng.range(0.45, 1.05)) * (0.5 + dense);
    // Über dem Schild der Nachbarin bricht Dübel sie ab, damit man es lesen kann.
    if (Math.abs(x - SCHILD[0]) < 1.5) continue;
    g.cone(small ? 0.035 : 0.085, l, x, top(x) - tief(x) - l + 0.06, LIP + s.back - 0.12 + vor(x), 0xd3ebf6, { rx: Math.PI, snow: 0 }, 4);
  }
}
/** Stirnseite an einem Ende, neben dem die Wand zurückspringt. Ohne sie schaut man durch die Stufe ins Zimmer. */
function stirn(g: Geo, x: number, seite: 1 | -1, zurück: number, top: Top): void {
  const h = top(x), schnee = h - tief(x), mitte = x - seite * 0.08;
  const teil = (y0: number, y1: number, z: number, color: number, stuff: 'holz' | 'putz' | 'schnee') => tafel(g, 0.12, y1 - y0, z - 74.2 - zurück, mitte, y0, (z + 74.2 + zurück) / 2, color, { stuff, snow: 0.2 });
  teil(SOCKEL, RAIL.y1, FACE + 0.2, HOLZ2, 'holz');
  teil(RAIL.y1, schnee, SHELL - 0.1, GIPS, 'putz');
  teil(schnee, h - 0.02, LIP + vor(x) - 0.06, 0xe8eef6, 'schnee');
}
const HOHL: ReadonlySet<Bay['kind']> = new Set(['nest', 'rad', 'lager']);

function fern(g: Geo, s: Stück, nr: number, top: Top): void {
  const { back } = s, kai = back !== 0;
  schnee(g, s, top);
  lage(g, s, 'gips', top, -0.1, -0.62, SHELL, GIPS, 3, 0.55);
  if (s.fein) lage(g, s, 'papier', top, -0.3, -1.12, SHELL - 0.05, PAPIER, 11, 0.75);
  lage(g, s, 'alt', top, s.fein ? -0.7 : -0.3, -1.9, SHELL - 0.09, s.fein ? ALT : PAPIER, 23, 0.5);
  hügel(g, s, top);
  s.bays.forEach((b, i) => {
    const c = (b.x0 + b.x1) / 2, w = b.x1 - b.x0, seed = 40 + nr * 20 + i;
    tafel(g, w, RAIL.y1 - RAIL.y0, 0.42, c, RAIL.y0, RIB + back - 0.24, i % 2 ? HOLZ : 0xc6965a, { stuff: 'holz', snow: 0.5 });
    // Rücken, damit man zwischen den Resten nicht durch den Tisch schaut
    if (!HOHL.has(b.kind)) patch(g, w, HÖHE + 1, c, SOCKEL + (HÖHE + 1) / 2, 75.25 + back, 0x6b5236);
    if (b.kind === 'bretter' || b.kind === 'stecker' || b.kind === 'loch') bretter(g, b, seed, back, s.fein ? 1.7 : 2.3);
    if (b.kind === 'papier') packen(g, b, seed);
    if (kai) tafel(g, w, 0.5, 0.45, c, -5.86, 74.85, HOLZ2, { stuff: 'holz', snow: 0.5 });
    else tafel(g, w, 0.62, 0.5, c, -6.3, FACE + 0.35, HOLZ2, { stuff: 'holz', snow: 0.8 });
  });
  for (const x of [...s.bays.map((b) => b.x0), s.x1]) tafel(g, 0.5, RAIL.y1 - SOCKEL + 0.005, 0.5, clamp(x, s.x0 + 0.245, s.x1 - 0.245), SOCKEL, RIB + back - 0.2, HOLZ, { stuff: 'holz', snow: 0.3 });
  // Eis am Fuß, wo Harz und Holz sich berühren
  if (!kai) bahn(g, 'eis', s, s.fein ? 1 : 1.5, s.fein ? 2 : 1, (x, v) => {
    const w = 0.5 + noise2(x * 0.45, 31) * 1.5 + noise2(x * 1.9, 8) * 0.4;
    return v < 0.1 ? [x, -5.78, FACE] : v < 0.9 ? [x, -5.9, FACE + w * 0.75] : [x, -6.05, FACE + w];
  }, 0xd5e8f0, { snow: 0.7 });
  for (const n of STÜCKE) if (n.back < back) {
    if (n.x0 === s.x1) stirn(g, s.x1, 1, n.back, top);
    if (n.x1 === s.x0) stirn(g, s.x0, -1, n.back, top);
  }
  zapfen(g, s, top, false);
}
function nah(g: Geo, s: Stück, nr: number, top: Top): void {
  const rng = makeRng(77 + nr), { back } = s;
  zapfen(g, s, top, true);
  s.bays.forEach((b, i) => {
    if (b.kind === 'bretter') for (const y of [-5.1, -2.5]) for (let x = b.x0 + 0.6; x < b.x1 - 0.4; x += 0.75) dot(g, 0.05, x, y + rng() * 0.05, FACE + back + 0.076, 0x6f777c);
    if (b.kind === 'papier') bedrucken(g, b, 40 + nr * 20 + i);
    // Schrauben im Rahmenholz, Knaggen unter der Platte
    for (const x of [b.x0 + 0.5, b.x1 - 0.5]) g.beam([x, (RAIL.y0 + RAIL.y1) / 2, RIB + back - 0.1], [x, (RAIL.y0 + RAIL.y1) / 2, RIB + back + 0.01], 0.11, HUE.brass, { snow: 0 });
    if (!back) for (const [x, q] of [[b.x0, 1], [b.x1, -1]] as const) g.beam([x + q * 0.14, RAIL.y0 - 0.95, RIB - 0.12], [x + q * 0.95, RAIL.y0 - 0.05, RIB - 0.12], 0.1, HOLZ2, { stuff: 'holz', snow: 0.4 });
    if (i % 3 === 0) zeilen(g, b.x0 + 1.6, top(b.x0 + 1.6) - 1.05, SHELL + back + 0.05, rng.range(1.2, 1.7));
  });
}
/** Alle Stücke der Kante, jedes mit seinem Nahdetail */
export const wand = (top: Top): readonly { readonly x: number; readonly fern: Draw; readonly nah: Draw }[] =>
  STÜCKE.map((s, i) => ({ x: (s.x0 + s.x1) / 2, fern: (g: Geo) => fern(g, s, i, top), nah: (g: Geo) => nah(g, s, i, top) }));
