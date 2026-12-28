import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { kerze, polster } from '../../einrichtung.ts';
import { C, FLOOR, dielen, draht, fleck, globe, kuppe, dreh, mark, stab, suitcase, vorn } from './kit.ts';

/**
 * Fundbüro, lokal zum Empfangsgebäude: x 5,83 bis 7,61, z −1,46 bis 1,61. Ausgabeklappe nach Osten zum Durchgang.
 * Die großen Stücke stammen aus dem Bastelzimmer. Man führt sie als „Eigentümer vermutlich groß“.
 */
const F = FLOOR, WALL = -1.44, WARE_RED = 0xc8302a, TRESEN = F + 0.79;
/** Kerzenleuchter auf dem Tresen, ebenfalls gefunden. Er brennt nachts und bei Stromausfall. `y` ist sein Fuß. */
export const LOST_FLAME = [7.36, TRESEN, -0.64] as const;
/** Anhänger am Faden */
const tag = (g: Geo, x: number, y: number, z: number, c = 0xf5ecd8) => {
  mark(g, 0.006, 0.1, x + 0.015, y - 0.045, z + 0.028, 0x8a7a5a, { rz: 0.3 });
  mark(g, 0.055, 0.075, x + 0.03, y - 0.122, z + 0.03, c, { rz: 0.15 });
  mark(g, 0.036, 0.008, x + 0.032, y - 0.122, z + 0.032, 0x6a5a48, { rz: 0.15 });
};
/** Zugeklappter Schirm: Stoff in Falten, Stock, gebogener Griff */
const umbrella = (g: Geo, x: number, y: number, z: number, c: number, lean: number) => {
  const o = { rz: -lean * 1.6 } as const, s = Math.sin(lean * 1.6), k = Math.cos(lean * 1.6), at = (h: number, side = 0): V3 => [x + s * h + k * side, y + k * h - s * side, z];
  dreh(g, [[0.008, 0], [0.026, 0.1], [0.044, 0.42], [0.03, 0.56], [0.012, 0.6]], x, y, z, c, 6, { ...o, stuff: 'stoff' });
  draht(g, [at(0.58), at(0.72), at(0.765, 0.022), at(0.75, 0.055), at(0.71, 0.062)], 0.011, C.holzHell, 5, { stuff: 'holz' });
};

/** Regal an der Rückwand mit zwölf Fächern */
function regal(g: Geo): void {
  g.box(1.72, 2.19, 0.03, 6.72, F, WALL + 0.02, 0x6e4a30, { stuff: 'latten' });
  g.stuff = 'holz';
  for (const x of [5.88, 6.45, 7.02, 7.57]) g.box(0.05, 2.2, 0.38, x, F, WALL + 0.2, C.holz);
  const Y = [0.06, 0.6, 1.12, 1.66];
  for (const y of [...Y, 2.18]) g.box(1.74, 0.04, 0.4, 6.72, F + y - 0.04, WALL + 0.21, C.holzHell);
  g.stuff = 'lack';
  // Fachnummern aus Papier; die Sieben klebt schief
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) mark(g, 0.07, 0.03, [6.165, 6.735, 7.295][c]! - 0.2, F + Y[r]! - 0.02, WALL + 0.412, C.papier, { rz: r * 3 + c === 6 ? 0.25 : 0 });
  const cell = (c: number, r: number, fn: () => void) => g.at([6.165, 6.735, 7.295][c]!, F + Y[r]!, WALL + 0.22, 0, fn);
  // Unten: Koffer
  cell(0, 0, () => {
    g.stuff = 'stoff';
    suitcase(g, 0.44, 0.3, 0.17, 0, 0, 0.02, 6);
    g.stuff = 'lack';
    tag(g, 0.12, 0.3, 0.12);
  });
  cell(1, 0, () => {
    // Eine Reißzwecke, sehr groß
    dreh(g, [[0.19, 0], [0.205, 0.015], [0.19, 0.035], [0.1, 0.06], [0.07, 0.1], [0.075, 0.17], [0.12, 0.205], [0.11, 0.22], [0, 0.225]], 0, 0, 0, WARE_RED, 14);
    g.cone(0.018, 0.2, 0, 0.22, 0, C.stahl, { stuff: 'metall' }, 7);
    tag(g, 0.14, 0.2, 0.12);
  });
  cell(2, 0, () => {
    g.stuff = 'stoff';
    suitcase(g, 0.4, 0.2, 0.3, 0, 0, 0, 2, 0.1, false, true);
    suitcase(g, 0.32, 0.15, 0.24, 0.02, 0.2, 0, 7, -0.12, false, true);
    g.stuff = 'lack';
  });
  // Mitte: Wecker mit verlorener Zeit, Handschuhe (alle links), Büroklammer
  cell(0, 1, () => {
    dreh(g, [[0, -0.05], [0.11, -0.045], [0.135, -0.02], [0.138, 0.03], [0.125, 0.048], [0.108, 0.04]], -0.06, 0.145, 0.03, WARE_RED, 14, { rx: Math.PI / 2 });
    g.cyl(0.11, 0.11, 0.01, -0.06, 0.14, 0.066, C.papier, { rx: Math.PI / 2 }, 14);
    for (let i = 0; i < 12; i++) { const a = i * (TAU / 12); mark(g, 0.007, i % 3 ? 0.012 : 0.022, -0.06 + Math.sin(a) * 0.09, 0.145 + Math.cos(a) * 0.09, 0.073, C.dunkel, { rz: -a }); }
    mark(g, 0.012, 0.075, -0.06, 0.18, 0.075, C.dunkel);
    mark(g, 0.055, 0.014, -0.036, 0.145, 0.076, C.dunkel);
    for (const s of [-1, 1]) {
      dreh(g, [[0.048, 0], [0.042, 0.022], [0.022, 0.038], [0, 0.042]], -0.06 + s * 0.075, 0.262, 0.03, C.messing, 8, { rz: -s * 0.5, stuff: 'metall' });
      stab(g, [-0.06 + s * 0.05, 0.05, 0.03], [-0.06 + s * 0.09, 0, 0.05], 0.011, C.messing);
    }
    draht(g, [[-0.1, 0.29, 0.03], [-0.09, 0.325, 0.03], [-0.03, 0.325, 0.03], [-0.02, 0.29, 0.03]], 0.007, C.messing, 5);
    tag(g, 0.13, 0.26, 0.08, 0xf1d9a8);
  });
  cell(1, 1, () => {
    for (let i = 0; i < 6; i++) {
      const x = -0.18 + (i % 3) * 0.17, y = i < 3 ? 0.0 : 0.195, z = i < 3 ? 0.05 : 0, c = [0xc8302a, 0x3f78b8, 0x3f9a62, 0xf0b93a, 0x6b4a6e, 0xef9fb0][i]!, o = { sz: 0.55, stuff: 'stoff' } as const;
      dreh(g, [[0.04, 0.035], [0.055, 0.07], [0.058, 0.115], [0.042, 0.16], [0, 0.178]], x, y, z, c, 8, o);
      g.ball(0.026, x + 0.058, y + 0.088, z, c, { sy: 1.6, rz: -0.5, stuff: 'stoff' }, 5);
      dreh(g, [[0.048, 0], [0.05, 0.036], [0.038, 0.042]], x, y, z, C.papier, 8, o);
    }
  });
  cell(2, 1, () => {
    draht(g, [[-0.14, 0.03, 0.04], [0.1, 0.03, 0.04], [0.165, 0.05, 0.04], [0.19, 0.105, 0.04], [0.165, 0.16, 0.04], [0.1, 0.18, 0.04], [-0.12, 0.18, 0.04], [-0.165, 0.2, 0.045], [-0.18, 0.24, 0.05], [-0.165, 0.28, 0.05], [-0.12, 0.3, 0.05], [0.05, 0.3, 0.05], [0.1, 0.28, 0.05], [0.12, 0.235, 0.05], [0.12, 0.09, 0.05]], 0.015, C.stahl, 26, { stuff: 'metall' });
    tag(g, 0.16, 0.3, 0.06);
  });
  // Oben: Vogelkäfig mit Schneeball, Tuba, Knopf
  cell(0, 2, () => {
    g.stuff = 'metall';
    dreh(g, [[0.165, 0], [0.165, 0.028], [0.15, 0.034], [0, 0.03]], 0, 0, 0, C.messing, 12);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, c = Math.cos(a), s = Math.sin(a);
      stab(g, [c * 0.15, 0.03, s * 0.15], [c * 0.15, 0.22, s * 0.15], 0.0055, C.messing);
      stab(g, [c * 0.15, 0.22, s * 0.15], [c * 0.09, 0.335, s * 0.09], 0.0055, C.messing);
    }
    dreh(g, [[0.155, 0.212], [0.155, 0.226]], 0, 0, 0, C.messing, 12);
    dreh(g, [[0.095, 0.33], [0.06, 0.36], [0.015, 0.375], [0, 0.4]], 0, 0, 0, C.messing, 10);
    g.stuff = 'lack';
    g.ball(0.075, 0, 0.1, 0, 0xf2f6fb, { stuff: 'schnee' }, 9);
    // Er schmilzt nicht, er ist nur etwas verstört
    fleck(g, 0.07, 0.03, 0.036, 0.05, 0x8fb0c0, { rx: -Math.PI / 2 });
  });
  cell(1, 2, () => {
    g.stuff = 'metall';
    dreh(g, [[0.026, 0.02], [0.032, 0.14], [0.05, 0.24], [0.09, 0.32], [0.165, 0.385], [0.175, 0.395], [0.15, 0.385], [0.05, 0.27]], -0.06, 0.02, 0.02, C.messing, 14);
    draht(g, [[-0.06, 0.06, 0.02], [-0.03, 0.03, 0.02], [0.05, 0.02, 0.02], [0.13, 0.05, 0.02], [0.155, 0.13, 0.025], [0.14, 0.23, 0.03], [0.08, 0.26, 0.035], [0.03, 0.21, 0.04], [0.04, 0.12, 0.045], [0.09, 0.1, 0.05], [0.115, 0.15, 0.055], [0.11, 0.3, 0.06], [0.07, 0.335, 0.08]], 0.018, C.messing, 28);
    dreh(g, [[0.012, 0], [0.026, 0.03]], 0.07, 0.335, 0.075, C.stahl, 7, { rx: 0.5, rz: 0.4 });
    for (let i = 0; i < 3; i++) { stab(g, [0.02 + i * 0.033, 0.15, 0.075], [0.02 + i * 0.033, 0.25, 0.075], 0.0125, C.messing); fleck(g, 0.015, 0.02 + i * 0.033, 0.252, 0.075, C.stahl, { rx: -Math.PI / 2 }); }
    g.stuff = 'lack';
  });
  cell(2, 2, () => {
    // Knopf mit Wulst, vier Löcher, ein Rest Zwirn
    g.at(0, 0.2, 0.0, 0, () => {
      dreh(g, [[0, -0.025], [0.185, -0.02], [0.2, 0.005], [0.185, 0.03], [0.15, 0.016], [0, 0.014]], 0, 0, 0, 0x3f78b8, 18, { rx: 1.35 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) fleck(g, 0.026, a * 0.05, b * 0.05 + 0.003, 0.018 - b * 0.011, C.dunkel, { rx: 1.35 - Math.PI / 2 });
      stab(g, [-0.05, 0.05, 0.012], [0.05, -0.05, 0.034], 0.007, C.papier);
    });
    tag(g, 0.12, 0.34, 0.08);
  });
  // Ganz oben: Hut auf Hut, ein Gebiss, ein Stück Keks
  cell(0, 3, () => {
    for (let i = 0; i < 3; i++) {
      const c = [0x2a2a30, 0x7a4a2a, 0x3f5a4a][i]!, y = i * 0.085, o = { rz: [0, 0.05, -0.08][i]!, stuff: 'stoff' } as const;
      dreh(g, [[0.17, 0.006], [0.172, 0.018], [0.115, 0.014], [0.1, 0.1], [0.085, 0.126], [0, 0.118]], 0, y, 0, c, 12, o);
      dreh(g, [[0.116, 0.018], [0.111, 0.05]], 0, y, 0, [0xc8302a, 0xd9b87c, 0xf0b93a][i]!, 12, o);
    }
  });
  cell(1, 3, () => {
    dreh(g, [[0.06, 0], [0.075, 0.15], [0.068, 0.15], [0.06, 0.12], [0, 0.12]], -0.12, 0, 0.03, 0xbfe0ea, 10);
    for (let i = 0; i < 5; i++) vorn(g, 0.018, 0.025, 0.018, -0.12 + Math.cos(i * 0.6 + 0.4) * 0.045, 0.155, 0.03 + Math.sin(i * 0.6 + 0.4) * 0.045, 0xfdfbf2);
    draht(g, Array.from({ length: 6 }, (_, i): V3 => [-0.12 + Math.cos(i * 0.6 + 0.1) * 0.045, 0.15, 0.03 + Math.sin(i * 0.6 + 0.1) * 0.045]), 0.013, 0xef9fb0, 6);
    // Karotte. Ein Schneemann hat noch nicht angerufen.
    dreh(g, [[0.006, 0], [0.02, 0.09], [0.034, 0.25], [0.028, 0.275], [0, 0.28]], 0.23, 0.032, 0.0, 0xe07a2a, 8, { rz: Math.PI / 2, ry: 0.4 });
    for (let i = 0; i < 3; i++) stab(g, [-0.02, 0.034, 0.11], [-0.08, 0.05 + i * 0.012, 0.11 + i * 0.03], 0.006, 0x4f8f5a);
  });
  cell(2, 3, () => {
    dreh(g, [[0.19, 0], [0.21, 0.03], [0.205, 0.085], [0.17, 0.12], [0, 0.128]], 0, 0, 0, 0xc98a4a, 11, { sz: 0.8, stuff: 'stein' });
    for (let i = 0; i < 6; i++) kuppe(g, 0.026, Math.cos(i * 1.1) * 0.12, 0.12, Math.sin(i * 1.1) * 0.09, 0x4a2a1c, { sy: 0.7 });
    tag(g, 0.18, 0.14, 0.12);
  });
}
/** Schaukelpferd ohne Reiter */
function pferd(g: Geo): void {
  g.at(6.95, F, 1.05, -0.5, () => {
    for (const s of [-1, 1]) {
      draht(g, Array.from({ length: 5 }, (_, i): V3 => [(i / 4 - 0.5) * 0.66, 0.022 + ((i / 4 - 0.5) * 2) ** 2 * 0.1, s * 0.1]), 0.018, WARE_RED, 8);
      for (const q of [-1, 1]) g.cyl(0.036, 0.018, 0.24, q * 0.135, 0.035, s * 0.085, C.papier, { rz: q * 0.12, rx: -s * 0.1 }, 6);
    }
    for (const q of [-1, 1]) stab(g, [q * 0.2, 0.05, -0.1], [q * 0.2, 0.05, 0.1], 0.013, C.holzHell);
    g.ball(0.11, 0, 0.3, 0, C.papier, { sx: 1.75 }, 10);
    g.cyl(0.05, 0.078, 0.26, 0.175, 0.28, 0, C.papier, { rz: -0.5 }, 8);
    g.ball(0.058, 0.275, 0.53, 0, C.papier, { sx: 1.75, rz: -0.35 }, 8);
    // Ohren, Augen, Nüstern; Mähne und Schweif aus Wollresten
    for (const s of [-1, 1]) { g.cone(0.02, 0.06, 0.225, 0.575, s * 0.03, C.papier, {}, 5); fleck(g, 0.012, 0.285, 0.55, s * 0.0565, C.dunkel, { ry: s > 0 ? 0 : Math.PI }); fleck(g, 0.009, 0.345, 0.515, s * 0.04, 0xb8786a, { ry: s > 0 ? 0.6 : Math.PI - 0.6 }); }
    for (let i = 0; i < 5; i++) g.ball(0.034, 0.105 + i * 0.03, 0.4 + i * 0.05, 0, 0x7a4a2a, { sy: 1.3, rz: 0.5, stuff: 'stoff' }, 5);
    g.cyl(0.03, 0.008, 0.2, -0.22, 0.13, 0, 0x7a4a2a, { rz: -0.4, stuff: 'stoff' }, 6);
    // Decke und Sattel
    dreh(g, [[0.113, -0.07], [0.118, 0], [0.113, 0.07]], -0.02, 0.302, 0, 0x3f78b8, 10, { rz: Math.PI / 2, stuff: 'stoff' });
    draht(g, [[0.36, 0.5, 0], [0.24, 0.47, 0.075], [0.08, 0.44, 0.05]], 0.006, WARE_RED, 5);
  });
}

export function lost(g: Geo): void {
  dielen(g, 5.83, 7.61, 91, [-1.1, 0.75]);
  regal(g);
  // Schirmständer im Schaufenster, davor ein einzelner Ski; aus einem Schirm tropft es noch
  dreh(g, [[0.14, 0], [0.145, 0.02], [0.165, 0.33], [0.178, 0.345], [0.175, 0.365], [0.155, 0.355], [0.13, 0.05]], 6.28, F, 1.24, 0x35506b, 12, { stuff: 'metall' });
  for (let i = 0; i < 7; i++) umbrella(g, 6.28 + Math.cos(i * 0.9) * 0.07, F + 0.06, 1.24 + Math.sin(i * 0.9) * 0.08, [WARE_RED, 0x2a2a30, 0x3f78b8, 0xf0b93a, 0x3f9a62, 0x6b4a6e, 0xef9fb0][i]!, Math.cos(i * 0.9) * 0.1);
  fleck(g, 0.16, 6.42, F + 0.009, 1.08, 0x4a3020, { rx: -Math.PI / 2, sx: 1.3 });
  g.at(7.42, F, 1.44, 0, () => {
    g.box(0.1, 1.5, 0.02, 0, 0, 0, 0xf0b93a, { rx: -0.05, stuff: 'holz' });
    draht(g, [[0, 1.47, -0.035], [0, 1.54, -0.035], [0, 1.6, -0.005], [0, 1.64, 0.04]], 0.028, 0xf0b93a, 4, { sx: 1.5 });
    g.box(0.09, 0.09, 0.05, 0, 0.66, -0.025, C.dunkel, { rx: -0.05, stuff: 'metall' });
    for (const y of [1.15, 1.22, 1.29]) g.box(0.102, 0.025, 0.022, 0, y, -0.03, y === 1.22 ? C.papier : WARE_RED, { rx: -0.05 });
  });
  pferd(g);
  // Ausgabetresen an der Klappe
  g.box(0.34, 0.74, 1.5, 7.4, F, 0.06, 0x7a4450, { stuff: 'latten' });
  g.box(0.42, 0.05, 1.6, 7.4, F + 0.74, 0.06, C.holzHell, { stuff: 'holz' });
  stab(g, [7.19, F + 0.765, -0.74], [7.19, F + 0.765, 0.86], 0.026, 0xc9985e);
  // Karteikasten, eine Karte steht heraus: Der Fall ist offen
  g.box(0.24, 0.1, 0.32, 7.38, TRESEN, -0.32, C.holz, { stuff: 'holz' });
  for (let i = 0; i < 6; i++) g.box(0.19, 0.12, 0.008, 7.38, TRESEN + (i === 3 ? 0.055 : 0.02), -0.44 + i * 0.045, i % 2 ? C.papier : 0xf1d9a8, { rx: -0.12 });
  // Glocke
  dreh(g, [[0.075, 0], [0.075, 0.012], [0.062, 0.016], [0.058, 0.035], [0.035, 0.058], [0, 0.064]], 7.36, TRESEN, 0.12, C.messing, 11, { stuff: 'metall' });
  g.ball(0.013, 7.36, TRESEN + 0.072, 0.12, C.dunkel, {}, 5);
  // Ein einzelner Stiefel wartet auf seinen Fuß
  g.at(7.36, TRESEN, 0.52, 0.35, () => {
    dreh(g, [[0.05, 0.03], [0.056, 0.09], [0.066, 0.19], [0.07, 0.2], [0.06, 0.205], [0.052, 0.15]], 0, 0, 0, 0x7a4a2a, 10, { stuff: 'stoff' });
    g.ball(0.055, -0.05, 0.045, 0, 0x7a4a2a, { sx: 1.7, sy: 0.75, stuff: 'stoff' }, 8);
    vorn(g, 0.19, 0.018, 0.09, -0.045, 0, 0, 0x2a2220);
    for (let i = 0; i < 3; i++) stab(g, [-0.058, 0.09 + i * 0.03, -0.025], [-0.058 - i * 0.002, 0.1 + i * 0.03, 0.025], 0.005, 0xf0b93a);
  });
  // Kerzenleuchter, eine Fundanzeige, ein rosa Handschuh auf dem Boden: schon wieder ein linker
  dreh(g, [[0.075, 0], [0.08, 0.016], [0.03, 0.02], [0.022, 0.05], [0.034, 0.06], [0.036, 0.075], [0, 0.07]], ...LOST_FLAME, C.kupfer, 10, { stuff: 'metall' });
  kerze(g, LOST_FLAME[0], LOST_FLAME[1] + 0.068, LOST_FLAME[2], 0.13, { r: 0.026 });
  mark(g, 0.15, 0.2, 7.34, TRESEN + 0.002, 0.3, C.papier, { rx: -Math.PI / 2, ry: 1.4 });
  for (let i = 0; i < 4; i++) mark(g, 0.1, 0.01, 7.29 + i * 0.032, TRESEN + 0.004, 0.3, 0x6a5a48, { rx: -Math.PI / 2, ry: 1.4 });
  polster(g, 0.09, 0.035, 0.13, 6.5, F + 0.006, 0.1, 0xef9fb0, { ry: 0.7 });
  g.ball(0.024, 6.56, F + 0.022, 0.08, 0xef9fb0, { sz: 1.6, sy: 0.7, ry: 0.2, stuff: 'stoff' }, 6);
  globe(g, 6.72, 2.42, 0.5, 3.05, 0.13, 1.9);
}
