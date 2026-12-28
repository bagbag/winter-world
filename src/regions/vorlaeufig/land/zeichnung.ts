import { TAU, makeRng } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { Geo } from '../../../view/geo.ts';
import { WARE } from '../../model.ts';
import { C, DRY, measure, pencil as draw, ring, slab, stroke, write, type P2, type Sheet } from '../bauplaetze/kit.ts';
import { cross, turn } from '../rathaus/kit.ts';
import { BAEUME, GUMMI, TEICH } from './lage.ts';
import { pose } from '../../../core/path.ts';
import { ROAD_HALF, landRoads } from '../../../world/table/network.ts';

/** Alles, was nur auf dem Papier steht, in Tischkoordinaten. Was in anderer Farbe über etwas liegt, liegt mindestens 0,02 höher. */
const WASH: Sheet = { lying: true, level: 0.02 }, INK: Sheet = { lying: true, level: 0.045 };
const HALF = Math.PI / 2, GHOST = 0x9fb4c0, PAPER = 0xd6e5ea;
/** Gestreckter Fleck auf dem Boden */
function patch(g: Geo, x: number, z: number, rx: number, rz: number, turnBy: number, level: number, color: number, seed: number): void {
  const r = makeRng(seed), p = Array.from({ length: 22 }, (_, i): P2 => { const a = (i / 22) * TAU, k = r.range(0.86, 1.1); return [Math.cos(a) * rx * k, Math.sin(a) * rz * k]; });
  g.add(slab(p, 0.004), x, level, z, 1, 1, 1, color, { snow: 0, rx: -HALF, ry: turnBy });
}

/** Aufgezeichneter Fußweg: gestrichelter Rand auf beiden Seiten, dazwischen hin und wieder ein Schritt */
export function weg(g: Geo, p: readonly XZ[], seed: number): void {
  const half = 0.95;
  for (const s of [-1, 1]) {
    const side = p.map((q, i): P2 => {
      const a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [q[0] - ((b[1] - a[1]) / l) * s * half, q[1] + ((b[0] - a[0]) / l) * s * half];
    });
    draw(g, side, { w: 0.2, seed: seed + s, dash: 1, over: 0, sheet: INK });
  }
}
export function schritte(g: Geo, p: readonly XZ[]): void {
  let n = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    for (let t = 1; t < l - 0.5; t += 0.75) {
      const s = n++ % 2 ? 0.2 : -0.2, x = a[0] + dx * t - dz * s, z = a[1] + dz * t + dx * s;
      stroke(g, [x - dx * 0.1, z - dz * 0.1], [x + dx * 0.12, z + dz * 0.12], 0.12, INK, C.graphitHell);
      stroke(g, [x - dx * 0.24, z - dz * 0.24], [x - dx * 0.22, z - dz * 0.22], 0.1, INK, C.graphitHell);
    }
  }
}
/** Laterne aus einer Stecknadel, wie an der Bleistiftallee */
export function nadel(g: Geo, [x, z]: XZ): void {
  g.cyl(0.07, 0.09, 3, x, 0, z, C.stahl, DRY, 7);
  g.ball(0.34, x, 3.2, z, 0xffe0a8, { snow: 0.6, glow: 1.9 }, 11);
}
export const zebra = (g: Geo, x: number, z: number, w: number): void => { for (let i = 0; i < 5; i++) stroke(g, [x - w / 2 + (i + 0.5) * (w / 5), z - 0.9], [x - w / 2 + (i + 0.5) * (w / 5), z + 0.9], 0.4, INK); };

/** Vom Ende des Teers bis zum Bahnübergang steht die Landstraße nur auf dem Papier. Südlich des Gleises zeichnet die Bleistiftallee weiter. */
const TEER = { bis: 128, x: 252 } as const, UEBERGANG = 147.4, ALLEE_AB = 154;
export function zufahrt(g: Geo): void {
  const o = pose(), road = landRoads.find((r) => r.id === 'allee')!.path;
  const rand = (off: number, von: number, bis: number): P2[] => {
    const p: P2[] = [];
    for (let s = 0; s < road.len; s += 0.5) {
      road.at(s, o, off);
      if (o.z >= von && o.z <= bis) p.push([o.x, o.z]);
    }
    return p.filter((_, i) => i % 6 === 0 || i === p.length - 1);
  };
  for (const s of [-1, 1]) draw(g, rand(s * ROAD_HALF, TEER.bis, UEBERGANG), { w: 0.24, seed: 90 + s, over: 0.05, sheet: INK }), draw(g, rand(s * ROAD_HALF, UEBERGANG + 6, ALLEE_AB), { w: 0.24, seed: 94 + s, over: 0.05, sheet: INK });
  draw(g, rand(0, TEER.bis + 9, UEBERGANG), { w: 0.14, seed: 97, dash: 1.3, over: 0, sheet: INK });
}
export function zufahrtSchrift(g: Geo): void {
  write(g, 'TEER', TEER.x, TEER.bis + 3.4, 0.85, { w: 0.13, sheet: INK });
  write(g, 'FOLGT', TEER.x, TEER.bis + 5, 0.85, { w: 0.13, sheet: INK });
}

/* ---------------------------------------------------------------- Bäume */
const PINE: readonly P2[] = [[-0.22, 0], [0.22, 0], [0.22, 0.5], [1.25, 0.5], [0.62, 1.45], [0.95, 1.45], [0.42, 2.35], [0.66, 2.35], [0, 3.5], [-0.66, 2.35], [-0.42, 2.35], [-0.95, 1.45], [-0.62, 1.45], [-1.25, 0.5], [-0.22, 0.5]];
const GREEN = 0x3f7f58, CUT = 0.07;
const pappe = (g: Geo, color: number, ry = 0): void => void g.add(slab(PINE, CUT), -Math.sin(ry) * CUT / 2, 0.05, -Math.cos(ry) * CUT / 2, 1, 1, 1, color, { snow: 0.15, ry });
/** Pappfuß, ohne den nichts steht */
const fuss = (g: Geo): void => { for (const s of [-1, 1]) g.box(0.08, 0.34, 1.2, s * 0.42, 0, 0, C.pappeDunkel, { snow: 0.3 }); };
/** Eine Reihe Bäume, die vom Strich zum Baum wird */
export function baeume(g: Geo): void {
  BAEUME.forEach(([x, z, k], n) => {
    ring(g, x, z, 1.75, { w: 0.18, n: k > 1 ? 24 : 16, sheet: INK });
    g.at(x, 0, z, k > 1 ? 0.16 * (n % 2 ? -1 : 1) : 0, () => {
      if (k === 1) for (let i = 0; i < 9; i++) { const a = i * 0.698; stroke(g, [Math.cos(a) * 0.25, Math.sin(a) * 0.25], [Math.cos(a) * 1.35, Math.sin(a) * 1.35], 0.16, INK); }
      if (k > 1 && k < 6) { pappe(g, k === 2 ? 0xf1eee4 : k === 3 ? 0xb9d3bf : GREEN); fuss(g); }
      if (k === 5) pappe(g, 0x4b8d63, HALF);
      if (k === 6 || k === 7) {
        g.cyl(0.18, 0.22, 0.7, 0, 0, 0, 0x7a5030, DRY, 8);
        for (let i = 0; i < 3; i++) g.cone(1.35 - i * 0.33, 1.5, 0, 0.55 + i * 0.85, 0, k === 6 ? 0x63a37a : GREEN, { snow: k === 6 ? 0.1 : 0.8 }, k === 6 ? 6 : 12);
      }
    });
  });
}
export const baeumeSchrift = (g: Geo): void => BAEUME.forEach(([x, z, k]) =>
  write(g, ['BAUM 1', 'BAUM 2', 'BAUM 3', 'BAUM 4', 'BAUM 5', 'BAUM 6', 'FAST', 'BAUM'][k]!, x, z + (k ? 2.75 : -2.15), 0.55, { w: 0.08, sheet: INK }));
export function baeumeNah(g: Geo): void {
  BAEUME.forEach(([x, z, k], n) => {
    g.at(x, 0.05, z, k > 1 ? 0.16 * (n % 2 ? -1 : 1) : 0, () => {
      // Der Umriss steht noch gestrichelt auf der Pappe.
      if (k === 2 || k === 3) for (const s of [-1, 1]) for (let i = 1; i <= PINE.length; i++) {
        const [ax, ay] = PINE[i - 1]!, [px, py] = PINE[i % PINE.length]!, l = Math.hypot(px - ax, py - ay), m = Math.max(1, Math.round(l / 0.3));
        for (let q = 0; q < m; q++) { const t = (q + 0.5) / m; g.box((l / m) * 0.6, 0.05, 0.012, (ax + (px - ax) * t) * 0.93, (ay + (py - ay) * t) * 0.95 + 0.06, s * (CUT / 2 + 0.0095), C.graphit, { snow: 0, rz: Math.atan2(py - ay, px - ax) }); }
      }
      // Bis zur Hälfte ausgemalt
      if (k === 3) for (let i = 0; i < 12; i++) g.box(0.5 + (i % 3) * 0.12, 0.055, 0.012, -0.18 + (i % 2) * 0.12, 0.65 + i * 0.09, CUT / 2 + 0.008, GREEN, { snow: 0, rz: 0.35 });
      if (k === 4 || k === 5) for (const [bx, by, c] of [[-0.5, 0.8, 0], [0.45, 0.95, 1], [0.1, 1.45, 2], [-0.3, 1.75, 1], [0.25, 2.15, 0], [-0.05, 2.7, 2]] as const) for (const s of [-1, 1]) g.cyl(0.1, 0.1, 0.02, bx, by, s * (CUT / 2 + 0.012), [WARE.band, WARE.holz, WARE.papier][c]!, { rx: HALF, snow: 0 }, 9);
      if (k === 4) cross(g, 0, 1.2, CUT / 2 + 0.02, 0.42);
      if (k === 7) {
        for (let i = 0; i < 15; i++) { const a = i * 2.1, h = 0.8 + i * 0.13; g.ball(0.085, Math.cos(a) * (1.2 - i * 0.066), h, Math.sin(a) * (1.2 - i * 0.066), C.warm, { glow: 2.6, snow: 0 }, 5); }
        g.ball(0.17, 0, 3.72, 0, WARE.holz, { glow: 1.6, snow: 0 }, 8);
        // Preisschild vom Baumarkt
        g.box(0.34, 0.22, 0.02, 0.95, 0.75, 0.75, C.papier, { ry: 0.6, snow: 0 });
      }
    });
  });
}

/* ------------------------------------------------- wegradierte Straße */
const UMGEHUNG: readonly P2[] = [[201.5, 232.5], [206, 229.5], [211, 227.6], [216.5, 226.4], [222, 224.4], [227.4, 221.9], [231.6, 219.6]];
export function radiert(g: Geo): void {
  // Ausgewischter Streifen mit ungleichem Rand, in einem Stück: Übereinander liegende Flecken flimmern.
  const r = makeRng(40), fein = UMGEHUNG.slice(1).flatMap((q, i) => [0, 0.25, 0.5, 0.75].map((t): P2 => [UMGEHUNG[i]![0] + (q[0] - UMGEHUNG[i]![0]) * t, UMGEHUNG[i]![1] + (q[1] - UMGEHUNG[i]![1]) * t]));
  const rand = (s: number): P2[] => fein.map(([x, z]) => { const k = s * r.range(2.3, 3.1); return [x + k * 0.36, -(z + k * 0.93)]; });
  g.add(slab([...rand(1), ...rand(-1).reverse()], 0.004), 0, WASH.level, 0, 1, 1, 1, PAPER, { snow: 0, rx: -HALF });
  UMGEHUNG.slice(1).forEach((q, i) => {
    const p = UMGEHUNG[i]!, a = Math.atan2(q[1] - p[1], q[0] - p[0]), nx = -Math.sin(a), nz = Math.cos(a), at = (t: number, off: number): P2 => [p[0] + (q[0] - p[0]) * t + nx * off, p[1] + (q[1] - p[1]) * t + nz * off];
    // Was der Gummi übrig ließ, wird zu ihm hin weniger.
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) if ((k * 3 + i * 2 + (s > 0 ? 1 : 0)) % 7 > i) stroke(g, at(k / 4, s * 2.2), at(k / 4 + 0.2, s * 2.2), 0.24, INK, GHOST);
    if (i < 4) stroke(g, at(0.2, 0), at(0.55, 0), 0.16, INK, GHOST);
  });
  g.at(GUMMI.x, 0, GUMMI.z, GUMMI.ry, () => {
    // Weiche Kante, vorn schon rund gearbeitet
    const { w, h, d } = GUMMI, side: P2[] = [[-w / 2 + 0.9, 0], [w / 2, 0], [w / 2, h], [-w / 2 + 0.25, h], [-w / 2, h * 0.72], [-w / 2 + 0.12, h * 0.36], [-w / 2 + 0.45, 0.12]];
    g.add(slab(side, d), 0, 0.02, -d / 2, 1, 1, 1, C.gummi, { snow: 0.7 });
    g.box(w * 0.56, h + 0.1, d + 0.1, w * 0.17, 0.01, 0, WARE.papier, { snow: 0.7 });
    g.box(w * 0.56 + 0.02, 0.5, d + 0.13, w * 0.17, 0.62, 0, C.papier, { snow: 0 });
  });
}
export function radiertSchrift(g: Geo): void {
  write(g, 'UMGEHUNG', 210, 234.2, 1.5, { w: 0.18, color: GHOST, sheet: INK, turn: -0.2 });
  write(g, 'DOCH NICHT', 212.2, 236, 1, { w: 0.13, sheet: INK, turn: -0.2 });
}
export function radiertNah(g: Geo): void {
  const r = makeRng(66);
  for (let i = 0; i < 70; i++) {
    const t = r(), x = 231 - t * 13 + r.range(-1.6, 1.6), z = 220.5 + t * 4.4 + r.range(-2.4, 2.4), k = r.range(0.14, 0.42);
    g.box(k * 1.9, k * 0.6, k * 0.6, x, 0.02, z, i % 3 ? C.gummi : 0xb88f8a, { snow: 0.2, ry: r() * 6 });
  }
}

/* ------------------------------------------------------- Kaffee, Reißzwecken, Maße */
const BRAUN = 0xb99a72, BRAUN2 = 0xc9b795;
export function teich(g: Geo): void {
  const { x, z, r } = TEICH;
  ring(g, x + 1.3, z - 0.9, r - 0.2, { w: 0.3, n: 40, from: 0.6, to: 4.3, sheet: WASH, color: BRAUN2 });
  ring(g, x, z, r, { w: 0.62, n: 48, sheet: INK, color: BRAUN });
  for (const [dx, dz, k] of [[7.2, 1.4, 0.55], [8.3, 0.5, 0.3], [6.9, 3, 0.24]] as const) patch(g, x + dx, z + dz, k, k * 0.85, 0, INK.level, BRAUN, 7);
}
export function teichSchrift(g: Geo): void {
  write(g, 'TEICH', TEICH.x, TEICH.z + 2.6, 1.3, { w: 0.17, sheet: INK });
  write(g, '(WAR SCHON DA)', TEICH.x, TEICH.z + 3.7, 0.42, { w: 0.06, sheet: INK });
}
export function teichNah(g: Geo): void {
  const { x, z } = TEICH;
  // Wellen, und ein Boot aus Papier, das sie ernst nimmt
  for (const [dx, dz] of [[-2.8, -0.4], [2.4, -1.6], [-1.2, -2.9], [2.7, 0.7]] as const) draw(g, [[x + dx - 0.7, z + dz], [x + dx - 0.35, z + dz - 0.2], [x + dx, z + dz], [x + dx + 0.35, z + dz - 0.2], [x + dx + 0.7, z + dz]], { w: 0.08, over: 0, sheet: INK, color: 0x4f86a8 });
  g.at(x - 0.3, 0.05, z - 0.6, 0.35, () => {
    for (const s of [-1, 1]) g.add(slab([[-0.75, 0], [0.75, 0], [1.25, 0.62], [0.35, 0.42], [-0.35, 0.42], [-1.25, 0.62]], 0.03), 0, 0, s * 0.16, 1, 1, 1, C.papier, { snow: 0.1, rx: s * 0.32 });
    g.add(slab([[-0.6, 0.38], [0.6, 0.38], [0, 1.25]], 0.05), 0, 0, -0.025, 1, 1, 1, 0xf8f2e2, { snow: 0.1 });
    g.box(0.5, 0.02, 0.01, 0, 0.28, 0.27, WARE.band, DRY);
  });
}
/** Reißzwecken in den Ecken der aufgeklebten Bögen. Wo eine fehlt, stört dort Gleis oder Grundstück. */
const ZWECKEN: readonly (readonly [x: number, z: number, farbe: number])[] = [
  [257.6, 95.5, WARE.band], [318.8, 82.4, WARE.papier], [325.6, 88.6, WARE.holz], [318.7, 133, WARE.glas], [324.9, 132.4, WARE.band],
  [377, 133, WARE.holz], [377, 139.6, WARE.papier], [257.7, 234.6, WARE.papier], [264.6, 234.6, WARE.band], [318.7, 234.6, WARE.holz], [325, 234.6, WARE.glas],
];
export function zwecken(g: Geo): void {
  const tack = (c: number): void => turn(g, [[1.1, 0], [1.2, 0.12], [1.1, 0.3], [0.72, 0.5], [0.3, 0.6], [0, 0.62]], 0, 0, 0, c, { seg: 18, soft: true, snow: 0.35 });
  for (const [x, z, c] of ZWECKEN) g.at(x, 0.01, z, 0, () => tack(c));
  // Eine liegt auf dem Rücken, die Spitze nach oben. Vorsicht.
  g.at(379 - 4.4, 0, 145.2, 0, () => {
    turn(g, [[0, 0], [0.3, 0.02], [0.72, 0.12], [1.1, 0.32], [1.2, 0.5], [1.1, 0.62], [0, 0.6]], 0, 0, 0, WARE.band, { seg: 18, soft: true, snow: 0.2 });
    g.cone(0.11, 1.3, 0, 0.6, 0, C.stahl, DRY, 8);
  });
}
/** Maßlinien und ein bestellter Wald: Hier ist noch niemand gewesen, aber gemessen wurde schon. */
export function masse(g: Geo): void {
  measure(g, [366, 92], [366, 144], 0.26, INK);
  for (const z of [92, 144]) stroke(g, [363.6, z], [368.4, z], 0.2, INK);
  for (const [x, z, r] of [[277, 103, 3.1], [283.2, 98.4, 3.8], [290.6, 101.4, 3], [285.6, 106, 2.6], [279.4, 109.4, 2.2]] as const) for (let i = 0; i < 18; i++) if (i % 3) stroke(g, [x + Math.cos((i / 18) * TAU) * r, z + Math.sin((i / 18) * TAU) * r], [x + Math.cos(((i + 1) / 18) * TAU) * r, z + Math.sin(((i + 1) / 18) * TAU) * r], 0.24, INK);
}
export function masseSchrift(g: Geo): void {
  write(g, '52 (GEFÜHLT)', 363.8, 118, 2, { w: 0.26, sheet: INK, turn: -HALF });
  write(g, 'WALD', 287.6, 111.4, 1.4, { w: 0.18, sheet: INK });
  write(g, '(BESTELLT)', 287.6, 113, 0.7, { w: 0.09, sheet: INK });
}
