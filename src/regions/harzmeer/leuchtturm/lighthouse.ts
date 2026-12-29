import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { HUE, WARM, dot, hoop, lampAt, line, match, moving, nothing, patch, pin, ring, seat, sheet, signAt, still, turn, windowAt, type V3, area } from '../kit.ts';
import { GALLERY_Y, HATCH, HOIST_POST, SCOPE, STOOL } from './masse.ts';
import { barrel, coil, crate, lifebuoy } from '../clutter.ts';
import { sash, wall } from '../raum.ts';
import { HUT_FRONT, STAIRWELL, hutSigns } from './stuben.ts';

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
/** Obere Spitze des Löffels, vom Turm aus bei Drehung 0 */
export const LÖFFELSPITZE = [GALLERY_Y + 5.62, -1.6] as const;
const HOIST: V3 = [4.55, 15.75, 0];

/** In der untersten Rolle sind die Gucklöcher echte Öffnungen ins Treppenhaus. */
const open = (i: number): readonly (readonly [a: number, y: number])[] => PEEPHOLES.filter((p) => i === 0 && p[2] === 0).map(([a, y]) => [a, y]);
/**
 * Garnmantel mit Öffnungen: Profil (Radius, Höhe) von unten nach oben, ausgespart sind Felder um (Winkel, Höhe), je Seite `half` breit und `tall` hoch.
 * `inward` kehrt die Schauseite nach innen.
 */
function mantle(g: Geo, profile: readonly (readonly [r: number, y: number])[], gaps: readonly (readonly [a: number, y: number])[], half: number, tall: number, color: number, o: Opt & { seg: number; inward?: boolean; tint?: (i: number) => number }): void {
  const wrap = (a: number) => ((a % TAU) + TAU) % TAU, rim = [...Array.from({ length: o.seg }, (_, i) => (i / o.seg) * TAU), ...gaps.flatMap(([a]) => [wrap(a - half), wrap(a + half)])].sort((a, b) => a - b);
  const pos: number[] = [], nor: number[] = [], col: number[] = [], s = o.inward ? -1 : 1;
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1]!, [r1, y1] = profile[i]!, l = Math.hypot(r1 - r0, y1 - y0), ny = (r0 - r1) / l, nr = (y1 - y0) / l, c = o.tint?.(i - 1) ?? 1;
    for (let k = 0; k < rim.length; k++) {
      const a = rim[k]!, b = k + 1 < rim.length ? rim[k + 1]! : TAU, m = (a + b) / 2, y = (y0 + y1) / 2;
      if (b - a < 1e-5 || gaps.some(([q, h]) => Math.abs(wrap(m - q + Math.PI) - Math.PI) < half && Math.abs(y - h) < tall)) continue;
      const v = (w: number, r: number, h: number) => { pos.push(Math.sin(w) * r, h, Math.cos(w) * r); nor.push(Math.sin(w) * nr * s, ny * s, Math.cos(w) * nr * s); col.push(c, c, c); };
      const q = [[a, r0, y0], [b, r0, y0], [b, r1, y1], [a, r0, y0], [b, r1, y1], [a, r1, y1]] as const;
      for (const [w, r, h] of o.inward ? [...q].reverse() : q) v(w, r, h);
    }
  }
  const f = new THREE.BufferGeometry();
  for (const [name, data] of [['position', pos], ['normal', nor], ['color', col]] as const) f.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  g.add(f, 0, 0, 0, 1, 1, 1, color, o);
}
/** Innenwand des Treppenhauses, gehört unter das Raumlicht */
export const stairwellSkin = (g: Geo): void => {
  const { r, floor, top } = STAIRWELL, holes = open(0), y = [floor, floor + 0.9, ...holes.flatMap(([, h]) => [h - 0.48, h + 0.48]), top].sort((a, b) => a - b);
  mantle(g, y.map((h) => [r, h] as const), holes, 0.4 / r, 0.48, 0xe9d3a4, { seg: 28, inward: true, stuff: 'latten' });
};
const reel = (g: Geo, r: (typeof REELS)[number], i: number): void => {
  const { y, h, disc: D, yarn: R } = r;
  for (const b of [y, y + h - RIM]) turn(g, [[D - 0.1, b], [D, b + 0.1], [D, b + RIM - 0.1], [D - 0.1, b + RIM], [0, b + RIM]], 0, 0, 0, HUE.wood, { seg: 36, snow: 0.8 });
  const rows = 10, low = y + RIM - 0.02, tall = h - 2 * RIM + 0.04, gaps = open(i);
  const cuts = [...Array.from({ length: rows + 1 }, (_, k) => k / rows), ...gaps.flatMap(([, q]) => [(q - 0.5 - low) / tall, (q + 0.5 - low) / tall])].sort((a, b) => a - b);
  mantle(g, cuts.map((t) => [R - 0.1 + 0.1 * Math.sin(t * Math.PI), low + tall * t] as const), gaps, 0.41 / R, 0.5, r.color, { seg: 32, snow: 0, tint: (k) => (Math.floor(((cuts[k]! + cuts[k + 1]!) / 2) * rows) % 2 ? 0.86 : 1), glow: 0.05 });
};
/** Einzelne Windungen über dem glatten Garn */
const windings = (g: Geo, r: (typeof REELS)[number], i: number): void => {
  const n = Math.round((r.h - 2 * RIM) / 0.2), p = (r.h - 2 * RIM) / n, line: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const R = r.yarn + 0.02 + 0.03 * Math.sin((i / n) * Math.PI);
    line.push([R, r.y + RIM + i * p], [R + 0.075, r.y + RIM + (i + 0.5) * p]);
  }
  line.push([r.yarn + 0.02, r.y + r.h - RIM]);
  mantle(g, line, open(i), 0.44 / r.yarn, 0.56, r.color, { seg: 32, snow: 0, glow: 0.05, tint: (k) => (k % 2 ? 0.8 : 1) });
};

const base = (g: Geo): void => {
  // Mantelknopf als Fundament
  turn(g, [[4.9, 0], [5.05, 0.14], [5.05, 0.42], [4.9, 0.56], [4.6, 0.56], [4.35, 0.4], [0, 0.4]], 0, 0, 0, 0x2f5577, { seg: 40 });
  REELS.forEach((r, i) => reel(g, r, i));
  // Tür mit Trittstufen über die untere Scheibe
  for (let i = 0; i < 3; i++) g.box(1.5, 0.16 * (i + 1), 0.4, 0, 0.38, 4.5 - i * 0.36, HUE.woodDark);
  g.box(1.5, 0.3, 0.36, 0, 0, 5.22, HUE.woodDark, { snow: 0.6 });
  g.box(1.5, 2.25, 0.75, 0, 0.84, 2.98, HUE.wood, { snow: 0.6 });
  g.box(1.02, 1.75, 0.06, 0, 0.88, 3.36, HUE.paper, { snow: 0 });
  g.roof(1.9, 0.45, 1.1, 0, 3.05, 3.12, HUE.brass);
  for (const [a, y, i] of PEEPHOLES) {
    const x = Math.sin(a) * REELS[i].yarn, z = Math.cos(a) * REELS[i].yarn;
    if (i) g.box(0.92, 1.12, 0.4, x, y - 0.56, z, HUE.wood, { ry: a, snow: 0.7 });
    else g.at(x, y, z, a, () => { wall(g, -0.46, 0.46, -0.56, 0.56, -0.02, 0.44, [[-0.35, 0.35, -0.45, 0.45]], HUE.wood, { snow: 0.7 }); sash(g, [-0.35, 0.35, -0.45, 0.45], 0.16, 2, 2, HUE.flour, 0.05, { snow: 0 }); });
  }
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
  wall(g, -W / 2 + 0.15, W / 2 - 0.15, 0.2, H, 1.095, 0.13, HUT_FRONT, HUE.cream);
  g.box(W - 0.3, H - 0.2, 0.12, 0, 0.2, -2.35, HUE.cream);
  g.box(W - 0.3, 0.34, 1.6, 0, 0, 1.95, HUE.card, { snow: 0.5 });
  for (const s of [-1, 1]) g.box(0.1, 0.55, 1.6, s * (W / 2 - 0.2), 0.34, 1.95, HUE.cream, { snow: 0.6 });
  for (const s of [-1, 1]) g.box(1.06, 0.55, 0.1, s * 1.17, 0.34, 2.7, HUE.cream, { snow: 0.6 });
  g.box(1.2, 0.16, 0.4, 0, 0, 2.95, HUE.woodDark);
  wall(g, -1.18, -0.32, 0.34, 1.94, 1.18, 0.08, HUT_FRONT.slice(0, 1).map(([a, b, c, d]) => [a + 0.005, b - 0.005, c + 0.005, d - 0.005] as const), HUE.band, { snow: 0 });
  const [x0, x1, y0, y1] = HUT_FRONT[1]!;
  sash(g, [x0 - 0.08, x1 + 0.08, y0 - 0.08, y1 + 0.08], 1.17, 1, 1, HUE.wood, 0.1, { snow: 0.6 });
  sash(g, [x0, x1, y0, y1], 1.15, 2, 2, HUE.flour);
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
  g.box(0.04, 0.48, 0.05, -0.75, 1.28, 1.19, HUE.flour, { snow: 0 });
  g.box(1.74, 0.07, 0.2, 0.75, 0.8, 1.24, HUE.flour);
  g.at(1.2, 0.34, 2.2, 0, () => barrel.base(g), 0.55);
  // Streichholzstapel als Brennholz
  for (let y = 0; y < 4; y++) for (let i = 0; i < 6 - y; i++) match(g, [2.05, 0.09 + y * 0.15, -1.7 + (i + y / 2) * 0.17], [3, 0.09 + y * 0.15, -1.7 + (i + y / 2) * 0.17], 0.07);
};

const detail = (g: Geo): void => {
  REELS.forEach((r, i) => windings(g, r, i));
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
  return [Math.cos(a) * r * 0.9 * k * (1.08 - 0.1 * Math.sin(a)), 4.2 + Math.sin(a) * r * 1.28 * k * egg, -1.98 + r * r * 0.5 + z];
};
/** Mitte der Mulde auf dem Rücken */
const RÜCKEN: V3 = [0, 4.2, -2.05];
/** Der Stiel ist unten breit und rund, in der Mitte schmal und läuft als Zunge auf den Rücken der Mulde aus. Höhe, halbe Breite, Tiefe */
const STIEL = [[0.06, 0.12, -1.72], [0.14, 0.33, -1.74], [0.4, 0.42, -1.77], [0.75, 0.36, -1.79], [1.15, 0.2, -1.79], [1.9, 0.14, -1.76], [2.5, 0.16, -1.72], [2.85, 0.23, -1.68], [3.12, 0.3, -1.63], [3.36, 0.27, -1.71], [3.6, 0.19, -1.85], [3.85, 0.02, -1.96]] as const;
/** Eine Seite des Stiels, `z` vor oder hinter seiner Mitte, vom Fuß bis zur Stufe `bis` */
const band = (g: Geo, key: string, z: number, bis: number, color: number, o: Opt & { flip?: boolean }): void =>
  sheet(g, key, 2, bis, (u, v) => { const [y, b, t] = STIEL[Math.round(v * bis)]!, k = u * 2 - 1; return [k * b, y, t + z * (1 - 0.35 * Math.abs(k))]; }, color, { snow: 0, ...o });
/** Drehung des Spiegels, Flamme an oder aus, ihr Flackern um 1, Höhe des Essenskorbs von 0 (Knopf) bis 1 (Galerie) */
export type LighthouseState = { readonly turn: number; readonly lit: boolean; readonly flicker: number; readonly basket: number; /** Taschenlampe auf dem Rücken des Löffels und im obersten Fenster, 0 bis 1 */ readonly tasche: number; readonly fenster: boolean };
/** Fuß des Korbs unten und sein Weg nach oben */
const BASKET = { low: 0.4, way: 13.9 } as const;
const parts = [
  {
    name: 'spiegel', at: [0, GALLERY_Y, 0],
    base: (g) => {
      sheet(g, 'löffel', 22, 5, (u, v) => bowl(u, v), 0xe6edf0, { flip: true, snow: 0, glow: 0.1 });
      sheet(g, 'löffelrücken', 22, 5, (u, v) => bowl(u, v, 1.03, -0.07), HUE.steel, { snow: 0.1, stuff: 'metall' });
      sheet(g, 'löffelrand', 22, 1, (u, v) => bowl(u, 1, v ? 1.03 : 1, v ? -0.07 : 0), 0xe6edf0, { flip: true, snow: 0.3 });
      band(g, 'stielrücken', -0.08, STIEL.length - 1, HUE.steel, { flip: true, stuff: 'metall' });
      // Vorn endet er an der Mulde.
      band(g, 'stielfront', 0.08, 8, 0xe6edf0, {});
    },
    detail: (g) => {
      // Gravur am breiten Ende: ein Q wie Quast
      hoop(g, 0.17, 0.018, 0, 0.5, -1.86, HUE.iron, { rx: Math.PI / 2, seg: 14, snow: 0 });
      g.beam([-0.06, 0.42, -1.865], [-0.18, 0.31, -1.865], 0.018, HUE.iron, { snow: 0 });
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
    // Quasts Taschenlampe leuchtet den Löffel von hinten an: ein runder Schein, der nach außen verblasst und sich an den Rücken schmiegt.
    name: 'lichtfleck', parent: 'spiegel', at: RÜCKEN,
    base: (g) => {
      for (const [r, vor, farbe, glow] of [[0.62, 0.03, 0x9a958a, -0.3], [0.48, 0.04, 0xd0ab70, -0.7], [0.3, 0.05, 0xffdf9e, -1.7]] as const)
        sheet(g, `lichtfleck${r}`, 18, 3, (u, v) => { const x = Math.cos(u * Math.PI * 2) * r * v, y = Math.sin(u * Math.PI * 2) * r * v; return [x, y, 0.5 * ((x / 0.9) ** 2 + (y / 1.28) ** 2) - vor]; }, farbe, { snow: 0, glow });
    },
    detail: nothing,
  },
  {
    // Dieselbe Lampe im Treppenhaus, wenn Sturm ist
    name: 'fensterlicht', at: [Math.sin(-0.45) * (REELS[2].yarn + 0.235), 11.9, Math.cos(-0.45) * (REELS[2].yarn + 0.235)],
    base: (g) => patch(g, 0.68, 0.88, 0, 0, 0, 0xffdf9e, { ry: -0.45, glow: -2.4 }),
    detail: nothing,
  },
  {
    name: 'flamme', at: [0, 17.35, 0],
    base: (g) => {
      turn(g, [[0, 0], [0.26, 0.24], [0.36, 0.6], [0.28, 1.1], [0.12, 1.65], [0, 2.1]], 0, 0, 0, 0xffb64a, { seg: 16, soft: true, snow: 0, glow: -3.6 });
    },
    detail: nothing,
  },
  {
    // Warmes Wachs unter der Flamme. Eigenes Teil mit den Ecken der Kerze: Mit der Flamme gestreckt schnitte es bei jedem Flackern anders durch das Wachs.
    name: 'wachsschein', at: [0, 17.35, 0],
    base: (g) => turn(g, [[0.785, -1.1], [0.79, -0.45], [0.83, -0.17], [0.71, -0.03]], 0, 0, 0, 0xffc98a, { seg: 24, soft: true, snow: 0, glow: -0.5 }),
    detail: nothing,
  },
  {
    // Schein auf den Dielen. Eigenes Teil: Mit der Flamme gestreckt höbe er sich über die Füße.
    name: 'bodenschein', at: [0, GALLERY_Y + 0.012, 0],
    base: (g) => turn(g, [[3.0, 0], [1.45, 0]], 0, 0, 0, 0xb07a45, { seg: 28, snow: 0, glow: -0.55 }),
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
  pose: ({ turn: ry, lit, flicker, basket, tasche, fenster }) => ({
    spiegel: { ry }, lichtfleck: { show: !fenster && tasche > 0.05, sx: tasche, sy: tasche, sz: tasche * tasche }, fensterlicht: { show: fenster && tasche > 0.3 }, schein: { show: lit }, bodenschein: { show: lit }, wachsschein: { show: lit }, flamme: { show: lit, sy: flicker, sx: 2 - flicker, sz: 2 - flicker },
    korb: { y: BASKET.way * basket }, korbseil: { sy: HOIST[1] - BASKET.low - BASKET.way * basket - 0.86 },
  }),
  windows: [
    ...PEEPHOLES.filter(([, , i]) => i > 0).map(([a, y, i]) => windowAt(Math.sin(a) * (REELS[i].yarn + 0.215), y, Math.cos(a) * (REELS[i].yarn + 0.215), a, 0.7, 0.9, i === 2 ? KIND.pflanze : KIND.zufall)),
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
  // Nur der Schein auf dem Vorplatz; drinnen leuchtet das Raumlicht (stuben.ts).
  lamps: [lampAt(0.2, 1.6, 2.65, 4.5, 0.6)],
  smokes: [[1.15, 3.95, -1.8]],
  signs: [signAt('Quast. Tagsüber bitte leise.', 1.17, 0.62, 2.76, 0, 0.98, 0.3, { bg: '#f0e3c6', fg: '#2a2320', px: 200 }), ...hutSigns],
});
