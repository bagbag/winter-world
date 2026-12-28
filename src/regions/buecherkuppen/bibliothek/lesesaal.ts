import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan, LightPlan } from '../../contract.ts';
import { girlande, kerze, kranz, polster, schleife } from '../../einrichtung.ts';
import type { V3 } from '../../model.ts';
import type { Stand } from '../ort.ts';
import { C, DRY, EINBAND, HOLZ, METALL, STEIN, STOFF, blockY, buch, offen, platte, reihe, ring, ruecken, stapel, sternchen, strich, type Buchdach, type Flaeche } from './kit.ts';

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
    g.box(w, 0.05, TIEF, m, y - 0.05, RZ, C.holz, HOLZ);
    // Farbband als Fernfassung; aus der Nähe stehen echte Bücher davor
    for (let i = 0, n = Math.ceil(w / 0.8); i < n; i++) ruecken(g, w / n - 0.02, HOCH * (0.61 + ((i * 7) % 3) * 0.07), 0.12, x0 + (w / n) * (i + 0.5), y, RZ - 0.14, EINBAND[(i * 3 + Math.round(y * 5)) % EINBAND.length]!);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const y = i < 5 ? F + 0.1 + i * HOCH : G + 0.08 + (i - 5) * HOCH;
    g.box(0.4, 0.05, 4.7, s * 5.83, y - 0.05, -1.05, C.holz, HOLZ);
    for (let k = 0; k < 5; k++) g.box(0.09, HOCH * (0.62 + ((k * 5) % 3) * 0.07), 0.9, s * 5.99, y, -2.95 + k * 0.94, EINBAND[(k * 3 + i * 2 + (s > 0 ? 1 : 0)) % EINBAND.length]!, DRY);
  }
}
export function galerie(g: Geo): void {
  g.box(12, 0.14, 1.75, 0, SAAL.galerie, -2.95, C.holzHell, HOLZ);
  for (const s of [-1, 1]) g.box(1.35, 0.14, 3.6, s * 5.35, SAAL.galerie, -0.35, C.holzHell, HOLZ);
  for (const s of [-1, 1]) for (const z of [-2.18, 1.35]) g.box(0.17, SAAL.galerie - F, 0.17, s * 4.76, F, z, C.holzTief, HOLZ);
}

/** Leiter von (0, 0, 0) schräg nach hinten oben */
export function leiter(g: Geo, h: number, lehn: number, color: number = C.holzHell): void {
  for (const s of [-0.19, 0.19]) g.beam([s, 0.02, lehn], [s, h, 0], 0.032, color, DRY);
  for (let y = 0.24; y < h - 0.08; y += 0.27) g.beam([-0.19, y, lehn * (1 - y / h)], [0.19, y, lehn * (1 - y / h)], 0.02, C.holz, HOLZ);
}
/** Messinglampe mit grünem Glas; der Leuchtstreifen unter dem Schirm folgt der Lampe im Raumplan. */
export function leselampe(g: Geo, x: number, y: number, z: number): void {
  g.cyl(0.075, 0.09, 0.03, x, y, z, C.messing, METALL, 9);
  g.cyl(0.014, 0.014, 0.26, x, y + 0.02, z, C.messing, METALL, 5);
  g.cyl(0.075, 0.075, 0.3, x - 0.15, y + 0.17, z, C.leseglas, { rz: Math.PI / 2, sx: 0.62, glow: 0.55, stuff: 'birne' }, 9);
  g.box(0.24, 0.012, 0.07, x, y + 0.235, z, 0xffe0a0, { glow: 2.4, stuff: 'birne' });
}
/** Ohrensessel: Sitzfläche 0,43 über den Dielen */
function sessel(g: Geo, x: number, z: number, ry: number, c: number): void {
  g.at(x, F + 0.04, z, ry, () => {
    g.box(0.72, 0.2, 0.66, 0, 0.12, 0, c, STOFF);
    polster(g, 0.54, 0.15, 0.58, 0, 0.28, 0.06, 0xd9a860);
    polster(g, 0.74, 0.74, 0.2, 0, 0.26, -0.33, c, { rx: -0.14 });
    for (const s of [-1, 1]) {
      polster(g, 0.18, 0.34, 0.68, s * 0.34, 0.26, 0.02, c);
      g.ball(0.18, s * 0.33, 0.8, -0.3, c, { ...STOFF, sx: 0.5 }, 8);
      for (const q of [-0.26, 0.28]) g.cyl(0.035, 0.022, 0.13, s * 0.3, 0, q, C.holzTief, HOLZ, 6);
      for (const q of [0.6, 0.78]) g.ball(0.018, s * 0.13, q, -0.24 - (q - 0.6) * 0.14, C.messing, METALL, 4);
    }
    // Schonbezug, wo die Köpfe lehnen
    g.box(0.44, 0.2, 0.02, 0, 0.77, -0.225, 0xf3ecdc, { ...STOFF, rx: -0.14 }).box(0.44, 0.02, 0.2, 0, 0.975, -0.36, 0xf3ecdc, STOFF);
  });
}
function stuhl(g: Geo, x: number, z: number, ry: number): void {
  g.at(x, F + 0.04, z, ry, () => {
    g.box(0.36, 0.045, 0.34, 0, 0.36, 0, C.holzHell, HOLZ);
    g.box(0.36, 0.13, 0.035, 0, 0.7, -0.16, C.holzHell, HOLZ);
    for (const s of [-1, 1]) { g.box(0.04, 0.84, 0.04, s * 0.155, 0, -0.16, C.holz, HOLZ); g.box(0.04, 0.37, 0.04, s * 0.155, 0, 0.14, C.holz, HOLZ); }
  });
}
const teppich = (g: Geo, x: number, z: number, r: number, farben: readonly number[]): void => farben.forEach((c, i) => g.cyl(r * (1 - i * 0.2), r * (1 - i * 0.2), 0.012 + i * 0.004, x, F + 0.03, z, c, STOFF, 24));

function kamin(g: Geo): void {
  const { x, w } = KAMIN, z = SAAL.hinten + 0.42, r = makeRng(1871);
  for (const s of [-1, 1]) {
    g.box(0.5, 1.35, 0.72, x + s * (w / 2 - 0.25), F, z, C.stein, STEIN);
    // Eckquader, abwechselnd breit und schmal
    for (let i = 0; i < 4; i++) g.box(0.51 - (i % 2) * 0.13, 0.29, 0.05, x + s * (w / 2 - 0.25 + (i % 2) * 0.05), F + 0.05 + i * 0.32, z + 0.365, [0xa39a8e, 0x857c72, 0x968a7a, 0x7c746b][i]!, STEIN);
  }
  g.box(w, 1.3, 0.72, x, F + 1.33, z, 0x9a8f82, { snow: 0, stuff: 'bruchstein' });
  // Feuerraum: rußige Ziegel
  g.box(w - 0.9, 1.35, 0.08, x, F, z - 0.3, 0x4a2f26, { snow: 0, stuff: 'mauer' });
  g.box(w - 0.4, 0.07, 1.2, x, F + 0.02, z + 0.4, 0x6f6962, STEIN);
  g.box(w + 0.3, 0.12, 0.95, x, SIMS - 0.12, z + 0.06, C.holzTief, HOLZ).box(w + 0.1, 0.06, 0.85, x, SIMS - 0.18, z + 0.06, C.holz, HOLZ);
  // Böcke, Scheite, Glut
  for (const s of [-1, 1]) { const u = x + s * 0.42; g.beam([u, F + 0.18, z - 0.2], [u, F + 0.18, z + 0.4], 0.025, C.eisen, METALL); g.beam([u, F + 0.06, z + 0.4], [u, F + 0.34, z + 0.4], 0.02, C.eisen, METALL); g.ball(0.05, u, F + 0.36, z + 0.4, C.messing, METALL, 6); }
  for (const [dy, dz, t] of [[0.24, 0.08, 0.1], [0.24, -0.12, -0.08], [0.36, -0.02, 0.2]] as const) g.beam([x - 0.5, F + dy, z + dz - t], [x + 0.5, F + dy + 0.03, z + dz + t], 0.065, 0x4a2d1c, HOLZ);
  g.box(0.85, 0.05, 0.39, x, F + 0.08, z, 0xff6a24, { glow: -1.3 });
  for (let i = 0; i < 9; i++) g.ball(r.range(0.04, 0.07), x + r.range(-0.42, 0.42), F + 0.13, z + r.range(-0.16, 0.2), i % 3 ? 0xff7a2a : 0x2a1a16, i % 3 ? { glow: -1.6, sy: 0.7 } : { sy: 0.7 }, 4);
  // Sims: Tannengrün, zwei Kerzen am Ende, drei kleine, davor vier Strümpfe
  girlande(g, [[x - w / 2, SIMS + 0.05, z + 0.4], [x - 0.5, SIMS + 0.03, z + 0.46], [x + 0.5, SIMS + 0.03, z + 0.46], [x + w / 2, SIMS + 0.05, z + 0.4]], 0.13, { seed: 24, kugel: 0.42, licht: 0.3 });
  for (const s of [-1, 1]) { g.cyl(0.08, 0.06, 0.03, x + s * 1.12, SIMS, z + 0.12, C.messing, METALL, 8); kerze(g, x + s * 1.12, SIMS + 0.03, z + 0.12, 0.34, { r: 0.05 }); schleife(g, 0.26, x + s * (w / 2 + 0.02), SIMS + 0.02, z + 0.52, C.rotstift); }
  for (const [u, h] of [[-0.82, 0.2], [0.8, 0.15]] as const) kerze(g, x + u, SIMS, z + 0.2, h, { r: 0.04 });
  for (const [u, c] of [[-1.1, C.rotstift], [-0.86, C.leseglas], [0.86, C.heft], [1.1, 0xe0a63a]] as const) {
    const y = SIMS - 0.62, v = z + 0.46;
    g.box(0.13, 0.4, 0.07, x + u, y + 0.1, v, c, STOFF).box(0.21, 0.13, 0.075, x + u + 0.045, y, v, c, STOFF).box(0.155, 0.1, 0.09, x + u, y + 0.445, v, 0xf3ecdc, STOFF);
  }
  // Ein Strumpf ist schon voll: Es ist ein Buch.
  g.box(0.1, 0.17, 0.035, x + 0.86, SIMS - 0.13, z + 0.46, EINBAND[7], { rz: 0.12 });
  g.cyl(0.36, 0.36, 0.1, x, UHR[1] - 0.05, z + 0.41, C.holzTief, { ...HOLZ, rx: Math.PI / 2 }, 20);
  g.cyl(0.3, 0.3, 0.1, x, UHR[1] - 0.05, z + 0.425, 0xf8f0dc, { rx: Math.PI / 2 }, 20);
  for (const [a, b, q] of ring(12, 0.25)) g.box(0.02, q % (Math.PI / 2) < 0.01 ? 0.06 : 0.035, 0.01, x + a, UHR[1] - 0.02 + b, z + 0.48, C.tinte, { rz: -q });
  // Korb mit Holz, Schürhaken, Hausschuhe zum Wärmen
  const kx = x + w / 2 + 0.36;
  g.cyl(0.26, 0.21, 0.28, kx, F + 0.03, z + 0.5, 0xb98a4c, { snow: 0, stuff: 'latten' }, 10).torus(0.25, 0.022, kx, F + 0.31, z + 0.5, 0x8a6234, { rx: Math.PI / 2 });
  for (let i = 0; i < 5; i++) g.cyl(0.05, 0.05, 0.42, kx - 0.12 + (i % 3) * 0.12, F + 0.12, z + 0.42 + (i % 2) * 0.13, 0x7a4c2c, { ...HOLZ, rz: (i - 2) * 0.09 }, 6);
  g.beam([x - w / 2 - 0.12, F + 0.05, z + 0.5], [x - w / 2 - 0.05, F + 0.95, z + 0.38], 0.016, C.eisen, METALL);
  for (const [u, t] of [[0.72, 0.2], [0.94, 0.5]] as const) g.ball(0.075, x + u, F + 0.13, z + 0.82, 0x8a3a4a, { ...STOFF, sx: 0.75, sy: 0.6, sz: 1.5, ry: t }, 7);
}
const SIMS = F + 1.48;
/** Kaminuhr: Drehpunkt der Zeiger */
export const UHR: V3 = [KAMIN.x, F + 2.03, SAAL.hinten + 0.42 + 0.49];
export const FEUER: V3 = [KAMIN.x, F + 0.2, SAAL.hinten + 0.46];

/** Fußnotes Pult auf seinem Podest, er steht dahinter und sieht jeden, der hereinkommt. */
export const PULT = { x: 3.35, z: 1.75 } as const;
const podest = (g: Geo): void => g.at(PULT.x, F + 0.04, PULT.z, -0.28, () => {
  g.box(2.1, 0.12, 2, 0, 0, -0.35, C.holz, { snow: 0, stuff: 'bretter' });
  g.box(1.8, 0.12, 1.7, 0, 0.12, -0.4, C.holzHell, { snow: 0, stuff: 'bretter' });
});
function pult(g: Geo): void {
  const y = F + 0.04;
  g.at(PULT.x, y, PULT.z, -0.28, () => {
    // Kasten mit Füllung und goldenem Sternchen, Platte neigt sich zu ihm
    g.box(1.25, 0.74, 0.5, 0, 0.24, 0.05, C.holzTief, HOLZ);
    g.box(1.05, 0.54, 0.03, 0, 0.34, 0.305, C.holz, HOLZ);
    sternchen(g, (u, v) => [u, 0.61 + v, 0.327], 0, 0, 0.19, 0.055, C.gold);
    g.box(1.42, 0.06, 0.82, 0, 1.02, 0, C.holzHell, { ...HOLZ, rx: 0.2 }).box(1.42, 0.1, 0.05, 0, 0.93, -0.42, C.holz, HOLZ);
    g.at(0, 1.07, -0.02, Math.PI, () => { offen(g, 0, 0, 0, 0.86, 0.56, 0, C.deckel, 0); });
    g.beam([0.3, 1.2, -0.12], [0.02, 1.16, 0.12], 0.018, C.rotstift, DRY);
    g.cyl(0.05, 0.06, 0.08, 0.6, 1.12, 0.22, C.rotstift, DRY, 8);
    g.beam([0.6, 1.18, 0.22], [0.72, 1.52, 0.12], 0.012, 0xf5f0e4, DRY);
    g.box(0.08, 0.2, 0.008, 0.7, 1.32, 0.14, 0xf5f0e4, { rz: -0.32, snow: 0 });
    // Lupe
    g.torus(0.09, 0.014, -0.55, 1.19, 0.05, C.messing, { ...METALL, rx: 1.4 }).beam([-0.55, 1.17, -0.04], [-0.55, 1.12, -0.22], 0.016, C.holzTief, HOLZ);
    // Die heutige Korrekturfahne reicht bis zum Boden und darüber hinaus.
    for (const [q, h, z] of [[0.78, 0.3, 0.44], [0.48, 0.3, 0.42], [0.18, 0.3, 0.43], [0.03, 0.15, 0.7]] as const) {
      const flat = h < 0.2;
      g.box(0.26, flat ? 0.012 : 0.3, flat ? 0.42 : 0.012, -0.36, q, z, 0xd9cfb6, { snow: 0, rx: flat ? 0 : (q - 0.5) * 0.12 });
      for (let i = 0; i < 4; i++) g.box(i % 3 ? 0.19 : 0.13, flat ? 0.004 : 0.016, flat ? 0.016 : 0.006, -0.36 - (i % 3 ? 0 : 0.03), flat ? q + 0.012 : q + 0.05 + i * 0.065, flat ? z - 0.14 + i * 0.09 : z + 0.012, i % 2 ? C.tinte : C.rotstift, DRY);
    }
    leselampe(g, 0.42, 1.15, 0.28);
    // Falls die Lampe ausgeht: Berichtigt wird auch bei Kerzenlicht.
    g.cyl(0.07, 0.06, 0.02, -0.5, 1.19, -0.24, C.messing, METALL, 8); kerze(g, -0.5, 1.2, -0.24, 0.16);
    g.cyl(0.17, 0.15, 0.05, 0.25, 0.86, -0.72, C.leseglas, DRY, 10).cyl(0.03, 0.05, 0.62, 0.25, 0.24, -0.72, C.messing, METALL, 7);
  });
  const r = makeRng(404);
  let h = y;
  for (let i = 0; i < 15; i++) { g.box(0.34, 0.055, 0.25, 4.75 + r.range(-0.03, 0.03), h, 2.35 + r.range(-0.03, 0.03), i % 4 === 3 ? 0xe7c9c4 : 0xf6f0e0, { ry: r.range(-0.2, 0.2), snow: 0 }); h += 0.056; }
  g.ball(0.08, 4.75, h + 0.06, 2.35, C.rotstift, { snow: 0, sy: 0.8 }, 8);
}
function zettelkasten(g: Geo): void {
  g.at(5.62, F + 0.04, 2.62, -Math.PI / 2, () => {
    g.box(1.6, 1.42, 0.5, 0, 0.08, 0, C.holzTief, HOLZ).box(1.72, 0.07, 0.6, 0, 1.5, 0, C.holz, HOLZ);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) {
      const x = -0.64 + i * 0.256, y = 0.15 + k * 0.265, auf = i === 2 && k === 3 ? 0.42 : i === 4 && k === 1 ? 0.12 : 0;
      g.box(0.235, 0.235, 0.05 + auf, x, y, 0.25 + auf / 2, C.holzHell, HOLZ);
      g.box(0.11, 0.055, 0.012, x, y + 0.13, 0.28 + auf, 0xf6f0e0, DRY).box(0.032, 0.032, 0.025, x, y + 0.06, 0.29 + auf, C.messing, { ...METALL, rz: Math.PI / 4 });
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
  g.at(x - 0.1, y, z - 0.75, 0.12, () => {
    for (const s of [-1, 1]) { g.beam([s * 0.5, 0, 0.12], [s * 0.36, 1.25, -0.05], 0.025, C.holz, HOLZ); }
    g.beam([0, 0, -0.4], [0, 1.2, -0.06], 0.022, C.holz, HOLZ);
    g.box(1.15, 0.72, 0.04, 0, 0.45, 0.06, C.holzHell, { ...HOLZ, rx: -0.13 }).box(1.05, 0.62, 0.05, 0, 0.5, 0.06, 0x2c4a40, { rx: -0.13, snow: 0 });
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
  g.cyl(0.17, 0.22, 0.05, gx, y, gz, C.holzTief, HOLZ, 12).cyl(0.03, 0.03, 0.5, gx, y, gz, C.messing, METALL, 6);
  for (let i = 0; i < 8; i++) { const a = -0.6 + i * 0.33, b = a + 0.33; g.beam([gx + Math.sin(a) * 0.34, y + 0.8 - Math.cos(a) * 0.34, gz], [gx + Math.sin(b) * 0.34, y + 0.8 - Math.cos(b) * 0.34, gz], 0.018, C.messing, METALL); }
  g.box(0.5, 0.05, 0.36, gx, y + 0.77, gz, C.holzHell, { ...HOLZ, rz: 0.3 }).box(0.47, 0.03, 0.33, gx - 0.012, y + 0.81, gz, 0x6f9f7a, { rz: 0.3, snow: 0 }).box(0.2, 0.03, 0.14, gx - 0.06, y + 0.82, gz + 0.07, C.heft, { rz: 0.3, snow: 0 }).cone(0.05, 0.12, gx + 0.09, y + 0.86, gz - 0.06, 0xf5f8fc, { rz: 0.3, snow: 0 }, 6);
}
const TISCH = { x: 0.55, z: -0.55, y: F + 0.74 } as const;
function lesetisch(g: Geo): void {
  const { x, z } = TISCH, y = F + 0.04, r = makeRng(77);
  g.box(3.7, 0.08, 1.1, x, y + 0.62, z, C.holzHell, HOLZ).box(3.4, 0.12, 0.85, x, y + 0.5, z, C.holz, HOLZ);
  for (const s of [-1, 1]) for (const q of [-1, 1]) g.cyl(0.07, 0.05, 0.55, x + s * 1.6, y, z + q * 0.38, C.holzTief, HOLZ, 8);
  for (const i of [-1, 0, 1]) {
    leselampe(g, x + i * 1.2 + 0.3, y + 0.7, z);
  }
  offen(g, x - 1.15, y + 0.7, z + 0.28, 0.46, 0.32, 0.1, C.heft);
  offen(g, x + 0.05, y + 0.7, z - 0.27, 0.46, 0.32, Math.PI - 0.12, C.deckel);
  offen(g, x + 1.1, y + 0.7, z + 0.28, 0.4, 0.28, -0.2, C.leseglas);
  stapel(g, r, 5, x - 0.5, y + 0.7, z + 0.1);
  stapel(g, r, 3, x + 1.55, y + 0.7, z - 0.25);
  // Jemand hat seine Brille vergessen und sucht sie seit drei Kapiteln.
  // Teller mit Krümeln, Becher, Schal über der Kante, ein zugeklapptes Buch mit zu vielen Lesezeichen
  g.cyl(0.11, 0.08, 0.018, x - 0.85, y + 0.7, z - 0.22, 0xf3ecdc, DRY, 10); for (const [a, b] of [[-0.03, 0.02], [0.04, -0.02]] as const) g.cyl(0.032, 0.032, 0.014, x - 0.85 + a, y + 0.718, z - 0.22 + b, 0xb9793f, DRY, 6);
  g.cyl(0.045, 0.038, 0.09, x + 0.62, y + 0.7, z - 0.3, C.heft, DRY, 8);
  g.box(0.2, 0.02, 0.5, x - 1.62, y + 0.705, z + 0.34, C.rotstift, STOFF).box(0.2, 0.42, 0.02, x - 1.62, y + 0.29, z + 0.57, C.rotstift, STOFF); for (let i = 0; i < 3; i++) g.box(0.205, 0.035, 0.022, x - 1.62, y + 0.34 + i * 0.09, z + 0.573, 0xf3ecdc, STOFF);
  for (let i = 0; i < 5; i++) g.box(0.03, 0.004, 0.07, x - 0.58 + i * 0.05, y + 0.705 + 0.3 * (i / 9), z + 0.27, [C.rotstift, C.lineal, C.heft, C.leseglas, 0xef9fb0][i]!, DRY);
  for (const s of [-1, 1]) g.torus(0.045, 0.009, x + 0.5 + s * 0.055, y + 0.71, z + 0.33, C.dunkel, { rx: Math.PI / 2, snow: 0 });
}
function gelaender(g: Geo): void {
  const y = G, runs: readonly (readonly [V3, V3, number])[] = [[[-4.7, y, -2.12], [4.7, y, -2.12], 26], [[-4.72, y, -2.1], [-4.72, y, 1.4], 11], [[4.72, y, -2.1], [4.72, y, 1.4], 11], [[-4.72, y, 1.4], [-6, y, 1.4], 4], [[4.72, y, 1.4], [6, y, 1.4], 4]];
  for (const [a, b, n] of runs) {
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
      if (z < -2.1 && Math.abs(x + 4.05) < 0.3) continue; // Durchstieg der festen Leiter
      g.box(0.035, 0.52, 0.035, x, y, z, C.holz, HOLZ);
    }
    g.beam([a[0], y + 0.55, a[2]], [b[0], y + 0.55, b[2]], 0.035, C.holzTief, HOLZ);
  }
}
/** Die Saaldecke ist eine Doppelseite. Ganz unten steht, natürlich, eine Fußnote. */
function decke(g: Geo, b: Buchdach): void {
  const f: Flaeche = (u, v) => [u, blockY(b, u) - 0.03, v], r = makeRng(9);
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
/** Innenhaut: Dielen, Täfelung, Papierdecke. Außenwand und Dach bleiben beim Haus, sie bekommen Schnee und Straßenlicht. */
function haut(g: Geo, b: Buchdach): void {
  g.box(12.12, 0.03, 7.72, 0, F, -0.04, 0x9c683a, { snow: 0, stuff: 'bretter' });
  for (const s of [-1, 1]) g.box(0.02, blockY(b, SAAL.x) - F, 7.7, s * 6.05, F, -0.05, 0x8a5a34, { snow: 0, stuff: 'latten' });
  const n = 12;
  platte(g, [[-SAAL.x, F], [SAAL.x, F], ...Array.from({ length: n + 1 }, (_, i): readonly [number, number] => { const x = SAAL.x - (i / n) * 2 * SAAL.x; return [x, blockY(b, x)]; })], SAAL.hinten, 0.01, 0x7d5030, { snow: 0, stuff: 'latten' });
  const f: Flaeche = (u, v) => [u, blockY(b, u) - 0.012, v];
  for (const s of [-1, 1]) for (const [a, c, farbe] of [[0.05, 6.2, C.seite], [0, 0.05, C.seiteTief]] as const) strich(g, f, s > 0 ? [a, -0.05] : [-c, -0.05], s > 0 ? [c, -0.05] : [-a, -0.05], 7.7, farbe, { stuff: 'putz' }, c > 1 ? 12 : 1);
}
/** Worauf jemand sitzt oder steht, samt Teppichen. Lage und Höhe gehören zu `life.ts`. */
function sitze(g: Geo): void {
  const { x, z } = TISCH, y = F + 0.03;
  g.box(4.6, 0.01, 2.5, x, y, z, C.deckelTief, STOFF).box(4.35, 0.014, 2.25, x, y, z, 0xc9a05a, STOFF).box(4.2, 0.018, 2.1, x, y, z, C.deckel, STOFF);
  for (const i of [-1, 0, 1]) {
    stuhl(g, x + i * 1.15, z + 0.86 + (i === 1 ? 0.18 : 0), Math.PI + (i === 1 ? 0.35 : 0));
    stuhl(g, x + i * 1.15, z - 0.86, 0);
  }
  podest(g);
  teppich(g, -2.9, -1.75, 1.15, [C.leseglas, 0xe9dcc0, 0x5f9a70]);
  sessel(g, -3.85, -1.45, Math.PI - 0.5, 0x9c4038);
  sessel(g, -2.05, -1.35, Math.PI + 0.45, 0x3d6b5a);
  teppich(g, LESEECKE.x, LESEECKE.z, 1.55, [0x35557a, 0xe9dcc0, 0x4a7fae, 0xe9dcc0]);
  for (const [a, b, c] of [[-0.9, 0.5, EINBAND[2]], [-0.25, 0.95, C.rotstift], [0.55, 0.85, C.leseglas], [1.05, 0.25, 0xef9fb0]] as const) g.ball(0.26, LESEECKE.x + a, F + 0.18, LESEECKE.z + b, c, { ...STOFF, sy: 0.42 }, 9);
}
/** Grundform des Raums: von fern genügt sie, von nah steht alles andere darauf. */
export const saalFest: Stueck = (g, b) => {
  haut(g, b);
  regalwand(g, b);
  galerie(g);
  sitze(g);
  buecherbaum(g);
};

/** Der Weihnachtsbaum der Bibliothek ist gestapelt, nicht gewachsen. Auf der Spitze sitzt das Fußnotenzeichen. */
const BAUM = { x: 3.72, z: -1.0, h: 2.7 } as const;
function buecherbaum(g: Geo): void {
  const r = makeRng(2412), { x, z, h } = BAUM, y = F + 0.03, lagen = 15, dick = h / lagen;
  // Dunkler Kern, damit man nicht hindurchsieht
  g.cone(0.6, h, x, y, z, 0x1d2c20, DRY, 10);
  for (let i = 0; i < lagen; i++) {
    // Drei Stockwerke Äste: Jedes lädt unten weit aus und zieht sich nach oben zusammen.
    const t = i / lagen, rad = (0.82 - (i % 5) * 0.055) * (1 - t) + 0.1, n = Math.max(3, Math.round(rad * 13));
    for (let k = 0; k < n; k++) {
      const a = ((k + (i % 2) * 0.5) / n) * TAU + r.range(-0.1, 0.1), l = Math.min(0.38, rad), w = ((TAU * rad) / n) * 0.94, stufe = k % 3 || (k === n - 1 && k ? 1 : 0), d = dick * (0.74 + stufe * 0.08 + r.range(0, 0.04)), q = rad - l * 0.45 + r.range(-0.03, 0.05), sieht = Math.cos(a) > -0.3;
      const c = r() < 0.09 ? r.pick([C.rotstift, C.gold, C.heft]) : r.pick([0x2f6b45, 0x3b7d4e, 0x24553a, 0x4a8a58]), u = x + Math.sin(a) * q, v = z + Math.cos(a) * q, o = { ry: a + r.range(-0.16, 0.16) };
      // Nachbarn sitzen und enden verschieden hoch, sonst flimmern ihre Deckflächen ineinander.
      const fuss = y + i * dick + stufe * 0.004;
      // Manche zeigen den Schnitt statt des Rückens.
      if (sieht && r() < 0.3) g.box(w * 0.95, d * 0.7, l, u, fuss + d * 0.15, v, C.seite, o).box(w, d * 0.16, l + 0.02, u, fuss, v, c, o).box(w, d * 0.16, l + 0.02, u, fuss + d * 0.84, v, c, o);
      else g.box(w, d, l, u, fuss, v, c, o);
      if ((i * 3 + k) % 4 === 0 && sieht) g.ball(0.026, x + Math.sin(a) * (rad + 0.1), y + (i + 0.95) * dick, z + Math.cos(a) * (rad + 0.1), 0xffdf9e, { glow: 3, stuff: 'birne' }, 4);
    }
  }
  sternchen(g, (u, v) => [x + u, y + h + 0.2 + v, z + 0.03], 0, 0, 0.22, 0.075, 0xffd36a, { glow: 2, stuff: 'birne' });
  // Päckchen. Alle haben die Form von Büchern, geraten wird trotzdem.
  for (const [u, v, w, d, k, a, c] of [[-0.72, 0.66, 0.4, 0.3, 0.12, 0.4, C.rotstift], [-0.42, 0.88, 0.3, 0.24, 0.2, -0.3, C.heft], [0.5, 0.84, 0.46, 0.34, 0.1, 0.15, 0xe9dcc0], [0.46, 0.82, 0.32, 0.25, 0.09, 0.5, C.leseglas]] as const) g.at(x + u, y + (c === C.leseglas ? 0.1 : 0), z + v, a, () => {
    g.box(w, k, d, 0, 0, 0, c, DRY).box(0.04, k + 0.006, d + 0.006, w * 0.12, 0, 0, C.gold, STOFF).box(w + 0.006, k + 0.005, 0.04, 0, 0, 0, C.gold, STOFF);
  });
}
/** Grün am Galeriegeländer: Bögen von Pfosten zu Pfosten */
function galeriegruen(g: Geo): void {
  const y = G + 0.5, bogenzug = (x0: number, x1: number): V3[] => Array.from({ length: 7 }, (_, i): V3 => { const t = i / 6; return [x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * 0.26, -2.05]; });
  // Links bleibt der Durchstieg der Leiter frei.
  const xs = [-3.7, -1.9, 0, 1.9, 3.7];
  for (let i = 1; i < xs.length; i++) girlande(g, bogenzug(xs[i - 1]!, xs[i]!), 0.17, { seed: 60 + i, kugel: 0.75, licht: 0.36 });
  for (const x of [xs[0]!, xs[2]!, xs[4]!]) schleife(g, 0.3, x, y + 0.02, -1.98, C.rotstift);
}

/* ------------------------------------------------------------ Lichter */
/** Leuchter: Höhe des Reifs */
const LEUCHTER = 5.3;
/** Quellen im System der Bibliothek: Kamin und Kerzen brennen auch ohne Strom. */
export const raumplan = ({ x, y, z, ry }: Stand): InteriorPlan => {
  const lampe = (at: V3, power: number, color?: number): LightPlan => ({ kind: 'lampe', at, power, ...(color !== undefined && { color }) }), flamme = (at: V3, power: number): LightPlan => ({ kind: 'kerze', at, power });
  const kz = SAAL.hinten + 0.42, tz = TISCH.z + 0.06;
  return {
    at: [x, y, z], ry,
    box: { x0: -6.06, x1: 6.06, y0: F, y1: 9.55, z0: SAAL.hinten, z1: SAAL.vorn - 0.1 },
    lights: [
      // Offene Front: unten über der Brüstung breit, im Giebel schmaler
      { kind: 'fenster', at: [0, 2, SAAL.vorn - 0.1], size: [11.6, 2.4], ry: Math.PI, power: 0.75 }, { kind: 'fenster', at: [0, 5.5, SAAL.vorn - 0.1], size: [8.6, 4.4], ry: Math.PI, power: 0.85 },
      { kind: 'ofen', at: [KAMIN.x, F + 0.62, kz + 0.62], power: 2.6 },
      flamme([KAMIN.x - 1, SIMS + 0.42, kz + 0.3], 0.4), flamme([KAMIN.x + 1, SIMS + 0.42, kz + 0.3], 0.4),
      ...[[0.8, 0.8], [-0.8, 0.8], [0, -1]].map(([u, w]) => lampe([u!, LEUCHTER + 0.3, 0.3 + w!], 3.4)),
      ...[-1, 0, 1].map((i) => lampe([TISCH.x + i * 1.2 + 0.3, TISCH.y + 0.18, tz], 0.27)),
      lampe([3.86, F + 1.36, 1.96], 0.25), flamme([2.95, F + 1.5, 1.4], 0.12), lampe([5.6, F + 1.78, 2.25], 0.24),
      lampe([BAUM.x - 0.5, F + 1.6, BAUM.z + 0.85], 0.8, 0xffd08a),
    ],
  };
};

const stuecke: readonly Stueck[] = [(g, b) => {
  const r = makeRng(1204);
  for (const [x0, x1, y] of regale(b)) {
    reihe(g, r, x0 + 0.03, x1 - 0.03, y, RZ + 0.06, HOCH - 0.07, 0.26, 0.955, y > 5 ? 0.1 : 0.4, y > 5 ? 1.5 : 1.2);
  }
}, (g) => {
  const r = makeRng(1205);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const y = i < 5 ? F + 0.1 + i * HOCH : G + 0.08 + (i - 5) * HOCH;
    g.at(s * 5.79, y, -1.05, -s * Math.PI / 2, () => reihe(g, r, -2.3, 2.3, 0, 0, HOCH - 0.07, 0.24, 0.955, 0.3, 1.25));
  }
}, (g) => {
  // Wangen der Regale
  for (const x of [-5.98, KAMIN.x - KAMIN.w / 2 - 0.02, KAMIN.x + KAMIN.w / 2 + 0.02, 1, 3.4, 5.98]) g.box(0.07, SAAL.galerie - F, TIEF + 0.03, x, F, RZ, C.holzTief, HOLZ);
  g.cyl(0.2, 0.2, 0.035, -2.95, F + 0.46, -1.35, C.holzHell, HOLZ, 12).cyl(0.03, 0.09, 0.42, -2.95, F + 0.04, -1.35, C.holzTief, HOLZ, 7);
  g.cyl(0.05, 0.04, 0.09, -2.88, F + 0.5, -1.3, 0x4a7fae, DRY, 8);
  offen(g, -3.02, F + 0.5, -1.42, 0.24, 0.16, 0.4, C.deckel);
  // Die Hauskatze liest mit geschlossenen Augen.
  g.ball(0.2, -2.9, F + 0.17, -2.3, 0x4c423c, { ...STOFF, sy: 0.55, sz: 0.85 }, 9).ball(0.1, -2.76, F + 0.2, -2.2, 0x4c423c, DRY, 8);
  for (const s of [-1, 1]) g.cone(0.035, 0.07, -2.74 + s * 0.05, F + 0.27, -2.2, 0x4c423c, DRY, 5);
  g.torus(0.17, 0.03, -2.93, F + 0.11, -2.26, 0x5c5048, { rx: Math.PI / 2, snow: 0 });
  lesetisch(g);
  pult(g);
  zettelkasten(g);
  leseecke(g);
  g.at(-4.05, F, -2.02, 0, () => leiter(g, SAAL.galerie + 0.7 - F, 0.75));
  // Kronleuchter im Adventskranz
  g.beam([0, LEUCHTER + 0.32, 0.3], [0, 9.45, 0.3], 0.025, C.messing, METALL);
  g.torus(0.95, 0.045, 0, LEUCHTER, 0.3, C.messing, { ...METALL, rx: Math.PI / 2 });
  kranz(g, 0.95, 0, LEUCHTER - 0.04, 0.3, { seed: 77, liegend: true, dicke: 0.2 });
  for (const [x, z] of ring(8, 0.95)) {
    g.beam([x, LEUCHTER, z + 0.3], [0, LEUCHTER + 0.45, 0.3], 0.013, C.messing, METALL);
    g.cyl(0.035, 0.035, 0.18, x, LEUCHTER + 0.04, z + 0.3, 0xf3ecdc, DRY, 6).ball(0.055, x, LEUCHTER + 0.28, z + 0.3, C.warm, { glow: 2.8, sy: 1.5, stuff: 'birne' }, 6);
  }
  // Wer hereinkommt, bringt Schnee mit: nasse Tritte bis zum Lesetisch, unterwegs ging ein Fäustling verloren.
  for (let i = 0; i < 9; i++) g.cyl(0.07, 0.07, 0.003, 0.35 - i * 0.11 + (i % 2 ? 0.09 : -0.09), F + 0.031, 3.45 - i * 0.31, 0x4e3220, { sz: 1.7, ry: 0.3 }, 7);
  g.ball(0.07, 1.05, F + 0.06, 2.75, C.heft, { ...STOFF, sx: 1.4, sy: 0.55, ry: 0.6 }, 7).cyl(0.05, 0.05, 0.06, 1.15, F + 0.03, 2.82, 0xf3ecdc, { ...STOFF, sy: 1 }, 7);
  // Decke über der Armlehne, ein Buch, das jemand mit dem Gesicht nach unten abgelegt hat
  g.at(-3.85, F + 0.04, -1.45, Math.PI - 0.5, () => { g.box(0.24, 0.03, 0.5, 0.34, 0.6, 0.02, 0x35557a, STOFF).box(0.03, 0.34, 0.5, 0.45, 0.28, 0.02, 0x35557a, STOFF); for (const s of [-1, 1]) g.box(0.16, 0.012, 0.22, s * 0.07, 0.45, 0.1, C.deckel, { rz: -s * 0.35 }); });
  // Ein Karteikärtchen ist aus dem Kasten gefallen. Seitdem fehlt ein Buch.
  g.box(0.16, 0.004, 0.11, 4.75, F + 0.032, 1.25, 0xf6f0e0, { ry: 0.7 });
}, galeriegruen, (g, b) => {
  const r = makeRng(1206);
  kamin(g);
  gelaender(g);
  decke(g, b);
  for (const [x, y, n, w] of [[-5.3, G, 6, 0.4], [5.3, G, 9, 0.44], [2.3, F + 0.03, 7, 0.42], [-1.35, F + 0.03, 4, 0.4]] as const) stapel(g, r, n, x, y, y > 2 ? 0.95 : x > 0 ? -2.75 : -3.0, w);
  buch(g, 0.7, 0.16, 0.5, 5.1, F + 0.04, 3.35, EINBAND[4], { ry: 0.3, snow: 0 });
}];
/** Der Lesesaal in Häppchen, die beim Heranfahren nicht ruckeln */
export const SAALNAH = stuecke;
export const FLAMME = (g: Geo): void => {
  for (const [x, z, h, w, c] of [[0, 0, 0.78, 0.17, 0xff9a2e], [-0.24, 0.03, 0.5, 0.13, 0xff7a1e], [0.24, -0.02, 0.56, 0.13, 0xff7a1e], [0.04, 0.09, 0.42, 0.1, 0xffd768]] as const) {
    g.cone(w, h * 0.75, x, h * 0.25, z, c, { glow: -2.2, snow: 0 }, 7);
    g.ball(w, x, h * 0.25, z, c, { glow: -2.2, snow: 0 }, 7);
  }
};
