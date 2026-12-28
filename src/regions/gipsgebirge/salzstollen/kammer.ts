import type { Geo } from '../../../view/geo.ts';
import { TAU, makeRng, smooth } from '../../../core/math.ts';
import type { InteriorPlan, Level } from '../../contract.ts';
import { schleife, zweig } from '../../einrichtung.ts';
import { C, DRY, arch, brocken, fels, hoop, jit, line, patch, quarz, sheet, slab, stick, turn, wire, type P2, type V3 } from './kit.ts';

/**
 * Kristallkammer hinter dem Stollenmund. Alles Licht kommt aus Grubenlampen, die Kristalle spiegeln es nur.
 * Lampen und Kerzen sind Feuer: Hier unten ist nie Tag und nie Stromausfall.
 */
export const HW = 3.3, HH = 4.8, BACK = -8.6, GW = 2.5, GH = 3.1;
const wall = (a: number, t: number): V3 => {
  // Querschnitt der Kammer: am Mund so groß wie das Loch, in der Mitte weiter, hinten auf die Bruchstelle zu
  const k = smooth(0, 0.3, t), e = smooth(0.74, 1, t), w = HW + 1.9 * k, h = HH + 1.5 * k;
  const [x, y] = arch(w + (GW - w) * e, h + (GH - h) * e, a);
  return [x, y, -0.25 + (BACK + 0.25) * Math.min(1, t * 1.16)];
};

const HAENGEND: readonly V3[] = [-1.7, -5.2].flatMap((z) => [-1, 1].map((s): V3 => [s * 2.4, 3.55, z]));
/** Höhe und Abstand der beiden Stablampen. Sie wandern in G5 mit, ihre Quelle steht bei `HORCHT`. */
const STAB = { x: 1.75, y: 0.93 } as const;
export const HORCHT = -3;
const LUESTER: V3 = [0, 3.72, -3.6];
/** Vergessene Teelichter hinter den großen Kristallen */
const WINKEL: readonly V3[] = [[-3.75, 0.1, -7.3], [3.95, 0.1, -6.3]];
const immer: Level = () => 1;
const flammen = (at: readonly V3[], power: number) => at.map(([x, y, z]) => ({ kind: 'kerze', at: [x, y + 0.2, z], power, color: 0xffd0a0, on: immer }) as const);
export const kammerLicht: InteriorPlan = {
  box: { x0: -5.6, x1: 5.6, y0: 0, y1: 6.9, z0: BACK - 0.45, z1: -0.02 },
  lights: [
    { kind: 'fenster', at: [0, 2.3, -0.1], size: [6, 4.4], ry: Math.PI, power: 0.8 },
    ...flammen(HAENGEND, 1.9), ...flammen([-1, 1].map((s): V3 => [s * STAB.x, STAB.y, HORCHT]), 1.1), ...flammen([LUESTER], 2.6), ...flammen(WINKEL, 0.7),
  ],
};

const ROSA = [0xefb0bc, 0xf9dadd, 0xe48ea1, 0xf8ecea, 0xf0c3ac] as const;
const BAENDER = [0x86666e, 0xa98389, 0x6a5557, 0xc7a5a6, 0x8d7369, 0x9b727b] as const;
const FLAMME: readonly P2[] = [[0, 0], [0.034, 0.03], [0.026, 0.085], [0, 0.16]];
const flamme = (g: Geo, x: number, y: number, z: number, k = 1): void => turn(g, FLAMME, x, y, z, 0xffb45a, { seg: 5, soft: true, snow: 0, glow: -3.4, sx: k, sy: k, sz: k });
/** Grubenlampe: Teelicht im Drahtkorb unter einem Blechhut */
const lampe = (g: Geo, x: number, y: number, z: number): void => {
  g.cyl(0.12, 0.14, 0.1, x, y, z, C.chrom, { snow: 0, stuff: 'metall' }, 8);
  flamme(g, x, y + 0.1, z, 1.2);
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785, c = Math.cos(a) * 0.12, s = Math.sin(a) * 0.12; wire(g, [x + c, y + 0.08, z + s], [x + c * 0.8, y + 0.36, z + s * 0.8], 0.011, C.eisen); }
  g.cone(0.17, 0.1, x, y + 0.35, z, C.messing, { snow: 0, stuff: 'metall' }, 8);
};
/** Kristallgruppe, die Mitte am längsten. `rx` und `rz` kippen sie als Ganzes. */
const gruppe = (g: Geo, x: number, y: number, z: number, rx: number, rz: number, k: number, seed: number, n = 7): void => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed, q = i ? (0.2 + 0.05 * i) * k : 0, tilt = i ? 0.28 + 0.05 * i : 0.06;
    quarz(g, k * (i ? 0.1 + 0.09 * jit(seed, i) : 0.27), k * (i ? 0.55 + 0.75 * jit(seed + 9, i) : 1.75), x + Math.sin(a) * q, y - 0.1 * k, z + Math.cos(a) * q, ROSA[(i + Math.floor(Math.abs(seed))) % 5]!, { stuff: 'kristall', rx: rx + Math.cos(a) * tilt, rz: rz - Math.sin(a) * tilt });
  }
};

/** Berg, Boden, große Kristalle und Ausbau; auch von weitem zu sehen */
export function kammerFest(g: Geo): void {
  fels(g, 34, 15, (u, v) => {
    const p = wall(u * Math.PI, v), i = Math.round(u * 34), j = Math.round(v * 15), n = v > 0 && v < 1 ? 1 + 0.15 * (jit(i, j) - 0.65) : 1;
    return [p[0] * n, p[1] * n, p[2] + (v > 0 && v < 0.86 ? 0.3 * (jit(j, i + 40) - 0.5) : 0)];
  }, BAENDER);
  // Festgetretener Salzboden, zwischen den Gleisen heller
  g.box(2 * HW + 2.6, 0.12, -BACK + 0.1, 0, -0.07, BACK / 2 - 0.25, 0x6f5a5c, { snow: 0, stuff: 'stein' });
  sheet(g, 14, 9, (u, v) => { const p = wall(u * Math.PI, 0.02 + v * 0.83); return [p[0] * 0.98, 0.055 + (Math.abs(p[0]) > 2.6 ? 0.1 * jit(Math.round(u * 14), Math.round(v * 9)) : 0), p[2]]; }, 0x8f7276, { flat: true, snow: 0, flip: true, stuff: 'stein', tint: (u, v, p) => (Math.abs(p[0]) < 1.6 ? 1.12 : 0.8) + 0.16 * jit(Math.round(u * 14), Math.round(v * 9)) });
  // Schwelle: Bis hierher reicht der Winter.
  stick(g, 6.5, 0.36, 0.05, 0, 0.075, -0.2, 0x7d5433, { snow: 0, rx: Math.PI / 2, stuff: 'holz' });
  for (const [x, y, z, rx, rz, k] of [
    [-4.2, 0, -3.5, 0.1, -0.4, 1.5], [4.4, 0, -4.5, 0, 0.45, 1.7], [-3.15, 0, -7.75, 0.25, -0.15, 1.45], [3.4, 0, -7.2, 0.2, 0.25, 1.25],
    [-2.7, 5.9, -4.5, Math.PI, 0.3, 1.0], [2.5, 5.95, -5.6, Math.PI, -0.3, 1.25], [-1.1, 6.25, -6.6, Math.PI, 0.1, 1.1], [1.0, 6.3, -2.4, Math.PI, -0.1, 0.7], [4.4, 3.3, -3.4, 0.2, 1.7, 0.95], [-4.6, 2.6, -5.9, 0, -1.6, 1.0],
  ] as const) gruppe(g, x, y, z, rx, rz, k, x * 3 + z);
  // Ausbau aus Eisstielen, an den Kanten abgestoßen
  for (const z of [-1.9, -5.4]) {
    for (const s of [-1, 1]) stick(g, 4.4, 0.42, 0.16, s * 3.45, 2.1, z, 0xa87c4c, { snow: 0, stuff: 'holz', rz: Math.PI / 2 - s * 0.05 });
    stick(g, 7.7, 0.46, 0.18, 0, 4.3, z + 0.05, 0xb48654, { snow: 0, stuff: 'holz' });
  }
}

/** Kronleuchter: Draußen Stuck, drinnen Lüster. Ein Lorenreif mit Teelichtern, das Gehänge ist von selbst gewachsen. */
function luester(g: Geo): void {
  const [x, y, z] = LUESTER, blank = { snow: 0, stuff: 'metall' } as const;
  wire(g, [x, y + 0.78, z], [x, 6.3, z], 0.03, C.eisen);
  turn(g, [[0, 0], [0.1, 0.05], [0.13, 0.14], [0.05, 0.24], [0, 0.26]], x, y + 0.56, z, C.messing, { ...blank, seg: 8, soft: true });
  hoop(g, 0.78, 0.045, x, y, z, C.messing, { ...blank, seg: 18 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26, c = Math.sin(a), s = Math.cos(a);
    wire(g, [x + c * 0.78, y, z + s * 0.78], [x + c * 0.08, y + 0.66, z + s * 0.08], 0.014, C.messing, blank);
    g.cyl(0.075, 0.065, 0.06, x + c * 0.78, y + 0.03, z + s * 0.78, C.chrom, blank, 7);
    flamme(g, x + c * 0.78, y + 0.09, z + s * 0.78);
  }
  for (const [r, n, h, l] of [[0.78, 14, -0.03, 0.42], [0.45, 9, 0.1, 0.62], [0.2, 5, 0.28, 0.85]] as const) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r, q = l * (0.75 + 0.5 * jit(i, n));
    quarz(g, 0.035 + 0.03 * jit(i, n + 1), q, x + Math.sin(a) * r, y + h, z + Math.cos(a) * r, ROSA[(i * 2) % 5]!, { stuff: 'kristall', rx: Math.PI, ry: a });
  }
  quarz(g, 0.13, 1.05, x, y + 0.5, z, 0xf7e4e6, { stuff: 'kristall', rx: Math.PI });
}
/** Weihnachtsbaum der Grube. Tannen wachsen hier nicht, das Salz gab sich Mühe. */
function salzbaum(g: Geo, x: number, z: number): void {
  g.cyl(0.2, 0.26, 0.3, x, 0.05, z, C.holzDunkel, { snow: 0, stuff: 'holz' }, 8);
  for (let i = 0; i < 7; i++) for (let k = 0, n = 10 - i; k < n; k++) {
    const a = ((k + (i % 2) / 2) / n) * TAU, w = 0.82 * (1 - i / 7.6), y = 0.42 + i * 0.27;
    quarz(g, 0.05 + 0.05 * (1 - i / 7), w * (0.85 + 0.3 * jit(i, k)), x, y, z, i % 2 ? 0xf6d7da : ROSA[(k + i) % 3]!, { stuff: 'kristall', ry: a, rx: 1.25 - i * 0.07 });
    if (k % 3 === i % 3 && i < 6) g.ball(0.05, x + Math.sin(a + 0.3) * w * 0.9, y + 0.16, z + Math.cos(a + 0.3) * w * 0.9, k % 2 ? C.faden : C.messing, { snow: 0, stuff: 'metall' }, 5);
  }
  quarz(g, 0.09, 0.6, x, 2.2, z, 0xf7e4e6, { stuff: 'kristall' });
  // Ausstechstern
  slab(g, Array.from({ length: 10 }, (_, i): P2 => { const r = i % 2 ? 0.09 : 0.21; return [Math.sin((i * TAU) / 10) * r, Math.cos((i * TAU) / 10) * r]; }), 0.05, x + 0.02, 2.86, z, C.messing, { snow: 0, stuff: 'metall', rz: 0.12 });
}

/** Lampen, Kleines und was die Schicht liegen ließ */
export function kammerNah(g: Geo): void {
  const r = makeRng(6), salz = { snow: 0, stuff: 'schnee' } as const;
  for (const [x, y, z] of HAENGEND) {
    lampe(g, x, y, z);
    wire(g, [x, y + 0.44, z], [x, 4.32, z - 0.08], 0.018, C.eisen);
    for (const h of [0.5, 3.9]) g.cyl(0.07, 0.07, 0.05, Math.sign(x) * (3.45 - (h - 2.1) * 0.05), h, z - 0.1, C.eisen, { rx: Math.PI / 2, snow: 0, stuff: 'metall' }, 6);
  }
  luester(g);
  for (const [x, y, z] of WINKEL) { g.cyl(0.11, 0.1, 0.09, x, y - 0.02, z, C.chrom, { snow: 0, stuff: 'metall' }, 8); flamme(g, x, y + 0.07, z, 1.1); }
  // Kristallrasen an Wand und Decke, dicht im Schein der Lampen
  for (let i = 0; i < 118; i++) {
    const a = (0.03 + 0.94 * jit(i, 1)) * Math.PI, near = i % 3 ? 0.2 + (i % 2) * 0.42 + 0.1 * jit(i, 2) : 0.16 + 0.62 * jit(i, 2), [x, y, z] = wall(a, near), k = 0.22 + 0.5 * jit(i, 3) ** 2;
    quarz(g, 0.2 * k, 1.35 * k, x * 0.985, y * 0.985, z, ROSA[i % 5]!, { stuff: 'kristall', rz: Math.atan2(x, -y) + (jit(i, 4) - 0.5) * 0.9, rx: (jit(i, 5) - 0.5) * 0.9 });
  }
  // Salz blüht am Holz
  for (const z of [-1.9, -5.4]) for (let i = 0; i < 9; i++) { const x = -3.2 + 0.8 * i + 0.3 * jit(i, z); quarz(g, 0.03, 0.1 + 0.16 * jit(i, 3 + z), x, 4.1, z + 0.1, 0xf3dfe0, { stuff: 'kristall', rx: Math.PI + 0.2 * (jit(i, 6) - 0.5) }); }
  // Haufen zum Schaufeln, rundum Brocken und Grus
  for (const [x, z, q, h] of [[-3.0, -4.75, 0.72, 0.55], [3.05, -4.15, 0.5, 0.38]] as const) {
    turn(g, [[q, 0], [q * 0.72, h * 0.45], [q * 0.3, h * 0.9], [0, h]], x, 0.05, z, 0xeeb4bd, { ...salz, seg: 11, soft: true });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, w = q * (0.35 + 0.75 * jit(i, 8)); brocken(g, 0.05 + 0.07 * jit(i, 9), x + Math.sin(a) * w, 0.06 + h * Math.max(0, 1 - w / q) * 0.9, z + Math.cos(a) * w, ROSA[i % 4]!, { ry: i, rx: i * 2, stuff: 'kristall' }); }
  }
  for (let i = 0; i < 44; i++) { const s = i % 2 ? 1 : -1, x = s * (1.65 + 2.5 * jit(i, 8) ** 0.7), z = -0.7 - 7.3 * jit(i, 9); if (x > 2 && x < 2.9) continue; brocken(g, 0.04 + 0.13 * jit(i, 10) ** 2, x, 0.09, z, ROSA[i % 5]!, { ry: i, rx: i * 1.7, stuff: i % 3 ? 'kristall' : 'stein' }); }
  // Verschütteter Grus glitzert auf dem Boden, am dichtesten zwischen den Haufen und den Loren.
  for (let i = 0; i < 9; i++) sheet(g, 7, 1, (u, v) => { const a = u * TAU, q = v * (0.25 + 0.4 * jit(i, Math.round(u * 7) % 7)); return [(i % 2 ? 1 : -1) * (1.7 + 1.3 * jit(i, 1)) + Math.sin(a) * q, 0.07 + 0.09 * (1 - v), -0.9 - i * 0.6 + Math.cos(a) * q]; }, 0xb58a8f, { ...salz, flip: true });
  salzbaum(g, -3.05, -6.35);
  // Zweige und Schleife am vorderen Balken: So sieht man schon von draußen, dass Advent ist.
  for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; zweig(g, [s * (0.05 + i * 0.035), 4.32 + r.range(-0.05, 0.05), -1.72], [s, r.range(-0.5, 0.35), r.range(0.05, 0.4)], r.range(0.42, 0.6), r); }
  schleife(g, 0.46, 0, 4.34, -1.6, C.faden);
  // Signalleine zur Glocke am Mund
  const leine = Array.from({ length: 9 }, (_, i): V3 => { const t = i / 8; return [-2.95, 3.72 - 0.28 * Math.sin(t * Math.PI * 2) ** 2, -0.9 - t * 5.2]; });
  line(g, leine, 0.014, C.faden);
  turn(g, [[0.15, -0.22], [0.11, -0.14], [0.06, -0.03], [0, 0]], -2.95, 3.74, -0.9, C.messing, { seg: 9, soft: true, snow: 0, stuff: 'metall' });
  // Arbeitsplatz: Eimer, Spitzhacke aus einem Zahnstocher, Salomes Pausenbrot
  g.at(-3.5, 0.05, -2.55, 0.6, () => {
    turn(g, [[0, 0], [0.26, 0], [0.34, 0.5], [0.37, 0.52], [0.3, 0.5], [0.26, 0.3], [0, 0.34]], 0, 0, 0, C.petrol, { snow: 0, seg: 12, stuff: 'metall' });
    for (let i = 0; i < 6; i++) brocken(g, 0.11, Math.sin(i * 1.1) * 0.15, 0.44, Math.cos(i * 1.1) * 0.15, ROSA[i % 5]!, { ry: i, stuff: 'kristall' });
    g.beam([0.8, 0.02, 0.3], [0.62, 1.2, -0.25], 0.03, C.holz, { snow: 0, stuff: 'holz' });
    g.beam([0.28, 1.0, -0.12], [0.98, 1.16, -0.32], 0.035, C.chrom, { snow: 0, stuff: 'metall' });
    // Kiste mit Brot auf Papier, einmal abgebissen; dahinter die Thermoskanne
    g.box(0.62, 0.36, 0.42, 0.75, 0, 0.85, C.holzDunkel, { snow: 0, stuff: 'bretter' });
    g.box(0.36, 0.008, 0.28, 0.7, 0.36, 0.88, C.zeitung, { snow: 0, ry: 0.2 });
    for (const [y, c] of [[0.37, 0xb9793f], [0.395, 0xf0c04a], [0.417, 0xb9793f]] as const) slab(g, [[-0.12, -0.08], [0.12, -0.08], [0.12, 0.02], [0.07, 0.03], [0.05, 0.09], [-0.12, 0.09]], 0.022, 0.7, y, 0.88, c, { snow: 0, rx: -Math.PI / 2 });
    g.cyl(0.07, 0.07, 0.26, 0.94, 0.36, 0.75, C.salzTief, { snow: 0, stuff: 'metall' }, 8);
    g.cyl(0.055, 0.06, 0.07, 0.94, 0.62, 0.75, C.creme, DRY, 8);
  });
  // Strichliste am rechten Stempel, darunter hängt eine Jacke zum Trocknen
  for (let i = 0; i < 9; i++) patch(g, i % 5 === 4 ? 0.26 : 0.022, i % 5 === 4 ? 0.022 : 0.16, 3.3 + (i % 5 === 4 ? 0.075 : (i % 5) * 0.05), 2.6 - Math.floor(i / 5) * 0.26, -1.81, C.creme, { rz: i % 5 === 4 ? 0.5 : 0.08 * (jit(i) - 0.5) });
  turn(g, [[0.22, 0], [0.19, 0.4], [0.11, 0.7], [0.03, 0.76]], 3.42, 1.0, -1.68, 0x3f5d6b, { seg: 8, soft: true, snow: 0, sz: 0.5, stuff: 'stoff' });
  for (const s of [-1, 1]) g.beam([3.42 + s * 0.1, 1.66, -1.68], [3.42 + s * 0.23, 1.2, -1.64], 0.05, 0x3f5d6b, { snow: 0, stuff: 'stoff' });
}

/* ------------------------------------------------------------ Bewegtes */
/** Teile von `stollen`, die in der Kammer stehen */
export const KAMMERTEILE: ReadonlySet<string> = new Set(['wand', 'brocken', 'galerie', 'licht']);
/** Rückwand, hinter der es klopft. Wo Salome ihr Ohr anlegt, ist sie fast glatt. */
export const bruchwand = (g: Geo): void => {
  fels(g, 12, 6, (u, v) => {
    const x = (GW + 0.25) * (2 * u - 1), h = (GH + 0.2) * Math.sqrt(1 - Math.abs(2 * u - 1) ** 3.2) ** 0.62, rand = u === 0 || u === 1 || v === 1;
    const s = rand || v === 0 ? 0 : 0.2 * (jit(Math.round(u * 12) + 7, Math.round(v * 6)) - 0.5);
    return [x + s, 0.02 + h * v + s * 0.7, rand ? -0.12 : 0.42 * jit(Math.round(u * 12), Math.round(v * 6)) * (Math.hypot(x - 0.3, h * v - 1.05) < 0.6 ? 0.3 : 1)];
  }, [0xa4566e, 0xc5788a, 0x864b5b], { dick: 0.42 });
  // Rückplatte: Sie schließt die Öffnung zum Bahntunnel ganz.
  slab(g, Array.from({ length: 21 }, (_, i) => arch(GW + 0.08, GH + 0.08, (i / 20) * Math.PI)), 0.2, 0, 0, -0.3, C.salzTief, DRY);
  for (let i = 0; i < 22; i++) { const a = (0.04 + (0.92 * i) / 21) * Math.PI, q = 0.62 + 0.36 * jit(i, 4), [x, y] = arch(GW * q, GH * q, a), k = 0.4 + 0.6 * jit(i, 5); quarz(g, 0.13 * k, 0.8 * k, x, y, 0.05, ROSA[i % 5]!, { stuff: 'kristall', rx: 1.3 - 0.5 * (jit(i, 6) - 0.5), ry: x * 0.35 }); }
  // Kreidekreis: hier
  for (let i = 0; i < 11; i++) { const a = (i / 12) * TAU; g.box(0.13, 0.025, 0.012, 0.3 + Math.cos(a) * 0.27, 1.05 + Math.sin(a) * 0.27, 0.145, C.creme, { snow: 0, rz: a + Math.PI / 2 }); }
};
export const truemmer = (g: Geo): void => { for (let i = 0; i < 26; i++) brocken(g, 0.12 + 0.3 * jit(i, 1), (jit(i, 2) - 0.5) * 5.4 * (0.5 + 0.5 * jit(i, 8)) + Math.sign(jit(i, 2) - 0.5) * 1.3, 0.02, (jit(i, 3) - 0.4) * 1.5, ROSA[i % 5]!, { ry: i, rx: i * 2, stuff: i % 2 ? 'kristall' : 'stein' }); };
export const stablampen = (g: Geo): void => { for (const s of [-1, 1]) { g.cyl(0.03, 0.03, 0.9, s * STAB.x, 0, 0, C.eisen, DRY, 5); lampe(g, s * STAB.x, STAB.y - 0.05, 0); } };
