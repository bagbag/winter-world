import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, WARE, circle, lathe, pen, slab, windowAt, type Model, type V3 } from '../kit.ts';

/**
 * Umladehalle Kragenknopf: Bahnsteiginsel unter einem Hemdknopf, mit rotem Faden angenäht.
 * Die Gleise laufen in z-Richtung links und rechts vorbei.
 */
export const GLEIS = { /** Abstand der beiden Gleismitten von der Hallenmitte */ x: 4.85, /** lichte Höhe unter dem leeren, hochgezogenen Kranhaken; das Dach selbst liegt höher */ clear: 3 } as const;
const PLAT = 0.3, HALF = GLEIS.x - 1.35, LEN = 16.4, R = 6.5, ROOF = 4.5, HOLE = 1.5;
const RAIL_Z = 3.7, RAIL_Y = 3.95;

export type KragenknopfState = { /**
   * Umlauf der Laufkatze 0…1: links greifen, rechts absetzen, leer zurück. Nur laufen lassen, wenn auf beiden Gleisen
   * offene Wagen stehen: Die Last hängt tiefer als ein Lokdach und erscheint und verschwindet auf Ladehöhe. Ruhe: 0,85.
   */ readonly turn: number;
  /** Herrn Eiligs Koffer steht neben der Bank. */ readonly koffer?: boolean;
  /** Höhe je Stapel 0…1 in der Reihenfolge Holz, Band, Papier, Mehl, Glas, Salz; ohne Angabe voll */ readonly stapel?: readonly number[];
};

const goods = [WARE.holz, WARE.band, WARE.papier, WARE.mehl, WARE.glas, WARE.salz];
/** Stapel sortiert nach Farben, nicht nach Zielen. */
const piles = goods.map((color, i) => ({ color, z: 1.95 - i * 0.98, h: [2.05, 1.7, 2.35, 1.45, 1.9, 1.25][i]! }));

/** Ein Stapel als bewegtes Teil: Er versinkt im Bahnsteig, je weniger da ist. Kisten, Rollen, Säcke: jede Farbe hat ihre Verpackung. */
function pile(g: Geo, i: number): void {
  const p = { ...piles[i]!, z: 0 };
  // Holz, Band und Papier sind volle Körper mit Fugen. Mehl, Glas und Salz liegen in Stücken, dazwischen sieht man nur Schatten.
  if (i < 3) g.box(1.16, p.h, 0.78, 0, PLAT, p.z, p.color, DRY);
  else g.box(i === 3 ? 0.7 : 0.98, p.h - 0.12, i === 3 ? 0.34 : 0.6, 0, PLAT, p.z, [0xb9ae9a, 0x1f5a3a, 0xa85a70][i - 3]!, DRY);
  const y1 = PLAT + p.h;
  if (i === 0) for (let k = 0; k < 8; k++) for (const s of [-1, 1]) g.box(0.03, 0.03, 0.8, s * 0.585, PLAT + 0.22 + k * 0.24, p.z, C.spanDunkel, DRY);
  if (i === 0) for (let k = 0; k < 4; k++) g.box(1.3, 0.16, 0.16, 0.05 * (k % 2), y1 + 0.01, p.z - 0.29 + k * 0.19, k % 2 ? WARE.holz : 0xe3a92c, DRY);
  if (i === 1) for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    g.cyl(0.25, 0.25, 0.05, s * 0.585, PLAT + 0.03 + k * 0.54, p.z, WARE.mehl, { rz: Math.PI / 2, snow: 0 }, 12);
    g.cyl(0.1, 0.1, 0.07, s * 0.59, PLAT + 0.02 + k * 0.54, p.z, C.dunkel, { rz: Math.PI / 2, snow: 0 }, 8);
  }
  if (i === 1) g.cyl(0.27, 0.27, 0.8, 0.1, y1 - 0.13, p.z, 0xd8443c, { rz: Math.PI / 2, snow: 0 }, 14);
  if (i === 2) for (let k = 0; k < 11; k++) g.box(1.2, 0.03, 0.82, 0, PLAT + 0.18 + k * 0.2, p.z, k % 3 ? 0x6f9fd0 : WARE.mehl, DRY);
  // Säcke im Verband: eine Lage längs, die nächste quer
  if (i === 3) for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const long = k % 2 === 0;
    g.ball(0.3, long ? s * 0.29 : 0, PLAT + 0.15 + k * 0.28, p.z + (long ? 0 : s * 0.2), (k + (s > 0 ? 1 : 0)) % 3 ? WARE.mehl : 0xe3d8c2, { sx: long ? 1 : 1.95, sy: 0.55, sz: long ? 1.35 : 0.72, snow: 0 }, 9);
  }
  if (i === 4) for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
    const x = s * 0.29 + (k % 2 ? 0.03 : -0.03), y = PLAT + k * 0.475;
    g.box(0.55, 0.38, 0.76, x, y + 0.02, p.z, (k + (s > 0 ? 1 : 0)) % 2 ? WARE.glas : 0x3f9c66, DRY);
    for (const u of [0.06, 0.3]) g.box(0.575, 0.05, 0.785, x, y + u, p.z, 0xc79a5a, DRY);
  }
  if (i === 4) for (let k = 0; k < 6; k++) g.cyl(0.1, 0.13, 0.34, -0.42 + (k % 3) * 0.42, y1 - 0.04, p.z + (k < 3 ? 0.2 : -0.2), k % 2 ? 0x57b57c : WARE.glas, DRY, 9);
  if (i === 5) for (let k = 0; k < 4; k++) for (let n = 0; n < 3; n++) {
    const x = (n - 1) * 0.385 + (k % 2 ? 0.02 : -0.02), y = PLAT + k * 0.312;
    g.box(0.36, 0.29, 0.77, x, y, p.z, (k + n) % 2 ? WARE.salz : 0xf6bccb, DRY);
    g.box(0.24, 0.12, 0.79, x, y + 0.08, p.z, WARE.mehl, DRY);
  }
  if (i === 5) for (let k = 0; k < 3; k++) g.ball(0.17, -0.3 + k * 0.29, y1 + 0.04, p.z + (k % 2 ? 0.14 : -0.1), k % 2 ? 0xf6bccb : WARE.salz, { snow: 0, sy: 0.7 }, 5);
}
/** So hoch bleibt ein Stapel mindestens, damit seine Farbtafel nicht frei in der Luft hängt. */
const STUMPF = 0.56;

function pillar(g: Geo, x: number, z: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, b = a + 2.3, r = 0.3;
    g.beam([x + Math.cos(a) * r, PLAT - 0.1, z + Math.sin(a) * r], [x + Math.cos(b) * r, ROOF + 0.62, z + Math.sin(b) * r], 0.15, i % 2 ? WARE.band : 0xb0251f, { snow: 0, glow: 0.05 });
  }
  g.cyl(0.52, 0.62, 0.16, x, PLAT - 0.02, z, 0x9c211c, DRY, 12);
}

export const kragenknopf: Model<KragenknopfState> = {
  name: 'Umladehalle Kragenknopf',
  area: { x0: -R, x1: R, z0: -LEN / 2, z1: LEN / 2, top: 6 },
  base: (g) => {
    g.box(2 * HALF, PLAT + 0.3, LEN, 0, -0.3, 0, 0x9b938a, { snow: 0.7 });
    for (const s of [-1, 1]) g.box(0.2, 0.05, LEN, s * (HALF - 0.14), PLAT, 0, 0xe9e2d2, DRY);
    g.box(2 * HALF - 1.2, 0.04, 11.4, 0, PLAT - 0.02, -0.6, 0xa98f72, DRY);
    // Knopf mit vier echten Löchern, Wulst und Unterseite
    const holes = [-1, 1].flatMap((x) => [-1, 1].map((z) => circle(0.62, x * HOLE, z * HOLE, 16)));
    const pearl = 0xf3e4c4, o = { snow: 0.16, glow: 0.05 };
    g.add(slab(circle(R - 0.5, 0, 0, 48), 0.3, holes), 0, ROOF + 0.32, 0, 1, 1, 1, pearl, { ...o, rx: Math.PI / 2 });
    g.add(lathe([[R - 0.75, ROOF + 0.3], [R - 0.6, ROOF], [R - 0.1, ROOF - 0.06], [R, ROOF + 0.25], [R - 0.12, ROOF + 0.62], [R - 0.55, ROOF + 0.78], [R - 1, ROOF + 0.62], [R - 1.3, ROOF + 0.3]], 48), 0, 0, 0, 1, 1, 1, 0xe2c48c, o);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      g.add(lathe([[0.62, ROOF + 0.3], [0.82, ROOF + 0.3], [0.78, ROOF + 0.42], [0.62, ROOF + 0.38]], 16), x * HOLE, 0, z * HOLE, 1, 1, 1, 0xd8b56e, o);
      pillar(g, x * HOLE, z * HOLE);
    }
    // Kreuzstich obenauf
    for (const s of [-1, 1]) for (const k of [-0.2, 0, 0.2]) {
      const n = Math.SQRT1_2 * k, up = s > 0 ? 0.34 : 0;
      // Der mittlere Faden sticht tiefer ein und knickt früher, sonst lägen die Stirnflächen der drei in einer Ebene.
      const ein = ROOF + (k ? 0.45 : 0.43), oben = ROOF + 0.78 + up / 2, knick = k ? 0.9 : 0.89;
      const p: V3[] = [[-HOLE - n, ein, -s * HOLE + s * n], [-knick - n, oben, -s * knick + s * n], [knick - n, oben, s * knick + s * n], [HOLE - n, ein, s * HOLE + s * n]];
      for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, 0.14, k ? WARE.band : 0xb0251f, { snow: 0.12, glow: 0.05 });
    }
    // Namensschilder hängen an Fäden vom Knopfrand
    for (const [x, z, ry, w] of [[3, 0, Math.PI / 2, 3], [-3, 0, Math.PI / 2, 3], [0, 5.97, 0, 2.6]] as const)
      g.at(x, 0, z, ry, () => {
        g.box(w + 0.06, 0.5, 0.034, 0, z ? 2.8 : 2.85, 0, C.brettDunkel, DRY);
        for (const s of [-1, 1]) g.beam([s * w * 0.4, 3.2, 0], [s * w * 0.4, ROOF + 0.05, 0], 0.025, WARE.band, DRY);
      });
    // Kranbahn über beide Gleise
    g.box(2 * GLEIS.x + 0.9, 0.24, 0.3, 0, RAIL_Y, RAIL_Z, 0x2f5a4a, DRY);
    for (const x of [-3.6, 0, 3.6]) g.box(0.16, ROOF - RAIL_Y, 0.16, x, RAIL_Y + 0.2, RAIL_Z, 0x2f5a4a, DRY);
    // Stapels Bude
    g.box(2.3, 2.2, 1.8, 0, PLAT, -6.2, 0x35506b, DRY);
    g.box(2.7, 0.16, 2.2, 0, PLAT + 2.2, -6.2, C.brettDunkel, DRY);
    g.box(2.6, 0.16, 2.1, 0, PLAT + 2.34, -6.2, C.schnee);
  },
  detail: (g) => {
    piles.forEach((p, i) => {
      if (i !== 3) g.box(1.21, 0.1, 0.84, 0, PLAT + 0.02, p.z, C.balken, DRY);
      // Farbtafel vor jedem Stapel
      for (const s of [-1, 1]) g.box(0.04, 0.4, 0.4, s * 0.66, PLAT + 0.12, p.z, C.papier, DRY);
      for (const s of [-1, 1]) g.box(0.045, 0.26, 0.26, s * 0.6675, PLAT + 0.19, p.z, p.color, DRY);
    });
    for (let i = 0; i < 18; i++) g.box(2 * HALF - 1.22, 0.02, 0.035, 0, PLAT + 0.015, -6 + i * 0.64, 0x7d6750, DRY);
    // Lampen unter dem Knopf
    for (const [x, z] of [[-2.7, 0], [2.7, 0], [0, 5], [0, -3.9]] as const) {
      g.beam([x, ROOF + 0.1, z], [x, 3.75, z], 0.02, C.dunkel, DRY);
      g.cone(0.4, 0.26, x, 3.55, z, 0x2f5a4a, DRY, 12);
      g.ball(0.13, x, 3.55, z, C.warm, { glow: 2.6, snow: 0 }, 8);
    }
    // Wartebank mit freiem Platz (Herr Eilig sitzt meist nicht lange), Handkarren
    g.at(0, PLAT, 6.6, 0, () => {
      g.box(2.4, 0.1, 0.5, 0, 0.42, 0, C.span, { snow: 0.3 });
      g.box(2.4, 0.4, 0.08, 0, 0.62, -0.24, C.span, { snow: 0.3 });
      for (const s of [-1, 1]) g.box(0.1, 0.45, 0.45, s * 1, 0, 0, C.eisen, DRY);
    });
    // Palette neben der Bude: was Stapel noch nach Farben verteilt
    g.at(1.45, PLAT, -6.6, 0, () => {
      g.box(0.5, 0.1, 1.1, 0, 0, 0, C.brett, DRY);
      for (const [i, c] of [WARE.holz, WARE.papier, WARE.salz].entries()) for (let k = 0; k < 2; k++) g.box(0.36, 0.24, 0.3, 0.02 * k, 0.1 + k * 0.25, (i - 1) * 0.35, c, { snow: 0, ry: k ? 0.12 : 0 });
    });
    g.at(-2.4, PLAT, -3, 0.25, () => {
      g.box(0.8, 0.08, 1.4, 0, 0.3, 0, C.brett, DRY);
      for (const s of [-1, 1]) for (const z of [-0.45, 0.45]) g.cyl(0.15, 0.15, 0.08, s * 0.4, 0.1, z, C.eisen, { rz: Math.PI / 2, snow: 0 }, 10);
      g.beam([0, 0.34, 0.7], [0, 0.85, 1.25], 0.03, C.eisen, DRY);
      for (let i = 0; i < 4; i++) g.box(0.32, 0.26, 0.4, -0.18 + (i % 2) * 0.36, 0.38 + Math.floor(i / 2) * 0.27, 0.05 - (i % 2) * 0.12, goods[i]!, DRY);
    });
    // Bude: Tür, Dachrand als Hemdkragen, Uhr, Frachtzettel nach Farben
    g.box(0.8, 1.6, 0.06, -0.6, PLAT, -5.28, C.span, DRY);
    for (const s of [-1, 1]) g.add(slab([[0, 0], [s * 1.355, 0], [s * 1.355, -0.34], [s * 0.62, -0.62]], 0.06), 0, PLAT + 2.42, -5.12, 1, 1, 1, WARE.mehl, { snow: 0.2 });
    g.cyl(0.13, 0.13, 0.05, 0, PLAT + 2.2, -5.02, 0xd8b56e, { rx: Math.PI / 2, snow: 0 }, 12);
    g.at(0, PLAT + 1.2, -7.12, Math.PI, () => {
      const p = pen(g, DRY);
      p.poly([[-0.8, -0.5], [0.8, -0.5], [0.8, 0.5], [-0.8, 0.5]], C.papier, 1);
      for (let i = 0; i < 6; i++) {
        p.disc(0.09, -0.6, 0.38 - i * 0.15, goods[i]!, i % 2 ? 2.4 : 2, 10);
        p.bar([-0.42, 0.38 - i * 0.15], [0.1 + ((i * 5) % 4) * 0.16, 0.38 - i * 0.15], 0.05, goods[i]!, 2);
      }
    });
    // Bahnsteigkanten: Nähte statt Linien
    for (const s of [-1, 1]) for (let i = 0; i < 20; i++) g.box(0.1, 0.035, 0.42, s * (HALF - 0.48), PLAT, -7.7 + i * 0.81, WARE.band, { snow: 0.1 });
    // Nadel im Bahnsteig, der Faden hängt noch dran
    g.beam([2.6, PLAT - 0.1, 7.3], [2.95, 3.1, 7.05], 0.06, C.stahl, DRY);
    g.torus(0.13, 0.035, 2.97, 3.26, 7.03, C.stahl, { sy: 1.6, snow: 0 });
    const f: V3[] = [[2.97, 3.26, 7.03], [2.6, 2.5, 6.8], [2.2, 1.2, 6.95], [2.0, PLAT + 0.04, 7.3], [1.5, PLAT + 0.04, 7.7], [2.1, PLAT + 0.04, 7.85]];
    for (let i = 1; i < f.length; i++) g.beam(f[i - 1]!, f[i]!, 0.035, WARE.band, DRY);
    // Prellböcke der Kranbahn
    for (const s of [-1, 1]) g.box(0.12, 0.5, 0.4, s * (GLEIS.x + 0.42), RAIL_Y - 0.14, RAIL_Z, C.kopf, DRY);
  },
  parts: [
    ...piles.map((p, i) => ({ name: `stapel${i}`, at: [0, 0, p.z] as V3, draw: (g: Geo) => pile(g, i) })),
    {
      name: 'koffer', at: [1.5, PLAT, 6.8],
      draw: (g) => {
        g.box(0.5, 0.36, 0.2, 0, 0, 0, 0x7a4a26, { snow: 0.2 });
        g.box(0.52, 0.05, 0.21, 0, 0.24, 0, C.messing, DRY);
      },
    },
    {
      name: 'katze', at: [0, RAIL_Y, RAIL_Z],
      draw: (g) => {
        g.box(0.8, 0.3, 0.56, 0, -0.32, 0, C.kopf, DRY);
        for (const x of [-0.26, 0.26]) for (const z of [-0.21, 0.21]) g.cyl(0.1, 0.1, 0.06, x, -0.03, z, C.eisen, { rx: Math.PI / 2, snow: 0 }, 9);
        g.box(0.3, 0.2, 0.3, 0, -0.46, 0, C.eisen, DRY);
      },
    },
    { name: 'seil', at: [0, RAIL_Y - 0.4, RAIL_Z], draw: (g) => void g.cyl(0.025, 0.025, 1, 0, -1, 0, C.dunkel, DRY, 5) },
    {
      name: 'haken', at: [0, RAIL_Y - 0.4, RAIL_Z],
      draw: (g) => {
        g.box(0.2, 0.22, 0.16, 0, -0.2, 0, WARE.holz, DRY);
        g.torus(0.09, 0.028, 0, -0.29, 0, C.eisen, DRY);
      },
    },
    {
      name: 'last', at: [0, RAIL_Y - 0.4, RAIL_Z],
      draw: (g) => {
        for (const s of [-0.5, 0.5]) g.beam([0, -0.36, 0], [s, -0.72, 0], 0.02, C.dunkel, DRY);
        for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) g.box(1.5, 0.14, 0.16, 0, -1.16 + i * 0.15, (k - 1) * 0.18, (i + k) % 2 ? WARE.holz : 0xe3a92c, DRY);
        for (const s of [-0.5, 0.5]) g.box(0.08, 0.48, 0.58, s, -1.18, 0, WARE.band, DRY);
      },
    },
  ],
  pose: ({ turn, koffer = false, stapel = [] }) => {
    const t = ((turn % 1) + 1) % 1, UP = 0.12, DOWN = 1.3;
    const x = lerp(-GLEIS.x, GLEIS.x, smooth(0.2, 0.45, t) - smooth(0.72, 0.97, t));
    const dip = (a: number, b: number, c: number, d: number) => smooth(a, b, t) - smooth(c, d, t);
    const y = lerp(UP, DOWN, clamp(dip(0.0, 0.08, 0.11, 0.2) + dip(0.46, 0.56, 0.6, 0.7)));
    return { ...Object.fromEntries(piles.map((p, i) => [`stapel${i}`, { y: -(p.h - STUMPF) * (1 - clamp(stapel[i] ?? 1)) }])), koffer: { show: koffer }, katze: { x }, seil: { x, sy: y + 0.1 }, haken: { x, y: -y }, last: { x, y: -y, show: t > 0.095 && t < 0.58 } };
  },
  lamps: [{ x: -2.7, y: 3.55, z: 0, r: 5.5, color: C.warm, power: 0.8 }, { x: 2.7, y: 3.55, z: 0, r: 5.5, color: C.warm, power: 0.8 }, { x: 0, y: 3.55, z: 5.6, r: 5.5, color: C.warm, power: 0.7 }, { x: 0, y: 3.55, z: -4.4, r: 5, color: C.warm, power: 0.7 }],
  windows: [windowAt(0.5, PLAT + 1.2, -5.26, 0, 0.9, 0.85, KIND.leser), ...[-1, 1].map((s) => windowAt(s * 1.19, PLAT + 1.2, -6.2, (s * Math.PI) / 2, 1, 0.85, KIND.regal))],
  signs: [
    ...[-1, 1].map((s) => ({ text: 'Kragenknopf', w: 3, h: 0.48, o: { bg: '#f0dcae', fg: '#8f1d18', px: 110 }, at: [s * 3.03, 3.1, 0] as V3, ry: (s * Math.PI) / 2 })),
    { text: 'Kragenknopf', w: 2.6, h: 0.44, o: { bg: '#f0dcae', fg: '#8f1d18', px: 110 }, at: [0, 3.05, 6], ry: 0 },
  ],
  smokes: [],
};
