import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import { pose, type Path } from '../../../core/path.ts';
import { CABLE_LEN, ropeAt } from '../../../sim/cableway.ts';
import { bake, Geo } from '../../../view/geo.ts';
import { lookOf, type Look } from '../../../view/houses/look.ts';
import { TOWN } from '../../../view/houses/town.ts';
import type { plantTrees } from '../../../view/nature.ts';
import { BRIDGE, TOWN_X, TOWN_Z, LAKE, MARKET, PEAK, SNOWMAN, TREE, TWEEZERS, heightAt, houseOf, houses, lakeDist, railMain, railTown, river, roads, skiPath, stalls, tunnels, zebras, type House } from '../../../world/layout.ts';
import type { V3 } from '../../model.ts';
import { LANE, island } from '../see/ice.ts';
import { C, DRY, bogen, haut, mal } from './kit.ts';
import { STROM } from './masse.ts';

/*
 * Die Stadt noch einmal, gezeichnet in den Maßen der Stadt und aus denselben Plänen. Wer sie aufstellt, gibt den Maßstab an.
 * Kleines ist etwas zu groß, wie auf jeder Anlage: Was unter einem Bildpunkt läge, sähe sonst niemand.
 */
const SCHNEE = 0xe6edf6, WARM = 0xffc46a;
/** Farben wie am großen Haus. Hof und Nachbarn entscheiden nur über Kleinteile, die hier niemand sieht. */
const farben = (h: House): Look => ({ ...lookOf(h, { ground: () => 0, use: () => 'frei' }), ...TOWN[h.id] });
/** Nur was auf der Anlage Platz hat. `houses` und der Verkehr reichen über den ganzen Tisch. */
export const aufAnlage = (x: number, z: number): boolean => Math.abs(x) <= TOWN_X && Math.abs(z) <= TOWN_Z;
export const stadthaeuser = houses.filter((h) => aufAnlage(h.x, h.z));
const imTunnel = (s: number): boolean => tunnels.some(([a, b]) => s > a + 2 && s < b - 2);

const T = new THREE.Color();
function boden(x: number, z: number): THREE.Color {
  const steil = Math.hypot(heightAt(x + 1.5, z) - heightAt(x - 1.5, z), heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) / 3;
  T.set(SCHNEE);
  return steil > 0.75 ? T.lerp(FELS, Math.min(1, (steil - 0.75) * 1.6)) : T;
}
/** Auch der Schnee ist hier gegossen und gestrichen. */
const GIPS = { snow: 0, stuff: 'putz' } as const;
const FELS = new THREE.Color(0x77737a);
export function gelaende(g: Geo): void {
  const at = (u: number, v: number): V3 => {
    const x = (u * 2 - 1) * TOWN_X, z = (v * 2 - 1) * TOWN_Z;
    return [x, Math.max(-0.4, heightAt(x, z)), z];
  };
  g.add(haut(104, 65, at, (_, __, p) => boden(p[0], p[2])), 0, 0, 0, 1, 1, 1, 0xffffff, GIPS);
  // Schnittkante: Gips und Drahtgitter bis hinab auf die Platte
  for (const [n, p] of [[60, (u: number) => at(u, 1)], [60, (u: number) => at(1 - u, 0)], [38, (u: number) => at(1, 1 - u)], [38, (u: number) => at(0, u)]] as const)
    g.add(haut(n, 1, (u, v) => { const q = p(u); return [q[0], v ? -4 : q[1], q[2]]; }), 0, 0, 0, 1, 1, 1, 0xb9a88c, GIPS);
}

/** Band entlang eines Wegs, dicht über dem Gelände */
function band(g: Geo, p: Path, w: number, hoch: number, color: number, o: { off?: number; weg?: (s: number) => boolean } = {}): void {
  const q = pose(), n = Math.ceil(p.len / 2.2), off = o.off ?? 0;
  let von = 0;
  const zug = (a: number, b: number): void => {
    if (b - a < 1) return;
    g.add(haut(1, b - a, (u, v) => {
      const s = Math.min(p.len - 0.01, ((a + v * (b - a)) / n) * p.len);
      p.at(s, q, off + (0.5 - u) * w);
      const x = q.x, z = q.z;
      p.at(s, q, off);
      return [x, Math.max(heightAt(q.x, q.z), heightAt(x, z)) + hoch, z];
    }), 0, 0, 0, 1, 1, 1, color, DRY);
  };
  for (let i = 0; i <= n; i++) if (i === n || o.weg?.((i / n) * p.len)) {
    zug(von, i);
    von = i + 1;
  }
}
export function wege(g: Geo): void {
  band(g, river, 3.4, 0.25, 0x86bfd6);
  // Der See wie der große: das Ufer, wo sich das Eis ins Gelände legt, die gefegte Bahn zwischen zwei Schneewällen und die Schneeinsel
  const ring = (r: (a: number) => number, bis: (a: number) => number, y: number, color: number): void => void g.add(haut(72, 1, (u, v) => {
    const a = u * TAU, k = v ? bis(a) : r(a);
    return [LAKE.x + Math.cos(a) * LAKE.rx * k, y, LAKE.z + Math.sin(a) * LAKE.rz * k];
  }), 0, 0, 0, 1, 1, 1, color, DRY);
  const ufer = (a: number): number => {
    let r = 0.7;
    while (r < 1.3 && heightAt(LAKE.x + Math.cos(a) * LAKE.rx * r, LAKE.z + Math.sin(a) * LAKE.rz * r) < LAKE.y) r += 0.005;
    return r;
  };
  ring(ufer, () => 0, 0.22, 0x7fbdd8);
  ring(() => LANE.outer + 0.035, () => LANE.outer, 0.4, SCHNEE);
  ring(island, () => 0, 0.4, SCHNEE);
  // Die Eisläufer auf ihren Bahnen, dieselben wie in sim/town.ts
  mal(6, (i) => { const m = 0.3 + i * 0.078, a = i * 2.4; g.ball(0.42, LAKE.x + Math.cos(a) * LAKE.rx * m, 0.75, LAKE.z + Math.sin(a) * LAKE.rz * m, [C.rot, C.senf, C.blau, C.grün][i % 4]!, { snow: 0, sy: 1.7 }, 6); });
  band(g, skiPath, 5.4, 0.3, 0xb9d3ea);
  for (const r of roads) band(g, r.path, 5, r.loop ? 0.34 : 0.3, 0x5d6069);
  for (const z of zebras) if (aufAnlage(z.x, z.z)) g.at(z.x, heightAt(z.x, z.z), z.z, -Math.atan2(z.dz, z.dx), () => { for (let k = -2; k <= 2; k++) g.box(1.44, 0.04, 0.48, 0, 0.36, k * 0.9, 0xd9dde2, DRY); });
  for (const [p, weg] of [[railMain, imTunnel], [railTown, () => false]] as const) {
    band(g, p, 2.9, 0.42, 0x6a5342, { weg });
    for (const s of [-1, 1]) band(g, p, 0.3, 0.6, 0xc3cbd2, { off: s * 0.8, weg });
  }
  // Brücke über den Bach, sie schließt die Lücke zwischen zwei Straßen
  g.box(BRIDGE.x1 - BRIDGE.x0 + 2, 0.5, 5.2, (BRIDGE.x0 + BRIDGE.x1) / 2, 0.15, BRIDGE.z, 0x5d6069, DRY);
  for (const s of [-1, 1]) g.box(BRIDGE.x1 - BRIDGE.x0 + 1, 1.3, 0.5, (BRIDGE.x0 + BRIDGE.x1) / 2, 0.2, BRIDGE.z + s * 2.7, 0xa59d92, DRY);
  // Marktplatz
  g.box(22, 0.3, 13.4, -12, 0.05, 5, 0x9c9285, { snow: 0, stuff: 'stein' });
}

/** Eine Tanne aus fünf Flächen: Hunderte davon sollen fast nichts kosten. */
const tanne = new THREE.ConeGeometry(1, 1, 5, 1, true).toNonIndexed();
export function wald(g: Geo, baeume: ReturnType<typeof plantTrees>): void {
  baeume.forEach((t, i) => {
    if (t.kind === 2) return void (i % 2 && g.ball(1.1 * t.s, t.x, heightAt(t.x, t.z) + 2.4 * t.s, t.z, 0x8a7560, DRY, 5).cyl(0.2, 0.3, 2.4 * t.s, t.x, heightAt(t.x, t.z), t.z, 0x5e4632, DRY, 4));
    const h = 4.6 * t.s, y = heightAt(t.x, t.z);
    g.add(tanne, t.x, y + h / 2, t.z, 1.45 * t.s, h, 1.45 * t.s, [0x2c5b3a, 0x35694a, 0x244c33][i % 3]!, { snow: 0, ry: i });
  });
}

function satteldach(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, ry: number, color: number): void {
  g.roof(w + 0.7, h, d + 1, x, y, z, color, { snow: 0, ry });
  // Schneedecke, unten bleibt ein Streifen Dach frei
  g.roof(w + 0.9, h * 0.8, (d + 1) * 0.8, x, y + h * 0.23 + 0.3, z, SCHNEE, { snow: 0, ry });
}
export function haeuser(g: Geo): void {
  for (const h of stadthaeuser) {
    if (h.role === 'club') continue;
    const { wall, roofC } = farben(h), chalet = h.role === 'chalet', w = chalet ? h.w * 0.84 : h.w, top = h.floors * (chalet ? 1.65 : 2) + 0.45, quer = h.gable ? w : h.d, lang = h.gable ? h.d : w;
    g.box(w, top + 0.4, h.d, h.x, h.y - 0.4, h.z, wall, { ...DRY, ry: h.ry });
    satteldach(g, lang, Math.min(4.2, quer * 0.55), quer, h.x, h.y + top, h.z, h.ry + (h.gable ? Math.PI / 2 : 0), roofC);
  }
}
/** Was jeder sofort wiedererkennt. Lichter tragen Stromviertel, sie gehen mit den großen an und aus. */
export function wahrzeichen(g: Geo): void {
  const licht = (x: number, y: number, z: number, r: number, color: number, q: number, glow = 2.6) => g.ball(r, x, y, z, color, { snow: 0, glow, q }, 6);
  // Marktbaum mit Stern und Ketten
  const [tx, tz] = TREE;
  g.cyl(2.2, 2.2, 0.6, tx, 0, tz, 0x8a6a4a, DRY, 10);
  for (const [r, y, h] of [[3.5, 1.2, 4.6], [2.8, 3.8, 4.2], [2, 6.4, 3.8], [1.2, 8.8, 3]] as const) g.cone(r, h, tx, y, tz, 0x2c6640, DRY, 10);
  mal(34, (i) => { const u = i / 34, a = i * 2.4, r = 3.3 * (1 - u) + 0.35; licht(tx + Math.cos(a) * r, 1.7 + u * 8.6, tz + Math.sin(a) * r, 0.3, [WARM, 0xff7a5a, 0x9ad0ff][i % 3]!, 2, 3); });
  licht(tx, 12.2, tz, 0.95, 0xffe08a, 2, 3.4);
  stalls.forEach((s, i) => g.at(s.x, 0, s.z, s.ry, () => {
    g.box(3.2, 2, 2.2, 0, 0.2, 0, [0x8a4a32, 0x35506b, 0x5b7a4a, 0x7a5236][i % 4]!, DRY).box(2.6, 0.9, 0.2, 0, 1, 1.1, WARM, { snow: 0, glow: 2.2, q: 2 });
    g.roof(3.9, 1.4, 3.1, 0, 2.2, 0, i % 2 ? C.rot : SCHNEE, DRY);
  }));
  const { carousel: K, pyramid: P } = MARKET;
  g.cyl(2.2, 2.2, 0.5, K.x, 0.2, K.z, C.creme, DRY, 12).cyl(0.4, 0.4, 2.4, K.x, 0.4, K.z, C.messing, DRY, 6).cone(2.6, 1.7, K.x, 2.7, K.z, C.rot, DRY, 12);
  g.cone(1.6, 4.6, P.x, 0.2, P.z, C.holzHell, DRY, 6);
  // Kirche
  g.box(7.3, 6.3, 11, -22, 0, -23.2, 0xdccdb0, { snow: 0, stuff: 'putz' });
  satteldach(g, 11, 5, 7.3, -22, 6.2, -23.2, Math.PI / 2, 0x4b5361);
  g.cyl(2.6, 2.6, 5.7, -22, 0, -28.6, 0xdccdb0, DRY, 9).cone(3, 3.4, -22, 5.7, -28.6, 0x558a79, DRY, 9);
  g.box(4.2, 11.8, 4.2, -22, 0, -15.8, 0xe4d7bb, DRY).cyl(0.1, 3, 7.4, -22, 11.8, -15.8, 0x558a79, { snow: 0, ry: TAU / 8 }, 4);
  for (const [x, z, ry] of [[0, 2.15, 0], [2.15, 0, 1], [-2.15, 0, 1]] as const) g.cyl(1.35, 1.35, 0.2, -22 + x, 9.2, -15.8 + z, 0xfff3d0, { snow: 0, glow: 1.8, q: 0, ...(ry ? { rz: TAU / 4 } : { rx: TAU / 4 }) }, 12);
  g.box(1.4, 2.4, 0.2, -22, 0, -13.65, C.rot, DRY);
  mal(3, (i) => { for (const s of [-1, 1]) g.box(0.2, 3, 1.1, -22 + s * 3.68, 1.8, -20.4 - i * 2.8, 0xffb35a, { snow: 0, glow: 2, q: 0 }); });
  // Bahnhof: Flügel, Halle mit Bogen, Glasdach am Gleis
  g.box(16.3, 3.1, 3.6, -12.28, 0, 41.68, 0xa65a42, DRY);
  satteldach(g, 16.3, 1.7, 3.6, -12.28, 3.1, 41.68, 0, 0x4a535d);
  g.box(7, 4.7, 4.4, -12, 0, 41.68, 0xe8d8b0, DRY).cyl(3.5, 3.5, 4.6, -12, 2.4, 41.68, 0x3f6b5a, { snow: 0, rx: TAU / 4 }, 24);
  for (const s of [-1, 1]) {
    g.add(new THREE.ShapeGeometry(new THREE.Shape(bogen(2.85, 0, Math.PI, 14).map(([x, y]) => new THREE.Vector2(x, y)))).toNonIndexed(), -12, 4.75, 41.68 + s * 2.42, 1, 1, 1, WARM, { snow: 0, glow: 2, q: 2, ry: s > 0 ? 0 : Math.PI });
    g.box(5.4, 2.4, 0.2, -12, 0.6, 41.68 + s * 2.26, WARM, { snow: 0, glow: 1.4, q: 2 });
  }
  g.box(33, 0.35, 3, -12, 3, 45.1, 0x6fa394, DRY).box(33, 0.8, 2.6, -12, 0, 45.1, 0xa59d92, DRY);
  mal(8, (i) => g.cyl(0.2, 0.2, 2.4, -26.5 + i * 4.15, 0.8, 45.6, 0x2f4d3f, DRY, 5));
  g.box(28, 1, 2.7, -14, 0, 55.3, 0x9a8a72, DRY).box(7.2, 3.2, 4.2, 12, 0, 56.3, 0x9b4a38, DRY).box(4, 3.8, 4.2, 6.4, 0, 56.3, 0xc79a4a, DRY).box(2.8, 5.7, 2.6, -19.2, 0, 55.7, 0x8a5a38, DRY);
  g.roof(7.9, 2, 4.9, 12, 3.2, 56.3, SCHNEE, DRY).cone(2.1, 1.6, -19.2, 5.7, 55.7, SCHNEE, DRY, 4);
  // Berg: Seilbahn mit Stationen, Kapelle, Sternwarte
  const seil: V3[] = Array.from({ length: 65 }, (_, i) => { const p = ropeAt((i / 64) * CABLE_LEN); return [p.x, p.y, p.z]; });
  mal(64, (i) => g.beam(seil[i]!, seil[i + 1]!, 0.2, 0x2b3035, DRY));
  g.box(6.4, 5.3, 6, 58, 0, 0.4, 0xb5342f, DRY).box(6.9, 0.6, 6.5, 58, 5.3, 0.4, SCHNEE, DRY);
  for (const [x, z, ry] of [[61.2, -16.6, -0.15], [80.4, -40.6, -0.7]] as const) g.box(5, 4.6, 4, x, heightAt(x, z), z, 0xc9b28a, { snow: 0, ry }).box(5.6, 0.6, 4.6, x, heightAt(x, z) + 4.6, z, SCHNEE, { snow: 0, ry });
  const ky = heightAt(66.8, -25);
  g.box(3, 2.4, 4.4, 66.8, ky, -25.2, 0xf0e8d6, DRY).box(1.7, 5.4, 1.7, 66.8, ky, -23.4, 0xf0e8d6, DRY).cone(1.4, 3.2, 66.8, ky + 5.4, -23.4, 0x8f3f30, DRY, 4);
  licht(66.8, ky + 4.3, -22.5, 0.45, WARM, 4);
  g.cyl(2.7, 2.7, 3, 86.4, PEAK.y - 0.3, -45.4, 0xece2cc, DRY, 14).ball(2.8, 86.4, PEAK.y + 2.6, -45.4, 0x2a4a80, DRY, 14).box(0.7, 2.6, 0.5, 86.4, PEAK.y + 3, -42.8, WARM, { snow: 0, glow: 2.4, rx: -0.5, q: 4 });
  // Burg, Schlittschuhpavillon, Pinzette, Schneemann
  g.cyl(2.4, 2.7, 11, -83.75, 7.4, -33.15, 0x8f8a83, { snow: 0, stuff: 'bruchstein' }, 10).box(8, 6, 1, -79.3, 5.5, -38.7, 0x8f8a83, { snow: 0, ry: 0.4 }).box(1, 4.5, 7, -74.9, 6, -36.5, 0x87827b, { snow: 0, ry: 0.4 });
  licht(-79.5, 8.6, -34, 0.6, 0xff8a3a, 5);
  for (const s of [-1, 1]) g.beam([TWEEZERS[0] + s * 0.25, 0, TWEEZERS[1]], [TWEEZERS[0] + s * 1.1, 5, TWEEZERS[1]], 0.4, C.stahl, DRY).beam([TWEEZERS[0] + s * 1.1, 5, TWEEZERS[1]], [TWEEZERS[0], 10, TWEEZERS[1]], 0.42, C.stahl, DRY);
  g.ball(1.3, SNOWMAN[0], 1.1, SNOWMAN[1], 0xf4f7fb, DRY, 9).ball(0.9, SNOWMAN[0], 2.9, SNOWMAN[1], 0xf4f7fb, DRY, 9).ball(0.65, SNOWMAN[0], 4.1, SNOWMAN[1], 0xf4f7fb, DRY, 9).cyl(0.5, 0.6, 0.9, SNOWMAN[0], 4.5, SNOWMAN[1], C.tinte, DRY, 8);
  // Die Fabrik unter der Tischkante, zwei Reihen heller Fenster
  mal(20, (i) => g.box(2.6, 2.2, 0.3, -111 + (i % 10) * 4.9, i < 10 ? 1.2 : 5.4, TOWN_Z + 0.1, WARM, { snow: 0, glow: 1.8, q: 5 }));
  // Laternen um den Ring
  const p = pose();
  for (const r of roads) if (r.loop || r.id === 'front') for (let s = 5; s < r.path.len; s += 13) { r.path.at(s, p, 3.4); licht(p.x, 2.9, p.z, 0.34, WARM, 2, 3); g.cyl(0.13, 0.13, 2.8, p.x, 0, p.z, C.eisen, DRY, 4); }
}

/** Der Klub im Klub: offenes Haus, Himmelsbogen, Anlage. Darauf liegt die Stadt ein drittes Mal, mehr als ein Farbtupfer passt nicht. */
export function klubhaus(g: Geo): void {
  const h = houseOf('club');
  g.at(h.x, h.y, h.z, h.ry + Math.PI, () => {
    for (const s of [-1, 1]) g.box(h.w, 4.7, 0.45, 0, 0, (s * (h.d - 0.45)) / 2, 0xe6d8b8, DRY).box(0.45, 4.7, h.d, (s * (h.w - 0.45)) / 2, 0, 0, 0xe6d8b8, DRY);
    for (const s of [-1, 1]) g.box(h.w + 0.3, 0.5, 0.7, 0, 4.6, (s * (h.d - 0.4)) / 2, 0x8a5c38, DRY).box(0.7, 0.5, h.d + 0.3, (s * (h.w - 0.4)) / 2, 4.6, 0, 0x8a5c38, DRY);
    for (const x of [-1, 0, 1]) for (const s of [-1, 1]) g.box(0.4, 4.6, 0.1, x * (h.w / 2 - 0.3), 0, s * (h.d / 2 + 0.03), 0x3a4a54, DRY);
    g.box(h.w - 0.8, 0.3, h.d - 0.8, 0, 2.55, 0, 0xa9794c, DRY);
    g.box(4.3, 0.19, 2.76, 0, 3.35, 0.25, 0xa8713c, DRY);
    g.add(karte(), 0, 3.57, 0.25, 4.1 / 240, 4.1 / 240, 4.1 / 240, 0xffffff, DRY);
    const b = bogen(2.12, 0, Math.PI, 12);
    mal(12, (i) => g.beam([b[i]![0], 3.5 + b[i]![1], -1.2], [b[i + 1]![0], 3.5 + b[i + 1]![1], -1.2], 0.1, C.messing, DRY));
    g.ball(0.42, 0.9, 5.4, -1.2, 0xffe08a, { snow: 0, glow: 2.4, q: STROM }, 8);
  });
}
/** Die dritte Stadt als ein Stück: Gelände, Straßen, See, Häuser, Baum */
function karte(): THREE.BufferGeometry {
  const k = new Geo();
  k.add(haut(30, 19, (u, v) => { const x = (u * 2 - 1) * TOWN_X, z = (v * 2 - 1) * TOWN_Z; return [x, Math.max(0, heightAt(x, z)), z]; }, (_, __, p) => (lakeDist(p[0], p[2]) < 1 ? T.set(0x5fb0d0) : boden(p[0], p[2]))), 0, 0, 0, 1, 1, 1, 0xffffff);
  for (const r of roads) if (r.loop) band(k, r.path, 6, 1, 0x4a4d56);
  for (const h of stadthaeuser) k.box(h.w, h.floors * 2 + 2, h.d, h.x, h.y, h.z, farben(h).wall, { ry: h.ry });
  k.cone(4.5, 14, TREE[0], 0, TREE[1], 0x2c6640, {}, 6).box(4.5, 17, 4.5, -22, 0, -15.8, 0xf0e4c8);
  const g = bake(k.parts);
  g.deleteAttribute('aMat');
  return g;
}
