import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { HUE, WARM, dot, hoop, lampAt, line, match, moving, nothing, patch, pin, ring, seat, sheet, signAt, slat, still, turn, windowAt, type V3, area } from '../kit.ts';
import { GALLERY_Y, HATCH, HOIST_POST, SCOPE, STOOL } from './masse.ts';
import { barrel, coil, crate, lifebuoy } from '../clutter.ts';

/** Drei Garnrollen: Unterkante, Höhe, Scheibenradius, Garnradius, Garnfarbe */
const REELS = [
  { y: 0.4, h: 5, disc: 3.6, yarn: 3.12, color: HUE.band },
  { y: 5.4, h: 4.5, disc: 3, yarn: 2.58, color: HUE.cream },
  { y: 9.9, h: 4, disc: 2.45, yarn: 2.08, color: HUE.band },
] as const;
const RIM = 0.45;
/** Brennpunkt der Flamme */
export const FLAME: V3 = [0, 18.4, 0];
/** Gucklöcher: Winkel um den Turm, Höhe, Rolle */
const PEEPHOLES = [[-0.75, 3.5, 0], [0.8, 2.7, 0], [2.6, 3.2, 0], [0.12, 7.8, 1], [-1.9, 7.4, 1], [2.3, 7.9, 1], [-0.45, 11.9, 2], [1.5, 11.6, 2], [3.1, 11.9, 2]] as const;
const HOIST: V3 = [4.55, 15.75, 0];

const reel = (g: Geo, r: (typeof REELS)[number]): void => {
  const { y, h, disc: D, yarn: R } = r;
  for (const b of [y, y + h - RIM]) turn(g, [[D - 0.1, b], [D, b + 0.1], [D, b + RIM - 0.1], [D - 0.1, b + RIM], [0, b + RIM]], 0, 0, 0, HUE.wood, { seg: 36, snow: 0.8 });
  const rows = 10;
  turn(g, Array.from({ length: rows + 1 }, (_, i) => [R - 0.1 + 0.1 * Math.sin((i / rows) * Math.PI), y + RIM - 0.02 + ((h - 2 * RIM + 0.04) * i) / rows] as const), 0, 0, 0, r.color, { seg: 32, snow: 0, tint: (i) => (i % 2 ? 0.86 : 1), glow: 0.05 });
};
/** Einzelne Windungen über dem glatten Garn */
const windings = (g: Geo, r: (typeof REELS)[number]): void => {
  const n = Math.round((r.h - 2 * RIM) / 0.2), p = (r.h - 2 * RIM) / n, line: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const R = r.yarn + 0.02 + 0.03 * Math.sin((i / n) * Math.PI);
    line.push([R, r.y + RIM + i * p], [R + 0.075, r.y + RIM + (i + 0.5) * p]);
  }
  line.push([r.yarn + 0.02, r.y + r.h - RIM]);
  turn(g, line, 0, 0, 0, r.color, { seg: 40, soft: true, snow: 0, glow: 0.05, tint: (i) => (i % 2 ? 0.8 : 1) });
};

const base = (g: Geo): void => {
  // Mantelknopf als Fundament
  turn(g, [[4.9, 0], [5.05, 0.14], [5.05, 0.42], [4.9, 0.56], [4.6, 0.56], [4.35, 0.4], [0, 0.4]], 0, 0, 0, 0x2f5577, { seg: 40 });
  REELS.forEach((r) => reel(g, r));
  // Tür mit Trittstufen über die untere Scheibe
  for (let i = 0; i < 3; i++) g.box(1.5, 0.16 * (i + 1), 0.4, 0, 0.38, 4.5 - i * 0.36, HUE.woodDark);
  g.box(1.5, 0.3, 0.36, 0, 0, 5.22, HUE.woodDark, { snow: 0.6 });
  g.box(1.5, 2.25, 0.75, 0, 0.84, 2.98, HUE.wood, { snow: 0.6 });
  g.box(1.02, 1.75, 0.06, 0, 0.88, 3.36, HUE.paper, { snow: 0 });
  g.roof(1.9, 0.45, 1.1, 0, 3.05, 3.12, HUE.brass);
  for (const [a, y, i] of PEEPHOLES) g.box(0.92, 1.12, 0.4, Math.sin(a) * REELS[i].yarn, y - 0.56, Math.cos(a) * REELS[i].yarn, HUE.wood, { ry: a, snow: 0.7 });
  // Galerie auf Streichholzstreben
  turn(g, [[3.15, 13.88], [3.3, 13.94], [3.3, GALLERY_Y], [0, GALLERY_Y]], 0, 0, 0, HUE.woodDark, { seg: 36, snow: 0.35 });
  turn(g, [[0, 13.88], [3.15, 13.88]], 0, 0, 0, HUE.woodDark, { seg: 36 });
  for (const [x, z] of ring(12, 1)) g.beam([x * 2.1, 12.7, z * 2.1], [x * 3.05, 13.9, z * 3.05], 0.085, HUE.wood);
  for (const [x, z, a] of ring(16, 3.12, 0.196)) pin(g, x, GALLERY_Y, z, 0.98, Math.round(a * 2.55) % 2 ? HUE.band : HUE.flour, 0.04);
  for (const y of [0.45, 0.86]) hoop(g, 3.12, 0.035, 0, GALLERY_Y + y, 0, HUE.band, { seg: 36, snow: 0 });
  // Messingleuchter und Kerze
  turn(g, [[1.15, GALLERY_Y], [1.42, GALLERY_Y + 0.34], [1.34, GALLERY_Y + 0.36], [1.02, GALLERY_Y + 0.14], [0.9, GALLERY_Y + 0.14], [0.9, GALLERY_Y + 0.62], [0.99, GALLERY_Y + 0.7], [0.8, GALLERY_Y + 0.7]], 0, 0, 0, HUE.brass, { seg: 28, snow: 0.3 });
  turn(g, [[0.78, GALLERY_Y + 0.6], [0.76, 16.9], [0.8, 17.18], [0.68, 17.3], [0.5, 17.14], [0, 17.05]], 0, 0, 0, HUE.flour, { seg: 24, soft: true, snow: 0, glow: 0.12 });
  g.cyl(0.05, 0.05, 0.5, 0, 17, 0, HUE.ink, { snow: 0 }, 6);
  // Stopfnadel als Kranbalken für den Essenskorb
  g.beam([1.75, HOIST[1], 0], [4.75, HOIST[1], 0], 0.06, HUE.steel, { snow: 0.3 });
  g.beam([HOIST_POST[0], GALLERY_Y, 0], [HOIST_POST[0], HOIST[1] + 0.12, 0], 0.09, HUE.wood);
  g.beam([2.75, GALLERY_Y + 0.6, 0], [3.7, HOIST[1], 0], 0.05, HUE.wood);
  hut(g);
};

/** Wärterhaus: Streichholzschachtel mit aufgezogener Lade als Vorplatz */
const hut = (g: Geo): void => {
  const W = 3.7, H = 2.35, D = 4.2, S = 0x6b3f35;
  g.box(W, 0.22, D, 0, 0, -0.4, HUE.paper);
  g.box(W + 0.02, 0.12, D, 0, H, -0.4, HUE.paper, { snow: 0.45 });
  for (const s of [-1, 1]) {
    g.box(0.12, H - 0.1, D, s * (W / 2 - 0.06), 0.2, -0.4, HUE.paper);
    g.box(0.03, H * 0.62, D - 0.3, s * (W / 2 + 0.012), 0.5, -0.4, S, { snow: 0 });
  }
  // Lade: Rückwand hinten, Stube vorn, Rand als Brüstung
  g.box(W - 0.3, H - 0.2, 0.12, 0, 0.2, 1.1, HUE.cream);
  g.box(W - 0.3, H - 0.2, 0.12, 0, 0.2, -2.35, HUE.cream);
  g.box(W - 0.3, 0.34, 1.6, 0, 0, 1.95, HUE.card, { snow: 0.5 });
  for (const s of [-1, 1]) g.box(0.1, 0.55, 1.6, s * (W / 2 - 0.2), 0.34, 1.95, HUE.cream, { snow: 0.6 });
  for (const s of [-1, 1]) g.box(1.06, 0.55, 0.1, s * 1.17, 0.34, 2.7, HUE.cream, { snow: 0.6 });
  g.box(1.2, 0.16, 0.4, 0, 0, 2.95, HUE.woodDark);
  g.box(0.86, 1.6, 0.08, -0.75, 0.34, 1.18, HUE.band, { snow: 0 });
  g.box(1.02, 0.96, 0.08, 0.75, 0.78, 1.17, HUE.wood, { snow: 0.6 });
  // Etikett ohne Marke: Turm und Stern
  g.box(W * 0.72, 0.05, D * 0.7, 0, H + 0.1, -0.5, HUE.rule, { snow: 0.18 });
  g.cyl(0.16, 0.16, 1.15, 1.15, H + 0.1, -1.8, HUE.iron, {}, 8);
  turn(g, [[0.3, H + 1.2], [0.23, H + 1.42], [0, H + 1.5]], 1.15, 0, -1.8, HUE.brass, { seg: 12 });
};

/** Wäsche und Vorräte am Wärterhaus */
const hutDetail = (g: Geo): void => {
  const s = [[0, 0.5], [0.12, 0.16], [0.48, 0.15], [0.2, -0.06], [0.3, -0.4], [0, -0.2], [-0.3, -0.4], [-0.2, -0.06], [-0.48, 0.15], [-0.12, 0.16]] as const;
  for (let i = 0; i < 10; i++) {
    const [ax, ay] = s[i]!, [bx, by] = s[(i + 1) % 10]!;
    g.beam([ax * 1.3, 2.52, -1.1 - ay * 1.3], [bx * 1.3, 2.52, -1.1 - by * 1.3], 0.035, HUE.band, { snow: 0 });
  }
  for (const z of [0.25, 0.42]) g.box(1.9, 0.02, 0.07, 0, 2.5, z, HUE.ink, { snow: 0 });
  g.ball(0.05, -0.44, 1.1, 1.24, HUE.brass, { snow: 0 }, 6);
  patch(g, 0.4, 0.4, -0.75, 1.55, 1.225, 0xffc27a, { glow: 1.3 });
  g.box(0.05, 0.44, 0.03, -0.75, 1.33, 1.225, HUE.flour, { snow: 0 });
  g.box(1.1, 0.08, 0.2, 0.75, 0.74, 1.24, HUE.flour);
  g.at(1.2, 0.34, 2.2, 0, () => barrel.base(g), 0.55);
  // Streichholzstapel als Brennholz
  for (let y = 0; y < 4; y++) for (let i = 0; i < 6 - y; i++) match(g, [2.05, 0.09 + y * 0.15, -1.7 + (i + y / 2) * 0.17], [3, 0.09 + y * 0.15, -1.7 + (i + y / 2) * 0.17], 0.07);
};

const detail = (g: Geo): void => {
  REELS.forEach((r) => windings(g, r));
  // Dunkle Fuge zwischen Garn und Scheibe
  for (const r of REELS) for (const b of [r.y + RIM + 0.02, r.y + r.h - RIM - 0.02]) hoop(g, r.yarn + 0.05, 0.05, 0, b, 0, 0x7a2520, { seg: 32, snow: 0 });
  // Loses Garnende, läuft über die Stufe zur Klampe
  line(g, [[2.2, 1.1, 2.4], [2.75, 1.0, 2.6], [3, 0.5, 3], [3.5, 0.46, 3.3], [3.9, 0.46, 2.8], [4.25, 0.5, 2.2]], 0.05, HUE.band, { snow: 0 });
  match(g, [4.25, 0.5, 1.85], [4.25, 0.5, 2.6], 0.07);
  // Tür
  for (const s of [-1, 1]) g.box(0.14, 1.9, 0.12, s * 0.6, 0.86, 3.38, HUE.cream, { snow: 0 });
  g.box(1.34, 0.14, 0.12, 0, 2.7, 3.38, HUE.cream);
  g.ball(0.055, 0.36, 1.7, 3.42, HUE.brass, { snow: 0 }, 7);
  dot(g, 0.2, 0, 2.18, 3.4, 0xffc27a, { glow: 1.6 });
  hoop(g, 0.21, 0.035, 0, 2.18, 3.4, HUE.brass, { rx: Math.PI / 2, seg: 14, snow: 0 });
  for (const s of [-1, 1]) g.box(0.05, 1.7, 0.02, s * 0.25, 0.9, 3.395, 0x335f95, { snow: 0 });
  g.ball(0.12, 0, 3.72, 3.72, WARM, { glow: 4, snow: 0 }, 8);
  g.beam([0, 3.66, 3.6], [0, 3.84, 3.72], 0.025, HUE.iron);
  // Fensterläden und Simse
  for (const [a, y, i] of PEEPHOLES) {
    const R = REELS[i].yarn + 0.23, c = Math.cos(a), s = Math.sin(a);
    g.box(1.1, 0.1, 0.22, s * R, y - 0.62, c * R, HUE.cream, { ry: a });
    for (const k of [-1, 1]) g.box(0.26, 1, 0.06, s * (R - 0.02) + c * k * 0.57, y - 0.5, c * (R - 0.02) - s * k * 0.57, HUE.paper, { ry: a, snow: 0 });
  }
  // Galeriedielen, Luke mit Leiterholmen
  for (let i = -7; i <= 7; i++) {
    const z = i * 0.42, l = 2 * Math.sqrt(3.2 ** 2 - z * z);
    g.box(l, 0.06, 0.03, 0, GALLERY_Y - 0.022, z, 0x6e4a28, { snow: 0 });
  }
  g.box(0.78, 0.03, 0.78, HATCH[0], GALLERY_Y, HATCH[1], HUE.ink, { snow: 0 });
  g.box(0.8, 0.8, 0.06, -1.95, GALLERY_Y + 0.02, -1.54, HUE.wood, { rx: -0.2, snow: 0.3 });
  for (const s of [-1, 1]) g.beam([-1.95 + s * 0.22, GALLERY_Y, -0.86], [-1.95 + s * 0.22, GALLERY_Y + 0.75, -0.76], 0.035, HUE.wood);
  g.beam([-2.17, GALLERY_Y + 0.4, -0.81], [-1.73, GALLERY_Y + 0.4, -0.81], 0.03, HUE.wood);
  // Wachsnasen
  for (const [x, z, a] of ring(9, 0.79, 0.4)) {
    const l = 0.4 + ((a * 13) % 1.5);
    g.cyl(0.085, 0.11, l, x, 17.2 - l, z, HUE.flour, { glow: 0.12, snow: 0 }, 7);
    g.ball(0.125, x, 17.2 - l, z, HUE.flour, { glow: 0.12, snow: 0 }, 7);
  }
  g.torus(0.36, 0.09, 0, GALLERY_Y + 0.62, -1.3, HUE.brass, { ry: Math.PI / 2, snow: 0 });
  // Quasts Platz: Fernrohr, Hocker, Zeitung von gestern, Becher, Taschenlampe
  g.at(SCOPE.at[0], GALLERY_Y, SCOPE.at[1], SCOPE.ry, () => {
    for (const [x, z] of ring(3, 0.28)) g.beam([x, 0, z], [0, 0.85, 0], 0.028, HUE.wood);
    g.beam([0, 0.82, -0.36], [0, 1.02, 0.42], 0.085, HUE.brass);
    g.beam([0, 0.99, 0.32], [0, 1.05, 0.55], 0.115, HUE.band);
  });
  g.at(STOOL[0], GALLERY_Y, STOOL[1], -0.5, () => {
    turn(g, [[0.3, 0], [0.3, 0.06], [0.14, 0.1], [0.14, 0.36], [0.3, 0.4], [0.3, 0.46], [0, 0.46]], 0, 0, 0, HUE.woodDark, { seg: 14 });
    g.box(0.42, 0.03, 0.3, 0.02, 0.46, 0, HUE.flour, { ry: 0.4, snow: 0 });
    for (const z of [-0.08, 0, 0.08]) patch(g, 0.3, 0.025, 0.02 + z * 0.39, 0.51, z * 0.92, 0x5b5b5b, { rx: -Math.PI / 2, ry: 0.4 });
    g.cyl(0.08, 0.065, 0.16, 0.5, 0, 0.12, HUE.paper, { snow: 0 }, 9);
  });
  g.beam([-2.6, GALLERY_Y + 0.1, 0.6], [-2.35, GALLERY_Y + 0.1, 1.15], 0.075, HUE.iron, { snow: 0 });
  g.beam([-2.38, GALLERY_Y + 0.1, 1.08], [-2.3, GALLERY_Y + 0.1, 1.26], 0.12, HUE.brass, { snow: 0 });
  g.torus(0.13, 0.03, 4.72, HOIST[1], 0, HUE.steel, { ry: Math.PI / 2, snow: 0 });
  g.at(2.75, 0, 0, 0, () => { for (const y of [0.35, 0.45, 0.55]) hoop(g, 0.1, 0.03, 0, GALLERY_Y + y, 0, HUE.rope, { seg: 8 }); });
  seat(g, crate(HUE.flour).base, [[4.0, 0.42, -1.2, 0.3, 0.9]]);
  seat(g, crate(HUE.flour).detail, [[4.0, 0.42, -1.2, 0.3, 0.9]]);
  seat(g, (q) => { coil.base(q); coil.detail(q); }, [[-3.95, 0.42, 1.5, 0, 0.9]]);
  g.at(1.3, 1.95, 3.0, 0.42, () => { lifebuoy.base(g); lifebuoy.detail(g); }, 1.15);
};

/** Teelöffel als Spiegel: Mulde zeigt nach +z, dorthin geht der Strahl. */
const bowl = (u: number, v: number, k = 1, z = 0): V3 => {
  const a = u * Math.PI * 2, r = v, egg = 1 + 0.16 * Math.sin(a);
  return [Math.cos(a) * r * 0.98 * k * (1.08 - 0.1 * Math.sin(a)), 4.2 + Math.sin(a) * r * 1.28 * k * egg, -1.98 + r * r * 0.5 + z];
};
/** Drehung des Spiegels, Flamme an oder aus, ihr Flackern um 1, Höhe des Essenskorbs von 0 (Knopf) bis 1 (Galerie) */
export type LighthouseState = { readonly turn: number; readonly lit: boolean; readonly flicker: number; readonly basket: number };
/** Fuß des Korbs unten und sein Weg nach oben */
const BASKET = { low: 0.4, way: 13.9 } as const;
const parts = [
  {
    name: 'spiegel', at: [0, GALLERY_Y, 0],
    base: (g) => {
      sheet(g, 'löffel', 22, 5, (u, v) => bowl(u, v), 0xe6edf0, { flip: true, snow: 0, glow: 0.1 });
      sheet(g, 'löffelrücken', 22, 5, (u, v) => bowl(u, v, 1.03, -0.07), HUE.steel, { snow: 0.4 });
      sheet(g, 'löffelrand', 22, 1, (u, v) => bowl(u, 1, v ? 1.03 : 1, v ? -0.07 : 0), 0xe6edf0, { flip: true, snow: 0.3 });
      line(g, [[0, 3.1, -1.62], [0, 2.2, -1.72], [0, 1, -1.78], [0, 0.14, -1.72]], 0.11, HUE.steel, { snow: 0, sx: 1.4 });
    },
    detail: (g) => {
      slat(g, 0.9, 0.42, 0.08, 0, 0.55, -1.8, HUE.steel, { rz: Math.PI / 2, snow: 0 });
      hoop(g, 1.72, 0.04, 0, 0.05, 0, HUE.iron, { seg: 28, snow: 0 });
      for (const s of [-1, 1]) turn(g, [[0, -0.05], [0.12, -0.05], [0.12, 0.05], [0, 0.05]], s * 0.3, 0.14, -1.69, HUE.brass, { rz: Math.PI / 2, seg: 10, snow: 0 });
      g.beam([-0.36, 0.14, -1.69], [0.36, 0.14, -1.69], 0.05, HUE.iron, { snow: 0 });
    },
  },
  {
    name: 'schein', parent: 'spiegel', at: [0, 0, 0],
    base: (g) => sheet(g, 'schein', 22, 4, (u, v) => { const p = bowl(u, v * 0.86); return [p[0], p[1], p[2] + 0.03]; }, 0xffd9a0, { flip: true, snow: 0, glow: -1.1 }),
    detail: nothing,
  },
  {
    name: 'flamme', at: [0, 17.35, 0],
    base: (g) => {
      turn(g, [[0, 0], [0.26, 0.24], [0.36, 0.6], [0.28, 1.1], [0.12, 1.65], [0, 2.1]], 0, 0, 0, 0xffb64a, { seg: 16, soft: true, snow: 0, glow: -3.6 });
      turn(g, [[0.79, -1.1], [0.83, -0.6], [0.86, -0.16], [0.7, 0]], 0, 0, 0, 0xffc98a, { seg: 20, soft: true, snow: 0, glow: -0.5 });
      turn(g, [[3.0, -3.17], [1.45, -3.17]], 0, 0, 0, 0xb07a45, { seg: 28, snow: 0, glow: -0.55 });
    },
    detail: nothing,
  },
  {
    name: 'korb', at: [HOIST[0], BASKET.low, 0],
    base: (g) => turn(g, [[0.24, 0], [0.36, 0.42], [0.3, 0.42], [0.2, 0.06], [0, 0.06]], 0, 0, 0, HUE.rope, { seg: 12 }),
    detail: (g) => {
      for (const y of [0.1, 0.22, 0.34]) hoop(g, 0.255 + y * 0.28, 0.03, 0, y, 0, HUE.woodDark, { seg: 12 });
      line(g, [[-0.34, 0.4, 0], [-0.2, 0.75, 0], [0, 0.86, 0], [0.2, 0.75, 0], [0.34, 0.4, 0]], 0.025, HUE.woodDark);
      g.ball(0.17, -0.05, 0.4, 0.05, 0xc98a3e, { sx: 1.3 }, 8);
      g.cyl(0.06, 0.06, 0.36, 0.16, 0.2, -0.04, HUE.glass, { snow: 0 }, 7);
      g.box(0.3, 0.02, 0.26, -0.1, 0.42, -0.12, HUE.band, { rx: 0.5, snow: 0 });
    },
  },
  {
    name: 'korbseil', at: HOIST,
    base: (g) => g.box(0.035, 1, 0.035, 0, -1, 0, HUE.rope, { snow: 0 }),
    detail: nothing,
  },
] satisfies Parameters<typeof moving>[0]['parts'];

/** Leuchtturm Docht: 19,5 hoch, Flammenspitze. Tür nach +z. */
export const lighthouse = moving<LighthouseState>({
  name: 'Leuchtturm Docht', area: area(-5.1, 5.1, -5.1, 5.1, 19.9),
  base, detail, parts,
  pose: ({ turn: ry, lit, flicker, basket }) => ({
    spiegel: { ry }, schein: { show: lit }, flamme: { show: lit, sy: flicker, sx: 2 - flicker, sz: 2 - flicker },
    korb: { y: BASKET.way * basket }, korbseil: { sy: HOIST[1] - BASKET.low - BASKET.way * basket - 0.86 },
  }),
  windows: [
    ...PEEPHOLES.map(([a, y, i]) => windowAt(Math.sin(a) * (REELS[i].yarn + 0.215), y, Math.cos(a) * (REELS[i].yarn + 0.215), a, 0.7, 0.9, i === 2 ? KIND.pflanze : KIND.zufall)),
  ],
  lamps: [lampAt(0, 3.7, 4.4, 5.5, 0.7)],
  signs: [
    signAt('DOCHT', 0, 3.02, 3.72, 0, 1.15, 0.3, { bg: '#f0e3c6', fg: '#7a2520', px: 160 }),
  ],
});

/** Wärterhaus, Fenster und Vorplatz nach +z */
export const keepersHut = still({
  name: 'Wärterhaus', area: area(-1.9, 3.1, -2.5, 3.2, 3.8),
  base: hut, detail: hutDetail,
  windows: [windowAt(0.75, 1.26, 1.22, 0, 0.86, 0.8, KIND.leser)],
  lamps: [lampAt(0.2, 1.6, 2.65, 4.5, 0.6), lampAt(0.15, 1, -1, 3, 0.3)],
  smokes: [[1.15, 3.95, -1.8]],
  signs: [signAt('Quast. Tagsüber bitte leise.', 1.17, 0.62, 2.76, 0, 0.98, 0.3, { bg: '#f0e3c6', fg: '#2a2320', px: 200 })],
});
