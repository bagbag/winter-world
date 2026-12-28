import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, FLOOR, globe, lathe, patch, suitcase } from './kit.ts';

/**
 * Fundbüro, lokal zum Empfangsgebäude: x 5,83 bis 7,61, z −1,46 bis 1,61. Ausgabeklappe nach Osten zum Durchgang.
 * Die großen Stücke stammen aus dem Bastelzimmer. Man führt sie als „Eigentümer vermutlich groß“.
 */
const F = FLOOR, WALL = -1.44, WARE_RED = 0xc8302a;
const tag = (g: Geo, x: number, y: number, z: number, c = 0xf5ecd8) => {
  g.beam([x, y, z], [x + 0.03, y - 0.09, z + 0.03], 0.004, 0x8a7a5a);
  g.box(0.055, 0.075, 0.008, x + 0.03, y - 0.16, z + 0.03, c, { rz: 0.15 });
};
const umbrella = (g: Geo, x: number, y: number, z: number, c: number, lean: number) => {
  const a = [x, y, z], b = [x + lean, y + 0.62, z];
  g.beam(a, b, 0.032, c);
  g.beam(b, [b[0]!, b[1]! + 0.09, z], 0.01, C.holzDunkel);
  g.beam([b[0]!, b[1]! + 0.09, z], [b[0]! + 0.05, b[1]! + 0.11, z], 0.012, C.holzHell);
  g.beam([b[0]! + 0.05, b[1]! + 0.11, z], [b[0]! + 0.065, b[1]! + 0.06, z], 0.012, C.holzHell);
};

export function lost(g: Geo): void {
  for (let i = 0; i < 9; i++) patch(g, 1.78, 0.018, 6.72, F + 0.006, -1.2 + i * 0.34, 0x6e4526);
  // Regal an der Rückwand
  g.box(1.72, 2.2, 0.03, 6.72, F, WALL + 0.02, 0x6e4a30, { stuff: 'latten' });
  for (const x of [5.88, 6.45, 7.02, 7.57]) g.box(0.05, 2.2, 0.38, x, F, WALL + 0.2, C.holz);
  const Y = [0.06, 0.6, 1.12, 1.66];
  for (const y of [...Y, 2.18]) g.box(1.74, 0.04, 0.4, 6.72, F + y - 0.04, WALL + 0.21, C.holzHell);
  const cell = (c: number, r: number, fn: () => void) => g.at([6.165, 6.735, 7.295][c]!, F + Y[r]!, WALL + 0.22, 0, fn);
  // Unten: Koffer; ein Zinnsoldatenstiefel für das andere Bein
  cell(0, 0, () => {
    suitcase(g, 0.44, 0.3, 0.17, 0, 0, 0.02, 6);
    tag(g, 0.12, 0.3, 0.12);
  });
  cell(1, 0, () => {
    // Eine Reißzwecke, sehr groß
    lathe(g, [[0, 0], [0.19, 0], [0.2, 0.03], [0.1, 0.06], [0.07, 0.17], [0.12, 0.21], [0, 0.22]], 0, 0, 0, WARE_RED, 16);
    g.cone(0.018, 0.2, 0, 0.22, 0, C.stahl, {}, 7);
    tag(g, 0.14, 0.2, 0.12);
  });
  cell(2, 0, () => {
    suitcase(g, 0.4, 0.2, 0.3, 0, 0, 0, 2, 0.1);
    suitcase(g, 0.32, 0.15, 0.24, 0.02, 0.2, 0, 7, -0.12);
  });
  // Mitte: Wecker mit verlorener Zeit, Handschuhe (alle links), Büroklammer
  cell(0, 1, () => {
    g.cyl(0.13, 0.13, 0.09, -0.06, 0.1, 0.03, 0xc8302a, { rx: Math.PI / 2 }, 16);
    g.cyl(0.105, 0.105, 0.012, -0.06, 0.135, 0.082, C.papier, { rx: Math.PI / 2, glow: 0.2 }, 16);
    g.box(0.014, 0.08, 0.008, -0.06, 0.14, 0.092, C.dunkel);
    g.box(0.06, 0.014, 0.008, -0.035, 0.135, 0.092, C.dunkel);
    for (const s of [-1, 1]) {
      g.ball(0.045, -0.06 + s * 0.075, 0.28, 0.03, C.messing, { sy: 0.7 }, 7);
      g.beam([-0.06 + s * 0.05, 0.06, 0.03], [-0.06 + s * 0.09, 0, 0.05], 0.012, C.messing);
    }
    tag(g, 0.13, 0.26, 0.08, 0xf1d9a8);
  });
  cell(1, 1, () => {
    for (let i = 0; i < 6; i++) {
      const x = -0.18 + (i % 3) * 0.17, y = i < 3 ? 0.02 : 0.2, c = [0xc8302a, 0x3f78b8, 0x3f9a62, 0xf0b93a, 0x6b4a6e, 0xef9fb0][i]!;
      g.ball(0.055, x, y + 0.08, 0.02, c, { sy: 1.35, sz: 0.55 }, 7);
      g.ball(0.026, x + 0.055, y + 0.06, 0.02, c, { sy: 1.5 }, 5);
      g.box(0.075, 0.04, 0.05, x, y, 0.02, C.papier);
    }
  });
  cell(2, 1, () => {
    const p = [[-0.16, 0.05], [0.14, 0.05], [0.19, 0.11], [0.14, 0.18], [-0.14, 0.18], [-0.18, 0.24], [-0.13, 0.3], [0.1, 0.3], [0.13, 0.25], [0.1, 0.12]];
    for (let i = 1; i < p.length; i++) g.beam([p[i - 1]![0]!, p[i - 1]![1]!, 0.04], [p[i]![0]!, p[i]![1]!, 0.04], 0.016, C.stahl);
    tag(g, 0.16, 0.3, 0.06);
  });
  // Oben: Vogelkäfig mit Schneeball, Tuba, Knopf
  cell(0, 2, () => {
    g.cyl(0.16, 0.16, 0.03, 0, 0, 0, C.messing, {}, 14);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, c = Math.cos(a), s = Math.sin(a);
      g.beam([c * 0.15, 0.02, s * 0.15], [c * 0.15, 0.25, s * 0.15], 0.006, C.messing);
      g.beam([c * 0.15, 0.25, s * 0.15], [0, 0.38, 0], 0.006, C.messing);
    }
    g.ball(0.075, 0, 0.1, 0, 0xf2f6fb, { glow: 0.1 }, 9);
  });
  cell(1, 2, () => {
    lathe(g, [[0.03, 0], [0.035, 0.14], [0.06, 0.24], [0.17, 0.4]], -0.05, 0.04, 0.02, C.messing, 14);
    g.torus(0.1, 0.03, 0.05, 0.1, 0.02, C.messing);
    g.torus(0.07, 0.022, 0.09, 0.2, 0.04, C.messing);
    for (let i = 0; i < 3; i++) g.cyl(0.013, 0.013, 0.08, 0.02 + i * 0.035, 0.2, 0.07, C.stahl, {}, 6);
  });
  cell(2, 2, () => {
    g.cyl(0.2, 0.2, 0.05, 0, 0.18, 0, 0x3f78b8, { rx: 1.35 }, 20);
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.cyl(0.026, 0.026, 0.06, a * 0.05, 0.18 + b * 0.05, 0.005 - b * 0.01, C.dunkel, { rx: 1.35 }, 8);
    tag(g, 0.12, 0.34, 0.08);
  });
  // Ganz oben: Hut auf Hut, ein Gebiss, ein Stück Keks
  cell(0, 3, () => {
    for (let i = 0; i < 3; i++) {
      const c = [0x2a2a30, 0x7a4a2a, 0x3f5a4a][i]!;
      g.cyl(0.17, 0.17, 0.018, 0, i * 0.085, 0, c, {}, 16);
      g.cyl(0.095, 0.11, 0.13, 0, i * 0.085, 0, c, {}, 14);
      g.cyl(0.112, 0.113, 0.03, 0, i * 0.085 + 0.02, 0, [0xc8302a, 0xd9b87c, 0xf0b93a][i]!, {}, 14);
    }
  });
  cell(1, 3, () => {
    g.cyl(0.075, 0.06, 0.15, -0.12, 0, 0.03, 0xbfe0ea, { glow: 0.1 }, 12);
    for (let i = 0; i < 5; i++) g.box(0.018, 0.025, 0.018, -0.12 + Math.cos(i * 0.6 + 0.4) * 0.045, 0.155, 0.03 + Math.sin(i * 0.6 + 0.4) * 0.045, 0xfdfbf2);
    g.torus(0.045, 0.014, -0.12, 0.155, 0.03, 0xef9fb0, { rx: Math.PI / 2 });
    g.beam([0.0, 0.02, 0.1], [0.24, 0.02, 0.0], 0.022, 0xe07a2a); // Karotte. Ein Schneemann hat noch nicht angerufen.
    g.cone(0.022, 0.09, 0.24, 0.0, 0, 0xe07a2a, { rz: -Math.PI / 2, ry: 0.4 }, 6);
  });
  cell(2, 3, () => {
    g.cyl(0.2, 0.21, 0.12, 0, 0, 0, 0xc98a4a, { sz: 0.8 }, 9);
    for (let i = 0; i < 6; i++) g.ball(0.028, Math.cos(i * 1.1) * 0.12, 0.12, Math.sin(i * 1.1) * 0.09, 0x4a2a1c, {}, 6);
    tag(g, 0.18, 0.14, 0.12);
  });
  // Schirmständer im Schaufenster, davor ein einzelner Ski und Schlittschuhe
  g.cyl(0.17, 0.14, 0.36, 6.28, F, 1.24, 0x35506b, {}, 12);
  for (let i = 0; i < 7; i++) umbrella(g, 6.28 + Math.cos(i * 0.9) * 0.08, F + 0.08, 1.24 + Math.sin(i * 0.9) * 0.08, [0xc8302a, 0x2a2a30, 0x3f78b8, 0xf0b93a, 0x3f9a62, 0x6b4a6e, 0xef9fb0][i]!, Math.cos(i * 0.9) * 0.1);
  g.box(0.1, 1.55, 0.025, 7.42, F, 1.44, 0xf0b93a, { rx: -0.05 });
  g.box(0.1, 0.12, 0.05, 7.42, F + 0.66, 1.42, C.dunkel, { rx: -0.05 });
  g.box(0.1, 0.03, 0.025, 7.42, F + 1.3, 1.4, 0xc8302a, { rx: -0.05 });
  // Schaukelpferd ohne Reiter
  g.at(6.95, F, 1.05, -0.5, () => {
    for (const s of [-1, 1]) {
      const r = Array.from({ length: 6 }, (_, i) => [(i / 5 - 0.5) * 0.62, 0.02 + ((i / 5 - 0.5) * 2) ** 2 * 0.09, s * 0.1]);
      for (let i = 1; i < r.length; i++) g.beam(r[i - 1]!, r[i]!, 0.018, 0xc8302a);
      for (const q of [-1, 1]) g.beam([q * 0.15, 0.05, s * 0.1], [q * 0.12, 0.24, s * 0.06], 0.022, C.papier);
    }
    g.ball(0.11, 0, 0.3, 0, C.papier, { sx: 1.7 }, 9);
    g.beam([0.14, 0.32, 0], [0.24, 0.5, 0], 0.055, C.papier);
    g.ball(0.06, 0.28, 0.52, 0, C.papier, { sx: 1.5 }, 8);
    for (let i = 0; i < 4; i++) g.ball(0.03, 0.13 + i * 0.03, 0.4 + i * 0.055, 0, 0x7a4a2a, {}, 5);
    g.box(0.12, 0.03, 0.17, -0.02, 0.4, 0, 0x3f78b8);
  });
  // Ausgabetresen an der Klappe, Glocke, Karteikasten
  g.box(0.34, 0.74, 1.5, 7.4, F, 0.06, 0x7a4450, { stuff: 'latten' });
  g.box(0.42, 0.05, 1.6, 7.4, F + 0.74, 0.06, C.holzHell);
  g.box(0.24, 0.1, 0.32, 7.38, F + 0.79, -0.4, C.holz);
  for (let i = 0; i < 6; i++) g.box(0.19, 0.12, 0.012, 7.38, F + 0.81, -0.52 + i * 0.045, i % 2 ? C.papier : 0xf1d9a8);
  g.ball(0.065, 7.42, F + 0.79, 0.24, C.messing, { sy: 0.75 }, 9);
  g.ball(0.016, 7.42, F + 0.85, 0.24, C.dunkel, {}, 5);
  // Ein einzelner Stiefel wartet auf seinen Fuß
  g.cyl(0.06, 0.065, 0.2, 7.36, F + 0.79, 0.52, 0x7a4a2a, {}, 9);
  g.ball(0.065, 7.31, F + 0.83, 0.52, 0x7a4a2a, { sx: 1.4, sy: 0.7 }, 7);
  globe(g, 6.72, 2.42, 0.5, 3.05, 0.13, 1.9);
}
