import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { C, DRY, EINBAND, blockY, buch, offen, reihe, ring, stapel, sternchen, strich, type Buchdach, type Flaeche } from './kit.ts';

/** Innenleben des Lesesaals. Boden liegt auf F, Blick von der offenen Front bei +z. */
export const F = 0.4;
export const SAAL = { x: 6.1, hinten: -3.9, vorn: 3.9, galerie: 3.05 } as const;
export const KAMIN = { x: -2.9, w: 2.5 } as const;
const HOCH = 0.5, G = SAAL.galerie + 0.14;
/** Regalreihen: [x0, x1, y] der Rückwand, unten neben dem Kamin, oben unter dem Dach */
export function regale(b: Buchdach): readonly (readonly [number, number, number])[] {
  const l: [number, number, number][] = [];
  for (let i = 0; i < 5; i++) l.push([-5.95, KAMIN.x - KAMIN.w / 2 - 0.05, F + 0.1 + i * HOCH], [KAMIN.x + KAMIN.w / 2 + 0.05, 5.95, F + 0.1 + i * HOCH]);
  for (let i = 0; i < 9; i++) {
    const y = G + 0.08 + i * HOCH;
    let x = 5.95;
    while (x > 0.6 && blockY(b, x) < y + HOCH + 0.06) x -= 0.1;
    l.push([-x, x, y]);
  }
  return l;
}
const TIEF = 0.42, RZ = SAAL.hinten + TIEF / 2 + 0.05;

export function regalwand(g: Geo, b: Buchdach): void {
  for (const [x0, x1, y] of regale(b)) {
    const w = x1 - x0, m = (x0 + x1) / 2;
    g.box(w, 0.05, TIEF, m, y - 0.05, RZ, C.holz, DRY);
    // Farbband als Fernfassung; aus der Nähe stehen echte Bücher davor
    for (let i = 0, n = Math.ceil(w / 0.8); i < n; i++) g.box(w / n - 0.02, HOCH * (0.62 + ((i * 7) % 3) * 0.07), 0.16, x0 + (w / n) * (i + 0.5), y, RZ - 0.12, EINBAND[(i * 3 + Math.round(y * 5)) % EINBAND.length]!, DRY);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const y = i < 5 ? F + 0.1 + i * HOCH : G + 0.08 + (i - 5) * HOCH;
    g.box(0.4, 0.05, 4.7, s * 5.83, y - 0.05, -1.05, C.holz, DRY);
    for (let k = 0; k < 5; k++) g.box(0.14, HOCH * (0.62 + ((k * 5) % 3) * 0.07), 0.9, s * 5.94, y, -2.95 + k * 0.94, EINBAND[(k * 3 + i * 2 + (s > 0 ? 1 : 0)) % EINBAND.length]!, DRY);
  }
}
export function galerie(g: Geo): void {
  g.box(12, 0.14, 1.75, 0, SAAL.galerie, -2.95, C.holzHell, DRY);
  for (const s of [-1, 1]) g.box(1.35, 0.14, 3.6, s * 5.35, SAAL.galerie, -0.35, C.holzHell, DRY);
  for (const s of [-1, 1]) for (const z of [-2.18, 1.35]) g.box(0.17, SAAL.galerie - F, 0.17, s * 4.76, F, z, C.holzTief, DRY);
}

/** Leiter von (0, 0, 0) schräg nach hinten oben */
export function leiter(g: Geo, h: number, lehn: number, color: number = C.holzHell): void {
  for (const s of [-0.19, 0.19]) g.beam([s, 0.02, lehn], [s, h, 0], 0.032, color, DRY);
  for (let y = 0.24; y < h - 0.08; y += 0.27) g.beam([-0.19, y, lehn * (1 - y / h)], [0.19, y, lehn * (1 - y / h)], 0.02, C.holz, DRY);
}
export function leselampe(g: Geo, x: number, y: number, z: number): void {
  g.cyl(0.075, 0.09, 0.03, x, y, z, C.messing, DRY, 10);
  g.cyl(0.014, 0.014, 0.26, x, y + 0.02, z, C.messing, DRY, 5);
  g.cyl(0.075, 0.075, 0.3, x - 0.15, y + 0.17, z, C.leseglas, { rz: Math.PI / 2, sx: 0.62, glow: 0.9, snow: 0 }, 10);
  g.box(0.24, 0.012, 0.07, x, y + 0.235, z, 0xffe0a0, { glow: 2.4, snow: 0 });
}
function sessel(g: Geo, x: number, z: number, ry: number, c: number): void {
  g.at(x, F + 0.04, z, ry, () => {
    g.box(0.78, 0.2, 0.7, 0, 0.12, 0, c, DRY);
    g.box(0.52, 0.12, 0.56, 0, 0.31, 0.06, 0xd9a860, DRY);
    g.box(0.78, 0.62, 0.17, 0, 0.3, -0.33, c, { snow: 0, rx: -0.14 });
    g.cyl(0.1, 0.1, 0.78, 0, 0.5, -0.4, c, { rz: Math.PI / 2, snow: 0 }, 10);
    for (const s of [-1, 1]) {
      g.box(0.15, 0.26, 0.66, s * 0.34, 0.3, 0.02, c, DRY);
      g.cyl(0.095, 0.095, 0.68, s * 0.34, 0.22, 0.03, c, { rx: Math.PI / 2, snow: 0 }, 10);
      g.ball(0.18, s * 0.33, 0.8, -0.32, c, { sx: 0.55, snow: 0 }, 8);
      for (const q of [-0.26, 0.28]) g.cyl(0.035, 0.022, 0.13, s * 0.3, 0, q, C.holzTief, DRY, 6);
      g.ball(0.022, s * 0.13, 0.72, -0.26, C.messing, DRY, 5);
    }
    g.box(0.62, 0.02, 0.05, 0, 0.93, -0.36, 0xf3ecdc, DRY);
  });
}
function stuhl(g: Geo, x: number, z: number, ry: number): void {
  g.at(x, F + 0.04, z, ry, () => {
    g.box(0.36, 0.045, 0.34, 0, 0.36, 0, C.holzHell, DRY);
    g.box(0.36, 0.13, 0.035, 0, 0.7, -0.16, C.holzHell, DRY);
    for (const s of [-1, 1]) { g.box(0.04, 0.84, 0.04, s * 0.155, 0, -0.16, C.holz, DRY); g.box(0.04, 0.37, 0.04, s * 0.155, 0, 0.14, C.holz, DRY); }
  });
}
const teppich = (g: Geo, x: number, z: number, r: number, farben: readonly number[]): void => farben.forEach((c, i) => g.cyl(r * (1 - i * 0.2), r * (1 - i * 0.2), 0.03 + i * 0.006, x, F + 0.03, z, c, DRY, 24));

function kamin(g: Geo): void {
  const { x, w } = KAMIN, z = SAAL.hinten + 0.42;
  for (const s of [-1, 1]) {
    g.box(0.5, 1.35, 0.72, x + s * (w / 2 - 0.25), F, z, C.stein, DRY);
    for (let i = 0; i < 4; i++) g.box(0.46 - (i % 2) * 0.1, 0.27, 0.03, x + s * (w / 2 - 0.25), F + 0.06 + i * 0.32, z + 0.365, i % 2 ? 0x9a9288 : 0x766f67, DRY);
  }
  g.box(w, 1.3, 0.72, x, F + 1.33, z, C.stein, DRY);
  g.box(w - 0.9, 1.35, 0.08, x, F, z - 0.3, 0x2a1c18, { snow: 0, glow: 0.4 });
  g.box(w - 0.5, 0.07, 1.1, x, F + 0.02, z + 0.36, 0x6f6962, DRY);
  g.box(w + 0.3, 0.12, 0.95, x, F + 1.36, z + 0.06, C.holzTief, DRY);
  // Holz, Böcke, Glut
  for (const s of [-1, 1]) { g.beam([x + s * 0.42, F + 0.18, z - 0.2], [x + s * 0.42, F + 0.18, z + 0.4], 0.025, C.eisen, DRY); g.ball(0.05, x + s * 0.42, F + 0.36, z + 0.4, C.messing, DRY, 6); g.beam([x + s * 0.42, F + 0.06, z + 0.4], [x + s * 0.42, F + 0.34, z + 0.4], 0.02, C.eisen, DRY); }
  for (const [dy, dz, t] of [[0.24, 0.08, 0.1], [0.24, -0.12, -0.08], [0.36, -0.02, 0.2]] as const) g.beam([x - 0.5, F + dy, z + dz - t], [x + 0.5, F + dy + 0.03, z + dz + t], 0.065, 0x4a2d1c, { snow: 0, glow: -0.15 });
  g.box(0.85, 0.05, 0.4, x, F + 0.08, z, 0xff6a24, { glow: -1.5, snow: 0 });
  // Sims: Kerzen, Uhr, kleine Bücherstützen
  for (const s of [-1, 1]) { g.cyl(0.04, 0.045, 0.2, x + s * 1.05, F + 1.48, z + 0.3, 0xf3ecdc, DRY, 7); g.ball(0.035, x + s * 1.05, F + 1.74, z + 0.3, 0xffc561, { glow: 2.8, sy: 1.7, snow: 0 }, 6); g.cyl(0.08, 0.06, 0.03, x + s * 1.05, F + 1.47, z + 0.3, C.messing, DRY, 8); }
  g.cyl(0.36, 0.36, 0.1, x, F + 1.98, z + 0.41, C.holzTief, { rx: Math.PI / 2, snow: 0 }, 20);
  g.cyl(0.3, 0.3, 0.1, x, F + 1.98, z + 0.425, 0xf8f0dc, { rx: Math.PI / 2, snow: 0, glow: 0.25 }, 20);
  for (const [a, b, q] of ring(12, 0.25)) g.box(0.02, q % (Math.PI / 2) < 0.01 ? 0.06 : 0.035, 0.01, x + a, F + 2.01 + b, z + 0.48, C.tinte, { rz: -q, snow: 0 });
  // Korb mit Holz, Schürhaken
  g.cyl(0.26, 0.21, 0.28, x + w / 2 + 0.36, F + 0.04, z + 0.5, 0xb98a4c, DRY, 10);
  for (let i = 0; i < 5; i++) g.cyl(0.05, 0.05, 0.42, x + w / 2 + 0.24 + (i % 3) * 0.12, F + 0.12, z + 0.42 + (i % 2) * 0.13, 0x7a4c2c, { rz: (i - 2) * 0.09, snow: 0 }, 6);
}
/** Kaminuhr: Drehpunkt der Zeiger */
export const UHR: V3 = [KAMIN.x, F + 2.03, SAAL.hinten + 0.42 + 0.49];
export const FEUER: V3 = [KAMIN.x, F + 0.2, SAAL.hinten + 0.46];

/** Fußnotes Pult auf seinem Podest, er steht dahinter und sieht jeden, der hereinkommt. */
export const PULT = { x: 3.35, z: 1.75 } as const;
function pult(g: Geo): void {
  const y = F + 0.04;
  g.at(PULT.x, y, PULT.z, -0.28, () => {
    g.box(2.1, 0.12, 2, 0, 0, -0.35, C.holz, DRY);
    g.box(1.8, 0.12, 1.7, 0, 0.12, -0.4, C.holzHell, DRY);
    // Kasten mit Füllung und goldenem Sternchen, Platte neigt sich zu ihm
    g.box(1.25, 0.74, 0.5, 0, 0.24, 0.05, C.holzTief, DRY);
    g.box(1.05, 0.54, 0.03, 0, 0.34, 0.305, C.holz, DRY);
    sternchen(g, (u, v) => [u, 0.61 + v, 0.327], 0, 0, 0.19, 0.055, C.gold, { glow: 0.3 });
    g.box(1.42, 0.06, 0.82, 0, 1.02, 0, C.holzHell, { rx: 0.2, snow: 0 }).box(1.42, 0.1, 0.05, 0, 0.93, -0.42, C.holz, DRY);
    g.at(0, 1.07, -0.02, Math.PI, () => { offen(g, 0, 0, 0, 0.86, 0.56, 0, C.deckel, 0); });
    g.beam([0.3, 1.2, -0.12], [0.02, 1.16, 0.12], 0.018, C.rotstift, DRY);
    g.cyl(0.05, 0.06, 0.08, 0.6, 1.12, 0.22, C.rotstift, { snow: 0, glow: 0.2 }, 8);
    g.beam([0.6, 1.18, 0.22], [0.72, 1.52, 0.12], 0.012, 0xf5f0e4, DRY);
    g.box(0.08, 0.2, 0.008, 0.7, 1.32, 0.14, 0xf5f0e4, { rz: -0.32, snow: 0 });
    // Lupe
    g.torus(0.09, 0.014, -0.55, 1.19, 0.05, C.messing, { rx: 1.4, snow: 0 }).beam([-0.55, 1.17, -0.04], [-0.55, 1.12, -0.22], 0.016, C.holzTief, DRY);
    // Die heutige Korrekturfahne reicht bis zum Boden und darüber hinaus.
    for (const [q, h, z] of [[0.78, 0.3, 0.44], [0.48, 0.3, 0.42], [0.18, 0.3, 0.43], [0.03, 0.15, 0.7]] as const) {
      const flat = h < 0.2;
      g.box(0.26, flat ? 0.012 : 0.3, flat ? 0.42 : 0.012, -0.36, q, z, 0xfaf4e4, { snow: 0, rx: flat ? 0 : (q - 0.5) * 0.12 });
      for (let i = 0; i < 4; i++) g.box(i % 3 ? 0.19 : 0.13, flat ? 0.004 : 0.016, flat ? 0.016 : 0.006, -0.36 - (i % 3 ? 0 : 0.03), flat ? q + 0.012 : q + 0.05 + i * 0.065, flat ? z - 0.14 + i * 0.09 : z + 0.012, i % 2 ? C.tinte : C.rotstift, DRY);
    }
    leselampe(g, 0.42, 1.15, 0.28);
    g.cyl(0.17, 0.15, 0.05, 0.25, 0.86, -0.72, C.leseglas, DRY, 10).cyl(0.03, 0.05, 0.62, 0.25, 0.24, -0.72, C.messing, DRY, 7);
  });
  const r = makeRng(404);
  let h = y;
  for (let i = 0; i < 15; i++) { g.box(0.34, 0.055, 0.25, 4.75 + r.range(-0.03, 0.03), h, 2.35 + r.range(-0.03, 0.03), i % 4 === 3 ? 0xe7c9c4 : 0xf6f0e0, { ry: r.range(-0.2, 0.2), snow: 0 }); h += 0.056; }
  g.ball(0.08, 4.75, h + 0.06, 2.35, C.rotstift, { snow: 0, sy: 0.8 }, 8);
}
function zettelkasten(g: Geo): void {
  g.at(5.62, F + 0.04, 2.62, -Math.PI / 2, () => {
    g.box(1.6, 1.42, 0.5, 0, 0.08, 0, C.holzTief, DRY).box(1.72, 0.07, 0.6, 0, 1.5, 0, C.holz, DRY);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) {
      const x = -0.64 + i * 0.256, y = 0.15 + k * 0.265, auf = i === 2 && k === 3 ? 0.42 : i === 4 && k === 1 ? 0.12 : 0;
      g.box(0.235, 0.235, 0.05 + auf, x, y, 0.25 + auf / 2, C.holzHell, DRY);
      g.box(0.11, 0.055, 0.012, x, y + 0.13, 0.28 + auf, 0xf6f0e0, DRY).ball(0.018, x, y + 0.075, 0.29 + auf, C.messing, DRY, 5);
      if (auf > 0.2) for (let q = 0; q < 9; q++) g.box(0.19, 0.09 + (q % 3) * 0.015, 0.012, x, y + 0.2, 0.3 + q * 0.042, q === 4 ? C.rotstift : 0xf6f0e0, DRY);
    }
    offen(g, -0.4, 1.57, 0.02, 0.4, 0.28, 0.3, C.deckelTief);
    leselampe(g, 0.35, 1.57, 0);
  });
}
/** Leseecke: Hier beginnt der Schulvormittag. Der Globus ist rechteckig, weil es die Welt ist. */
export const LESEECKE = { x: -4.05, z: 1.95 } as const;
function leseecke(g: Geo): void {
  const y = F + 0.04, { x, z } = LESEECKE;
  teppich(g, x, z, 1.55, [0x35557a, 0xe9dcc0, 0x4a7fae, 0xe9dcc0]);
  [[-0.9, 0.5, EINBAND[2]], [-0.25, 0.95, C.rotstift], [0.55, 0.85, C.leseglas], [1.05, 0.25, 0xef9fb0]].forEach(([a, b, c]) => g.ball(0.26, x + a!, y + 0.14, z + b!, c!, { sy: 0.42, snow: 0 }, 9));
  g.at(x - 0.1, y, z - 0.75, 0.12, () => {
    for (const s of [-1, 1]) { g.beam([s * 0.5, 0, 0.12], [s * 0.36, 1.25, -0.05], 0.025, C.holz, DRY); }
    g.beam([0, 0, -0.4], [0, 1.2, -0.06], 0.022, C.holz, DRY);
    g.box(1.15, 0.72, 0.04, 0, 0.45, 0.06, C.holzHell, { rx: -0.13, snow: 0 }).box(1.05, 0.62, 0.05, 0, 0.5, 0.063, 0x2c4a40, { rx: -0.13, snow: 0 });
    // Anfängerfrage: Stern plus Stern
    const f: Flaeche = (u, v) => [u, 0.81 + v, 0.095 - v * 0.13];
    for (const u of [-0.36, -0.08]) sternchen(g, f, u, 0.05, 0.08, 0.025, 0xf5f0e4);
    strich(g, f, [-0.26, 0.05], [-0.18, 0.05], 0.018, 0xf5f0e4); strich(g, f, [-0.22, 0.01], [-0.22, 0.09], 0.018, 0xf5f0e4);
    for (const q of [0.03, 0.08]) strich(g, f, [0.06, q], [0.15, q], 0.018, 0xf5f0e4);
    for (const u of [0.26, 0.42]) sternchen(g, f, u, 0.05, 0.08, 0.025, C.lineal);
    strich(g, f, [0.16, -0.14], [0.5, -0.14], 0.012, C.rotstift);
  });
  offen(g, x + 0.25, y + 0.04, z + 0.2, 0.62, 0.42, 0.25, C.leseglas);
  const gx = -2.35, gz = 3.05;
  g.cyl(0.17, 0.22, 0.05, gx, y, gz, C.holzTief, DRY, 12).cyl(0.03, 0.03, 0.5, gx, y, gz, C.messing, DRY, 6);
  for (let i = 0; i < 8; i++) { const a = -0.6 + i * 0.33, b = a + 0.33; g.beam([gx + Math.sin(a) * 0.34, y + 0.8 - Math.cos(a) * 0.34, gz], [gx + Math.sin(b) * 0.34, y + 0.8 - Math.cos(b) * 0.34, gz], 0.018, C.messing, DRY); }
  g.box(0.5, 0.05, 0.36, gx, y + 0.77, gz, C.holzHell, { rz: 0.3, snow: 0 }).box(0.47, 0.03, 0.33, gx - 0.012, y + 0.81, gz, 0x6f9f7a, { rz: 0.3, snow: 0 }).box(0.2, 0.03, 0.14, gx - 0.06, y + 0.82, gz + 0.07, C.heft, { rz: 0.3, snow: 0 }).cone(0.05, 0.12, gx + 0.09, y + 0.86, gz - 0.06, 0xf5f8fc, { rz: 0.3, snow: 0 }, 6);
}
function lesetisch(g: Geo): void {
  const x = 0.55, z = -0.55, y = F + 0.04, r = makeRng(77);
  g.box(4.6, 0.025, 2.5, x, F + 0.03, z, C.deckelTief, DRY).box(4.35, 0.03, 2.25, x, F + 0.03, z, 0xc9a05a, DRY).box(4.2, 0.035, 2.1, x, F + 0.03, z, C.deckel, DRY);
  g.box(3.7, 0.08, 1.1, x, y + 0.62, z, C.holzHell, DRY).box(3.4, 0.12, 0.85, x, y + 0.5, z, C.holz, DRY);
  for (const s of [-1, 1]) for (const q of [-1, 1]) g.cyl(0.07, 0.05, 0.55, x + s * 1.6, y, z + q * 0.38, C.holzTief, DRY, 8);
  for (const i of [-1, 0, 1]) {
    leselampe(g, x + i * 1.2 + 0.3, y + 0.7, z);
    stuhl(g, x + i * 1.15, z + 0.86 + (i === 1 ? 0.18 : 0), Math.PI + (i === 1 ? 0.35 : 0));
    stuhl(g, x + i * 1.15, z - 0.86, 0);
  }
  offen(g, x - 1.15, y + 0.7, z + 0.28, 0.46, 0.32, 0.1, C.heft);
  offen(g, x + 0.05, y + 0.7, z - 0.27, 0.46, 0.32, Math.PI - 0.12, C.deckel);
  offen(g, x + 1.1, y + 0.7, z + 0.28, 0.4, 0.28, -0.2, C.leseglas);
  stapel(g, r, 5, x - 0.5, y + 0.7, z + 0.1);
  stapel(g, r, 3, x + 1.55, y + 0.7, z - 0.25);
  // Jemand hat seine Brille vergessen und sucht sie seit drei Kapiteln.
  for (const s of [-1, 1]) g.torus(0.045, 0.009, x + 0.5 + s * 0.055, y + 0.71, z + 0.33, C.dunkel, { rx: Math.PI / 2, snow: 0 });
}
function gelaender(g: Geo): void {
  const y = G, runs: readonly (readonly [V3, V3, number])[] = [[[-4.7, y, -2.12], [4.7, y, -2.12], 26], [[-4.72, y, -2.1], [-4.72, y, 1.4], 11], [[4.72, y, -2.1], [4.72, y, 1.4], 11], [[-4.72, y, 1.4], [-6, y, 1.4], 4], [[4.72, y, 1.4], [6, y, 1.4], 4]];
  for (const [a, b, n] of runs) {
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
      if (z < -2.1 && Math.abs(x + 4.05) < 0.3) continue; // Durchstieg der festen Leiter
      g.box(0.035, 0.52, 0.035, x, y, z, C.holz, DRY);
    }
    g.beam([a[0], y + 0.55, a[2]], [b[0], y + 0.55, b[2]], 0.035, C.holzTief, DRY);
  }
}
/** Die Saaldecke ist eine Doppelseite. Ganz unten steht, natürlich, eine Fußnote. */
function decke(g: Geo, b: Buchdach): void {
  const f: Flaeche = (u, v) => [u, blockY(b, u) - 0.02, v], r = makeRng(9);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const z = -3.5 + i * 0.44, end = i === 5 || i === 12 ? r.range(2.6, 4) : 5.6, start = i === 6 ? 1.4 : 0.8;
      if (s > 0 && i > 6 && i < 11) continue; // Abbildung
      strich(g, f, [s < 0 ? -5.7 : start, z], [s < 0 ? -5.7 + end - start : end, z], 0.09, C.tinte, {}, 6);
    }
    strich(g, f, [s < 0 ? -5.7 : 0.8, 2.75], [s < 0 ? -4 : 2.5, 2.75], 0.03, C.tinte, {}, 3);
    strich(g, f, [s < 0 ? -5.35 : 1.15, 3.1], [s < 0 ? -2 : 4.4, 3.1], 0.06, C.tinte, {}, 5);
    sternchen(g, f, s < 0 ? -5.6 : 0.9, 3.05, 0.13, 0.04, C.rotstift);
  }
  for (const [a, c] of [[[1.4, 0], [5.2, 0]], [[1.4, 1.5], [5.2, 1.5]], [[1.4, 0], [1.4, 1.5]], [[5.2, 0], [5.2, 1.5]]] as const) strich(g, f, a, c, 0.05, C.tinte, {}, 5);
  strich(g, f, [2, 1.15], [3.3, 0.4], 0.07, C.heft, {}, 3); strich(g, f, [3.3, 0.4], [4.6, 1.15], 0.07, C.heft, {}, 3); strich(g, f, [2, 1.15], [4.6, 1.15], 0.05, C.heft, {}, 4);
}

type Stueck = (g: Geo, b: Buchdach) => void;
/** Feuerschein und offene Front: Innen ist es nie ganz dunkel. */
const gedimmt = (draw: Stueck): Stueck => (g, b) => {
  g.glow = -0.1;
  draw(g, b);
  g.glow = 0;
};
const stuecke: readonly Stueck[] = [(g, b) => {
  const r = makeRng(1204);
  for (const [x0, x1, y] of regale(b)) {
    reihe(g, r, x0 + 0.03, x1 - 0.03, y, RZ + 0.06, HOCH - 0.07, 0.26, 0.955, 0.16);
  }
}, (g) => {
  const r = makeRng(1205);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const y = i < 5 ? F + 0.1 + i * HOCH : G + 0.08 + (i - 5) * HOCH;
    g.at(s * 5.79, y, -1.05, -s * Math.PI / 2, () => reihe(g, r, -2.3, 2.3, 0, 0, HOCH - 0.07, 0.24, 0.955, 0.1));
  }
}, (g, b) => {
  const r = makeRng(1206);
  for (let i = 0; i < 13; i++) g.box(0.9, 0.03, 7.6, -5.5 + i * 0.917, F, 0, [0xa87442, 0x9a6638, 0xb27e4a][i % 3]!, DRY);
  // Wangen der Regale
  for (const x of [-5.98, KAMIN.x - KAMIN.w / 2 - 0.02, KAMIN.x + KAMIN.w / 2 + 0.02, 1, 3.4, 5.98]) g.box(0.06, SAAL.galerie - F, TIEF + 0.03, x, F, RZ, C.holzTief, DRY);
  kamin(g);
  teppich(g, -2.9, -1.75, 1.15, [C.leseglas, 0xe9dcc0, 0x5f9a70]);
  sessel(g, -3.85, -1.45, Math.PI - 0.5, 0x9c4038);
  sessel(g, -2.05, -1.35, Math.PI + 0.45, 0x3d6b5a);
  g.cyl(0.2, 0.2, 0.035, -2.95, F + 0.46, -1.35, C.holzHell, DRY, 12).cyl(0.03, 0.09, 0.42, -2.95, F + 0.04, -1.35, C.holzTief, DRY, 7);
  g.cyl(0.05, 0.04, 0.09, -2.88, F + 0.5, -1.3, 0x4a7fae, DRY, 8);
  offen(g, -3.02, F + 0.5, -1.42, 0.24, 0.16, 0.4, C.deckel);
  // Die Hauskatze liest mit geschlossenen Augen.
  g.ball(0.2, -2.9, F + 0.17, -2.3, 0x4c423c, { sy: 0.55, sz: 0.85, snow: 0 }, 9).ball(0.1, -2.76, F + 0.2, -2.2, 0x4c423c, DRY, 8);
  for (const s of [-1, 1]) g.cone(0.035, 0.07, -2.74 + s * 0.05, F + 0.27, -2.2, 0x4c423c, DRY, 5);
  g.torus(0.17, 0.03, -2.93, F + 0.11, -2.26, 0x5c5048, { rx: Math.PI / 2, snow: 0 });
  lesetisch(g);
  pult(g);
  zettelkasten(g);
  leseecke(g);
  gelaender(g);
  decke(g, b);
  g.at(-4.05, F, -2.02, 0, () => leiter(g, SAAL.galerie + 0.7 - F, 0.75));
  // Kronleuchter
  g.beam([0, 5.62, 0.3], [0, 9.45, 0.3], 0.025, C.messing, DRY);
  g.torus(0.95, 0.045, 0, 5.3, 0.3, C.messing, { rx: Math.PI / 2, snow: 0 });
  for (const [x, z] of ring(8, 0.95)) {
    g.beam([x, 5.3, z + 0.3], [0, 5.75, 0.3], 0.013, C.messing, DRY);
    g.cyl(0.035, 0.035, 0.16, x, 5.32, z + 0.3, 0xf3ecdc, DRY, 6).ball(0.06, x, 5.55, z + 0.3, C.warm, { glow: 2.8, sy: 1.4, snow: 0 }, 7);
  }
  for (const [x, y, n, w] of [[-5.3, G, 6, 0.4], [5.3, G, 9, 0.44], [2.3, F + 0.03, 7, 0.42], [-1.35, F + 0.03, 4, 0.4]] as const) stapel(g, r, n, x, y, y > 2 ? 0.95 : x > 0 ? -2.75 : -3.0, w);
  buch(g, 0.7, 0.16, 0.5, 5.1, F + 0.04, 3.35, EINBAND[4], { ry: 0.3, snow: 0 });
}];
/** Der Lesesaal in Häppchen, die beim Heranfahren nicht ruckeln */
export const SAALNAH = stuecke.map(gedimmt);
export const FLAMME = (g: Geo): void => {
  for (const [x, z, h, w, c] of [[0, 0, 0.78, 0.17, 0xff9a2e], [-0.24, 0.03, 0.5, 0.13, 0xff7a1e], [0.24, -0.02, 0.56, 0.13, 0xff7a1e], [0.04, 0.09, 0.42, 0.1, 0xffd768]] as const) {
    g.cone(w, h * 0.75, x, h * 0.25, z, c, { glow: -2.2, snow: 0 }, 7);
    g.ball(w, x, h * 0.25, z, c, { glow: -2.2, snow: 0 }, 7);
  }
};
