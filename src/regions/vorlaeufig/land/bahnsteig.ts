import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { WARE } from '../../model.ts';
import { C, DRY, PLATE, measure, pencil as draw, pin, stroke, write } from '../bauplaetze/kit.ts';
import { lamp, plate, rod, sheet, tape } from '../rathaus/kit.ts';
import { BANK, STEIG } from './lage.ts';

/**
 * Bahnsteig am Halt: drei Zeichenblöcke, dahinter der Rest als Strich. Ursprung ist die Mitte des gebauten Teils auf dem Boden,
 * das Gleis liegt bei −z.
 */
const { x0, x1, bis, z0, z1, y: Y, stufe } = STEIG, MX = (x0 + x1) / 2, MZ = (z0 + z1) / 2, L = (x1 - x0) / 2, D = (z1 - z0) / 2, E = bis - MX;
const FIRST = -L + stufe * 2, BLOCK = (L - FIRST) / 3, bx = BANK.x - MX, bz = BANK.z - MZ;
const LAMPS = [-6.3, 7.3] as const, SCHILD = 5.35, UHR = -3.9, NAME = 'Vorläufig';
const block = (g: Geo, i: number): void => {
  const x = FIRST + BLOCK * (i + 0.5), w = BLOCK - 0.05;
  g.box(w, 0.09, D * 2, x, 0, 0, C.pappeDunkel, DRY);
  g.box(w - 0.06, Y - 0.13, D * 2 - 0.08, x, 0.09, 0, C.papier, { snow: 0 });
  g.box(w, 0.04, D * 2, x, Y - 0.04, 0, [0xe8e0cc, 0xdfe8ea, 0xe8e0cc][i]!, { snow: 0.25 });
};
export const bahnsteig: Model = {
  name: 'Bahnsteig Vorläufig', area: { x0: -L, x1: L, z0: -D, z1: D, top: 3.2, solid: false },
  base: (g) => {
    for (let i = 0; i < 3; i++) block(g, i);
    for (let k = 0; k < 2; k++) g.box(stufe + 0.02, (Y * (k + 1)) / 3, D * 2 - 0.5 - k * 0.012, -L + stufe * (k + 0.5), 0, 0, k ? C.pappe : C.pappeDunkel, { snow: 0.3 });
    // Dach: ein gefalteter Bogen Millimeterpapier auf vier Bleistiften
    const rx = 3, front = -0.95, back = 1.5;
    sheet(g, 8, 2, (u, v) => { const k = Math.abs(((u * 4) % 1) - 0.5) * 2; return [bx - rx + u * rx * 2, 2.95 + k * 0.42 + v * 0.18, back + (front - back) * v]; }, 0xd4e6ed, { snow: 0.5 });
    for (const s of [-1, 1]) {
      rod(g, [bx + s * 2.6, Y, 1.32], [bx + s * 2.6, 3.1, 1.32], 0.1, s > 0 ? WARE.holz : WARE.glas, { snow: 0 });
      rod(g, [bx + s * 2.6, 2.1, 1.3], [bx + s * 2.6, 3.15, -0.4], 0.07, WARE.band, { snow: 0 });
    }
    // Bank aus Radiergummis
    for (let i = 0; i < 3; i++) { const w = BANK.w / 3; g.box(w - 0.05, BANK.h, BANK.d, bx - BANK.w / 2 + w * (i + 0.5), Y, bz, i % 2 ? C.gummiBlau : C.gummi, { snow: 0.1 }); }
    // Namensschild
    for (const s of [-1, 1]) rod(g, [SCHILD + s * 1.5, Y, 1.36], [SCHILD + s * 1.5, 2.55, 1.36], 0.075, WARE.holz, { snow: 0.2 });
    g.box(3.3, 0.74, 0.07, SCHILD, 1.72, 1.36, C.pappe, { snow: 0.4 });
    for (const x of LAMPS) { g.cyl(0.07, 0.09, 2.7, x, Y, 1.3, C.stahl, DRY, 7); g.ball(0.32, x, Y + 2.85, 1.3, 0xffe0a8, { snow: 0.5, glow: 1.9 }, 11); }
    // Die Fortsetzung: erst einmal ein Strich
    draw(g, [[L + 0.3, -D + 0.1], [E, -D + 0.1], [E, D], [L + 0.3, D]], { w: 0.2, seed: 61, dash: 1.1, over: 0 });
  },
  detail: (g) => {
    // Kante zum Gleis, Seiten der Blöcke, Klebestreifen
    g.box(L - FIRST, 0.012, 0.13, (L + FIRST) / 2, Y, -D + 0.45, WARE.holz, DRY);
    for (let i = 0; i < 3; i++) for (let k = 1; k < 5; k++) for (const s of [-1, 1]) g.box(BLOCK - 0.12, 0.012, 0.012, FIRST + BLOCK * (i + 0.5), 0.09 + k * 0.055, s * (D - 0.03), 0xb9b09c, DRY);
    for (let i = 1; i < 3; i++) tape(g, FIRST + BLOCK * i, Y + 0.004, 0.75, 0.9, 0.3, { rx: -Math.PI / 2, rz: 0.1 * i });
    // Liegen gebliebene Skizze auf dem mittleren Block: Zug, von vorn
    const top = { lying: true, level: Y + 0.012 } as const, sx = 1.1;
    draw(g, [[sx - 0.4, 0.55], [sx - 0.4, -0.2], [sx + 0.4, -0.2], [sx + 0.4, 0.55], [sx - 0.4, 0.55]], { w: 0.05, seed: 8, sheet: top });
    for (const s of [-1, 1]) draw(g, [[sx + s * 0.2 - 0.12, 0], [sx + s * 0.2 + 0.12, 0], [sx + s * 0.2 + 0.12, 0.2], [sx + s * 0.2 - 0.12, 0.2], [sx + s * 0.2 - 0.12, 0]], { w: 0.035, seed: 9, sheet: top });
    // Karos auf dem Dach
    for (let i = 0; i <= 8; i++) { const u = i / 8, k = Math.abs(((u * 4) % 1) - 0.5) * 2; g.beam([bx - 3 + u * 6, 2.965 + k * 0.42, 1.5], [bx - 3 + u * 6, 3.145 + k * 0.42, -0.95], 0.02, 0x5d97b5, DRY); }
    // Uhr: Gehäuse steht, Zeiger folgen
    rod(g, [UHR, Y, 1.3], [UHR, 2.5, 1.3], 0.06, C.eisen, { snow: 0 });
    g.cyl(0.52, 0.52, 0.14, UHR, 2.75, 1.3, C.eisen, { rx: Math.PI / 2, snow: 0.3 }, 18);
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) g.box(0.035, i % 3 ? 0.07 : 0.13, 0.012, UHR + Math.sin(i * 0.5236) * 0.37, 2.82 + Math.cos(i * 0.5236) * 0.37 - (i % 3 ? 0.035 : 0.065), 1.3 + s * 0.085, C.papier, { snow: 0, rz: -i * 0.5236 });
    // Fortsetzung mit Bank und Laterne im Grundriss
    draw(g, [[E - 3.4, 0.7], [E - 1.4, 0.7], [E - 1.4, 1.2], [E - 3.4, 1.2], [E - 3.4, 0.7]], { w: 0.07, seed: 64 });
    measure(g, [L + 0.4, D + 0.6], [E, D + 0.6], 0.08);
    for (const z of [-D + 0.1, D]) pin(g, E, z, 0.9, WARE.band, 0.16);
    stroke(g, [L + 0.35, -D + 0.6], [L + 0.35, D - 0.4], 0.08, PLATE);
  },
  schrift: (g) => {
    const m = (L + E) / 2;
    write(g, 'FOLGT', m, 0.55, 1.1, { w: 0.14 });
    write(g, 'BANK', E - 2.4, 0.5, 0.36, { w: 0.05 });
    write(g, 'MORGEN', m, D + 1.5, 0.6, { w: 0.08 });
  },
  parts: [], pose: () => ({}),
  lamps: LAMPS.map((x) => lamp(x, 3, 1.1, 7, 0.75)),
  windows: [], smokes: [],
  signs: [
    plate(NAME, SCHILD, 2.09, 1.4, 0, 3.1, 0.58), plate(NAME, SCHILD, 2.09, 1.32, Math.PI, 3.1, 0.58),
    plate('Zeiger folgen', UHR, 2.1, 1.38, 0, 0.9, 0.2), plate('Zeiger folgen', UHR, 2.1, 1.22, Math.PI, 0.9, 0.2),
  ],
};
export const STEIGMITTE = { x: MX, z: MZ } as const;
