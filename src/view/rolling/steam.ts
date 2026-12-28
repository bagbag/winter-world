import * as THREE from 'three';
import type { Geo } from '../geo.ts';
import { buffers, bulb, GAUGE, lathe, lit, once, pearl, plan, profile, RAIL, rim, rod, shiny, sitter, soft, stander, text, vault, wheelset, type Draw } from './kit.ts';
import type { Look } from './types.ts';

/*
 * Dampflok „Winterexpress“, Achsfolge 1’C, 5,6 lang, und ihr Tender. Treibräder, Stangen und Zylinder sitzen auf einem
 * Rahmen, der dem Gleis folgt; Kessel und Führerhaus liegen wie in der Simulation auf den Punkten ±0,3 der Länge.
 */
const BLACK = 0x23302c, RED = 0xb3322a, BRASS = 0xdba94a, STEEL = 0xc3c9cf, SOOT = 0x191b1d, CREAM = 0xf0e3c6;
const R = 0.46, CRANK = 0.2, ROD = 1.3, MID = -0.15, PITCH = 1.1, AXLE = RAIL + R;
const ROD_X = 0.7, MAIN_X = 0.775;
/** Kurbeln links und rechts um eine Vierteldrehung versetzt, sonst bliebe die Lok im Totpunkt stehen. */
const QUARTER = (s: number): number => (s > 0 ? 0 : Math.PI / 2);

const drivers = (rich: boolean): Draw => (g) => {
  g.cyl(0.06, 0.06, 1.2, 0, -0.6, 0, 0x5a5d63, { rz: Math.PI / 2 }, 6);
  for (const s of [-1, 1]) {
    const x = s * GAUGE, a = QUARTER(s), o = { rz: (-s * Math.PI) / 2 };
    lathe(g, [[R - 0.075, 0.05], [R, 0.05], [R, -0.05], [R + 0.03, -0.055], [R + 0.03, -0.08], [R - 0.075, -0.08], [R - 0.075, 0.05]], x, 0, 0, STEEL, shiny(0.7, o), rich ? 16 : 12);
    for (let i = 0; i < (rich ? 10 : 5); i++) {
      const b = (i / (rich ? 10 : 5)) * Math.PI * (rich ? 2 : 1);
      if (rich) rod(g, [x, Math.cos(b) * 0.06, Math.sin(b) * 0.06], [x, Math.cos(b) * (R - 0.06), Math.sin(b) * (R - 0.06)], 0.024, RED);
      else g.box(0.05, R * 1.8, 0.05, x, -R * 0.9, 0, RED, { rx: b });
    }
    // Gegengewicht gegenüber dem Kurbelzapfen
    for (let i = -2; i <= 2; i++) g.box(0.07, 0.15, 0.13, x, -Math.cos(a + i * 0.3) * 0.31 - 0.075, -Math.sin(a + i * 0.3) * 0.31, 0x8f2822, { rx: a + i * 0.3 });
    lathe(g, [[0, 0.08], [0.1, 0.08], [0.11, -0.05]], x, 0, 0, RED, shiny(0.3, o), 10);
    g.cyl(0.035, 0.035, MAIN_X + 0.03 - GAUGE, s * (GAUGE + (MAIN_X + 0.03 - GAUGE) / 2), Math.cos(a) * CRANK - (MAIN_X + 0.03 - GAUGE) / 2, Math.sin(a) * CRANK, STEEL, shiny(1, { rz: Math.PI / 2 }), 8);
  }
};
const chassis: Draw = (g) => {
  for (const s of [-1, 1]) {
    g.box(0.05, 0.26, 4.5, s * 0.42, AXLE - 0.1, 0.1, RED);
    // Zylinder mit Schieberkasten
    g.cyl(0.165, 0.165, 0.56, s * 0.7, AXLE - 0.28, 1.76, BLACK, shiny(0.35, { rx: Math.PI / 2 }), 14);
    for (const z of [1.47, 2.05]) g.cyl(0.18, 0.18, 0.04, s * 0.7, AXLE - 0.02, z, BRASS, shiny(1, { rx: Math.PI / 2 }), 14);
    g.cyl(0.05, 0.05, 0.12, s * 0.7, AXLE - 0.06, 2.12, STEEL, shiny(1, { rx: Math.PI / 2 }), 8);
    soft(g, 0.3, 0.2, 0.5, s * 0.66, AXLE + 0.15, 1.76, BLACK, shiny(0.35), 0.04);
    // Gleitbahn des Kreuzkopfs
    for (const y of [0.075, -0.1]) g.box(0.05, 0.025, 0.62, s * MAIN_X, AXLE + y, 1.14, STEEL, shiny(0.9));
    g.box(0.12, 0.36, 0.05, s * 0.7, AXLE - 0.12, 0.82, RED);
    // Bremsklötze und Sandrohre
    for (const z of [0.95, MID, -1.25]) {
      g.box(0.05, 0.24, 0.05, s * 0.54, AXLE - 0.2, z - R - 0.05, 0x3a3d42, { rx: 0.12 });
      rod(g, [s * 0.5, 1.0, z + 0.44], [s * 0.54, 0.36, z + 0.4], 0.014, 0x55595f);
    }
  }
  g.box(0.9, 0.12, 0.5, 0, AXLE - 0.05, 1.76, BLACK);
};
const coupling: Draw = (g) => {
  g.box(0.045, 0.08, PITCH * 2, 0, -0.04, 0, STEEL, shiny(0.9));
  g.box(0.05, 0.03, PITCH * 2 - 0.3, 0, -0.015, 0, RED);
  for (const z of [-PITCH, 0, PITCH]) {
    g.cyl(0.075, 0.075, 0.055, 0, -0.0275, z, STEEL, shiny(1, { rz: Math.PI / 2 }), 10);
    g.cyl(0.03, 0.03, 0.03, 0, 0.07, z, BRASS, shiny(1), 6);
  }
};
const mainRod: Draw = (g) => {
  rod(g, [0, 0, 0], [0, 0, -ROD], 0.032, STEEL, shiny(1));
  for (const [z, r] of [[0, 0.055], [-ROD, 0.08]] as const) g.cyl(r, r, 0.055, 0, -0.0275, z, STEEL, shiny(1, { rz: Math.PI / 2 }), 10);
};
const crosshead: Draw = (g) => {
  soft(g, 0.09, 0.14, 0.14, 0, -0.07, 0, STEEL, shiny(1), 0.02);
  rod(g, [-0.02, 0, 0], [-0.02, 0, 0.72], 0.022, STEEL, shiny(1));
};
const link: Draw = (g) => {
  g.box(0.03, 0.34, 0.06, 0, -0.17, 0, STEEL, shiny(0.9));
  g.cyl(0.04, 0.04, 0.06, 0, -0.03, 0, BRASS, shiny(1, { rz: Math.PI / 2 }), 8);
};
const valveRod: Draw = (g) => void rod(g, [0, 0, 0], [0, 0, 1.15], 0.017, STEEL, shiny(1));

/** Kesselring */
const ring = (): THREE.BufferGeometry => once('ring18', () => new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).rotateX(Math.PI / 2));
const BOILER = 1.56, BR = 0.56;
const lamp = (g: Geo, x: number, y: number, z: number): void => {
  g.cyl(0.115, 0.13, 0.15, x, y - 0.075, z, BLACK, shiny(0.35, { rx: Math.PI / 2 }), 10);
  rim(g, 0.115, 0.02, x, y, z + 0.075, BRASS, shiny(1));
  g.cyl(0.05, 0.065, 0.06, x, y + 0.11, z - 0.02, BLACK, {}, 7);
  g.cyl(0.095, 0.095, 0.02, x, y - 0.01, z + 0.08, 0xfff0c8, bulb(3.2, { rx: Math.PI / 2 }), 10);
};
const boiler: Draw = (g) => {
  // Kessel als ein Drehteil von der Rauchkammertür bis vor das Führerhaus
  lathe(g, [[BR, 0], [BR, 2.75], [BR + 0.03, 2.76], [BR + 0.03, 3.62], [BR + 0.05, 3.63], [BR + 0.05, 3.7], [BR - 0.02, 3.72], [BR - 0.05, 3.74], [0.3, 3.82], [0, 3.84]], 0, BOILER, -1.28, BLACK, shiny(0.35, { rx: Math.PI / 2 }), 18);
  for (const z of [-1.1, -0.35, 0.4, 1.15]) g.add(ring(), 0, BOILER, z, BR + 0.012, BR + 0.012, 0.05, BRASS, shiny(1));
  g.add(ring(), 0, BOILER, 2.2, BR + 0.036, BR + 0.036, 0.04, STEEL, shiny(0.8));
  // Rauchkammertür
  g.cyl(0.05, 0.05, 0.07, 0, BOILER - 0.035, 2.58, BRASS, shiny(1, { rx: Math.PI / 2 }), 8);
  rod(g, [-0.13, BOILER, 2.62], [0.13, BOILER, 2.62], 0.018, STEEL, shiny(1));
  rod(g, [0, BOILER - 0.02, 2.61], [0.07, BOILER - 0.17, 2.61], 0.016, STEEL, shiny(1));
  for (const y of [0.16, -0.16]) g.box(0.44, 0.045, 0.02, 0.2, BOILER + y - 0.02, 2.49, SOOT, { ry: 0.12 });
  // Schornstein, Sanddom, Dampfdom
  lathe(g, [[0.27, 0], [0.2, 0.07], [0.165, 0.16], [0.18, 0.5], [0.23, 0.66], [0.25, 0.68]], 0, BOILER + BR - 0.05, 2, BLACK, shiny(0.35), 12);
  lathe(g, [[0.235, 0], [0.28, 0.03], [0.285, 0.07], [0.25, 0.11], [0.2, 0.11], [0.17, 0.02], [0, 0]], 0, BOILER + BR + 0.6, 2, BRASS, shiny(1), 12);
  lathe(g, [[0.27, 0], [0.22, 0.06], [0.215, 0.24], [0.17, 0.34], [0.07, 0.39], [0, 0.39]], 0, BOILER + BR - 0.05, 0.85, BLACK, shiny(0.35), 14);
  lathe(g, [[0.31, 0], [0.26, 0.06], [0.255, 0.3], [0.2, 0.42], [0.09, 0.48], [0, 0.485]], 0, BOILER + BR - 0.05, -0.05, BRASS, shiny(1), 12);
  // Glocke, Sicherheitsventile, Pfeife
  for (const s of [-1, 1]) rod(g, [s * 0.12, BOILER + BR - 0.02, 1.42], [s * 0.1, BOILER + BR + 0.2, 1.42], 0.018, SOOT);
  lathe(g, [[0.11, 0], [0.085, 0.04], [0.07, 0.13], [0, 0.17]], 0, BOILER + BR + 0.05, 1.42, BRASS, shiny(1), 10);
  for (const s of [-0.1, 0.1]) lathe(g, [[0.05, 0], [0.035, 0.05], [0.035, 0.14], [0.055, 0.16], [0, 0.19]], s, BOILER + BR - 0.02, -0.72, BRASS, shiny(1), 8);
  g.cyl(0.028, 0.028, 0.2, 0.2, BOILER + BR - 0.06, -0.95, BRASS, shiny(1), 6);
  // Umlaufblech mit roter Kante, Laufstange, Leitungen
  for (const s of [-1, 1]) {
    g.box(0.42, 0.045, 3.95, s * 0.6, 1.1, 0.7, BLACK, shiny(0.3));
    g.box(0.03, 0.08, 3.96, s * 0.8, 1.07, 0.7, RED, shiny(0.35));
    rod(g, [s * (BR + 0.09), BOILER + 0.14, -1.2], [s * (BR + 0.09), BOILER + 0.14, 2.2], 0.016, BRASS, shiny(1));
    for (const z of [-0.8, 0.3, 1.4, 2.15]) rod(g, [s * BR * 0.95, BOILER + 0.14, z], [s * (BR + 0.09), BOILER + 0.14, z], 0.014, BRASS, shiny(1));
    g.cyl(0.13, 0.13, 0.8, s * 0.6, 0.86, 0.1, BLACK, shiny(0.35, { rx: Math.PI / 2 }), 10);
    // Dampfrohr zum Zylinder
    rod(g, [s * 0.42, BOILER - 0.2, 1.9], [s * 0.66, 1.05, 1.78], 0.075, BLACK, shiny(0.35));
    // Tritte vorn
    g.box(0.24, 0.03, 0.2, s * 0.66, 0.62, 2.5, SOOT);
    rod(g, [s * 0.72, 1.08, 2.56], [s * 0.72, 0.62, 2.56], 0.02, SOOT);
  }
  // Luftpumpe rechts
  g.cyl(0.095, 0.095, 0.22, -0.62, 1.2, 1.2, SOOT, shiny(0.35), 10);
  g.cyl(0.08, 0.08, 0.2, -0.62, 1.44, 1.2, BRASS, shiny(1), 10);
  // Pufferbohle
  soft(g, 1.56, 0.26, 0.12, 0, 0.62, 2.68, RED, shiny(0.35), 0.03);
  g.box(1.52, 0.035, 0.4, 0, 1.095, 2.5, BLACK);
  g.box(1.3, 0.24, 0.05, 0, 0.88, 2.62, BLACK);
  text(g, '24-12', 0, 0.75, 2.745, 0.11, 0, CREAM);
  for (const [x, y] of [[-0.5, 1.26], [0.5, 1.26]] as const) lamp(g, x, y, 2.6);
  lamp(g, 0, BOILER + BR + 0.13, 2.36);
  // Adventskranz mit Schleife an der Rauchkammertür
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    pearl(g, 0.095, Math.cos(a) * 0.36, BOILER + Math.sin(a) * 0.36, 2.52, i % 2 ? 0x2f6a3b : 0x3a7a46, { rz: a, sz: 0.7 });
    if (i % 3 === 0) pearl(g, 0.032, Math.cos(a + 0.2) * 0.37, BOILER + Math.sin(a + 0.2) * 0.37, 2.585, 0xd63a2e, shiny(0.4));
  }
  for (const s of [-1, 1]) {
    g.ball(0.085, s * 0.085, BOILER - 0.36, 2.58, 0xc22d2d, { sx: 1.2, sy: 0.75, sz: 0.5 }, 7);
    g.box(0.05, 0.17, 0.02, s * 0.05, BOILER - 0.55, 2.575, 0xc22d2d, { rz: s * 0.3 });
  }
  buffers(g, 5.6, 0x2b2d31, [1]);
};

const CZ = -1.98, CL = 1.42, CW = 1.58, FLOOR = 1.06;
/** Führerhaus mit offenen Fenstern, damit man das Personal sieht */
const cab: Draw = (g) => {
  const z0 = CZ - CL / 2, z1 = CZ + CL / 2;
  g.box(1.5, 0.12, CL + 0.3, 0, FLOOR - 0.12, CZ, SOOT);
  g.box(1.3, 0.24, 1.5, 0, 0.72, CZ, 0x2d2d32);
  for (const s of [-1, 1]) {
    const x = s * (CW / 2 - 0.02);
    g.box(0.045, 0.78, CL, x, FLOOR - 0.06, CZ, BLACK, shiny(0.35));
    g.box(0.05, 0.13, CL, x, 2.22, CZ, BLACK, shiny(0.35));
    for (const [z, w] of [[z1 - 0.07, 0.14], [CZ + 0.02, 0.09], [z0 + 0.05, 0.1]] as const) g.box(0.05, 0.52, w, x, 1.74, z, BLACK, shiny(0.35));
    g.box(0.06, 0.035, CL + 0.02, x + s * 0.01, 1.71, CZ, BRASS, shiny(1));
    g.box(0.1, 0.055, 0.72, x + s * 0.03, 1.73, CZ + 0.33, 0x6a3f26);
    // Zierlinie und Nummernschild
    for (const y of [1.12, 1.6]) g.box(0.01, 0.018, CL - 0.16, x + s * 0.026, y, CZ, BRASS, shiny(1));
    for (const z of [z0 + 0.08, z1 - 0.08]) g.box(0.01, 0.49, 0.018, x + s * 0.026, 1.12, z, BRASS, shiny(1));
    g.box(0.012, 0.24, 0.8, x + s * 0.028, 1.25, CZ, 0x8a2a22, shiny(0.4));
    text(g, 'WINTEREXPRESS', x + s * 0.036, 1.37, CZ, 0.075, (s * Math.PI) / 2, BRASS, shiny(0.8));
    rod(g, [x + s * 0.03, 1.15, z0 - 0.03], [x + s * 0.03, 1.75, z0 - 0.03], 0.014, BRASS, shiny(1));
    g.box(0.26, 0.03, 0.26, s * 0.64, 0.6, z0 + 0.12, SOOT);
    g.box(0.26, 0.03, 0.26, s * 0.64, 0.84, z0 + 0.12, SOOT);
    g.box(0.03, 0.4, 0.03, s * 0.74, 0.6, z0 + 0.2, SOOT);
    // Stirnwand mit Fenster
    g.box(0.5, 0.74, 0.045, s * 0.54, FLOOR - 0.02, z1, BLACK, shiny(0.35));
    g.box(0.09, 0.5, 0.045, s * 0.745, 1.76, z1, BLACK, shiny(0.35));
    g.box(0.08, 0.5, 0.045, s * 0.36, 1.76, z1, BLACK, shiny(0.35));
    rim(g, 0.02, 0.008, s * 0.55, 1.76, z1 + 0.03, BRASS);
  }
  g.box(CW, 0.14, 0.045, 0, 2.22, z1, BLACK, shiny(0.35));
  g.box(0.7, 0.2, 0.045, 0, 2.06, z1, BLACK, shiny(0.35));
  vault(g, CW + 0.12, 0.2, CL + 0.42, 0.06, 2.34, CZ - 0.06, 0x3a4844, shiny(0.25));
  g.box(0.5, 0.05, 0.4, 0, 2.6, CZ, 0x2f3b38);
  // Lichterkette an der Dachkante
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) pearl(g, 0.032, s * (CW / 2 + 0.065), 2.33 - (i % 2) * 0.03, CZ - 0.72 + i * 0.22, [0xffc85a, 0xff5a3c, 0x6ad08a][i % 3]!, bulb(2));
  buffers(g, 5.6, 0x2b2d31, [-1]);
};
/** Inneres mit eigener Lampe: Kesselrückwand, Feuerloch, Armaturen */
const cabInside: Draw = (g) => {
  const z1 = CZ + CL / 2 - 0.03;
  g.cyl(BR - 0.02, BR - 0.02, 0.12, 0, BOILER - 0.06, z1 - 0.05, 0x3b4844, lit(0.35, { rx: Math.PI / 2 }), 18);
  g.box(0.9, 0.55, 0.12, 0, FLOOR, z1 - 0.05, 0x3b4844, lit(0.35));
  g.cyl(0.16, 0.16, 0.03, 0, 1.3, z1 - 0.13, SOOT, { rx: Math.PI / 2 }, 12);
  g.box(0.22, 0.16, 0.02, 0, 1.235, z1 - 0.15, 0xff8a2a, bulb(2.2));
  g.box(0.3, 0.2, 0.03, 0.3, 1.21, z1 - 0.2, 0x4a4e55, { ry: 0.5 });
  for (const [x, y, r] of [[-0.24, 1.9, 0.09], [0, 1.98, 0.07], [0.22, 1.88, 0.08]] as const) {
    g.cyl(r, r, 0.04, x, y - 0.02, z1 - 0.13, BRASS, shiny(1, { rx: Math.PI / 2 }), 12);
    g.cyl(r * 0.82, r * 0.82, 0.01, x, y - 0.005, z1 - 0.155, 0xfff6e0, lit(1.1, { rx: Math.PI / 2 }), 12);
    g.box(0.012, r * 0.8, 0.006, x + 0.01, y - 0.01, z1 - 0.165, 0xc22d2d, { rz: x * 4 });
  }
  rod(g, [-0.05, 1.72, z1 - 0.12], [-0.34, 1.84, z1 - 0.2], 0.02, 0xc22d2d, lit(0.3));
  for (const [x, y] of [[0.3, 1.62], [-0.33, 1.58], [0.12, 1.66]] as const) rim(g, 0.055, 0.014, x, y, z1 - 0.17, 0xc22d2d, lit(0.4));
  for (const s of [-0.12, -0.07]) g.cyl(0.013, 0.013, 0.26, s, 1.5, z1 - 0.13, 0xbfe6ea, lit(0.8), 5);
  for (const s of [-1, 1]) {
    g.box(0.012, 0.6, CL - 0.1, s * (CW / 2 - 0.055), FLOOR, CZ, 0xc78a4c, lit(0.42));
    soft(g, 0.3, 0.06, 0.3, s * 0.56, 1.4, CZ - 0.1, 0x6a3f26, lit(0.3), 0.02);
  }
  g.box(CW - 0.16, 0.02, CL, 0, 2.33, CZ, 0xe6c48e, lit(0.8));
  g.box(1.4, 0.02, CL, 0, FLOOR, CZ, 0x7a5a3a, lit(0.4));
  pearl(g, 0.055, 0, 2.27, CZ, 0xffd9a0, bulb(2.6));
  // Teekanne auf dem Kessel, dort bleibt sie warm
  pearl(g, 0.06, 0.12, 2.12, z1 - 0.13, 0x3f74b5, shiny(0.5));
};
const driver: Draw = (g) => {
  sitter(g, 0, 0, 0, 0x2f4f7a, 0x24324a, 'schirm');
  g.box(0.22, 0.05, 0.05, 0, 0.43, 0.13, 0xb5342f);
};
const stoker: Draw = (g) => {
  stander(g, 0, 0, 0, 0x6b6f76, 0x3a3d42, 'schirm');
  rod(g, [0.14, 0.6, 0.2], [0.05, 0.25, 0.62], 0.018, 0xb58a5a);
  g.box(0.2, 0.03, 0.24, 0.04, 0.2, 0.72, 0x55595f, { rx: 0.2 });
  pearl(g, 0.07, 0.04, 0.24, 0.72, SOOT);
};

export const steamLoco: Look = {
  parts: {
    'dampf/treibachse': drivers(true), 'dampf/treibachse2': drivers(false), 'dampf/rahmen': chassis, 'dampf/kuppelstange': coupling, 'dampf/treibstange': mainRod, 'dampf/kreuzkopf': crosshead,
    'dampf/schwinge': link, 'dampf/schieber': valveRod, 'dampf/laufachse': wheelset(0.25, 12, RED), 'dampf/kessel': boiler, 'dampf/haus': cab, 'dampf/innen': cabInside,
    'dampf/führer': driver, 'dampf/heizer': stoker,
    'dampf/haube': (g) => vault(g, CW + 0.06, 0.2, CL + 0.34, 0.09, 0, 0, 0xeaf1fa),
  },
  far: (g) => {
    lathe(g, [[BR, 0], [BR, 3.6], [0.3, 3.8], [0, 3.82]], 0, BOILER, -1.28, BLACK, { rx: Math.PI / 2 }, 10);
    g.cyl(0.26, 0.2, 0.75, 0, 2.05, 2, BLACK, {}, 8);
    g.cyl(0.29, 0.26, 0.12, 0, 2.72, 2, BRASS, {}, 8);
    g.cyl(0.2, 0.25, 0.42, 0, 2.05, -0.05, BRASS, {}, 8);
    g.box(1.6, 0.1, 4, 0, 1.07, 0.7, RED);
    g.box(1.56, 0.26, 0.12, 0, 0.62, 2.68, RED);
    g.box(1.58, 0.7, CL, 0, 1, CZ, BLACK);
    g.box(1.5, 0.54, CL - 0.05, 0, 1.7, CZ, 0xffbf74, lit(0.95));
    g.box(1.7, 0.16, CL + 0.42, 0, 2.3, CZ - 0.06, 0x3a4844);
    for (const z of [0.95, MID, -1.25]) for (const s of [-1, 1]) g.cyl(R, R, 0.1, s * 0.58, AXLE - 0.05, z, RED, { rz: Math.PI / 2 }, 10);
    for (const s of [-1, 1]) g.box(0.24, 0.32, 0.6, s * 0.68, 0.6, 1.76, BLACK);
    for (const [x, y] of [[-0.5, 1.26], [0.5, 1.26], [0, 2.25]] as const) g.cyl(0.13, 0.13, 0.1, x, y, 2.6, 0xfff0c8, bulb(3.2, { rx: Math.PI / 2 }), 6);
  },
  show: (r) => {
    const f = r.track(MID), a = r.way / R, rich = r.level === 0;
    r.put('dampf/kessel', r.body);
    r.put('dampf/haus', r.body);
    r.put('dampf/innen', r.body);
    r.put('dampf/rahmen', f, 0, 0, -MID);
    r.put('dampf/laufachse', r.track(2.03), 0, RAIL + 0.25, 0, r.way / 0.25);
    for (const z of [PITCH, 0, -PITCH]) r.put(rich ? 'dampf/treibachse' : 'dampf/treibachse2', f, 0, AXLE, z, a);
    for (const s of [-1, 1]) {
      const b = a + QUARTER(s), py = Math.cos(b) * CRANK, pz = Math.sin(b) * CRANK, c = pz + Math.sqrt(ROD * ROD - py * py);
      r.put('dampf/kuppelstange', f, s * ROD_X, AXLE + py, pz);
      r.put('dampf/treibstange', f, s * MAIN_X, AXLE, c, Math.asin(py / ROD));
      r.put('dampf/kreuzkopf', f, s * MAIN_X, AXLE, c);
      if (!rich) continue;
      const w = Math.cos(b) * 0.3;
      r.put('dampf/schwinge', f, s * 0.72, AXLE + 0.26, 0.55, w);
      r.put('dampf/schieber', f, s * 0.72, AXLE + 0.26, 0.55 + Math.sin(w) * 0.12);
    }
    if (r.snow > 0.03) r.put('dampf/haube', r.body, 0, 2.27 + r.snow * 0.1, CZ - 0.06);
    if (r.folk) {
      r.put('dampf/führer', r.body, -0.55, 1.47, CZ - 0.02, 0, r.v < 0.1 ? -0.9 : 0.05 + Math.sin(r.time * 0.4) * 0.15);
      // Der Heizer schaufelt vom Tender ins Feuerloch
      const k = r.v > 0.2 ? Math.sin(r.time * 1.5) : -0.4;
      r.put('dampf/heizer', r.body, 0.12, FLOOR, CZ - 0.34, k > 0.8 ? 0.12 : 0, Math.PI / 2 - k * 1.45);
    }
    // Vier Auspuffschläge je Umdrehung, ab höherem Tempo verschmelzen sie zur Fahne
    if (r.v > 0.3) {
      if (r.every((Math.PI * R) / (r.v < 3 ? 2 : 5))) r.puff(0, 2.85, 2, 0.6 + 0.28 / (0.6 + r.v * 0.3), 0.97, 3.2, 1.7, 0.15, 1);
      if (r.v < 2 && r.every(0.35)) for (const s of [-1, 1]) r.puff(s * 0.85, 0.6, 2.1, 0.2, 1, 0.9, 0.3, 0);
    } else {
      if (r.tick(3)) r.puff(0, 2.85, 2, 0.34, 1, 3, 0.8, 0, 0.6);
      if (r.tick(2.2)) r.puff(0.1, 2.4, -0.72, 0.13, 1, 1, 1.4);
    }
  },
  pools: [{ z: 5.4, r: 5.5, power: 0.9, kind: 'vorn' }, { z: 9.5, r: 6.5, power: 0.4, kind: 'vorn' }, { z: -1.9, r: 3.4, power: 0.4, kind: 'warm' }],
  // Dicht hinter dem Stirnfenster, sonst füllen die Pfosten das Bild
  eye: { x: 0.56, y: 2.0, z: CZ + 0.54 },
  winke: { x: -CW / 2, y: 1.8, z: CZ + 0.36 },
};

/* ------------------------------------------------------------------ Tender */
const TL = 2.6;
export const tender: Look = {
  parts: {
    'tender/kasten': (g) => {
      plan(g, 1.5, TL - 0.2, 0.86, 0.82, BLACK, shiny(0.35), 0.1, 0.1, 0);
      profile(g, [[-1.12, 1.66], [1.05, 1.66], [1.05, 1.9], [0.72, 2.06], [-1.12, 2.06]], 1.4, BLACK, shiny(0.35), 0.03);
      g.box(1.2, 0.02, 1.7, 0, 2.052, -0.2, SOOT);
      g.box(1.4, 0.1, TL - 0.24, 0, 0.72, 0, RED);
      for (const s of [-1, 1]) {
        for (const y of [0.9, 1.6]) g.box(0.01, 0.022, TL - 0.42, s * 0.755, y, 0, BRASS, shiny(1));
        for (const z of [-1, 1]) g.box(0.01, 0.72, 0.022, s * 0.755, 0.9, z * (TL / 2 - 0.22), BRASS, shiny(1));
        text(g, 'NORDPOL', s * 0.758, 1.27, 0, 0.2, (s * Math.PI) / 2, BRASS, shiny(0.8));
        // Achslager auf den Achsen der Simulation
        for (const z of [-0.78, 0.78]) {
          g.box(0.07, 0.42, 0.3, s * 0.72, 0.42, z, RED);
          soft(g, 0.1, 0.16, 0.16, s * 0.76, 0.44, z, 0x4a4e55, {}, 0.02);
        }
        rod(g, [s * 0.72, 0.95, TL / 2 - 0.08], [s * 0.72, 1.9, TL / 2 - 0.1], 0.016, BRASS, shiny(1));
        g.cyl(0.09, 0.09, 0.05, s * 0.45, 1.05, -TL / 2 + 0.08, 0xff3a24, bulb(1.2, { rx: Math.PI / 2 }), 8);
      }
      // Einfülldeckel und Leiter hinten
      g.cyl(0.2, 0.2, 0.07, 0, 2.06, -0.98, BLACK, shiny(0.35), 12);
      rod(g, [-0.16, 2.14, -0.98], [0.16, 2.14, -0.98], 0.018, BRASS, shiny(1));
      buffers(g, TL);
      // Schaufelbrett zur Lok, darin eine Kiste mit Apfel und Brot
      g.box(0.5, 0.3, 0.3, 0, 1.06, TL / 2 - 0.05, 0x6a3f26);
    },
    'tender/kohle': (g) => {
      for (let i = 0; i < 26; i++) {
        const u = ((i * 0.618) % 1) - 0.5, v = ((i * 0.381 + 0.1) % 1) - 0.5, h = (1 - u * u * 3) * (1 - v * v * 3) * 0.24;
        g.ball(0.15 + ((i * 7) % 5) * 0.016, u * 1.05, h - 0.02, v * 1.6 - 0.12, i % 3 ? 0x1d1f22 : 0x2b2e33, shiny(0.5, { rx: i, ry: i * 2, sy: 0.75 }), 4);
      }
    },
    'tender/achse': wheelset(0.25, 12, RED),
  },
  far: (g) => {
    g.box(1.5, 1.16, TL - 0.2, 0, 0.75, 0, BLACK);
    g.box(1.2, 0.16, 1.7, 0, 1.9, -0.2, 0x1d1f22);
    for (const z of [-0.78, 0.78]) g.cyl(0.25, 0.25, 1.2, 0, RAIL + 0.25 - 0.6, z, RED, { rz: Math.PI / 2 }, 8);
  },
  show: (r) => {
    r.put('tender/kasten', r.body);
    r.put('tender/kohle', r.body, 0, 2.06, -0.1);
    for (const z of [-0.78, 0.78]) r.put('tender/achse', r.track(z), 0, RAIL + 0.25, 0, r.way / 0.25);
  },
  pools: [],
};
