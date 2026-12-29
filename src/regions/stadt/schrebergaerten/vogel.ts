import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { AREA, C, D, DRY, GATE, stab, reif, WARE, around, becher, fleck, boards, cut, dot, frame, gatePose, glas, haengelampe, icicles, kompost, kompostNah, lathe, line, many, nummer, perle, posts, rect, regal, rohbau, roofPlate, round, sag, seeded, sessel, sheet, tone, tonne, tonneNah, topf, tritte, times, HOLZ, STOFF, LACK, PAPIER, decke, innenrahmen, type Model, type Pose, type Raum, type Rohbau, type V3, type Zeit } from './kit.ts';

/*
 * Garten 3, Oma Trude und die Vögel. Ihre Laube ist selbst ein Vogelhaus: rundes Einflugloch, Sitzstange, steiles Dach.
 * Rechts der Vogelhausbaum (1,5 | 0,7), davor Futtertisch (0,1 | 2,1) und vereiste Tränke.
 */
const HX = -1.62, HZ = -1.95, HW = 2.2, HD = 2.05, RX = 1.55, RZ = 0.75;
const giebel = (x: number): number => 1.55 + (HW / 2 - Math.abs(x)) * 1.28;

type Haeuschen = readonly [x: number, y: number, z: number, ry: number, k: number, wall: number, roof: number, art: 'spitz' | 'turm' | 'block' | 'rund'];
/** Eine ganze Vogelstadt an einem Stamm */
const STADT: readonly Haeuschen[] = [
  [0, 3.12, 0, 0, 1.25, 0xf0e4c8, C.rot, 'spitz'], [-0.62, 2.55, 0.12, -0.25, 1, 0x4f86a6, C.creme, 'spitz'], [0.64, 2.68, 0.05, 0.3, 0.95, 0xd29a3a, 0x5a4a4a, 'turm'],
  [-0.5, 1.72, 0.25, -0.35, 1.05, 0xd98a94, 0x7d3a2c, 'spitz'], [0.56, 1.82, 0.2, 0.25, 1.15, 0xe6e0d2, 0x4c5560, 'block'], [0.1, 1.98, 0.42, 0.05, 0.85, 0x6fa07a, C.creme, 'rund'],
  [0.3, 1.2, 0.4, 0.4, 0.8, 0xb0574a, C.schnee, 'spitz'],
];
function haeuschen(g: Geo, [x, y, z, ry, k, wall, roof, art]: Haeuschen, fein: boolean): void {
  g.at(x, y, z, ry, () => {
    const holes: (readonly [number, number])[] = art === 'block' ? many(9, (i) => [(i % 3) * 0.13 - 0.13, 0.12 + Math.floor(i / 3) * 0.15] as const) : art === 'turm' ? [[0, 0.16], [0, 0.42]] : [[0, 0.2]];
    const w = art === 'block' ? 0.46 : art === 'turm' ? 0.24 : 0.34, h = art === 'block' ? 0.52 : art === 'turm' ? 0.58 : 0.34, f = art === 'rund' ? 0.17 : 0.145;
    if (!fein) {
      if (art === 'rund') { g.cyl(0.17, 0.15, 0.32, 0, 0, 0, wall, DRY, 10); g.cone(0.27, 0.28, 0, 0.32, 0, roof, {}, 10); }
      else {
        g.box(w, h, 0.28, 0, 0, 0, wall, DRY);
        if (art === 'block') { g.box(w + 0.08, 0.04, 0.36, 0, h, 0, roof); g.box(w + 0.04, 0.06, 0.32, 0, h + 0.04, 0, C.schnee); }
        else { g.roof(0.4, art === 'turm' ? 0.34 : 0.24, w + 0.14, 0, h - 0.01, 0, roof, { ry: Math.PI / 2 }); }
      }
      g.box(w + 0.08, 0.03, 0.38, 0, -0.03, 0.03, C.holz, { snow: 0.6 });
      return;
    }
    for (const [hx, hy] of holes) {
      const r = art === 'block' ? 0.034 : 0.06;
      dot(g, r * 1.3, hx, hy, f + 0.004, tone(wall, 1.25), DRY, 10);
      dot(g, r, hx, hy, f + 0.009, 0x1c1512, DRY, 10);
      stab(g, [hx, hy - r * 1.5, f - 0.02], [hx, hy - r * 1.5, f + 0.07], 0.009, C.hell, DRY);
    }
    if (art === 'spitz') { g.box(0.05, 0.13, 0.05, 0.1, h + 0.08, -0.05, 0x8f4632, { snow: 1 }); g.box(0.3, 0.05, 0.02, 0, h - 0.07, 0.15, roof, DRY); }
    if (art === 'turm') { stab(g, [0, h + 0.3, 0], [0, h + 0.52, 0], 0.01, C.messing, DRY); cut(g, [[0, 0], [0.14, 0.05], [0, 0.1]], 0.008, 0, h + 0.42, 0, C.rot, DRY); }
    if (art === 'block') stab(g, [0.15, h, -0.08], [0.15, h + 0.24, -0.08], 0.008, C.eisen, DRY);
  }, k);
}
/** Meise, 0,2 lang, Schnabel nach +z. `flug` breitet die Flügel aus. */
export function meise(g: Geo, brust: number, flug: boolean): void {
  g.ball(0.075, 0, 0.09, 0, brust, { snow: 0, sz: 1.3 }, 7);
  g.ball(0.052, 0, 0.165, 0.075, 0x26323c, DRY, 6);
  for (const s of [-1, 1]) g.ball(0.026, s * 0.033, 0.157, 0.092, 0xf3efe6, DRY, 4);
  g.cone(0.014, 0.05, 0, 0.14, 0.14, C.tinte, { snow: 0, rx: Math.PI / 2 }, 5);
  g.box(0.045, 0.012, 0.12, 0, 0.09, -0.13, 0x4d7186, { snow: 0, rx: 0.25 });
  if (flug) for (const s of [-1, 1]) sheet(g, 2, 2, (u, v) => [s * (0.04 + u * 0.2), 0.12 + u * 0.09, 0.06 - v * 0.13 - u * u * 0.05], 0x4d7186, DRY);
  else for (const s of [-1, 1]) g.ball(0.055, s * 0.05, 0.1, -0.02, 0x4d7186, { snow: 0, sx: 0.4, sz: 1.5 }, 6);
}
export const spatz = (g: Geo, x: number, y: number, z: number, ry: number, c: number): void => g.at(x, y, z, ry, () => { meise(g, c, false); for (const s of [-1, 1]) stab(g, [s * 0.025, 0.03, 0], [s * 0.025, 0, 0.01], 0.006, C.tinte, DRY); });

/** Landeplätze des Schwarms: Futtertisch, Boden, Zaun */
const PLATZ: readonly (readonly [number, number, number, number])[] = [[-0.12, 0.86, 2.2, 0.6], [0.28, 0.86, 1.98, -1.4], [0.75, 0.03, 2.65, 2.2], [-0.5, 0.03, 2.75, 0.4], [-0.35, 0.03, 1.5, -0.8], [0.7, 0.03, 1.75, 2.9], [-1.5, 0.68, 3.5, 0.2]];
/** Umlauf 40 s: anfliegen, fressen, auffliegen, eine Runde über den Garten */
function schwarm(t: Zeit): Record<string, Pose> {
  const out: Record<string, Pose> = {}, awake = t.hour > 8 && t.hour < 16.6, fed = (t.hour > 9 && t.hour < 10.2) || (t.hour > 14.8 && t.hour < 16);
  PLATZ.forEach(([px, py, pz, face], i) => {
    const u = ((t.time + i * 0.35) % 40) / 40, sit = fed ? 0.75 : 0.45, a = t.time * 0.9 + i * 0.5, cx = 0.3 + Math.cos(a) * (2.1 + (i % 3) * 0.25), cz = 1 + Math.sin(a) * (1.9 + (i % 2) * 0.3), cy = 3.9 + Math.sin(t.time * 0.7 + i) * 0.4 + (i % 3) * 0.2;
    // 1 sitzt, 0 kreist
    const e = 0.06, k = u < e ? u / e : u < sit ? 1 : u < sit + e ? 1 - (u - sit) / e : 0, m = k * k * (3 - 2 * k), down = m > 0.985;
    const hop = Math.max(0, Math.sin(t.time * 3.1 + i * 1.9)) ** 8 * 0.05, peck = Math.max(0, Math.sin(t.time * 2.3 + i * 2.7)) ** 6;
    out['sitz' + i] = { show: awake && down, x: px, y: py + hop, z: pz, ry: face + Math.sin(Math.floor(t.time * 0.4 + i) * 2.1) * 0.7, rx: peck * 0.6 };
    out['flug' + i] = { show: awake && !down, x: cx + (px - cx) * m, y: cy + (py - cy) * m, z: cz + (pz - cz) * m, ry: -a, rz: 0.3 * (1 - m), sy: 0.75 + 0.75 * Math.sin(t.time * 17 + i) };
  });
  return out;
}

/* ---------------------------------------------------------------- Innen */
const LAUBE: Rohbau = { w: HW, d: HD, color: 0x5a8ba3, inner: 0xe9d9b4, seed: 51, side: () => 1.56, gable: giebel, back: [round(0, 1.45, 0.34)], backCuts: many(7, (i) => -0.34 + i * 0.34 / 3), right: [rect(-0.6, 0.02, 0.17, 1.42)], left: [rect(-0.35, 0.35, 0.75, 1.3)], sideCuts: [-0.6, -0.35, 0.02, 0.35] };
/** Giebelfront mit Einflugloch */
const FRONT = { seed: 55, inner: 0xe9d9b4, step: 0.22, holes: [round(0, 1.18, 0.8)], cuts: many(17, (i) => -0.8 + i * 0.1) };
function innenhaut(g: Geo): void {
  rohbau(g, LAUBE, 'innen');
  g.at(0, 0, HD / 2, 0, () => boards(g, -HW / 2, HW / 2, 0.14, giebel, 0x5a8ba3, { ...FRONT, teil: 'innen' }));
  // Das Dach fällt nach links und rechts, die Bretter laufen von vorn nach hinten.
  for (const s of [-1, 1]) g.at(0, 0, 0, (s * Math.PI) / 2, () => decke(g, [-HD / 2 + 0.03, HD / 2 - 0.03], [0, HW / 2 - 0.03], (_, z) => giebel(z) - 0.05, 0xb98a56));
  g.at(-HW / 2, 0, 0, Math.PI / 2, () => innenrahmen(g, 0, 0.75, 0, 1, 0.7, 0.55, 0xf3ede0));
}
function einrichtung(g: Geo): void {
  haengelampe(g, 0, 2.6, 0, 0.55, C.rot);
  // Ohrensessel mit Decke, Fernglas, Strickkorb
  sessel(g, -0.42, 0.17, -0.25, 0.35, 0x9a4a44);
  g.box(0.42, 0.03, 0.4, -0.36, 0.58, -0.16, C.senf, { ...STOFF, ry: 0.35 }); g.box(0.42, 0.28, 0.03, -0.28, 0.31, 0.06, C.senf, { ...STOFF, ry: 0.35 });
  g.cyl(0.17, 0.14, 0.2, 0.25, 0.17, 0.35, C.stroh, STOFF, 10); times(3, (i) => g.ball(0.085, 0.2 + (i % 2) * 0.12, 0.38, 0.3 + i * 0.05, [WARE.band, C.blau, C.creme][i]!, STOFF, 7)); stab(g, [0.2, 0.36, 0.3], [0.42, 0.6, 0.42], 0.01, C.stahl, DRY); stab(g, [0.3, 0.36, 0.3], [0.12, 0.6, 0.4], 0.01, C.stahl, DRY);
  g.box(0.6, 0.04, 0.4, 0.68, 0.78, -0.72, C.hell, HOLZ); for (const s of [-1, 1]) g.box(0.05, 0.62, 0.3, 0.68 + s * 0.24, 0.17, -0.72, C.dunkel, HOLZ);
  lathe(g, [[0.07, 0], [0.12, 0.05], [0.12, 0.12], [0.05, 0.19], [0, 0.2]], 0.58, 0.82, -0.72, 0xf3ede0, LACK, 12); stab(g, [0.68, 0.88, -0.72], [0.8, 0.98, -0.72], 0.018, 0xf3ede0, DRY); becher(g, 0.88, 0.82, -0.66, C.blau);
  for (const s of [-1, 1]) g.cyl(0.045, 0.055, 0.16, 0.7 + s * 0.055, 0.84, -0.55, C.tinte, { snow: 0, rx: Math.PI / 2 }, 9);
  // Futtersäcke, Körnergläser, Vogeltafel
  times(3, (i) => g.ball(0.2, -0.85 + (i % 2) * 0.12, 0.36 + (i > 1 ? 0.3 : 0), -0.72 + (i % 2) * 0.26, [0xc9b08a, 0xb99a70, 0xd6c09a][i]!, { ...STOFF, sy: 1.1, sx: 0.8 }, 8));
  regal(g, 0.0, 1.88, -HD / 2 + 0.13, 1.0); times(6, (i) => glas(g, -0.4 + i * 0.16, 1.915, -HD / 2 + 0.13, [0x4a3323, 0xd9b45c, 0xb4632c, 0x8a7a48][i % 4]!, 1));
  g.at(-HW / 2 + 0.035, 1.02, -0.68, Math.PI / 2, () => { g.box(0.44, 0.5, 0.012, 0, 0, 0, C.papier, PAPIER); times(6, (i) => { const x = -0.11 + (i % 2) * 0.2, y = 0.1 + Math.floor(i / 2) * 0.15; perle(g, 0.045, x, y, 0.014, [0xe2b84c, 0xd8703c, 0x4d7186, C.rot, 0x6f6259, C.grün][i]!, { snow: 0, sz: 0.2, sx: 1.3 }); perle(g, 0.027, x + 0.055, y + 0.035, 0.014, C.tinte, { snow: 0, sz: 0.2 }); }); });
}
export const trudesLaube: Raum = {
  at: [HX, 0, HZ],
  plan: {
    box: { x0: -HW / 2 + 0.02, x1: HW / 2 - 0.02, y0: 0.16, y1: 2.95, z0: -HD / 2 + 0.02, z1: HD / 2 - 0.02 },
    lights: [
      { kind: 'fenster', at: [0, 1.18, HD / 2 - 0.03], size: [1.4, 1.4], ry: Math.PI }, { kind: 'fenster', at: [0, 1.45, -HD / 2 + 0.03], size: [0.6, 0.6] },
      { kind: 'fenster', at: [-HW / 2 + 0.03, 1.02, 0], size: [0.7, 0.55], ry: Math.PI / 2 }, { kind: 'fenster', at: [HW / 2 - 0.03, 0.8, -0.29], size: [0.62, 1.25], ry: -Math.PI / 2 },
      { kind: 'lampe', at: [0, 1.95, 0] },
    ],
  },
  fest: innenhaut, nah: einrichtung,
};

export const vogelgarten: Model<Zeit> = {
  name: 'vogelgarten',
  area: { ...AREA, top: 5.3 },
  base: (g) => {
    // Weißer Lattenzaun, spitz
    around(0.3, (x, z, ry) => g.at(x, 0, z, ry, () => cut(g, [[-0.055, 0.04], [0.055, 0.04], [0.055, 0.58], [0, 0.66], [-0.055, 0.58]], 0.03, 0, 0, 0.03, 0xf3ede0, DRY)));
    around(1.5, (x, z, ry, l) => g.at(x, 0, z, ry, () => { for (const y of [0.16, 0.44]) g.box(l, 0.05, 0.03, 0, y, 0, 0xd8d0c0, { snow: 0.6 }); }));
    for (const [x, z] of posts) { g.box(0.11, 0.7, 0.11, x, 0, z, 0xf3ede0, DRY); g.roof(0.22, 0.14, 0.24, x, 0.7, z, C.rot); }
    g.at(HX, 0, HZ, 0, () => {
      rohbau(g, LAUBE, 'außen');
      // Giebelfront mit Einflugloch
      g.at(0, 0, HD / 2, 0, () => boards(g, -HW / 2, HW / 2, 0.14, giebel, 0x5a8ba3, { ...FRONT, teil: 'außen' }));
      reif(g, 0.82, 0.07, 0, 1.18, HD / 2 + 0.03, 0xf3ede0, { snow: 0.3 });
      g.cyl(0.055, 0.055, 0.76, 0, 0.18 - 0.38 + 0.05, HD / 2 + 0.35, C.hell, { rx: Math.PI / 2, snow: 0.5 }, 9);
      const x = HW / 2 + 0.24, y = giebel(HW / 2 + 0.24) + 0.04, t = giebel(0) + 0.05, z = HD / 2 + 0.34;
      roofPlate(g, [[0, t, z], [x, y, z], [x, y, -z], [0, t, -z]], C.rot);
      roofPlate(g, [[-x, y, z], [0, t, z], [0, t, -z], [-x, y, -z]], C.rot);
      g.cyl(0.1, 0.1, 2 * z - 0.08, 0, t - z + 0.13, 0, C.schnee, { rx: Math.PI / 2 }, 8);
    });
    // Stamm der Vogelstadt
    g.cyl(0.075, 0.13, 3.15, RX, 0, RZ, 0x6a4a34, { snow: 0.2 }, 9);
    g.at(RX, 0, RZ, 0, () => { for (const [x, y, z] of STADT.slice(1)) stab(g, [0, y - 0.32, 0], [x, y - 0.03, z], 0.035, 0x6a4a34); STADT.forEach((h) => haeuschen(g, h, false)); });
    // Futtertisch mit Dach
    g.cyl(0.05, 0.07, 0.8, 0.1, 0, 2.1, C.holz, DRY, 7); g.box(0.85, 0.05, 0.62, 0.1, 0.8, 2.1, C.hell, { snow: 0.15 });
    for (const s of [-1, 1]) for (const q of [-1, 1]) stab(g, [0.1 + s * 0.36, 0.84, 2.1 + q * 0.25], [0.1 + s * 0.36, 1.28, 2.1 + q * 0.25], 0.02, C.holz, DRY);
    g.roof(0.98, 0.3, 0.8, 0.1, 1.27, 2.1, 0x8f4632, { snow: 1 });
    // Tränke
    lathe(g, [[0.24, 0], [0.2, 0.06], [0.09, 0.12], [0.08, 0.42], [0.2, 0.5], [0.4, 0.56], [0.42, 0.62], [0.36, 0.62], [0.3, 0.57]], -1.75, 0, 1.35, 0xa7a19a, { snow: 0.6 }, 16);
    g.cyl(0.35, 0.33, 0.03, -1.75, 0.575, 1.35, C.eis, { snow: 0.05, glow: 0.1 }, 16);
    tonne(g, -0.28, -1.65, C.holz, true);
    kompost(g, 2.35, -2.75, 0, 0xa9866a);
    // Sonnenblumen vom Sommer
    times(5, (i) => { const x = 2.72 - (i % 2) * 0.16, z = -1.55 + i * 0.36, h = 1.35 + (i % 3) * 0.28; stab(g, [x, 0, z], [x - 0.05, h, z + 0.04], 0.022, 0x7d6a3f, DRY); g.cyl(0.15, 0.17, 0.05, x - 0.09, h - 0.07, z + 0.09, 0x4a3323, { rx: 0.9, rz: 0.35, snow: 1 }, 9); });
  },
  detail: (g) => {
    const r = seeded(53);
    nummer(g, 3, 0.8, 0.42, -D / 2 - 0.06, Math.PI);
    tritte(g, [[0.05, -3.1], [0.3, -2.5], [0.35, -1.85], [0.3, -1.15], [0.05, -0.5], [-0.05, 0.25], [0, 1.0]], 52);
    tonneNah(g, -0.28, -1.65, 54);
    kompostNah(g, 2.35, -2.75, 0, 56);
    g.at(RX, 0, RZ, 0, () => {
      STADT.forEach((h) => haeuschen(g, h, true));
      // Das kleinste Haus steht auf dem Balkon des Blocks, Leiter für schlechte Flieger
      haeuschen(g, [0.92, 1.8, 0.42, 0.3, 0.42, 0xd29a3a, C.rot, 'spitz'], false); haeuschen(g, [0.92, 1.8, 0.42, 0.3, 0.42, 0xd29a3a, C.rot, 'spitz'], true); stab(g, [0.75, 1.79, 0.32], [0.95, 1.79, 0.44], 0.02, C.holz, DRY);
      for (const s of [-1, 1]) stab(g, [0.24 + s * 0.05, 0.02, 0.98], [0.3 + s * 0.05, 1.18, 0.6], 0.013, C.hell, DRY);
      times(9, (i) => { const t = 0.06 + i * 0.11; stab(g, [0.19 + 0.06 * t, 0.02 + 1.16 * t, 0.98 - 0.38 * t], [0.29 + 0.06 * t, 0.02 + 1.16 * t, 0.98 - 0.38 * t], 0.009, C.hell, DRY); });
      spatz(g, 0, 4.0 - 0.04, 0, 0.8, 0xe2b84c); spatz(g, -0.4, 2.14, 0.6, 0.2, 0xd8703c);
      // Katzenschreck: Blechmanschette am Stamm
      g.cone(0.3, 0.2, 0, 0.72, 0, 0x8b969e, { snow: 0.05 }, 12);
    });
    // Leine mit Meisenknödeln und Erdnussringen
    const p = sag([RX - 0.1, 2.35, RZ], [HX + HW / 2 + 0.24, 1.42, HZ + 1.1], 0.3, 9);
    line(g, p, 0.01, C.stroh, DRY);
    p.slice(1, -1).forEach(([x, y, z], i) => { stab(g, [x, y, z], [x, y - 0.12, z], 0.007, C.rot, DRY); if (i % 2) reif(g, 0.07, 0.024, x, y - 0.2, z, 0xc99a5c, { snow: 0.2 }); else g.ball(0.075, x, y - 0.19, z, 0xb9a27a, { snow: 0.3 }, 6); });
    // Futter: Körner, Apfelhälften, Spuren
    times(26, () => fleck(g, 0.034, 0.024, -0.25 + r() * 0.7, 0.858, 1.86 + r() * 0.48, r() * 3, [0x4a3323, 0xd9b45c, 0xb4632c][Math.floor(r() * 3)]!));
    times(26, (i) => { const a = r() * TAU, q = 0.35 + r() * 0.75; fleck(g, 0.034, 0.024, 0.1 + Math.cos(a) * q, 0.02 + (i % 5) * 0.0012, 2.1 + Math.sin(a) * q, r() * 3, [0x4a3323, 0xb98a3c][Math.floor(r() * 2)]!); });
    times(2, (i) => { g.ball(0.07, 0.36 - i * 0.55, 0.88, 2.3 - i * 0.35, C.rot, { snow: 0, sy: 0.7 }, 8); g.cyl(0.062, 0.062, 0.012, 0.36 - i * 0.55, 0.915, 2.3 - i * 0.35, 0xf3e7c0, DRY, 9); });
    times(30, (i) => { const k = Math.floor(i / 6), q = i % 6, a = [0.3, 1.9, 2.6, 4.1, 5.3][k]!, x = 0.1 + Math.cos(a) * (0.55 + q * 0.17), z = 2.1 + Math.sin(a) * (0.45 + q * 0.13); if (Math.abs(x) > 2.7 || z > 3.3) return; for (const b of [-0.5, 0, 0.5]) fleck(g, 0.01, 0.06, x + Math.sin(-a + b) * 0.02, 0.012, z + Math.cos(-a + b) * 0.02, -a + b + Math.PI / 2, 0x9fb2c8); });
    // Auf dem Eis der Tränke: ein Spatz und winzige Kufenspuren
    spatz(g, -1.68, 0.605, 1.3, -0.6, 0xb98a5c);
    reif(g, 0.16, 0.006, -1.75, 0.607, 1.35, 0xf4fbff, { snow: 0, rx: Math.PI / 2 }); reif(g, 0.09, 0.005, -1.82, 0.607, 1.42, 0xf4fbff, { snow: 0, rx: Math.PI / 2 });
    times(5, (i) => { const x = 2.72 - (i % 2) * 0.16, z = -1.55 + i * 0.36, h = 0.55 + (i % 3) * 0.2; for (const s of [-1, 1]) perle(g, 0.1, x + s * 0.09, h + s * 0.1, z, 0x8a7a48, { sy: 0.18, sz: 0.55, rz: s * -0.6, snow: 0.6 }); });
    g.at(HX, 0, HZ, 0, () => {
      reif(g, 0.36, 0.045, 0, 1.45, -HD / 2 - 0.03, 0xf3ede0, DRY);
      g.at(-HW / 2, 0, 0, Math.PI / 2, () => frame(g, 0, 0.75, 0, 0.7, 0.55, 0xf3ede0));
      g.at(HW / 2, 0, -0.29, -1.9, () => { boards(g, 0, 0.6, 0.18, () => 1.4, 0xf3ede0, { seed: 58, step: 0.2 }); g.ball(0.035, 0.52, 0.8, 0.05, C.messing, DRY, 6); });
      g.box(0.4, 0.07, 0.62, HW / 2 + 0.24, 0, -0.29, C.holz);
      // Eine Meise hat den Vortritt auf der Sitzstange
      spatz(g, 0.03, 0.29, HD / 2 + 0.55, 2.6, 0xe2b84c);
      cut(g, [[0, 0.1], [0.07, 0.17], [0.15, 0.14], [0.16, 0.05], [0, -0.13], [-0.16, 0.05], [-0.15, 0.14], [-0.07, 0.17]], 0.03, 0, 2.28, HD / 2 + 0.05, WARE.band, DRY);
      icicles(g, [-HW / 2 - 0.26, 1.2, -1.2], [-HW / 2 - 0.26, 1.2, 1.3], 8, 57); icicles(g, [HW / 2 + 0.26, 1.2, 0.2], [HW / 2 + 0.26, 1.2, 1.3], 5, 59);
      topf(g, 0.85, 0, HD / 2 + 0.3, 0.13); g.ball(0.17, 0.85, 0.34, HD / 2 + 0.3, 0x3f6a48, { snow: 0.6 }, 8); times(6, (i) => perle(g, 0.026, 0.85 + Math.cos(i) * 0.15, 0.33 + (i % 3) * 0.06, HD / 2 + 0.3 + Math.sin(i) * 0.15, C.rot, DRY));
    });
    // Tafel: ein Vogel, ein Messer, durchgestrichen. Gemeint ist die Katze.
    stab(g, [2.1, 0, 3.05], [2.1, 0.75, 3.05], 0.025, C.holz, DRY);
    g.cyl(0.21, 0.21, 0.03, 2.1, 0.86, 3.05, C.papier, { snow: 0, rx: Math.PI / 2 }, 16); reif(g, 0.2, 0.025, 2.1, 0.875, 3.07, C.rot, DRY);
    cut(g, [[-0.09, -0.12], [0.09, -0.12], [0.08, 0], [0.09, 0.12], [0.045, 0.07], [-0.02, 0.07], [-0.065, 0.12], [-0.055, 0]], 0.01, 2.1, 0.88, 3.07, C.tinte, DRY); stab(g, [1.96, 0.74, 3.085], [2.24, 1.01, 3.085], 0.018, C.rot, DRY);
  },
  parts: [
    ...PLATZ.flatMap((_, i) => { const c = [0xe2b84c, 0xd8703c, 0xe2b84c, 0xb98a5c, 0xe2b84c, 0xd8703c, 0xb98a5c][i]!, zero: V3 = [0, 0, 0]; return [{ name: 'sitz' + i, at: zero, draw: (g: Geo) => spatz(g, 0, 0, 0, 0, c) }, { name: 'flug' + i, at: zero, draw: (g: Geo) => meise(g, c, true) }]; }),
    { name: 'pforte', at: [-GATE + 0.05, 0, -D / 2], draw: (g) => {
      times(5, (i) => cut(g, [[-0.055, 0.05], [0.055, 0.05], [0.055, 0.55 + Math.sin((i / 4) * Math.PI) * 0.14], [0, 0.63 + Math.sin((i / 4) * Math.PI) * 0.14], [-0.055, 0.55 + Math.sin((i / 4) * Math.PI) * 0.14]], 0.03, 0.1 + i * 0.23, 0, 0, 0xf3ede0, DRY));
      for (const y of [0.18, 0.46]) g.box(1.06, 0.05, 0.03, 0.55, y, 0.028, 0xd8d0c0, DRY);
    } },
  ],
  pose: (t) => ({ ...schwarm(t), pforte: gatePose(t, 1.25) }),
  lamps: [{ x: HX, y: 1.6, z: HZ + 2, r: 2.4, color: 0xffb765, power: 0.5 }, { x: 0.5, y: 1.4, z: 1.7, r: 2.4, color: 0xffb765, power: 0.45 }],
  windows: [], signs: [], smokes: [],
};
