import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { AREA, C, D, DRY, GATE, WARE, around, becher, gatePose, haengelampe, hexa, kompost, kompostNah, lathe, lights, line, many, nummer, perle, posts, fleck, saeule, reif, seeded, sheet, stab, tone, tonne, tonneNah, tritte, times, zwerg, zwergArm, HOLZ, BRETTER, LATTEN, STOFF, METALL, LACK, type Model, type Raum, type Schale, type V3, type Zeit, type Zwergform } from './kit.ts';

/*
 * Garten 5, die Zwergenversammlung. Drei Halbkreise vor dem Rednerpilz (0,5 | 0,35), ein Platz bleibt leer: Der Siebte ist auf Reisen.
 * Laube links hinten unter einer riesigen Zipfelmütze. Zaun aus Buntstiften. Abgestimmt wird an geraden Tagen.
 */
const HX = -1.6, HZ = -1.75, R = 1.08, H = 1.64, RED: V3 = [0.55, 0, 0.1];
const STIFT = [0xc8433a, 0xe08a3a, 0xe8c04a, 0x5f9a5a, 0x3f78b8, 0x7a5a9a, 0xd87a94] as const;
/** Hutfarbe und Rockfarbe je Mitglied */
const BUNT: readonly (readonly [number, number])[] = [[C.rot, C.blau], [C.grün, 0x8a5a34], [C.rot, C.grün], [0x3f6d94, C.rot], [C.senf, 0x4f6b52], [C.rot, 0x6a5a8a], [C.rot, C.senf]];
type Sitz = readonly [x: number, z: number, ry: number];
const SITZE: readonly Sitz[] = [[1.5, 5, 0.75], [2.25, 7, 0.95], [2.95, 6, 0.8]].flatMap(([r, n, w], k) => many(n!, (i) => {
  const a = (i / (n! - 1) - 0.5) * 2 * w! + (k === 2 ? 0.05 : 0);
  return [RED[0] + Math.sin(a) * r! * 0.98 - 0.05, RED[2] + Math.cos(a) * r!, a + Math.PI] as const;
}));
/** Der Platz des Siebten */
export const LEER = SITZE[8]!;
const form = (i: number): Zwergform => { const [hut, rock] = BUNT[(i * 3 + Math.floor(i / 7)) % 7]!; return { hut, rock, schlaf: i === 16 }; };
/** Wer an Abstimmungstagen die Karte hebt */
const dafür = (i: number): boolean => i % 3 !== 1 && i !== 16;

/** Zipfelmütze: unten ausgestellt, oben umgeknickt */
const muetze = (u: number, v: number, k = 0): V3 => {
  const a = u * TAU, q = (1.3 * (1 - v) ** 0.82 + 0.05 + k) * (1 + 0.025 * Math.sin(a * 5) * (1 - v)), b = Math.max(0, v - 0.55);
  return [Math.sin(a) * q + b * b * 3.1, H - 0.12 + 2.35 * v - b * b * 2.4, Math.cos(a) * q - b * 0.3];
};

/* ---------------------------------------------------------------- Innen */
const falte = (u: number, v: number): number => 0.92 + 0.1 * Math.cos(u * TAU * 5) + v * 0.1;
/** Runde Wand, vorn offen, mit drei Bullaugen */
function wand(g: Geo, teil: Schale): void {
  const n = 26, a0 = 0.78, span = TAU - 2 * a0;
  times(n, (i) => {
    const a = a0 + (i / n) * span, b = a0 + ((i + 1) / n) * span, hole = i === 4 || i === 5 || i === 12 || i === 13 || i === 20 || i === 21;
    const seg = (y0: number, y1: number) => {
      const p = (t: number, y: number, r: number): V3 => [Math.sin(t) * r, y, Math.cos(t) * r], k = R + (i % 2) * 0.012;
      const q = [p(a, y0, k), p(b, y0, k), p(b, y1, k), p(a, y1, k), p(a, y0, R - 0.06), p(b, y0, R - 0.06), p(b, y1, R - 0.06), p(a, y1, R - 0.06)];
      if (teil === 'außen') hexa(g, q, tone(0xeadcc0, 0.92 + ((i * 7) % 5) * 0.025), DRY, 1); else hexa(g, q, tone(0xe6c792, 0.96 + (i % 2) * 0.06), LATTEN, 2);
    };
    if (hole) { seg(0.14, 0.78); seg(1.18, H); } else seg(0.14, H);
  });
}
function innenhaut(g: Geo): void {
  g.cyl(R - 0.02, R - 0.02, 0.03, 0, 0.14, 0, C.holz, BRETTER, 20);
  wand(g, 'innen');
  // Das Futter der Mütze
  sheet(g, 22, 12, (u, v) => muetze(1 - u, v, -0.01), C.rot, STOFF, (u, v) => falte(1 - u, v), false);
}
function einrichtung(g: Geo): void {
  // Hutständer, Farbtöpfe, ein Zwerg in Reparatur
  haengelampe(g, 0, 2.2, 0, 0.62, C.grün);
  g.box(1.1, 0.05, 0.36, 0, 0.64, -0.68, C.hell, HOLZ); for (const s of [-1, 1]) g.box(0.06, 0.48, 0.28, s * 0.45, 0.16, -0.68, C.dunkel, HOLZ);
  g.at(-0.12, 0.69, -0.62, 0.2, () => { for (const s of [-1, 1]) g.ball(0.065, s * 0.07, 0.04, 0.03, 0x3a2a20, { snow: 0, sz: 1.4, sy: 0.75 }, 6); g.cyl(0.095, 0.145, 0.24, 0, 0.05, 0, C.blau, LACK, 8); g.cyl(0.04, 0.04, 0.02, 0, 0.29, 0, 0x8a8078, DRY, 7); });
  g.at(0.16, 0.69, -0.58, -0.3, () => { g.ball(0.1, 0, 0.1, 0, C.haut, DRY, 8); g.cone(0.1, 0.18, 0, 0, 0.05, 0xf4f0e8, { snow: 0, rx: 1.6 }, 7); g.ball(0.034, 0, 0.1, 0.105, 0xd98a6a, DRY, 5); for (const s of [-1, 1]) g.ball(0.013, s * 0.042, 0.13, 0.088, C.tinte, DRY, 5); });
  g.cyl(0.06, 0.05, 0.12, 0.4, 0.69, -0.62, C.creme, LACK, 8); stab(g, [0.4, 0.75, -0.62], [0.46, 0.96, -0.6], 0.01, C.hell, DRY);
  times(4, (i) => { g.cyl(0.055, 0.055, 0.09, -0.48 + i * 0.125, 0.69, -0.76, C.stahl, METALL, 7); g.cyl(0.048, 0.048, 0.006, -0.48 + i * 0.125, 0.78, -0.76, STIFT[i * 2 % 7]!, DRY, 7); });
  // Ersatzmützen am Ständer
  stab(g, [0.72, 0.17, 0.1], [0.72, 1.32, 0.1], 0.024, C.dunkel, DRY); times(5, (i) => { const a = i * 1.3, y = 1.28 - i * 0.2; stab(g, [0.72, y, 0.1], [0.72 + Math.cos(a) * 0.16, y + 0.06, 0.1 + Math.sin(a) * 0.16], 0.012, C.dunkel, DRY); g.cone(0.09, 0.22, 0.72 + Math.cos(a) * 0.17, y + 0.02, 0.1 + Math.sin(a) * 0.17, [C.rot, C.grün, C.blau, C.rot, C.senf][i]!, STOFF, 8); });
  // Kleine Betten übereinander: Zwerge schlafen offiziell nicht
  times(2, (i) => { g.box(0.36, 0.05, 0.72, -0.72, 0.28 + i * 0.44, 0.02, C.holz, HOLZ); g.box(0.32, 0.07, 0.5, -0.72, 0.33 + i * 0.44, 0.1, [C.blau, C.grün][i]!, STOFF); g.box(0.28, 0.06, 0.15, -0.72, 0.33 + i * 0.44, -0.25, C.creme, STOFF); }); for (const z of [-0.32, 0.36]) g.box(0.05, 0.95, 0.05, -0.55, 0.16, z, C.dunkel, HOLZ);
  g.cyl(0.42, 0.42, 0.012, 0.05, 0.172, 0.35, C.rot, STOFF, 14); g.cyl(0.3, 0.3, 0.014, 0.05, 0.172, 0.35, C.creme, STOFF, 14); g.cyl(0.18, 0.18, 0.016, 0.05, 0.172, 0.35, C.rot, STOFF, 12);
}
export const zwergenlaube: Raum = {
  at: [HX, 0, HZ],
  plan: {
    box: { x0: -R + 0.04, x1: R - 0.04, y0: 0.16, y1: 3.1, z0: -R + 0.04, z1: R },
    lights: [
      { kind: 'fenster', at: [0, 0.9, R], size: [1.5, 1.45], ry: Math.PI }, { kind: 'fenster', at: [0, 0.98, -R + 0.07], size: [0.38, 0.4] },
      { kind: 'fenster', at: [-R + 0.07, 0.98, 0], size: [0.38, 0.4], ry: Math.PI / 2 }, { kind: 'fenster', at: [R - 0.07, 0.98, 0], size: [0.38, 0.4], ry: -Math.PI / 2 },
      { kind: 'lampe', at: [0, 1.48, 0] },
    ],
  },
  fest: innenhaut, nah: einrichtung,
};

export const zwergengarten: Model<Zeit> = {
  name: 'zwergengarten',
  area: { ...AREA, top: 3.9 },
  base: (g) => {
    around(0.27, (x, z, ry, _, i) => g.at(x, 0, z, ry, () => { const c = STIFT[(i * 3) % 7]!, h = 0.52 + ((i * 5) % 7) * 0.025; saeule(g, 0.075, h, 0, 0, 0.02, c); g.cone(0.075, 0.16, 0, h, 0.02, 0xe6c796, { snow: 0.2 }, 6); }));
    for (const [x, z] of posts) { g.cyl(0.12, 0.12, 0.82, x, 0, z, STIFT[0], DRY, 6); g.cone(0.12, 0.26, x, 0.82, z, 0xe6c796, { snow: 0.2 }, 6); g.cone(0.045, 0.1, x, 0.985, z, STIFT[0], DRY, 6); }
    // Runde Laube
    g.at(HX, 0, HZ, 0, () => {
      g.cyl(R + 0.1, R + 0.1, 0.14, 0, 0, 0, 0x7a6a5e, DRY, 20);
      wand(g, 'außen');
      sheet(g, 22, 12, (u, v) => muetze(u, v), C.rot, { snow: 0.72 }, falte, false);
      reif(g, 1.33, 0.12, 0, H - 0.1, 0, C.creme, { rx: Math.PI / 2, snow: 0.7 });
      const t = muetze(0, 1); g.ball(0.24, t[0] + 0.03, t[1] - 0.12, t[2], C.creme, { snow: 0.6 }, 10);
    });
    // Rednerpilz und Versammlung im Umriss
    g.cyl(0.2, 0.28, 0.34, RED[0], 0, RED[2] - 0.1, 0xe9dcc0, DRY, 10); g.ball(0.44, RED[0], 0.34, RED[2] - 0.1, C.rot, { sy: 0.34, snow: 0.2 }, 12);
    SITZE.forEach(([x, z], i) => { if (i !== 8) g.cyl(0.17, 0.2, 0.1 + Math.floor(i / 5) * 0.03, x, 0, z, 0x8a6a48, { snow: 0.6 }, 8); });
    tonne(g, -0.05, -2.62, 0x7a4a3a, true);
    kompost(g, 2.35, -2.75, 0, C.latte);
    for (const s of [-1, 1]) g.cyl(0.035, 0.045, 1.75, RED[0] + s * 1.05, 0, RED[2] - 0.75, 0xe6c796, {}, 6);
  },
  detail: (g) => {
    nummer(g, 5, 0.86, 0.5, -D / 2 - 0.08, Math.PI);
    tritte(g, [[0.05, -3.1], [0.35, -2.55], [0.45, -1.95], [0.25, -1.35], [-0.4, -0.75]], 92);
    tonneNah(g, -0.05, -2.62, 94); kompostNah(g, 2.35, -2.75, 0, 95);
    around(0.27, (x, z, ry, _, i) => { if (i % 2) return; const h = 0.52 + ((i * 5) % 7) * 0.025; g.at(x, 0, z, ry, () => g.cone(0.036, 0.075, 0, h + 0.095, 0.02, STIFT[(i * 3) % 7]!, DRY, 6)); });
    // Fleißige Punkte auf dem Pilz, Rednerglocke, Protokoll
    times(7, (i) => { const a = i * 0.9, q = i ? 0.28 : 0; g.cyl(0.06, 0.06, 0.02, RED[0] + Math.sin(a) * q, i ? 0.44 : 0.482, RED[2] - 0.1 + Math.cos(a) * q, C.creme, DRY, 8); });
    lathe(g, [[0.055, 0], [0.04, 0.05], [0.01, 0.08], [0.012, 0.12]], RED[0] + 0.25, 0.46, RED[2] + 0.02, C.messing, DRY, 8);
    // Schriftführer am Tischchen aus einer Garnrolle
    g.at(RED[0] - 0.85, 0, RED[2] + 0.15, 0.7, () => { g.cyl(0.16, 0.16, 0.03, 0, 0.26, 0.24, C.hell, DRY, 10); g.cyl(0.08, 0.08, 0.26, 0, 0, 0.24, C.blau, DRY, 8); g.box(0.13, 0.01, 0.17, 0, 0.292, 0.24, C.papier, DRY); stab(g, [0.02, 0.3, 0.22], [0.09, 0.4, 0.16], 0.008, C.tinte, DRY); zwerg(g, { hut: C.grün, rock: 0x8a5a34, arm: 'vorn' }, true); g.box(0.4, 0.006, 0.1, 0.1, 0.012, 0.47, C.papier, { snow: 0, ry: 1.2 }); });
    // Flamingo beantragt Aufnahme
    g.at(2.62, 0, 1.05, -1.9, () => {
      for (const s of [-1, 1]) stab(g, [s * 0.04, 0, 0], [s * 0.03, 0.44, 0], 0.012, 0x8a4a4a, DRY);
      g.ball(0.15, 0, 0.54, 0, WARE.salz, { snow: 0.3, sz: 1.5, sy: 0.85 }, 9); g.cone(0.08, 0.16, 0, 0.5, -0.26, WARE.salz, { snow: 0.2, rx: -1.3 }, 6);
      line(g, [[0, 0.6, 0.16], [0, 0.76, 0.27], [0, 0.94, 0.22], [0, 1.06, 0.14], [0, 1.12, 0.22]], 0.03, WARE.salz, DRY); g.ball(0.055, 0, 1.12, 0.24, WARE.salz, DRY, 7); g.cone(0.028, 0.12, 0, 1.02, 0.31, C.tinte, { snow: 0, rx: 2.4 }, 6);
      for (const s of [-1, 1]) perle(g, 0.01, s * 0.045, 1.14, 0.265, C.tinte, DRY);
      // Mit eigener, geliehener Mütze
      g.cone(0.07, 0.2, 0, 1.15, 0.22, C.rot, { snow: 0.3, rx: -0.2 }, 8);
    });
    // Der leere Platz: Hut hält ihn frei, davor Fußspuren, die nach vier Schritten aufhören
    const [lx, lz, la] = LEER;
    g.cyl(0.17, 0.2, 0.13, lx, 0, lz, 0x8a6a48, { snow: 0 }, 8); g.box(0.17, 0.1, 0.01, lx, 0.14, lz, C.papier, { snow: 0, ry: la, rx: -0.2 }); stab(g, [lx - 0.04, 0.19, lz - 0.012], [lx + 0.05, 0.19, lz - 0.012], 0.008, C.rot, DRY);
    times(4, (i) => { for (const s of [-1, 1]) perle(g, 0.034, lx + 0.28 + i * 0.15, 0.002, lz + 0.1 + i * 0.06 + s * 0.05, 0x9fb2c8, { snow: 0, sx: 1.6, sy: 0.12 }); });
    // Banner mit Wimpeln und Laterne je Pfosten
    for (const s of [-1, 1]) { g.box(0.12, 0.17, 0.12, RED[0] + s * 1.05, 1.75, RED[2] - 0.75, C.warm, { snow: 0, glow: 2.2 }); g.cone(0.12, 0.12, RED[0] + s * 1.05, 1.92, RED[2] - 0.75, C.rot, {}, 4); }
    lights(g, [RED[0] + 1.05, 1.72, RED[2] - 0.75], [2.9, 0.98, 3.4], 0.25, 9, [0xff8a5a, 0xffd36a, 0x8ad07a, 0x7ab8ff]);
    // Ein Kessel Kakao auf drei Steinen, Becher für alle
    g.at(-2.3, 0, 1.75, 0, () => { times(5, (i) => g.ball(0.09, Math.cos(i * 1.257) * 0.2, 0.05, Math.sin(i * 1.257) * 0.2, 0x7f7a74, { snow: 0.3 }, 6)); g.cone(0.09, 0.16, 0, 0.02, 0, 0xff8a2c, { snow: 0, glow: 2.6 }, 6); lathe(g, [[0, 0.17], [0.15, 0.2], [0.2, 0.3], [0.17, 0.4], [0.18, 0.42], [0.15, 0.42], [0.14, 0.38], [0, 0.37]], 0, 0, 0, C.eisen, DRY, 12); g.cyl(0.14, 0.14, 0.01, 0, 0.375, 0, 0x5a3420, DRY, 10); });
    times(6, (i) => becher(g, -2.62 + (i % 3) * 0.13, 0.12 + Math.floor(i / 3) * 0.0, 1.3 + Math.floor(i / 3) * 0.13, STIFT[i]!)); g.box(0.46, 0.12, 0.34, -2.49, 0, 1.36, C.hell, { snow: 0.1 });
    g.at(HX, 0, HZ, 0, () => {
      for (const s of [-1, 1]) g.at(0, 0, 0, s * 1.6 + 0.0, () => reif(g, 0.24, 0.035, 0, 0.98, R + 0.01, C.grün, DRY)); g.at(0, 0, 0, Math.PI, () => reif(g, 0.24, 0.035, 0, 0.98, R + 0.01, C.grün, DRY));
    });
    SITZE.forEach(([x, z, ry], i) => { if (i !== 8) g.at(x, 0.1 + Math.floor(i / 5) * 0.03, z, ry, () => zwerg(g, { ...form(i), ...(dafür(i) ? { arm: 'ohne' as const } : {}) }, i < 2)); });
    const s = seeded(96);
    times(14, () => fleck(g, 0.07, 0.05, -1.6 + s() * 4, 0.014, 0.6 + s() * 2.6, s() * 3, 0xf0d9a0));
  },
  parts: [
    { name: 'redner', at: [RED[0], 0.485, RED[2] - 0.1], draw: (g) => { zwerg(g, { hut: C.rot, rock: 0x6a3a5a, arm: 'hoch' }, true); reif(g, 0.12, 0.014, 0, 0.27, 0.01, C.messing, { snow: 0, rx: Math.PI / 2 }); g.cyl(0.035, 0.035, 0.012, 0, 0.19, 0.145, C.messing, { snow: 0, rx: Math.PI / 2 }, 8); } },
    { name: 'dafür', at: [0, 0, 0], draw: (g) => abstimmung(g, true) },
    { name: 'ruhe', at: [0, 0, 0], draw: (g) => abstimmung(g, false) },
    { name: 'pforte', at: [-GATE + 0.12, 0, -D / 2], draw: (g) => { times(4, (i) => { g.cyl(0.07, 0.07, 0.42 + (i % 2) * 0.08, 0.08 + i * 0.27, 0.06, 0, STIFT[(i * 2 + 1) % 7]!, DRY, 6); g.cone(0.07, 0.15, 0.08 + i * 0.27, 0.48 + (i % 2) * 0.08, 0, 0xe6c796, DRY, 6); }); for (const y of [0.16, 0.38]) g.box(0.98, 0.05, 0.03, 0.48, y, 0.08, 0xe6c796, DRY); } },
  ],
  // Umgestellt wird nur nachts um vier, wenn niemand hinsieht
  pose: (t) => {
    const d = t.day + (t.hour < 4 ? -1 : 0), vote = d % 2 === 0;
    return { redner: { ry: ((d * 37) % 9 - 4) * 0.14 }, dafür: { show: vote }, ruhe: { show: !vote }, pforte: gatePose(t, 1.2) };
  },
  lamps: [{ x: HX, y: 1.6, z: HZ + 2, r: 2.4, color: 0xffb765, power: 0.5 }, { x: 0.6, y: 1.5, z: 1.1, r: 3.1, color: 0xffc27a, power: 0.8 }],
  windows: [],
  signs: [{ text: 'Jahreshauptversammlung', w: 2.0, h: 0.34, at: [RED[0], 1.42, RED[2] - 0.7], ry: 0, o: { bg: '#f5ecd8', fg: '#a8242c', px: 150 } }],
  smokes: [[-2.3, 0.55, 1.75]],
};
/** Nur die linken Arme samt Karte; die Zwerge selbst stehen fest */
function abstimmung(g: Geo, hoch: boolean): void {
  SITZE.forEach(([x, z, ry], i) => { if (i !== 8 && dafür(i)) g.at(x, 0.1 + Math.floor(i / 5) * 0.03, z, ry, () => zwergArm(g, -1, hoch ? 'hoch' : 'ab', form(i).rock, hoch ? (i % 5 ? 0x6fb06a : 0x3f78b8) : null)); });
}
