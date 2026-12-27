import { TAU, makeRng } from '../../../core/math.ts';
import { KIND } from '../../../view/windows.ts';
import type { Geo } from '../../../view/geo.ts';
import type { LampSpot, Model, SignSpot, WindowSpot } from '../../model.ts';
import { DRY, F, dreh, druck, kreis, laterne, platte, windowAt, zacken, type P2 } from './kit.ts';
import { RAD, kuppelPose, kuppelTeile } from './kuppel.ts';
import { NORDFENSTER, RAUCH, STUBE, orreryPose, orreryTeile, stubeDetail, stubeGrund, stubeVorn } from './stube.ts';
import { tafelPose, tafelTeile } from './tafel.ts';
import { KUPPEL, type Stand } from './zustand.ts';

/** Radius des Zylinders */
export const TURM = 2.5;
/** Vorbau zur Bergstation: Die Tür liegt, wo sie immer war, bei (83,4, −43,6). */
const V = { x: -3, z0: -0.7, z1: 1.8, w: 1.9, h: 1.9 } as const;
/** Vorderkante des Dachgiebels */
const GIEBEL = (V.z0 + V.z1) / 2 + 0.05 + (V.z1 - V.z0 + 0.4) / 2;
/** Fenster rund um den Zylinder */
const LUKEN = [-0.42, 0.24, 3.5, 4.2] as const;
const um = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];

/** Mondscheibe von −1 (fast neu, zunehmend) über 0 (voll) bis 1 (abnehmend) */
const mond = (k: number): P2[] => kreis(0.095, 0, 0, 20).map(([u, v]) => [u * k > 0 ? u * (1 - 1.9 * Math.abs(k)) : u, v] as const);

const base = (g: Geo): void => {
  const K = KUPPEL[1];
  dreh(g, [[2.74, -0.6], [2.74, 0.3], [2.64, 0.4], [TURM, 0.4]], 0, 0, 0, F.stein, { seg: 40 });
  dreh(g, [[TURM, 0.4], [TURM, 2.3]], 0, 0, 0, F.putz, { seg: 40, snow: 0 });
  dreh(g, [[TURM, 2.3], [2.6, 2.36], [2.6, 2.46], [2.54, 2.48], [2.54, K - 0.22]], 0, 0, 0, F.steinHell, { seg: 40, snow: 0.5 });
  // Lichtfuge unter dem Zahnkranz: nachts ein Ring um den Gipfel
  dreh(g, [[2.54, K - 0.22], [2.5, K - 0.22]], 0, 0, 0, F.steinHell, { seg: 40, snow: 0 });
  dreh(g, [[2.5, K - 0.22], [2.5, K - 0.1]], 0, 0, 0, F.glut, { seg: 40, snow: 0, glow: 3 });
  // Beobachtungsraum
  dreh(g, [[2.5, K - 0.1], [2.4, K - 0.1], [2.4, 1.35]], 0, 0, 0, F.stube, { seg: 40, snow: 0, glow: 0.5 });
  dreh(g, [[2.4, 1.35], [0, 1.35]], 0, 0, 0, F.diele, { seg: 40, snow: 0, glow: 0.35 });
  // Vorbau
  g.box(V.w + 0.14, 0.75, V.z1 - V.z0 + 0.14, V.x, -0.6, (V.z0 + V.z1) / 2, F.stein);
  g.box(V.w, V.h, V.z1 - V.z0, V.x, 0.1, (V.z0 + V.z1) / 2, F.putz);
  g.at(V.x, V.h + 0.05, (V.z0 + V.z1) / 2 + 0.05, Math.PI / 2, () => {
    g.roof(V.z1 - V.z0 + 0.4, 0.86, V.w + 0.5, 0, 0, 0, F.nacht);
    g.roof(V.z1 - V.z0 + 0.28, 0.84, V.w + 0.34, 0, 0.12, 0, F.schnee);
  });
  g.box(0.8, 1.5, 0.08, V.x, 0.16, V.z1 + 0.01, F.lid, { snow: 0 });
  g.box(1.3, 0.16, 0.5, V.x, 0, V.z1 + 0.28, F.steinHell);
  stubeGrund(g);
};

const detail = (g: Geo): void => {
  const rng = makeRng(19);
  // Bruchsteinsockel und Lisenen
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * TAU, [x, z] = um(a, 2.735);
    if (z > -3 && x > 1.6 && z < -0.9) continue;
    g.box(0.4, 0.24 + rng() * 0.06, 0.06, x, 0.0, z, [F.steinHell, F.steinDunkel, 0x958b80][i % 3]!, { ry: a, snow: 0.6 });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26, [x, z] = um(a, TURM);
    if (LUKEN.every((l) => Math.cos(a - l) < 0.93)) g.box(0.16, 1.9, 0.09, x, 0.4, z, 0xdccfb2, { ry: a, snow: 0 });
    // Mondlauf als Fries
    const b = a + TAU / 24, [mx, mz] = um(b, TURM + 0.012);
    druck(g, kreis(0.11, 0, 0, 18), mx, 2.08, mz, F.nacht, { ry: b });
    druck(g, mond((i / 12) * 2 - 1), mx + Math.sin(b) * 0.006, 2.08, mz + Math.cos(b) * 0.006, F.gold, { ry: b, glow: 0.8 });
  }
  // Konsolen unter dem Gesims
  for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU, [x, z] = um(a, TURM + 0.04); g.box(0.09, 0.1, 0.12, x, 2.25, z, F.steinHell, { ry: a, snow: 0 }); }
  // Fensterrahmen mit Bogen und Laden
  for (const a of LUKEN) {
    const [x, z] = um(a, TURM - 0.03);
    g.at(x, 0, z, a, () => {
      g.box(0.8, 0.92, 0.07, 0, 0.83, 0, F.brettHell, DRY);
      g.box(0.86, 0.07, 0.2, 0, 0.78, 0.04, F.steinHell);
      platte(g, [[-0.42, 0], [0.42, 0], ...kreis(0.42, 0, 0, 20).filter(([, v]) => v > 0.01)], 0.08, 0, 1.75, 0, F.steinHell, { snow: 0.3, sy: 0.5 });
      druck(g, zacken(5, 0.09, 0.04), 0, 1.84, 0.085, F.messing);
      for (const s of [-1, 1]) { g.box(0.24, 0.84, 0.045, s * 0.53, 0.86, 0.035, F.lid, DRY); druck(g, zacken(4, 0.06, 0.02), s * 0.53, 1.45, 0.062, F.gold); }
    });
  }
  // Lager und Bock des Ritzels
  const [rx, rz] = um(RAD.az, RAD.r);
  g.at(rx, 0, rz, RAD.az, () => {
    for (const y of [1.35, 2.3]) { g.box(0.12, 0.07, 0.56, 0, y, -0.2, F.eisen, DRY); g.cyl(0.08, 0.08, 0.1, 0, y - 0.015, 0, F.messing, DRY, 12); }
  });
  vorbau(g, rng);
  stubeDetail(g);
  stubeVorn(g);
  // Schneewehen am Fuß
  for (const [a, r, k] of [[-0.75, 2.85, 0.5], [2.9, 2.9, 0.62], [3.5, 2.9, 0.5], [4.1, 2.85, 0.55]] as const) { const [x, z] = um(a, r); g.ball(k, x, -0.06, z, F.schnee, { sy: 0.36, sz: 0.7, ry: a }, 10); }
};

function vorbau(g: Geo, rng: () => number): void {
  const vz = V.z1 + 0.012;
  for (const s of [-1, 1]) {
    g.box(0.12, V.h - 0.08, 0.12, V.x + s * (V.w / 2 - 0.03), 0.16, V.z1 - 0.03, F.brettDunkel, DRY);
    g.box(0.09, 1.56, 0.12, V.x + s * 0.44, 0.16, vz, F.brettHell, DRY);
    g.beam([V.x + s * (V.w / 2 + 0.24), V.h + 0.07, GIEBEL], [V.x, V.h + 0.95, GIEBEL], 0.045, F.brettHell, { snow: 0.6 });
    for (let i = 0; i < 6; i++) { const h = 0.1 + rng() * 0.18; g.cone(0.025, h, V.x + s * (V.w / 2 + 0.21), V.h + 0.055 - h, V.z0 + 0.4 + i * 0.4, 0xcfe4f2, { snow: 0, rx: Math.PI }, 5); }
  }
  g.box(0.97, 0.09, 0.12, V.x, 1.68, vz, F.brettHell, DRY);
  for (const x of [-0.2, 0, 0.2]) g.box(0.02, 1.42, 0.012, V.x + x, 0.2, V.z1 + 0.052, 0x2c4f86, DRY);
  // Türfenster als Auge, darüber der Klopfer: ein Komet
  druck(g, kreis(0.16, 0, 0, 22), V.x, 1.3, V.z1 + 0.062, F.glut, { glow: 1.8 });
  platte(g, kreis(0.19, 0, 0, 22), 0.03, V.x, 1.3, V.z1 + 0.05, F.messing, { snow: 0, loch: [kreis(0.15, 0, 0, 22)] });
  g.box(0.3, 0.02, 0.02, V.x, 1.29, V.z1 + 0.07, F.messing, DRY); g.box(0.02, 0.3, 0.02, V.x, 1.15, V.z1 + 0.07, F.messing, DRY);
  g.ball(0.035, V.x + 0.3, 0.86, V.z1 + 0.09, F.messing, DRY, 8);
  druck(g, zacken(5, 0.17, 0.07), V.x, 2.5, GIEBEL + 0.02, F.gold, { glow: 1.6 });
  // Laterne, Matte, Stiefel, Besen und die Skier zum Heimweg
  g.beam([V.x + 0.72, 1.62, V.z1], [V.x + 0.72, 1.72, V.z1 + 0.26], 0.018, F.eisen, DRY); laterne(g, V.x + 0.72, 1.3, V.z1 + 0.26, 0.9);
  g.box(0.7, 0.025, 0.34, V.x, 0.16, V.z1 + 0.3, 0x9a5a34, { snow: 0.2 });
  for (const s of [0, 1]) g.at(V.x - 0.55 - s * 0.16, 0.16, V.z1 + 0.18, 0.2 - s * 0.35, () => { g.cyl(0.055, 0.05, 0.2, 0, 0, 0, F.rot, { snow: 0.4 }, 8); g.box(0.1, 0.06, 0.2, 0, 0, 0.05, F.rot, { snow: 0.4 }); });
  g.beam([V.x - 1.06, 0.02, 1.4], [V.x - 1.0, 1.5, 1.1], 0.022, F.brettHell, DRY); g.cone(0.12, 0.34, V.x - 1.06, 0, 1.4, 0xc79a4a, DRY, 8);
  for (const s of [0, 1]) g.box(0.08, 1.55, 0.03, V.x - 1.0 - s * 0.02, 0, 0.45 + s * 0.13, F.lid, { rz: -0.05, snow: 0.1 });
}

const lampen: readonly LampSpot[] = [
  { x: 3.3, y: 2, z: -3, r: 3.6, color: 0xffb765, power: 0.95 },
  { x: V.x + 0.7, y: 1.4, z: 2.3, r: 3.4, color: 0xffb765, power: 0.7 },
  { x: 0, y: 3, z: 0, r: 3, color: 0xffb765, power: 0.6 },
  { x: 4, y: 1.6, z: -0.8, r: 2.4, color: 0xffb765, power: 0.4 },
];
const luke = (i: 0 | 1 | 2 | 3, kind: number): WindowSpot => { const a = LUKEN[i], [x, z] = um(a, TURM + 0.012); return windowAt(x, 1.28, z, a, 0.62, 0.78, kind); };
const nord = (i: 0 | 1): WindowSpot => windowAt(NORDFENSTER[i][0], NORDFENSTER[i][1], STUBE.z0 - 0.03, Math.PI, 0.62, 0.7, KIND.pflanze);
/** Der Kern würfelt der Reihe nach, welche Fenster dunkel bleiben. In dieser Folge leuchten beide zum Tal. */
const fenster: readonly WindowSpot[] = [luke(0, KIND.regal), luke(2, KIND.katze), luke(3, KIND.bogen), nord(1), luke(1, KIND.leser), nord(0)];
const schilder: readonly SignSpot[] = [
  { text: 'Sternwarte\nTellerrand', w: 1.1, h: 0.34, o: { bg: '#2a4a80', fg: '#ffe2a6', px: 170 }, at: [V.x, 2.15, GIEBEL + 0.02], ry: 0 },
];

export const sternwarte: Model<Stand> = {
  name: 'sternwarte',
  area: { x0: -4.3, x1: 5.56, z0: -5.3, z1: 2.4, top: 6.1 },
  base, detail,
  parts: [...kuppelTeile, ...orreryTeile, ...tafelTeile],
  pose: (s) => ({ ...kuppelPose(s), ...orreryPose(s), ...tafelPose(s.fassung) }),
  lamps: lampen, windows: fenster, signs: schilder, smokes: [RAUCH],
};
