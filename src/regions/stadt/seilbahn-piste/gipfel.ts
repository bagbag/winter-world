import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DRY, lampAt, lantern, logs, model, snowPad } from '../bergdorf/kit.ts';
import { B, gelaender, loft, seilscheibe } from './kit.ts';
import { HALF, MITTE, GIPFEL } from './seil.ts';
import type { Lauf } from './tal.ts';

/** Blick talwärts ist +z des Modells. */
export const TALWAERTS = Math.atan2(MITTE.x - GIPFEL.x, MITTE.z - GIPFEL.z);
const SEIL = 3.9, HUT = { y: 4.75, r: 2.75, h: 2.1 } as const;
/** Aussichtskanzel rechts, außerhalb des Wendekreises */
const K = { x0: 2.42, x1: 3.75, z0: -0.95, z1: 0.95, y: 1.3 } as const;

/** Ein Pilz: Mittelpfosten mit Schindelhut. So kann die Gondel ringsum fahren, ohne an eine Säule zu stoßen. */
function base(g: Geo): void {
  g.cyl(1.0, 1.25, 0.9, 0, -0.45, 0, C.stein, {}, 12).cyl(0.72, 0.85, 0.35, 0, 0.45, 0, C.steinWarm, {}, 12);
  g.cyl(0.26, 0.34, SEIL - 0.9, 0, 0.75, 0, C.holzDunkel, DRY, 8).cyl(0.17, 0.17, 1.2, 0, SEIL + 0.14, 0, B.gruen, DRY, 8);
  const { y, r, h } = HUT;
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    g.beam([0, y - 0.02, 0], [c * (r - 0.15), y - 0.02, s * (r - 0.15)], 0.07, C.holzDunkel, DRY);
  }
  loft(g, [[y + 0.02, 0.01, 0.01], [y, r - 0.1, r - 0.1]], C.holz, { n: 16, round: 1, snow: 0, glow: 0.25 });
  loft(g, [[y - 0.1, r - 0.08, r - 0.08], [y + 0.08, r, r], [y + 0.55, r * 0.72, r * 0.72], [y + 1.15, r * 0.4, r * 0.4], [y + h - 0.2, 0.12, 0.12], [y + h, 0.02, 0.02]], C.schindelRot, { n: 16, round: 1, snow: 0.9 });
  // Schneekragen
  loft(g, [[y + 0.36, r * 0.86, r * 0.86], [y + 0.5, r * 0.86, r * 0.86], [y + 0.72, r * 0.7, r * 0.7], [y + 1.28, r * 0.41, r * 0.41], [y + 1.5, r * 0.28, r * 0.28]], C.schnee, { n: 16, round: 1 });
  g.cyl(0.03, 0.04, 0.85, 0, y + h - 0.1, 0, C.eisen, DRY, 6);
  // Kanzel
  const mx = (K.x0 + K.x1) / 2;
  g.box(K.x1 - K.x0, 0.12, K.z1 - K.z0, mx, K.y - 0.12, 0, B.bohleDunkel, { snow: 0.4 });
  for (const x of [K.x0 + 0.1, K.x1 - 0.1]) for (const z of [K.z0 + 0.1, K.z1 - 0.1]) g.box(0.13, 2.0, 0.13, x, K.y - 2.1, z, C.holzDunkel, DRY);
  gelaender(g, K.x1 - 0.04, K.z0, K.x1 - 0.04, K.z1, K.y);
  gelaender(g, K.x0 + 0.05, K.z1 - 0.04, K.x1, K.z1 - 0.04, K.y);
  for (let i = 0; i < 6; i++) g.box(0.8, 0.07, 0.24, mx + 0.1, K.y - 0.22 - i * 0.2, K.z0 - 0.12 - i * 0.2, B.bohle, { snow: 0.5 });
  for (const s of [-1, 1]) g.beam([mx + 0.1 + s * 0.42, K.y - 0.1, K.z0], [mx + 0.1 + s * 0.42, -0.05, K.z0 - 1.3], 0.05, C.holzDunkel, DRY);
}
function detail(g: Geo): void {
  const { y, r } = HUT;
  // Schindelkanten und Zackenbrett mit Lichtern
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), ry = Math.PI / 2 - a;
    g.box(0.36, 0.2, 0.035, c * (r - 0.03), y - 0.14, s * (r - 0.03), i % 2 ? B.creme : B.rot, { ry, snow: 0 });
    g.box(0.4, 0.05, 0.42, c * (r - 0.2), y + 0.12, s * (r - 0.2), [C.schindelRot, 0x9c4a38, 0x7a3428][i % 3]!, { ry, rx: 0.5, snow: 0.35 });
    if (i % 2) g.ball(0.05, c * (r - 0.02), y - 0.2, s * (r - 0.02), 0xffcf87, { glow: 3.4, snow: 0 }, 5);
  }
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, l = 0.16 + (i % 4) * 0.07; g.cone(0.03, -l, Math.cos(a) * (r - 0.12), y - 0.1, Math.sin(a) * (r - 0.12), 0xcfe3f2, DRY, 5); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beam([Math.cos(a) * 0.26, SEIL + 0.3, Math.sin(a) * 0.26], [Math.cos(a) * 1.15, y - 0.06, Math.sin(a) * 1.15], 0.04, C.holzHell, DRY); }
  // Feldsteine am Sockel
  for (let k = 0; k < 2; k++) for (let i = 0; i < 16; i++) { const a = ((i + k / 2) / 16) * Math.PI * 2, q = 1.2 - k * 0.12; g.ball(0.17, Math.cos(a) * q, 0.05 + k * 0.24, Math.sin(a) * q, [0x8a8279, 0x9a9083, 0x6f6962, 0x9c8e7c][(i * 3 + k) % 4]!, { sy: 0.7, snow: 0.5 }, 6); }
  lantern(g, 0.5, SEIL + 0.62, 0.5, 1.1);
  lantern(g, -0.5, SEIL + 0.62, -0.5, 1.1);
  // Kanzel: Bretter, Fernrohr, Bank, Gipfelbuch
  for (let i = 0; i < 8; i++) g.box(K.x1 - K.x0 - 0.04, 0.02, 0.21, (K.x0 + K.x1) / 2, K.y - 0.005, K.z0 + 0.12 + i * 0.237, i % 3 ? B.bohle : 0x7a5638, { snow: 0.3 });
  gelaender(g, K.x1 - 0.04, K.z0, K.x1 - 0.04, K.z1, K.y, 0.62, true);
  gelaender(g, K.x0 + 0.05, K.z1 - 0.04, K.x1, K.z1 - 0.04, K.y, 0.62, true);
  g.cyl(0.03, 0.05, 0.62, 3.35, K.y, 0.6, C.eisen, DRY, 7).beam([3.2, K.y + 0.66, 0.42], [3.5, K.y + 0.72, 0.78], 0.06, C.messing, DRY).ball(0.05, 3.2, K.y + 0.66, 0.42, C.eisen, DRY, 6);
  g.box(0.24, 0.3, 0.16, 2.68, K.y, 0.74, B.gruen).box(0.2, 0.03, 0.15, 2.68, K.y + 0.31, 0.74, 0xf4efe4, { rx: 0.15, snow: 0 });
  // Brennholz und ein Schneemann, der auf die nächste Gondel wartet
  logs(g, 0.7, 0.36, 0.3, 1.35, 0.0, -2.3, 4);
  const wx = 2.55, wz = 1.75;
  g.ball(0.34, wx, 0.24, wz, 0xf2f6fb, {}, 9).ball(0.24, wx, 0.68, wz, 0xf2f6fb, {}, 9).ball(0.17, wx, 1.0, wz, 0xf2f6fb, {}, 9).cone(0.03, 0.17, wx - 0.02, 1.0, wz + 0.16, 0xe07a2c, { rx: Math.PI / 2, snow: 0 }, 6);
  for (const s of [-1, 1]) g.ball(0.022, wx + s * 0.06, 1.05, wz + 0.155, C.eisen, DRY, 5).beam([wx + s * 0.2, 0.75, wz], [wx + s * 0.48, 0.98, wz + 0.05], 0.015, C.holz, DRY);
  g.torus(0.16, 0.045, wx, 0.86, wz, B.rot, { rx: Math.PI / 2, snow: 0 }).box(0.24, 0.3, 0.12, wx + 0.42, 0, wz + 0.05, 0x7a4a28, { snow: 0.6 });
  snowPad(g, 0.8, 0.6, 0.2, 1.2, 0.02, 2.0, { seed: 4 });
}

export const bergstation: Model<Lauf> = model<Lauf>({
  name: 'bergstation',
  area: { x0: -2.8, x1: 3.8, z0: -2.8, z1: 2.8, top: 7.8 },
  base, detail,
  parts: [
    { name: 'scheibe', at: [0, SEIL, 0], draw: (g) => seilscheibe(g, HALF - 0.05, B.rot) },
    // Wetterfahne: eine kleine Gondel
    { name: 'fahne', at: [0, HUT.y + HUT.h + 0.6, 0], draw: (g) => { g.beam([-0.42, 0, 0], [0.42, 0, 0], 0.018, C.messing, DRY).box(0.26, 0.2, 0.06, 0.1, -0.24, 0, C.messing, DRY).box(0.3, 0.035, 0.08, 0.1, -0.04, 0, C.messing, DRY).cone(0.06, 0.14, -0.42, -0.07, 0, C.messing, { rz: Math.PI / 2, snow: 0 }, 6).ball(0.05, 0, 0.14, 0, C.messing, DRY, 6); } },
  ],
  pose: ({ lauf }) => ({ scheibe: { ry: lauf / HALF }, fahne: { ry: 0.6 + Math.sin(lauf * 0.07) * 0.5 } }),
  lamps: [lampAt(0, 3, 0.4, 5, 0.65), lampAt(3.1, 2, 0, 2.6, 0.4)],
  signs: [{ text: 'Gipfel 36 ü. T.\nWer sitzen bleibt, fährt zurück', w: 1.2, h: 0.4, at: [(K.x0 + K.x1) / 2 + 0.03, K.y + 0.34, K.z1 + 0.03], ry: 0, o: { bg: '#8f2a26', fg: '#f6e7bd', px: 200 } }],
});
