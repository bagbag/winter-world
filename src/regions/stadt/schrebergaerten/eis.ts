import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { AREA, LACK, C, D, DRY, GATE, stab, around, becher, cut, frame, gatePose, haengelampe, hexa, hocker, icicles, kompost, kompostNah, lathe, line, many, nummer, posts, rect, regal, rohbau, roofPlate, schneehaufen, seeded, sheet, tone, tonne, tonneNah, tritte, times, HOLZ, STOFF, METALL, PAPIER, decke, innenrahmen, type Model, type Part, type Pose, type Raum, type Rohbau, type V3, type Zeit } from './kit.ts';
import { eis } from './eisspiel.ts';

/*
 * Garten 4, Eisskulpturen. Zaun aus Eisstielen. Schwan (−1,15 | 0,9), Elefant im Block (1,35 | 1,45), Thron links hinten.
 * Der Elefant ist noch drin, Rüssel und ein Ohr schauen schon heraus. Was er auf einen Tipp hin tut, steht in eisspiel.ts. Laube rechts hinten mit Pultdach zum Zuschauen.
 */
const HX = 1.6, HZ = -1.95, HW = 2.3, HD = 1.95;
const EIS = { snow: 0.12, glow: 0.07 } as const, KLAR = 0xc2e4f0, TIEF = 0x93cbe2, HELL = 0xe6f6fb;
/** Röhre mit wechselndem Radius durch Punkte */
function rohr(g: Geo, p: readonly (readonly [x: number, y: number, z: number, r: number])[], color: number, seg = 7): void {
  sheet(g, seg, p.length - 1, (u, v) => {
    const i = Math.round(v * (p.length - 1)), q = p[i]!, a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!;
    // Alle Kurven liegen in einer Ebene x = const, der Querschnitt braucht nur eine Neigung
    const dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz) || 1, t = u * TAU;
    return [q[0] + Math.cos(t) * q[3], q[1] + (Math.sin(t) * q[3] * dz) / l, q[2] - (Math.sin(t) * q[3] * dy) / l];
  }, color, EIS);
}
const kerze = (g: Geo, x: number, y: number, z: number, h: number, c: number): void => { g.cyl(0.13, 0.15, h, x, y, z, KLAR, { snow: 0.1, glow: 0.5 }, 8); g.ball(0.055, x, y + h * 0.55, z + 0.115, c, { snow: 0, glow: 2.6, sy: 1.5 }, 6); };

/* ---------------------------------------------------------------- Innen */
const LAUBE: Rohbau = { w: HW, d: HD, color: 0xc9dbe0, inner: 0xb9cbd0, seed: 71, side: (z) => 2.06 + (z / HD) * 0.62, back: [rect(-0.7, 0.7, 0.95, 1.42)], backCuts: [-0.7, 0.7], left: [rect(-0.35, 0.45, 0.9, 1.6)], sideCuts: [-0.35, 0.45] };
function innenhaut(g: Geo): void {
  rohbau(g, LAUBE, 'innen');
  decke(g, [-HW / 2 + 0.03, HW / 2 - 0.03], [-HD / 2 + 0.03, HD / 2], (_, z) => 1.606 + (z + HD / 2 + 0.25) * (0.84 / (HD + 0.6)), 0xa9b9bd);
  for (const x of [-0.35, 0.35]) innenrahmen(g, x, 0.95, -HD / 2, 1, 0.7, 0.47, 0x3f6d94);
}
function einrichtung(g: Geo): void {
  const b = -HD / 2 + 0.03;
  haengelampe(g, 0, 2.05, 0.1, 0.32, 0x3f6d94);
  // Werkbank mit Sägen und Eisen, darüber der Plan in vier Schritten
  g.box(1.5, 0.06, 0.5, -0.25, 0.8, -0.68, C.hell, HOLZ); for (const x of [-0.92, 0.42]) g.box(0.08, 0.64, 0.4, x, 0.17, -0.68, C.dunkel, HOLZ);
  times(5, (i) => { g.box(0.025, 0.2, 0.012, -0.85 + i * 0.13, 0.865, -0.55, C.stahl, { ...METALL, rx: -1.4 }); g.box(0.035, 0.12, 0.03, -0.85 + i * 0.13, 0.87, -0.43, [C.rot, C.senf, C.grün][i % 3]!, { ...LACK, rx: -1.45 }); });
  g.box(0.24, 0.24, 0.24, 0.2, 0.86, -0.72, TIEF, EIS); becher(g, -0.08, 0.86, -0.55, C.rot);
  times(4, (i) => { g.box(0.27, 0.24, 0.012, -0.86 + i * 0.31, 1.5, b + 0.01, C.papier, PAPIER); const x = -0.86 + i * 0.31, y = 1.62; if (i === 0) g.box(0.13, 0.11, 0.01, x, y - 0.055, b + 0.02, KLAR, DRY); else if (i < 3) { g.box(0.13, 0.11, 0.01, x, y - 0.055, b + 0.02, KLAR, DRY); line(g, [[x + 0.05, y + 0.02, b + 0.03], [x + 0.1, y - 0.01, b + 0.03], [x + 0.1, y - 0.06, b + 0.03]], 0.012, TIEF, DRY); if (i === 2) g.ball(0.035, x + 0.02, y + 0.01, b + 0.025, HELL, { snow: 0, sz: 0.2 }, 7); } else { g.ball(0.065, x - 0.01, y, b + 0.02, TIEF, { snow: 0, sz: 0.12, sx: 1.2 }, 8); g.ball(0.04, x + 0.07, y + 0.03, b + 0.022, TIEF, { snow: 0, sz: 0.2 }, 7); for (const s of [-1, 1]) g.box(0.025, 0.06, 0.01, x - 0.01 + s * 0.04, y - 0.1, b + 0.02, TIEF, DRY); stern(g, x + 0.09, y + 0.09, b + 0.022); } });
  // Bogensäge und Zange an der linken Wand
  g.at(-HW / 2 + 0.05, 1.0, -0.65, Math.PI / 2, () => { line(g, [[-0.25, 0.02, 0], [-0.2, 0.24, 0], [0.2, 0.24, 0], [0.25, 0.02, 0]], 0.018, C.rot, DRY); g.box(0.5, 0.03, 0.006, 0, 0, 0, C.stahl, METALL); });
  regal(g, 0.78, 1.0, -0.72, 0.5, 0.34); g.box(0.3, 0.36, 0.28, 0.78, 0.17, -0.7, 0x27405c, METALL); g.box(0.2, 0.2, 0.01, 0.78, 0.25, -0.555, 0xff7a3a, { snow: 0, glow: 2.4 }); g.cyl(0.045, 0.045, 1.3, 0.92, 0.5, -0.78, C.eisen, METALL, 7);
  times(3, (i) => g.cyl(0.05, 0.055, 0.06, 0.65 + i * 0.13, 1.035, -0.68, HELL, EIS, 6));
  hocker(g, 0.35, 0.05, 0.17, 0x3f6d94);
  for (const s of [-1, 1]) g.box(0.12, 0.05, 0.26, 0.72 + s * 0.09, 0.17, 0.55, C.senf, STOFF);
}
export const eislaube: Raum = {
  at: [HX, 0, HZ],
  plan: {
    box: { x0: -HW / 2 + 0.02, x1: HW / 2 - 0.02, y0: 0.16, y1: 2.36, z0: -HD / 2 + 0.02, z1: HD / 2 },
    lights: [
      { kind: 'fenster', at: [0, 1.2, HD / 2], size: [2.1, 1.9], ry: Math.PI }, { kind: 'fenster', at: [0, 1.18, -HD / 2 + 0.03], size: [1.4, 0.47] },
      { kind: 'fenster', at: [-HW / 2 + 0.03, 1.25, 0.05], size: [0.8, 0.7], ry: Math.PI / 2 },
      // Das Öfchen brennt immer, sonst friert der Tee ein.
      { kind: 'lampe', at: [0, 1.63, 0.1] }, { kind: 'ofen', at: [0.78, 0.36, -0.46], power: 0.4 },
    ],
  },
  fest: innenhaut, nah: einrichtung,
};

/** Der Elefant, Fuß auf der Palette. Alle Teile rechnen von seinem Fußpunkt aus. */
const EX = 1.35, EZ = 1.5, ERY = -0.35;
/** Rüssel in drei Gliedern: Gelenk am Anfang, dort und in der Mitte und am Ende Höhe, Tiefe, Halbmesser */
const RUESSEL: readonly (readonly (readonly [y: number, z: number, r: number])[])[] = [[[1.25, 0.3, 0.27], [1.1, 0.56, 0.22], [0.82, 0.72, 0.17]], [[0.82, 0.72, 0.17], [0.52, 0.76, 0.14], [0.32, 0.88, 0.12]], [[0.32, 0.88, 0.12], [0.32, 1.04, 0.11], [0.42, 1.12, 0.1]]];
const glied = (i: number) => (g: Geo): void => {
  const p = RUESSEL[i]!, [y0, z0, r0] = p[0]!;
  g.at(0, -y0, -z0, 0, () => {
    rohr(g, p.map(([y, z, r]) => [0, y, z, r] as const), HELL, 8);
    // Das Knie steckt in Ruhe im Rohr.
    if (i) g.ball(r0 * 0.96, 0, y0, z0, HELL, EIS, 7);
    if (i < 2) times(5, (k) => { if (k < 2 === (i === 0)) reifen(g, 0.32 - k * 0.05, k); });
  });
};
const ohr = (s: 1 | -1) => (g: Geo): void => sheet(g, 6, 2, (u, v) => { const w = s < 0 ? u : 1 - u, a = -1.9 + w * 3.5, q = 0.46 * v; return [s * (Math.max(0, Math.cos(a)) * q * 0.4 + q * 0.25 * v), Math.sin(a) * q, Math.cos(a) * q * 0.55 + v * 0.1]; }, HELL, EIS);
const elefant: readonly Part[] = [
  { name: 'elefant', at: [EX, 0, EZ], draw: (g) => { for (const s of [-1, 1]) g.cone(0.06, 0.4, s * 0.24, 0.62, 0.62, HELL, { ...EIS, rx: 2.2 }, 6); } },
  { name: 'hülle', parent: 'elefant', at: [0, 0, 0], draw: (g) => {
    hexa(g, [[-0.72, 0.1, 0.52], [0.72, 0.1, 0.5], [0.7, 1.62, 0.34], [-0.6, 1.72, 0.3], [-0.74, 0.1, -0.6], [0.74, 0.1, -0.6], [0.74, 1.66, -0.6], [-0.72, 1.74, -0.6]], KLAR, EIS);
    // Bauanleitung in Kreide auf dem Eis, der Meißel steckt noch
    line(g, [[0.755, 0.2, -0.45], [0.75, 0.95, -0.42], [0.74, 1.3, -0.2], [0.735, 1.38, 0.1], [0.74, 1.05, 0.3], [0.75, 0.2, 0.32]], 0.012, 0x3f6d94, DRY);
    line(g, [[0.755, 0.2, -0.2], [0.75, 0.55, -0.18], [0.75, 0.55, 0.08], [0.755, 0.2, 0.1]], 0.012, 0x3f6d94, DRY);
    stab(g, [-0.3, 1.66, -0.1], [-0.38, 1.98, -0.16], 0.025, C.stahl, DRY); g.cyl(0.05, 0.05, 0.1, -0.385, 1.96, -0.165, C.rot, DRY, 7);
  } },
  // Steckt in Ruhe unsichtbar im Block: Kopf, Bauch und die Unterhose
  { name: 'leib', parent: 'elefant', at: [0, 0, 0], draw: (g) => {
    g.ball(0.45, 0, 1.2, 0.03, HELL, EIS, 10); g.ball(0.44, 0, 0.72, -0.1, HELL, EIS, 10);
    lathe(g, [[0.3, 0.34], [0.42, 0.44], [0.475, 0.58], [0.48, 0.74], [0.45, 0.78]], 0, 0, -0.1, C.rot, DRY, 14);
    g.cyl(0.485, 0.485, 0.05, 0, 0.735, -0.1, C.creme, DRY, 14);
    times(13, (i) => { const a = (i - 6) * 0.42, y = i % 2 ? 0.52 : 0.64, q = i % 2 ? 0.45 : 0.478; g.ball(0.052, Math.sin(a) * q, y, -0.1 + Math.cos(a) * q, 0xffffff, { snow: 0, ry: a, sz: 0.3 }, 6); });
  } },
  ...([-1, 1] as const).map((s, i): Part => ({ name: 'bein' + i, parent: 'elefant', at: [s * 0.27, 0.1, 0.02], draw: (g) => {
    g.cyl(0.17, 0.2, 0.5, 0, 0, 0, HELL, EIS, 9); for (const k of [-1, 0, 1]) g.ball(0.055, k * 0.1, 0.045, 0.165 - Math.abs(k) * 0.035, C.eis, DRY, 5);
  } })),
  { name: 'augen', parent: 'elefant', at: [0, 1.36, 0.41], draw: (g) => { for (const s of [-1, 1]) { g.ball(0.05, s * 0.25, 0, 0, 0x27405c, DRY, 7); g.ball(0.018, s * 0.25 + 0.015, 0.02, 0.045, 0xffffff, { snow: 0, glow: 0.5 }, 5); } } },
  { name: 'ohr0', parent: 'elefant', at: [-0.62, 1.2, 0.36], draw: ohr(-1) }, { name: 'ohr1', parent: 'elefant', at: [0.42, 1.2, 0.3], draw: ohr(1) },
  ...RUESSEL.map((p, i): Part => { const v = i ? RUESSEL[i - 1]![0]! : [0, 0]; return { name: 'rüssel' + i, parent: i ? 'rüssel' + (i - 1) : 'elefant', at: [0, p[0]![0] - v[0]!, p[0]![1] - v[1]!], draw: glied(i) }; }),
];
/** Kopf des kleinen Pinguins, dem der Schnee gilt */
const PINGU: V3 = [-0.25, 0.15, 2.75];
export const eisgarten: Model<Zeit> = {
  name: 'eisgarten',
  area: { ...AREA, top: 3.1 },
  base: (g) => {
    // Eisstiele, oben rund, manche mit Farbresten
    around(0.29, (x, z, ry, _, i) => g.at(x, 0, z, ry, () => cut(g, [[-0.085, 0], [0.085, 0], [0.085, 0.66], [0.045, 0.745], [-0.045, 0.745], [-0.085, 0.66]], 0.03, 0, (i * 7) % 3 * 0.025, 0.02, tone(0xe3c08d, 0.9 + ((i * 5) % 4) * 0.05), DRY)));
    around(1.5, (x, z, ry, l) => g.at(x, 0, z, ry, () => g.box(l, 0.05, 0.03, 0, 0.36, -0.01, 0xcfa56e, { snow: 0.6 })));
    for (const [x, z] of posts) { g.box(0.2, 0.905, 0.2, x, -0.005, z, KLAR, EIS); g.cone(0.15, 0.2, x, 0.9, z, HELL, EIS, 4); }
    g.at(HX, 0, HZ, 0, () => {
      rohbau(g, LAUBE, 'außen');
      const x = HW / 2 + 0.2;
      roofPlate(g, [[-x, 2.52, HD / 2 + 0.35], [x, 2.52, HD / 2 + 0.35], [x, 1.68, -HD / 2 - 0.25], [-x, 1.68, -HD / 2 - 0.25]], 0x3f6d94, 0.14);
    });
    // Schwan auf Sockel
    g.at(-1.15, 0, 0.9, 0.5, () => {
      g.cyl(0.72, 0.8, 0.26, 0, 0, 0, TIEF, EIS, 10);
      g.ball(0.5, 0, 0.58, -0.05, KLAR, { ...EIS, sz: 1.5, sy: 0.72 }, 12);
      rohr(g, [[0, 0.55, 0.5, 0.2], [0, 0.85, 0.72, 0.15], [0, 1.2, 0.7, 0.115], [0, 1.5, 0.5, 0.1], [0, 1.74, 0.46, 0.095], [0, 1.88, 0.6, 0.1], [0, 1.87, 0.75, 0.12], [0, 1.8, 0.88, 0.08], [0, 1.72, 1.02, 0.015]], KLAR);
      for (const s of [-1, 1]) times(3, (k) => sheet(g, 5, 2, (u, v) => { const w = (v - 0.5) * (0.42 - k * 0.05) * (1 - u * 0.75); return [s * (0.38 + k * 0.05 + 0.16 * Math.sin(u * 2.4)), 0.62 + u * (0.95 - k * 0.18) + w * 0.4, 0.28 - u * 0.95 - k * 0.12 + w]; }, [HELL, KLAR, TIEF][k]!, EIS));
      g.cone(0.22, 0.55, 0, 0.55, -0.88, HELL, { ...EIS, rx: -0.9 }, 5);
    });
    // Der Block, aus dem ein Elefant werden will, ist beweglich. Hier steht nur seine Palette.
    g.at(EX, 0, EZ, ERY, () => g.box(1.7, 0.1, 1.4, 0, 0, 0, C.holz));
    // Thron
    g.at(-2.3, 0, -1.0, 0.45, () => { g.box(0.7, 0.36, 0.6, 0, 0, 0, KLAR, EIS); g.box(0.7, 0.8, 0.14, 0, 0.36, -0.25, KLAR, EIS); for (const s of [-1, 1]) { g.box(0.13, 0.22, 0.46, s * 0.29, 0.36, 0.05, HELL, EIS); g.cone(0.09, 0.24, s * 0.28, 1.16, -0.25, HELL, EIS, 5); } g.cone(0.12, 0.4, 0, 1.16, -0.25, HELL, EIS, 5); });
    // Rohblöcke im Vorrat
    times(5, (i) => g.box(0.46, 0.3, 0.42, 2.55 - (i % 2) * 0.03, Math.floor(i / 2) * 0.31, i === 4 ? -0.1 : 0.12 - (i % 2) * 0.46, i % 2 ? KLAR : TIEF, { ...EIS, ry: i * 0.04 }));
    tonne(g, 0.2, -2.5, 0x6d8fa3, false);
    kompost(g, -2.35, -2.75, 0, C.latte);
  },
  detail: (g) => {
    const r = seeded(73);
    nummer(g, 4, 0.8, 0.55, -D / 2 - 0.06, Math.PI);
    tritte(g, [[0, -3.1], [-0.2, -2.5], [-0.35, -1.85], [-0.2, -1.2], [0.2, -0.6], [0.8, -0.55]], 72);
    tonneNah(g, 0.2, -2.5, 74); kompostNah(g, -2.35, -2.75, 0, 75);
    // Farbreste an den Stielen: Erdbeere, Waldmeister, Zitrone
    around(0.29, (x, z, ry, _, i) => { if (i % 3 === 0) g.at(x, 0, z, ry, () => cut(g, [[-0.093, 0.5 - (i % 4) * 0.03], [0.093, 0.54], [0.093, 0.664], [0.05, 0.757], [-0.05, 0.757], [-0.093, 0.664]], 0.036, 0, (i * 7) % 3 * 0.025, 0.02, [0xd8606e, 0x7dbb6a, 0xf0c850, 0x8a5a9a][(i / 3) % 4]!, DRY)); });
    // Schwan: Auge, Schnabel, Federkanten, Preisband
    g.at(-1.15, 0, 0.9, 0.5, () => {
      for (const s of [-1, 1]) g.ball(0.022, s * 0.1, 1.92, 0.76, 0x27405c, DRY, 6);
      g.cone(0.075, 0.24, 0, 1.68, 0.96, 0xf0a93a, { snow: 0, glow: 0.2, rx: 2.0 }, 7);
      times(18, (i) => { const a = (i / 18) * TAU; g.box(0.07, 0.2, 0.03, Math.sin(a) * 0.76, 0.03, Math.cos(a) * 0.76, HELL, { ...EIS, ry: a }); });
      lathe(g, [[0.17, 0], [0.2, 0.05], [0.16, 0.1]], 0, 0.84, 0.72, C.rot, { snow: 0, rx: 0.1 }, 10);
      g.cyl(0.11, 0.11, 0.03, 0, 0.72, 0.93, C.messing, { snow: 0, rx: Math.PI / 2, glow: 0.3 }, 12);
      g.cyl(0.075, 0.075, 0.034, 0, 0.72, 0.945, C.creme, { snow: 0, rx: Math.PI / 2 }, 12);
    });
    // Splitter rund um den Elefanten
    g.at(EX, 0, EZ, ERY, () => times(26, () => { const a = r() * TAU, q = 0.75 + r() * 0.45; g.box(0.05 + r() * 0.07, 0.03 + r() * 0.05, 0.05, Math.cos(a) * q, 0.02, 0.2 + Math.sin(a) * q * 0.8, HELL, { snow: 0, glow: 0.25, ry: r() * 3, rz: r() }); }));
    // Schlitten mit dem nächsten Block, Säge lehnt daran
    g.at(0.15, 0, 0.35, 0.8, () => { for (const s of [-1, 1]) { line(g, [[s * 0.2, 0.05, -0.5], [s * 0.2, 0.05, 0.42], [s * 0.2, 0.2, 0.6]], 0.026, C.rot); } times(4, (i) => g.box(0.46, 0.03, 0.12, 0, 0.13, -0.38 + i * 0.22, C.hell)); g.box(0.36, 0.28, 0.4, 0, 0.16, -0.05, TIEF, EIS); line(g, [[0, 0.18, 0.6], [0.1, 0.05, 0.85], [0.3, 0.03, 0.95]], 0.012, C.stroh, DRY); });
    // Decke und Kissen auf dem Thron, sonst sitzt da keiner
    g.at(-2.3, 0, -1.0, 0.45, () => { g.box(0.42, 0.06, 0.4, 0, 0.36, 0.06, 0xb0574a, DRY); g.box(0.42, 0.3, 0.03, 0, 0.12, 0.31, 0xb0574a, DRY); times(3, (i) => g.box(0.425, 0.03, 0.034, 0, 0.16 + i * 0.09, 0.315, C.creme, DRY)); });
    kerze(g, -2.5, 0, 2.95, 0.42, 0xff9a5a); kerze(g, -2.15, 0, 3.05, 0.28, 0x7ad0ff); kerze(g, 0.45, 0, 2.95, 0.36, 0xc58aff); kerze(g, -0.75, 0, -3.1, 0.4, 0xffb765); kerze(g, 0.62, 0, 2.85, 0.24, 0xff9a5a);
    schneehaufen(g, -0.25, 2.75, 0.4, 0.2);
    // Kleiner Pinguin aus Eis, der erste Versuch
    g.at(...PINGU, 0.2, () => { g.ball(0.15, 0, 0.2, 0, KLAR, { ...EIS, sy: 1.45 }, 9); g.ball(0.1, 0, 0.47, 0.01, KLAR, EIS, 8); g.cone(0.03, 0.09, 0, 0.42, 0.12, 0xf0a93a, { snow: 0, rx: Math.PI / 2 }, 5); for (const s of [-1, 1]) { g.ball(0.014, s * 0.04, 0.5, 0.09, 0x27405c, DRY, 5); g.box(0.03, 0.22, 0.09, s * 0.15, 0.12, 0, HELL, { ...EIS, rz: s * 0.4 }); } });
    g.at(HX, 0, HZ, 0, () => {
      frame(g, -0.35, 0.95, -HD / 2, 0.7, 0.47, 0x3f6d94); frame(g, 0.35, 0.95, -HD / 2, 0.7, 0.47, 0x3f6d94);
      icicles(g, [-1.3, 2.44, HD / 2 + 0.33], [1.3, 2.44, HD / 2 + 0.33], 19, 76, 0.42);
    });
  },
  parts: [...elefant, { name: 'haube', at: [PINGU[0], PINGU[1] + 0.52, PINGU[2]], draw: (g) => { g.ball(0.14, 0, 0.03, -0.02, C.schnee, DRY, 9); g.ball(0.1, 0.02, 0.14, -0.02, C.schnee, DRY, 8); g.ball(0.2, 0, -0.3, -0.06, C.schnee, { snow: 0, sy: 0.7 }, 9); } }, { name: 'pforte', at: [-GATE + 0.1, 0, -D / 2], draw: (g) => {
    times(4, (i) => cut(g, [[-0.085, 0.05], [0.085, 0.05], [0.085, 0.6], [0.055, 0.67], [0, 0.695], [-0.055, 0.67], [-0.085, 0.6]], 0.03, 0.12 + i * 0.26, 0, 0, [0xe3c08d, 0xd6b07a][i % 2]!, DRY));
    g.box(1.0, 0.05, 0.03, 0.52, 0.18, 0.03, 0xcfa56e, DRY); g.box(1.0, 0.05, 0.03, 0.52, 0.46, 0.03, 0xcfa56e, DRY);
  } }],
  pose: (t) => {
    const e = eis(t.folge ?? [], t.time, t.ruhig), beine = e.nackt || e.hub > 0, out: Record<string, Pose> = {
      pforte: gatePose(t, 1.1), haube: { show: e.haube > 0, y: -0.1 * (1 - e.haube), sx: 0.5 + 0.5 * e.haube, sy: e.haube, sz: 0.5 + 0.5 * e.haube },
      elefant: { y: e.hub, ry: ERY + e.dreh, rx: e.nickt, rz: e.wiegt, sx: e.dick, sy: 1 + (e.dick - 1) * 0.6, sz: e.dick }, 'hülle': { y: e.flug, rz: e.schlingert, rx: e.schlingert * 0.6 }, leib: { show: e.nackt },
      augen: { sy: e.augen, sx: e.augen > 1 ? 1 + (e.augen - 1) * 0.3 : 1 }, // Im Block schauen die Ohren seitlich heraus, ohne ihn sitzen sie am Kopf.
      ohr0: e.nackt ? { x: 0.22, z: -0.3, ry: -e.ohr } : { ry: e.ohr }, ohr1: { show: e.nackt, z: -0.24, ry: e.ohr },
    };
    for (const i of [0, 1] as const) out['bein' + i] = { show: beine, y: e['füße'][i] - e.hub };
    for (const i of [0, 1, 2] as const) out['rüssel' + i] = { rx: e['rüssel'][i], ry: i ? 0 : e.zielt, sx: e.beule[i] / (i ? e.beule[i - 1]! : 1) };
    return out;
  },
  lamps: [{ x: HX, y: 1.8, z: HZ + 2, r: 2.4, color: 0xffc27a, power: 0.5 }, { x: -1.15, y: 0.4, z: 1.0, r: 2.1, color: 0x7ac8ff, power: 0.75 }, { x: 1.3, y: 0.4, z: 1.9, r: 2, color: 0xb59aff, power: 0.7 }],
  windows: [],
  signs: [{ text: 'ELEFANT\n(ist noch drin)', w: 1.2, h: 0.44, at: [1.45, 0.52, D / 2 + 0.08], ry: 0, o: { bg: '#f5ecd8', fg: '#27405c', px: 170 } }],
  smokes: [[HX + 0.92, 2.7, HZ - 0.78]],
};
/** Rüsselfalten */
function reifen(g: Geo, _r: number, i: number): void {
  const q = many(5, (k) => k)[i]!, y = [1.08, 0.94, 0.8, 0.66, 0.53][q]!, z = [0.6, 0.67, 0.73, 0.75, 0.77][q]!, w = [0.225, 0.2, 0.175, 0.16, 0.15][q]!;
  const p: V3[] = many(6, (k) => { const a = -1.2 + (k / 5) * 2.4; return [Math.sin(a) * w, y + 0.02 * Math.cos(a), z + Math.cos(a) * w * 0.98] as const; });
  line(g, p, 0.012, TIEF, DRY);
}
const stern = (g: Geo, x: number, y: number, z: number): void => cut(g, many(10, (i) => { const a = (i / 10) * TAU + Math.PI / 2, q = i % 2 ? 0.014 : 0.034; return [Math.cos(a) * q, Math.sin(a) * q] as const; }), 0.008, x, y, z, C.messing, DRY);
