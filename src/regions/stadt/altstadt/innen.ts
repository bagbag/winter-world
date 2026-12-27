import type { Geo } from '../../../view/geo.ts';
import { C, DRY, bogen, gedreht, kranz, leiste, mitTor, platte, spitz, stern, wand, type P2 } from './kit.ts';
import { CHOR, LICHT, SCHIFF, TURMBOGEN } from './kirche.ts';
import { TÜR } from './turm.ts';

/** Was man durch die offene Tür sieht: Turmhalle, Schiff mit Bänken, Chor. Alles leuchtet nach `raumMaterial`. */
const W = 3.22, H = 5.3, PUTZ = 0xeadfc8, HOLZ = 0x8a5a34, BODEN = 0xb5a58c;
const HALLE = { w: 1.35, z0: SCHIFF.z1 - 0.15, z1: TÜR.z - 0.03, h: 4.3 } as const;
export const REIHEN = 6;
const reihe = (i: number) => 2.35 - i * 1.0;
/** Plätze der Gemeinde, von der dritten Reihe an; vorn sitzt erst jemand, wenn es voll wird. */
export const PLÄTZE: readonly (readonly [x: number, z: number])[] = [3, 2, 4, 1, 5].flatMap((i) => [1.15, -1.15, 1.75, -1.75, 2.4, -2.4].map((x) => [x + ((i * 7) % 3) * 0.05, reihe(i) - 0.05] as const)).slice(0, 26);

export function raum(g: Geo): void {
  g.snow = 0;
  const { z0, z1, w, h } = HALLE;
  // Turmhalle
  g.box(w * 2, 0.04, z1 - z0, 0, 0, (z0 + z1) / 2, BODEN);
  for (const s of [-1, 1]) g.at(-s * w, 0, (z0 + z1) / 2, (s * Math.PI) / 2, () => wand(g, [[-(z1 - z0) / 2, 0], [(z1 - z0) / 2, 0], [(z1 - z0) / 2, h], [-(z1 - z0) / 2, h]], [], 0, PUTZ));
  g.box(w * 2, 0.1, z1 - z0, 0, h, (z0 + z1) / 2, HOLZ);
  // Rückseite der Turmfront, von innen um die Tür herum
  g.at(0, 0, z1, Math.PI, () => wand(g, mitTor([[-w, 0], [w, 0], [w, h], [-w, h]], spitz(TÜR.w, TÜR.h)), [], 0, PUTZ));
  // Schiff
  const l = SCHIFF.z1 - SCHIFF.z0 - 0.3, m = (SCHIFF.z0 + SCHIFF.z1) / 2;
  g.box(W * 2, 0.04, l + 3.2, 0, 0, m - 1.4, BODEN);
  for (const s of [-1, 1]) g.at(-s * W, 0, m, (s * Math.PI) / 2, () => {
    wand(g, [[-l / 2, 0], [l / 2, 0], [l / 2, H], [-l / 2, H]], [3, 0, -3].map((x) => LICHT.breit.map(([a, b]): P2 => [a + x, b])), 0.04, PUTZ);
    for (const x of [-1.5, 1.5]) { g.box(0.3, 4.2, 0.2, x, 0, 0.1, C.werk); g.box(0.42, 0.18, 0.3, x, 4.2, 0.12, C.werk); }
  });
  for (const s of [-1, 1]) g.box(W * 1.12, 0.1, l, s * W * 0.5, H + 0.72, m, HOLZ, { rz: -s * 0.46 });
  for (const z of [-3, 0, 2.6]) { g.beam([-W, H, m + z], [W, H, m + z], 0.09, C.holz); g.beam([-W, H - 0.7, m + z], [0, H + 1.4, m + z], 0.08, C.holz); g.beam([W, H - 0.7, m + z], [0, H + 1.4, m + z], 0.08, C.holz); }
  g.at(0, 0, SCHIFF.z1 - 0.16, Math.PI, () => wand(g, mitTor([[-W, 0], [W, 0], [W, H], [-W, H]], TURMBOGEN), [], 0, PUTZ));
  // Chorbogen und Chor
  g.at(0, 0, SCHIFF.z0 + 0.16, 0, () => {
    wand(g, mitTor([[-W, 0], [W, 0], [W, H], [1.6, H + 1.4], [-1.6, H + 1.4], [-W, H]], spitz(4.2, 4.7)), [], 0, PUTZ);
    leiste(g, bogen(4.3, 4.76), 0.16, 0.08, 0, C.werk);
  });
  const R = CHOR.r - 0.27, b = R * Math.tan(Math.PI / 8) + 0.02;
  for (const k of [0.5, 0.75, 1, 1.25, 1.5]) g.at(Math.sin(k * Math.PI) * R, 0, CHOR.z + Math.cos(k * Math.PI) * R, k * Math.PI + Math.PI, () => wand(g, [[-b, 0], [b, 0], [b, 4.9], [-b, 4.9]], k > 0.6 && k < 1.4 ? [LICHT.schmal] : [], 0.04, PUTZ));
  g.at(0, 4.85, CHOR.z, Math.PI / 8, () => g.cyl(R + 0.15, R + 0.15, 0.08, 0, 0, 0, 0x3b4a7c, {}, 8));
  // Läufer, Stufe, Altar mit Tuch
  g.box(1.0, 0.02, 11.6, 0, 0.04, 0.6, 0x9c2f2b);
  g.box(3.6, 0.14, 2.4, 0, 0.02, CHOR.z - 0.3, C.werk);
  g.box(1.5, 0.75, 0.6, 0, 0.16, CHOR.z - 0.7, C.stein);
  g.box(1.62, 0.07, 0.72, 0, 0.9, CHOR.z - 0.7, 0xf6efe0);
  g.box(0.5, 0.5, 0.03, 0, 0.44, CHOR.z - 0.33, 0x3f78b8);
  for (const x of [-0.55, -0.32, 0.32, 0.55]) kerze(g, x, 0.97, CHOR.z - 0.7, 0.2 + Math.abs(x) * 0.2);
  // Großer Stern unter dem Chorbogen
  g.beam([0, 3.75, -5.3], [0, 5.6, -5.3], 0.012, C.eisen);
  for (const s of [0, Math.PI]) g.at(0, 0, -5.3, s, () => platte(g, stern(0.55, 0, 3.4, 8, 0.4), 0.1, 0, 0, 0, 0xffdf94, { glow: -1.6 }));
  // Baum rechts, Kanzel links
  g.at(2.25, 0.02, -4.4, 0, () => {
    g.cyl(0.09, 0.11, 0.4, 0, 0, 0, C.holz, {}, 6);
    for (const [y, r] of [[0.3, 0.85], [0.95, 0.68], [1.6, 0.5], [2.2, 0.32]] as const) g.cone(r, 1.05, 0, y, 0, C.tanne, {}, 9);
    for (let i = 0; i < 26; i++) { const y = 0.42 + i * 0.1, r = 0.8 * (1 - (y - 0.3) / 3.1); g.ball(0.045, Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r, i % 3 ? 0xffd890 : C.rot, { glow: i % 3 ? 2 : 0.4 }, 5); }
    platte(g, stern(0.22, 0, 3.32, 5), 0.04, 0, 0, 0, C.gold, { glow: 1.5 });
  });
  g.at(-2.3, 0, -4.3, 0.5, () => {
    g.cyl(0.12, 0.16, 1.0, 0, 0, 0, C.holz, {}, 8);
    g.cyl(0.52, 0.36, 0.85, 0, 1.0, 0, C.holzHell, {}, 8);
    g.cyl(0.58, 0.56, 0.08, 0, 1.85, 0, C.holz, {}, 8);
    g.box(0.4, 0.04, 0.3, 0, 1.96, 0.3, 0xf6efe0, { rx: 0.4 });
  });
  // Bänke
  for (let i = 0; i < REIHEN; i++) for (const s of [-1, 1]) g.at(s * 1.85, 0.04, reihe(i), 0, () => {
    g.box(2.3, 0.06, 0.4, 0, 0.36, 0, C.holzHell);
    g.box(2.3, 0.46, 0.05, 0, 0.4, 0.2, HOLZ, { rx: 0.08 });
    for (const e of [-1, 1]) g.box(0.07, 0.95, 0.5, e * 1.15, 0, 0.02, C.holz);
    if (i % 2 === 0) { g.cyl(0.03, 0.03, 0.62, -s * 1.15, 0.9, 0.02, C.eisen, {}, 5); g.cyl(0.05, 0.05, 0.2, -s * 1.15, 1.5, 0.02, 0xf7ead0, {}, 6); g.ball(0.05, -s * 1.15, 1.76, 0.02, 0xffb040, { sy: 1.7, glow: -3 }, 6); }
  });
  // Adventskranz unter der Decke
  g.at(0, 3.5, 0.6, 0, () => {
    g.torus(0.62, 0.1, 0, 0, 0, C.tanne, { rx: Math.PI / 2 });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.6; g.beam([Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [0, 1.8, 0], 0.012, C.rot); kerze(g, Math.cos(a) * 0.62, 0.06, Math.sin(a) * 0.62, 0.22, C.rot); }
  });
  for (const s of [-1, 1]) g.at(s * 0.72, 0, z0 - 0.05, 0, () => kranz(g, 0.2, s * 0.62, 2.3, -0.2));
  gast(g);
}
function kerze(g: Geo, x: number, y: number, z: number, h: number, c = 0xf7ead0): void {
  g.cyl(0.04, 0.04, h, x, y, z, c, {}, 7);
  g.ball(0.042, x, y + h + 0.055, z, 0xffb040, { sy: 1.8, glow: -3.2 }, 6);
}
/** Letzte Reihe, außen am Gang, wo es zieht: ein Schneemann mit Gesangbuch. */
function gast(g: Geo): void {
  g.at(0.98, 0.42, reihe(0) + 0.02, Math.PI, () => {
    g.ball(0.3, 0, 0.24, 0, 0xf4f8ff, { sy: 0.9 }, 10);
    g.ball(0.22, 0, 0.66, 0, 0xf4f8ff, {}, 10);
    g.ball(0.165, 0, 0.98, 0, 0xf4f8ff, {}, 10);
    g.torus(0.15, 0.05, 0, 0.82, 0, C.rot, { rx: Math.PI / 2 });
    g.box(0.1, 0.3, 0.05, 0.1, 0.52, -0.2, C.rot);
    // Den Hut hat er abgenommen, das gehört sich so.
    g.cyl(0.13, 0.13, 0.15, -0.42, 0, 0.02, 0x2a2521, {}, 10);
    g.cyl(0.21, 0.21, 0.02, -0.42, 0, 0.02, 0x2a2521, {}, 12);
    g.cone(0.03, 0.2, 0, 0.98, 0.15, 0xe8862a, { rx: Math.PI / 2 }, 6);
    g.box(0.3, 0.02, 0.2, 0, 0.62, 0.26, 0xf6efe0, { rx: 0.5 });
  });
  gedreht(g, [[0.34, 0], [0.24, 0.012], [0, 0.014]], 0.72, 0.062, reihe(0) - 0.25, 0xa8c6da, DRY, 12);
}
/** Eine sitzende Gestalt von hinten: Mantel, Schal, Mütze. Alle gleich viele Dreiecke, damit man abzählen kann. */
export function gemeinde(g: Geo): void {
  g.snow = 0;
  const mantel = [0x8c3830, 0x2f5d4a, 0x35506b, 0x7a5a8c, 0xb0702c, 0x4b5361], mütze = [0xc8302a, 0xe2b64c, 0x3f78b8, 0x3f9a62, 0xf0e2c4];
  PLÄTZE.forEach(([x, z], i) => g.at(x, 0.42, z, ((i * 5) % 7) * 0.06 - 0.18, () => {
    g.cyl(0.13, 0.21, 0.52, 0, 0, 0, mantel[(i * 5) % 6]!, {}, 7);
    g.cyl(0.12, 0.13, 0.07, 0, 0.5, 0, mütze[(i * 3 + 1) % 5]!, {}, 7);
    g.ball(0.15, 0, 0.68, 0, 0xe8b48c, {}, 7);
    g.ball(0.165, 0, 0.73, 0.02, mütze[(i * 3) % 5]!, { sy: 0.85 }, 7);
    g.ball(0.05, 0, 0.9, 0.02, 0xf6efe0, {}, 5);
  }));
}
