import { clamp, lerp } from '../../../core/math.ts';
import { WARE, type Model, type Pose } from '../../model.ts';
import { C, DRY, VIERTEL, bare, disc, lit, patch, paw, slab, turn, wire, zeichen, type P2 } from './kit.ts';

/**
 * Schaltpult am Tischrahmen, aufgestellt in view/room.ts. Schauseite +z zeigt vom Tisch weg, also ry = π/2 im Zimmer.
 * Gezeichnet mit dem Material des Zimmers: Leuchten zählt dort sofort und unabhängig von Nacht und Netz.
 * Hebel, Lämpchen, Grundfläche und Neigung liegen fest: Daran tasten die Katzenpfote und die Kugelgriffe aus main.ts.
 */
const TILT = 0.16;
/** Oberfläche des schrägen Deckels */
const top = (z: number): number => 2.12 - z * Math.tan(TILT);
const lie = { rx: -Math.PI / 2 + TILT }, tilt = { ...DRY, rx: TILT };
const X = (i: number): number => 6.4 - 2.3 * i;
const LEVER_Z = -1.6, BULB_Z = 1;

export type PultState = { /** Strom je Viertel 0…1 */ readonly level: readonly number[] };
export const schaltpult: Model<PultState> = {
  ...bare, name: 'Schaltpult',
  // Hinten laufen die Kupferadern hinab und in die Tischwand
  area: { x0: -8.6, x1: 8.6, z0: -5, z1: 3.3, top: 4.4 },
  base: (g) => {
    const p: P2[] = [[-3.2, 0], [3.2, 0], [3.2, top(3.2) - 0.14], [-3.2, top(-3.2) - 0.14]];
    // Umriss liegt in (z, y); gespiegelt, damit die Platte entlang x läuft
    slab(g, 'pult', p.map(([z, y]): P2 => [-z, y]).reverse(), 17, -8.5, 0, 0, 0x4c5a55, { ry: Math.PI / 2 });
    g.box(16.5, 0.14, 6.2, 0, top(0) - 0.14, 0, 0xcfc4a8, tilt);
    for (const s of [-1, 1]) g.box(0.4, 0.26, 6.56, s * 8.35, top(0) - 0.2, 0, 0x3a4642, tilt);
    for (const z of [-3.15, 3.15]) g.box(17, 0.26, 0.26, 0, top(z) - 0.2, z, 0x3a4642, tilt);
    for (let i = 0; i < VIERTEL; i++) {
      g.box(1.5, 0.08, 2.1, X(i), top(LEVER_Z) - 0.01, LEVER_Z, C.eisen, tilt);
      turn(g, [[0.52, 0], [0.52, 0.1], [0.36, 0.2], [0.36, 0.06], [0, 0.06]], 16, X(i), top(BULB_Z) - 0.02, BULB_Z, C.eisen, tilt);
    }
  },
  detail: (g) => {
    for (let i = 0; i < VIERTEL; i++) {
      const x = X(i), blue = i === 5;
      // Schlitz, Raststellungen, erloschenes Glas
      g.box(0.34, 0.03, 1.6, x, top(LEVER_Z) + 0.065, LEVER_Z, 0x08090a, tilt);
      for (const s of [-1, 1]) { patch(g, 0.2, 0.05, x + 0.5, top(LEVER_Z + s * 0.6) + 0.085, LEVER_Z + s * 0.6, C.creme, lie); patch(g, 0.2, 0.05, x - 0.5, top(LEVER_Z + s * 0.6) + 0.085, LEVER_Z + s * 0.6, C.creme, lie); }
      g.ball(0.27, x, top(BULB_Z) + 0.2, BULB_Z, 0x5a3216, DRY, 10);
      // Leiterbahn vom Hebel über die Lampe zum Bild des Viertels
      for (const [a, b] of [[-0.5, 0.45], [1.55, 1.8]] as const) g.box(0.13, 0.03, b - a, x, top((a + b) / 2), (a + b) / 2, blue ? 0x31608a : 0x9b3b2f, tilt);
      g.box(1.15, 0.04, 1.0, x, top(2.35) - 0.005, 2.35, C.papier, tilt);
      zeichen(g, i, x, top(2.35) + 0.05, 2.35, 0.72, blue ? 0x31608a : C.tinte, lie);
      for (const s of [-1, 1]) for (const z of [-0.85, 0.85]) disc(g, 0.09, x + s * 0.62, top(LEVER_Z + z) + 0.085, LEVER_Z + z, C.zinn, lie, 8);
    }
    // Die Werkstatt hat ihr eigenes Aggregat: blauer Ring um die sechste Lampe
    turn(g, [[0.78, 0], [0.86, 0.05], [0.94, 0]], 26, X(5), top(BULB_Z), BULB_Z, 0x31608a, tilt);
    // Schrauben, Pfoten im Staub, Haare, Tassenring
    for (const s of [-1, 1]) for (const z of [-2.75, 2.75]) { disc(g, 0.17, s * 7.8, top(z) + 0.012, z, C.zinn, lie, 12); patch(g, 0.26, 0.05, s * 7.8, top(z) + 0.02, z, C.eisen, { ...lie, ry: 0 }); }
    paw(g, 5.2, top(0.1) + 0.012, 0.1, 1.15, 0xa3967a, lie);
    paw(g, 2.95, top(-0.1) + 0.012, -0.1, 1.15, 0xa3967a, lie);
    paw(g, 0.65, top(0.3) + 0.012, 0.3, 1.15, 0xa3967a, lie);
    for (let i = 0; i < 7; i++) wire(g, [[7.1 + i * 0.1, top(0.4) + 0.03, 0.2], [7.25 + i * 0.07, top(0.6) + 0.12, 0.6], [7.0 + i * 0.13, top(1) + 0.03, 1.0 + (i % 3) * 0.12]], 0.013, 0xb8692f, 5, 3);
    turn(g, [[0.6, 0.004], [0.68, 0.012], [0.74, 0.004]], 26, -7.2, top(-1.2), -1.2, 0x8a6a48, tilt);
    // Vorderseite: Lüftungsschlitze und Typenschild ohne Hersteller
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.box(0.12, 0.8, 0.04, s * 5.2 - 1 + i * 0.25, 0.35, 3.2, 0x1c2320, DRY);
    // Kupferadern zum Tisch: für jedes Viertel eine, die blaue bleibt für sich
    for (let i = 0; i < VIERTEL; i++) {
      const x = X(i) * 0.5;
      g.cyl(0.2, 0.2, 0.2, x, 0.8, -3.25, C.eisen, { ...DRY, rx: Math.PI / 2 }, 10);
      wire(g, [[x, 0.9, -3.15], [x, 0.8, -3.75], [x, 0.35, -4.2], [x * 1.03, 1.4, -4.42], [x * 1.05, 2.9, -4.45], [x * 1.06, 3.4, -4.9]], 0.11, i === 5 ? 0x31608a : C.kupfer, 14, 7);
    }
    g.box(7.4, 0.3, 0.26, 0.3, 2.2, -4.5, C.eisen, DRY);
    // Reserve: eine Glassicherung und ein Bleistiftstummel
    turn(g, [[0.17, 0], [0.17, 1.1]], 12, -7.9, top(1.2) + 0.17, 1.2, 0xbfe0d2, { rz: -Math.PI / 2, ry: 0.3, snow: 0 });
    for (const a of [0, 0.8]) turn(g, [[0, a], [0.2, a], [0.2, a + 0.32], [0, a + 0.32]], 12, -7.9, top(1.2) + 0.17, 1.2, C.zinn, { rz: -Math.PI / 2, ry: 0.3, snow: 0 });
    g.beam([-6.7, top(-2.7) + 0.12, -2.7], [-7.8, top(-2.4) + 0.12, -2.4], 0.12, WARE.holz, DRY);
    g.beam([-6.4, top(-2.78) + 0.12, -2.78], [-6.7, top(-2.7) + 0.12, -2.7], 0.08, 0xe8cf9a, DRY);
  },
  parts: [
    ...Array.from({ length: VIERTEL }, (_, i) => ({
      name: `hebel${i}`, at: [X(i), 2.35, LEVER_Z] as const, draw: (g: Parameters<Model['base']>[0]) => {
        g.cyl(0.2, 0.26, 0.24, 0, 0, 0, C.eisen, DRY, 12);
        g.cyl(0.12, 0.16, 1.3, 0, 0.2, 0, C.messing, DRY, 12);
        g.cyl(0.21, 0.21, 0.1, 0, 1.22, 0, C.messing, DRY, 12);
        g.ball(0.37, 0, 1.62, 0, i === 5 ? 0x31608a : 0xb5342f, DRY, 16);
      },
    })),
    ...Array.from({ length: VIERTEL }, (_, i) => ({ name: `lampe${i}`, at: [X(i), 2.2, BULB_Z] as const, draw: (g: Parameters<Model['base']>[0]) => void g.ball(0.3, 0, 0, 0, C.bernstein, lit(1.1), 14) })),
  ],
  pose: ({ level }) => {
    const p: Record<string, Pose> = {};
    for (let i = 0; i < VIERTEL; i++) {
      const v = clamp(level[i] ?? 1);
      p[`hebel${i}`] = { rx: lerp(0.75, -0.55, v) };
      p[`lampe${i}`] = { show: v > 0.5 };
    }
    return p;
  },
  signs: [{ text: 'Bitte nicht mit Pfoten berühren', w: 5.4, h: 0.72, o: { bg: '#cfc4a8', fg: '#2a2320', px: 70 }, at: [0, 0.75, 3.225], ry: 0 }],
};
