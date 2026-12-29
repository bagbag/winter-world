import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { buch, girlande, kerze, kranz, polster, schleife } from '../../einrichtung.ts';
import type { Model, V3 } from '../../model.ts';
import { BRETT, C, HOLZ, INNEN, KAHL, METALL, WEISS, fleck, gedreht, glied, lampe, papierstern, punkt, still, streu, times, wunsch, type Scheibe } from './kit.ts';

/**
 * Klassenzimmer auf Buntstiften: verglaster Anbau an der Hofseite der Schule, im ersten Stock. Hinaus geht es über das Lineal.
 * Ursprung ist die Mitte des Anbaus am Boden, die Hauswand liegt bei x = -0,92.
 */
const X = 0.9, N = -1.28, S = 1.3, F = 2.12, TOP = 3.86;
/** Sitzplätze mit Blick zur Tafel, Lehrerin mit Blick zur Klasse, lokal */
/** Oberkante der Schulbänke */
const BANK = F + 0.235;
/** Die Kinder sitzen, ihre Höhe ist die der Bank. */
export const SCHUL_FIGUREN = { kinder: [[-0.42, BANK, 0.2], [0.42, BANK, 0.2], [-0.42, BANK, 0.94], [0.42, BANK, 0.94]], lehrerin: [0.56, F, -0.78] } as const;
const GLAS_Y = 2.55, GLAS_H = 1.2;
export const schulGlas: readonly Scheibe[] = [
  { w: 1.7, h: GLAS_H, at: [0, GLAS_Y + GLAS_H / 2, S], ry: 0 },
  { w: 1.86, h: GLAS_H, at: [X, GLAS_Y + GLAS_H / 2, 0.32], ry: Math.PI / 2 },
];

const LAMPEN: readonly V3[] = [[-0.42, 3.62, 0.3], [0.42, 3.62, 0.3]], KRANZ: V3 = [-0.05, 3.4, -0.5];
export const SCHUL_RAUM: InteriorPlan = {
  box: { x0: -0.87, x1: X, y0: F, y1: TOP, z0: N, z1: S },
  lights: [
    { kind: 'fenster', at: [0, GLAS_Y + GLAS_H / 2, S], size: [1.7, GLAS_H], ry: Math.PI, power: 0.6 }, { kind: 'fenster', at: [X, GLAS_Y + GLAS_H / 2, 0.32], size: [1.86, GLAS_H], ry: -Math.PI / 2, power: 0.6 },
    // Die Tür zum Lineal steht offen
    { kind: 'fenster', at: [X, F + 0.75, -0.93], size: [0.5, 1.5], ry: -Math.PI / 2, power: 0.6 },
    ...LAMPEN.map((at) => ({ kind: 'lampe', at, power: 0.7 }) as const),
    { kind: 'kerze', at: [KRANZ[0], KRANZ[1] + 0.2, KRANZ[2]], power: 0.55 },
  ],
};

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
  g.box(0.65, 0.08, 0.63, 1.175, F - 0.09, -0.975, C.diele, { stuff: 'bretter', snow: 0.5 });
  for (const [x, z] of [[1.48, N + 0.03], [0.98, N + 0.03], [1.48, -0.68]] as const) g.box(0.06, 0.62, 0.06, x, F - 0.04, z, C.creme, HOLZ);
  for (const y of [0.26, 0.52]) g.box(0.5, 0.05, 0.04, 1.23, F + y, N + 0.03, C.creme, HOLZ), g.box(0.04, 0.05, 0.6, 1.48, F + y, -0.96, C.creme, HOLZ);
  // Leiter für alle, die noch einmal wollen
  for (const s of [-1, 1]) g.beam([1.2 + s * 0.17, 0, N - 0.01], [1.2 + s * 0.17, F + 0.35, N - 0.01], 0.028, C.rot, HOLZ);
  times(8, (i) => g.beam([1.03, 0.22 + i * 0.25, N - 0.01], [1.37, 0.22 + i * 0.25, N - 0.01], 0.02, C.creme, HOLZ));
}
function hülle(g: Geo): void {
  // Boden mit Trägern, Tafelwand, eigene Rückwand vor der Hauswand
  g.box(X * 2, 0.1, S - N, 0, F - 0.1, (N + S) / 2, C.diele, BRETT);
  for (const x of [-0.6, 0, 0.6]) g.box(0.12, 0.14, S - N + 0.1, x, F - 0.23, (N + S) / 2, C.holzDunkel, HOLZ);
  g.box(X * 2, TOP - F + 0.2, 0.08, 0, F, N + 0.04, 0xe3cfa2, { stuff: 'bretter', snow: 0 });
  g.box(0.05, TOP - F + 0.34, S - N - 0.005, -X + 0.02, F, (N + S) / 2 + 0.0025, 0xeadbb4, { stuff: 'putz', snow: 0 });
  // Brüstung und Sturz unter und über den Scheiben
  const rot = 0xa33a2e, putz = { stuff: 'latten', snow: 0.2 } as const;
  g.box(X * 2 + 0.06, GLAS_Y - F + 0.2, 0.08, 0, F - 0.2, S, rot, putz), g.box(0.08, GLAS_Y - F + 0.2, 1.95, X, F - 0.2, 0.325, rot, putz);
  g.box(X * 2 + 0.08, 0.05, 0.16, 0, GLAS_Y - 0.03, S, C.creme, HOLZ), g.box(0.16, 0.05, 1.96, X, GLAS_Y - 0.03, 0.32, C.creme, HOLZ);
  g.box(X * 2 + 0.06, 0.16, 0.1, 0, TOP - 0.13, S, C.creme, HOLZ), g.box(0.1, 0.16, S - N, X, TOP - 0.13, (N + S) / 2, C.creme, HOLZ);
  for (const z of [-0.64, 0.33]) g.box(0.08, GLAS_H, 0.07, X, GLAS_Y, z, C.creme, HOLZ);
  g.box(0.07, GLAS_H, 0.08, 0, GLAS_Y, S, C.creme, HOLZ), g.box(0.08, TOP - F, 0.08, X, F, N + 0.04, C.creme, HOLZ);
  // Schmale Südwestecke: Anbau steht dort über die Hausecke hinaus
  g.box(0.1, TOP - F + 0.205, 0.11, -X + 0.03, F - 0.005, S, C.creme, HOLZ);
  // Pultdach, fällt nach Osten
  const rz = -0.16, L = X * 2 + 0.36, y = TOP + 0.16;
  g.box(L, 0.08, S - N + 0.26, 0.1, y - 0.04, (N + S) / 2, 0x4a535d, { stuff: 'schiefer', snow: 0, rz });
  g.box(L - 0.12, 0.12, S - N + 0.18, 0.1, y + 0.04, (N + S) / 2, C.schnee, { ...WEISS, rz });
}
/** Innenhaut des Klassenzimmers, auch von fern zu sehen */
function raum(g: Geo): void {
  const m = (N + S) / 2, l = S - N, grün = 0x5b7a68;
  // Dielen, jede anders alt, zwischen Tür und Haken hell gelaufen
  times(13, (i) => { const z = N + 0.1 + (i + 0.5) * ((l - 0.14) / 13); g.box(1.76, 0.012, 0.176, 0, F, z, i < 4 ? 0xb58856 : [0x9a6b41, 0xa3764a, 0x8f633c][i % 3]!, INNEN); });
  g.box(1.76, 0.03, l - 0.1, 0, TOP - 0.035, m, 0xe6d8b4, { stuff: 'latten' });
  const wand = (b: number, farbe: number) => {
    g.box(b, TOP - F - 0.04, 0.01, 0, F, 0.005, farbe, { stuff: 'putz' });
    g.box(b, 0.46, 0.016, 0, F, 0.012, grün, { stuff: 'latten' }), g.box(b, 0.035, 0.04, 0, F + 0.46, 0.018, C.holz, INNEN), g.box(b, 0.07, 0.028, 0, F, 0.017, 0x47604f, INNEN);
  };
  g.at(0, 0, N + 0.081, 0, () => wand(1.76, 0xe8d6a6)), g.at(-X + 0.051, 0, m, Math.PI / 2, () => wand(l - 0.1, 0xeadbb4));
  // Unter den Scheiben
  g.box(1.76, GLAS_Y - F - 0.03, 0.012, 0, F, S - 0.047, grün, { stuff: 'latten' }), g.box(0.012, GLAS_Y - F - 0.03, 1.9, X - 0.047, F, 0.32, grün, { stuff: 'latten' });
}
function tafel(g: Geo): void {
  // Rechnen mit Lebkuchen
  g.box(1.24, 0.72, 0.04, -0.2, F + 0.66, N + 0.11, C.holz, INNEN), g.box(1.16, 0.64, 0.02, -0.2, F + 0.7, N + 0.13, C.tafel, { stuff: 'putz' });
  g.box(1.1, 0.03, 0.09, -0.2, F + 0.63, N + 0.17, C.holz, INNEN);
  g.at(-0.2, F + 1.02, N + 0.144, 0, () => {
    // Halb weggewischt: die Aufgabe von gestern
    fleck(g, 0.5, 0.1, 0.22, 0.24, 0.0005, 0x3f5349, { rz: 0.08 }), fleck(g, 0.34, 0.08, 0.3, 0.17, 0.0017, 0x3a4d44, { rz: -0.1 });
    const herz = (x: number, ganz: boolean) => {
      if (ganz) {
        for (const s of [-1, 1]) punkt(g, 0.075, x + s * 0.052, 0.05, 0.001, 0xb0703a);
        fleck(g, 0.145, 0.145, x, 0.0, 0.002, 0xb0703a, { rz: Math.PI / 4 });
        // Zuckerguss
        for (const s of [-1, 1]) punkt(g, 0.012, x + s * 0.05, 0.06, 0.004, C.weiss);
        punkt(g, 0.016, x, -0.02, 0.004, C.rot);
      } else times(6, (i) => punkt(g, 0.014, x + (streu(i) - 0.5) * 0.18, (streu(i + 9) - 0.6) * 0.12, 0.002, 0xb0703a));
    };
    herz(-0.42, true), herz(-0.12, true), herz(0.36, false);
    fleck(g, 0.09, 0.02, -0.27, 0.02, 0.002, C.weiss), fleck(g, 0.02, 0.09, -0.27, 0.02, 0.003, C.weiss);
    for (const y of [-0.01, 0.05]) fleck(g, 0.1, 0.018, 0.12, y, 0.002, C.weiss);
    fleck(g, 0.9, 0.012, 0, -0.17, 0.002, C.weiss);
  });
  // Kreiden, Schwamm am Band
  times(4, (i) => g.cyl(0.009, 0.009, 0.07, -0.5 + i * 0.11, F + 0.635, N + 0.18, [C.weiss, C.gelb, C.weiss, C.rot][i]!, { rz: Math.PI / 2, ry: streu(i) - 0.5 }, 5));
  g.beam([0.3, F + 0.65, N + 0.2], [0.32, F + 0.5, N + 0.2], 0.004, C.creme), polster(g, 0.12, 0.07, 0.06, 0.32, F + 0.43, N + 0.2, 0xe0b23a, { rz: 0.1 });
  girlande(g, Array.from({ length: 7 }, (_, i): V3 => [-0.82 + i * 0.207, F + 1.43 - Math.sin((i / 6) * Math.PI) * 0.04, N + 0.15]), 0.075, { seed: 81, kugel: 0.28 });
  schleife(g, 0.15, -0.82, F + 1.44, N + 0.2, 0xa8231d), schleife(g, 0.15, 0.42, F + 1.44, N + 0.2, 0xa8231d);
}
function pulte(g: Geo): void {
  SCHUL_FIGUREN.kinder.forEach(([x, , z], i) => {
    const o = z - 0.32, ton = [C.holz, 0xad7a45, 0xb07e4c, 0xa8743f][i]!;
    g.box(0.62, 0.03, 0.26, x, F + 0.4, o, ton, { ...INNEN, rx: 0.1 }), g.box(0.625, 0.035, 0.04, x, F + 0.425, o - 0.13, C.holzDunkel, INNEN), g.box(0.52, 0.016, 0.2, x, F + 0.29, o, C.holzDunkel, INNEN);
    for (const s of [-1, 1]) {
      g.box(0.03, 0.4, 0.2, x + s * 0.27, F, o, C.holzDunkel, INNEN), g.box(0.03, 0.2, 0.18, x + s * 0.24, F, z + 0.02, C.holzDunkel, INNEN);
    }
    g.box(0.56, 0.035, 0.2, x, BANK - 0.035, z + 0.02, ton, INNEN);
    buch(g, x + 0.14, F + 0.31, o + 0.01, [C.rot, C.gruen, C.himmel, C.lila][i]!, 1.4 + streu(i) * 0.4, 0.8);
    // Heft mit Zeilen und Stift, Tintenfass; zwei haben gekleckst
    for (const s of [-1, 1]) g.box(0.1, 0.008, 0.14, x - 0.1 + s * 0.052, F + 0.435, o, C.weiss, { rx: 0.1, rz: s * 0.06 });
    times(4, (k) => g.box(0.07, 0.002, 0.005, x - 0.155, F + 0.448 - k * 0.0022, o - 0.045 + k * 0.026, 0x4a5f8a, { rx: 0.1 }));
    g.box(0.012, 0.014, 0.13, x + 0.05, F + 0.437, o, C.gelb, { ry: 0.4 + streu(i) });
    g.cyl(0.02, 0.026, 0.045, x + 0.22, F + 0.44, o - 0.09, 0x24405e, KAHL, 7);
    if (i % 2) for (const [a, b, r] of [[0.17, 0.02, 0.018], [0.2, 0.05, 0.009]] as const) g.cyl(r, r, 0.003, x + a, F + 0.434 - b * 0.1, o + b, 0x1f2f4a, { rx: 0.1 }, 7);
  });
  // Apfel für die Pause, Papierflieger kurz nach der Landung, zwei misslungene Anfänge
  g.ball(0.04, 0.66, F + 0.47, -0.05, C.rot, KAHL, 8), g.cyl(0.004, 0.004, 0.03, 0.66, F + 0.5, -0.05, C.holzDunkel, KAHL, 4);
  g.at(-0.02, F + 0.045, 0.52, 0.7, () => { for (const s of [-1, 1]) g.box(0.07, 0.003, 0.22, s * 0.032, 0, 0, C.weiss, { rz: s * 0.3, ry: -s * 0.16 }); });
  for (const [x, z] of [[0.02, -0.22], [0.1, 0.3]] as const) g.ball(0.03, x, F + 0.035, z, C.papier, { sy: 0.8 }, 5);
  // Ranzen neben den Bänken
  for (const [x, z, c, a] of [[-0.01, 0.1, C.himmel, 0.2], [-0.02, 0.88, 0x9a5a2e, -0.25], [0.8, 0.5, C.gruen, 1.5]] as const) g.at(x, F + 0.012, z, a, () => {
    polster(g, 0.2, 0.2, 0.1, 0, 0, 0, c), g.box(0.19, 0.12, 0.012, 0, 0.075, 0.054, c, { stuff: 'stoff', rx: -0.08 });
    for (const s of [-1, 1]) g.box(0.018, 0.11, 0.008, s * 0.055, 0.05, 0.062, C.holzDunkel), g.box(0.026, 0.022, 0.01, s * 0.055, 0.055, 0.066, C.messing, METALL);
  });
}
function lehrerpult(g: Geo): void {
  // Zur Seite geschoben, mit Globus: Die Welt ist ein Tisch
  g.at(-0.66, F, -0.86, 0, () => {
    g.box(0.3, 0.46, 0.34, 0, 0, 0, C.holzDunkel, INNEN), g.box(0.34, 0.03, 0.4, 0, 0.46, 0, C.holz, INNEN);
    times(3, (i) => { g.box(0.24, 0.115, 0.014, 0, 0.045 + i * 0.135, 0.172, 0x7d5233, INNEN), g.ball(0.012, 0, 0.1 + i * 0.135, 0.184, C.messing, METALL, 5); });
    gedreht(g, [[0, 0], [0.06, 0], [0.05, 0.02], [0.012, 0.03], [0.01, 0.12], [0, 0.12]], -0.03, 0.49, -0.06, C.messing, METALL);
    g.box(0.24, 0.03, 0.17, -0.03, 0.61, -0.06, C.gruen, { rz: 0.2 }), g.box(0.1, 0.034, 0.08, -0.01, 0.612, -0.04, C.himmel, { rz: 0.2 });
    for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(0.012, 0.05, 0.012, -0.03 + s * 0.1, 0.565 + s * 0.02, -0.06 + t * 0.07, C.holzDunkel, { rz: 0.2 });
    buch(g, 0.04, 0.49, 0.1, C.rot, 0.3, 0.9), buch(g, 0.04, 0.526, 0.1, 0x35506b, 0.05, 0.8);
  });
}
/** Wand gegenüber den Fenstern: Mäntel, Mützen, Stiefel, darüber Bilder an der Leine */
function garderobe(g: Geo): void {
  g.box(0.025, 0.06, 1.5, -X + 0.075, F + 0.98, 0.45, C.holz, INNEN);
  times(6, (i) => {
    const z = -0.18 + i * 0.25, x = -X + 0.13, c = [C.rot, C.himmel, C.gelb, C.gruen, C.lila, C.orange][i]!, m = [C.creme, C.gelb, C.rot][i % 3]!, o = { stuff: 'stoff' } as const;
    g.beam([-X + 0.08, F + 1.0, z], [x + 0.03, F + 1.02, z], 0.008, C.messing);
    if (i !== 3) {
      gedreht(g, [[0.03, 0.45], [0.062, 0.42], [0.08, 0.32], [0.078, 0.2], [0.105, 0], [0, 0.02]], x, F + 0.5, z, c, { ...o, sx: 0.62, rx: (streu(i) - 0.5) * 0.1 });
      for (const s of [-1, 1]) g.cyl(0.024, 0.03, 0.29, x + 0.005, F + 0.6, z + s * 0.085, c, { ...o, rx: -s * 0.13 }, 6), g.ball(0.024, x + 0.005, F + 0.585, z + s * 0.108, m, o, 5);
      times(3, (k) => g.ball(0.009, x + 0.055, F + 0.64 + k * 0.08, z, C.messing, KAHL, 4));
      if (i % 2 === 0) g.box(0.02, 0.34, 0.045, x + 0.055, F + 0.6, z + 0.04, m, { ...o, rx: 0.06 }), g.cyl(0.045, 0.05, 0.04, x, F + 0.9, z, m, o, 7);
      // Mütze mit Bommel
      gedreht(g, [[0.066, 0], [0.07, 0.025], [0.062, 0.03], [0.055, 0.075], [0.025, 0.105], [0, 0.11]], x + 0.01, F + 0.97, z, i % 2 ? c : m, o), g.ball(0.024, x + 0.01, F + 1.09, z, i % 2 ? m : C.weiss, o, 5);
    } else for (const s of [-1, 1]) g.beam([x, F + 1.02, z], [x, F + 0.72, z + s * 0.05], 0.005, C.rot), g.ball(0.032, x, F + 0.69, z + s * 0.05, c, { ...o, sy: 1.4, sx: 0.6 }, 6);
    // Stiefel auf der Matte. Einer fehlt.
    if (i !== 3) for (const s of [-1, 1]) if (i !== 4 || s < 0) {
      const a = (streu(i * 3 + s) - 0.5) * 0.5, q = z + s * 0.042, b = [0x3a2c26, C.rot, 0x35506b][i % 3]!;
      g.cyl(0.03, 0.028, 0.1, x + 0.01, F + 0.03, q, b, KAHL, 6), g.ball(0.034, x + 0.035, F + 0.045, q, b, { sx: 1.6, sy: 0.75, ry: a }, 6);
    }
  });
  g.box(0.24, 0.012, 1.5, -X + 0.19, F + 0.012, 0.45, 0x5a4a3c, { stuff: 'stoff' });
  // Schmelzwasser und nasse Tritte von der Tür her
  times(3, (i) => g.cyl(0.07 + streu(i) * 0.04, 0.09 + streu(i) * 0.04, 0.003, -0.55 + streu(i + 4) * 0.06, F + 0.012, 0.05 + i * 0.42, 0x6a4a30, { sx: 0.7 }, 9));
  times(8, (i) => g.ball(0.035, 0.72 - i * 0.16, F + 0.012, -0.72 + i * 0.085 + (i % 2 ? 0.05 : -0.05), 0x7a5636, { sy: 0.06, sx: 1.7 }, 6));
  // Bilder an der Leine
  g.beam([-X + 0.075, F + 1.6, -0.3], [-X + 0.075, F + 1.57, 0.45], 0.004, C.creme), g.beam([-X + 0.075, F + 1.57, 0.45], [-X + 0.075, F + 1.6, 1.2], 0.004, C.creme);
  times(6, (i) => g.at(-X + 0.08, F + 1.36, -0.17 + i * 0.25, Math.PI / 2, () => {
    g.box(0.19, 0.23, 0.004, 0, 0, 0, [C.weiss, 0xcfe0e6, C.papier][i % 3]!, { rz: (streu(i + 20) - 0.5) * 0.14 });
    g.at(0, 0.11, 0.004, 0, () => wunsch(g, (i * 3 + 1) % 4, 0.15)), g.box(0.014, 0.04, 0.014, 0, 0.21, 0.004, C.holz);
  }));
}
/** Bastelarbeiten im Fenster: Sterne, Schneeflocken, eine sehr lange Kette */
function basteln(g: Geo): void {
  const reihe = (n: number, breit: number, saat: number) => {
    times(n, (i) => {
      const x = ((i + 0.5) / n - 0.5) * breit, y = GLAS_Y + GLAS_H - 0.27 - streu(i + n) * 0.22, r = 0.085 + streu(i + saat) * 0.03, a = i * 0.3;
      g.beam([x, y + r * 0.8, 0], [x, GLAS_Y + GLAS_H, 0], 0.003, C.weiss);
      if ((i + saat) % 2) return papierstern(g, r * 1.15, x, y, 0, [C.gelb, C.rot, 0xe9b85a][i % 3]!, a);
      times(6, (k) => {
        const w = (k * Math.PI) / 3 + a, c = Math.cos(w), s = Math.sin(w);
        g.box(r, 0.013, 0.004, x + c * r * 0.5, y + s * r * 0.5 - 0.0065, 0, C.weiss, { rz: w });
        for (const q of [-1, 1]) g.box(r * 0.42, 0.01, 0.0036, x + c * r * 0.72 - s * q * r * 0.13, y + s * r * 0.72 + c * q * r * 0.13 - 0.005, 0, C.weiss, { rz: w + q * 0.85 });
      });
    });
    // Die Kette hängt in Bögen unter dem Sturz
    const m = Math.round(breit / 0.066);
    times(m, (i) => { const t = (i + 0.5) / m; glied(g, 0.038, (t - 0.5) * breit, GLAS_Y + GLAS_H - 0.05 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.1, -0.03, [C.rot, C.gelb, C.gruen, C.himmel, C.weiss][i % 5]!, { rx: (i % 2) * 1.57, rz: Math.cos(t * Math.PI * 3) * (Math.sin(t * Math.PI * 3) > 0 ? -0.45 : 0.45) }); });
  };
  g.at(0, 0, S - 0.09, 0, () => reihe(5, 1.6, 0)), g.at(X - 0.09, 0, 0.32, Math.PI / 2, () => reihe(6, 1.8, 1));
}
/** Tür, Lampen, Kranz */
function einbauten(g: Geo): void {
  // Die Tür zum Lineal steht seit Schulbeginn offen, ganz an die Wand geklappt
  g.at(0.64, F + 0.012, N + 0.17, 0, () => {
    g.box(0.42, 1.48, 0.035, 0, 0, 0, C.himmel, { stuff: 'holz' });
    for (const [y, h, c] of [[0.1, 0.56, 0x356aa5], [0.84, 0.5, 0xbfd3dc]] as const) g.box(0.28, h, 0.01, 0, y, 0.018, c);
    g.box(0.02, 0.5, 0.014, 0, 0.84, 0.022, C.himmel), g.ball(0.026, -0.17, 0.74, 0.045, C.messing, METALL, 7);
    kranz(g, 0.085, 0, 1.2, 0.05, { seed: 83, dicke: 0.045 });
  });
  for (const [x, y, z] of LAMPEN) lampe(g, x, y - 0.13, z, TOP, C.gruen);
  // Adventskranz unter der Decke
  g.at(...KRANZ, 0, () => {
    kranz(g, 0.19, 0, 0, 0, { seed: 82, liegend: true, dicke: 0.075 });
    times(4, (i) => { const a = i * (Math.PI / 2) + 0.5, x = Math.cos(a) * 0.19, z = Math.sin(a) * 0.19; kerze(g, x, 0.03, z, 0.13 - i * 0.018, { r: 0.019, color: 0xa8231d }), g.beam([x * 1.1, 0, z * 1.1], [0, TOP - KRANZ[1] - 0.03, 0], 0.005, 0xa8231d); });
  });
}
/** Teile des Raums; sie gehören unter `Site.interior(SCHUL_RAUM)`. */
export const klasseInnen = { fest: raum, nah: [(g: Geo): void => (tafel(g), pulte(g), lehrerpult(g), einbauten(g)), (g: Geo): void => (garderobe(g), basteln(g))], bewegt: [] } as const;
/** Unter dem Anbau: Ecke des Hausmeisters und Fahrradständer */
function unten(g: Geo): void {
  // Regal mit eingezogenen Schneebällen, nach Größe sortiert
  g.at(-X + 0.06, 0, -0.35, Math.PI / 2, () => {
    for (const s of [-1, 1]) g.box(0.05, 1.42, 0.3, s * 0.66, 0, 0.16, C.holzDunkel, HOLZ);
    times(3, (j) => {
      g.box(1.32, 0.04, 0.285, 0, 0.36 + j * 0.42, 0.1575, C.holz, HOLZ);
      const n = [4, 6, 8][j]!, r = [0.14, 0.095, 0.065][j]!;
      times(n, (i) => {
        if (j === 2 && i === 5) return;
        const x = ((i + 0.5) / n - 0.5) * 1.24;
        g.ball(r, x, 0.4 + j * 0.42 + r * 0.95, 0.16, C.schnee, WEISS, [10, 8, 7][j]!), g.box(0.07, 0.05, 0.008, x, 0.37 + j * 0.42 - 0.01, 0.315, C.papier, KAHL);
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
    hülle(g), lineal(g, false), podest(g);
    stift(g, X + 0.1, S + 0.06, 4.24, C.rot, true), stift(g, X + 0.04, N + 0.02, 4.24, C.gruen, true), stift(g, -X + 0.13, S + 0.06, F - 0.1, C.himmel, false), stift(g, -X + 0.13, N - 0.02, F - 0.1, C.lila, false);
    // Arm der Glocke
    g.beam([X + 0.1, 3.72, S + 0.06], [X + 0.52, 3.72, S + 0.06], 0.025, C.eisen, METALL), g.beam([X + 0.18, 3.4, S + 0.06], [X + 0.45, 3.72, S + 0.06], 0.018, C.eisen, METALL);
  },
  detail: (g) => (lineal(g, true), unten(g)),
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
