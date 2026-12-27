import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { BRETT, C, HOLZ, INNEN, KAHL, METALL, WEISS, fleck, lampe, punkt, still, streu, times, type Scheibe } from './kit.ts';

/**
 * Klassenzimmer auf Buntstiften: verglaster Anbau an der Hofseite der Schule, im ersten Stock. Hinaus geht es über das Lineal.
 * Ursprung ist die Mitte des Anbaus am Boden, die Hauswand liegt bei x = -0,92.
 */
const X = 0.9, N = -1.28, S = 1.3, F = 2.12, TOP = 3.86;
/** Raumkasten und Lichtquellen für das gemeinsame Raumlicht, Orte lokal */
export const SCHUL_RAUM = { x0: -0.87, x1: X, z0: N, z1: S, y0: F, y1: TOP, lampen: [[-0.42, 3.62, 0.3], [0.42, 3.62, 0.3]] } as const;
/** Sitzplätze mit Blick zur Tafel, Lehrerin mit Blick zur Klasse, lokal */
export const SCHUL_FIGUREN = { kinder: [[-0.42, F, 0.2], [0.42, F, 0.2], [-0.42, F, 0.94], [0.42, F, 0.94]], lehrerin: [0.56, F, -0.78] } as const;
const GLAS_Y = 2.55, GLAS_H = 1.2;
export const schulGlas: readonly Scheibe[] = [
  { w: 1.7, h: GLAS_H, at: [0, GLAS_Y + GLAS_H / 2, S], ry: 0 },
  { w: 1.86, h: GLAS_H, at: [X, GLAS_Y + GLAS_H / 2, 0.32], ry: Math.PI / 2 },
];

/** Sechskantiger Buntstift, Fuß bei y; mit Spitze, wenn er oben herausschaut */
function stift(g: Geo, x: number, z: number, h: number, color: number, spitze: boolean): void {
  g.cyl(0.12, 0.12, h, x, 0, z, color, { stuff: 'lack', snow: 0 }, 6);
  g.cyl(0.125, 0.125, 0.1, x, 0.14, z, C.messing, { ...METALL, snow: 0 }, 6);
  if (!spitze) return;
  g.cyl(0.045, 0.12, 0.24, x, h, z, 0xe6c796, { stuff: 'holz', snow: 0.3 }, 6);
  g.cone(0.045, 0.1, x, h + 0.24, z, color, { snow: 0.5 }, 6);
}
/** Rutsche aus einem Lineal, von der Tür im Osten nach Süden hinunter */
const RUTSCHE = { x: 1.2, z0: -0.66, z1: 1.72, y0: F, y1: 0.3, w: 0.46 } as const;
function lineal(g: Geo, nah: boolean): void {
  const { x, z0, z1, y0, y1, w } = RUTSCHE, len = Math.hypot(z1 - z0, y0 - y1), rx = Math.atan2(y0 - y1, z1 - z0);
  // Rahmen der Schräge: z läuft hinunter, y steht darauf senkrecht
  const auf = (u: number, v: number): [number, number, number] => [0, (y0 + y1) / 2 - Math.sin(rx) * u + Math.cos(rx) * v, (z0 + z1) / 2 + Math.cos(rx) * u + Math.sin(rx) * v];
  if (!nah) {
    const [, y, z] = auf(0, 0);
    g.box(w, 0.05, len + 0.06, x, y - 0.025, z, 0xefc354, { stuff: 'holz', snow: 0, rx });
    for (const s of [-1, 1]) g.box(0.035, 0.13, len + 0.06, x + s * (w / 2), y - 0.02, z, C.holz, { ...HOLZ, snow: 0, rx });
    // Auslauf und Schneekissen
    g.box(w, 0.05, 0.4, x, y1 - 0.07, z1 + 0.16, 0xefc354, { stuff: 'holz', snow: 0, rx: 0.12 });
    g.beam([x, 0, z1 - 0.1], [x, y1 - 0.02, z1 - 0.1], 0.05, C.rot, HOLZ), g.beam([x, 0, 0.55], [x, 1.12, 0.55], 0.05, C.himmel, HOLZ);
    return;
  }
  times(31, (i) => {
    const lang = i % 5 === 0, l = lang ? 0.2 : 0.1, [, y, z] = auf((i / 30 - 0.5) * (len - 0.12), 0.027);
    g.box(l, 0.006, lang ? 0.022 : 0.012, x + w / 2 - 0.03 - l / 2, y - 0.003, z, C.dunkel, { snow: 0, rx });
    if (i % 10 === 0) g.box(0.05, 0.006, 0.09, x - 0.09, y - 0.003, z, C.rot, { snow: 0, rx });
  });
}
function podest(g: Geo): void {
  g.box(0.66, 0.08, 0.64, 1.18, F - 0.09, -0.97, C.diele, { stuff: 'bretter', snow: 0.5 });
  for (const [x, z] of [[1.48, N + 0.03], [0.98, N + 0.03], [1.48, -0.68]] as const) g.box(0.06, 0.62, 0.06, x, F - 0.04, z, C.creme, HOLZ);
  for (const y of [0.26, 0.52]) g.box(0.5, 0.05, 0.04, 1.23, F + y, N + 0.03, C.creme, HOLZ), g.box(0.04, 0.05, 0.6, 1.48, F + y, -0.96, C.creme, HOLZ);
  // Leiter für alle, die noch einmal wollen
  for (const s of [-1, 1]) g.beam([1.2 + s * 0.17, 0, N - 0.01], [1.2 + s * 0.17, F + 0.35, N - 0.01], 0.028, C.rot, HOLZ);
  times(8, (i) => g.beam([1.03, 0.22 + i * 0.25, N - 0.01], [1.37, 0.22 + i * 0.25, N - 0.01], 0.02, C.creme, HOLZ));
}
function raum(g: Geo): void {
  // Boden mit Trägern, Tafelwand, eigene Rückwand vor der Hauswand
  g.box(X * 2, 0.1, S - N, 0, F - 0.1, (N + S) / 2, C.diele, BRETT);
  for (const x of [-0.6, 0, 0.6]) g.box(0.12, 0.14, S - N + 0.1, x, F - 0.23, (N + S) / 2, C.holzDunkel, HOLZ);
  g.box(X * 2, TOP - F + 0.2, 0.08, 0, F, N + 0.04, 0xe3cfa2, { stuff: 'bretter', snow: 0 });
  g.box(0.05, TOP - F + 0.34, S - N, -X + 0.025, F, (N + S) / 2, 0xeadbb4, { stuff: 'putz', snow: 0 });
  // Brüstung und Sturz unter und über den Scheiben
  const rot = 0xa33a2e, putz = { stuff: 'latten', snow: 0.2 } as const;
  g.box(X * 2 + 0.06, GLAS_Y - F + 0.2, 0.08, 0, F - 0.2, S, rot, putz), g.box(0.08, GLAS_Y - F + 0.2, 1.96, X, F - 0.2, 0.32, rot, putz);
  g.box(X * 2 + 0.08, 0.05, 0.16, 0, GLAS_Y - 0.03, S, C.creme, HOLZ), g.box(0.16, 0.05, 1.96, X, GLAS_Y - 0.03, 0.32, C.creme, HOLZ);
  g.box(X * 2 + 0.06, 0.16, 0.1, 0, TOP - 0.13, S, C.creme, HOLZ), g.box(0.1, 0.16, S - N, X, TOP - 0.13, (N + S) / 2, C.creme, HOLZ);
  for (const z of [-0.64, 0.33]) g.box(0.08, GLAS_H, 0.07, X, GLAS_Y, z, C.creme, HOLZ);
  g.box(0.07, GLAS_H, 0.08, 0, GLAS_Y, S, C.creme, HOLZ), g.box(0.08, TOP - F, 0.08, X, F, N + 0.04, C.creme, HOLZ);
  // Schmale Südwestecke: Anbau steht dort über die Hausecke hinaus
  g.box(0.1, TOP - F + 0.2, 0.1, -X + 0.03, F, S, C.creme, HOLZ);
  // Pultdach, fällt nach Osten
  const rz = -0.16, L = X * 2 + 0.36, y = TOP + 0.16;
  g.box(L, 0.08, S - N + 0.26, 0.1, y - 0.04, (N + S) / 2, 0x4a535d, { stuff: 'schiefer', snow: 0, rz });
  g.box(L - 0.12, 0.12, S - N + 0.18, 0.1, y + 0.04, (N + S) / 2, C.schnee, { ...WEISS, rz });
}
function möbel(g: Geo): void {
  // Tafel: Rechnen mit Lebkuchen
  g.box(1.24, 0.72, 0.04, -0.2, F + 0.66, N + 0.1, C.holz, INNEN), g.box(1.16, 0.64, 0.02, -0.2, F + 0.7, N + 0.12, C.tafel, KAHL);
  g.box(1.1, 0.03, 0.08, -0.2, F + 0.63, N + 0.16, C.holz, INNEN);
  g.at(-0.2, F + 1.02, N + 0.142, 0, () => {
    const herz = (x: number, ganz: boolean) => {
      if (ganz) for (const s of [-1, 1]) punkt(g, 0.075, x + s * 0.052, 0.05, 0.001, 0xb0703a), fleck(g, 0.13, 0.13, x, 0.0, 0.002, 0xb0703a, { snow: 0, rz: Math.PI / 4 });
      else times(6, (i) => punkt(g, 0.014, x + (streu(i) - 0.5) * 0.18, (streu(i + 9) - 0.6) * 0.12, 0.002, 0xb0703a));
    };
    herz(-0.42, true), herz(-0.12, true), herz(0.36, false);
    fleck(g, 0.09, 0.02, -0.27, 0.02, 0.002, C.weiss), fleck(g, 0.02, 0.09, -0.27, 0.02, 0.003, C.weiss);
    for (const y of [-0.01, 0.05]) fleck(g, 0.1, 0.018, 0.12, y, 0.002, C.weiss);
    fleck(g, 0.9, 0.012, 0, -0.17, 0.002, C.weiss);
  });
  // Pulte mit Tintenfass, Heft und Bank
  for (const [x, , z] of SCHUL_FIGUREN.kinder) {
    g.box(0.62, 0.035, 0.26, x, F + 0.4, z - 0.32, C.holz, { ...INNEN, rx: 0.1 });
    for (const s of [-1, 1]) g.box(0.03, 0.4, 0.2, x + s * 0.27, F, z - 0.32, C.holzDunkel, INNEN);
    g.box(0.56, 0.035, 0.2, x, F + 0.2, z + 0.02, C.holz, INNEN);
    for (const s of [-1, 1]) g.box(0.03, 0.2, 0.18, x + s * 0.24, F, z + 0.02, C.holzDunkel, INNEN);
    g.box(0.17, 0.012, 0.13, x - 0.1, F + 0.445, z - 0.32, C.weiss, { snow: 0, rx: 0.1 }), g.box(0.012, 0.014, 0.12, x + 0.05, F + 0.447, z - 0.32, C.gelb, { snow: 0, ry: 0.4 });
    g.cyl(0.022, 0.028, 0.045, x + 0.2, F + 0.44, z - 0.38, C.blau, KAHL, 8);
  }
  // Pult der Lehrerin zur Seite geschoben, mit Globus: Die Welt ist ein Tisch
  g.box(0.3, 0.46, 0.34, -0.68, F, -0.86, C.holzDunkel, INNEN), g.box(0.34, 0.03, 0.38, -0.68, F + 0.46, -0.86, C.holz, INNEN);
  g.cyl(0.05, 0.06, 0.02, -0.68, F + 0.49, -0.86, C.messing, METALL, 10), g.beam([-0.68, F + 0.5, -0.86], [-0.68, F + 0.62, -0.86], 0.012, C.messing, METALL);
  g.box(0.24, 0.03, 0.17, -0.68, F + 0.61, -0.86, C.gruen, { snow: 0, rz: 0.2 }), g.box(0.1, 0.034, 0.08, -0.66, F + 0.612, -0.84, C.himmel, { snow: 0, rz: 0.2 });
  // An der Rückwand: Mäntel und Mützen am Haken
  g.box(0.03, 0.05, 1.5, -X + 0.07, F + 0.98, 0.45, C.holz, INNEN);
  times(6, (i) => {
    const z = -0.18 + i * 0.25, c = [C.rot, C.himmel, C.gelb, C.gruen, C.lila, C.orange][i]!;
    g.box(0.07, 0.4, 0.15, -X + 0.1, F + 0.55, z, c, { stuff: 'stoff', snow: 0, rx: (streu(i) - 0.5) * 0.12 }), g.ball(0.065, -X + 0.1, F + 1.02, z, [C.creme, C.gelb, C.rot][i % 3]!, { stuff: 'stoff', snow: 0 }, 8);
  });
  // Die Tür zum Lineal steht seit Schulbeginn offen
  g.box(0.5, 1.5, 0.04, X - 0.29, F, -0.66, C.himmel, INNEN), g.box(0.34, 0.5, 0.05, X - 0.29, F + 0.86, -0.66, 0xbfd3dc, KAHL), g.ball(0.03, X - 0.47, F + 0.74, -0.7, C.messing, METALL, 8);
  for (const [x, y, z] of SCHUL_RAUM.lampen) lampe(g, x, y - 0.13, z, TOP + 0.05, C.gruen);
  // Bastelarbeiten im Fenster: Sterne, Schneeflocken, eine sehr lange Kette
  const basteln = (n: number, breit: number) => times(n, (i) => {
    const x = ((i + 0.5) / n - 0.5) * breit, y = GLAS_Y + GLAS_H - 0.2 - streu(i + n) * 0.24, c = [C.gelb, C.weiss, C.rot, C.weiss, C.himmel][i % 5]!, r = 0.12 + streu(i) * 0.03;
    g.beam([x, y, 0], [x, GLAS_Y + GLAS_H, 0], 0.004, C.weiss, KAHL);
    times(3, (k) => { for (const z of [-0.006, 0.006]) g.box(r * 2, 0.034, 0.006, x, y - 0.017, z, c, { snow: 0, rz: (k * Math.PI) / 3 + i * 0.3 }); });
    if (i % 5 === 1) for (let k = 0; k < 6; k++) g.box(0.06, 0.016, 0.014, x + Math.cos(k * 1.047 + i * 0.3) * r * 0.7, y - 0.008 + Math.sin(k * 1.047 + i * 0.3) * r * 0.7, 0, c, { snow: 0, rz: k * 1.047 + i * 0.3 + Math.PI / 2 });
  });
  g.at(0, 0, S - 0.09, 0, () => basteln(5, 1.5)), g.at(X - 0.09, 0, 0.32, Math.PI / 2, () => basteln(6, 1.7));
}
/** Unter dem Anbau: Ecke des Hausmeisters und Fahrradständer */
function unten(g: Geo): void {
  // Regal mit eingezogenen Schneebällen, nach Größe sortiert
  g.at(-X + 0.06, 0, -0.35, Math.PI / 2, () => {
    for (const s of [-1, 1]) g.box(0.05, 1.42, 0.3, s * 0.66, 0, 0.16, C.holzDunkel, HOLZ);
    times(3, (j) => {
      g.box(1.32, 0.04, 0.3, 0, 0.36 + j * 0.42, 0.16, C.holz, HOLZ);
      const n = [4, 6, 8][j]!, r = [0.14, 0.095, 0.065][j]!;
      times(n, (i) => {
        if (j === 2 && i === 5) return;
        const x = ((i + 0.5) / n - 0.5) * 1.24;
        g.ball(r, x, 0.4 + j * 0.42 + r * 0.95, 0.16, C.schnee, WEISS, 12), g.box(0.07, 0.05, 0.008, x, 0.37 + j * 0.42 - 0.01, 0.315, C.papier, KAHL);
      });
    });
  });
  // Besen, Schneeschaufel, Streueimer
  g.beam([-0.72, 0.2, 0.62], [-0.82, 1.3, 0.55], 0.018, C.holz, HOLZ), g.cyl(0.03, 0.12, 0.26, -0.71, 0, 0.63, 0xc9a45c, { stuff: 'stoff', snow: 0 }, 9);
  g.beam([-0.7, 0.3, 0.88], [-0.83, 1.3, 0.84], 0.018, C.holz, HOLZ), g.box(0.03, 0.34, 0.36, -0.68, 0, 0.89, C.himmel, { ...METALL, rz: 0.13 });
  g.cyl(0.12, 0.09, 0.2, -0.62, 0, 1.12, C.eisen, METALL, 12), g.ball(0.1, -0.62, 0.19, 1.12, 0xef9fb0, { snow: 0, sy: 0.4, stuff: 'stein' }, 10);
  // Ständer: zwei Räder und ein angeschlossener Schlitten
  g.box(0.05, 0.05, 1.2, 0.02, 0.02, 0.56, C.eisen, METALL);
  times(4, (i) => { for (const s of [-0.04, 0.04]) g.beam([0.02, 0.04, 0.05 + i * 0.36 + s], [0.02, 0.34, 0.05 + i * 0.36 + s], 0.012, C.eisen, METALL); });
  const rad = (z: number, c: number) => {
    for (const x of [0.05, 0.56]) g.torus(0.17, 0.02, x, 0.17, z, C.gummi, { snow: 0.3 }), times(4, (i) => { const a = (i / 4) * Math.PI; g.beam([x - Math.cos(a) * 0.17, 0.17 - Math.sin(a) * 0.17, z], [x + Math.cos(a) * 0.17, 0.17 + Math.sin(a) * 0.17, z], 0.004, 0xcfd3d6, KAHL); });
    for (const [a, b] of [[[0.05, 0.17], [0.12, 0.46]], [[0.56, 0.17], [0.42, 0.42]], [[0.12, 0.4], [0.42, 0.38]], [[0.12, 0.38], [0.3, 0.17]], [[0.3, 0.17], [0.42, 0.42]], [[0.3, 0.17], [0.56, 0.17]]] as const) g.beam([a[0]!, a[1]!, z], [b[0]!, b[1]!, z], 0.015, c, METALL);
    g.beam([0.12, 0.47, z - 0.13], [0.12, 0.47, z + 0.13], 0.012, C.eisen, METALL), g.box(0.14, 0.04, 0.08, 0.43, 0.43, z, C.holzDunkel, { stuff: 'stoff', snow: 1 });
  };
  rad(0.05, C.rot), rad(0.41, C.gruen);
  for (const s of [-0.12, 0.12]) g.beam([0.02, 0.05, 0.95 + s], [0.72, 0.05, 0.95 + s], 0.016, C.holz, HOLZ), g.beam([0.02, 0.05, 0.95 + s], [-0.06, 0.22, 0.95 + s], 0.016, C.holz, HOLZ);
  times(5, (i) => g.box(0.09, 0.025, 0.3, 0.12 + i * 0.13, 0.16, 0.95, C.orange, HOLZ));
  g.torus(0.09, 0.014, 0.03, 0.19, 0.95, C.messing, { ...METALL, ry: 0.4 }), g.box(0.07, 0.08, 0.04, 0.05, 0.07, 1.01, C.messing, METALL);
  g.ball(0.07, 0, 1.79, 0.2, C.birne, { glow: 3.4, snow: 0 }, 10), g.cyl(0.04, 0.05, 0.08, 0, 1.83, 0.2, C.eisen, METALL, 8);
}
/** Pausenglocke, Drehpunkt am Aufhänger */
function glocke(g: Geo): void {
  g.cyl(0.05, 0.14, 0.2, 0, -0.26, 0, C.messing, { ...METALL, snow: 0 }, 16), g.torus(0.14, 0.018, 0, -0.26, 0, C.messing, { ...METALL, snow: 0, rx: Math.PI / 2 }), g.ball(0.055, 0, -0.06, 0, C.messing, { ...METALL, snow: 0.4 }, 10);
  g.ball(0.035, 0, -0.29, 0, C.eisen, KAHL, 8), g.beam([0, -0.3, 0], [0, -1.6, 0], 0.01, C.creme, KAHL), g.ball(0.035, 0, -1.62, 0, C.rot, { stuff: 'stoff', snow: 0 }, 8);
}
/** Ausschlag der Glocke in rad: zum Unterricht um 8 und zum Schulschluss um 13 Uhr */
export const läutet = (hour: number, time: number): number => {
  for (const h of [7.88, 12.92]) if (hour > h && hour < h + 0.2) return Math.sin(time * 8) * 0.6 * Math.sin(((hour - h) / 0.2) * Math.PI);
  return 0;
};

export const klassenzimmer: Model<{ readonly hour: number; readonly time: number }> = {
  ...still,
  name: 'Klassenzimmer auf Buntstiften',
  area: { x0: -0.95, x1: 1.52, z0: -1.5, z1: 2.1, top: 4.6 },
  base: (g) => {
    raum(g), lineal(g, false), podest(g);
    stift(g, X + 0.1, S + 0.06, 4.24, C.rot, true), stift(g, X + 0.04, N + 0.02, 4.24, C.gruen, true), stift(g, -X + 0.13, S + 0.06, F - 0.1, C.himmel, false), stift(g, -X + 0.13, N - 0.02, F - 0.1, C.lila, false);
    // Arm der Glocke
    g.beam([X + 0.1, 3.72, S + 0.06], [X + 0.52, 3.72, S + 0.06], 0.025, C.eisen, METALL), g.beam([X + 0.18, 3.4, S + 0.06], [X + 0.45, 3.72, S + 0.06], 0.018, C.eisen, METALL);
  },
  detail: (g) => (möbel(g), lineal(g, true), unten(g)),
  parts: [{ name: 'glocke', at: [X + 0.47, 3.7, S + 0.06], draw: glocke }],
  pose: (s) => ({ glocke: { rx: läutet(s.hour, s.time) } }),
  lamps: [
    { x: 0.2, y: 3.2, z: 0.5, r: 5.6, color: 0xffcf96, power: 1.3 },
  ],
  signs: [
    { text: 'Beschlagnahmt', w: 1.0, h: 0.17, o: { bg: '#f1e7cf', fg: '#2a2118', border: '#a33a2e', px: 170 }, at: [-X + 0.24, 1.56, -0.35], ry: Math.PI / 2 },
    { text: 'Schönste Schneefigur', w: 1.72, h: 0.26, o: { bg: '#2c3f36', fg: '#f4f0e6', border: '#b98650', px: 150 }, at: [0, F + 0.12, S + 0.05], ry: 0 },
  ],
};
