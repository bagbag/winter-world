import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { AREA, C, D, DRY, GATE, WARE, around, becher, boards, dot, gatePose, glas, haengelampe, icicles, kompost, kompostNah, lathe, lights, line, many, nummer, plate, posts, rect, regal, reif, rohbau, roofPlate, schneehaufen, seeded, sheet, stab, tone, tonne, tonneNah, topf, tritte, times, HOLZ, BRETTER, METALL, LACK, decke, type Model, type Raum, type Rohbau, type V3, type Zeit } from './kit.ts';

/*
 * Garten 6, der Wintergrill. Eine alte Lok-Tonne als Räucherofen (−1,35 | 1,0), Sonnenschirm mit Schnee über dem Tisch (2,0 | 1,75).
 * Der Kühlschrank steht im Schnee, die Tür offen: Im Winter lohnt sich das. Laube rechts hinten mit Theke. Zaun aus gestapeltem Brennholz.
 */
const HX = 1.55, HZ = -1.95, HW = 2.4, HD = 1.9, OX = -1.35, OZ = 0.95, SX = 2.0, SZ = 1.75;
const wurst = (g: Geo, x: number, y: number, z: number, ry: number, c = 0xa8492c): void => { g.at(x, y, z, ry, () => { g.ball(0.035, 0, 0, 0, c, { snow: 0, sz: 3.4 }, 6); }); };
/** Klappstuhl mit Fell */
const liege = (g: Geo, x: number, z: number, ry: number, c: number, fein: boolean): void => g.at(x, 0, z, ry, () => {
  if (!fein) { plate(g, [[-0.28, 0.4, 0.34], [0.28, 0.4, 0.34], [0.28, 0.34, -0.2], [-0.28, 0.34, -0.2]], 0.05, c, { snow: 0.15 }); plate(g, [[-0.28, 0.36, -0.18], [0.28, 0.36, -0.18], [0.28, 1.0, -0.52], [-0.28, 1.0, -0.52]], 0.05, c, { snow: 0.15 }); return; }
  for (const s of [-1, 1]) { stab(g, [s * 0.3, 0, 0.36], [s * 0.3, 0.42, -0.3], 0.025, C.hell); stab(g, [s * 0.3, 0, -0.42], [s * 0.3, 0.44, 0.34], 0.025, C.hell); g.box(0.08, 0.035, 0.6, s * 0.32, 0.55, -0.02, C.hell, { snow: 0.3 }); stab(g, [s * 0.32, 0.42, 0.2], [s * 0.32, 0.56, 0.2], 0.02, C.hell); }
  times(3, (i) => plate(g, [[-0.285, 0.405, 0.24 - i * 0.16], [0.285, 0.405, 0.24 - i * 0.16], [0.285, 0.397, 0.17 - i * 0.16], [-0.285, 0.397, 0.17 - i * 0.16]], 0.01, C.creme, DRY));
});

/* ---------------------------------------------------------------- Innen */
const LAUBE: Rohbau = { w: HW, d: HD, color: 0x8a4a38, inner: 0xd9a868, seed: 111, side: (z) => 1.75 + (1 - Math.abs(z) / (HD / 2)) * 0.62, back: [rect(-0.45, 0.45, 0.95, 1.45)], backCuts: [-0.45, 0.45], left: [rect(-0.3, 0.6, 0.8, 1.5)], sideCuts: [-0.3, 0, 0.6] };
function innenhaut(g: Geo): void {
  rohbau(g, LAUBE, 'innen');
  for (const z of [[-HD / 2 + 0.03, 0], [0, HD / 2]] as const) decke(g, [-HW / 2 + 0.03, HW / 2 - 0.03], z, (_, q) => 2.362 - Math.abs(q) * (0.82 / 1.28), 0xa9743f);
  g.box(HW - 0.4, 0.06, 0.42, 0.2, 0.92, HD / 2 - 0.04, C.hell, HOLZ);
}
function einrichtung(g: Geo): void {
  const b = -HD / 2 + 0.03;
  haengelampe(g, 0.2, 2.35, 0.1, 0.4, C.rot);
  regal(g, 0.75, 1.5, b + 0.12, 0.7); regal(g, 0.75, 1.15, b + 0.12, 0.7); regal(g, -0.8, 1.5, b + 0.12, 0.55);
  times(5, (i) => glas(g, 0.47 + i * 0.14, 1.535, b + 0.12, [C.senf, C.rot, WARE.glas, 0x8a5a34, C.senf][i]!)); times(5, (i) => g.cyl(0.05, 0.045, 0.1, 0.47 + i * 0.14, 1.185, b + 0.12, [C.blau, C.rot, C.creme, C.grün, C.senf][i]!, DRY, 7)); times(3, (i) => g.cyl(0.075, 0.07, 0.025 + i * 0.01, -0.97 + i * 0.18, 1.535, b + 0.12, C.creme, LACK, 9));
  // Wurstkette und Schürze
  const p = many(9, (i): V3 => [-0.95 + i * 0.12, 1.72 - Math.sin((i / 8) * Math.PI) * 0.18, 0.55]); p.slice(1).forEach((q, i) => stab(g, p[i]!, q, 0.026, 0xa8492c, DRY));
  g.at(HW / 2 - 0.06, 0.75, -0.25, -Math.PI / 2, () => { boards(g, -0.17, 0.17, 0, (x) => 0.62 - Math.abs(x) * 0.5, C.creme, { seed: 118, step: 0.17, t: 0.02 }); g.box(0.2, 0.13, 0.012, 0, 0.12, 0.02, C.rot, DRY); wurst(g, 0, 0.4, 0.02, Math.PI / 2); });
  // Pokal des Vereins und Fass unter der Theke
  lathe(g, [[0.08, 0], [0.025, 0.05], [0.025, 0.1], [0.1, 0.2], [0.11, 0.26]], 0.95, 0.98, HD / 2 - 0.05, C.messing, METALL, 10); g.cyl(0.19, 0.19, 0.44, -0.85, 0.17, -0.55, C.holz, HOLZ, 12); for (const y of [0.24, 0.5]) g.cyl(0.197, 0.197, 0.03, -0.85, y, -0.55, C.eisen, METALL, 12);
  times(3, (i) => becher(g, -0.3 + i * 0.17, 0.98, HD / 2 + 0.02, [C.rot, C.blau, C.grün][i]!)); g.box(0.3, 0.2, 0.18, 0.45, 0.98, HD / 2 - 0.08, C.latte, BRETTER); times(4, (i) => g.ball(0.055, 0.36 + (i % 2) * 0.16, 1.2, HD / 2 - 0.12 + Math.floor(i / 2) * 0.08, 0xd9a860, { snow: 0, sx: 1.3 }, 6));
}
export const grilllaube: Raum = {
  at: [HX, 0, HZ],
  plan: {
    box: { x0: -HW / 2 + 0.02, x1: HW / 2 - 0.02, y0: 0.16, y1: 2.38, z0: -HD / 2 + 0.02, z1: HD / 2 + 0.2 },
    lights: [
      { kind: 'fenster', at: [0, 1.35, HD / 2 + 0.18], size: [2.2, 0.8], ry: Math.PI }, { kind: 'fenster', at: [0, 1.2, -HD / 2 + 0.03], size: [0.9, 0.5] },
      { kind: 'fenster', at: [-HW / 2 + 0.03, 1.15, 0.15], size: [0.9, 0.7], ry: Math.PI / 2 }, { kind: 'lampe', at: [0.2, 1.85, 0.1] },
    ],
  },
  fest: innenhaut, nah: einrichtung,
};

export const grillgarten: Model<Zeit> = {
  name: 'grillgarten',
  area: { ...AREA, top: 3.3 },
  base: (g) => {
    // Brennholz statt Latten: niedrige Wand zwischen Pfählen
    around(1.15, (x, z, ry, l, i) => g.at(x, 0, z, ry, () => { g.box(l - 0.06, 0.52, 0.17, 0, 0, -0.02, 0x4b3526, DRY); g.box(l, 0.06, 0.3, 0, 0.56, 0, C.schnee); times(Math.round(l / 0.24), (k) => { for (let j = 0; j < 2; j++) for (const f of [1, -1]) dot(g, 0.122, -l / 2 + 0.12 + k * (l / Math.round(l / 0.24)), 0.13 + j * 0.25, f * 0.09 - 0.02, tone([0x9a6a40, 0x86583a, 0xa87a4c][(k + j + i) % 3]!, 0.95), { snow: 0, ry: f > 0 ? 0 : Math.PI, rz: k + j }, 6); }); }));
    for (const [x, z] of posts) g.cyl(0.09, 0.1, 0.855, x, -0.005, z, C.dunkel, {}, 7);
    g.at(HX, 0, HZ, 0, () => {
      rohbau(g, LAUBE, 'außen');
      const x = HW / 2 + 0.2;
      roofPlate(g, [[-x, 1.62, 1.28], [x, 1.62, 1.28], [x, 2.44, 0], [-x, 2.44, 0]], 0x3f4a50); roofPlate(g, [[x, 1.62, -1.28], [-x, 1.62, -1.28], [-x, 2.44, 0], [x, 2.44, 0]], 0x3f4a50);
      // Theke, die Platte liegt schon im Licht der Laube
      g.box(HW - 0.55, 0.78, 0.12, 0.2, 0.14, HD / 2 - 0.12, 0xb98a56, DRY);
      g.box(0.34, 0.9, 0.34, 0.75, 2.05, -0.5, 0x9b4f3b); g.box(0.42, 0.07, 0.42, 0.75, 2.95, -0.5, C.schnee);
    });
    // Räucherofen: liegender Kessel mit Schornstein, der Feuerkasten hängt links daran
    g.at(OX, 0, OZ, 0.25, () => {
      g.cyl(0.42, 0.42, 1.35, 0, 0.82 - 0.675, 0, C.eisen, { rz: Math.PI / 2, snow: 0.5 }, 16);
      g.cyl(0.32, 0.32, 0.5, -0.86, 0.6 - 0.25, 0, C.eisen, { rz: Math.PI / 2, snow: 0.4 }, 12);
      g.cyl(0.1, 0.1, 1.15, 0.42, 1.15, -0.1, C.eisen, { snow: 0 }, 10); g.cone(0.18, 0.14, 0.42, 2.36, -0.1, C.eisen, {}, 10); g.cyl(0.13, 0.13, 0.05, 0.42, 1.85, -0.1, C.messing, DRY, 10);
      for (const x of [-0.5, 0.5]) for (const z of [-0.24, 0.24]) g.box(0.07, 0.5, 0.07, x, 0, z, 0x4a5258, DRY);
      g.box(1.3, 0.05, 0.3, 0, 0.72, 0.52, C.hell, { snow: 0.15 });
      g.box(0.3, 0.22, 0.02, -0.86, 0.5, 0.315, 0xff7a2c, { snow: 0, glow: -2.6 });
    });
    // Sonnenschirm und runder Tisch
    g.cyl(0.035, 0.035, 2.5, SX, 0, SZ, C.creme, DRY, 7); g.cyl(0.3, 0.34, 0.1, SX, 0, SZ, 0x7f7a74, {}, 12);
    times(10, (i) => { const a = (i / 10) * TAU, b = ((i + 1) / 10) * TAU, q = 0.98; sheet(g, 1, 3, (u, v) => { const t = a + (b - a) * u, w = q * v; return [SX + Math.sin(t) * w, 2.62 - 0.52 * v - 0.1 * v * v, SZ + Math.cos(t) * w]; }, i % 2 ? C.creme : C.rot, { snow: 0.25 }); });
    g.ball(0.6, SX - 0.04, 2.38, SZ, C.schnee, { sy: 0.42 }, 10);
    g.cyl(0.5, 0.5, 0.05, SX, 0.7, SZ, C.hell, { snow: 0.05 }, 16); g.cyl(0.06, 0.06, 0.6, SX, 0.1, SZ, C.holz, DRY, 7);
    liege(g, -0.05, 2.65, 2.75, 0x3f78b8, false); liege(g, 0.85, 2.7, 3.0, C.grün, false);
    // Kühlschrank im Freien
    g.at(-2.45, 0, -0.35, 0.55, () => { g.box(0.62, 1.25, 0.5, 0, 0.03, 0, 0xe9e4d6, { snow: 1 }); g.box(0.52, 1.05, 0.02, 0, 0.13, 0.25, 0xcfe6ee, { snow: 0, glow: 0.7 }); g.box(0.6, 1.2, 0.07, 0.36, 0.05, 0.53, 0xe9e4d6, { snow: 0.6, ry: 1.25 }); });
    tonne(g, 0.12, -2.45, 0x5a5f63, false);
    kompost(g, -2.35, -2.75, 0, 0x8a6a48);
  },
  detail: (g) => {
    const r = seeded(113);
    around(1.15, (x, z, ry, l, i) => ry === 0 && g.at(x, 0, z, ry, () => times(Math.round(l / 0.24), (k) => { for (let j = 0; j < 2; j++) dot(g, 0.085, -l / 2 + 0.12 + k * (l / Math.round(l / 0.24)), 0.13 + j * 0.25, 0.076, tone(0xd9b27c, 0.88 + ((k * 3 + j + i) % 4) * 0.05), DRY, 7); })));
    nummer(g, 6, 0.86, 0.46, -D / 2 - 0.15, Math.PI);
    tritte(g, [[0, -3.1], [-0.25, -2.5], [-0.4, -1.8], [-0.35, -1.1], [-0.3, -0.4]], 112);
    tonneNah(g, 0.12, -2.45, 114); kompostNah(g, -2.35, -2.75, 0, 115);
    // Freigeschaufelt ist genau ein Weg: Theke, Grill, Theke
    g.box(1.7, 0.012, 0.6, -0.1, 0, 0.0, 0x9a8f84, { snow: 0.2, ry: 0.35 }); schneehaufen(g, -0.2, -0.62, 0.4, 0.2, 0.3); schneehaufen(g, 0.35, 0.62, 0.42, 0.24, 0.4); stab(g, [0.5, 0.2, 0.62], [0.62, 1.15, 0.7], 0.025, C.hell); g.box(0.28, 0.34, 0.03, 0.48, 0.06, 0.6, C.stahl, { snow: 0, rx: 0.1 });
    g.at(OX, 0, OZ, 0.25, () => {
      // Rost mit Ordnung: Würste, Maiskolben, ein Brötchen
      g.box(1.1, 0.02, 0.5, 0, 1.17, 0.12, C.stahl, DRY); times(12, (i) => stab(g, [-0.53 + i * 0.096, 1.2, -0.12], [-0.53 + i * 0.096, 1.2, 0.37], 0.008, C.tinte, DRY));
      times(7, (i) => wurst(g, -0.42 + i * 0.11, 1.235, 0.14, 0.15, i % 3 ? 0xa8492c : 0xd9a878)); times(2, (i) => g.cyl(0.035, 0.03, 0.2, 0.4 + i * 0.09, 1.14, 0.1, 0xf0c33c, { snow: 0, rx: Math.PI / 2 }, 7));
      reif(g, 0.16, 0.018, -0.35, 0.82, 0.415, C.messing, DRY); g.cyl(0.1, 0.1, 0.03, 0.12, 0.83, 0.41, C.creme, { snow: 0, rx: Math.PI / 2 }, 12); stab(g, [0.12, 0.845, 0.445], [0.17, 0.9, 0.445], 0.01, C.rot, DRY);
      times(4, (i) => stab(g, [-0.98 + i * 0.08, 0.5, 0.33], [-0.98 + i * 0.08, 0.72, 0.33], 0.012, C.eisen, DRY));
      // Zange so lang wie der Koch, Senf in drei Farben
      for (const s of [-1, 1]) stab(g, [0.62, 0.79, 0.62], [0.72 + s * 0.04, 0.05, 0.78], 0.014, C.stahl, DRY); times(3, (i) => { g.cyl(0.04, 0.045, 0.14, -0.5 + i * 0.12, 0.77, 0.52, [C.senf, C.rot, C.creme][i]!, DRY, 7); g.cone(0.025, 0.07, -0.5 + i * 0.12, 0.91, 0.52, [C.senf, C.rot, C.creme][i]!, DRY, 6); });
      g.cyl(0.14, 0.12, 0.025, 0.1, 0.77, 0.54, C.creme, DRY, 12); times(3, (i) => wurst(g, 0.05 + i * 0.05, 0.82, 0.54, 0.4)); 
      for (const x of [-0.62, 0.62]) reif(g, 0.41, 0.02, x, 0.82, 0, 0x5a646b, { snow: 0.3, ry: Math.PI / 2 });
    });
    // Tisch gedeckt, Teelicht, dampfende Becher
    g.box(0.5, 0.008, 0.5, SX, 0.751, SZ, C.rot, { snow: 0, ry: 0.4 }); g.box(0.508, 0.013, 0.1, SX, 0.751, SZ, C.creme, { snow: 0, ry: 0.4 });
    for (const [x, z, c] of [[-0.35, 0.2, C.blau], [0.32, 0.25, C.grün], [0.1, -0.38, C.senf]] as const) { becher(g, SX + x, 0.75, SZ + z, c); g.cyl(0.13, 0.1, 0.018, SX + x * 0.55 + 0.12, 0.756, SZ + z * 0.6 - 0.02, C.creme, DRY, 10); wurst(g, SX + x * 0.55 + 0.12, 0.8, SZ + z * 0.6 - 0.02, x * 4); }
    g.cyl(0.06, 0.05, 0.09, SX + 0.12, 0.76, SZ + 0.12, WARE.glas, { snow: 0, glow: 1 }, 8); g.ball(0.025, SX + 0.12, 0.88, SZ + 0.12, 0xffb35a, { snow: 0, glow: -3, sy: 1.8 }, 5);
    lights(g, [SX + 0.5, 2.1, SZ - 0.8], [HX + 0.9, 1.6, HZ + 1.3], 0.18, 8, [0xff9a4a, 0xffd36a]);
    times(10, (i) => { const a = (i / 10) * TAU; g.ball(0.035, SX + Math.sin(a) * 0.98, 1.96, SZ + Math.cos(a) * 0.98, C.warm, { snow: 0, glow: 2.6 }, 5); });
    liege(g, -0.05, 2.65, 2.75, 0x3f78b8, true); liege(g, 0.85, 2.7, 3.0, C.grün, true);
    g.at(0.85, 0, 2.7, 3.0, () => sheet(g, 6, 6, (u, v) => [(u - 0.5) * 0.7, 0.43 + 0.02 * Math.sin(u * 9) + (v > 0.6 ? (v - 0.6) * 1.35 : -Math.max(0, 0.2 - v) * 1.2), 0.4 - v * 0.78], 0xe6dcc6, DRY, (u, v) => 0.9 + 0.1 * Math.sin(u * 20 + v * 17)));
    // Badelatschen vor der Liege
    for (const s of [-1, 1]) { g.box(0.09, 0.03, 0.22, -0.45 + s * 0.08, 0.02, 1.98, C.senf, { snow: 0, ry: 0.5 }); g.box(0.1, 0.03, 0.05, -0.45 + s * 0.08 + 0.02, 0.05, 1.95, C.blau, { snow: 0, ry: 0.5 }); }
    g.at(-2.45, 0, -0.35, 0.55, () => {
      times(3, (j) => { g.box(0.5, 0.02, 0.06, 0, 0.36 + j * 0.27, 0.27, C.stahl, DRY); times(4, (i) => { const c = [WARE.glas, C.rot, C.creme, C.senf][(i + j) % 4]!; if ((i + j) % 3) { g.cyl(0.04, 0.04, 0.13, -0.18 + i * 0.12, 0.38 + j * 0.27, 0.29, c, DRY, 7); g.cyl(0.018, 0.03, 0.06, -0.18 + i * 0.12, 0.51 + j * 0.27, 0.29, c, DRY, 6); } else g.box(0.09, 0.09, 0.05, -0.18 + i * 0.12, 0.38 + j * 0.27, 0.29, c, DRY); }); });
      // Das Kabel führt nirgendwohin
      line(g, [[0.2, 0.1, -0.26], [0.35, 0.02, -0.42], [0.5, 0.02, -0.62], [0.72, 0.02, -0.5], [0.8, 0.03, -0.7]], 0.014, C.tinte, DRY); g.box(0.07, 0.05, 0.09, 0.82, 0.01, -0.75, C.tinte, { snow: 0, ry: 0.8 });
      g.box(0.14, 0.1, 0.01, 0.0, 1.0, 0.0, C.papier, DRY); reif(g, 0.05, 0.012, -0.2, 1.33, 0, C.rot, DRY); schneehaufen(g, 0, 0.32, 0.36, 0.1);
    });
    g.at(HX, 0, HZ, 0, () => {
      icicles(g, [-1.3, 1.56, 1.29], [1.3, 1.56, 1.29], 12, 116);
      for (let i = 0; i < 9; i++) g.box(0.012, 0.76, 0.01, -0.62 + i * 0.205, 0.15, HD / 2 - 0.055, C.dunkel, DRY);
      topf(g, -1.0, 0, 1.2, 0.12); g.cone(0.13, 0.42, -1.0, 0.18, 1.2, 0x376a4b, { snow: 0.8 }, 7);
    });
    times(12, () => g.box(0.1, 0.02, 0.03, -2.3 + r() * 0.9, 0.012, 1.3 + r() * 0.7, 0xb98a56, { snow: 0, ry: r() * 3 }));
    g.at(-2.55, 0, 1.75, 0.3, () => { g.cyl(0.2, 0.22, 0.34, 0, 0, 0, C.holz, { snow: 0.6 }, 9); g.box(0.05, 0.03, 0.18, 0, 0.36, 0.0, C.stahl, { snow: 0, rx: 0.5 }); stab(g, [0, 0.4, 0.05], [0, 0.72, 0.42], 0.022, C.hell, DRY); });
  },
  parts: [
    { name: 'deckel', at: [OX - 0.1, 0.98, OZ - 0.32], draw: (g) => g.at(0, 0, 0, 0.25, () => { sheet(g, 1, 8, (u, v) => { const a = Math.PI * (0.02 + v * 0.62); return [(u - 0.5) * 1.12, Math.sin(a) * 0.44 - 0.04, 0.36 - Math.cos(a) * 0.44]; }, 0x4a5258, { snow: 0.3 }); for (const s of [-1, 1]) stab(g, [s * 0.3, 0.34, 0.6], [s * 0.3, 0.36, 0.72], 0.016, C.stahl, DRY); g.cyl(0.028, 0.028, 0.7, 0, 0.36 - 0.35, 0.72, C.hell, { snow: 0, rz: Math.PI / 2 }, 7); }) },
    { name: 'pforte', at: [-GATE + 0.09, 0, -D / 2], draw: (g) => { times(5, (i) => g.box(0.17, 0.56 + (i % 2) * 0.05, 0.035, 0.09 + i * 0.225, 0.06, 0, tone(C.latte, 0.9 + (i % 3) * 0.08), DRY)); for (const y of [0.16, 0.44]) g.box(1.05, 0.06, 0.03, 0.53, y, 0.035, C.dunkel, DRY); } },
  ],
  // Mittags und abends ist der Deckel offen
  pose: (t) => ({ deckel: { rx: (t.hour > 11.5 && t.hour < 14) || (t.hour > 17 && t.hour < 21) ? -1.25 : 0 }, pforte: gatePose(t, 1.2) }),
  lamps: [{ x: HX, y: 1.8, z: HZ + 2, r: 2.4, color: 0xffb765, power: 0.5 }, { x: SX, y: 1.9, z: SZ, r: 2.4, color: 0xffc27a, power: 0.75 }, { x: OX - 0.7, y: 0.6, z: OZ + 0.6, r: 1.9, color: 0xff7a3a, power: 0.9 }],
  windows: [],
  signs: [{ text: 'ANGRILLEN: IMMER', w: 1.5, h: 0.24, at: [HX - 0.12, 0.62, HZ + HD / 2 - 0.04], ry: 0, o: { bg: '#2a211d', fg: '#ffcf7a', px: 150 } }],
  smokes: [[OX + 0.38, 2.5, OZ - 0.2]],
};
