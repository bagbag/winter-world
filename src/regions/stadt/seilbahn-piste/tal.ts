import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DRY, fieldstones, gable, iceLantern, icicles, lampAt, lantern, model, shingles, snowPad, windowAt } from '../bergdorf/kit.ts';
import { B, gelaender, lichter, seilscheibe, skier, zahnrad } from './kit.ts';
import { HALF, MITTE, TAL } from './seil.ts';

/** `lauf` ist der Weg des Seils, daraus drehen sich alle Räder. */
export type Lauf = { readonly lauf: number };

/** Halle unten, darauf die offene Einstiegsterrasse. Die Gondeln wenden im Kreis um die Seilscheibe und brauchen dort 2,3 Halbmesser frei. */
const W = 2.55, Z0 = -3.3, Z1 = 2.5, DECK = 1.76, SEIL = 4.4;
/** Turm und Seile folgen der Bahn, die Halle steht zur Straße. */
const SCHRAEG = Math.atan2(TAL.x - MITTE.x, TAL.z - MITTE.z);
/** Maschinenturm zwischen den Seilen: Halbe Breite 0,75, sonst streifen ihn die Gondeln. */
const T = { w: 0.74, z0: -3.05, z1: -1.15, floor: 4.5, eave: 6.1 } as const;
const turm = (g: Geo, fn: () => void): void => g.at(0, 0, 0, SCHRAEG, fn);
/** Spanngewicht neben dem Haus: ein Küchengewicht aus Messing, was sonst */
const GALGEN = { x: 3.4, z: -0.2, top: 5.15 } as const;
/** Bahnwärter in der Kanzel, Ort im Modell */
export const WAERTER = [Math.sin(SCHRAEG) * -1.75, T.floor + 0.06, Math.cos(SCHRAEG) * -1.75] as const;

function base(g: Geo): void {
  g.box(W * 2 + 0.2, 0.5, Z1 - Z0 + 0.16, 0, -0.2, (Z0 + Z1) / 2, C.stein);
  g.box(W * 2, DECK - 0.5, Z1 - Z0 - 0.04, 0, 0.3, (Z0 + Z1) / 2, C.putz);
  for (const s of [-1, 1]) for (const z of [Z0 + 0.06, Z1 - 0.08]) g.box(0.2, DECK - 0.2, 0.2, s * (W - 0.05), 0.1, z, C.holzDunkel, DRY);
  // Terrasse
  g.box(W * 2 + 0.3, 0.16, Z1 - Z0 + 0.28, 0, DECK - 0.17, (Z0 + Z1) / 2, B.bohleDunkel, { snow: 0.3 });
  gelaender(g, -W - 0.05, Z1 + 0.04, W + 0.05, Z1 + 0.04, DECK);
  for (const s of [-1, 1]) gelaender(g, s * (W + 0.05), Z0 + 0.1, s * (W + 0.05), Z1 + 0.04, DECK);
  // Doppeltür mit Vordach
  g.box(1.24, 1.42, 0.06, 0, 0.02, Z1, C.holzDunkel, DRY);
  for (const s of [-1, 1]) g.box(0.54, 1.32, 0.07, s * 0.28, 0.03, Z1 + 0.02, B.gruen, DRY);
  // Königszapfen der Seilscheibe
  g.cyl(0.3, 0.42, 0.5, 0, DECK, 0, C.stein, {}, 10).cyl(0.17, 0.2, SEIL - DECK - 0.3, 0, DECK + 0.3, 0, B.gruen, DRY, 10);
  turm(g, () => {
    const d = T.z1 - T.z0, m = (T.z0 + T.z1) / 2;
    // Unten offen: Ecksäulen, Rückwand, das Räderwerk dazwischen
    g.box(T.w * 2 - 0.01, 0.14, d - 0.01, 0, DECK, m, C.stein);
    for (const s of [-1, 1]) for (const z of [T.z0 + 0.07, T.z1 - 0.07]) g.box(0.14, T.floor - DECK, 0.14, s * (T.w - 0.07), DECK, z, C.holzDunkel, DRY);
    g.box(T.w * 2 - 0.1, T.floor - DECK, 0.08, 0, DECK, T.z0 + 0.5, C.holz, { snow: 0, glow: 0.12 });
    // Kanzel des Bahnwärters
    g.box(T.w * 2 + 0.06, 0.125, d + 0.06, 0, T.floor - 0.085, m, C.holzDunkel, DRY);
    for (const s of [-1, 1]) {
      g.box(0.07, 0.62, d, s * (T.w - 0.035), T.floor, m, B.rot, DRY);
      for (const z of [T.z0 + 0.05, m, T.z1 - 0.05]) g.box(0.09, T.eave - T.floor, 0.09, s * (T.w - 0.04), T.floor, z, B.creme, DRY);
      g.box(T.w * 2, s < 0 ? T.eave - T.floor : 0.62, 0.07, 0, T.floor, s < 0 ? T.z0 + 0.035 : T.z1 - 0.035, B.rot, DRY);
      g.box(0.09, 0.1, d - 0.01, s * (T.w - 0.04), T.eave - 0.1, m, B.creme, DRY);
    }
    g.box(T.w * 2, 0.1, 0.09, 0, T.eave - 0.1, T.z1 - 0.045, B.creme, DRY);
    for (const [k, c] of [[0, B.rot], [1, B.rot], [2, B.rot], [3, B.rot]] as const) g.box((T.w * 2 - 0.1) * (1 - (k + 0.35) / 4), 0.23, 0.06, 0, T.eave + k * 0.23, T.z1 - 0.04, c, DRY);
    gable(g, T.w * 2 + 0.1, d + 0.7, 1.05, T.eave - 0.12, m, C.schindelRot, { t: 0.09, snow2: 0.2, snow: 0.2 });
    // Uhr im Giebel
    g.cyl(0.25, 0.25, 0.05, 0, T.eave + 0.27, T.z1 + 0.02, B.creme, { rx: Math.PI / 2, snow: 0, glow: 0.9 }, 18).torus(0.25, 0.035, 0, T.eave + 0.3, T.z1 + 0.05, C.messing, DRY);
    // Welle vom Turm auf die Scheibe
    g.beam([0, SEIL + 0.42, T.z1 - 0.3], [0, SEIL + 0.42, 0], 0.07, B.stahl, DRY);
    g.cyl(0.1, 0.1, 0.36, 0, SEIL + 0.1, 0, B.stahl, DRY, 8);
  });
  // Galgen des Spanngewichts
  const { x, z, top } = GALGEN;
  for (const s of [-1, 1]) g.beam([x + 0.1, -0.2, z + s * 0.55], [x, top, z + s * 0.12], 0.09, C.holzDunkel, DRY);
  g.beam([x - 0.72, DECK, z], [x - 0.05, top - 0.1, z], 0.06, C.holzDunkel, DRY);
  g.box(0.7, 0.1, 0.44, x, top - 0.02, z, C.holzDunkel);
  g.box(1.1, 0.24, 1.3, x + 0.05, -0.12, z, C.stein);
  g.beam([x - 0.22, top + 0.22, z], [0.12, SEIL + 0.78, 0], 0.03, B.seil, DRY);
  g.box(0.2, 0.5, 0.2, 0, SEIL + 0.45, 0, B.gruen);
}

function detail(g: Geo): void {
  // Feldsteinsockel und Balken der Schauseite
  g.at(-W - 0.08, -0.05, Z1 + 0.05, 0, () => fieldstones(g, 1.95, 0.42, 3));
  g.at(0.7, -0.05, Z1 + 0.05, 0, () => fieldstones(g, 1.93, 0.42, 9));
  g.at(W + 0.08, -0.05, Z1, Math.PI / 2, () => fieldstones(g, 5.7, 0.42, 5));
  g.at(-W - 0.08, -0.05, Z0, -Math.PI / 2, () => fieldstones(g, 5.7, 0.42, 7));
  for (const s of [-1, 1]) g.box(1.75, 0.09, 0.05, s * 1.65, 1.42, Z1, C.holzDunkel, DRY).beam([s * 2.4, 0.5, Z1], [s * 2.05, 1.42, Z1], 0.04, C.holzDunkel, DRY);
  gelaender(g, -W - 0.05, Z1 + 0.04, W + 0.05, Z1 + 0.04, DECK, 0.62, true);
  for (const s of [-1, 1]) gelaender(g, s * (W + 0.05), Z0 + 0.1, s * (W + 0.05), Z1 + 0.04, DECK, 0.62, true);
  for (let i = 0; i < 22; i++) g.box(W * 2 + 0.2, 0.025, 0.23, 0, DECK - 0.012, Z0 + 0.14 + i * 0.264, i % 3 ? B.bohle : 0x7a5638, { snow: 0.25 });
  icicles(g, [-W, DECK - 0.17, Z1 + 0.17], [-0.75, DECK - 0.17, Z1 + 0.17], 7, 0.26, 4);
  icicles(g, [0.9, DECK - 0.17, Z1 + 0.17], [W, DECK - 0.17, Z1 + 0.17], 6, 0.22, 8);
  // Türblätter: Rautenfüllung, Klinken, Messingschwelle
  for (const s of [-1, 1]) {
    g.box(0.28, 0.28, 0.02, s * 0.28, 0.86, Z1 + 0.06, C.warm, { rz: Math.PI / 4, snow: 0, glow: 1.4 }).box(0.38, 0.4, 0.02, s * 0.28, 0.14, Z1 + 0.06, 0x3f7059, DRY);
    g.box(0.025, 0.2, 0.05, s * 0.07, 0.56, Z1 + 0.08, C.messing, DRY);
    lantern(g, s * 0.82, 1.5, Z1 + 0.16, 0.9);
  }
  g.box(1.3, 0.14, 0.34, 0, 0, Z1 + 0.2, C.stein, DRY).box(1.09, 0.03, 0.09, 0, 0.3, Z1 + 0.05, C.messing, DRY);
  // Kassenfenster mit Brett und Klingel
  g.box(1.02, 0.05, 0.2, -1.62, 0.62, Z1 + 0.08, C.holzHell, DRY).cyl(0.07, 0.07, 0.05, -1.3, 0.67, Z1 + 0.1, C.messing, DRY, 9);
  g.box(0.12, 0.02, 0.09, -1.75, 0.67, Z1 + 0.1, 0xf4efe4, { ry: 0.3, snow: 0 });
  // Gepäck an der linken Wand: Schlitten, Koffer, vergessene Skier
  for (const [k, c] of [[0, 0xc8302a], [1, 0x3f78b8], [2, 0xd9a83a]] as const) skier(g, -W + 0.22 + k * 0.17, 0, Z1 + 0.14, c, { rx: -0.09 });
  g.at(-3.1, 0, 1.0, 0.3, () => {
    g.box(0.62, 0.42, 0.2, 0, 0, 0, 0x7a4a28, { snow: 0.6 }).box(0.5, 0.3, 0.18, 0.04, 0.42, 0.01, 0x31608a, { snow: 0.6 }).box(0.16, 0.05, 0.04, 0.04, 0.72, 0, C.messing, DRY);
    for (const x of [-0.18, 0.18]) g.box(0.04, 0.43, 0.21, x, 0, 0, 0xc49a5c, DRY);
  });
  // Bank zum Warten. Sie wird nie gebraucht.
  g.at(-3.05, 0, -0.6, -Math.PI / 2, () => {
    g.box(1.3, 0.06, 0.34, 0, 0.32, 0, C.holzHell).box(1.3, 0.28, 0.05, 0, 0.46, -0.17, C.holzHell, { rx: -0.14 });
    for (const s of [-1, 1]) g.box(0.07, 0.34, 0.3, s * 0.52, 0, 0, C.eisen, DRY);
    snowPad(g, 0.5, 0.3, 0.08, 0.28, 0.38, 0, { n: 8 });
  });
  turm(g, () => {
    const m = (T.z0 + T.z1) / 2;
    shingles(g, T.w * 2 + 0.1, T.z1 - T.z0 + 0.7, 1.05, T.eave - 0.12, m, [C.schindelRot, 0x9c4a38, 0x7a3428]);
    // Hebelwerk, Klingelbrett und Teekanne in der Kanzel
    for (let k = 0; k < 4; k++) g.beam([-0.36 + k * 0.16, T.floor + 0.3, T.z1 - 0.22], [-0.36 + k * 0.16, T.floor + 0.74, T.z1 - 0.2 - (k === 2 ? 0.2 : 0)], 0.014, B.stahl, DRY).ball(0.032, -0.36 + k * 0.16, T.floor + 0.77, T.z1 - 0.2 - (k === 2 ? 0.2 : 0), k % 2 ? B.rot : C.messing, DRY, 6);
    g.box(T.w * 2 - 0.2, 0.05, 0.22, 0, T.floor + 0.6, T.z1 - 0.1, B.bohle, { snow: 0.3 });
    g.ball(0.07, 0.42, T.floor + 0.72, T.z1 - 0.12, 0x31608a, DRY, 7).cyl(0.025, 0.02, 0.05, 0.3, T.floor + 0.65, T.z1 - 0.08, B.creme, DRY, 6);
    g.ball(0.07, 0, T.eave - 0.2, m, C.warm, { glow: 3.6, snow: 0 }, 7);
    // Zeiger: Die Bahnuhr steht seit jeher auf fünf vor zwölf.
    g.box(0.025, 0.19, 0.02, -0.02, T.eave + 0.3, T.z1 + 0.09, C.eisen, { rz: 0.52, snow: 0 }).box(0.03, 0.13, 0.02, 0, T.eave + 0.3, T.z1 + 0.09, C.eisen, DRY);
    // Kohle für den Antrieb gibt es nicht. Hier läuft er mit Tee.
    g.cyl(0.24, 0.26, 0.5, -0.38, DECK + 0.14, T.z1 - 0.38, C.kupfer, DRY, 12).cone(0.24, 0.14, -0.38, DECK + 0.64, T.z1 - 0.38, C.kupfer, DRY, 12).beam([-0.38, DECK + 0.7, T.z1 - 0.38], [-0.38, T.floor - 0.1, T.z1 - 0.38], 0.035, C.kupfer, DRY);
    g.cyl(0.09, 0.09, 0.02, -0.38, DECK + 0.32, T.z1 - 0.12, B.creme, { rx: Math.PI / 2, snow: 0, glow: 0.8 }, 10);
    lichter(g, [-T.w - 0.06, T.eave - 0.1, T.z1 + 0.38], [T.w + 0.06, T.eave - 0.1, T.z1 + 0.38], 9, 0.18);
  });
  // Laternen auf den Eckpfosten
  for (const s of [-1, 1]) g.cyl(0.03, 0.04, 0.5, s * (W + 0.05), DECK + 0.6, Z1 + 0.04, C.eisen, DRY, 6).cyl(0.09, 0.07, 0.2, s * (W + 0.05), DECK + 1.1, Z1 + 0.04, 0xffc070, { glow: 3.4, snow: 0 }, 6).cone(0.13, 0.11, s * (W + 0.05), DECK + 1.3, Z1 + 0.04, C.eisen, { snow: 0.7 }, 6);
  iceLantern(g, -0.95, 0, Z1 + 0.36);
  iceLantern(g, 0.95, 0, Z1 + 0.36);
}

export const talstation: Model<Lauf> = model<Lauf>({
  name: 'talstation',
  area: { x0: -3.6, x1: 4.05, z0: -3.7, z1: 3, top: 7.2 },
  base, detail,
  parts: [
    // Schmaler Rand: Die Gondel steigt gleich hinter der Scheibe und käme sonst mit dem Dach daran.
    { name: 'scheibe', at: [0, SEIL, 0], draw: (g) => seilscheibe(g, HALF - 0.08, B.rot) },
    { name: 'rad', at: [Math.sin(SCHRAEG) * -1.32 + 0.2, 3.35, Math.cos(SCHRAEG) * -1.32], draw: (g) => g.at(0, 0, 0, 0, () => zahnrad(g, 0.5, 18, 0.1, B.rot)) },
    { name: 'ritzel', at: [Math.sin(SCHRAEG) * -1.32 + 0.27, 2.6, Math.cos(SCHRAEG) * -1.32], draw: (g) => zahnrad(g, 0.25, 9, 0.09, C.messing) },
    {
      name: 'gewicht', at: [GALGEN.x + 0.2, 1.1, GALGEN.z], draw: (g) => {
        g.cyl(0.36, 0.4, 0.62, 0, 0, 0, C.messing, DRY, 18).cyl(0.2, 0.36, 0.1, 0, 0.62, 0, C.messing, DRY, 18).cyl(0.09, 0.09, 0.12, 0, 0.7, 0, C.messing, DRY, 10).ball(0.16, 0, 0.92, 0, C.messing, { sy: 0.75, snow: 0.6 }, 10);
        g.torus(0.4, 0.025, 0, 0.12, 0, 0xb98d30, { rx: Math.PI / 2, snow: 0 });
      },
    },
    { name: 'zug', at: [GALGEN.x + 0.2, GALGEN.top + 0.2, GALGEN.z], draw: (g) => g.cyl(0.022, 0.022, 1, 0, -1, 0, B.seil, DRY, 5) },
    { name: 'rolle', at: [GALGEN.x, GALGEN.top + 0.12, GALGEN.z], draw: (g) => { g.torus(0.2, 0.05, 0, 0, 0, B.rot, DRY).cyl(0.05, 0.05, 0.3, 0, -0.15, 0, C.messing, { rx: Math.PI / 2, snow: 0 }, 7); for (let i = 0; i < 4; i++) g.beam([0, 0, 0], [Math.sin(i * 1.571) * 0.18, Math.cos(i * 1.571) * 0.18, 0], 0.025, B.rot, DRY); } },
  ],
  pose: ({ lauf }) => {
    // Das Gewicht atmet mit den Gondeln, die über die Stützen gehen.
    const y = Math.sin(lauf * 0.29) * 0.16 + Math.sin(lauf * 0.11) * 0.12;
    return { scheibe: { ry: lauf / HALF }, rad: { rz: -lauf / 3 }, ritzel: { rz: (lauf / 3) * 2 }, gewicht: { y }, rolle: { rz: -y / 0.2 }, zug: { sy: GALGEN.top + 0.2 - 1.1 - y - 1.0 } };
  },
  lamps: [lampAt(0, 1.4, Z1 + 1.1, 5.5, 0.75), lampAt(-3.2, 1.2, 0.2, 2.6, 0.4)],
  windows: [windowAt(-1.62, 1.0, Z1 + 0.01, 0, 0.95, 0.68, 2), windowAt(1.62, 0.96, Z1 + 0.01, 0, 0.95, 0.68, 7), windowAt(W + 0.02, 0.98, 0.9, Math.PI / 2, 0.9, 0.66, 5), windowAt(-W - 0.02, 0.98, 0.9, -Math.PI / 2, 0.9, 0.66, -1)],
  signs: [
    { text: 'Bergbahn', w: 2.3, h: 0.44, at: [0, DECK + 0.33, Z1 + 0.13], ry: 0, o: { bg: '#8f2a26', fg: '#f6e7bd', font: '"UnifrakturCook"', px: 160 } },
    { text: 'Abfahrt: ständig\nHalt: nie', w: 0.8, h: 0.34, at: [1.62, 0.44, Z1 + 0.27], ry: 0, o: { bg: '#f1e6cd', fg: '#2a2118', px: 220 } },
    { text: '200 g', w: 0.42, h: 0.18, at: [GALGEN.x + 0.05, 0.34, GALGEN.z + 0.73], ry: 0, o: { bg: '#e2b64c', fg: '#3a2a12', px: 260 } },
  ],
});
