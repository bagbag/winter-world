import { clamp, lerp } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { InteriorPlan } from '../../contract.ts';
import { kerze, polster } from '../../einrichtung.ts';
import { WARE, type Model, type Part, type Pose } from '../../model.ts';
import { C, DRY, VIERTEL, bare, bead, disc, lit, patch, paw, still, turn, windowAt, wire, zeichen, type P2 } from './kit.ts';
import { HOCKER, PFORTE, instrument as dialX } from './lage.ts';

/** Leitwarte: ein Mikrochip auf seinen Beinchen. Die Front ist offen, dahinter hängen die Zeiger der Stromviertel. */
const W = 14, D = 6, LOW = 0.5, TOP = 4.7, OPEN = 4.2, FLOOR = 0.72, LINTEL = 3.75, BACK = 0.3;
/** Höhe der sechs Instrumente an der Rückwand, Lage des großen auf dem Dach */
const DIAL_Y = 2.42, R = 0.47, BIG = { x: 2.9, y: TOP + 0.35, z: 0.9, w: 5, h: 3.7 } as const;
/** Zeigerwinkel: ohne Strom links am Anschlag, mit Strom rechts */
const swing = (v: number): number => lerp(0.95, -0.6, clamp(v));
const lampAt = (q: number, a: number): P2 => [dialX(q) + Math.sin(a) * 0.36, DIAL_Y - 0.1 - Math.cos(a) * 0.36];

/** Beinchen: tritt auf halber Höhe aus, knickt ab und steht im Lot */
const leg = (g: Geo, x: number, s: 1 | -1): void => {
  g.box(0.72, 0.18, 0.75, x, 2.5, s * (D / 2 + 0.3), C.zinn, { snow: 0.7 });
  g.box(0.72, 0.9, 0.18, x, 1.7, s * (D / 2 + 0.66), C.zinn, DRY);
  g.box(0.36, 1.8, 0.18, x, 0, s * (D / 2 + 0.66), C.zinn, DRY);
  g.box(1, 0.12, 0.9, x, 0, s * (D / 2 + 0.7), C.kupfer, { snow: 0.3 });
};
/** Rundinstrument mit Skala, Mitte im Ursprung */
const dial = (g: Geo, q: number): void => {
  const x = dialX(q), z = BACK;
  turn(g, [[0.62, 0], [0.62, 0.1], [0.55, 0.14], [0.55, 0.07], [0, 0.07]], 16, x, DIAL_Y, z, q === 5 ? 0x31608a : C.eisen, { rx: Math.PI / 2, stuff: 'metall' });
  // Von hinten beleuchtet, solange Strom da ist
  disc(g, 0.55, x, DIAL_Y, z + 0.075, C.skala, { glow: 0.22, stuff: 'birne' }, 16);
};
const needle = (q: number): Part => ({
  name: `zeiger${q}`, at: [dialX(q), DIAL_Y - 0.1, BACK + 0.11],
  // Hinten am Zeiger sitzt die rote Marke. Ohne Strom liegt sie über dem Lämpchen, sonst hinter der Blende.
  draw: (g) => {
    g.box(0.04, 0.5, 0.012, 0, -0.05, 0, C.rot, DRY);
    g.box(0.045, 0.27, 0.012, 0, -0.32, 0, C.eisen, DRY);
    disc(g, 0.1, 0, -0.36, 0.01, C.rot, still(1.5), 14);
  },
});

/* ---------------------------------------------------------------- Innen */
const HOLZ = { stuff: 'holz' } as const, FRONT = D / 2 - 0.15;
/** Zwei Hängelampen über dem Pult, Mitte der Birne */
const LAMPEN = [-1.9, 1.9] as const, BIRNE = [2.98, 1.75] as const;
/** Kerze am Ende des Pults. Ein Umspannwerk hat für den Fall der Fälle vorgesorgt. */
const NOTLICHT = [1.88, FLOOR + 0.88, 1.92] as const;
export const leitwartenLicht: InteriorPlan = {
  box: { x0: -OPEN, x1: OPEN, y0: FLOOR, y1: LINTEL, z0: BACK, z1: FRONT },
  lights: [
    { kind: 'fenster', at: [0, (LINTEL + FLOOR + 0.86) / 2, FRONT], size: [2 * OPEN, LINTEL - FLOOR - 0.86], ry: Math.PI, power: 0.8 },
    ...LAMPEN.map((x) => ({ kind: 'lampe', at: [x, BIRNE[0] - 0.12, BIRNE[1]], power: 1.5 }) as const),
    { kind: 'kerze', at: [NOTLICHT[0], NOTLICHT[1] + 0.28, NOTLICHT[2]], power: 0.5 },
  ],
};
/** Haut der Stube, dazu der Hocker, weil darauf jemand sitzt */
export function leitwarteFest(g: Geo): void {
  const d = FRONT - BACK, z = (FRONT + BACK) / 2;
  g.box(2 * OPEN, LINTEL - FLOOR, 0.02, 0, FLOOR, BACK, 0xd8c79c, { stuff: 'putz' });
  for (const s of [-1, 1]) g.box(0.02, LINTEL - FLOOR, d, s * OPEN, FLOOR, z, 0xc9b88c, { stuff: 'putz' });
  g.box(2 * OPEN, 0.02, d, 0, LINTEL - 0.02, z, C.creme, { stuff: 'latten' });
  g.box(2 * OPEN, 0.012, d, 0, FLOOR, z, 0x9a6638, { stuff: 'bretter' });
  const [hx, hz] = HOCKER;
  g.cyl(0.28, 0.28, 0.07, hx, FLOOR + 0.43, hz, C.rot, { stuff: 'stoff' }, 12);
  g.cyl(0.05, 0.05, 0.41, hx, FLOOR, hz, C.zinn, DRY, 6);
  g.cyl(0.24, 0.27, 0.05, hx, FLOOR, hz, C.eisen, DRY, 10);
}
/** Instrumente, Pult und was sich in dreißig Dienstjahren ansammelt */
export function leitwarteNah(g: Geo): void {
  for (let q = 0; q < VIERTEL; q++) {
    dial(g, q);
    const x = dialX(q), z = BACK + 0.085;
    for (let i = 0; i <= 6; i++) { const a = lerp(0.95, -0.95, i / 6), r = R - 0.02; patch(g, 0.025, i % 3 ? 0.08 : 0.14, x - Math.sin(a) * r, DIAL_Y - 0.1 + Math.cos(a) * r, z, i < 2 ? C.rot : C.tinte, { rz: a }); }
    const [lx, ly] = lampAt(q, 0.95), [bx, by] = lampAt(q, -0.6);
    disc(g, 0.092, lx, ly, z + 0.005, C.bernstein, still(1.7), 14);
    // Blende über der Ruhelage der roten Marke
    g.cyl(0.135, 0.135, 0.03, bx, by - 0.015, BACK + 0.135, q === 5 ? 0x31608a : C.eisen, { rx: Math.PI / 2, stuff: 'metall' }, 9);
    g.cyl(0.05, 0.05, 0.03, x, DIAL_Y - 0.115, BACK + 0.14, C.zinn, { rx: Math.PI / 2, snow: 0 }, 8);
    // Bildzeichen des Viertels
    g.box(0.56, 0.46, 0.04, x, 1.24, BACK + 0.02, C.creme);
    zeichen(g, q, x, 1.47, BACK + 0.05, 0.36, q === 5 ? 0x31608a : C.tinte);
    wire(g, [[x, 1.69, BACK + 0.04], [x, 1.83, BACK + 0.05]], 0.03, C.kupfer, 1, 5);
  }
  // Pult mit Tasten, dahinter Ohmkes Platz
  g.box(4.7, 0.78, 0.7, -0.3, FLOOR, 2.0, 0x5f7a70, { stuff: 'metall' });
  g.box(4.9, 0.09, 0.9, -0.3, FLOOR + 0.8, 1.98, 0x47605a, { stuff: 'metall', rx: -0.09 });
  for (let i = 0; i < 24; i++) g.box(0.13, 0.05, 0.13, -2.3 + (i % 12) * 0.29, FLOOR + 0.87 + (i > 11 ? -0.02 : 0.02), i > 11 ? 1.78 : 2.06, [C.creme, C.creme, 0x57b57c, C.rot][(i * 7) % 4]!, { glow: i % 5 ? 0 : 1, stuff: i % 5 ? 'lack' : 'birne' });
  // Tischchen mit Telefon, Tee für zwei. Voltas Tasse ist kalt.
  g.box(1.5, 0.08, 0.9, 3.1, FLOOR + 0.66, 2.0, 0xa8713c, HOLZ);
  for (const x of [2.45, 3.75]) for (const z of [1.62, 2.38]) g.box(0.08, 0.66, 0.08, x, FLOOR, z, 0x744a2a, HOLZ);
  g.box(0.5, 0.16, 0.4, PHONE[0], FLOOR + 0.74, PHONE[2], C.eisen, DRY);
  turn(g, [[0.15, 0], [0.13, 0.03], [0, 0.03]], 12, PHONE[0], FLOOR + 0.8, PHONE[2] + 0.17, C.creme, { rx: 0.9, snow: 0 });
  turn(g, [[0.17, 0], [0.24, 0.12], [0.2, 0.28], [0.07, 0.34], [0, 0.35]], 14, 3.36, FLOOR + 0.74, 1.8, WARE.band, DRY);
  wire(g, [[3.56, FLOOR + 0.86, 1.8], [3.68, FLOOR + 0.92, 1.8], [3.72, FLOOR + 1.04, 1.8]], 0.035, WARE.band, 4, 5);
  for (const [x, z, c] of [[3.2, 2.28, C.papier], [3.6, 2.28, 0x6f9fd0]] as const) {
    g.cyl(0.1, 0.07, 0.13, x, FLOOR + 0.75, z, c, DRY, 10);
    disc(g, 0.085, x, FLOOR + 0.882, z, 0x7a3f1c, { rx: -Math.PI / 2 }, 10);
    g.cyl(0.16, 0.13, 0.02, x, FLOOR + 0.74, z, c, DRY, 12);
  }
  // Rechte Wand: Katzenwarnlicht mit Pfotenbild. Linke Wand: Akten unverändert seit der Verlängerung
  g.box(0.05, 0.75, 0.75, OPEN - 0.04, 2.35, 1.5, C.creme, DRY);
  g.at(OPEN - 0.075, 2.72, 1.5, -Math.PI / 2, () => paw(g, 0, 0, 0, 0.55, C.tinte));
  g.ball(0.12, OPEN - 0.12, 3.3, 1.5, 0xe5762a, { glow: 1.2, stuff: 'birne' }, 7);
  for (let k = 0; k < 2; k++) {
    g.box(0.34, 0.06, 1.9, -OPEN + 0.2, 1.75 + k * 0.75, 1.4, 0x744a2a, HOLZ);
    for (let i = 0; i < 11; i++) g.box(0.26, 0.46 + ((i * 7) % 3) * 0.05, 0.13, -OPEN + (k && i === 10 ? 0.184 : 0.18), 1.81 + k * 0.75, 0.6 + i * 0.16, [0x35506b, 0x8e3a2a, 0x47605a, 0xb98a4c][(i + k) % 4]!, { rx: k && i === 10 ? -0.22 : 0 });
  }
  // Teppichläufer und Kabelkanal
  g.box(5.6, 0.02, 0.8, -0.2, FLOOR, 1, 0x8e3a2a, { stuff: 'stoff' });
  // Vor jedem Glas hat er den Läufer durchgestanden.
  for (let q = 0; q < VIERTEL; q++) if (Math.abs(dialX(q) + 0.2) < 2.7) disc(g, 0.2, dialX(q), FLOOR + 0.024, 0.86, 0xa8624a, { rx: -Math.PI / 2, sx: 1.5, stuff: 'stoff' }, 8);
  g.box(2 * OPEN - 0.2, 0.12, 0.14, 0, 1.0, BACK + 0.07, C.zinnDunkel, DRY);
  for (const x of LAMPEN) {
    g.beam([x, BIRNE[0] + 0.15, BIRNE[1]], [x, LINTEL - 0.02, BIRNE[1]], 0.015, C.eisen);
    turn(g, [[0.23, 0], [0.12, 0.13], [0.05, 0.16]], 12, x, BIRNE[0], BIRNE[1], 0x47605a, { stuff: 'metall' });
    turn(g, [[0.05, 0.13], [0.215, 0]], 12, x, BIRNE[0], BIRNE[1], C.creme, { glow: 0.5 });
    g.ball(0.085, x, BIRNE[0], BIRNE[1], C.warm, { glow: 3.5, stuff: 'birne' }, 6);
  }
  kerze(g, ...NOTLICHT, 0.16, { r: 0.042 });
  // Die Bögen dieser Woche, der Stempel „unverändert“ samt Kissen, Butterbrotpapier, ein einzelner Handschuh
  for (let i = 0; i < 5; i++) g.box(0.27, 0.006, 0.36, -2.0 + (i % 2) * 0.05, FLOOR + 0.89 + i * 0.007, 1.92, i % 2 ? C.papier : 0xe2d3ae, { ry: i * 0.14 - 0.2, rx: -0.09 });
  g.cyl(0.05, 0.06, 0.05, -1.55, FLOOR + 0.89, 1.9, C.eisen, {}, 6);
  g.cyl(0.025, 0.035, 0.12, -1.55, FLOOR + 0.94, 1.9, 0xa8713c, {}, 5);
  g.box(0.26, 0.008, 0.2, 0.95, FLOOR + 0.89, 1.92, 0xf4ead4, { ry: 0.5, rx: -0.09 });
  // Mantel und Schal am Haken
  g.beam([-OPEN + 0.02, 3.45, 2.35], [-OPEN + 0.14, 3.42, 2.35], 0.02, C.zinn);
  g.box(0.13, 0.95, 0.42, -OPEN + 0.1, 2.45, 2.35, 0x31608a, { stuff: 'stoff', rz: -0.03 });
  g.box(0.05, 0.7, 0.13, -OPEN + 0.18, 2.72, 2.26, C.rot, { stuff: 'stoff', rx: 0.05 });
  polster(g, 0.12, 0.05, 0.19, 1.35, FLOOR + 0.89, 1.95, 0x31608a, { ry: 0.7 });
}

export type LeitwarteState = {
  /** Strom je Viertel 0…1 in der Reihenfolge von QUARTERS */
  readonly level: readonly number[];
  /** 0 aufgelegt, 1 am Ohr */
  readonly hoerer: number;
  /** Leichtes Zittern des großen Zeigers, −1…1 */
  readonly zittern: number;
};
/** Zwei Anschlüsse auf der linken Dachecke */
export const LEITWARTE_HAKEN = [[-6.6, TOP + 0.5, 1.4], [-6.6, TOP + 0.5, 2.6]] as const;
const PHONE = [2.75, FLOOR + 0.92, 1.95] as const;

export const leitwarte: Model<LeitwarteState> = {
  ...bare, name: 'Leitwarte',
  area: { x0: -W / 2 - 0.2, x1: W / 2 + 0.2, z0: -D / 2 - 1.2, z1: D / 2 + 2.1, top: BIG.y + BIG.h + 0.3 },
  base: (g) => {
    g.box(W - 0.6, LOW + 0.3, D - 0.6, 0, -0.3, 0, 0x8c9196, { snow: 0.8 });
    // Gehäuse aus Blöcken um die offene Front
    g.box(W, TOP - LOW, D / 2 + BACK, 0, LOW, -(D / 2 - BACK) / 2, C.chip, { snow: 0.7 });
    for (const s of [-1, 1]) g.box(W / 2 - OPEN, TOP - LOW, D / 2 - BACK, s * (W / 2 + OPEN) / 2, LOW, (D / 2 + BACK) / 2, C.chip, { snow: 0.7 });
    g.box(2 * OPEN, TOP - LINTEL, D / 2 - BACK, 0, LINTEL, (D / 2 + BACK) / 2, C.chip, { snow: 0.7 });
    g.box(2 * OPEN, FLOOR - LOW, D / 2 - BACK, 0, LOW, (D / 2 + BACK) / 2, 0xa8713c, DRY);
    // Beinchen: hinten alle acht, vorn fehlen vier
    for (let i = 0; i < 8; i++) leg(g, (i - 3.5) * 1.86, -1);
    for (const x of [-6.5, -4.65, 4.65, 6.5]) leg(g, x, 1);
    // Kerbe und Punkt für Bein eins
    turn(g, [[0.95, TOP + 0.02], [0, TOP + 0.02]], 14, -W / 2, 0, 0, 0x121417, { snow: 0.15, arc: Math.PI });
    turn(g, [[0.3, TOP + 0.02], [0, TOP + 0.02]], 14, -5.6, 0, 1.9, 0x121417, { snow: 0.15 });
    // Tür, Treppe, Vordach
    g.box(1.05, 1.85, 0.08, -5.57, FLOOR, D / 2 + 0.02, 0x9a4a2c, DRY);
    for (let i = 0; i < 3; i++) g.box(1.5, 0.24 * (3 - i), 0.4, -5.57, 0, D / 2 + 0.24 + i * 0.4, 0x8c9196);
    g.box(2 * OPEN + 0.7, 0.14, 0.75, 0, LINTEL + 0.04, D / 2 + 0.3, C.zinnDunkel);
    // Brüstung mit offener Pforte links, davor zwei Stufen
    g.box(OPEN - PFORTE - 0.45, 0.86, 0.14, (OPEN + PFORTE + 0.45) / 2, FLOOR, D / 2 - 0.07, 0x4a5a50, { snow: 0.5 });
    for (let i = 0; i < 2; i++) g.box(0.9, 0.24 * (2 - i), 0.4, PFORTE, 0, D / 2 + 0.2 + i * 0.4, 0x8c9196, { snow: 0.3 });
    // Großes Zeigerinstrument auf dem Dach
    g.box(BIG.w, BIG.h, 1.1, BIG.x, BIG.y, BIG.z - 0.55, C.eisen, { snow: 0.8 });
    for (const s of [-1, 1]) g.box(0.35, 0.5, 0.7, BIG.x + s * 1.8, TOP - 0.1, BIG.z - 0.5, C.zinnDunkel);
    patch(g, BIG.w - 0.5, BIG.h - 1.3, BIG.x, BIG.y + 2.25, BIG.z + 0.02, C.skala, lit(0.62));
    const [cx, cy] = [BIG.x, BIG.y + 1.1];
    for (let i = 0; i <= 8; i++) {
      const a = lerp(0.85, -0.85, i / 8), r = 1.95, l = i % 4 ? 0.22 : 0.42;
      patch(g, i % 4 ? 0.07 : 0.11, l, cx - Math.sin(a) * r, cy + Math.cos(a) * r, BIG.z + 0.035, i < 3 ? C.rot : C.tinte, { rz: a });
    }
    g.box(BIG.w - 0.3, 0.75, 0.16, BIG.x, BIG.y + 0.25, BIG.z, 0x3d4148, DRY);
  },
  detail: (g) => {
    // Abgang der Ortsleitung
    for (const [x, y, z] of LEITWARTE_HAKEN) { g.cyl(0.05, 0.05, 0.5, x, TOP - 0.02, z, C.zinn, DRY, 6); bead(g, x, y - 0.12, z, 0.16, 6); }
    // Formnaht, Fensterbänke, Schutzleiste
    for (const s of [-1, 1]) g.box(0.05, 0.07, D + 0.05, s * (W / 2), 2.57, 0, C.chipHell, DRY);
    g.box(W + 0.04, 0.07, 0.04, 0, 2.57, -D / 2, C.chipHell, DRY);
    for (const x of [-6.5, -4.65, 4.65, 6.5]) turn(g, [[0.38, 0.12], [0.26, 0.24], [0.17, 0.42]], 10, x, 0, D / 2 + 0.72, C.zinn, { snow: 0.2 });
    g.box(0.3, 0.02, 0.1, -5.3, FLOOR + 0.9, D / 2 + 0.1, C.zinn, DRY);
    disc(g, 0.2, -5.57, FLOOR + 1.35, D / 2 + 0.07, C.warm, lit(1.4));
    g.ball(0.13, -5.57, 2.85, D / 2 + 0.25, C.warm, lit(3), 8);
    // Leuchtdioden unterm Vordach
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 1.02;
      g.cyl(0.13, 0.13, 0.08, x, LINTEL - 0.06, D / 2 + 0.5, 0xf4ead4, DRY, 8);
      g.ball(0.105, x, LINTEL - 0.08, D / 2 + 0.5, i % 4 ? C.bernstein : 0x57b57c, lit(2.8), 6);
    }
    // Zifferblattdeckel des großen Instruments: Blitz und Schrauben
    zack(g, BIG.x, BIG.y + 0.63, BIG.z + 0.09, 0.62, C.bernstein, lit(0.7));
    for (const s of [-1, 1]) for (const y of [0.13, BIG.h - 0.14]) disc(g, 0.1, BIG.x + s * (BIG.w / 2 - 0.16), BIG.y + y, BIG.z + 0.012, C.zinn, {}, 8);
    for (const s of [-1, 1]) g.beam([BIG.x + s * 1.9, TOP, -2.4], [BIG.x + s * 1.9, BIG.y + 2.6, BIG.z - 0.6], 0.06, C.zinn, DRY);
    // Kiste mit Ersatzbeinchen neben der Tür, Klimagerät auf dem Dach
    g.box(1.1, 0.5, 0.7, -2.2, 0, D / 2 + 1.1, 0xa8713c);
    for (let i = 0; i < 6; i++) g.box(0.1, 0.62, 0.05, -2.6 + i * 0.16, 0.32, D / 2 + 1.05 + (i % 2) * 0.12, C.zinn, { rz: 0.1 - i * 0.05, snow: 0 });
    for (let i = 0; i < 9; i++) g.box(0.09, 1.15, 1.9, -3.7 + i * 0.27, TOP, -1.2, C.alu, { snow: 0.6 });
    g.box(2.4, 0.16, 2, -2.62, TOP, -1.2, C.alu);
  },
  parts: [
    ...Array.from({ length: VIERTEL }, (_, q) => needle(q)),
    { name: 'last', at: [BIG.x, BIG.y + 1.1, BIG.z + 0.07], draw: (g) => { g.box(0.11, 2.1, 0.03, 0, -0.2, 0, C.rot, DRY); } },
    {
      name: 'hoerer', at: PHONE, draw: (g) => {
        g.box(0.56, 0.07, 0.1, 0, 0.05, 0, C.rot, DRY);
        for (const s of [-1, 1]) g.cyl(0.09, 0.1, 0.1, s * 0.25, -0.03, 0, C.rot, DRY, 10);
      },
    },
  ],
  pose: ({ level, hoerer, zittern }) => {
    const p: Record<string, Pose> = {}, h = clamp(hoerer);
    for (let q = 0; q < VIERTEL; q++) p[`zeiger${q}`] = { rz: swing(level[q] ?? 1) };
    const n = Math.min(level.length, VIERTEL), sum = level.slice(0, n).reduce((a, b) => a + b, 0) / Math.max(n, 1);
    p.last = { rz: lerp(0.85, -0.62, clamp(sum)) + zittern * 0.02 * sum };
    // Am linken Ohr, wenn Ohmke bei (1.98, 1.1) steht
    p.hoerer = { x: -0.55 * h, y: -0.12 * h + 0.5 * h * (1 - h), z: -0.85 * h, rz: 1.45 * h };
    return p;
  },
  lamps: [{ x: 0, y: 2, z: 3, r: 8.5, color: C.warm, power: 1 }, { x: -5.6, y: 2, z: 4.6, r: 4, color: C.warm, power: 0.6 }],
  windows: [
    windowAt(5.57, 2.2, D / 2 + 0.02, 0, 0.85, 1.15, KIND.regal),
    windowAt(W / 2 + 0.02, 1.75, -1.5, Math.PI / 2, 1.2, 1.1, KIND.pflanze), windowAt(-W / 2 - 0.02, 1.75, -1.5, -Math.PI / 2, 1.2, 1.1, KIND.zufall),
  ],
  signs: [
    { text: 'LEITWARTE', w: 3.6, h: 0.62, o: { bg: '#2b2e33', fg: '#e8e2d0', border: '', px: 80 }, at: [0, LINTEL + 0.56, D / 2 + 0.03], ry: 0 },
    { text: 'Änderungen bitte schriftlich', w: 2.6, h: 0.4, o: { bg: '#f0e6cc', fg: '#2a2320', px: 110 }, at: [-0.2, FLOOR + 0.45, D / 2 + 0.02], ry: 0 },
  ],
};
/** Blitz, 1 × `s`, Schauseite +z */
export function zack(g: Geo, x: number, y: number, z: number, s: number, color: number, o = DRY): void {
  for (const [dx, dy, a] of [[0.05, 0.22, -0.5], [-0.05, -0.22, -0.5]] as const) patch(g, 0.16 * s, 0.56 * s, x + dx * s, y + dy * s, z, color, { ...o, rz: a });
  patch(g, 0.44 * s, 0.13 * s, x, y, z + 0.004, color, { ...o, rz: 0.12 });
}
