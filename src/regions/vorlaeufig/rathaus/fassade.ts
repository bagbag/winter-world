import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { kerze, polster } from '../../einrichtung.ts';
import { C, DRY, WARE, WARES, arch, board, carton, circle, cross, flat, jarLamp, lamp, lath, lights, line, mirror, pencil, pin, plate, rect, rod, sag, sheet, slab, tape, turn, type Model, type P2, type V3 } from './kit.ts';
import { glockenschwung } from '../kalender.ts';
import { PORTAL } from './lage.ts';

/**
 * Rathaus: vorn Prunk, hinten Pappe. Eine einzige Platte, Vorderseite bei z = 0,2, Rückseite bei z = −0,1.
 * Der linke Turm steht, der rechte ist erst gezeichnet. Dahinter wohnt die Bürgermeisterin im Freien.
 */
export type RathausState = {
  readonly kuckuck?: Kuckuck;
  /** Uhrzeit 0…24 */ readonly hour: number;
  readonly time: number;
  /** Portal 0 zu … 1 offen */ readonly door: number;
};

const FRONT = 0.2, BACK = -0.1, SILL = PORTAL.y, TOWER = -6.1, CLOCK = 9.64;

/* ------------------------------------------------------------- Umrisse */
const volute: readonly P2[] = [[3.95, 7.8], [3.62, 7.9], [3.34, 8.2], [3.32, 8.6], [3.05, 8.75], [2.75, 9.1], [2.6, 9.6], [2.55, 10.2], [2.9, 10.25], [2.9, 10.6]];
const crown: readonly P2[] = Array.from({ length: 9 }, (_, i) => [Math.cos((i / 16) * Math.PI) * 2.5, 10.6 + Math.sin((i / 16) * Math.PI) * 1.75]);
const gable: readonly P2[] = [...volute, ...crown];
const outline: readonly P2[] = [[-7.4, 0], [7.4, 0], [7.4, 7.8], ...gable, ...mirror(gable).slice(1), [-4.8, 7.8], [-4.8, 11.3], [-7.4, 11.3]];
const onion: readonly P2[] = [[1.62, 11.3], [1.62, 11.55], [1.2, 11.7], [1.45, 12.1], [1.6, 12.6], [1.45, 13.1], [1, 13.55], [0.5, 13.85], [0.22, 14.2], [0.12, 14.9]];

type Hole = { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly round: boolean };
const low: readonly Hole[] = [-5.75, -3.1, 3.1, 5.75].map((x) => ({ x, y: 1.75, w: 1.3, h: 1.95, round: false }));
const high: readonly Hole[] = [-5.75, -3.1, 3.1].map((x) => ({ x, y: 5.05, w: 1.25, h: 1.95, round: true }));
const openings = [...low, ...high];
/** Dieses Fenster gibt es bisher nur als Zeichnung. */
const LATER = { x: 5.75, y: 5.05, w: 1.25, h: 1.95 } as const;
const cut = (h: Hole): P2[] => (h.round ? arch(h.x, h.y, h.w, h.h) : rect(h.x, h.y, h.w, h.h));
const holes = [...openings.map(cut), arch(0, SILL, 2.3, 3.2, 12), rect(0, 4.75, 1.5, 2.2), arch(TOWER, 8.7, 1.25, 1.75)];

/** Bleistiftlinie auf einer Fläche nach +z */
const stroke = (g: Geo, pts: readonly P2[], z: number, w = 0.035, color: number = C.blei): void => {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = pts[i - 1]!, [c, d] = pts[i]!, l = Math.hypot(c - a, d - b) + w;
    flat(g, rect(0, -w / 2, l, w), (a + c) / 2, (b + d) / 2, z, color, { rz: Math.atan2(d - b, c - a) });
  }
};
const closed = (p: readonly P2[]): P2[] => [...p, p[0]!];
/** Angestrahlt: Die Lichtkarte reicht nur bis Türhöhe. */
const GLOW = { snow: 0, glow: 0.13 };

/* ----------------------------------------------------------- Vorderseite */
/** Gezeichneter Turm: Blatt in Turmgröße, oben löst sich eine Ecke */
const page = (u: number, v: number): V3 => {
  const curl = Math.max(0, u + v - 1.72) * 1.9;
  return [4.45 + u * 3.3 - curl * 0.35, 7.95 + v * 7 - curl * 0.3, 0.27 + Math.sin(u * 5 + v * 3) * 0.02 + curl * curl * 1.6];
};
const front = (g: Geo): void => {
  slab(g, outline, FRONT - BACK, 0, 0, BACK, C.pappe, { snow: 0.8 }, holes);
  // Anstrich mit rohem Rand; rechts unten ging die Farbe aus
  const m = 0.14, L = -7.4 + m, R = 7.4 - m, top = gable.slice(1).map(([x, y]): P2 => [x - (x > m ? m : 0), y - 0.1]);
  flat(g, [[L, 0.95], [4.35, 0.95], [4.35, 4.3], [R, 4.3], [R, 7.7], ...top, ...mirror(top).slice(1), [-4.8 - m, 7.7], [-4.8 - m, 11.25], [L, 11.25]], 0, 0, FRONT + 0.004, C.putz, GLOW, holes.filter((_, i) => i !== 3));
  // Sockel und Freitreppe mit Läufer
  for (const s of [-1, 1]) g.box(5.7, 0.95, 0.24, s * 4.55, 0, FRONT + 0.12, C.sockel, { snow: 0.7 });
  for (let i = 0; i < 5; i++) {
    const d = 2.9 - i * 0.42;
    g.box(5.4 - i * 0.22, 0.2, d, 0, i * 0.2, FRONT + d / 2, i % 2 ? 0xd8cdbb : 0xe4dac9, { snow: 0.35 });
    g.box(1.35, 0.19, 0.02, 0, i * 0.2 + 0.02, FRONT + d + 0.01, C.teppich, DRY);
    if (i < 4) g.box(1.35, 0.02, 0.44, 0, i * 0.2 + 0.2, FRONT + d - 0.2, C.teppich, DRY);
  }
  g.box(1.35, 0.02, 1.24, 0, SILL, 0.82, C.teppich, DRY);
  // Lisenen, Gurt, Hauptgesims
  for (const x of [-7.05, -4.42, -1.72, 1.72, 4.42, 7.05]) {
    const c = x > 7 ? C.pappeHell : C.stuck;
    g.box(0.5, 6.1, 0.14, x, 0.95, FRONT + 0.07, c, GLOW);
    g.box(0.66, 0.22, 0.2, x, 7.05, FRONT + 0.1, C.gold, GLOW);
    g.box(0.64, 0.24, 0.22, x, 0.95, FRONT + 0.13, c, GLOW);
  }
  g.box(14.5, 0.16, 0.24, 0, 4.36, FRONT + 0.12, C.stuck, { snow: 0.5, glow: 0.1 });
  g.box(14.9, 0.2, 0.42, 0, 7.28, FRONT + 0.2, C.stuck, { snow: 0.3, glow: 0.12 });
  g.box(15.2, 0.24, 0.62, 0, 7.48, FRONT + 0.3, C.stuck, { snow: 0.7, glow: 0.12 });
  // Giebelrand, Vasen, Zapfen
  for (const s of [-1, 1]) {
    line(g, gable.map(([x, y]) => [s * x, y + 0.005, FRONT + 0.02] as const), 0.13, C.stuck, { snow: 0.6, glow: 0.14 });
    turn(g, [[0.28, 7.72], [0.34, 7.85], [0.16, 8], [0.2, 8.1], [0.38, 8.4], [0.3, 8.7], [0, 8.95]], s * 3.95, 0, FRONT + 0.22, C.gold, { seg: 12, soft: true, snow: 0.5, glow: 0.1 });
    line(g, onion.map(([x, y]) => [TOWER + s * x, y + 0.074, FRONT - 0.02] as const), 0.08, C.kupferDunkel, { snow: 0.5, glow: 0.1 });
  }
  g.box(5.9, 0.16, 0.3, 0, 10.44, FRONT + 0.15, C.stuck, { snow: 0.6, glow: 0.14 });
  turn(g, [[0.3, 12.3], [0.12, 12.5], [0.32, 12.8], [0.3, 13.05], [0.08, 13.25], [0.05, 13.75], [0, 13.8]], 0, 0, 0.05, C.gold, { seg: 12, soft: true, snow: 0.3, glow: 0.25 });
  // Aufgehende Sonne im Giebel
  slab(g, arch(0, 10.6, 0.9, 0.45), 0.1, 0, 0, FRONT, C.gold, GLOW);
  for (let i = 0; i < 9; i++) slab(g, [[-0.05, 0.56], [0.05, 0.56], [0.11, i % 2 ? 1 : 1.35], [-0.11, i % 2 ? 1 : 1.35]], 0.07, 0, 10.6, FRONT, C.gold, { ...GLOW, rz: Math.PI / 2 - 0.12 - (i * (Math.PI - 0.24)) / 8 });
  // Linker Turm mit Zwiebel
  g.box(2.9, 0.2, 0.42, TOWER, 11.2, FRONT + 0.1, C.stuck, { snow: 0.7, glow: 0.14 });
  g.box(2.8, 0.16, 0.3, TOWER, 8.24, FRONT + 0.12, C.stuck, { snow: 0.6, glow: 0.12 });
  slab(g, [...onion, ...mirror(onion)], 0.3, TOWER, 0.08, BACK - 0.02, C.kupfer, { snow: 0.45, glow: 0.12 });
  g.ball(0.22, TOWER, 15.1, 0.05, C.gold, { snow: 0.3, glow: 0.3 }, 10);
  g.beam([TOWER, 15.2, 0.05], [TOWER, 16.25, 0.05], 0.035, C.gold, DRY);
  // Rechter Turm: das Blatt und seine kräftigsten Linien
  sheet(g, 10, 14, page, C.papier, { snow: 0, glow: 0.2 });
  draft(g, [[-1.3, 8.1], [-1.3, 11.3], [1.3, 11.3], [1.3, 8.1]], 0.036);
  draft(g, [...onion, ...mirror(onion)].map(([x, y]) => [x * 0.94, y - 0.05] as const), 0.036);
  // Zwei Bleistifte tragen den Balkon
  for (const s of [-1, 1]) {
    g.box(0.62, 0.25, 0.62, s * 1.65, SILL, 1.5, C.stuck, { snow: 0.4 });
    pencil(g, [s * 1.65, SILL + 0.25, 1.5], [s * 1.65, 6.5, 1.5], 0.21, WARE.glas, { snow: 0, glow: 0.06 });
    g.box(0.12, 0.09, 1.7, s * 2.18, 5.38, FRONT + 0.86, C.gold, { snow: 0.5, glow: 0.12 });
  }
  g.box(4.3, 0.2, 1.75, 0, 4.42, FRONT + 0.88, C.stuck, { snow: 0.6, glow: 0.1 });
  g.box(4.5, 0.09, 0.14, 0, 5.38, FRONT + 1.72, C.gold, { snow: 0.5, glow: 0.12 });
  slab(g, arch(0, SILL, 2.75, 3.42, 12), 0.16, 0, 0, FRONT, C.stuck, GLOW, [arch(0, SILL + 0.004, 2.3, 3.2, 12)]);
  // Fenster: Rahmen, Sprossen, Verdachung, dahinter Transparentpapier
  for (const h of openings) {
    const k = h.x > 5 && !h.round ? C.pappeHell : C.stuck;
    slab(g, cut({ ...h, y: h.y - 0.12, w: h.w + 0.34, h: h.h + 0.3 }), 0.1, 0, 0, FRONT, k, GLOW, [cut(h)]);
    g.box(h.w + 0.5, 0.12, 0.34, h.x, h.y - 0.17, FRONT + 0.17, k, { snow: 0.7, glow: 0.08 });
    g.box(0.07, h.h, 0.08, h.x, h.y, FRONT - 0.06, C.stuck, DRY);
    g.box(h.w, 0.07, 0.07, h.x, h.y + h.h * 0.62, FRONT - 0.06, C.stuck, DRY);
    if (!h.round) slab(g, [[-1, 0], [1, 0], [0, 0.42]], 0.26, h.x, h.y + h.h + 0.19, FRONT, k, { snow: 0.6, glow: 0.1 });
    g.box(h.w + 0.16, h.h + 0.12, 0.02, h.x, h.y - 0.06, BACK - 0.02, 0xffd694, { snow: 0, glow: 0.95 });
  }
  g.box(1.66, 2.3, 0.02, 0, 4.7, BACK - 0.02, 0xffd694, { snow: 0, glow: 0.85 });
};
/** Linie auf dem Turmblatt, x gerechnet von der Turmmitte */
const draft = (g: Geo, p: readonly P2[], r = 0.02): void => {
  const at = ([x, y]: P2): V3 => [6.1 + x, y, page((x + 1.65) / 3.3, (y - 7.95) / 7)[2] + 0.02];
  line(g, p.map(at), r, C.blei);
};
const flowers = (g: Geo, x: number, y: number, w: number, k: number): void => {
  g.box(w, 0.24, 0.28, x, y, FRONT + 0.3, C.pappeDunkel, { snow: 0.3 });
  for (let i = 0; i < 6; i++) g.ball(0.115, x - w / 2 + 0.12 + (i * (w - 0.24)) / 5, y + 0.28 + (i % 2) * 0.07, FRONT + 0.3 + ((i % 3) - 1) * 0.05, (i + k) % 3 ? WARE.band : WARE.salz, { snow: 0.25, glow: 0.05 }, 5);
};
const bucket = (g: Geo, x: number, y: number, z: number, color: number): void => {
  turn(g, [[0.2, 0], [0.27, 0.42], [0.24, 0.42], [0.22, 0.34], [0, 0.34]], x, y, z, C.stahl, { seg: 14, snow: 0 });
  g.cyl(0.225, 0.225, 0.01, x, y + 0.35, z, color, DRY, 14);
  g.box(0.1, 0.234, 0.02, x + 0.03, y + 0.18, z + 0.26, color, DRY);
};
/** Ausgeschnittene Schatten für die Papierfenster */
const SHADE = 0x6b3a20;
const cat: readonly P2[] = [[-0.3, 0], [0.3, 0], [0.24, 0.42], [0.18, 0.55], [0.2, 0.82], [0.06, 0.72], [-0.06, 0.72], [-0.2, 0.82], [-0.18, 0.55], [-0.24, 0.42]];

const frontNear = (g: Geo): void => {
  const rng = makeRng(8);
  // Pinselstriche laufen in die rohe Pappe aus
  for (let i = 0; i < 17; i++) {
    const y = 0.98 + i * 0.195, l = y > 1.45 && y < 4 ? rng.range(0.05, 0.2) : rng.range(0.5, 2.1);
    flat(g, [[4.3, y], [4.66 + l, y + 0.03], [4.66 + l + rng.range(0.02, 0.1), y + 0.1], [4.66 + l, y + 0.18], [4.3, y + 0.195]], 0, 0, FRONT + 0.008 + (i % 2) * 0.004, i % 3 ? C.putz : C.putzHell, GLOW);
  }
  // Vorgezeichnet: Ziegel, das fehlende Fenster und die Katze, die darin sitzen wird
  for (let r = 0; r < 9; r++) stroke(g, closed(rect(6.62 - (r % 2) * 0.1, 1.24 + r * 0.32, 0.3, 0.25)), FRONT + 0.012, 0.022);
  stroke(g, closed(arch(LATER.x, LATER.y, LATER.w, LATER.h)), FRONT + 0.016);
  stroke(g, [[LATER.x, LATER.y], [LATER.x, LATER.y + LATER.h]], FRONT + 0.016);
  stroke(g, [[LATER.x - 0.62, LATER.y + 1.2], [LATER.x + 0.62, LATER.y + 1.2]], FRONT + 0.016);
  stroke(g, closed(cat).map(([x, y]) => [6.06 + x * 0.75, 5.1 + y * 0.75] as const), FRONT + 0.02, 0.026);
  // Turmzeichnung: Schallloch, Knauf, Schraffur, Maßkette
  draft(g, closed(arch(0, 8.7, 1.25, 1.75)));
  draft(g, closed(circle(0.17, 0, 14.6, 8)), 0.014);
  for (let i = 0; i < 9; i++) draft(g, [[-1.1 + i * 0.14, 12 + i * 0.12], [-1.24 + i * 0.16, 12.3 + i * 0.12]], 0.011);
  draft(g, [[-1.5, 8.1], [-1.5, 11.3]], 0.011);
  for (const y of [8.1, 9.7, 11.3]) draft(g, [[-1.58, y - 0.08], [-1.42, y + 0.08]], 0.014);
  for (const [x, y, a] of [[4.55, 8.02, 0.8], [7.6, 8.05, -0.7], [4.55, 14.8, -0.7]] as const) tape(g, x, y, FRONT + 0.12, 0.75, 0.26, { rz: a });
  // Zahnschnitt und Quader
  for (let i = 0; i < 38; i++) g.box(0.2, 0.16, 0.14, -7.2 + i * 0.389, 7.1, FRONT + 0.26, C.stuck, GLOW);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (const r of [0, 1]) if (s * (-2.3 + i * 0.92) + 4.55 > 2.75) g.box(0.8, 0.38, 0.05, s * 4.55 - 2.3 + i * 0.92, 0.06 + r * 0.45, FRONT + 0.255, (i + r) % 3 ? 0xb2a99f : 0x968d86, DRY);
  // Wappen: ein Haus aus Strichen
  g.at(0, 7.98, FRONT + 0.01, 0, () => {
    slab(g, [[-0.5, 0.78], [0.5, 0.78], [0.5, 0.3], [0.3, 0.06], [0, -0.1], [-0.3, 0.06], [-0.5, 0.3]], 0.3, 0, 0, 0, C.gold, GLOW);
    flat(g, [[-0.42, 0.72], [0.42, 0.72], [0.42, 0.32], [0.26, 0.11], [0, -0.02], [-0.26, 0.11], [-0.42, 0.32]], 0, 0, 0.306, WARE.papier, GLOW);
    for (const p of [[[-0.23, 0.17], [-0.23, 0.42]], [[-0.29, 0.4], [0, 0.63]], [[0, 0.63], [0.29, 0.4]], [[0.23, 0.42], [0.23, 0.33]], [[0.23, 0.26], [0.23, 0.17]], [[-0.23, 0.17], [-0.07, 0.17]], [[0.05, 0.17], [0.23, 0.17]]] as const) stroke(g, p, 0.312, 0.042, C.stuck);
  });
  // Zifferblatt: die Neun ist bestellt
  g.cyl(0.84, 0.84, 0.14, 0, CLOCK - 0.07, FRONT + 0.05, C.gold, { rx: Math.PI / 2, ...GLOW }, 28);
  g.cyl(0.74, 0.74, 0.04, 0, CLOCK - 0.02, FRONT + 0.12, C.papier, { rx: Math.PI / 2, snow: 0, glow: 0.55 }, 28);
  for (let i = 0; i < 12; i++) if (i !== 9) { const a = (i / 12) * TAU, w = i % 3 ? 0.04 : 0.08, h = i % 3 ? 0.1 : 0.19; flat(g, rect(0, -h / 2, w, h), Math.sin(a) * 0.6, CLOCK + Math.cos(a) * 0.6, FRONT + 0.146, C.dunkel, { rz: -a }); }
  // Balkonbrüstung aus Stecknadeln, Balkontür
  for (let i = 0; i < 13; i++) pin(g, -2.1 + i * 0.35, 4.6, FRONT + 1.72, 0.7, i % 2 ? WARE.band : WARE.mehl, 0.03);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) pin(g, s * 2.18, 4.6, FRONT + 0.3 + i * 0.36, 0.7, i % 2 ? WARE.mehl : WARE.band, 0.03);
  for (const x of [-0.72, 0, 0.72]) g.box(0.07, 2.2, 0.08, x, 4.75, FRONT - 0.06, C.stuck, DRY);
  for (const y of [4.75, 5.8, 6.88]) g.box(1.5, 0.07, 0.07, 0, y, FRONT - 0.06, C.stuck, DRY);
  for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9) * Math.PI; g.box(0.09, 0.2, 0.06, Math.cos(a) * 1.26, 2.95 + Math.sin(a) * 1.26, FRONT + 0.17, C.gold, { rz: a - Math.PI / 2, ...GLOW }); }
  low.slice(0, 3).forEach((h, i) => flowers(g, h.x, h.y - 0.05, h.w + 0.1, i));
  high.forEach((h, i) => flowers(g, h.x, h.y - 0.05, h.w + 0.1, i + 1));
  // Schatten auf dem Papier: Topfpflanze und Katze
  g.at(-5.75, 1.75, BACK + 0.02, 0, () => {
    slab(g, [[-0.2, 0], [0.2, 0], [0.26, 0.34], [-0.26, 0.34]], 0.02, 0, 0, 0, SHADE, DRY);
    for (let i = 0; i < 5; i++) slab(g, [[-0.05, 0], [0.05, 0], [0.09, 0.4], [0, 0.72], [-0.09, 0.4]], 0.02, 0, 0.3, i * 0.002, SHADE, { rz: -0.9 + i * 0.45, snow: 0 });
  });
  slab(g, cat, 0.02, 3.1, 5.05, BACK + 0.02, SHADE, DRY);
  // Lichterketten an Giebel, Gesims und Zwiebel
  for (const s of [-1, 1]) {
    lights(g, gable.map(([x, y]) => [s * (x + 0.04), y + 0.14, FRONT + 0.2] as const));
    lights(g, onion.map(([x, y]) => [TOWER + s * (x + 0.06), y + 0.1, FRONT + 0.06] as const), 0.065);
    g.beam([s * 1.72, 3.5, FRONT + 0.14], [s * 1.72, 3.62, FRONT + 0.55], 0.03, C.eisen, DRY);
    jarLamp(g, s * 1.72, 3.2, FRONT + 0.55);
    lath(g, [5.7 + s * 0.3, 0, 1.75], [5.7 + s * 0.26, 4.3, 0.52], 0.09, 0.09, C.leiste, { snow: 0.3 });
  }
  for (let i = 0; i < 4; i++) lights(g, sag([-7.4 + i * 3.7, 6.98, FRONT + 0.5], [-3.7 + i * 3.7, 6.98, FRONT + 0.5], 0.18, 9));
  // Malerleiter, Eimer, Kleckse
  for (let i = 1; i < 11; i++) { const t = i / 11.3; g.beam([5.4, t * 4.3, 1.75 - t * 1.23], [6, t * 4.3, 1.75 - t * 1.23], 0.032, C.leisteDunkel, { snow: 0.3 }); }
  bucket(g, 6.95, 0, 1.35, C.putz);
  g.beam([6.9, 0.3, 1.3], [7.25, 0.8, 1.42], 0.035, C.leiste, DRY);
  flat(g, circle(0.42, 0, 0, 9), 7.15, 0.03, 1.95, C.putz, { rx: -Math.PI / 2, sx: 1.3 });
};

/* ------------------------------------------------------------- Rückseite */
const DECK = 0.14, STRUTS = [-7.05, -2.05, 1.95, 7.1] as const, POSTS = [-7.05, -4.42, -1.95, 1.95, 4.42, 7.05] as const;
/** Amtsstube und Wohnung in einem; offen nach hinten */
const ROOM = { x0: 2.25, x1: 6.85, z1: -3.7 } as const;
/** Lichter Kasten der Stube. Ein schmaler Rand der Dielen bleibt draußen und schneit ein. */
const STUBE = { x0: ROOM.x0 - 0.03, x1: ROOM.x1 + 0.03, y0: DECK, y1: 4.2, z0: -5.05, z1: BACK - 0.01 } as const;
/** Das Dach ist der Bauplan selbst. */
const blueprint = (u: number, v: number): V3 => {
  const flap = Math.max(0, v - 0.88);
  return [ROOM.x0 - 0.35 + u * (ROOM.x1 - ROOM.x0 + 0.7), 4.26 - v * 0.5 - Math.sin(Math.min(1, v / 0.88) * Math.PI) * (0.14 + 0.07 * Math.sin(u * Math.PI)) - flap * 3.6, BACK - 0.25 - Math.min(v, 0.88) * 4 - flap * 0.8];
};
const back = (g: Geo): void => {
  for (const [a, b, y] of [[-7.3, -1.3, 1.25], [1.3, STUBE.x0, 1.25], [-7.3, 7.3, 4.42], [-7.3, 7.3, 7.45]] as const) g.box(b - a, 0.3, 0.14, (a + b) / 2, y - 0.15, BACK - 0.17, C.leiste, { snow: 0.5 });
  // Was davon in der Stube steht, zeichnet `stubeFest`.
  for (const x of POSTS) { const y = x > STUBE.x0 && x < STUBE.x1 ? STUBE.y1 : 0.05; g.box(0.3, 7.45 - y, 0.1, x, y, BACK - 0.05, C.leisteDunkel, { snow: 0.3 }); }
  for (const s of [-1, 1]) g.box(0.24, 4.4, 0.1, s * 1.1, 7.3, BACK - 0.05, C.leiste, { snow: 0.4 });
  g.box(0.26, 5.6, 0.12, TOWER - 0.95, 7.3, BACK - 0.08, C.leiste, { snow: 0.4 });
  // Latten hinter dem Turmblatt
  for (const [x, h] of [[5, 6.4], [7.1, 6]] as const) g.box(0.22, h, 0.12, x, 7.3, 0.12, C.leiste, { snow: 0.4 });
  g.box(2.4, 0.22, 0.1, 6.05, 11.6, 0.02, C.leisteDunkel, { snow: 0.4 });
  for (const x of STRUTS) {
    lath(g, [x, 7.3, BACK - 0.27], [x, 0.24, -5.55], 0.24, 0.16, C.leiste, { snow: 0.35 });
    lath(g, [x, 3.7, BACK - 0.2], [x, 3.7, -2.95], 0.18, 0.13, C.leisteDunkel, { snow: 0.4 });
    lath(g, [x, 0.16, BACK - 0.1], [x, 0.16, -5.9], 0.3, 0.16, C.leisteDunkel, { snow: 0.5 });
  }
  // Beschwert mit dem, was gerade da war: Mutter, Stein, Satzung, Gewicht
  g.cyl(0.62, 0.62, 0.46, STRUTS[0], 0.16, -5.2, C.stahl, { snow: 0.5 }, 6);
  rod(g, [STRUTS[1], 0.16, -5.25], [STRUTS[1], 0.7, -5.25], 0.5, 0x8b8782, { n: 7, r1: 0.36, snow: 0.7 });
  g.box(0.85, 0.24, 1.1, STRUTS[2], 0.16, -5.55, WARE.papier, { ry: 0.3, snow: 0.4 });
  g.box(0.75, 0.22, 1, STRUTS[2], 0.4, -5.5, WARE.band, { ry: -0.15, snow: 0.4 });
  turn(g, [[0.42, 0], [0.48, 0.1], [0.48, 0.5], [0.2, 0.62], [0.2, 0.72], [0, 0.72]], STRUTS[3], 0.16, -5.3, C.eisen, { seg: 14, snow: 0.5 });
  // Dielen, Hintertreppe
  g.box(ROOM.x1 - ROOM.x0 + 0.1, DECK, 5, (ROOM.x0 + ROOM.x1) / 2, 0, BACK - 2.8, C.leiste, { snow: 0.25 });
  g.box(3.3, 0.12, 1.05, 0, SILL - 0.12, BACK - 0.55, C.leiste, { snow: 0.4 });
  for (const s of [-1, 1]) g.box(0.14, SILL - 0.12, 0.9, s * 1.3, 0, BACK - 0.55, C.leisteDunkel, { snow: 0.3 });
  for (let i = 0; i < 2; i++) g.box(2.2, 0.62 - i * 0.31, 0.38, 0, 0, BACK - 1.27 - i * 0.37, C.leiste, { snow: 0.4 });
  for (const x of [ROOM.x0, ROOM.x1]) lath(g, [x, 0.1, ROOM.z1], [x, 3.72, ROOM.z1], 0.15, 0.15, C.leiste, { snow: 0.3 });
  g.beam([ROOM.x0 - 0.2, 3.66, ROOM.z1], [ROOM.x1 + 0.2, 3.66, ROOM.z1], 0.07, C.leisteDunkel, { snow: 0.3 });
  sheet(g, 10, 8, blueprint, WARE.papier, { snow: 0.12, glow: 0.05, one: true });
};

/* ------------------------------------------------------------ Amtsstube */
/** Alles hier in Koordinaten des Rathauses. Der Schreibtisch steht verkehrt herum: `tisch` rechnet um. */
const TISCH = [3.5, -3.95] as const, tisch = (x: number, z: number): readonly [number, number] => [TISCH[0] - x, TISCH[1] - z];
const [LX, LZ] = tisch(-0.6, -0.22), [KX, KZ] = tisch(-0.36, -0.34), OFEN = [2.72, BACK - 0.87] as const, KETTE = ROOM.z1 - 0.02;
/** Nur die Vorderwand gehört zum Haus. Nach hinten und zu den Seiten endet die Stube an der frischen Luft. */
export const stubeLicht: InteriorPlan = {
  box: STUBE,
  lights: [
    { kind: 'fenster', at: [4.55, 2, STUBE.z0], size: [4.6, 3.6], ry: 0, power: 0.42 },
    ...[-1, 1].map((s) => ({ kind: 'fenster', at: [s < 0 ? STUBE.x0 : STUBE.x1, 2, -2.6], size: [4.4, 3.6], ry: (-s * Math.PI) / 2, power: 0.25 }) as const),
    { kind: 'lampe', at: [LX, DECK + 1.3, LZ], power: 0.85 },
    ...[3.35, 5.75].map((x) => ({ kind: 'lampe', at: [x, 3.2, KETTE], power: 0.5 }) as const),
    { kind: 'ofen', at: [OFEN[0], DECK + 0.46, OFEN[1]], power: 0.32 },
    { kind: 'kerze', at: [KX, DECK + 1.06, KZ], power: 0.36 },
  ],
};
/** Haut der Stube und die Möbel, auf denen jemand sitzt oder schläft */
export const stubeFest = (g: Geo): void => {
  const Y = DECK, B = BACK - 0.25, { x0, x1, y0, y1, z0 } = STUBE, holz = { stuff: 'holz' } as const, stoff = { stuff: 'stoff' } as const;
  g.box(x1 - x0, 0.012, BACK - 0.02 - z0, (x0 + x1) / 2, Y, (BACK - 0.02 + z0) / 2, C.leiste, { stuff: 'latten' });
  // Rohe Pappe rings um die beiden Papierfenster
  for (const [a, b, u, v] of [[x0, x1, y0, 1.69], [x0, x1, 3.76, y1], [x0, 2.37, 1.69, 3.76], [3.83, 5.02, 1.69, 3.76], [6.48, x1, 1.69, 3.76]] as const) g.box(b - a, v - u, 0.01, (a + b) / 2, u, BACK - 0.012, C.pappe, { stuff: 'putz' });
  g.box(0.3, y1 - y0 - 0.005, 0.1, 4.42, y0, BACK - 0.05, C.leisteDunkel, holz);
  g.box(7.3 - x0, 0.3, 0.14, (7.3 + x0) / 2, 1.1, BACK - 0.17, C.leiste, holz);
  // Unterseite des Bauplans: Das Licht der Stube scheint dagegen.
  sheet(g, 8, 6, (u, v) => { const p = blueprint(1 - u, v); return [p[0], p[1] - 0.01, p[2]]; }, WARE.papier, { one: true });
  // Bett in einer Streichholzschachtel
  g.at(6.05, Y, B - 1.5, 0, () => {
    g.box(1.4, 0.42, 2.7, 0, 0, 0, WARE.papier);
    g.box(1.24, 0.06, 2.54, 0, 0.42, 0, C.papier, stoff);
    g.box(1.32, 0.12, 1.75, 0, 0.44, -0.42, WARE.band, stoff);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) g.box(0.27, 0.02, 0.29, -0.45 + i * 0.3, 0.555, -1.1 + k * 0.34, WARES[(i * 2 + k * 3) % 6]!, stoff);
    // Der Zipfel, an dem sie morgens hinausklettert
    g.box(0.5, 0.05, 0.4, -0.78, 0.3, -0.95, WARE.band, { ...stoff, rz: 0.9 });
    polster(g, 0.92, 0.26, 0.5, 0, 0.46, 0.94, C.stuck, { ry: 0.07 });
    g.box(1.44, 0.85, 0.08, 0, 0, 1.36, C.pappeHell, { stuff: 'putz' });
  });
  // Stuhl aus Schraube und Knopf
  g.at(3.5, Y, -2.9, 0, () => {
    g.cyl(0.3, 0.3, 0.05, 0, 0, 0, C.eisen, { stuff: 'metall' }, 10);
    g.cyl(0.05, 0.05, 0.36, 0, 0.05, 0, C.stahl, { stuff: 'metall' }, 7);
    turn(g, [[0.3, 0.4], [0.36, 0.45], [0.33, 0.51], [0.25, 0.48], [0, 0.48]], 0, 0, 0, WARE.band, { seg: 14 });
    g.box(0.52, 0.5, 0.07, 0, 0.62, 0.32, WARE.band, stoff);
    for (const s of [-1, 1]) g.box(0.05, 0.3, 0.05, s * 0.16, 0.44, 0.32, C.eisen);
  });
};
/** Was auf Tisch, Boden und an der Wand der Amtsstube liegt; nur von hinten zu sehen */
export const amtsstube = (g: Geo): void => {
  const Y = DECK, B = BACK - 0.25;
  // Flickenteppich
  for (let i = 0; i < 9; i++) {
    g.box(0.24, 0.025, 1.7, 2.6 + i * 0.24, Y + 0.01, -4.05, WARES[(i * 5 + 1) % 6]!, { stuff: 'stoff', rz: ((i * 7) % 3 - 1) * 0.012 });
    for (const s of [-1, 1]) g.box(0.05, 0.02, 0.1, 2.6 + i * 0.24, Y + 0.01, -4.05 + s * 0.89, C.papier, DRY);
  }
  // Am Bett: Reibflächen der Schachtel, Hausschuhe, die Wärmflasche von gestern
  g.at(6.05, Y, B - 1.5, 0, () => {
    for (const s of [-1, 1]) { g.box(0.012, 0.26, 2.3, s * 0.706, 0.08, 0, C.pappeDunkel, { stuff: 'putz' }); g.ball(0.11, s * 0.16 - 0.1, 0.08, -1.62 - s * 0.05, WARE.salz, { sz: 1.7, sy: 0.7, stuff: 'stoff', ry: s * 0.25 }, 6); }
    polster(g, 0.3, 0.1, 0.42, 0.3, 0.57, 0.35, 0xb5506a, { stuff: 'lack', ry: 0.5 });
  });
  // Schreibtisch: Zeichenbrett auf Zwirnrollen, darauf die Rede; man sitzt mit dem Rücken zur Wand
  g.at(3.5, Y, -3.95, Math.PI, () => {
    for (const s of [-1, 1]) {
      turn(g, [[0.3, 0], [0.3, 0.1], [0.16, 0.18], [0.16, 0.56], [0.3, 0.64], [0.3, 0.74], [0, 0.74]], s * 0.72, 0, 0, C.leiste, { seg: 12, snow: 0 });
      g.cyl(0.24, 0.24, 0.34, s * 0.72, 0.2, 0, s > 0 ? WARE.glas : WARE.band, { stuff: 'stoff' }, 12);
    }
    // Für die Abende, an denen auch der Strom nur vorläufig ist
    kerze(g, -0.36, 0.82, -0.34, 0.15, { r: 0.045 });
    g.cyl(0.09, 0.07, 0.012, -0.36, 0.82, -0.34, C.gold, { stuff: 'metall' }, 7);
    g.box(2.2, 0.08, 1.05, 0, 0.74, 0, C.leisteDunkel, { stuff: 'holz' });
    g.box(0.62, 0.02, 0.8, 0.05, 0.82, 0.02, C.papier, { ry: 0.1, snow: 0 });
    for (let i = 0; i < 6; i++) g.box(0.42 - (i % 3) * 0.08, 0.008, 0.025, 0.02, 0.84, -0.25 + i * 0.1, C.blei, { ry: 0.1, snow: 0 });
    for (let i = 0; i < 7; i++) g.box(0.46, 0.028, 0.36, -0.75 + (i % 3) * 0.02, 0.82 + i * 0.03, 0.12, i % 3 ? C.papier : 0xe5d8b8, { ry: 0.05 * (i % 4), snow: 0 });
    pencil(g, [0.35, 0.86, 0.35], [0.62, 0.86, -0.1], 0.032, WARE.holz);
    turn(g, [[0.12, 0], [0.12, 0.09], [0.04, 0.13], [0.07, 0.26], [0, 0.32]], 0.72, 0.82, 0.3, WARE.band, { seg: 9, soft: true, snow: 0 });
    g.cyl(0.09, 0.075, 0.16, 0.88, 0.82, 0.02, WARE.papier, DRY, 9);
    g.torus(0.055, 0.016, 0.98, 0.9, 0.02, WARE.papier, DRY);
    line(g, [[-0.95, 0.82, -0.36], [-0.95, 1.32, -0.42], [-0.62, 1.5, -0.24]], 0.024, C.gold);
    turn(g, [[0.2, 1.34], [0.07, 1.5], [0, 1.52]], -0.6, 0, -0.22, WARE.glas, { seg: 12, snow: 0 });
    g.ball(0.085, -0.6, 1.35, -0.22, 0xffd9a0, { glow: 3.2, stuff: 'birne' }, 6);
  });
  // Was der Rede bisher zum Opfer fiel: verworfene Anfänge
  for (const [x, z, k] of [[2.75, -3.2, 0.085], [4.62, -3.55, 0.07], [4.78, -4.2, 0.09], [4.3, -2.75, 0.075], [5.02, -4.1, 0.08]] as const) g.ball(k, x, Y + k * 0.8, z, C.papier, { ry: x * 9, rx: z * 5, sy: 0.85 }, 5);
  // Teelichtofen mit Kessel
  g.at(2.72, Y, B - 0.62, 0, () => {
    g.box(0.72, 0.09, 0.62, 0, 0, 0, C.sockel, { stuff: 'stein' });
    turn(g, [[0.26, 0.09], [0.28, 0.13], [0.28, 0.36], [0.25, 0.36], [0.25, 0.3], [0, 0.3]], 0, 0, 0, C.stahl, { seg: 12, stuff: 'metall' });
    g.cone(0.05, 0.17, 0, 0.32, 0, 0xffa13c, { glow: -3, snow: 0 }, 6);
    for (const s of [-1, 1]) for (const t of [-1, 1]) g.beam([s * 0.3, 0.09, t * 0.26], [s * 0.2, 0.64, t * 0.18], 0.022, C.eisen, DRY);
    turn(g, [[0.2, 0.62], [0.27, 0.7], [0.24, 0.9], [0.09, 1.02], [0, 1.03]], 0, 0, 0, WARE.glas, { seg: 14, soft: true, stuff: 'metall' });
    g.beam([0.2, 0.76, 0], [0.44, 0.95, 0], 0.035, WARE.glas, DRY);
    g.ball(0.04, 0, 1.06, 0, C.gold, DRY, 6);
    g.torus(0.2, 0.02, 0, 1, 0, C.eisen, DRY);
  });
  // Pappwand im Zimmer; x zeigt hier nach links
  g.at(0, 0, B, Math.PI, () => {
    // Garderobe: Amtskette, Hut, Schal
    g.box(1.6, 0.12, 0.06, -3.55, 2.5, 0.02, C.leisteDunkel, { stuff: 'holz' });
    for (let i = 0; i < 3; i++) g.beam([-4.15 + i * 0.5, 2.54, 0.04], [-4.15 + i * 0.5, 2.6, 0.2], 0.02, C.gold, DRY);
    for (let i = 0; i < 12; i++) { const a = (i / 11) * Math.PI; g.ball(0.04, -4.15 + Math.cos(a) * 0.16, 2.5 - Math.sin(a) * 0.52, 0.13, C.gold, DRY, 6); }
    g.cyl(0.14, 0.14, 0.03, -4.15, 1.8, 0.14, C.gold, { rx: Math.PI / 2, snow: 0 }, 10);
    turn(g, [[0.3, 0], [0.31, 0.03], [0.19, 0.04], [0.17, 0.24], [0, 0.26]], -3.65, 2.42, 0.2, C.blau, { seg: 12, stuff: 'stoff', rx: 0.9 });
    slab(g, [[-0.09, 0], [0.09, 0], [0.12, -1.05], [-0.07, -1.05]], 0.04, -3.15, 2.58, 0.1, WARE.salz, { stuff: 'stoff' });
    for (let i = 0; i < 3; i++) g.box(0.19, 0.07, 0.05, -3.13, 1.68 + i * 0.16, 0.12, C.stuck, DRY);
    // Strichliste der Eröffnungen
    for (let i = 0; i < 30; i++) {
      const c = i % 5, x = -6.6 + (Math.floor(i / 5) % 3) * 0.36, y = i < 15 ? 3.5 : 3.1;
      if (c < 4) flat(g, rect(0, 0, 0.026, 0.26), x + c * 0.06, y, 0.004, C.blei, { rz: 0.06 });
      else flat(g, rect(0, -0.013, 0.32, 0.026), x + 0.09, y + 0.13, 0.008, C.blei, { rz: 0.5 });
    }
    for (const [x, y, w, h, c] of [[-5, 3.7, 0.5, 0.6, C.papier], [-4.3, 3.6, 0.42, 0.42, 0xf6e27f], [-3.7, 3.7, 0.4, 0.4, 0xf3b8c4]] as const) {
      g.box(w, h, 0.012, x, y - h, 0.012, c, DRY);
      g.ball(0.035, x, y - 0.06, 0.04, WARE.band, DRY, 5);
      for (let i = 0; i < 3; i++) g.box(w * (0.7 - i * 0.12), 0.022, 0.012, x, y - 0.2 - i * 0.09, 0.02, C.blei, DRY);
    }
  });
  // Von jedem Band hebt sie ein Stück auf
  g.at(5.15, Y, -4.65, 0, () => {
    turn(g, [[0.3, 0], [0.4, 0.36], [0.36, 0.36], [0.28, 0.1], [0, 0.1]], 0, 0, 0, C.stuck, { seg: 14, snow: 0 });
    const r = makeRng(31);
    for (let i = 0; i < 22; i++) g.box(0.07, 0.015, r.range(0.15, 0.34), r.range(-0.22, 0.22), 0.22 + r() * 0.2, r.range(-0.2, 0.2), i % 5 ? WARE.band : C.samt, { ry: r() * 6, rx: r() - 0.5, snow: 0 });
  });
  const kette = sag([ROOM.x0, 3.55, KETTE], [ROOM.x1, 3.55, KETTE], 0.3, 11);
  line(g, kette, 0.017, C.dunkel);
  for (const [x, y, z] of kette.slice(1, -1)) g.ball(0.07, x, y - 0.05, z, C.warm, { glow: 2.4, stuff: 'birne' }, 5);
};
/** Nahdetails der Rückseite */
export const hinten = (g: Geo): void => {
  const turned = { ry: Math.PI };
  // Haus auf dem Bauplan, in weißer Linie
  const plan: readonly (readonly P2[])[] = [[[0.12, 0.7], [0.88, 0.7], [0.88, 0.34], [0.62, 0.34], [0.5, 0.12], [0.38, 0.34], [0.12, 0.34], [0.12, 0.7]], [[0.3, 0.7], [0.3, 0.34]], [[0.7, 0.7], [0.7, 0.34]], [[0.45, 0.7], [0.45, 0.52], [0.55, 0.52], [0.55, 0.7]], [[0.06, 0.8], [0.94, 0.8]]];
  for (const p of plan) for (let i = 1; i < p.length; i++) {
    const [a, b] = p[i - 1]!, [c, d] = p[i]!;
    line(g, Array.from({ length: 6 }, (_, k): V3 => { const q = blueprint(a + ((c - a) * k) / 5, b + ((d - b) * k) / 5); return [q[0], q[1] + 0.025, q[2]]; }), 0.028, C.stuck);
  }
  // Klebeband an jedem Knoten, an jeder Fensterecke und quer über die Stöße
  for (const x of POSTS) for (const y of [4.42, 7.45]) cross(g, x, y, BACK - 0.245, 0.95, { ...turned, rz: ((x * 7) % 3) * 0.12 });
  for (const x of STRUTS) for (const y of [6.7, 5.9, 1.2]) { const t = (7.3 - y) / 7.06; g.box(0.27, 0.19, 0.2, x, y - 0.17, BACK - 0.27 - t * 5.18, C.band, { rx: 0.94, snow: 0 }); }
  for (const h of openings) for (const s of [-1, 1]) for (const t of [0, 1]) tape(g, h.x + s * (h.w / 2 + 0.05), h.y + t * h.h, BACK - 0.035, 0.42, 0.15, { ...turned, rz: s * (t ? 0.8 : -0.8) });
  for (const [x, y, a] of [[TOWER, 11.35, 0.02], [TOWER + 0.4, 12.4, 0.5], [0, 10.9, -0.06]] as const) tape(g, x, y, BACK - 0.16, 2, 0.3, { ...turned, rz: a });
  // Wellen in der Schnittkante
  for (const s of [-1, 1]) for (let i = 0; i < (s > 0 ? 38 : 56); i++) flat(g, rect(0, -0.045, 0.26, 0.09), s * 7.406, 0.13 + i * 0.2, 0.05, C.pappeDunkel, { ry: (s * Math.PI) / 2, rz: i % 2 ? 0.75 : -0.75 });
  // Aufdrucke der alten Kartons: diese Seite oben, zerbrechlich, trocken lagern
  g.at(0, 0, BACK - 0.012, Math.PI, () => {
    for (const x of [-0.42, 0.42]) flat(g, [[-0.12, 0], [0.12, 0], [0.12, 0.55], [0.3, 0.55], [0, 0.95], [-0.3, 0.55], [-0.12, 0.55]], x, 8.4, 0, C.pappeDunkel);
    flat(g, rect(0, 8.2, 1.5, 0.09), 0, 0, 0, C.pappeDunkel);
    flat(g, [[-0.32, 1.1], [-0.26, 0.6], [-0.05, 0.42], [-0.05, 0.1], [-0.24, 0], [0.24, 0], [0.05, 0.1], [0.05, 0.42], [0.26, 0.6], [0.32, 1.1]], -1.75, 8.25, 0, C.pappeDunkel);
    flat(g, [...Array.from({ length: 9 }, (_, i): P2 => [Math.cos((i / 8) * Math.PI) * 0.5, 0.55 + Math.sin((i / 8) * Math.PI) * 0.45]), [-0.25, 0.68], [-0.03, 0.56], [-0.03, 0.06], [-0.2, 0.06], [-0.2, 0], [0.04, 0], [0.04, 0.56], [0.25, 0.68]], 1.78, 8.3, 0, C.pappeDunkel);
  });
  // Lampen hinter dem Papier, damit vorn jemand zu Hause aussieht
  for (const h of openings) if (!(h.x > 0 && !h.round)) { const y = h.y + h.h * 0.72; g.beam([h.x, h.round ? 7.3 : 4.3, -0.42], [h.x, y, -0.5], 0.015, C.dunkel, DRY); g.ball(0.11, h.x, y - 0.08, -0.5, C.warm, { glow: 2.8, snow: 0 }, 7); }
  // Trockenleine: lange Unterhose, zwei ungleiche Socken, Hemd
  const rope = sag([-7.05, 2.9, -3.55], [-2.05, 2.9, -3.55], 0.3, 10), sock: P2[] = [[-0.12, 0], [0.12, 0], [0.12, -0.42], [0.3, -0.5], [0.28, -0.64], [-0.1, -0.6]];
  line(g, rope, 0.02, C.papier);
  const hang = (i: number, p: readonly P2[], c: number): void => {
    const [x, y, z] = rope[i]!;
    slab(g, p, 0.03, x, y, z - 0.015, c, { snow: 0.1, rz: (5 - i) * -0.02 });
    for (const s of [-1, 1]) g.box(0.04, 0.12, 0.07, x + s * 0.09, y - 0.04, z, C.leiste, DRY);
  };
  hang(2, [[-0.32, 0], [0.32, 0], [0.3, -1.05], [0.06, -1.05], [0, -0.4], [-0.06, -1.05], [-0.3, -1.05]], C.stuck);
  hang(4, sock, WARE.band);
  hang(5, sock, WARE.papier);
  hang(7, [[-0.5, 0], [0.5, 0], [0.5, -0.36], [0.2, -0.36], [0.2, -0.9], [-0.2, -0.9], [-0.2, -0.36], [-0.5, -0.36]], WARE.salz);
  // Vorrat für die nächsten Einweihungen
  carton(g, 1.5, 1, 1.1, -6.1, 0, -1.2, 0.05); carton(g, 1.1, 0.8, 0.9, -6, 1.02, -1.25, -0.2, C.pappeHell); carton(g, 0.9, 0.7, 0.8, -4.8, 0, -1.1, 0.3);
  for (let i = 0; i < 4; i++) { const h = 2.3 - i * 0.25; turn(g, [[0.17, 0], [0.17, h], [0.13, h], [0.13, h - 0.2], [0, h - 0.2]], -3.9 + i * 0.4, 0, -0.62 - (i % 2) * 0.36, [C.papier, C.pappeHell, WARE.papier, C.papier][i]!, { seg: 10, snow: 0.2 }); }
  bucket(g, -3.2, 0, -1.7, WARE.papier); bucket(g, -3.85, 0, -1.9, C.kupfer);
};

const nameplate = plate('Rathaus (vorläufig)', 0, 7.42, FRONT + 0.66, 0, 5.2, 0.6, { bg: '#2f5f8f', fg: '#fff3d4', border: '#dba63c', lamp: 3 });
const later = plate('Fenster folgt', LATER.x - 0.05, 6.45, FRONT + 0.07, 0, 1.05, 0.32), here = plate('Hier weiter', 6.84, 4.05, FRONT + 0.07, 0, 0.7, 0.24);
const knock = plate('Privat. Bitte vorn klopfen.', 4.55, 2.95, ROOM.z1 - 0.25, Math.PI, 1.9, 0.3);

/** Pappbeamter auf einem Stock: Von vorn sieht man seinen Schatten am Fenster. */
const clerk: readonly P2[] = [[-0.36, 0], [0.36, 0], [0.34, 0.62], [0.2, 0.78], [0.1, 0.84], [0.2, 0.98], [0.19, 1.16], [0.3, 1.2], [0.16, 1.24], [0.15, 1.44], [-0.15, 1.44], [-0.16, 1.24], [-0.3, 1.2], [-0.19, 1.16], [-0.2, 0.98], [-0.1, 0.84], [-0.2, 0.78], [-0.34, 0.62]];
const oval = (x: number, y: number, rx: number, ry: number): P2[] => Array.from({ length: 14 }, (_, i): P2 => [x + Math.cos((i / 14) * TAU) * rx, y + Math.sin((i / 14) * TAU) * ry]);
/** Türblatt vom Scharnier zur Mitte */
const leaf: readonly P2[] = [[0, 0], [1.12, 0], [1.12, 3.17], ...Array.from({ length: 7 }, (_, i): P2 => { const a = ((i + 1) / 7) * Math.PI * 0.5; return [1.12 - Math.sin(a) * 1.12, 2.05 + Math.cos(a) * 1.12]; })];

/** Der Kuckuck in der Rathausuhr. `dreh`: Umdrehungen der Zeiger; `raus` 0…1; `hängt` 0…1: Die Feder ist zu lang; `läutet` -1…1 */
export type Kuckuck = { readonly dreh: number; readonly raus: number; readonly hängt: number; readonly läutet: number };
const STILL: Kuckuck = { dreh: 0, raus: 0, hängt: 0, läutet: 0 }, FEDER = 3.2;

export const rathaus: Model<RathausState> = {
  name: 'Rathaus (vorläufig)',
  area: { x0: -7.8, x1: 8, z0: -6.2, z1: 3.2, top: 16.3 },
  base: (g) => { front(g); back(g); },
  detail: (g) => {
    frontNear(g);
    g.box(5.4, 0.8, 0.1, 0, 7.02, FRONT + 0.6, C.gold, GLOW);
    for (const s of [later, here, knock]) board(g, s, C.papier, 0.03);
    for (const s of [-1, 1]) g.beam([4.55 + s * 0.8, 3.12, ROOM.z1 - 0.21], [4.55 + s * 0.8, 3.64, ROOM.z1 - 0.06], 0.014, WARE.band, DRY);
    tape(g, later.at[0], 6.66, FRONT + 0.08, 0.4, 0.13, { rz: 0.1 });
    tape(g, here.at[0], 4.2, FRONT + 0.08, 0.3, 0.11, { rz: -0.15 });
  },
  parts: [
    { name: 'feder', at: [0, CLOCK, FRONT + 0.2], draw: (g) => {
      for (let i = 0; i < 24; i++) { const p = (k: number): V3 => [Math.cos(k * 1.3) * 0.34, Math.sin(k * 1.3) * 0.34, (k / 24) * FEDER]; g.beam(p(i), p(i + 1), 0.055, C.kupfer, DRY); }
    } },
    { name: 'vogel', at: [0, CLOCK, FRONT + 0.2], draw: (g) => {
      // Ausgeschnittene Pappe, von vorn: Bauch, Flügel, Kopf mit Tolle, Schnabel nach vorn
      slab(g, oval(0, -0.1, 0.95, 1.05), 0.12, 0, 0, 0, WARE.papier, DRY);
      slab(g, oval(0, -0.3, 0.6, 0.7), 0.04, 0, 0, 0.12, C.papier, DRY);
      for (const s of [-1, 1]) {
        slab(g, oval(s * 1.05, -0.1, 0.42, 0.75), 0.08, 0, 0, 0.02, 0x2d5a92, DRY);
        slab(g, oval(s * 0.36, 0.5, 0.26, 0.28), 0.04, 0, 0, 0.13, C.papier, DRY);
        slab(g, oval(s * 0.32, 0.48, 0.12, 0.14), 0.03, 0, 0, 0.18, C.dunkel, DRY);
        slab(g, [[s * 0.1, 0.9], [s * 0.42, 1.45], [s * 0.02, 1.2]]as P2[], 0.06, 0, 0, 0.02, WARE.band, DRY);
      }
      g.cone(0.24, 0.7, 0, 0.14, 0.14, C.gold, { rx: Math.PI / 2, snow: 0 }, 4);
    } },
    ...[-1, 1].map((s) => ({
      name: s < 0 ? 'türLinks' : 'türRechts', at: [s * 1.13, SILL, 0.05] as V3,
      draw: (g: Geo): void => {
        slab(g, s < 0 ? leaf : mirror(leaf), 0.09, 0, 0, -0.045, 0x2f6f63, DRY);
        for (const f of [-1, 1]) for (const [y, h] of [[0.2, 0.75], [1.12, 0.95]] as const) g.box(0.74, h, 0.03, -s * 0.58, y, f * 0.055, f > 0 ? C.kupfer : C.pappeHell, DRY);
        g.ball(0.06, -s * 1.02, 1.05, 0.1, C.gold, DRY, 7);
      },
    })),
    { name: 'stunde', at: [0, CLOCK, FRONT + 0.16], draw: (g) => void flat(g, [[-0.05, -0.1], [0.05, -0.1], [0.06, 0.27], [0, 0.4], [-0.06, 0.27]], 0, 0, 0, C.dunkel) },
    { name: 'minute', at: [0, CLOCK, FRONT + 0.175], draw: (g) => { flat(g, [[-0.032, -0.14], [0.032, -0.14], [0.036, 0.5], [0, 0.6], [-0.036, 0.5]], 0, 0, 0, C.dunkel); g.cyl(0.06, 0.06, 0.03, 0, -0.015, 0.01, C.gold, { rx: Math.PI / 2, snow: 0 }, 10); } },
    {
      name: 'glocke', at: [TOWER, 10.2, 0.05],
      draw: (g) => {
        g.box(0.9, 0.09, 0.12, 0, -0.04, 0, C.leisteDunkel, DRY);
        turn(g, [[0, -0.75], [0.34, -0.9], [0.4, -0.92], [0.36, -0.8], [0.25, -0.5], [0.2, -0.24], [0.1, -0.12], [0, -0.1]], 0, 0, 0, C.gold, { seg: 14, soft: true, snow: 0, glow: 0.2 });
        g.ball(0.09, 0, -0.95, 0, C.eisen, DRY, 7);
      },
    },
    {
      name: 'beamter', at: [-3.1, 5.0, BACK + 0.03],
      draw: (g) => {
        slab(g, clerk, 0.02, 0, 0, 0, SHADE, DRY);
        slab(g, clerk, 0.03, 0, 0, -0.32, C.pappeHell, DRY);
        g.box(0.06, 1.2, 0.04, 0, -0.75, -0.35, C.leiste, DRY);
        for (const s of [-1, 1]) g.ball(0.03, s * 0.07, 1.04, -0.32, C.blei, DRY, 5);
      },
    },
    {
      // Halb gefärbt, halb gezeichnet
      name: 'fahne', at: [TOWER, 15.65, 0.05],
      draw: (g) => {
        const wave = (a: number, b: number) => (u: number, v: number): V3 => { const t = a + (b - a) * u; return [0.04 + t * 1.5, v * 0.52, Math.sin(t * 5) * 0.09 * t]; };
        sheet(g, 5, 1, wave(0, 0.58), WARE.band, { snow: 0, glow: 0.2 });
        sheet(g, 4, 1, wave(0.58, 1), C.papier, { snow: 0, glow: 0.2 });
        line(g, [[0.58, 0], [0.8, 0], [1, 0], [1, 1], [0.8, 1], [0.58, 1]].map(([t, v]) => wave(t!, t!)(0, v!)), 0.018, C.blei);
      },
    },
  ],
  pose: ({ hour, time, door: tür, kuckuck: { dreh, raus, hängt, läutet } = STILL }) => {
    const door = Math.max(tür, 0.9 * Math.abs(läutet));
    return {
    türLinks: { ry: door * 1.45 }, türRechts: { ry: -door * 1.45 },
    stunde: { rz: (-hour / 12 - dreh) * TAU }, minute: { rz: -((hour % 1) + dreh * 3) * TAU },
    glocke: { rz: glockenschwung(hour, time) + läutet * 0.7 },
    // Hängt die Feder durch, kippt sie an der Uhr nach unten.
    feder: { show: raus > 0.01, rx: hängt * 1.15, sz: Math.max(0.02, raus) }, vogel: { show: raus > 0.01, y: -Math.sin(hängt * 1.15) * raus * FEDER, z: Math.cos(hängt * 1.15) * raus * FEDER, rx: raus > 0.2 ? 0.22 * Math.sin(time * 11) * (1 - hängt * 0.6) : 0 },
    // Dienst von acht bis achtzehn Uhr, danach lehnt er still am Rahmen
    beamter: hour > 8 && hour < 18 ? { x: Math.sin(time * 0.35) * 0.18, y: Math.abs(Math.sin(time * 1.4)) * 0.03, rz: Math.sin(time * 0.7) * 0.05 } : { x: -0.2, rz: 0.1 },
    fahne: { ry: 0.35 * Math.sin(time * 0.6) + 0.15 * Math.sin(time * 1.7) },
    };
  },
  lamps: [
    lamp(-1.7, 3.3, 1.2, 4.6, 0.7), lamp(1.7, 3.3, 1.2, 4.6, 0.7), lamp(-5.4, 0.6, 2.2, 4.4, 0.6), lamp(5.2, 0.6, 2.4, 4, 0.5),
    lamp(4.4, 1.6, -3.4, 4.2, 0.95), lamp(-4.6, 3.3, -1.4, 4.2, 0.55),
  ],
  windows: [],
  signs: [nameplate, later, here, knock, plate('9 bestellt', -0.5, CLOCK, FRONT + 0.15, 0, 0.36, 0.15), plate('Inhalt: 1 Rathaus', 0, 9.75, BACK - 0.02, Math.PI, 1.75, 0.36, { bg: '#b68a58', fg: '#5f4224', border: '', lamp: 1.3 })],
  smokes: [],
};
