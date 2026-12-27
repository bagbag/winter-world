import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, FLOOR, INSIDE, LEDER, arc, globe, patch, plate, rect, suitcase } from './kit.ts';

/** Schalterhalle, lokal zum Empfangsgebäude: x −3,2 bis 3,2, z −1,46 bis 1,61. Die Mitte bleibt für den Durchgang frei. */
const F = FLOOR, DESK = -0.62;
const DIAMOND = new THREE.OctahedronGeometry(1);
/** Höhe des Gewölbes über x */
const AT = (x: number): number => 2.9 + Math.sqrt(3.2 ** 2 - x * x);
/** Tafel über den Schaltern, von der Bahnsteigseite durch Fächer und Glasdach zu lesen */
export const HALL_BOARD = { at: [0, 3.36, DESK - 0.06] as const, w: 4.3, h: 1.08, rows: 3, cols: 22 };

/** Schalterwand und Tafelkasten: groß genug, um schon von weitem zu zählen */
export function board(g: Geo): void {
  const { at: [x, y, z], w, h } = HALL_BOARD;
  g.box(w + 0.26, h + 0.26, 0.2, x, y - h / 2 - 0.13, z - 0.115, C.holzDunkel);
  for (const s of [-1, 1]) {
    // Schalterhäuschen: Tresen, Rahmen, Bogen
    const cx = s * 2.02;
    g.box(2.1, 0.86, 0.1, cx, F, DESK, 0x7d4a30, { glow: INSIDE });
    g.box(2.2, 0.07, 0.36, cx, F + 0.86, DESK + 0.03, C.holzHell, { glow: 0.08 });
  }
}

export function hall(g: Geo): void {
  // Fliesen, auf Kante gelegt
  for (let i = -7; i <= 7; i++) for (let k = -3; k <= 3; k++) if ((i + k) % 2 === 0) patch(g, 0.4, 0.4, i * 0.425, F + 0.021, 0.08 + k * 0.425, Math.abs(i) < 2 ? 0xb5674a : 0x5f7f78, { glow: INSIDE / 2 });
  for (const s of [-1, 1]) {
    const cx = s * 2.02, open = s < 0;
    g.at(cx, F + 0.93, DESK, 0, () => {
      plate(g, rect(-1.05, 0, 1.05, 1.3), [[[-0.62, 0.1], [0.62, 0.1], ...arc(0.62, 0, 0.45, 0, Math.PI, 12)]], -0.03, 0.06, 0x7d4a30, { glow: INSIDE });
      const rim = [...arc(0.7, 0, 0.45, 0, Math.PI, 12), ...arc(0.62, 0, 0.45, Math.PI, 0, 12)];
      plate(g, rim, [], 0.03, 0.03, C.messing);
      for (const q of [-1, 1]) g.box(0.09, 1.3, 0.1, q * 0.98, 0, 0, C.holzDunkel);
      g.box(2.2, 0.09, 0.2, 0, 1.3, 0.02, C.holzDunkel);
      if (open) for (let i = -4; i <= 4; i++) {
        const x = i * 0.135, top = 0.45 + Math.sqrt(0.62 ** 2 - x * x);
        g.beam([x, 0.42, 0], [x, top, 0], 0.012, C.messing);
      } else {
        // Seit Jahren gleich wieder da
        for (let i = 0; i < 9; i++) g.box(1.2 - Math.max(0, i - 4) * 0.13, 0.095, 0.02, 0, 0.11 + i * 0.1, 0.005 + (i % 2) * 0.006, 0xc9b98f);
        g.box(0.62, 0.24, 0.015, 0.02, 0.36, 0.03, C.papier, { rz: -0.06 });
        g.cyl(0.05, 0.05, 0.12, -0.1, 0.4, 0.045, 0xc8302a, { rz: -0.06 }, 9);
        for (const q of [0, 1, 2]) g.beam([-0.1 + q * 0.04 - 0.04, 0.55, 0.045], [-0.12 + q * 0.05 - 0.03, 0.6, 0.045], 0.006, 0x8a8a8a);
        g.box(0.16, 0.05, 0.02, 0.17, 0.45, 0.04, C.eisen, { rz: -0.06 });
      }
      if (open) g.box(1.22, 0.035, 0.05, 0, 0.42, 0, C.messing);
    });
    for (const q of [-0.7, 0, 0.7]) g.box(0.56, 0.6, 0.03, cx + q, F + 0.13, DESK + 0.055, 0x9c6240);
    // Zahlteller, Stempel, Fahrkartenschrank in den Warenfarben
    g.cyl(0.12, 0.09, 0.03, cx - 0.1, F + 0.93, DESK + 0.12, C.messing, {}, 12);
    if (open) {
      g.box(0.9, 1.0, 0.16, cx - 0.62, F + 0.95, -1.36, C.holzDunkel);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) g.box(0.11, 0.12, 0.03, cx - 0.96 + c * 0.137, F + 0.99 + r * 0.157, -1.27, [0xf0b93a, 0x3f78b8, 0xf4efe4, 0xef9fb0, 0x3f9a62, 0xc8302a][(r + c) % 6]!, { glow: 0.12 });
      g.box(0.3, 0.05, 0.22, cx + 0.42, F + 0.93, DESK - 0.2, 0xd8cdb8);
      g.cyl(0.035, 0.045, 0.1, cx + 0.68, F + 0.93, DESK - 0.16, C.holzDunkel, {}, 8);
      g.cyl(0.03, 0.07, 0.03, cx + 0.42, F + 0.93, -0.98, C.messing, {}, 8);
      g.beam([cx + 0.42, F + 0.95, -0.98], [cx + 0.42, F + 1.2, -0.94], 0.012, C.messing);
      g.cyl(0.05, 0.1, 0.09, cx + 0.42, F + 1.18, -0.92, C.tanne, { glow: 1.4 }, 10);
      // Hocker des Schalterbeamten, stark durchgesessen
      g.cyl(0.17, 0.15, 0.06, cx + 0.1, F + 0.3, -1.0, 0xb23a34, {}, 12);
      g.cyl(0.03, 0.12, 0.3, cx + 0.1, F, -1.0, C.eisenDunkel, {}, 8);
    } else {
      // Hinter dem geschlossenen Schalter wohnt eine Topfpflanze. Sie hat den Platz verdient.
      g.cyl(0.13, 0.1, 0.2, cx + 0.5, F + 0.9, -1.0, 0xa24a2c, {}, 10);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        g.beam([cx + 0.5, F + 1.08, -1], [cx + 0.5 + Math.cos(a) * 0.24, F + 1.38 + (i % 3) * 0.12, -1 + Math.sin(a) * 0.17], 0.018, 0x3f7a4d);
        g.ball(0.05, cx + 0.5 + Math.cos(a) * 0.25, F + 1.4 + (i % 3) * 0.12, -1 + Math.sin(a) * 0.17, 0x4f8f5a, { sy: 0.5 }, 6);
      }
    }
  }
  // Tafelkasten: Messingkante, Ketten zum Gewölbe, Lampenreihe
  const { at: [bx, by, bz], w, h } = HALL_BOARD;
  for (const q of [-1, 1]) {
    g.box(w + 0.16, 0.05, 0.05, bx, by + q * (h / 2 + 0.06) - 0.025, bz, C.messing);
    g.box(0.05, h + 0.12, 0.05, bx + q * (w / 2 + 0.06), by - h / 2 - 0.06, bz, C.messing);
    g.beam([q * 1.5, by + h / 2 + 0.1, bz - 0.1], [q * 1.5, 5.75, bz - 0.1], 0.02, C.eisenDunkel);
  }
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.95;
    g.beam([x, by + h / 2 + 0.12, bz - 0.05], [x, by + h / 2 + 0.24, bz + 0.2], 0.014, C.messing);
    g.cone(0.085, 0.09, x, by + h / 2 + 0.17, bz + 0.22, C.tanne, {}, 9);
    g.ball(0.04, x, by + h / 2 + 0.17, bz + 0.22, C.birne, { glow: 4 }, 6);
  }
  // Große Leuchten
  for (const [x, y] of [[-1.7, 4.0], [0, 4.55], [1.7, 4.0]] as const) globe(g, x, y, 0.55, AT(x), 0.19, 3.4);

  // Streckenkarte an der Ostwand. Für die neuen Gegenden wurde Papier angeklebt.
  g.at(3.19, 0, 0.35, -Math.PI / 2, () => {
    g.box(1.5, 1.1, 0.04, 0, 1.15, 0.0, C.holzDunkel);
    g.box(1.0, 0.8, 0.012, 0, 1.3, 0.026, 0xe9dcb4, { glow: 0.1 });
    [[-0.58, 1.34, 0.26, 0.5, 0.06, 0xf0d9c4], [0.6, 1.42, 0.3, 0.42, -0.08, 0xd6e4ea], [0.06, 1.17, 0.7, 0.2, 0.03, 0xf4efe4], [-0.05, 2.02, 0.8, 0.2, -0.03, 0xdcead6]].forEach(([x, y, pw, ph, r, c]) => {
      g.box(pw!, ph!, 0.01, x!, y!, 0.04, c!, { rz: r, glow: 0.1 });
      for (const q of [-0.35, 0.35]) g.box(0.07, 0.035, 0.008, x! + pw! * q, y! + ph! * 0.5 - 0.02, 0.05, 0xd9c37a, { rz: 0.5 });
    });
    const line = (p: readonly (readonly [number, number])[], c: number) => {
      for (let i = 1; i < p.length; i++) g.beam([p[i - 1]![0], p[i - 1]![1], 0.05], [p[i]![0], p[i]![1], 0.05], 0.011, c);
      for (const [x, y] of p) g.cyl(0.018, 0.018, 0.012, x, y - 0.006, 0.056, 0x2a2220, { rx: Math.PI / 2 }, 7);
    };
    line([[-0.36, 1.52], [0, 1.46], [0.34, 1.55], [0.3, 1.86], [-0.05, 1.95], [-0.34, 1.82], [-0.36, 1.52]], 0xc8302a);
    line([[-0.36, 1.52], [-0.62, 1.44], [-0.6, 1.76], [-0.3, 2.08], [0.2, 2.1], [0.62, 1.8], [0.64, 1.5], [0.3, 1.26], [-0.2, 1.24], [-0.62, 1.44]], 0x3f78b8);
    // Du bist hier. Vermutlich.
    g.cone(0.035, -0.09, 0, 1.6, 0.07, 0xc8302a, {}, 7);
    g.ball(0.032, 0, 1.6, 0.07, 0xc8302a, {}, 7);
  });
  // Gepäckwaage, darauf ein Koffer und ein Zeiger mit Meinung
  g.at(-2.62, F, 0.98, 0.35, () => {
    g.box(0.72, 0.1, 0.56, 0, 0, 0, C.eisen);
    g.box(0.62, 0.03, 0.46, 0, 0.1, 0, C.stahl);
    g.box(0.1, 0.95, 0.1, 0, 0.1, -0.24, C.eisen);
    g.cyl(0.2, 0.2, 0.09, 0, 1.14, -0.24, C.papier, { rx: Math.PI / 2, glow: 0.2 }, 18);
    g.torus(0.2, 0.028, 0, 1.185, -0.19, C.messing);
    for (let i = 0; i < 9; i++) {
      const a = -2.2 + i * 0.55;
      g.box(0.012, 0.04, 0.01, Math.sin(a) * 0.15, 1.165 + Math.cos(a) * 0.15, -0.19, C.dunkel, { rz: -a });
    }
    g.box(0.018, 0.17, 0.012, 0.045, 1.12, -0.182, 0xc8302a, { rz: -1.1 });
    suitcase(g, 0.5, 0.36, 0.2, 0, 0.13, 0.06, 1, 0.12);
  });
  // Wartende Koffer, ein Hutkoffer, eine Tuba in ihrem Futteral
  suitcase(g, 0.52, 0.4, 0.2, 2.62, F, 1.28, 2, -0.2);
  suitcase(g, 0.4, 0.3, 0.17, 2.32, F, 1.02, 4, -0.5);
  suitcase(g, 0.46, 0.34, 0.19, 2.66, F + 0.47, 1.28, 0, -0.32, true);
  g.cyl(0.2, 0.2, 0.2, 2.86, F, 0.92, LEDER[5]!, {}, 16);
  g.cyl(0.21, 0.21, 0.05, 2.86, F + 0.17, 0.92, 0xd9b87c, {}, 16);
  // Papierkorb und Aschenständer mit Sand
  g.cyl(0.13, 0.1, 0.34, -1.12, F, 1.34, C.eisen, {}, 10);
  g.ball(0.09, -1.12, F + 0.34, 1.34, C.papier, { sy: 0.6 }, 6);
  // Papiersterne im Gewölbe
  for (const [x, y, z, r] of [[-0.95, 4.85, -0.5, 0.17], [0.95, 5.05, -0.7, 0.2], [0.1, 5.35, 0.9, 0.15]] as const) {
    g.beam([x, y + r, z], [x, AT(x), z], 0.006, C.dunkel);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.add(DIAMOND, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, z, r * 0.3, r * 0.62, r * 0.3, i % 2 ? 0xf4efe4 : 0xf0b93a, { rz: a - Math.PI / 2, glow: 1.2 });
    }
  }
}
