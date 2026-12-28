import type { Geo, Opt } from '../../../view/geo.ts';
import { TAU, makeRng } from '../../../core/math.ts';
import type { InteriorPlan, LightPlan } from '../../contract.ts';
import { buch, girlande, kerze, polster } from '../../einrichtung.ts';
import type { Part, Pose, V3 } from '../../model.ts';
import { DRY, F, dreh, druck, haut, kette, kreis, laterne, platte, stapel, zacken, zahnrad, type P2 } from './kit.ts';
import { tafelDetail, tafelGrund } from './tafel.ts';
import type { Stand } from './zustand.ts';

/** Lupes Stube am Osthang: vorn und oben Sprossen ohne Glas, damit man hineinsieht. */
export const STUBE = { x0: 0.9, x1: 5.4, z0: -5, z1: -1.2, boden: 0.32, vorn: 2.16, hinten: 2.86 } as const;
const { x0: X0, x1: X1, z0: Z0, z1: Z1, boden: Y } = STUBE;
const B = X1 - X0, T = Z1 - Z0, MX = (X0 + X1) / 2, MZ = (Z0 + Z1) / 2;
const STEIG = (STUBE.hinten - STUBE.vorn) / T;
/** Dachhöhe über z */
const dach = (z: number): number => STUBE.vorn + (Z1 - z) * STEIG;
const HOLZ: Opt = { stuff: 'holz' }, METALL: Opt = { stuff: 'metall' }, STEIN: Opt = { stuff: 'stein' }, STOFF: Opt = { stuff: 'stoff' }, PUTZ: Opt = { stuff: 'putz' };
const PFOSTEN = [2.42, 3.4, 4.38, X1 - 0.06] as const;
const FENSTER = { z: -3.05, y: 1.58, r: 0.86 } as const;
/** Fenster in der Außenseite der Rückwand: Mitte x, y */
export const NORDFENSTER = [[2.2, 1.55], [4.1, 1.55]] as const;
export const ORRERY: V3 = [2.92, 1.42, -2.05];
const HÄNGELAMPE: V3 = [3.05, 1.88, -2.65];

/** Raumlicht, vom Ursprung des Bauwerks aus. Das Dach hat nur Sprossen: Von oben kommt am meisten Tag herein. */
export const stubenlicht = (at: V3): InteriorPlan => ({
  at, box: { x0: X0 + 0.13, x1: X1 - 0.13, y0: Y, y1: STUBE.hinten, z0: Z0 + 0.13, z1: Z1 },
  lights: [
    { kind: 'fenster', at: [MX, 2.74, -2.6], size: [B - 0.3, 2.8], above: true, power: 0.5 },
    { kind: 'fenster', at: [3.75, 1.25, Z1], size: [3.2, 1.75], ry: Math.PI, power: 0.45 },
    { kind: 'fenster', at: [X1 - 0.13, FENSTER.y, FENSTER.z], size: [1.5, 1.5], ry: -Math.PI / 2, power: 0.6 },
    { kind: 'lampe', at: HÄNGELAMPE, power: 0.85 },
    // Schreibtischlampe unter dem Regal
    { kind: 'lampe', at: [1.24, 1.2, -2.96], power: 0.4 },
    // Die Sonne im Planetenmodell läuft im Kreis; ihr Schein kommt aus dessen Mitte und brennt auch am Tag.
    { kind: 'lampe', at: [ORRERY[0], ORRERY[1] + 0.3, ORRERY[2]], power: 0.16, on: () => 1 },
    // Lichterkette am Rundfenster
    ...[-2.35, -3.75].map((z): LightPlan => ({ kind: 'lampe', at: [X1 - 0.36, 2, z], power: 0.08 })),
    { kind: 'ofen', at: [1.32, Y + 0.42, -4.1], power: 0.75 },
    { kind: 'kerze', at: [4.81, Y + 0.62, -1.7], power: 0.25 },
    { kind: 'kerze', at: [1.2, Y + 0.9, -3.22], power: 0.35 },
  ],
});

/** Seitenwand als Umriss: ry = π/2 dreht (x, y) nach (−z, y), die Dicke wächst nach +x. */
const seite = (z0: number, z1: number, ab = 0): P2[] => [[-z0, Y], [-z1, Y], [-z1, dach(z1) - 0.03 - ab], [-z0, dach(z0) - 0.03 - ab]];
const auge = [kreis(FENSTER.r, -FENSTER.z, FENSTER.y, 32)];

/** Außen: Sockel, Bretterwände, Front und Dach */
export function stubeGrund(g: Geo): void {
  // Sockel reicht unter den Hang
  g.box(B + 0.1, 3.2, T + 0.06, MX, Y - 3.24, MZ, F.stein);
  g.box(B + 0.2, 0.12, T + 0.14, MX, Y - 0.14, MZ, F.steinHell);
  // Rückwand und Westwand
  g.box(B, STUBE.hinten - Y, 0.1, MX, Y, Z0 + 0.05, F.brett, { snow: 0.3 });
  platte(g, seite(Z0, -2.3), 0.1, X0, 0, 0, F.brett, { ry: Math.PI / 2, snow: 0.3 });
  platte(g, seite(Z0, Z1), 0.1, X1 - 0.1, 0, 0, F.brett, { ry: Math.PI / 2, snow: 0.3, loch: auge });
  // Front
  for (const x of PFOSTEN) g.box(0.1, STUBE.vorn - Y - 0.1, 0.1, x, Y, Z1 - 0.035, F.brettHell, { snow: 0.3 });
  g.box(X1 - 2.12, 0.12, 0.17, (X1 + 2.08) / 2, STUBE.vorn - 0.12, Z1 - 0.05, F.brettHell);
  for (const [a, b] of [[2.42, 3.4], [4.38, 5.34]] as const) g.box(b - a, 0.36, 0.07, (a + b) / 2, Y, Z1 - 0.045, F.brett);
  // Hinteres Viertel gedeckt, davor Sparren
  const nz = Z0 - 0.16, vz = -4.02, l = vz - nz, w = Math.atan(STEIG);
  g.box(B + 0.3, 0.09, l / Math.cos(w), MX, (dach(nz) + dach(vz)) / 2 - 0.045 + 0.05, (nz + vz) / 2, F.nacht, { rx: w, snow: 1 });
  g.box(B + 0.2, 0.09, (l - 0.1) / Math.cos(w), MX, (dach(nz) + dach(vz)) / 2 + 0.085, (nz + vz) / 2 - 0.03, F.schnee, { rx: w });
  for (let i = 0; i <= 6; i++) {
    const x = X0 + 0.05 + (i * (B - 0.1)) / 6, z = i < 2 ? -2.5 : Z1 + 0.12;
    g.beam([x, dach(vz) + 0.03, vz], [x, dach(z) + 0.03, z], 0.038, F.brettHell, { snow: 0.7 });
  }
  g.beam([X0, dach(-2.65) + 0.05, -2.65], [X1, dach(-2.65) + 0.05, -2.65], 0.034, F.brettHell, { snow: 0.7 });
  g.box(X1 - 2.0, 0.07, 0.1, (X1 + 2.0) / 2, dach(Z1 + 0.12) - 0.01, Z1 + 0.12, F.brettHell);
  // Ofenrohr
  g.cyl(0.09, 0.09, 1.75, 1.32, 2.4, -4.55, F.eisen, { snow: 0.2 }, 10);
  g.cone(0.2, 0.14, 1.32, 4.2, -4.55, F.eisen, {}, 10);
}
/** Innenseite von Boden und Wänden samt Tafel, auch von weitem zu sehen */
export function stubeRaum(g: Geo): void {
  g.box(B - 0.2, 0.02, T - 0.1, MX, Y - 0.02, MZ, F.brettDunkel, HOLZ);
  g.box(B - 0.2, STUBE.hinten - Y - 0.06, 0.03, MX, Y, Z0 + 0.115, F.stube, PUTZ);
  platte(g, seite(Z0 + 0.13, -2.36, 0.02), 0.03, X0 + 0.1, 0, 0, F.stube, { ...PUTZ, ry: Math.PI / 2 });
  platte(g, seite(Z0 + 0.13, Z1 - 0.12, 0.02), 0.03, X1 - 0.13, 0, 0, F.stube, { ...PUTZ, ry: Math.PI / 2, loch: auge });
  // Der Turm ragt in die Ecke. Hier drinnen ist auch er verputzt, darüber läuft der Mondfries weiter.
  const bogen = (r: number, y0: number, y1: number) => (u: number, v: number): V3 => { const a = 2.125 + u * 0.6; return [Math.sin(a) * r, y0 + v * (y1 - y0), Math.cos(a) * r]; };
  haut(g, 8, 1, bogen(2.565, Y, 1.92), [0, 1, 0], F.stube, PUTZ);
  haut(g, 8, 1, bogen(2.76, Y, 0.44), [0, 0.4, 0], F.brettDunkel, HOLZ);
  tafelGrund(g);
}
export const RAUCH: V3 = [1.32, 4.4, -4.55];

/** Einrichtung */
export function stubeDetail(g: Geo): void {
  const rng = makeRng(43);
  // Dielen, jede anders alt; vor der Tafel hell gelaufen
  for (let i = 0; i < 19; i++) {
    const z = Z0 + 0.24 + i * 0.19;
    for (let x = X0 + 0.12, k = 0; x < X1 - 0.17; k++) {
      let n = Math.min(X1 - 0.12 - x, rng.range(k ? 1.1 : 0.5, 2.1));
      if (X1 - 0.12 - x - n < 0.3) n = X1 - 0.12 - x;
      g.box(n - 0.008, 0.014, 0.182, x + n / 2, Y, z, i > 0 && i < 5 && x > 2 ? 0xb98a5c : rng.pick([F.diele, 0x9c6a40, 0xa87646, 0x8f5f38]), HOLZ);
      x += n;
    }
  }
  // Brusttäfer mit Leiste, innerer Ring ums Rundfenster
  const TÄFER = 0x4d6d8c, h = 0.35;
  g.box(B - 0.26, h, 0.02, MX, Y + 0.01, Z0 + 0.14, TÄFER, { stuff: 'latten' });
  g.box(B - 0.26, 0.035, 0.045, MX, Y + h, Z0 + 0.15, F.brettDunkel, HOLZ);
  for (const [x, z0, z1] of [[X0 + 0.14, Z0 + 0.13, -2.4], [X1 - 0.14, Z0 + 0.13, Z1 - 0.13]] as const) {
    g.box(0.02, h, z1 - z0, x, Y + 0.01, (z0 + z1) / 2, TÄFER, { stuff: 'latten' });
    g.box(0.045, 0.035, z1 - z0 + 0.01, x, Y + h, (z0 + z1) / 2, F.brettDunkel, HOLZ);
  }
  g.at(X1 - 0.13, FENSTER.y, FENSTER.z, -Math.PI / 2, () => platte(g, kreis(FENSTER.r + 0.05, 0, 0, 32), 0.035, 0, 0, 0, F.brettHell, { ...HOLZ, loch: [kreis(FENSTER.r - 0.02, 0, 0, 32)] }));
  girlande(g, Array.from({ length: 13 }, (_, i): V3 => { const a = Math.PI * (0.02 + (i / 12) * 0.96); return [X1 - 0.2, FENSTER.y + Math.sin(a) * 0.9, FENSTER.z + Math.cos(a) * 0.9]; }), 0.07, { seed: 44, kugel: 0.34, licht: 0.2 });
  tafelDetail(g);
  // Teppich mit Stern
  g.at(3.75, Y + 0.018, -3.1, 0.12, () => {
    druck(g, kreis(0.72, 0, 0, 28), 0, 0, 0, F.rot, { ...STOFF, rx: -Math.PI / 2 });
    druck(g, kreis(0.64, 0, 0, 28), 0, 0.004, 0, 0xe9c98f, { ...STOFF, rx: -Math.PI / 2, loch: [kreis(0.59, 0, 0, 28)] });
    druck(g, zacken(8, 0.5, 0.24), 0, 0.004, 0, F.nacht, { ...STOFF, rx: -Math.PI / 2 });
    druck(g, zacken(4, 0.3, 0.09), 0, 0.008, 0, F.gold, { ...STOFF, rx: -Math.PI / 2 });
  });
  feldbett(g);
  teetisch(g);
  ofen(g);
  schreibtisch(g, rng);
  planetentisch(g);
  // Notizen überall, nur nicht im Regal
  for (const [x, z, h] of [[2.72, -4.62, 0.62], [2.4, -4.6, 0.3], [4.5, -4.55, 0.24], [3.1, -4.5, 0.12]] as const) stapel(g, x, Y + 0.014, z, h, rng, h > 0.5);
  for (const [x, z, a] of [[3.3, -4.05, 0.4], [4.2, -3.95, -0.5], [3.62, -2.2, 1.1], [4.5, -3.3, 0.2]] as const) g.box(0.2, 0.006, 0.27, x, Y + 0.024, z, F.papier, { ry: a });
  // Kreide: täglich gewischt, zum Teppich getragen
  for (let i = 0; i < 7; i++) druck(g, kreis(0.034, 0, 0, 8), 3.72 + (i % 2 ? 0.07 : -0.07) + i * 0.012, Y + 0.0165, -4.56 + i * 0.13, 0xc2a37c, { rx: -Math.PI / 2, sy: 2.5 });
  for (const [x, z, a] of [[3.35, -4.6, 0.4], [4.1, -4.52, 1.2], [3.98, -4.4, 2.2]] as const) g.cyl(0.012, 0.012, 0.06, x, Y + 0.02, z, F.kreide, { rx: Math.PI / 2, ry: a }, 5);
  // Zerknüllte Fassungen, eine traf den Korb
  dreh(g, [[0.11, Y + 0.02], [0.15, Y + 0.3], [0.135, Y + 0.3], [0.1, Y + 0.05], [0, Y + 0.05]], 2.02, 0, -4.62, 0xa8793f, { stuff: 'bretter', seg: 10 });
  for (const [x, y, z] of [[2.02, 0.26, -4.62], [2.24, 0.06, -4.3], [1.95, 0.06, -4.18], [2.52, 0.06, -4.08], [2.1, 0.06, -3.86]] as const) g.ball(0.055, x, Y + y, z, F.papier, { sy: 0.85, ry: x * 9, rx: z * 7 }, 5);
  buch(g, 4.2, Y + 0.02, -2.72, 0x7d6a8c, 0.5); buch(g, 4.22, Y + 0.062, -2.7, 0x2f6b4a, 0.9);
  // Verworfene Skizzen mit Nadel, Keksmond und Mütze
  for (const [x, y, a, k] of [[2.62, 1.86, 0.06, 0], [2.6, 1.4, -0.08, 1], [5.02, 2.0, -0.05, 2]] as const) {
    g.box(0.26, 0.32, 0.01, x, y - 0.16, Z0 + 0.142, F.papier, { rz: a });
    if (k === 1) druck(g, zacken(7, 0.09, 0.05), x, y - 0.01, Z0 + 0.152, F.rot);
    else druck(g, kreis(0.08 + k * 0.01, 0, 0, 14), x, y - 0.01, Z0 + 0.152, F.tinte, { sy: k ? 0.6 : 1, loch: [kreis(0.05, 0, 0, 12)] });
    g.ball(0.018, x, y + 0.13, Z0 + 0.165, F.rot, {}, 6);
  }
  keksmond(g);
  // Hängelampe
  g.cyl(0.01, 0.01, 0.42, HÄNGELAMPE[0], 2.0, HÄNGELAMPE[2], F.eisen, DRY, 5);
  dreh(g, [[0.26, 1.84], [0.09, 2.0], [0.05, 2.04], [0, 2.04]], HÄNGELAMPE[0], 0, HÄNGELAMPE[2], F.nacht, { seg: 18 });
  dreh(g, [[0.25, 1.845], [0.08, 1.99]].reverse() as [number, number][], HÄNGELAMPE[0], 0, HÄNGELAMPE[2], F.glut, { seg: 18, glow: 1.4 });
  g.ball(0.075, ...HÄNGELAMPE, F.glut, { snow: 0, glow: 4 }, 10);
}

/** Bretterfuge, Fensterring, Mauersteine */
export function stubeAussen(g: Geo): void {
  const rng = makeRng(41);
  for (let y = Y + 0.24; y < STUBE.vorn - 0.1; y += 0.24) {
    g.box(B + 0.02, 0.03, 0.02, MX, y, Z0 - 0.002, F.brettDunkel, DRY);
    const s = Math.sqrt(Math.max(0, (FENSTER.r + 0.1) ** 2 - (y - FENSTER.y) ** 2));
    for (const [a, b] of s ? [[Z0, FENSTER.z - s], [FENSTER.z + s, Z1]] as const : [[Z0, Z1]] as const) g.box(0.02, 0.03, b - a, X1 + 0.002, y, (a + b) / 2, F.brettDunkel, DRY);
  }
  for (const [x, z] of [[X0, Z0], [X1, Z0], [X1, Z1 - 0.04]] as const) g.box(0.15, dach(z) - Y - 0.06, 0.15, x, Y - 0.02, z, F.brettHell, { snow: 0.3 });
  // Rundfenster mit Messingring und Sprossenkreuz
  g.at(X1 + 0.01, FENSTER.y, FENSTER.z, Math.PI / 2, () => {
    platte(g, kreis(FENSTER.r + 0.1, 0, 0, 36), 0.06, 0, 0, -0.03, F.messing, { snow: 0.3, loch: [kreis(FENSTER.r - 0.03, 0, 0, 36)] });
    for (const a of [0, 1, 2]) g.box(FENSTER.r * 2 - 0.04, 0.035, 0.035, 0, -0.018, -0.04, F.brettHell, { rz: (a * Math.PI) / 3 + 0.52, snow: 0.2 });
    platte(g, kreis(0.16, 0, 0, 16), 0.05, 0, 0, -0.04, F.messing, { snow: 0.1, loch: [kreis(0.1, 0, 0, 16)] });
  });
  // Mauersteine über dem Hang
  for (let k = 0; k < 9; k++) for (let i = 0; i < 7; i++) {
    const h = 0.26, y = Y - 0.42 - k * 0.29, off = (k % 2) * 0.28, c = [F.steinHell, F.steinDunkel, 0x958b80][Math.floor(rng() * 3)]!;
    if (rng() < 0.72) g.box(0.05, h, 0.5, X1 + 0.055, y, Z0 + 0.3 + off + i * 0.54, c, { snow: 0.5 });
    if (rng() < 0.72) g.box(0.5, h, 0.05, X0 + 0.4 + off + i * 0.54, y, Z0 - 0.035, c, { snow: 0.5 });
  }
  for (const x of [X1]) for (const z of [Z0 + 0.1, MZ, Z1 - 0.2]) g.beam([x + 0.05, Y - 0.15, z], [x + 0.05, Y - 3.4, z], 0.1, F.steinDunkel);
  // Nordseite: Fensterrahmen, Läden, Dachleiter
  for (const [x, y] of NORDFENSTER) {
    g.box(0.8, 0.86, 0.04, x, y - 0.43, Z0 - 0.005, F.brettHell, DRY); g.box(0.86, 0.06, 0.16, x, y - 0.46, Z0 - 0.06, F.brettHell);
    for (const k of [-1, 1]) { g.box(0.26, 0.8, 0.04, x + k * 0.55, y - 0.4, Z0 - 0.025, F.lid, DRY); druck(g, zacken(4, 0.07, 0.025), x + k * 0.55, y + 0.1, Z0 - 0.048, F.gold, { ry: Math.PI }); }
  }
  for (const k of [-1, 1]) g.beam([1.28 + k * 0.16, -0.2, Z0 - 0.42], [1.28 + k * 0.16, 3.05, Z0 - 0.14], 0.028, F.brettHell, { snow: 0.3 });
  for (let i = 1; i < 10; i++) g.beam([1.12, i * 0.31 - 0.2, Z0 - 0.42 + i * 0.0267], [1.44, i * 0.31 - 0.2, Z0 - 0.42 + i * 0.0267], 0.02, F.brettHell, { snow: 0.5 });
  // Eiszapfen an der hinteren Traufe
  for (let i = 0; i < 16; i++) {
    const h = 0.12 + rng() * 0.26;
    g.cone(0.028, h, X0 - 0.05 + i * 0.3, dach(Z0 - 0.16) - 0.02 - h, Z0 - 0.17, 0xcfe4f2, { snow: 0, rx: Math.PI }, 5);
  }
}

/** Klappbares Feldbett mit Karodecke unter dem Rundfenster, gleich beim Durchgang zum Rohr */
function feldbett(g: Geo): void {
  g.at(4.92, Y, -3.12, 0, () => {
    for (const x of [-0.29, 0.29]) g.beam([x, 0.36, -0.78], [x, 0.36, 0.78], 0.028, F.brettHell, HOLZ);
    for (const z of [-0.6, 0, 0.6]) { g.beam([-0.29, 0, z], [0.29, 0.36, z], 0.02, F.brettHell, HOLZ); g.beam([0.29, 0, z + 0.05], [-0.29, 0.36, z + 0.05], 0.02, F.brettHell, HOLZ); }
    g.box(0.54, 0.04, 1.5, 0, 0.35, 0, 0x7f8f5a, STOFF);
    polster(g, 0.46, 0.14, 0.32, 0, 0.385, -0.55, F.papier, { ry: 0.14 });
    // Decke, zurückgeschlagen: Sie ist eben erst aufgesprungen
    polster(g, 0.62, 0.075, 0.88, 0, 0.38, 0.3, F.rot);
    g.box(0.62, 0.2, 0.05, 0, 0.23, 0.745, F.rot, STOFF);
    for (const s of [-1, 1]) g.box(0.03, 0.2, 0.86, s * 0.312, 0.24, 0.3, F.rot, STOFF);
    g.beam([-0.27, 0.48, -0.12], [0.3, 0.5, -0.2], 0.065, 0xe9c98f, STOFF);
    for (const x of [-0.18, 0, 0.18]) g.box(0.035, 0.012, 0.86, x, 0.452, 0.3, F.gold, STOFF);
    for (const z of [0.02, 0.24, 0.46, 0.66]) g.box(0.6, 0.012, 0.035, 0, 0.459, z, F.nacht, STOFF);
    // Hausschuhe: Kometen
    for (const s of [-1, 1]) g.at(-0.52, 0.014, 0.1 + s * 0.09, -1.4 + s * 0.12, () => { g.ball(0.075, 0, 0.045, 0.05, F.nacht, { ...STOFF, sz: 1.7, sy: 0.75 }, 9); g.ball(0.03, 0, 0.1, 0.14, F.gold, {}, 6); });
  });
}
/** Teekanne auf dem Stövchen, zwei Becher: Einer wartet auf Besuch */
function teetisch(g: Geo): void {
  g.at(4.86, Y, -1.78, 0, () => {
    g.cyl(0.3, 0.3, 0.04, 0, 0.5, 0, F.brettHell, HOLZ, 18);
    for (const [x, z] of [[-0.18, -0.12], [0.18, -0.12], [0, 0.2]] as const) g.beam([x * 1.3, 0, z * 1.3], [x * 0.5, 0.5, z * 0.5], 0.02, F.brettDunkel, HOLZ);
    dreh(g, [[0.11, 0.54], [0.13, 0.6], [0.1, 0.62]], -0.05, 0, 0, F.messing, { ...METALL, seg: 14 });
    g.cyl(0.05, 0.05, 0.04, -0.05, 0.55, 0, F.glut, { snow: 0, glow: 3 }, 8);
    dreh(g, [[0.08, 0.62], [0.15, 0.68], [0.17, 0.77], [0.14, 0.86], [0.07, 0.9], [0.07, 0.915], [0.03, 0.935], [0, 0.935]], -0.05, 0, 0, F.nacht, { seg: 18 });
    g.ball(0.025, -0.05, 0.955, 0, F.gold, {}, 7);
    g.beam([-0.2, 0.74, 0.03], [-0.31, 0.87, 0.05], 0.022, F.nacht);
    g.torus(0.075, 0.017, 0.14, 0.78, -0.03, F.nacht, { ry: 0.2 });
    druck(g, zacken(5, 0.06, 0.025), -0.05, 0.775, 0.172, F.gold);
    for (const [x, z, c] of [[0.17, 0.12, F.papier], [0.02, 0.21, F.rot]] as const) { g.cyl(0.05, 0.042, 0.085, x, 0.54, z, c, {}, 10); g.cyl(0.042, 0.042, 0.006, x, 0.622, z, 0x8a4a22, {}, 10); }
    for (let i = 0; i < 3; i++) g.cyl(0.045, 0.045, 0.014, 0.19 - i * 0.012, 0.54 + i * 0.015, -0.1, 0xc58a4a, {}, 9);
  });
}
function ofen(g: Geo): void {
  g.at(1.32, Y, -4.55, 0, () => {
    g.box(0.72, 0.04, 0.72, 0, 0, 0.05, F.stein, STEIN);
    dreh(g, [[0.22, 0.12], [0.27, 0.16], [0.27, 0.72], [0.3, 0.74], [0.3, 0.79], [0, 0.79]], 0, 0, 0, F.eisen, { ...METALL, seg: 16 });
    for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]] as const) g.cyl(0.03, 0.02, 0.12, x, 0.03, z, F.eisen, METALL, 6);
    g.box(0.26, 0.2, 0.03, 0, 0.3, 0.25, 0x7a2410, { glow: -1.1 });
    for (let i = 0; i < 6; i++) g.ball(0.026, -0.09 + i * 0.036, 0.345 + (i % 3) * 0.018, 0.262, i % 2 ? 0xffb040 : 0xff7a24, { sy: 2 + (i % 3) * 0.7, sz: 0.4, glow: -2.4 }, 6);
    // Asche und ein Kessel, der nie ganz kocht
    for (let i = 0; i < 6; i++) g.ball(0.014, -0.16 + i * 0.06, 0.044, 0.34 + (i % 3) * 0.025, 0x8d8780, { sy: 0.4 }, 5);
    dreh(g, [[0.1, 0.79], [0.125, 0.82], [0.12, 0.88], [0.06, 0.93], [0.02, 0.935], [0.02, 0.955], [0, 0.96]], 0.15, 0, 0.13, 0xb5562c, { ...METALL, seg: 12 });
    g.beam([0.24, 0.86, 0.18], [0.32, 0.93, 0.23], 0.016, 0xb5562c, METALL); g.torus(0.075, 0.009, 0.15, 0.95, 0.13, F.eisen);
    for (const x of [-0.07, 0, 0.07]) g.box(0.018, 0.22, 0.02, x, 0.29, 0.266, F.eisen, METALL);
    g.cyl(0.096, 0.096, 1.4, 0, 0.78, 0, F.eisen, METALL, 10);
    for (let i = 0; i < 7; i++) g.beam([0.42, 0.06 + (i % 3) * 0.1, -0.2 + Math.floor(i / 3) * 0.12], [0.86, 0.06 + (i % 3) * 0.1, -0.2 + Math.floor(i / 3) * 0.12], 0.048, i % 2 ? F.brett : F.brettHell, HOLZ);
  });
}
/** Schreibtisch und Regal an der Westwand */
function schreibtisch(g: Geo, rng: () => number): void {
  g.at(1.3, Y, -3.2, Math.PI / 2, () => {
    g.box(1.3, 0.05, 0.56, 0, 0.62, 0, F.brettHell, HOLZ);
    for (const x of [-0.58, 0.58]) g.box(0.07, 0.62, 0.5, x, 0, 0, F.brettDunkel, HOLZ);
    g.box(0.36, 0.006, 0.26, -0.1, 0.672, 0.1, F.papier, { ry: 0.15 }); g.box(0.36, 0.006, 0.26, 0.05, 0.678, 0.05, F.papier, { ry: -0.3 });
    stapel(g, 0.42, 0.67, -0.02, 0.3, rng, true); stapel(g, -0.45, 0.67, -0.05, 0.14, rng);
    g.cyl(0.045, 0.05, 0.07, 0.17, 0.67, -0.14, F.tinte, {}, 8); g.beam([0.17, 0.72, -0.14], [0.26, 0.98, -0.2], 0.012, F.papier);
    g.cyl(0.07, 0.09, 0.03, -0.24, 0.67, -0.18, F.messing, METALL, 12); g.cyl(0.014, 0.014, 0.26, -0.24, 0.7, -0.18, F.messing, METALL, 6);
    dreh(g, [[0.14, 0.93], [0.06, 1.03], [0, 1.03]], -0.24, 0, -0.14, 0x2f6b4a, { seg: 14 }); g.ball(0.05, -0.24, 0.93, -0.14, F.glut, { snow: 0, glow: 4 }, 8);
    kerze(g, 0.02, 0.67, -0.19, 0.12);
    // Lupe: das Handwerkszeug, nicht die Chefin
    g.torus(0.075, 0.012, 0.02, 0.695, 0.17, F.messing, { ...METALL, rx: Math.PI / 2 }); g.beam([0.09, 0.69, 0.19], [0.22, 0.69, 0.24], 0.013, F.brettDunkel, HOLZ);
    for (const y of [1.18, 1.5]) g.box(1.3, 0.035, 0.2, 0, y, -0.2, F.brettHell, HOLZ);
    for (let i = 0; i < 26; i++) {
      const o = i > 13 ? 1 : 0, k = i % 14; if (o && k > 5 && k < 9) continue;
      const h = 0.17 + rng() * 0.09;
      g.box(0.055 + rng() * 0.02, h, 0.14, -0.58 + k * 0.088, 1.215 + o * 0.32, -0.2, [F.rot, F.nacht, 0x2f6b4a, F.messing, 0x7d6a8c, F.papier][Math.floor(rng() * 6)]!, { rz: rng() < 0.12 ? 0.16 : 0 });
    }
    g.ball(0.095, 0.08, 1.65, -0.2, 0x4f9a86, {}, 12); g.torus(0.12, 0.01, 0.08, 1.65, -0.2, F.messing, { ...METALL, rz: 0.4 }); g.cyl(0.03, 0.06, 0.05, 0.08, 1.535, -0.2, F.messing, METALL, 8);
    // Hocker
    g.cyl(0.2, 0.19, 0.06, -0.02, 0.38, 0.52, F.rot, STOFF, 14); for (let i = 0; i < 3; i++) g.beam([-0.02 + Math.sin(i * 2.1) * 0.19, 0, 0.52 + Math.cos(i * 2.1) * 0.19], [-0.02, 0.38, 0.52], 0.02, F.brettDunkel, HOLZ);
  });
}
/** Mondphasen aus angebissenen Keksen */
function keksmond(g: Geo): void {
  for (let i = 0; i < 5; i++) {
    const x = 3.1 + i * 0.38, y = 2.36 - Math.abs(i - 2) * 0.015, r = 0.105, z = Z0 + 0.14, k = i - 2;
    const p = kreis(r, 0, 0, 22).filter(([a, b]) => k === 0 || Math.hypot(a - Math.sign(k) * r * (2.5 - Math.abs(k) * 0.62), b) > r * 1.05);
    platte(g, p, 0.025, x, y, z, 0xc98d4c);
    for (const [a, b] of [[-0.03, 0.03], [0.03, -0.03], [0, 0.06], [-0.02, -0.055]] as const) if (Math.sign(k) * a <= 0.001) g.ball(0.014, x + a, y + b, z + 0.026, 0x4a2a18, {}, 5);
  }
  g.box(1.9, 0.02, 0.012, 3.86, 2.225, Z0 + 0.14, F.messing, METALL);
}

/* ------------------------------------------------------ Planetenmodell */
/** Die Welt ist ein Tisch, alles andere kreist darum. Das Große Auge steht dort, wo die Kamera steht. */
function planetentisch(g: Geo): void {
  const [x, y, z] = ORRERY;
  g.at(x, 0, z, 0, () => {
    dreh(g, [[0.3, Y], [0.3, Y + 0.05], [0.07, Y + 0.1], [0.06, 0.88], [0.18, 0.94]], 0, 0, 0, F.brettDunkel, { ...HOLZ, seg: 16 });
    dreh(g, [[0.44, 0.94], [0.46, 0.96], [0.46, 0.99], [0, 0.99]], 0, 0, 0, F.brettHell, { ...HOLZ, seg: 28 });
    dreh(g, [[0.4, 0.99], [0.4, 1.0], [0.34, 1.0]], 0, 0, 0, F.messing, { ...METALL, seg: 28 });
    for (let i = 0; i < 12; i++) g.box(0.014, 0.006, 0.045, Math.sin((i / 12) * TAU) * 0.37, 1.0, Math.cos((i / 12) * TAU) * 0.37, F.tinte, { ry: (i / 12) * TAU });
    dreh(g, [[0.12, 0.99], [0.12, 1.03], [0.035, 1.06], [0.028, y - 0.03], [0, y - 0.03]], 0, 0, 0, F.messing, { ...METALL, seg: 14 });
    for (const [r, h, n, dx] of [[0.17, 1.1, 24, 0], [0.09, 1.1, 12, 0.24], [0.13, 1.16, 18, 0], [0.06, 1.16, 9, -0.17]] as const) platte(g, zahnrad(n, r, 0.022), 0.022, dx, h, 0, dx ? 0xb9c2c8 : F.messing, { ...METALL, rx: Math.PI / 2 });
    for (const dx of [0.24, -0.17]) g.cyl(0.012, 0.012, 0.2, dx, 0.99, 0, F.messingDunkel, METALL, 6);
    // Die Welt: ein Tisch mit Berg, Tanne und Eisenbahn
    g.at(0, y, 0, 0, () => {
      g.box(0.34, 0.025, 0.22, 0, 0, 0, F.brett, HOLZ); g.box(0.31, 0.012, 0.19, 0, 0.024, 0, 0xe9eef5);
      for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.022, 0.13, 0.022, a * 0.15, -0.13, b * 0.09, F.brettDunkel, HOLZ);
      g.cone(0.07, 0.11, 0.1, 0.034, -0.045, 0xd5dbe4, {}, 7); g.ball(0.016, 0.1, 0.147, -0.045, F.nacht, {}, 6);
      g.cone(0.026, 0.07, -0.03, 0.036, 0, 0x2f6b4a, {}, 6);
      g.torus(0.06, 0.006, -0.05, 0.04, 0.03, F.eisen, { ...METALL, rx: Math.PI / 2 }); g.box(0.045, 0.022, 0.02, -0.05, 0.04, 0.09, F.rot);
    });
  });
}
const arm = (g: Geo, l: number, h: number): void => {
  g.cyl(0.04, 0.04, 0.03, 0, -0.17, 0, F.messing, METALL, 10);
  kette(g, [[0, -0.155, 0], [0, -0.155, l * 0.8], [0, -0.09, l], [0, h, l]], 0.011, F.messing, METALL);
};
export const orreryTeile: readonly Part[] = [
  {
    name: 'modellAuge', at: ORRERY, draw: (g) => {
      arm(g, 0.6, 0.1);
      // Augapfel, blickt auf den Tisch
      g.ball(0.115, 0, 0.2, 0.6, 0xf7f3ea, {}, 16);
      for (const [r, d, c, gl] of [[0.066, 0.108, F.linse, -0.7], [0.036, 0.115, 0x0a1430, 0], [0.012, 0.12, 0xffffff, -1]] as const) druck(g, kreis(r, 0, 0, 16), r < 0.02 ? 0.018 : 0, 0.2 + (r < 0.02 ? 0.02 : 0), 0.6 - d, c, { ry: Math.PI, glow: gl });
      g.torus(0.125, 0.012, 0, 0.2, 0.6, F.messing, DRY);
    },
  },
  {
    name: 'modellLampe', at: ORRERY, draw: (g) => {
      arm(g, 0.4, 0.2);
      g.ball(0.06, 0, 0.26, 0.4, F.gold, { glow: 1.6 }, 12);
      dreh(g, [[0.09, 0.27], [0.03, 0.34], [0, 0.34]], 0, 0, 0.4, F.eisen, { snow: 0, seg: 12 });
      // Ein Keks als Mond auf der Gegenseite
      kette(g, [[0, -0.155, 0], [0, -0.155, -0.3], [0, 0.02, -0.34]], 0.009, F.messing, METALL);
      platte(g, kreis(0.05, 0, 0, 12), 0.02, 0, 0.06, -0.35, 0xc98d4c);
      for (const [a, b] of [[-0.02, 0.01], [0.02, 0.02], [0, -0.022]] as const) for (const s of [0, 1]) g.ball(0.009, a, 0.06 + b, -0.35 + s * 0.02, 0x4a2a18, {}, 5);
    },
  },
];
export const orreryPose = (s: Stand): Record<string, Pose> => ({ modellAuge: { ry: s.az }, modellLampe: { ry: (s.stunde / 24) * TAU + Math.PI } });

/** Draußen vor der Stube: Laterne am Pfosten, Schal am Haken */
export function stubeVorn(g: Geo): void {
  g.beam([4.38, 1.86, Z1], [4.38, 1.94, Z1 + 0.26], 0.018, F.eisen, DRY);
  laterne(g, 4.38, 1.54, Z1 + 0.26, 0.85);
  g.box(0.1, 0.62, 0.035, X1 - 0.07, 1.0, Z1 + 0.03, F.rot, DRY); g.box(0.1, 0.4, 0.035, X1 - 0.01, 1.2, Z1 + 0.05, F.rot, { snow: 0, rz: 0.08 });
  for (const y of [1.04, 1.1, 1.22]) g.box(0.112, 0.03, 0.046, X1 - 0.07, y, Z1 + 0.032, F.gold, DRY);
}
