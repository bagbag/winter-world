import * as THREE from 'three';
import { schneemann } from './schneemann.ts';
import { clamp, lerp, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Part, Pose, V3, WindowSpot } from '../../model.ts';
import { WARE } from '../../model.ts';
import { LOOSE, begins, carry, ease, ends, grip, lift, within, type Place, type Step } from './ablauf.ts';
import type { Entwurf } from './entwurf.ts';
import { FY, GATE, GERUEST, HX, HZ, bretter, gezogen, spitze, waende } from './masse.ts';
import { C, DRY, hoop, PLATE, board, button, circle, measure, peg, pencil, pin, rect, ring, slab, stroke, write, type P2 } from './kit.ts';

/*
 * Ein Bauplatz: vom Bleistiftstrich bis zum Einzug, allein aus `bau` (0…1) abgeleitet.
 * Ursprung ist die Mitte des Grundstücks (14 × 12), die Allee liegt bei +z. Links steht das Haus, rechts der Bausatz.
 * Die leeren Bausatzrahmen kippen nacheinander in den Garten und bleiben dort als Beet liegen.
 */
export type BauState = { readonly bau: number };
/** Fahrspur vor dem Grundstück, von dort hebt der Kran jede Lieferung. */
export const STREET = 9.1;
const T = 0.14, OVER = 0.45, STOREY = 1.7;
const HALF = Math.PI / 2, RX = 0.95, RZ = -0.3, GAP = 0.24, BASE = 0.18, BAR = 0.15, AIR = 0.3;
/** Oberkante des verschneiten Gartens, knapp über den liegenden Rahmen */
const BEET = 0.2;
const REST: V3 = [0, 8.6, 5];

type Hole = { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly door?: boolean; readonly round?: boolean };
type Face = { readonly side: 0 | 1 | 2 | 3; readonly W: number; readonly full: number; readonly H: number; readonly gable: boolean; readonly holes: readonly Hole[]; readonly x: number; readonly z: number; readonly ry: number };
type Piece = { readonly name: string; readonly step: Step; readonly w: number; readonly h: number; readonly lying: boolean; readonly home: Place; readonly out: readonly [number, number]; readonly slot: number };

function measures(e: Entwurf) {
  const eave = 0.45 + e.floors * STOREY, k = e.rise / (e.d / 2), a = Math.atan(k), peak = eave + e.rise;
  return { eave, k, a, peak, run: e.w + 2 * OVER, slope: (e.d / 2 + OVER) / Math.cos(a), top: FY + peak + 0.2 };
}
function faces(e: Entwurf): Face[] {
  const { eave } = measures(e), col = [-0.31, 0, 0.31].map((q) => q * e.w), levels = Array.from({ length: e.floors }, (_, i) => 0.62 + 0.52 + i * STOREY);
  const win = (x: number, y: number): Hole => ({ x, y, w: 0.92, h: 1.04 });
  const front = levels.flatMap((y, l) => col.flatMap((x, i): Hole[] => (l === 0 && i === e.doorAt + 1 ? [{ x, y: 0.82, w: 1, h: 1.64, door: true }] : e.floors === 1 && i === 1 ? [] : [win(x, y)])));
  // Gegenüberliegende Seiten zählen von außen gesehen von links
  const back = levels.flatMap((y, l) => (l ? col : [col[0]!, col[2]!]).map((x) => win(x, y)));
  const side = [...levels.map((y) => win(0, y)), { x: 0, y: eave + 0.62, w: 0.62, h: 0.62, round: e.macke === 'knopffenster' }];
  const f = (s: Face['side'], W: number, full: number, holes: Hole[], x: number, z: number, ry: number): Face => ({ side: s, W, full, H: eave, gable: s % 2 === 1, holes, x: HX + x, z: HZ + z, ry });
  return [
    f(0, e.w, e.w + 0.05, front, 0, e.d / 2 - T, 0), f(1, e.d - 2 * T, e.d, side, e.w / 2 - T, 0, HALF),
    f(2, e.w, e.w + 0.05, back, 0, -e.d / 2 + T, Math.PI), f(3, e.d - 2 * T, e.d, side, -e.w / 2 + T, 0, -HALF),
  ];
}
const outline = (e: Entwurf, f: Face, W: number): P2[] => {
  const { eave, k, peak } = measures(e), h = f.gable ? eave + (e.d - W) * 0.5 * k : eave;
  return f.gable ? [[-W / 2, 0], [W / 2, 0], [W / 2, h], [0, peak], [-W / 2, h]] : [[-W / 2, 0], [W / 2, 0], [W / 2, h], [-W / 2, h]];
};

/** Höhe der Oberkante genau über der Mitte einer in ihrer Ebene gedrehten Platte: Dort greift der Haken. */
function above(p: readonly P2[], mid: number, rz: number): number {
  const c = Math.cos(rz), s = Math.sin(rz), q = p.map(([x, y]): P2 => [x * c - y * s, x * s + y * c]), x = -mid * s;
  let top = mid * c;
  q.forEach((a, i) => {
    const b = q[(i + 1) % q.length]!;
    if (a[0] !== b[0] && (a[0] - x) * (b[0] - x) <= 0) top = Math.max(top, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
  });
  return top;
}

/* ------------------------------------------------------------ Bausatzteile */
function wall(g: Geo, e: Entwurf, f: Face): void {
  g.add(slab(outline(e, f, f.W), T, f.holes.map((h) => (h.round ? circle(h.w / 2, h.x, h.y) : rect(h.x, h.y, h.w, h.door ? h.h - 0.02 : h.h)))), 0, 0, 0, 1, 1, 1, C.pappe, DRY);
  // Geprägte Rahmen, wie sie aus der Form kommen
  for (const h of f.holes) if (!h.round) for (const s of [-1, 1]) {
    g.box(0.07, h.h, 0.02, h.x + s * (h.w / 2 + 0.035), h.y - h.h / 2, T + 0.01, C.pappeDunkel, DRY);
    if (s > 0 || !h.door) g.box(h.w + 0.14, 0.07, 0.02, h.x, h.y + s * (h.h / 2 + 0.035) - 0.035, T + 0.01, C.pappeDunkel, DRY);
  }
}
/** Dachhälfte: Traufe unten bei y = 0, Außenseite nach +z */
function roofHalf(g: Geo, run: number, slope: number, color: number, z: number, depth: number, rows: number, tone: number): void {
  g.box(run, slope, depth, 0, 0, z + depth / 2, color, DRY);
  for (let i = 0; i < rows; i++) g.box(run + 0.02, 0.05, 0.04, 0, (i / rows) * slope + (i ? 0 : 0.01), z + depth + 0.01, tone, DRY);
}
/** Leerer Rahmen mit Angüssen. Die Stummel enden, wo das Teil saß. */
function sprue(g: Geo, p: Piece, e: Entwurf): void {
  const m = measures(e), W = p.lying ? p.h : p.w, H = p.lying ? p.w : p.h, L = W + 2 * AIR, R = H + 2 * AIR, z = 0.065;
  const bar = (x0: number, y0: number, x1: number, y1: number, w = BAR) => g.box(Math.abs(x1 - x0) + w, Math.abs(y1 - y0) + w, w * 0.7, (x0 + x1) / 2, Math.min(y0, y1) - w / 2, z, C.rahmen, DRY);
  const l = -L / 2 - BAR / 2, r = L / 2 + BAR / 2, b = BAR / 2, t = R + BAR * 1.5;
  bar(l, b, r, b);
  bar(l, t, r, t);
  bar(l, b, l, t);
  bar(r, b, r, t);
  const gate = (x: number, y: number, dx: number, dy: number, len = AIR) => bar(x, y, x + dx * len, y + dy * len, 0.075);
  if (p.lying) {
    const straight = m.eave * 0.5;
    for (const q of [0.12, 0.85]) for (const s of [0, 1]) gate(W / 2 - straight * 2 * q, s ? t : b, 0, s ? -1 : 1);
    for (const q of [0.25, 0.75]) gate(r, BAR + AIR + H * q, -1, 0);
    gate(l, BAR + AIR + H / 2, 1, 0);
    // In den Zwickeln am Giebel sitzen Kleinteile, die später niemand vermisst.
    for (const s of [0, 1]) {
      const y = s ? t - 0.62 : b + 0.62, x = l + 0.62;
      gate(l, y, 1, 0, 0.42);
      if (s) hoop(g, 0.24, 0.05, x + 0.05, y, z, C.rahmen, DRY);
      else g.box(0.34, 0.5, 0.06, x + 0.05, y - 0.25, z, C.rahmen, DRY);
    }
  } else {
    for (const q of [-0.36, 0.05, 0.38]) for (const s of [0, 1]) gate(W * q, s ? t : b, 0, s ? -1 : 1);
    for (const s of [-1, 1]) gate(s < 0 ? l : r, BAR + AIR + H * 0.45, -s, 0);
  }
  // Teilenummer
  g.box(0.62, 0.36, 0.07, l + 1.1, t, z, C.rahmen, DRY);
  write(g, `${'ABCDEF'[p.slot]}${e.nr}`, l + 1.1, t + 0.09, 0.2, { sheet: board(z + 0.05), w: 0.03 });
}

/* ------------------------------------------------------------- Holzgerippe */
const stick = (g: Geo, a: P2, b: P2, w: number, z: number, color: number = C.leiste): void => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  g.box(w, l, w, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - l / 2, z, color, { snow: 0, rz: -Math.atan2(b[0] - a[0], b[1] - a[1]) });
};
function gableFrame(g: Geo, e: Entwurf): void {
  const m = measures(e), w = 0.15, x = e.d / 2 - T - 0.1, h = m.eave - 0.14, ridge = m.peak - 0.3;
  for (const s of [-1, 1]) {
    stick(g, [s * x, 0], [s * x, h], w, 0);
    stick(g, [s * x, h], [0, ridge], w, 0.002, C.leisteDunkel);
    stick(g, [s * x, 0.55], [s * (x - 0.6), 0.07], w * 0.8, 0, C.leisteDunkel);
  }
  stick(g, [-x, 0.08], [x, 0.08], w * 0.9, 0);
  for (let l = 1; l <= e.floors; l++) stick(g, [-x, l * STOREY + 0.2], [x, l * STOREY + 0.2], w * 0.9, 0);
}
function purlins(g: Geo, e: Entwurf): void {
  const m = measures(e), z = e.d / 2 - T - 0.1, L = e.w - 0.5, w = 0.13;
  for (const s of [-1, 1]) {
    g.box(L, w, w, 0, m.eave - 0.2, s * z, C.leiste, DRY);
    for (const x of [-0.155, 0.155]) g.box(w, m.eave - 0.2, w, x * e.w, 0, s * z, C.leiste, DRY);
    // Sparren
    for (const x of [-0.17, 0.17]) g.at(x * e.w, 0, 0, HALF, () => stick(g, [s * z, m.eave - 0.1], [0, m.peak - 0.3], 0.11, 0));
  }
  g.box(L, w, w, 0, m.peak - 0.34, 0, C.leiste, DRY);
  if (e.floors > 1) g.box(e.w - 0.95, 0.08, e.d - 0.72, 0, STOREY + 0.24, 0, C.holz, DRY);
}

/* ---------------------------------------------------------------- Einrichtung */
const STOFF = { snow: 0, stuff: 'stoff' } as const, HOLZ = { snow: 0, stuff: 'holz' } as const;
/** Steht zur offenen Seite, Blick nach +z */
function furniture(g: Geo, e: Entwurf): void {
  const c = [WARE.papier, 0x9c4a3a, 0x4a7a5e, 0xc08a3a][e.nr % 4]!;
  g.box(3.5, 0.03, 2.2, 0, 0, 0, 0x8c3a34, STOFF);
  g.box(3.1, 0.03, 1.8, 0, 0.004, 0, 0xe2cfa6, STOFF);
  g.box(2.7, 0.03, 1.4, 0, 0.008, 0, 0x8c3a34, STOFF);
  g.at(-0.75, 0.04, 0.05, 0.35, () => {
    g.box(0.85, 0.32, 0.75, 0, 0.1, 0, c, STOFF);
    g.box(0.85, 0.75, 0.2, 0, 0.3, -0.34, c, STOFF);
    g.cyl(0.1, 0.1, 0.85, 0, 0.62, -0.34, c, { ...STOFF, rz: HALF }, 8);
    for (const s of [-1, 1]) g.box(0.16, 0.5, 0.72, s * 0.42, 0.12, 0.02, c, STOFF);
    g.box(0.5, 0.1, 0.5, 0, 0.42, 0.04, WARE.mehl, STOFF);
    for (const s of [-1, 1]) g.cyl(0.05, 0.04, 0.12, s * 0.34, 0, 0.3, C.holzDunkel, HOLZ, 6);
  });
  g.cyl(0.36, 0.36, 0.05, 0.3, 0.42, 0.42, C.holz, HOLZ, 12);
  g.cyl(0.05, 0.16, 0.42, 0.3, 0.03, 0.42, C.holzDunkel, HOLZ, 8);
  g.cyl(0.075, 0.06, 0.12, 0.38, 0.47, 0.44, WARE.band, DRY, 8);
  g.box(0.2, 0.03, 0.26, 0.17, 0.47, 0.38, WARE.papier, { snow: 0, ry: 0.4 });
  // Stehlampe
  g.cyl(0.18, 0.2, 0.05, -1.5, 0.03, -0.35, C.eisen, { snow: 0, stuff: 'metall' }, 10);
  g.beam([-1.5, 0.05, -0.35], [-1.5, 1.2, -0.35], 0.025, C.messing, { snow: 0, stuff: 'metall' });
  g.cyl(0.16, 0.3, 0.32, -1.5, 1.14, -0.35, 0xffd9a0, { snow: 0, glow: 1.6 }, 12);
  // Christbaum, schon geschmückt. Prioritäten.
  g.cyl(0.16, 0.12, 0.2, 1.35, 0.03, -0.3, WARE.band, DRY, 8);
  for (let i = 0; i < 3; i++) g.cone(0.42 - i * 0.1, 0.5, 1.35, 0.25 + i * 0.3, -0.3, 0x2f6a48, DRY, 9);
  for (let i = 0; i < 9; i++) g.ball(0.035, 1.35 + Math.cos(i * 2.4) * (0.38 - i * 0.032), 0.33 + i * 0.095, -0.3 + Math.sin(i * 2.4) * (0.38 - i * 0.032), i % 2 ? C.warm : WARE.band, { snow: 0, glow: i % 2 ? 2.2 : 0 }, 6);
  // Umzugskiste
  g.box(0.5, 0.38, 0.4, 1.15, 0.04, 0.62, 0xb98d5a, { snow: 0, ry: -0.2, stuff: 'putz' });
  g.box(0.08, 0.39, 0.41, 1.15, 0.04, 0.62, C.kreppband, { snow: 0, ry: -0.2, stuff: 'putz' });
}

/* ------------------------------------------------------------------ Schmuck */
/** Schrift an der Seitenwand, siehe `trims`: Wand mit der Teilenummer oder Preisschild */
const trimText = (g: Geo, e: Entwurf, f: Face): void => g.at(f.x, FY, f.z, f.ry, () => {
  if (e.macke === 'teilenummer') write(g, 'INNEN', -1.36, 1.5, 0.18, { sheet: board(T + 0.037), w: 0.035, color: C.pappeDunkel });
  else write(g, '3,99', -1.25, 1.44, 0.2, { sheet: board(T + 0.061), w: 0.035, color: WARE.band });
});
function trims(g: Geo, e: Entwurf, fs: readonly Face[]): void {
  const m = measures(e), z0 = T + 0.025;
  for (const f of fs) g.at(f.x, FY, f.z, f.ry, () => f.holes.forEach((h, i) => {
    if (h.round) return button(g, h.w * 0.62, h.x, h.y, T + 0.08, WARE.band, {});
    if (h.door) {
      g.box(h.w + 0.24, h.h + 0.12, 0.04, h.x, 0, z0 + 0.02, e.trim, DRY);
      g.box(h.w - 0.04, h.h - 0.04, 0.05, h.x, 0.02, z0 + 0.05, e.door, DRY);
      for (const s of [-1, 1]) for (const y of [0.18, 0.86]) g.box(0.3, 0.55, 0.025, h.x + s * 0.21, y, z0 + 0.085, e.door, { snow: 0, sx: 1 });
      g.ball(0.05, h.x + 0.38, 0.8, z0 + 0.1, C.messing, DRY, 7);
      hoop(g, 0.2, 0.06, h.x, 1.16, z0 + 0.1, 0x2f6a48, DRY);
      for (let q = 0; q < 5; q++) g.ball(0.035, h.x + Math.cos(q * 1.257) * 0.2, 1.16 + Math.sin(q * 1.257) * 0.2, z0 + 0.14, WARE.band, DRY, 5);
      return;
    }
    for (const s of [-1, 1]) {
      g.box(0.08, h.h + 0.16, 0.06, h.x + s * (h.w / 2 + 0.04), h.y - h.h / 2 - 0.08, z0 + 0.03, e.trim, DRY);
      g.box(h.w + 0.16, 0.08, s < 0 ? 0.16 : 0.07, h.x, h.y + s * (h.h / 2 + 0.04) - 0.04, z0 + (s < 0 ? 0.06 : 0.035), e.trim, { snow: s < 0 ? 1 : 0 });
    }
    if (h.w < 0.8) return;
    for (const s of [-1, 1]) {
      const wrong = e.macke === 'laden-verdreht' && f.side === 2 && i === 1 && s > 0;
      const o = { snow: 0, rz: wrong ? HALF : 0 }, x = h.x + s * (h.w / 2 + 0.24 + (wrong ? 0.24 : 0)), y = h.y - h.h / 2;
      g.box(0.28, h.h, 0.05, x, y, z0 + 0.025, e.door, o);
      if (!wrong) for (const q of [0.24, 0.72]) g.box(0.18, 0.09, 0.03, x, y + q, z0 + 0.055, e.trim, DRY);
    }
  }));
  const at = (side: 0 | 1 | 2 | 3, fn: () => void) => { const f = fs[side]!; g.at(f.x, FY, f.z, f.ry, fn); };
  // Laterne neben der Tür
  const door = fs[0]!.holes.find((h) => h.door)!;
  at(0, () => {
    g.box(0.1, 0.12, 0.05, door.x + 0.74, 1.4, z0 + 0.025, C.eisen, DRY);
    g.ball(0.085, door.x + 0.74, 1.34, z0 + 0.12, C.warm, { snow: 0, glow: 2.6 }, 8);
  });
  if (e.macke === 'obertuer') at(3, () => {
    // Die Treppe wird nachgeliefert.
    const y = STOREY + 0.18;
    g.box(0.96, 1.5, 0.06, 1.15, y, z0 + 0.03, e.trim, DRY);
    g.box(0.78, 1.4, 0.05, 1.15, y + 0.02, z0 + 0.07, e.door, DRY);
    g.ball(0.05, 1.42, y + 0.68, z0 + 0.11, C.messing, DRY, 7);
    g.box(0.7, 0.03, 0.09, 1.15, y - 0.04, z0 + 0.07, 0x8c5a34, { snow: 0.5 });
  });
  if (e.macke === 'preisschild') at(1, () => {
    g.cyl(0.38, 0.38, 0.03, -1.25, 1.55, z0 + 0.015, WARE.holz, { snow: 0, rx: HALF }, 18);
  });
  if (e.macke === 'teilenummer') at(1, () => {
    // Diese Wand ist mit der Innenseite nach außen montiert.
    hoop(g, 0.42, 0.03, 1.3, 1.5, z0, C.pappe, DRY);
    write(g, 'B5', 1.3, 1.32, 0.38, { sheet: board(z0 + 0.012), w: 0.05, color: C.pappeDunkel });
  });
  if (e.macke === 'geschenk') {
    // Einmal um das ganze Haus. Der Knoten hält auch die Wände.
    const y = FY + STOREY + 0.2;
    for (const s of [-1, 1]) {
      g.box(e.w + 0.2, 0.17, 0.04, HX, y, HZ + s * (e.d / 2 + 0.05), WARE.band, DRY);
      g.box(0.04, 0.17, e.d + 0.14, HX + s * (e.w / 2 + 0.05), y, HZ, WARE.band, DRY);
    }
    at(1, () => {
      for (const s of [-1, 1]) {
        hoop(g, 0.26, 0.09, s * 0.3, STOREY + 0.36, z0 + 0.1, WARE.band, { snow: 0, sy: 0.65, rz: s * 0.4 });
        g.box(0.13, 0.62, 0.03, s * 0.16, STOREY - 0.3, z0 + 0.09, WARE.band, { snow: 0, rz: s * 0.28 });
      }
      g.ball(0.13, 0, STOREY + 0.28, z0 + 0.12, WARE.band, DRY, 8);
    });
  }
  if (e.macke === 'wetterklammer') g.at(HX - e.w * 0.32, FY + m.peak + 0.1, HZ, 0.5, () => {
    g.beam([0, -0.2, 0], [0, 0.95, 0], 0.03, C.stahl, DRY);
    g.at(0, 0.62, 0, 0, () => {
      hoop(g, 0.2, 0.03, 0.45, 0.06, 0, C.stahl, { snow: 0, sx: 1.7 });
      hoop(g, 0.13, 0.03, 0.3, 0.06, 0, C.stahl, { snow: 0, sx: 1.8 });
      g.cone(0.13, 0.34, -0.5, 0.0, 0, WARE.band, { snow: 0, rz: HALF }, 4);
      g.beam([-0.4, 0.06, 0], [0.2, 0.06, 0], 0.025, C.stahl, DRY);
    });
  });
}
function masks(g: Geo, fs: readonly Face[]): void {
  for (const f of fs) g.at(f.x, FY, f.z, f.ry, () => {
    for (const h of f.holes) {
      const w = h.w + (h.door ? 0.34 : h.w > 0.8 ? 0.92 : 0.36), hh = h.h + (h.door ? 0.16 : 0.24), y = h.door ? 0.01 : h.y - hh / 2;
      g.box(w, hh, 0.2, h.x, y, T + 0.12, C.papier, DRY);
      for (const s of [-1, 1]) {
        g.box(0.1, hh + 0.08, 0.02, h.x + s * w * 0.48, y - 0.04, T + 0.23, C.kreppband, { snow: 0, rz: s * 0.015 });
        g.box(w + 0.1, 0.1, 0.02, h.x, y + (s > 0 ? hh - 0.1 : 0.02), T + 0.234, C.kreppband, { snow: 0, rz: 0.012 });
      }
    }
  });
}
function scaffold(g: Geo, e: Entwurf): void {
  // Zahnstocher und Eisstiele, unten bei y = 0, Wandseite bei z = 0
  const m = measures(e), W = e.w + 0.5, D = 0.9, top = m.eave + FY + 0.5, decks = bretter(e);
  const spike = (x: number, z: number) => {
    g.cyl(0.055, 0.055, top - 0.5, x, 0.25, z, C.spitze, DRY, 7);
    g.cone(0.055, 0.25, x, top - 0.25, z, C.spitze, DRY, 7);
    g.cone(0.055, -0.25, x, 0.25, z, C.spitze, DRY, 7);
  };
  for (const x of [-W / 2, 0, W / 2]) for (const z of [0, D]) spike(x, z);
  for (const y of decks) {
    for (let i = 0; i < 3; i++) {
      const w = W + 0.7, r = 0.13, z = 0.16 + i * 0.29;
      g.add(slab([[-w / 2 + r, -r], [w / 2 - r, -r], ...[-0.9, 0, 0.9].map((a): P2 => [w / 2 - r + Math.cos(a) * r, Math.sin(a) * r]), [w / 2 - r, r], [-w / 2 + r, r], ...[2.24, Math.PI, 4.04].map((a): P2 => [-w / 2 + r + Math.cos(a) * r, Math.sin(a) * r])], 0.06), 0, y + 0.06 + (i === 1 ? 0.004 : 0), z, 1, 1, 1, i === 1 ? 0xe9d2a4 : 0xdfc08c, { snow: 0, rx: HALF });
    }
    for (const x of [-W / 2, 0, W / 2]) {
      g.beam([x, y - 0.04, -0.15], [x, y - 0.04, D + 0.15], 0.045, C.spitze, DRY);
      for (const z of [0, D]) hoop(g, 0.09, 0.035, x, y - 0.03, z, WARE.band, { snow: 0, rx: HALF });
    }
    g.beam([-W / 2 - 0.2, y + 0.62, D], [W / 2 + 0.2, y + 0.62, D], 0.035, C.spitze, DRY);
  }
  g.beam([-W / 2, 0.15, D], [0, decks[0]!, D], 0.035, C.spitze, DRY);
  g.beam([0, 0.15, D], [W / 2, decks[0]!, D], 0.035, C.spitze, DRY);
  // Farbtopf und kleiner Pinsel auf dem Brett
  const y = decks[decks.length - 1]! + 0.07;
  g.cyl(0.17, 0.15, 0.26, 1.1, y, 0.5, C.stahl, DRY, 10);
  g.cyl(0.15, 0.15, 0.02, 1.1, y + 0.255, 0.5, e.wall, DRY, 10);
  g.beam([1.12, y + 0.2, 0.5], [1.4, y + 0.6, 0.55], 0.025, C.lack, DRY);
}
/** Künstlerpinsel; Borstenspitze im Ursprung, Stiel nach +z und unten */
function brush(g: Geo, color: number): void {
  const p = (t: number): V3 => [0, -t * 0.62, t * 0.78];
  g.beam(p(0), p(0.42), 0.13, color, DRY);
  g.beam(p(0.2), p(0.46), 0.145, 0x5a4334, DRY);
  g.beam(p(0.44), p(0.74), 0.15, C.stahl, DRY);
  for (const t of [0.5, 0.66]) g.beam(p(t), p(t + 0.04), 0.165, C.messing, DRY);
  g.beam(p(0.72), p(1.3), 0.09, C.lack, DRY);
  g.beam(p(1.28), p(1.75), 0.06, C.lack, DRY);
}

/* ------------------------------------------------------------------ Bauplatz */
export type Bauplatz = Model<BauState> & {
  readonly entwurf: Entwurf;
  /** Wo der Kran gerade anfasst, in Koordinaten des Grundstücks. `halten`: 0 Ruheplatz, 1 am Teil */
  readonly haken: (bau: number) => { readonly p: V3; readonly halten: number };
};
/** Diese Teile sieht man erst aus der Nähe. */
export const NEAR_PARTS: ReadonlySet<string> = new Set(['zier', 'eiszapfen', 'moebel', 'stift', 'pinsel', 'garten', 'band-l', 'band-r']);
/** Ab hier hängen die Scheiben, vorher bleiben `windows` aus. */
export const GLASS = begins('licht');
export const LIGHTS = { wohnzimmer: ends('moebel'), haustuer: GLASS } as const;

export function bauplatz(e: Entwurf): Bauplatz {
  const m = measures(e), fs = faces(e), rnd = makeRng(500 + e.nr), openSide = e.offen === 'vorn' ? 0 : 2, fixSide = openSide ? 0 : 2, sgn = openSide ? -1 : 1, turn = openSide ? Math.PI : 0;
  const parts: Part[] = [], poses: Record<string, (b: number) => Pose> = {}, holds = new Map<Step, (b: number) => V3>();
  const part = (name: string, draw: (g: Geo) => void, pose: (b: number) => Pose, at: V3 = [0, 0, 0], schrift?: (g: Geo) => void) => {
    parts.push({ name, at, draw, ...(schrift && { schrift }) });
    poses[name] = pose;
  };
  const street: V3 = [0, 1, STREET];
  /** Ist alles gestrichen, steckt das Rohe unsichtbar darunter und wird nicht mehr gezeichnet. */
  const hidden = (b: number) => within(b, 'farbe-3') >= 1, buried = (b: number) => within(b, 'schnee') >= 1;

  // 1 Zeichnung: vier Striche, dann Zimmer, Tür und Möbel
  const x0 = HX - e.w / 2, x1 = HX + e.w / 2, z0 = HZ - e.d / 2, z1 = HZ + e.d / 2, drawn = gezogen;
  const under = (b: number) => within(b, 'platte') < 1;
  waende(e).forEach(([p, q], i) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    part(`strich-${i}`, (g) => pencil(g, [[0, 0], [l, 0]], { w: 0.17, seed: e.nr * 9 + i, double: 0.13, over: 0.3 }), (b) => ({ ry: -Math.atan2(q[1] - p[1], q[0] - p[0]), sx: Math.max(0.001, drawn(b, i)), show: under(b) && drawn(b, i) > 0 }), [p[0], 0, p[1]]);
  });
  part('zimmer', (g) => {
    const wx = e.w * 0.52, d = e.d;
    pencil(g, [[wx, 0.1], [wx, d * 0.4]], { w: 0.1, seed: 3 });
    pencil(g, [[wx, d * 0.68], [wx, d - 0.1]], { w: 0.1, seed: 4 });
    pencil(g, [[wx, d * 0.5], [e.w - 0.1, d * 0.5]], { w: 0.1, seed: 5 });
    ring(g, wx, d * 0.4, d * 0.27, { from: HALF, to: Math.PI, n: 8, w: 0.07 });
    pencil(g, [[0.5, 0.5], [1.7, 0.5], [1.7, 1.5], [0.5, 1.5], [0.5, 0.5]], { w: 0.08, seed: 6 });
    ring(g, wx * 0.45, d * 0.68, 0.45, { w: 0.08, n: 12 });
  }, (b) => ({ sx: Math.max(0.001, drawn(b, 4)), show: under(b) && drawn(b, 4) > 0 }), [x0, 0, z0], (g) => {
    const mid = e.w * 0.76, label = (word: string, x: number, z: number, size: number) => write(g, word, x, z + (turn ? -0.5 : 0.5) * size, size, { w: size * 0.19, turn });
    label('SOFA', 1.1, 1.01, 0.26);
    label('BAD', mid, e.d * 0.26, 0.32);
    label(e.nr % 2 ? 'KEKSE' : 'BETT', mid, e.d * 0.78, 0.3);
  });
  part('stift', (g) => {
    g.cyl(0.075, 0.075, 0.95, 0, 0.22, 0, e.wall, DRY, 6);
    g.cyl(0.075, 0.022, 0.16, 0, 0.06, 0, C.spitze, DRY, 6);
    g.cyl(0.022, 0.002, 0.06, 0, 0, 0, C.graphit, DRY, 6);
    g.cyl(0.078, 0.078, 0.08, 0, 1.17, 0, C.messing, DRY, 8);
    g.cyl(0.07, 0.07, 0.12, 0, 1.25, 0, C.gummi, DRY, 8);
  }, (b) => {
    const p = spitze(e, b), t = within(b, 'zeichnung');
    return { x: p[0], y: p[1], z: p[2], rx: 0.35, rz: -0.3, show: t > 0 && t < 1 };
  });

  // Schwere Teile vom Fahrzeug
  const haul = (name: string, step: Step, draw: (g: Geo) => void, from: Place, to: Place, hook: V3, o: { out?: readonly [number, number]; until?: (b: number) => boolean; top?: number } = {}) => {
    const pose = (b: number) => carry(within(b, step), from, to, o.top ?? m.top, o.out);
    part(name, draw, (b) => ({ ...pose(b), show: within(b, step) > 0 && (o.until?.(b) ?? true) }));
    holds.set(step, (b) => { const p = pose(b); return [p.x! + hook[0], p.y! + hook[1], p.z! + hook[2]]; });
  };
  haul('platte', 'platte', (g) => {
    g.box(e.w + 0.5, FY, e.d + 0.5, 0, 0, 0, 0x9b8f80, { snow: 0.4 });
    for (let i = 1; i < 6; i++) g.box(e.w + 0.52, 0.02, e.d + 0.52, 0, i * 0.035, 0, i % 2 ? 0xb5a692 : 0x86796a, DRY);
    for (const s of [-1, 1]) g.cyl(0.1, 0.1, 0.015, s * (e.w / 2 + 0.12), FY, s * (e.d / 2 + 0.12), C.stahl, DRY, 8);
  }, { p: street, ry: 0 }, { p: [HX, 0, HZ] }, [0, FY, 0], { top: 5 });

  // 2 Gerippe: zwei Giebelrahmen kommen liegend und werden aufgerichtet
  const flat = (s: -1 | 1, b: number): Pose => {
    const up = ease(0.24, 0.78, within(b, s > 0 ? 'rahmen-r' : 'rahmen-l')), c = carry(within(b, 'holz'), { p: street }, { p: [HX, FY, HZ] }, 5);
    return { x: c.x! + s * (e.w / 2 - 0.33), y: c.y! + (1 - up) * (s > 0 ? 0.25 : 0.08), z: c.z, rz: s * (1 - up) * HALF, show: within(b, 'holz') > 0 };
  };
  for (const s of [-1, 1] as const) part(s < 0 ? 'rahmen-l' : 'rahmen-r', (g) => g.at(0, 0, 0, HALF, () => gableFrame(g, e)), (b) => (hidden(b) ? { show: false } : flat(s, b)));
  holds.set('holz', (b) => { const p = flat(1, b); return [p.x! - e.w / 2, p.y! + 0.1, p.z!]; });
  for (const [s, step] of [[1, 'rahmen-r'], [-1, 'rahmen-l']] as const) holds.set(step, (b) => {
    const p = flat(s, b), h = m.peak - 0.25;
    return [p.x! - Math.sin(p.rz!) * h, p.y! + Math.cos(p.rz!) * h, p.z!];
  });
  haul('pfetten', 'pfetten', (g) => purlins(g, e), { p: street }, { p: [HX, FY, HZ] }, [0, m.peak - 0.2, 0], { until: (b) => !hidden(b) });

  // 3 Bausatz: sechs Rahmen im Paket, der äußere zuerst
  const roofHome = (s: -1 | 1): Place => ({ p: [HX, FY + m.eave - OVER * m.k, HZ + s * (e.d / 2 + OVER)], ry: s > 0 ? 0 : Math.PI, rx: -s * (HALF - m.a) });
  const wallPiece = (name: string, step: Step, side: 0 | 1 | 2 | 3, slot: number): Piece => {
    const f = fs[side]!, n: P2 = [Math.sin(f.ry), Math.cos(f.ry)];
    return { name, step, w: f.W, h: f.gable ? m.peak : m.eave, lying: f.gable, home: { p: [f.x, FY, f.z], ry: side === 3 ? -HALF : f.ry }, out: [n[0] * 1.3, n[1] * 1.3], slot };
  };
  const pieces: Piece[] = [
    wallPiece('wand-links', 'wand-links', 3, 0), wallPiece('wand-rechts', 'wand-rechts', 1, 1), wallPiece('wand-fest', 'wand-fest', fixSide, 2),
    { name: 'dach-h', step: 'dach-h', w: m.run, h: m.slope, lying: false, home: roofHome(-1), out: [0, 0], slot: 3 },
    { name: 'dach-v', step: 'dach-v', w: m.run, h: m.slope, lying: false, home: roofHome(1), out: [0, 0], slot: 4 },
    wallPiece('wand-offen', 'wand-offen', openSide, 5),
  ];
  /** Das Paket dreht sich beim Abladen von der Fahrtrichtung in die Parkstellung. */
  const packed = (p: V3, b: number): { p: V3; ry: number } => {
    const c = carry(within(b, 'bausatz'), { p: [0, 1, STREET], ry: HALF }, { p: [RX + 0.6, 0, RZ] }, 5), a = c.ry!, dx = p[0] - RX - 0.6, dz = p[2] - RZ;
    return { p: [c.x! + dx * Math.cos(a) + dz * Math.sin(a), p[1] + c.y!, c.z! - dx * Math.sin(a) + dz * Math.cos(a)], ry: a };
  };
  const here = (b: number) => within(b, 'bausatz') > 0;
  part('klotz', (g) => {
    for (const s of [-1, 1]) {
      g.box(1.75, BASE, 0.5, 0, 0, s * 1.55, C.holz, { snow: 0.4 });
      for (let i = 0; i < 7; i++) g.box(0.1, 0.16, 0.5, -0.72 + i * GAP, BASE, s * 1.55, C.holzDunkel, DRY);
    }
  }, (b) => { const q = packed([RX + 0.6, 0, RZ], b); return { x: q.p[0], y: q.p[1], z: q.p[2], ry: q.ry, show: here(b) && !buried(b) }; });
  holds.set('bausatz', (b) => { const q = packed([RX + 0.6, 4.7, RZ], b); return q.p; });
  for (const p of pieces) {
    const x = RX + (5 - p.slot) * GAP, low = BASE + BAR + AIR, H = p.lying ? p.w : p.h, R = H + 2 * AIR + 2 * BAR;
    const rack: V3 = p.lying ? [x, low + p.w / 2, RZ - p.h / 2] : [x, low, RZ];
    part(`gitter-${p.slot}`, (g) => g.at(0, 0, 0, HALF, () => sprue(g, p, e)), (b) => {
      const q = packed([x, BASE, RZ], b), f = lift(within(b, p.step)), fall = clamp((f - 0.4) / 0.4), k = fall * fall, bump = f > 0.8 ? Math.abs(Math.sin((f - 0.8) * 22)) * (1 - f) * 0.12 : 0;
      // Der Schnee drückt den Stapel flach, sonst läge er halbmeterhoch im Garten.
      const flat = ease(0, 0.5, within(b, 'schnee'));
      return { x: q.p[0], y: lerp(q.p[1] + k * (0.11 + p.slot * 0.11), 0.06 + p.slot * 0.004, flat), z: q.p[2], ry: q.ry, rz: -k * (HALF + ((BASE + 0.02) / R) * (1 - flat)) + bump, show: here(b) && !(buried(b) && p.slot > 0 && p.slot < 4) };
    });
    const pose = (b: number): Pose => {
      const q = packed(rack, b), t = within(b, p.step);
      const c = carry(t, { p: q.p, ry: HALF + q.ry, rz: p.lying ? HALF : 0 }, p.home, m.top, p.out), k = lift(t);
      // Solange der Giebel schräg hängt, reicht seine Ecke tiefer als der Fuß: entsprechend höher tragen.
      return { ...c, y: c.y! + ease(0, 0.24, k) * (1 - ease(0.64, LOOSE, k)) * Math.abs(Math.sin(c.rz!)) * (p.w / 2) };
    };
    const f = p.name.startsWith('dach') ? null : fs[p.slot === 0 ? 3 : p.slot === 1 ? 1 : p.slot === 2 ? fixSide : openSide]!;
    part(p.name, (g) => (f ? wall(g, e, f) : roofHalf(g, p.w, p.h, C.pappe, 0, 0.12, 6, C.pappeDunkel)), (b) => ({ ...pose(b), show: here(b) && !(f && hidden(b)) }));
    holds.set(p.step, (b) => {
      const q = pose(b), v = new THREE.Vector3(0, p.lying ? p.h / 2 : p.h, 0).applyEuler(new THREE.Euler(q.rx, q.ry, q.rz));
      return [q.x! + v.x, q.y! + (f && p.lying ? above(outline(e, f, f.W), p.h / 2, q.rz!) : v.y), q.z! + v.z];
    });
  }

  // 4 Kamin und die ersten Bewohner, die nicht warten wollten
  const cx = HX + e.w * 0.24, cz = HZ - 0.55, cy = FY + m.peak - 0.55 * m.k - 0.35, tilt = e.macke === 'kamin-schief' ? 0.2 : 0;
  haul('kamin', 'kamin', (g) => g.at(0, 0, 0, 0, () => {
    const o = { snow: 0, rz: tilt };
    g.box(0.62, 1.5, 0.62, 0, 0, 0, 0x9a5a48, o);
    for (let i = 0; i < 4; i++) g.box(0.64, 0.03, 0.64, -Math.sin(tilt) * (i * 0.26 - 0.2), 0.5 + i * 0.26, 0, 0x7d4639, o);
    g.box(0.78, 0.14, 0.78, -Math.sin(tilt) * 0.78, 1.46, 0, 0x7d4639, { ...o, snow: 1 });
  }), { p: street }, { p: [cx, cy, cz] }, [0, 1.6, 0]);
  const fz = HZ + sgn * 0.45;
  haul('moebel', 'moebel', (g) => g.at(0, 0, 0, openSide ? Math.PI : 0, () => furniture(g, e)), { p: street }, { p: [HX, FY, fz] }, [0, 1.6, 0], { out: [0, sgn * (e.d / 2 + 1.6)], until: (b) => within(b, 'abkleben') < 1 });

  // 5 Gerüst, abkleben, streichen
  const gz = openSide ? HZ - e.d / 2 - GERUEST : HZ + e.d / 2 + GERUEST;
  const away = (b: number) => within(b, 'geruest-ab');
  const stand = (b: number): Pose => (away(b) > 0 ? carry(away(b), { p: [HX, 0, gz] }, { p: street }, m.top) : carry(within(b, 'geruest'), { p: street }, { p: [HX, 0, gz] }, m.top));
  part('geruest', (g) => g.at(0, 0, 0, openSide ? Math.PI : 0, () => scaffold(g, e)), (b) => ({ ...stand(b), show: within(b, 'geruest') > 0 && away(b) < 1 }));
  for (const s of ['geruest', 'geruest-ab'] as const) holds.set(s, (b) => { const p = stand(b); return [p.x!, p.y! + m.eave + FY + 0.5, p.z! + sgn * 0.45]; });
  const full = FY + m.peak + 0.5;
  part('masken', (g) => masks(g, fs), (b) => ({ y: -full * (1 - ease(0, 1, within(b, 'abkleben')) + ease(0.1, 1, within(b, 'licht'))), show: within(b, 'abkleben') > 0 && within(b, 'licht') < 1 }));
  part('zier', (g) => trims(g, e, fs), (b) => ({ show: within(b, 'abkleben') >= 1 }), [0, 0, 0], e.macke === 'teilenummer' || e.macke === 'preisschild' ? (g) => trimText(g, e, fs[1]!) : undefined);
  fs.forEach((f) => {
    const step = `farbe-${f.side}` as const;
    part(step, (g) => {
      g.add(slab(outline(e, f, f.full), 0.025), 0, 0, 0, 1, f.gable ? 0.995 : 1, 1, e.wall, DRY);
      if (!f.gable) g.box(f.full + 0.04, 0.16, 0.06, 0, 0, 0.025, e.trim, { snow: 0.4 });
    }, (b) => ({ ry: f.ry, sy: Math.max(0.001, ease(0, 1, within(b, step))), show: within(b, step) > 0 }), [f.x + Math.sin(f.ry) * T, FY, f.z + Math.cos(f.ry) * T]);
  });
  part('pinsel', (g) => brush(g, e.wall), (b) => {
    const f = fs.find((q) => { const t = within(b, `farbe-${q.side}`); return t > 0 && t < 1; });
    if (!f || f.side === openSide) return { show: false };
    const k = ease(0, 1, within(b, `farbe-${f.side}`)), h = f.gable ? m.peak : m.eave, y = k * h, half = (f.gable && y > m.eave ? ((m.peak - y) / m.k) : f.W / 2) - 0.2, t = within(b, `farbe-${f.side}`) * 9 % 1, u = Math.max(0, half) * (t < 0.5 ? 4 * t - 1 : 3 - 4 * t);
    const c = Math.cos(f.ry), s = Math.sin(f.ry), out = T + 0.05;
    return { x: f.x + u * c + out * s, y: FY + y, z: f.z - u * s + out * c, ry: f.ry, rx: y < 1 ? -(1 - y) * 0.65 : 0 };
  });
  for (const s of [-1, 1] as const) {
    const h = roofHome(s), o = { rx: h.rx, ry: h.ry };
    part(s > 0 ? 'dachfarbe-v' : 'dachfarbe-h', (g) => {
      roofHalf(g, m.run + 0.04, m.slope + 0.02, e.roof, 0.12, 0.05, 6, new THREE.Color(e.roof).multiplyScalar(0.72).getHex());
      if (s > 0) g.box(m.run + 0.08, 0.2, 0.19, 0, m.slope - 0.1, 0.105, e.roof, { snow: 0.6 });
      g.box(m.run + 0.12, 0.13, 0.3, 0, -0.05, 0.09, e.trim, DRY);
    }, (b) => ({ ...o, sy: Math.max(0.001, ease(s > 0 ? 0 : 0.5, s > 0 ? 0.5 : 1, within(b, 'dachfarbe'))), show: within(b, 'dachfarbe') > (s > 0 ? 0 : 0.5) }), h.p);
    // 6 Schnee
    const edge = Array.from({ length: 13 }, (_, i): P2 => [(i / 12 - 0.5) * (m.run - 0.05), 0.2 + rnd() * 0.22 + (i % 3 ? 0 : 0.12)]);
    part(s > 0 ? 'schnee-v' : 'schnee-h', (g) => g.add(slab([...edge, [m.run / 2, m.slope + 0.12], [-m.run / 2, m.slope + 0.12]], 0.22), 0, 0, 0, 1, 1, 1, C.schnee), (b) => {
      const n = 0.2, q = ease(0, 1, within(b, 'schnee'));
      return { ...o, y: Math.cos(m.a) * n, z: s * Math.sin(m.a) * n, sz: Math.max(0.001, q), show: q > 0 };
    }, h.p);
  }
  part('eiszapfen', (g) => {
    for (const s of [-1, 1]) for (let i = 0; i < 22; i++) if (rnd() > 0.25) g.cone(0.045, -0.12 - rnd() * 0.32, (i / 21 - 0.5) * (m.run - 0.2), 0, s * (e.d / 2 + OVER + 0.05), 0xc4e2f0, DRY, 5);
  }, (b) => ({ sy: Math.max(0.001, ease(0.4, 1, within(b, 'schnee'))), show: within(b, 'schnee') > 0.4 }), [HX, FY + m.eave - OVER * m.k + 0.05, HZ]);
  part('schneegarten', (g) => {
    // Füllt die Rahmen im Garten und legt sich an die Hauswand
    const L = m.run / 2 + 0.25, fill = Array.from({ length: 26 }, (_, i): P2 => { const t = (i / 26) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.8, n = 0.94 + rnd() * 0.09; return [4.05 + c * k * 2.45 * n, s * k * L * n]; });
    g.add(slab(fill, BEET), 0, 0, RZ, 1, 1, 1, C.schnee, { rx: -HALF });
    // Mit Gesicht zum Betrachter wie die Schrift
    g.at(2.3, BEET, RZ, turn, () => schneemann(g, e.nr), 0.9);
    for (let i = 0; i < 6; i++) g.ball(1, 2.5 + rnd() * 3.4, BEET - 0.06, RZ - 2.4 + rnd() * 4.8, C.schnee, { sy: 0.12 + rnd() * 0.12, sx: 0.7 + rnd() * 0.5 }, 8);
    for (let i = 0; i < 9; i++) {
      const s = i % 2 ? 1 : -1, x = HX - e.w / 2 + 0.3 + (i / 8) * (e.w - 0.6);
      if (s > 0 && Math.abs(x - HX - fs[0]!.holes.find((h) => h.door)!.x) < 1.1) continue;
      g.ball(1, x, 0, HZ + s * (e.d / 2 + 0.5), C.schnee, { sx: 0.9, sy: 0.3, sz: 0.5 }, 7);
    }
  }, (b) => ({ sy: Math.max(0.001, ease(0, 1, within(b, 'schnee'))), show: within(b, 'schnee') > 0 }));

  // 7 Vorgarten und Einweihung
  const dx = HX + fs[0]!.holes.find((h) => h.door)!.x, gate = GATE;
  haul('garten', 'garten', (g) => {
    for (const s of [-1, 1]) {
      g.box(0.2, 1.05, 0.2, dx + s * 0.95, 0, gate, e.trim, DRY);
      g.ball(0.17, dx + s * 0.95, 1.15, gate, C.schnee, {}, 9);
    }
    g.box(1.1, 0.05, 0.7, dx, 0.01, HZ + e.d / 2 + 0.72, 0x8c5a34, DRY);
    // Briefkasten aus einer Streichholzlänge und einem Fingerbreit Pappe
    g.box(0.1, 0.8, 0.1, dx + 1.65, 0, gate, C.holzDunkel, DRY);
    g.box(0.42, 0.32, 0.5, dx + 1.65, 0.8, gate, e.door, { snow: 1 });
    g.box(0.04, 0.24, 0.06, dx + 1.9, 0.98, gate + 0.1, WARE.band, DRY);
    // Blumentopf mit Tanne mitten im Beet
    g.at(4.1, BEET, RZ, 0, () => {
      g.cyl(0.42, 0.32, 0.5, 0, 0, 0, 0xb4623f, DRY, 12);
      for (let i = 0; i < 3; i++) g.cone(0.72 - i * 0.19, 0.95, 0, 0.45 + i * 0.52, 0, 0x2f6a48, { snow: 0.8 }, 10);
      for (let i = 0; i < 12; i++) g.ball(0.06, Math.cos(i * 2.4) * (0.68 - i * 0.045), 0.62 + i * 0.13, Math.sin(i * 2.4) * (0.68 - i * 0.045), i % 3 ? C.warm : 0xff8a6a, { snow: 0, glow: 2.2 }, 6);
    });
  }, { p: [0, 0.05, STREET - gate] }, { p: [0, 0, 0] }, [dx, 1.3, gate], { top: 4 });
  for (const s of [-1, 1] as const) part(s < 0 ? 'band-l' : 'band-r', (g) => {
    g.box(0.95, 0.16, 0.03, -s * 0.475, -0.08, 0, WARE.band, DRY);
    if (s > 0) {
      for (const q of [-1, 1]) hoop(g, 0.15, 0.05, -0.95 + q * 0.17, 0, 0.05, WARE.band, { snow: 0, sy: 0.7 });
      g.ball(0.08, -0.95, 0, 0.06, WARE.band, DRY, 7);
    }
  }, (b) => {
    const t = within(b, 'einzug'), cut = ease(0.55, 0.75, t);
    return { sx: Math.max(0.001, ease(0, 0.35, t)), rz: s * cut * 1.5, show: t > 0 };
  }, [dx + s * 0.85, 0.8, gate]);

  const windows: WindowSpot[] = fs.flatMap((f) => f.holes.filter((h) => !h.door).map((h, i): WindowSpot => {
    const c = Math.cos(f.ry), s = Math.sin(f.ry), o = T + (h.round ? 0.05 : 0.045);
    return { m: new THREE.Matrix4().makeRotationY(f.ry).setPosition(f.x + h.x * c + o * s, FY + h.y, f.z - h.x * s + o * c), w: h.w, h: h.h, kind: e.kinds[(f.side + i) % e.kinds.length]! };
  })).filter((w) => !(e.macke === 'knopffenster' && w.w < 0.8));

  return {
    name: `Bauplatz ${e.nr}`, entwurf: e,
    area: { x0: -7, x1: 7.3, z0: -6, z1: 6, top: FY + m.peak + 1.3 },
    schrift: (g) => {
      write(g, `HAUS ${e.nr}`, 3.4, openSide ? 4.4 : 5.2, 0.8, { w: 0.11, turn });
      write(g, e.w.toFixed(1).replace('.', ','), HX, z0 - (openSide ? 1.95 : 1.5), 0.34, { w: 0.055, turn });
    },
    // Der Strich bleibt, auch wenn der Sturm das Haus mitnimmt.
    base: (g) => {
      pencil(g, [[-6.8, 5.8], [-6.8, -5.8], [6.9, -5.8], [6.9, 5.8], [-6.8, 5.8]], { w: 0.14, seed: 40 + e.nr, dash: 0.7, sheet: { lying: true, level: 0.026 } });
    },
    detail: (g) => {
      for (const x of [-6.8, 6.9]) for (const z of [-5.8, 5.8]) pin(g, x, z, 0.75, [WARE.band, WARE.papier, WARE.glas, WARE.holz][(e.nr + (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)) % 4]!);
      // Vor dem Haus bleibt die Schnur offen: Hier gehen die Bauleute ein und aus.
      for (const z of [-5.8, 5.8]) for (const [a, b] of [[-6.8, -5.9], [0.7, 6.9]] as const) g.beam([a, 0.6, z], [b, 0.6, z], 0.012, C.faden, DRY);
      for (const x of [-5.9, 0.7]) for (const z of [-5.8, 5.8]) g.beam([x, 0, z], [x, 0.66, z], 0.03, C.holz, DRY);
      for (const x of [-6.8, 6.9]) g.beam([x, 0.6, -5.8], [x, 0.55, x < 0 ? 5.8 : 5.8], 0.012, C.faden, DRY);
      measure(g, [x0, z0 - 1.35], [x1, z0 - 1.35], 0.06);
      measure(g, [-6.35, z0], [-6.35, z1], 0.06);
      for (const s of [-0.5, 0.5]) pencil(g, [[dx + s, z1 + 0.3], [dx + s, 5.7]], { w: 0.07, seed: 60 + e.nr, dash: 0.35 });
      // Farbdose, der Deckel liegt daneben
      g.at(5.9, 0, 4.4, e.nr, () => {
        g.cyl(0.36, 0.36, 0.62, 0, 0, 0, 0xdfe3e6, DRY, 14);
        g.cyl(0.365, 0.365, 0.3, 0, 0.14, 0, e.wall, DRY, 14);
        hoop(g, 0.35, 0.035, 0, 0.62, 0, C.stahl, { snow: 0, rx: HALF });
        g.cyl(0.32, 0.32, 0.02, 0, 0.57, 0, e.wall, DRY, 14);
        g.cyl(0.38, 0.38, 0.05, 0.8, 0.01, 0.2, C.stahl, DRY, 14);
        g.cyl(0.33, 0.33, 0.02, 0.8, 0.055, 0.2, e.wall, DRY, 14);
        for (const [x, z, r] of [[0.42, -0.3, 0.12], [0.3, 0.42, 0.07]] as const) g.cyl(r, r, 0.03, x, 0.01, z, e.wall, DRY, 8);
      });
      g.at(6.1, 0, 5.3, 0.6, () => peg(g, 0.8));
      stroke(g, [4.4, 4.6], [5.2, 3.9], 0.05, PLATE);
    },
    parts, pose: ({ bau }) => Object.fromEntries(parts.map((p) => [p.name, poses[p.name]!(bau)])),
    lamps: [
      { x: HX - 1.2, y: 1.4, z: HZ + sgn * (e.d / 2 + 0.6), r: 4, color: C.warm, power: 0.7 },
      { x: dx + 0.4, y: 1.5, z: HZ + e.d / 2 + 1.2, r: 5, color: C.warm, power: 0.9 },
    ],
    windows, signs: [], smokes: [[cx - Math.sin(tilt) * 1.5, cy + 1.7, cz]],
    haken: (bau) => {
      for (const [step, fn] of holds) {
        const t = within(bau, step);
        if (t <= 0 || t >= 1) continue;
        const h = step === 'rahmen-r' || step === 'rahmen-l' ? ease(0, 0.22, t) * (1 - ease(0.79, 0.98, t)) : grip(t), p = fn(bau), y = Math.max(p[1], 0) + 0.1;
        // Erst seitlich anfahren, dann senken
        return { p: [lerp(REST[0], p[0], ease(0, 0.6, h)), lerp(Math.max(REST[1], y), y, ease(0.5, 1, h)), lerp(REST[2], p[2], ease(0, 0.6, h))], halten: h };
      }
      return { p: REST, halten: 0 };
    },
  };
}
