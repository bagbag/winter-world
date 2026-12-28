import type { Geo } from '../../../view/geo.ts';
import { makeRng } from '../../../core/math.ts';
import type { InteriorPlan, Level } from '../../contract.ts';
import { buch, kerze, polster, zweig } from '../../einrichtung.ts';
import { HUE, digits, dot, hoop, line, match, patch, sheet, signAt, turn, type SignSpot, type V3 } from '../kit.ts';
import { mug, oilLamp, oilskin, matchboxBed, pendant, planks, pot, spool, stroke, thimbleStove, wall, type Hole } from '../raum.ts';

/* Wo Quast wohnt, wenn er nicht oben steht: seine Stube im Wärterhaus und das Treppenhaus in der untersten Garnrolle. */

/* ---------------------------------------------------------- Wärterhaus */
/** Öffnungen der Vorderwand, lokal zum Haus: Scheibe in der Tür, großes Fenster */
export const HUT_FRONT: readonly Hole[] = [[-0.99, -0.51, 1.28, 1.76], [0.0, 1.5, 0.95, 2.02]];
const W = 1.7, F = 0.23, TOP = 2.31, BACK = -2.26, FRONT = 1.01;
const LAMP: V3 = [0.02, 1.84, -0.5], TABLE = [1.32, -0.3] as const, CANDLE: V3 = [TABLE[0] + 0.14, F + 0.56, TABLE[1] - 0.16], STOVE = [1.15, -1.8] as const;
/** Der Sessel, in dem er tagsüber schläft: Sitz und Blickrichtung, lokal zum Haus */
export const ARMCHAIR = { at: [0.56, F + 0.05, -0.92] as V3, ry: 0.22 } as const;

export const hutPlan = (awake: Level): InteriorPlan => ({
  box: { x0: -W, x1: W, y0: F, y1: TOP, z0: BACK, z1: FRONT },
  lights: [
    { kind: 'fenster', at: [0.75, 1.48, FRONT], size: [1.5, 1.07], ry: Math.PI, power: 1.5 }, { kind: 'fenster', at: [-0.75, 1.52, FRONT], size: [0.48, 0.48], ry: Math.PI },
    { kind: 'lampe', at: LAMP, power: 0.9, on: awake }, { kind: 'kerze', at: [CANDLE[0], CANDLE[1] + 0.2, CANDLE[2]], power: 0.35 },
    { kind: 'ofen', at: [STOVE[0], F + 0.28, STOVE[1] + 0.36], power: 0.6 },
  ],
});
export const hutShell = (g: Geo): void => {
  // Innen mit alten Zeitungen tapeziert, darunter Latten
  const low = 0.92, side = (x: number, ry: number) => g.at(x, 0, (BACK + FRONT) / 2, ry, () => { const l = (FRONT - BACK) / 2; wall(g, -l, l, F, low, -0.012, 0.024, [], 0x7a3f34, { stuff: 'latten' }); wall(g, -l, l, low, TOP, -0.012, 0.024, [], 0xe6d6b4, { stuff: 'putz' }); g.box(l * 2, 0.035, 0.03, 0, low - 0.02, 0.012, HUE.wood, { stuff: 'holz' }); });
  side(-W, Math.PI / 2);
  side(W, -Math.PI / 2);
  // Innen 5 mm weitere Öffnungen als außen, sonst lägen die Laibungen beider Häute aufeinander.
  for (const [z, holes] of [[BACK - 0.012, []], [FRONT + 0.012, HUT_FRONT]] as const) { wall(g, -W, W, F, low, z, 0.024, [], 0x7a3f34, { stuff: 'latten' }); wall(g, -W, W, low, TOP, z, 0.024, holes.map(([a, b, c, d]) => [a - 0.005, b + 0.005, c - 0.005, d + 0.005] as const), 0xe6d6b4, { stuff: 'putz' }); }
  g.box(W * 2, 0.035, 0.03, 0, low - 0.02, BACK + 0.012, HUE.wood, { stuff: 'holz' });
  g.box(W * 2, 0.03, FRONT - BACK, 0, TOP, (BACK + FRONT) / 2, 0xc9a06a, { stuff: 'bretter' });
  planks(g, -W, W, BACK, FRONT, F + 0.004, 73, (x, z) => (x < 0 && z > 0) || Math.hypot(x - 0.5, z + 0.5) < 0.4);
  thimbleStove(g, STOVE[0], F, STOVE[1], TOP);
  // Das Bett ist gemacht. Er kommt nie so weit.
  matchboxBed(g, 1.6, 0.7, -0.24, F, -1.88, 0.3, HUE.paper);
  polster(g, 1.5, 0.12, 0.6, -0.24, F + 0.22, -1.88, HUE.flour);
  polster(g, 1.1, 0.12, 0.68, -0.02, F + 0.28, -1.87, HUE.band);
  for (let i = 0; i < 12; i++) g.box(0.15, 0.006, 0.15, -0.46 + (i % 6) * 0.175, F + 0.399, -2.02 + Math.floor(i / 6) * 0.3 + (i % 2) * 0.05, [HUE.rule, HUE.cream, HUE.glass, HUE.paper][(i * 3) % 4]!, { stuff: 'stoff' });
  polster(g, 0.28, 0.12, 0.5, -0.82, F + 0.33, -1.88, HUE.cream);
  // Ohrensessel, Lehne nach hinten
  g.at(ARMCHAIR.at[0], F, ARMCHAIR.at[2], ARMCHAIR.ry, () => {
    const c = 0x2f6a62;
    polster(g, 0.6, 0.2, 0.52, 0, 0.1, 0, c);
    polster(g, 0.42, 0.1, 0.44, 0, 0.25, 0.04, 0x3f8276);
    polster(g, 0.58, 0.78, 0.16, 0, 0.24, -0.27, c, { rx: -0.1 });
    for (const s of [-1, 1]) { polster(g, 0.13, 0.32, 0.5, s * 0.3, 0.2, 0, c); polster(g, 0.1, 0.36, 0.2, s * 0.27, 0.66, -0.2, c, { rx: -0.1 }); g.cyl(0.03, 0.02, 0.12, s * 0.23, 0, 0.18, HUE.woodDark, {}, 6); }
  });
  // Tisch aus einer Garnrolle, Fußschemel davor
  turn(g, [[0.2, 0], [0.2, 0.05], [0.09, 0.1], [0.09, 0.44], [0.32, 0.5], [0.34, 0.53], [0.32, 0.56], [0, 0.56]], TABLE[0], F, TABLE[1], HUE.wood, { seg: 16, stuff: 'holz' });
};
/** Zeitungsstapel mit Schnur, von gestern */
const papers = (g: Geo, x: number, y: number, z: number, n: number, ry: number): void => g.at(x, y, z, ry, () => {
  for (let i = 0; i < n; i++) g.box(0.27, 0.028, 0.2, (i % 2) * 0.012, i * 0.029, (i % 3) * 0.007, i % 2 ? 0xf0e6d0 : 0xdfd3ba);
  const t = n * 0.029 + 0.001;
  patch(g, 0.2, 0.03, 0, t, -0.06, HUE.ink, { rx: -Math.PI / 2 });
  patch(g, 0.09, 0.07, -0.055, t, 0.015, 0x8fa3b0, { rx: -Math.PI / 2 });
  for (let i = 0; i < 3; i++) patch(g, 0.09, 0.008, 0.055, t, -0.01 + i * 0.025, 0x8a8178, { rx: -Math.PI / 2 });
  if (n > 2) g.box(0.012, t + 0.004, 0.215, 0.09, 0, 0.005, HUE.band);
});
export const hutLoose = (g: Geo): void => {
  const r = makeRng(1915), table = F + 0.56;
  pendant(g, LAMP, TOP, HUE.paper, 0.22);
  // Auf dem Bett wohnen die Zeitungen
  papers(g, -0.3, F + 0.405, -1.92, 7, 0.1);
  papers(g, 0.06, F + 0.405, -1.86, 4, -0.2);
  papers(g, 0.34, F + 0.405, -1.95, 2, 0.35);
  papers(g, 0.02, F + 0.005, -0.3, 1, 0.5);
  // Swantjes blauer Topf: Suppe von gestern
  pot(g, STOVE[0] + 0.02, F + 0.59, STOVE[1] + 0.07, HUE.paper);
  g.beam([STOVE[0] + 0.1, F + 0.74, STOVE[1] + 0.12], [STOVE[0] + 0.2, F + 0.94, STOVE[1] + 0.2], 0.01, HUE.wood);
  // Tisch: Kerze, Tee, Leserbriefe. Es ist jedes Mal derselbe.
  turn(g, [[0.075, 0], [0.08, 0.015], [0.03, 0.02]], CANDLE[0], table, CANDLE[2], HUE.brass, { seg: 9, stuff: 'metall' });
  kerze(g, CANDLE[0], table + 0.012, CANDLE[2], 0.17, { r: 0.028, seed: 4 });
  mug(g, TABLE[0] + 0.12, table, TABLE[1] + 0.14, HUE.band, 0.5);
  for (let i = 0; i < 3; i++) patch(g, 0.17, 0.12, TABLE[0] - 0.12 + i * 0.012, table + 0.003 + i * 0.002, TABLE[1] + 0.02 + i * 0.012, HUE.flour, { rx: -Math.PI / 2, ry: -0.2 + i * 0.14 });
  patch(g, 0.08, 0.014, TABLE[0] - 0.1, table + 0.009, TABLE[1] + 0.04, HUE.ink, { rx: -Math.PI / 2, ry: 0.08 });
  g.cyl(0.005, 0.004, 0.16, TABLE[0] - 0.02, table + 0.01 - 0.07, TABLE[1] + 0.16, 0x2c5676, { rz: 1.5, ry: 0.6 }, 5);
  for (const [x, z] of [[0.98, 0.1], [1.12, 0.28], [0.86, 0.36], [1.3, 0.2]] as const) g.ball(0.045, x, F + 0.04, z, HUE.flour, { sy: 0.8, ry: x * 9 }, 5);
  // Ausgeschnittene Widersprüche an der Wand, seine Antworten auf den Wetterbericht
  for (const [x, y, w, h, a] of [[-0.62, 1.42, 0.2, 0.26, 0.05], [-0.36, 1.2, 0.24, 0.17, -0.06], [-0.6, 1.14, 0.18, 0.16, -0.03]] as const) {
    patch(g, w, h, x, y, BACK + 0.004, 0xf2ead6, { rz: a });
    for (let i = 0; i < 3; i++) patch(g, w * 0.76, 0.01, x, y + h * 0.25 - i * h * 0.24, BACK + 0.006, 0x8a8178, { rz: a });
    dot(g, 0.012, x, y + h * 0.42, BACK + 0.009, HUE.band);
  }
  // Strichliste der Laternengrüße vom Hafen, darüber die Laterne
  g.at(-1.2, 1.2, BACK, 0, () => {
    g.box(0.6, 0.62, 0.02, 0, 0, 0.01, 0x33463f, { stuff: 'stein' });
    for (const s of [-1, 1]) g.box(0.03, 0.66, 0.03, s * 0.31, -0.02, 0.012, HUE.wood, { stuff: 'holz' });
    dot(g, 0.045, 0, 0.5, 0.023, HUE.rule);
    stroke(g, [[-0.035, 0.44], [0.035, 0.44], [0.035, 0.555], [0, 0.585], [-0.035, 0.555], [-0.035, 0.44]], 0.01, 0.024, HUE.flour);
    for (let n = 0; n < 28; n++) { const b = Math.floor(n / 5), k = n % 5, x = -0.2 + (b % 3) * 0.16, y = 0.36 - Math.floor(b / 3) * 0.15; stroke(g, k < 4 ? [[x + k * 0.026, y], [x + k * 0.026 + 0.005, y - 0.09]] : [[x - 0.018, y - 0.075], [x + 0.1, y - 0.015]], 0.011, 0.023, HUE.flour); }
  });
  // Vorhang gegen den Tag. Er klemmt seit dem Sommer.
  g.beam([-0.12, 2.12, FRONT - 0.07], [1.62, 2.12, FRONT - 0.07], 0.014, HUE.brass);
  for (let i = 0; i < 5; i++) g.cyl(0.045, 0.055, 1.28, -0.08 + i * 0.07, 0.83, FRONT - 0.07 + (i % 2) * 0.025, i % 2 ? 0x8f2620 : 0xa8302a, { stuff: 'stoff' }, 6);
  for (let i = 0; i < 2; i++) g.cyl(0.045, 0.05, 1.28 - i * 0.006, 1.5 + i * 0.065, 0.83, FRONT - 0.07, i ? 0x8f2620 : 0xa8302a, { stuff: 'stoff' }, 6);
  // Fensterbank: Wecker, für später gestellt, und ein Glas mit Zweigen
  g.box(1.1, 0.03, 0.16, 0.86, 0.93, FRONT - 0.06, HUE.wood, { stuff: 'holz' });
  g.cyl(0.06, 0.06, 0.05, 1.28, 0.995, FRONT - 0.09, HUE.brass, { rx: Math.PI / 2, stuff: 'metall' }, 11);
  dot(g, 0.05, 1.28, 1.02, FRONT - 0.117, HUE.flour, { ry: Math.PI });
  for (const s of [-1, 1]) g.ball(0.022, 1.28 + s * 0.035, 1.09, FRONT - 0.09, HUE.brass, {}, 5);
  turn(g, [[0.045, 0], [0.05, 0.1], [0.04, 0.12]], 0.44, 0.96, FRONT - 0.07, HUE.glass, { seg: 7, soft: true });
  for (let i = 0; i < 8; i++) zweig(g, [0.44, 1.05, FRONT - 0.07], [r.range(-0.8, 0.8), 1, r.range(-0.7, 0.2)], 0.19, r);
  for (const [x, y] of [[0.36, 1.14], [0.52, 1.17]] as const) g.ball(0.024, x, y, FRONT - 0.12, HUE.band, {}, 6);
  // Wolldecke über der Armlehne, Pantoffeln ordentlich, Stiefel nicht
  g.at(ARMCHAIR.at[0], F, ARMCHAIR.at[2], ARMCHAIR.ry, () => {
    polster(g, 0.18, 0.05, 0.34, 0.31, 0.5, 0.02, HUE.rule);
    polster(g, 0.05, 0.3, 0.33, 0.385, 0.22, 0.02, HUE.rule);
    for (const y of [0.3, 0.4]) g.box(0.054, 0.025, 0.334, 0.387, y, 0.02, HUE.band, { stuff: 'stoff' });
  });
  for (const s of [-1, 1]) { g.ball(0.05, 0.1 + s * 0.065, F + 0.035, -0.62, HUE.band, { sz: 1.8, sy: 0.7, stuff: 'stoff' }, 7); g.cyl(0.05, 0.045, 0.22, -1.5 + s * 0.08, F, 0.62 + s * 0.05, 0x2c5676, { rz: s > 0 ? 0 : 1.4 }, 7); }
  // Links: Ölzeug mit Pfütze, Bord mit Büchern und Buddel
  g.at(-W, 0, 0.35, Math.PI / 2, () => oilskin(g, 0, 1.55, 0, HUE.rule));
  patch(g, 0.34, 0.24, -1.5, F + 0.007, 0.32, 0x54361f, { rx: -Math.PI / 2 });
  g.box(0.2, 0.03, 0.9, -W + 0.1, 1.42, -0.75, HUE.woodDark, { stuff: 'holz' });
  for (let i = 0; i < 6; i++) g.box(0.14, 0.2 + (i % 3) * 0.03, 0.05, -W + 0.09, 1.45, -1.1 + i * 0.056, [HUE.paper, HUE.band, HUE.cream, HUE.glass, 0x6b3f35, HUE.rule][i]!, { stuff: 'stoff' });
  buch(g, -W + 0.1, 1.45, -0.62, HUE.glass, 0.2);
  oilLamp(g, -W + 0.11, 1.45, -0.42, HUE.iron, 0.8);
  // Streichholzscheite im Korb
  turn(g, [[0.15, 0], [0.2, 0.2], [0.17, 0.2], [0.14, 0.04], [0, 0.04]], 0.72, F, -1.72, HUE.rope, { seg: 10, stuff: 'bretter' });
  for (let i = 0; i < 6; i++) match(g, [0.68 + (i % 3) * 0.04, F + 0.05, -1.76 + (i % 2) * 0.07], [0.58 + (i % 3) * 0.12, F + 0.42, -1.82 + (i % 2) * 0.16], 0.024);
};
export const hutSigns: readonly SignSpot[] = [
  signAt('Heute kommt morgen.', 0.44, 1.5, BACK + 0.012, 0, 1.1, 0.27, { bg: '#f3ead4', fg: '#7a2520', px: 200 }),
  signAt('Doch.', -0.34, 1.5, BACK + 0.012, 0, 0.26, 0.17, { bg: '#fffaf0', fg: '#23415c', border: '', px: 260 }),
];

/* --------------------------------------------------------- Treppenhaus */
/** Innenhaut und Höhe der untersten Rolle, vom Fuß des Turms */
export const STAIRWELL = { r: 2.86, floor: 0.86, top: 4.94 } as const;
const { floor: SF, top: ST } = STAIRWELL, BULB: V3 = [0.15, 3.95, 1.95], GLOW: V3 = [-1.85, SF + 0.78, -1.35];
export const stairwellPlan: InteriorPlan = {
  box: { x0: -STAIRWELL.r, x1: STAIRWELL.r, y0: SF, y1: ST, z0: -STAIRWELL.r, z1: STAIRWELL.r },
  lights: [
    ...[-0.75, 0.8, 2.6].map((a, i) => ({ kind: 'fenster', at: [Math.sin(a) * 2.84, [3.5, 2.7, 3.2][i]!, Math.cos(a) * 2.84], size: [0.72, 0.92], ry: a + Math.PI, power: 1.4 }) as const),
    { kind: 'lampe', at: BULB, power: 1.5 }, { kind: 'kerze', at: GLOW, power: 0.6 },
  ],
};
/** Wendeltreppe um ein Streichholz. Quast zählt die Stufen nach, die Nummern stehen darauf. Die Elf gibt es zweimal. */
export const stairwell = (g: Geo): void => {
  const n = 18, turnBy = 0.38, a0 = 1.5, rise = (ST - SF - 0.16) / n, rail: V3[] = [];
  turn(g, [[STAIRWELL.r, SF], [0, SF]], 0, 0, 0, 0x8a5b38, { seg: 28, stuff: 'bretter' });
  turn(g, [[0, ST], [STAIRWELL.r, ST]], 0, 0, 0, 0xc9a06a, { seg: 28, stuff: 'bretter' });
  g.cyl(0.15, 0.15, ST - SF, 0, SF, 0, HUE.wood, { stuff: 'holz' }, 10);
  for (let i = 0; i < n; i++) {
    const a = a0 + i * turnBy, y = SF + (i + 1) * rise;
    g.at(0, y, 0, a, () => {
      g.box(0.46, 0.05, 1.3, 0, -0.05, 0.76, i % 2 ? 0xd2a35c : HUE.wood, { stuff: 'holz' });
      patch(g, 0.3, 0.7, 0, 0.0045, 0.8, 0xe6c88e, { rx: -Math.PI / 2, stuff: 'holz' });
      digits(g, i < 11 ? i + 1 : i, 0, 0.0065, 1.18, 0.2, HUE.band, 'liegend');
      if (i < n - 3) g.box(0.03, 0.62, 0.03, 0, 0, 1.36, HUE.band);
    });
    if (i < n - 3) rail.push([Math.sin(a) * 1.36, y + 0.62, Math.cos(a) * 1.36]);
  }
  line(g, rail, 0.03, HUE.wood);
};
/** Was unten herumsteht: der Platz für Sturmnächte und Kerzenstummel, die zu schade zum Wegwerfen sind */
export const stairwellLoose = (g: Geo): void => {
  pendant(g, BULB, ST, HUE.glass, 0.26);
  // Sturmbank mit Decke, Laterne und einer Patience, die nie aufgeht
  g.at(-1.75, SF, -1.3, 0.93, () => {
    g.box(1.3, 0.05, 0.42, 0, 0.3, 0, HUE.wood, { stuff: 'holz' });
    for (const s of [-1, 1]) g.box(0.06, 0.3, 0.36, s * 0.55, 0, 0, HUE.woodDark, { stuff: 'holz' });
    polster(g, 0.5, 0.09, 0.4, -0.35, 0.35, 0, HUE.band);
    polster(g, 0.4, 0.3, 0.1, -0.35, 0.4, -0.17, HUE.paper, { rx: -0.2 });
    for (let i = 0; i < 6; i++) { patch(g, 0.09, 0.13, 0.12 + (i % 3) * 0.12, 0.354 + i * 0.0005, -0.07 + Math.floor(i / 3) * 0.16, HUE.flour, { rx: -Math.PI / 2 }); patch(g, 0.035, 0.035, 0.12 + (i % 3) * 0.12, 0.358, -0.07 + Math.floor(i / 3) * 0.16, i % 2 ? HUE.band : HUE.ink, { rx: -Math.PI / 2, ry: 0.78 }); }
    turn(g, [[0.05, 0.35], [0.05, 0.6], [0, 0.62]], 0.56, 0, -0.1, HUE.woodDark, { seg: 7 });
  });
  oilLamp(g, GLOW[0] + 0.4, SF + 0.62, GLOW[2] - 0.5, HUE.rule, 1.2);
  // Kerzenstummel, der Größe nach
  for (let i = 0; i < 5; i++) { const a = 1.0 + i * 0.27, h = 0.95 - i * 0.15; turn(g, [[0.19, 0], [0.18, h], [0.13, h + 0.05], [0, h - 0.02]], Math.sin(a) * 2.45, SF, Math.cos(a) * 2.45, i % 2 ? HUE.flour : HUE.cream, { seg: 10, soft: true }); g.cyl(0.012, 0.012, 0.12, Math.sin(a) * 2.45, SF + h - 0.03, Math.cos(a) * 2.45, HUE.ink, {}, 5); }
  // Fußmatte aus Tau, Eimer, Spiegelputztuch für den Löffel
  for (let i = 0; i < 3; i++) hoop(g, 0.12 + i * 0.1, 0.045, 0, SF + 0.012, 2.25, i % 2 ? 0xb58f5c : HUE.rope, { seg: 14, sy: 0.4, stuff: 'stoff' });
  turn(g, [[0.13, 0], [0.18, 0.28], [0.165, 0.28], [0.12, 0.03], [0, 0.03]], -1.35, SF, 1.9, HUE.steel, { seg: 11, stuff: 'metall' });
  g.box(0.26, 0.05, 0.16, -1.3, SF + 0.27, 1.95, HUE.salt, { ry: 0.5, rz: 0.3, stuff: 'stoff' });
  spool(g, 1.2, SF, 1.95, 0.34, HUE.band);
  sheet(g, 'seekarte', 6, 1, (u, v) => { const a = 3.7 + u * 0.62; return [Math.sin(a) * 2.82, SF + 1.35 + v * 0.85, Math.cos(a) * 2.82]; }, 0x9fc9d6, { both: true, stuff: 'putz' });
};
