import { noise2 } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { AUF, BANK, BANK_RY, BECHER, BODEN, BUCHT, DECKEL, BANK_H, HOCKER, HOCKER_H, KISTE, MAST, R, TAFEL, TISCH, TOR } from './masse.ts';
import { C, DRY, jit, lamp, sheet, turn, windowAt } from '../salzstollen/kit.ts';

/** Thermoskanne als Rasthaus. Ihr Becher liegt daneben und hält das Streusalz trocken. */
const SCHNEE = 0xf3f6fb, ROT = 0xb3322c, CREME = 0xf0e4cb, STAHL = 0xb9c3ca;
const wand = (g: Geo, r: number, y0: number, y1: number, c: number, o: { flip?: boolean; stuff?: 'metall' | 'lack' } = {}): void =>
  sheet(g, 26, 1, (u, v): V3 => { const a = AUF + u * (Math.PI * 2 - 2 * AUF); return [Math.sin(a) * r, y0 + (y1 - y0) * v, Math.cos(a) * r]; }, c, { snow: 0.05, ...o });
export const FENSTER: readonly number[] = [-1.15, -0.4, 0.4, 1.15];

export const kanne: Model = {
  name: 'rasthaus', area: { x0: -4.8, x1: 10.4, z0: -3, z1: 3.9, top: 11.8 },
  base: (g) => {
    turn(g, [[R + 0.12, -1.2], [R + 0.12, 0.22], [R, 0.3]], 0, 0, 0, STAHL, { seg: 28, snow: 0.1, stuff: 'metall' });
    turn(g, [[R + 0.02, 0.14], [0, 0.14]], 0, 0, 0, C.holzDunkel, { seg: 28, snow: 0, stuff: 'bretter' });
    wand(g, R, 0.2, TOR, ROT);
    turn(g, [[R, TOR], [R, 5.95]], 0, 0, 0, ROT, { seg: 28, soft: true, snow: 0.05 });
    turn(g, [[R + 0.015, 5.95], [R + 0.015, 7.25]], 0, 0, 0, CREME, { seg: 28, soft: true, snow: 0.05 });
    turn(g, [[R, 7.25], [R, 8.3]], 0, 0, 0, ROT, { seg: 28, soft: true, snow: 0.05 });
    turn(g, [[R + 0.08, 8.3], [R + 0.08, 8.5], [2.55, 9], [1.95, 9.35], [1.95, 10.1]], 0, 0, 0, STAHL, { seg: 28, snow: 0.7, stuff: 'metall' });
    // Stopfen mit Ausgießer, darauf der Druckknopf
    turn(g, [[1.75, 10.1], [1.75, 11.1], [1.5, DECKEL], [0, DECKEL]], 0, 0, 0, CREME, { seg: 22, snow: 0.1 });
    turn(g, [[0.86, DECKEL - 0.04], [0.82, DECKEL + 0.16], [0.7, DECKEL + 0.16], [0.7, DECKEL]], 0, 0, 0, C.eisen, { seg: 18, snow: 0, stuff: 'metall' });
    g.beam([0.9, 10.5, 1], [1.75, 11, 1.9], 0.34, CREME, { snow: 0.3 });
    // Henkel
    const h: V3[] = [[-2.6, 7.7, 0], [-3.9, 7.6, 0], [-4.5, 6.9, 0], [-4.6, 5.2, 0], [-4.4, 3.5, 0], [-3.8, 2.85, 0], [-2.6, 2.7, 0]];
    for (let i = 1; i < h.length; i++) { g.beam(h[i - 1]!, h[i]!, 0.27, CREME, { snow: 0.4 }); g.ball(0.27, ...h[i]!, CREME, { snow: 0.4 }, 8); }
    // Fensterringe im Schlafstock
    for (const a of FENSTER) turn(g, [[0.5, 0], [0.5, 0.12], [0.36, 0.12]], Math.sin(a) * R, 4.75, Math.cos(a) * R, STAHL, { seg: 14, rx: Math.PI / 2, ry: a, snow: 0.2 });
    // Markise
    for (let i = 0; i < 9; i++) sheet(g, 1, 1, (u, v): V3 => { const a = -0.98 + ((i + u) / 9) * 1.96, r = R + 0.02 + v * 1.15; return [Math.sin(a) * r, TOR + 0.35 - v * 0.42, Math.cos(a) * r]; }, i % 2 ? CREME : ROT, { snow: 0.75, flip: true });
    becher(g);
    verwehung(g);
  },
  detail: (g) => {
    // Kartengrund auf dem hellen Band: eine Reihe Eiskristalle
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; for (let k = 0; k < 3; k++) g.box(0.07, 0.8, 0.03, Math.sin(a) * (R + 0.03), 6.2, Math.cos(a) * (R + 0.03), i % 2 ? ROT : C.petrol, { ry: a, rz: (k * Math.PI) / 3, snow: 0 }); }
    for (const s of [-1, 1]) g.box(0.16, TOR - 0.1, 0.16, Math.sin(s * AUF) * R, 0.2, Math.cos(s * AUF) * R, C.holz, { ry: s * AUF, snow: 0, stuff: 'holz' });
    g.at(BANK[0], 0, BANK[1], BANK_RY, () => {
      g.box(1.7, 0.08, 0.44, 0, BANK_H - 0.08, 0, C.holz, { snow: 0.3, stuff: 'holz' });
      for (const s of [-0.65, 0.65]) g.box(0.1, BANK_H - 0.08, 0.36, s, 0, 0, C.holzDunkel, { snow: 0 });
    });
    kram(g);
    for (let i = 0; i < 40; i++) { const a = jit(i, 1) * 3 - 1.5, d = 2.4 + jit(i, 2) * 1.4, k = 0.05 + jit(i, 3) * 0.1; g.box(k, k, k, 7.4 + Math.sin(a) * d * 0.7, 0, 0.6 + Math.cos(a) * d * 0.9, i % 3 ? C.salz : C.salzHell, { ry: i, snow: 0 }); }
  },
  parts: [], pose: () => ({}),
  lamps: [lamp(0, 2.6, 4.2, 13, 1), lamp(7.8, 2, 3.4, 8, 0.6, 0xff9fae), lamp(MAST[0], 3, MAST[1] + 0.4, 9, 0.7, 0xffb040)],
  windows: FENSTER.map((a) => windowAt(Math.sin(a) * (R + 0.04), 4.75, Math.cos(a) * (R + 0.04), a, 0.52, 0.52, 0)),
  signs: [
    { text: 'Zum zweiten Aufguss', w: 3.6, h: 0.6, o: { bg: '#f0e4cb', fg: '#8c2622', px: 100 }, at: [0, 3.95, R + 0.42], ry: 0 },
    { text: 'Suppe\nKleine Suppe\nMehr Suppe', w: 1.16, h: 1.2, o: { bg: '#2c3331', fg: '#f7efdc', px: 170, border: '' }, at: [TAFEL[0] + 0.013, 0.84, TAFEL[1] + 0.036], ry: 0.35, rx: -0.16 },
  ],
  smokes: [],
};
function becher(g: Geo): void {
  g.at(BECHER.u, BECHER.y + 0.15, BECHER.v, BECHER.ry, () => {
    const o = { rx: Math.PI / 2, seg: 24 } as const;
    turn(g, [[0, 0], [1.9, 0], [2.1, 0.2], [2.5, 4.3]], 0, 0, 0, ROT, { ...o, snow: 0.8 });
    turn(g, [[2.5, 4.3], [2.56, 4.42], [2.36, 4.42], [2.36, 4.3]], 0, 0, 0, STAHL, { ...o, snow: 0.3 });
    turn(g, [[2.36, 4.35], [2, 0.3], [0, 0.3]], 0, 0, 0, STAHL, { ...o, snow: 0, stuff: 'metall' });
    // Rosa Streusalz aus dem Stollen
    sheet(g, 14, 6, (u, v): V3 => { const z = 0.5 + v * 5.2, halb = 1.25 + 0.75 * Math.max(0, Math.min(1, (z - 4.35) / 0.7)), x = (2 * u - 1) * halb, k = Math.max(0, 1 - (2 * u - 1) ** 2) * Math.max(0, 1 - Math.max(0, v - 0.35) / 0.65); return [x, -2.3 + 0.35 * (1 - v) + k * 2.1 + 0.12 * jit(Math.round(u * 14) + Math.round(v * 6) * 15), z]; }, C.salz, { flip: true, snow: 0, tint: (u, v) => 0.86 + 0.2 * jit(Math.round(u * 14) * 7 + Math.round(v * 6), 4) });
    for (let i = 1, p: V3[] = [[2.2, 0.5, 1], [3.3, 0.9, 1.1], [3.6, 0.8, 2], [3.4, 0.7, 3], [2.4, 0.4, 3.3]]; i < p.length; i++) { g.beam(p[i - 1]!, p[i]!, 0.2, CREME, { snow: 0.4 }); g.ball(0.2, ...p[i]!, CREME, { snow: 0.4 }, 7); }
  });
  for (const s of [-1, 1]) g.box(0.55, 0.55, 2.4, 7.7 + s * 1.35, -0.12, -0.7, C.holzDunkel, { rz: s * 0.35, snow: 0.3, stuff: 'holz' });
}

/* ------------------------------------------------------------ Gaststube */
/** Verspiegelt, wie es innen in jeder Thermoskanne ist */
export function haut(g: Geo): void {
  wand(g, R - 0.12, 0.15, TOR, 0xaab6bd, { flip: true, stuff: 'metall' });
  turn(g, [[0, TOR - 0.02], [R - 0.1, TOR - 0.02]], 0, 0, 0, C.holz, { seg: 24, snow: 0, stuff: 'bretter' });
  turn(g, [[R - 0.1, 0.17], [0, 0.17]], 0, 0, 0, C.holz, { seg: 24, snow: 0, stuff: 'bretter' });
}
export function stube(g: Geo): void {
  const F = BODEN, S = { snow: 0 } as const;
  g.box(2.5, 0.9, 0.5, 0.2, F, -0.95, C.petrol, { ...S, stuff: 'holz' }).box(2.7, 0.08, 0.66, 0.2, F + 0.9, -0.95, C.holzDunkel, { ...S, stuff: 'holz' });
  for (let i = 0; i < 5; i++) g.box(0.4, 0.62, 0.03, -0.75 + i * 0.48, F + 0.14, -0.69, C.petrolDunkel, S);
  // Die Wirtin ist klein und steht auf einer Suppenkiste.
  g.box(1.1, KISTE, 0.5, 0.45, F, -1.55, C.holz, { ...S, stuff: 'bretter' });
  // Suppentopf, größer als nötig
  turn(g, [[0.36, 0], [0.42, 0.08], [0.42, 0.42], [0.46, 0.45], [0.39, 0.45], [0.38, 0.36], [0, 0.36]], -0.45, F + 0.98, -0.95, C.chrom, { seg: 16, snow: 0, stuff: 'metall' });
  turn(g, [[0.385, 0.38], [0, 0.38]], -0.45, F + 0.98, -0.95, 0xd98a35, { seg: 14, snow: 0 });
  g.beam([-0.4, F + 1.3, -0.9], [-0.05, F + 1.85, -0.75], 0.025, C.holz, S);
  // Bord mit Bechern
  for (const y of [1.6, 2.15]) { g.box(2.6, 0.05, 0.26, 0.1, F + y, -2.1, C.holzDunkel, { ...S, stuff: 'holz' }); for (let i = 0; i < 8; i++) g.cyl(0.09, 0.075, 0.19, -1 + i * 0.31, F + y + 0.05, -2.1, [ROT, CREME, C.petrol, 0xd9a02c][(i + (y > 2 ? 1 : 0)) % 4]!, S, 9); }
  // Kanonenofen
  g.cyl(0.36, 0.4, 0.95, -1.85, F + 0.1, 0.15, C.eisen, S, 14); g.cyl(0.42, 0.42, 0.06, -1.85, F + 1.05, 0.15, C.eisen, S, 14);
  g.cyl(0.09, 0.09, 2.1, -1.95, F + 1.05, 0, C.eisen, S, 8); g.box(0.3, 0.24, 0.03, -1.67, F + 0.4, 0.47, 0xff8a3c, { snow: 0, glow: 1.6, ry: 0.5 });
  // Tisch mit Decke, zwei Hocker, zwei Teller
  g.cyl(0.62, 0.62, 0.06, TISCH[0], F + 0.72, TISCH[1], C.holz, S, 16); g.cyl(0.64, 0.68, 0.2, TISCH[0], F + 0.57, TISCH[1], ROT, S, 16); g.cyl(0.07, 0.1, 0.72, TISCH[0], F, TISCH[1], C.holzDunkel, S, 8);
  for (const [x, z] of HOCKER) { g.cyl(0.22, 0.22, 0.07, x, F + HOCKER_H - 0.07, z, C.holz, S, 12); for (let i = 0; i < 3; i++) g.beam([x, F + HOCKER_H - 0.07, z], [x + Math.sin(i * 2.1) * 0.2, F, z + Math.cos(i * 2.1) * 0.2], 0.03, C.holzDunkel, S); }
  for (const [x, z] of HOCKER.map(([u, v]) => [TISCH[0] + (u - TISCH[0]) * 0.36, TISCH[1] + (v - TISCH[1]) * 0.36] as const)) { turn(g, [[0.08, 0], [0.17, 0.08], [0.15, 0.08], [0, 0.03]], x, F + 0.78, z, CREME, { seg: 12, snow: 0 }); g.cyl(0.13, 0.13, 0.01, x, F + 0.83, z, 0xd98a35, S, 12); }
  // Leiter in den Schlafstock, Fahrermantel am Haken
  for (const s of [-0.2, 0.2]) g.beam([1.9 + s * 0.6, F, -1.25 + s * 0.8], [2 + s * 0.6, TOR, -1.35 + s * 0.8], 0.035, C.holz, S);
  for (let i = 1; i < 9; i++) g.beam([1.8, F + i * 0.34, -1.43], [2.05, F + i * 0.34, -1.12], 0.025, C.holz, S);
  g.box(0.42, 0.85, 0.16, -1.45, F + 1.1, -1.75, 0xe8892a, { ...S, ry: 0.7 });
  g.beam([0, TOR, 0.3], [0, F + 2.55, 0.3], 0.015, C.dunkel, S); turn(g, [[0.34, 0], [0.12, 0.22], [0, 0.24]], 0, F + 2.35, 0.3, ROT, { seg: 14, snow: 0 }); g.ball(0.1, 0, F + 2.36, 0.3, 0xffe2a8, { snow: 0, glow: 3, stuff: 'birne' }, 8);
}
/** Mast mit Drehlicht: Wo es blinkt, ist der Pflug zu Hause. */
export function mast(g: Geo): void { g.cyl(0.07, 0.1, 3.4, 0, -0.3, 0, C.holzDunkel, DRY, 7); g.cyl(0.16, 0.2, 0.1, 0, 3.05, 0, C.eisen, DRY, 10); g.ball(0.17, 0, 3.25, 0, 0xffab2e, { snow: 0, glow: 2.4, sy: 1.2 }, 9); }

/** Schnee, den der Wind an Kanne und Becher gelegt hat. Vor dem Eingang ist gefegt. */
function verwehung(g: Geo): void {
  sheet(g, 30, 3, (u, v): V3 => {
    const a = AUF + 0.2 + u * (Math.PI * 2 - 2 * AUF - 0.4), rand = Math.min(1, Math.min(u, 1 - u) * 9), n = noise2(Math.sin(a) * 2.1 + 4, Math.cos(a) * 2.1), r = R + 0.08 + v * (0.45 + 0.75 * n) * rand;
    return [Math.sin(a) * r, (0.25 + 0.75 * n) * rand * (1 - v) ** 1.6 - 0.04, Math.cos(a) * r];
  }, SCHNEE, { snow: 1, flip: true });
  for (const [u, v, r, h, s] of [[5.35, -0.4, 0.9, 0.62, 1.9], [10.05, -0.2, 0.85, 0.75, 1.8], [7.6, -2.9, 2, 0.8, 0.45]] as const) g.ball(1, u, -0.05, v, SCHNEE, { snow: 1, sx: r, sy: h, sz: r * s, ry: 0.16 }, 12);
}
/** Was auf einem Räumhof herumsteht */
function kram(g: Geo): void {
  // Tafel
  g.at(TAFEL[0], 0, TAFEL[1], 0.35, () => {
    g.box(1.3, 1.42, 0.05, 0, 0.12, 0, C.holz, { rx: -0.16, snow: 0.5, stuff: 'holz' }).box(1.18, 1.24, 0.03, 0, 0.21, 0.02, 0x2c3331, { rx: -0.16, snow: 0 });
    for (const s of [-0.55, 0.55]) g.beam([s, 1.4, -0.24], [s, -0.05, -0.62], 0.035, C.holzDunkel, { snow: 0.2 });
  });
  // Milchkannen
  for (const [u, v, k] of [[2.38, 2.5, 1], [2.82, 2.12, 0.86]] as const) {
    turn(g, [[0.21, 0], [0.22, 0.04], [0.22, 0.42], [0.12, 0.56], [0.12, 0.64], [0.16, 0.66], [0.16, 0.71], [0, 0.73]], u, -0.02, v, STAHL, { seg: 14, snow: 0.5, stuff: 'metall', sx: k, sy: k, sz: k });
    for (const s of [-1, 1]) g.beam([u + s * 0.13 * k, 0.6 * k, v], [u + s * 0.24 * k, 0.42 * k, v], 0.022, STAHL, DRY);
  }
  // Holzstapel unter dem Henkel
  for (let y = 0; y < 5; y++) for (let i = 0; i < 9 - (y % 2); i++) {
    const v = -1.45 + (i + (y % 2) * 0.5) * 0.24, r = 0.105 + jit(i, y) * 0.02, x = -4.15 + (jit(i, y + 9) - 0.5) * 0.12, h = 0.1 + y * 0.2;
    g.beam([x - 0.45, h, v], [x + 0.45, h, v], r, C.holzDunkel, { snow: y === 4 ? 0.9 : 0.1 });
    for (const s of [-1, 1]) g.beam([x + s * 0.44, h, v], [x + s * 0.462, h, v], r * 0.84, 0xdcb27c, DRY);
  }
  // Schneeschaufeln an der Wand
  for (const [a, c] of [[-0.99, 0xe8892a], [-1.13, 0x2f6fa3]] as const) {
    const s = Math.sin(a), k = Math.cos(a);
    g.beam([s * (R + 0.5), 0.35, k * (R + 0.5)], [s * (R + 0.09), 1.75, k * (R + 0.09)], 0.028, C.holz, DRY);
    g.box(0.46, 0.44, 0.04, s * (R + 0.55), 0, k * (R + 0.55), c, { ry: a, rx: -0.28, snow: 0.35 });
  }
  // Fass mit Schneestangen
  const [u, v] = [MAST[0] + 0.1, MAST[1] - 1.1];
  turn(g, [[0.26, 0], [0.31, 0.32], [0.26, 0.64], [0.22, 0.64], [0.22, 0.5], [0, 0.5]], u, -0.03, v, C.holzDunkel, { seg: 12, snow: 0.3, stuff: 'holz' });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, dx = Math.sin(a) * 0.12, dz = Math.cos(a) * 0.12, p = (h: number): V3 => [u + dx * (0.6 + h), 0.3 + h, v + dz * (0.6 + h)];
    for (let k = 0; k < 4; k++) g.beam(p(k * 0.42), p(k * 0.42 + 0.42), 0.026, k % 2 ? 0xf4f1ea : ROT, DRY);
  }
}
/** Festgefahrener Schnee der Bucht und die Reifenspuren hinein und hinaus. Alles liegt auf dem Gelände, `boden` gibt dessen Höhe. */
export function spuren(g: Geo, boden: (u: number, v: number) => V3): void {
  const { u, v, w, d } = BUCHT, auf = (a: number, b: number, h: number): V3 => { const p = boden(a, b); return [p[0], p[1] + h, p[2]]; };
  const bogen = (a: number): number => { const k = Math.max(0, Math.min(1, (Math.abs(a - u) - w / 2) / 5)); return v + 2.7 * k * k * (3 - 2 * k); };
  sheet(g, 22, 5, (a, b) => { const rand = 1 - Math.abs(2 * a - 1) ** 6; return auf(u + (a - 0.5) * (w + 1.8), v + (0.5 - b) * (d + 0.5) * (0.6 + 0.4 * rand), 0.025); }, 0xdfe4ea, { snow: 0, tint: (a, b) => 0.9 + 0.12 * noise2(a * 9, b * 4 + 3) });
  for (const s of [-0.42, 0.42]) sheet(g, 72, 1, (a, b) => { const x = u - 6.1 + a * 11.5; return auf(x, bogen(x) + s + (0.5 - b) * 0.26, 0.045); }, 0xbcc5cf, { snow: 0, tint: (a) => (Math.round(a * 72) % 2 ? 0.84 : 1.08) });
}

/** Druckknopf auf dem Deckel */
export const knopf = (g: Geo): void => turn(g, [[0.64, -0.2], [0.64, 0.3], [0.5, 0.44], [0, 0.47]], 0, 0, 0, C.messing, { seg: 18, snow: 0, stuff: 'metall' });
/** Ein Drittel des Schnees auf dem Deckel, um seine Mitte herum gebaut */
export const SCHOLLE_R = 1.25;
export function scholle(g: Geo): void {
  const ort = (a: number, r: number, h: number): V3 => [Math.sin(a) * r, h, Math.cos(a) * r - SCHOLLE_R], w = Math.PI / 3 - 0.02;
  sheet(g, 9, 5, (u, v) => { const a = (2 * u - 1) * w, r = 1.66 - v * 0.76, rand = Math.min(1, (0.5 - Math.abs(u - 0.5)) * 9); return ort(a, r, Math.sin(Math.min(1, v * 1.5) * Math.PI * 0.5) * (0.32 + 0.16 * noise2(a * 3, r * 3)) * rand * (v === 1 ? 0.3 : 1)); }, SCHNEE, { snow: 1 });
}
/** Ein Dampfwölkchen, fest wie Watte: Nur so hebt es sich am Tag vom Schnee ab. */
export function watte(g: Geo): void {
  for (const [x, y, z, r] of [[0, 0, 0, 0.62], [0.5, -0.12, 0.12, 0.42], [-0.48, -0.08, -0.1, 0.45], [0.1, 0.34, 0.2, 0.42], [-0.12, -0.05, 0.45, 0.38], [0.15, 0.05, -0.42, 0.4]] as const) g.ball(r, x, y, z, 0xffffff, DRY, 9);
}
/** Rodelspur vom Hang hinter der Kanne, unten steht noch der Schlitten. Rechts daneben ging jemand wieder hinauf. */
export function rodelspur(g: Geo, boden: (u: number, v: number) => V3): void {
  const bahn = (t: number): readonly [number, number] => [20.5 - 17.5 * t, -16.5 + 8 * t + 2.4 * Math.sin(t * 5.2)];
  const auf = (t: number, quer: number, h: number): V3 => {
    const [a, b] = bahn(t), [c, d] = bahn(t + 0.01), l = Math.hypot(c - a, d - b), p = boden(a - ((d - b) / l) * quer, b + ((c - a) / l) * quer);
    return [p[0], p[1] + h, p[2]];
  };
  for (const s of [-0.24, 0.24]) sheet(g, 60, 1, (u, v) => auf(u, s + (v - 0.5) * 0.16, 0.04), 0xb4bfcc, DRY);
  for (let i = 0; i < 34; i++) { const [x, y, z] = auf(0.04 + i / 37, 1.1 + (i % 2) * 0.24, 0.015); g.ball(1, x, y, z, 0xaab6c4, { snow: 0, sx: 0.13, sy: 0.03, sz: 0.09 }, 6); }
  const [x, y, z] = auf(1, 0, 0), [a, , c] = auf(1.03, 0, 0);
  g.at(x, y, z, Math.atan2(a - x, c - z), () => {
    for (const s of [-0.24, 0.24]) { g.beam([s, 0.05, -0.55], [s, 0.05, 0.5], 0.03, ROT, DRY); g.beam([s, 0.05, 0.5], [s, 0.3, 0.72], 0.03, ROT, DRY); for (const k of [-0.35, 0.3]) g.beam([s, 0.05, k], [s, 0.26, k], 0.025, ROT, DRY); }
    for (let i = -2; i <= 2; i++) g.box(0.1, 0.04, 1.15, i * 0.12, 0.26, 0, C.holz, { snow: 0.3, stuff: 'holz' });
  });
}
