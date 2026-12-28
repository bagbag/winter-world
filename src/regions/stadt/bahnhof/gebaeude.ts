import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import type { Pose } from '../../model.ts';
import { C, FLOOR, arc, dial, dry, flat, hand, hands, mark, pane, plate, rect, sash, scatter, type Draw, type GlassModel, type P2 } from './kit.ts';
import { HALL_FLAMES, counters, hall } from './halle.ts';
import { waiting, waitingGreen, waitingLoose, wartesaal } from './wartesaal.ts';
import { OFFICE_FLAME, office } from './dienststube.ts';
import { LOST_FLAME, lost } from './fundbuero.ts';

/**
 * Empfangsgebäude. Ursprung in der alten Mitte (−12 | 41,6), Bahnsteig bei +z, Stadt bei −z.
 * Der Fußweg an der Ostseite (x = +8,4) und der Gehweg vor der Nordseite (z ≤ −2) bleiben frei.
 */
export const HALL = 3.3, WEST = -8.4, EAST = 7.85, NORTH = -1.7, SOUTH = 1.85, MIDDLE = 5.78;
const T = 0.18, IN = 0.06, EAVE = 3.05, MID = (NORTH + SOUTH) / 2, SLOPE = 0.68, RIDGE = EAVE + (SOUTH - NORTH) / 2 * Math.tan(SLOPE);
const AY = 2.9, AR = 3.42, FY = 3.2, FR = 2.2, CLOCK_Y = 6.4, CR = 0.95, CLOCK = 0.68;

export type StationState = {
  /** Weltstunde */
  readonly hour: number;
  /** Uhr für den Fernzug. Fehlt er noch, steht sie. */
  readonly express?: number;
  /** Sekunden, für das Pendel */
  readonly time?: number;
  /** Türen, 0 zu … 1 offen */
  readonly north?: number; readonly south?: number; readonly office?: number;
  /** Windrichtung der Wetterfahne, rad */
  readonly wind?: number;
};

/** Giebel der Halle: großer Bogen, darauf der Uhrenaufsatz */
const cut = (AR * AR - CR * CR + (CLOCK_Y - AY) ** 2) / (2 * (CLOCK_Y - AY)), cx = Math.sqrt(AR * AR - cut * cut);
const outer: P2[] = [
  ...arc(AR, 0, AY, 0, Math.atan2(cut, cx), 12),
  ...arc(CR, 0, CLOCK_Y, Math.atan2(cut + AY - CLOCK_Y, cx), Math.PI - Math.atan2(cut + AY - CLOCK_Y, cx), 12),
  ...arc(AR, 0, AY, Math.PI - Math.atan2(cut, cx), Math.PI, 12),
];
const fan = arc(FR, 0, FY, 0, Math.PI, 20);
/** Klapptafel zum Bahnsteig, im Fächer vor den Sprossen: Hinter ihnen in der Halle war sie nicht zu lesen. */
export const HALL_BOARD = { at: [0, FY + 0.6, SOUTH + 0.13] as const, w: 3.5, h: 0.88, rows: 3, cols: 22 };
const kasten: Draw = (g) => {
  const { at: [x, y, z], w, h } = HALL_BOARD;
  g.box(w + 0.08, h + 0.08, 0.2, x, y - h / 2 - 0.04, z - 0.105, C.holzDunkel, { stuff: 'holz', snow: 0.6 });
};
/** Messingkante und Lampenreihe */
const kastenFein: Draw = (g) => {
  const { at: [x, y, z], w, h } = HALL_BOARD, o = { stuff: 'metall', snow: 0.2 } as const;
  for (const q of [-1, 1]) {
    g.box(w + 0.12, 0.05, 0.05, x, y + q * (h / 2 + 0.035) - 0.025, z, C.messing, o);
    g.box(0.05, h + 0.1, 0.05, x + q * (w / 2 + 0.035), y - h / 2 - 0.05, z, C.messing, o);
  }
  for (let i = 0; i < 4; i++) {
    const lx = x + (i - 1.5) * 0.86, ly = y + h / 2;
    g.beam([lx, ly + 0.05, z - 0.05], [lx, ly + 0.2, z + 0.2], 0.014, C.messing, { stuff: 'metall', snow: 0 });
    g.cone(0.09, 0.1, lx, ly + 0.14, z + 0.22, C.tanne, { snow: 0.4 }, 8);
    g.ball(0.04, lx, ly + 0.14, z + 0.22, C.birne, { glow: 4, snow: 0 }, 6);
  }
};
const DOOR = 0.84, HEAD = 2.62;
const low: readonly P2[][] = [rect(-DOOR, FLOOR, DOOR, HEAD), ...[-1, 1].map((s) => (s < 0 ? rect(-2.78, 0.85, -1.22, HEAD) : rect(1.22, 0.85, 2.78, HEAD)))];

/** Fassade der Halle; Außenseite nach +z, Außenfläche bei z = 0 */
function front(g: Geo): void {
  plate(g, [[-AR, 0], [AR, 0], ...outer], [fan, ...low], -T, T, C.ziegel, { snow: 0.1 });
  // Sockel links und rechts der Tür, Gesimse, Ecklisenen
  for (const s of [-1, 1]) {
    g.box(AR - DOOR - 0.1, 0.62, 0.07, s * (DOOR + 0.1 + (AR - DOOR - 0.1) / 2), 0, 0.035, C.sockel);
    g.box(0.34, 2.36, 0.1, s * (AR - 0.17), 0.62, 0.04, C.stein, { snow: 0.3 });
    g.box(1.72, 0.1, 0.16, s * 2, 0.76, 0.05, C.stein);
  }
  g.box(AR * 2 + 0.16, 0.2, 0.16, 0, 2.98, 0.04, C.stein);
  // Archivolte und Abdeckung des Giebels
  plate(g, [...arc(FR + 0.26, 0, FY, 0, Math.PI, 20), ...arc(FR, 0, FY, Math.PI, 0, 20)], [], 0, 0.07, C.stein, { snow: 0.5 });
  for (let i = 1; i < outer.length; i++) {
    const [ax, ay] = outer[i - 1]!, [bx, by] = outer[i]!, a = Math.atan2(by - ay, bx - ax), l = Math.hypot(bx - ax, by - ay);
    g.box(l + 0.05, 0.09, T + 0.2, (ax + bx) / 2, (ay + by) / 2 - 0.045, -T / 2, C.stein, { rz: a, snow: 0 });
    if (Math.abs(Math.cos(a)) > 0.3) g.box(l + 0.04, 0.08, T + 0.14, (ax + bx) / 2 - Math.sin(a) * -0.07, (ay + by) / 2 + Math.abs(Math.cos(a)) * 0.07 - 0.04, -T / 2, C.schnee, { rz: a });
  }
  // Fächerfenster: Strahlen, Ringe, Kämpfer
  dry((f) => {
    f.box(FR * 2, 0.1, 0.12, 0, FY, -0.09, C.rahmen);
    for (const r of [FR - 0.05, 0.86]) {
      const p = arc(r, 0, FY, 0, Math.PI, 16);
      for (let i = 1; i < p.length; i++) f.beam([p[i - 1]![0], p[i - 1]![1], -0.09], [p[i]![0], p[i]![1], -0.09], 0.052, C.rahmen);
    }
    for (let i = 1; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      f.beam([Math.cos(a) * 0.2, FY + Math.sin(a) * 0.2, -0.09], [Math.cos(a) * FR, FY + Math.sin(a) * FR, -0.09], 0.04, C.rahmen);
    }
    f.cyl(0.24, 0.24, 0.12, 0, FY + 0.02, -0.09, C.rahmen, { rx: Math.PI / 2 }, 14);
    for (const s of [-1, 1]) sash(f, s * 2 - 0.78, s * 2 + 0.78, 0.85, HEAD, 3, 2, -0.09);
    sash(f, -DOOR, DOOR, 2.24, HEAD, 4, 1, -0.09);
    for (const s of [-1, 1]) f.box(0.09, 2, 0.14, s * (DOOR - 0.045), FLOOR, -0.09, C.rahmen);
  })(g);
  g.at(0, CLOCK_Y, 0.02, 0, () => dry((f) => dial(f, CLOCK, 0x6a4a22, false))(g));
}
/** Innenputz derselben Wand */
const frontLining: Draw = (g) => plate(g, [[-3.18, FLOOR - 0.03], [3.18, FLOOR - 0.03], [3.18, 3], ...arc(3.05, 0, AY, 0.05, Math.PI - 0.05, 16), [-3.18, 3]], [fan, ...low], -T - IN, IN, 0xe9d3a2, { stuff: 'putz' });
function frontFine(g: Geo): void {
  g.at(0, CLOCK_Y, 0.02, 0, () => dry((f) => {
    dial(f, CLOCK, 0x6a4a22, true);
    f.torus(CLOCK * 1.18, 0.035, 0, 0, 0, C.messing);
  })(g));
  // Keilsteine. Der Scheitel bleibt frei, dort sitzt die Uhr.
  for (let i = 0; i < 17; i++) {
    const a = ((i + 0.5) / 17) * Math.PI;
    if (i % 2 || i === 8) continue;
    g.box(0.27, 0.3, 0.05, Math.cos(a) * (FR + 0.13), FY + Math.sin(a) * (FR + 0.13) - 0.15, 0.085, 0xcdbb98, { rz: a - Math.PI / 2, snow: 0.3 });
  }
  // Zahnfries, Ziegelbänder, Eckquader
  for (let i = 0; i < 30; i++) g.box(0.1, 0.09, 0.07, (i / 29 - 0.5) * 6.6, 2.89, 0.045, C.stein, { snow: 0 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) g.box(i % 2 ? 0.44 : 0.32, 0.25, 0.05, s * (AR - 0.012 - (i % 2 ? 0.22 : 0.16)), 0.7 + i * 0.37, 0.09, 0xeadcc0, { snow: 0.2 });
    // Sockelfugen
    for (let i = 0; i < 4; i++) g.box(0.02, 0.6, 0.02, s * (1.35 + i * 0.52), 0, 0.066, 0x5f5953, { snow: 0 });
    // Tannengirlande unter dem Fächer
    for (let i = 0; i < 9; i++) {
      const t = i / 8, x = s * (0.15 + t * 2.1), y = 3.12 - Math.sin(t * Math.PI) * 0.16;
      g.ball(0.085, x, y, 0.12, C.tanne, { snow: 0.7, sx: 1.7 }, 6);
      if (i % 2) g.ball(0.036, x, y - 0.06, 0.2, i % 4 === 1 ? 0xc8302a : 0xffd27a, { snow: 0, glow: i % 4 === 1 ? 0 : 3.4 }, 6);
    }
    // Wandlaternen neben der Tür
    g.beam([s * 1.03, 2.3, 0], [s * 1.03, 2.38, 0.3], 0.022, C.eisenDunkel, { snow: 0 });
    g.cyl(0.095, 0.065, 0.2, s * 1.03, 2.06, 0.3, C.birne, { snow: 0, glow: 3.8 }, 6);
    g.cone(0.14, 0.12, s * 1.03, 2.26, 0.3, C.eisenDunkel, {}, 6);
  }
  // Verstreute dunklere Steine, damit die Ziegelwand nicht glatt ist
  for (let i = 0; i < 46; i++) {
    const a = scatter(i) * Math.PI, r = FR + 0.42 + scatter(i + 70) * 0.68, x = Math.cos(a) * r, y = 3.3 + Math.floor((Math.sin(a) * r) / 0.1) * 0.1;
    if (Math.hypot(x, y - AY) > AR - 0.15 || Math.hypot(x, y - CLOCK_Y) < CLOCK * 1.35) continue;
    mark(g, 0.2, 0.08, x, y, i % 3 ? 0.006 : 0.01, i % 3 ? C.ziegelDunkel : 0xb96a4e, { snow: 0 });
  }
}
const frontGlass: Draw = (g) => {
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI;
    pane(g, 1.05, FR * 0.98, Math.cos(a) * FR * 0.5, FY + Math.sin(a) * FR * 0.5, -0.09, { rz: a - Math.PI / 2 });
  }
  for (const s of [-1, 1]) pane(g, 1.5, HEAD - 0.9, s * 2, (0.85 + HEAD) / 2, -0.09);
};

/** Dachfläche eines Flügels zwischen den Abständen d0 und d1 vom First */
function slope(g: Geo, x0: number, x1: number, side: 1 | -1, d0: number, d1: number, thick: number, color: number, lift = 0, snow = 0): void {
  const dm = (d0 + d1) / 2, n = lift + thick / 2, y = RIDGE - Math.tan(SLOPE) * dm + Math.cos(SLOPE) * n, z = MID + side * (dm + Math.sin(SLOPE) * n);
  g.box(x1 - x0, thick, (d1 - d0) / Math.cos(SLOPE), (x0 + x1) / 2, y - thick / 2, z, color, { rx: SLOPE * side, snow, stuff: lift < 0 ? 'bretter' : 'lack' });
}
const GLASS0 = 0.42, GLASS1 = 1.42;
function wingRoof(g: Geo, x0: number, x1: number, r0: number, r1: number): void {
  slope(g, x0, x1, -1, 0, 2.02, 0.1, C.schiefer, 0, 0.4);
  slope(g, x0 + 0.05, x1, -1, 0.02, 1.95, 0.13, C.schnee, 0.1, 1);
  slope(g, x0, x1, 1, 0, GLASS0, 0.1, C.schiefer);
  slope(g, x0, x1, 1, GLASS1, 1.86, 0.1, C.schiefer);
  slope(g, x0, r0, 1, GLASS0, GLASS1, 0.1, C.schiefer);
  slope(g, r1, x1, 1, GLASS0, GLASS1, 0.1, C.schiefer);
  slope(g, x0 + 0.05, x1, 1, 0.02, GLASS0 - 0.05, 0.1, C.schnee, 0.1, 1);
  slope(g, x0 + 0.05, x1, 1, GLASS1 + 0.07, 1.84, 0.08, C.schnee, 0.1, 1);
  for (const [a, b] of [[x0 + 0.05, r0 - 0.05], [r1 + 0.05, x1]] as const) if (b - a > 0.1) slope(g, a, b, 1, GLASS0 - 0.05, GLASS1 + 0.07, 0.09, C.schnee, 0.1, 1);
  // Oberlichtband
  for (const d of [GLASS0, GLASS1]) slope(g, r0 - 0.04, r1 + 0.04, 1, d - 0.04, d + 0.04, 0.15, C.rahmen, 0.01);
  const n = Math.round((r1 - r0) / 0.52);
  for (let i = 0; i <= n; i++) {
    const x = r0 + ((r1 - r0) * i) / n;
    slope(g, x - 0.035, x + 0.035, 1, GLASS0, GLASS1, 0.12, C.rahmen, 0.01);
  }
  g.box(x1 - x0, 0.09, 0.16, (x0 + x1) / 2, RIDGE + 0.1, MID, C.schnee);
}
const roofGlass = (g: Geo, r0: number, r1: number) => {
  const d = (GLASS0 + GLASS1) / 2;
  pane(g, r1 - r0, (GLASS1 - GLASS0) / Math.cos(SLOPE), (r0 + r1) / 2, RIDGE - Math.tan(SLOPE) * d + 0.05, MID + d + 0.03, { rx: SLOPE - Math.PI / 2 });
};

type Hole = readonly [x0: number, y0: number, x1: number, y1: number, nx: number, ny: number];
/** Außenwand; Außenseite nach +z bei z = 0 */
function wall(g: Geo, x0: number, x1: number, holes: readonly Hole[], gable = false): void {
  const cut = holes.map(([a, b, c, d]) => rect(a, b, c, d)), mid = (x0 + x1) / 2;
  plate(g, gable ? [[x0, 0], [x1, 0], [x1, EAVE], [mid, RIDGE - 0.02], [x0, EAVE]] : rect(x0, 0, x1, EAVE), cut, -T, T, C.ziegel, { snow: 0.1 });
  for (const [a, b, c, d, nx, ny] of holes) {
    dry((f) => sash(f, a, c, b > FLOOR ? b : 2.24, d, nx, ny, -0.09))(g);
    if (b > FLOOR) g.box(c - a + 0.2, 0.09, 0.15, (a + c) / 2, b - 0.09, 0.076, C.stein);
    g.box(c - a + 0.24, 0.165, 0.07, (a + c) / 2, d - 0.005, 0.03, C.stein, { snow: 0.5 });
  }
  let a = x0;
  for (const h of [...holes.filter((h) => h[1] <= FLOOR), [x1, 0, x1] as const]) {
    if (h[0] - a > 0.05) g.box(h[0] - a, 0.55, 0.07, (a + h[0]) / 2, 0, 0.035, C.sockel);
    a = h[2];
  }
  g.box(x1 - x0 + 0.02, 0.14, 0.1, mid, EAVE - 0.16, 0.04, C.stein, { snow: 0.3 });
}
/** Innenputz und Holzverkleidung derselben Wand, je Raum */
function lining(g: Geo, x0: number, x1: number, holes: readonly Hole[], inner: number, dado: number, split?: { x: number; inner: number; dado: number }): void {
  const inset = (x: number) => (Math.abs(x) === HALL ? IN : T), l = x0 + inset(x0), r = x1 - inset(x1);
  const rooms = split ? [{ a: l, b: split.x - 0.05, inner, dado }, { a: split.x + 0.05, b: r, inner: split.inner, dado: split.dado }] : [{ a: l, b: r, inner, dado }];
  for (const r of rooms) {
    const mine = holes.filter(([a, , c]) => a > r.a && c < r.b).map(([a, b, c, d]) => rect(a, b <= FLOOR ? b - 0.005 : b, c, d));
    plate(g, rect(r.a, FLOOR - 0.03, r.b, EAVE), mine, -T - IN, IN, r.inner, { stuff: 'putz' });
    // Holzverkleidung bis Brusthöhe, von Türen unterbrochen
    let a = r.a;
    for (const h of [...holes.filter((h) => h[1] <= FLOOR && h[0] > r.a && h[2] < r.b), [r.b, 0, r.b, 0, 0, 0] as const]) {
      if (h[0] - a > 0.12) g.box(h[0] - a, 0.55, 0.04, (a + h[0]) / 2, FLOOR, -T - IN - 0.02, r.dado, { stuff: 'latten' });
      a = h[2];
    }
  }
}
const holeGlass = (g: Geo, holes: readonly Hole[]) => {
  for (const [a, b, c, d] of holes) if (b > FLOOR) pane(g, c - a, d - b, (a + c) / 2, (b + d) / 2, -0.09);
};
function wallFine(g: Geo, x0: number, x1: number, holes: readonly Hole[], seed: number): void {
  for (let i = 0; i < 46; i++) {
    const row = Math.floor(scatter(seed + i) * 20), x = x0 + 0.24 + (Math.floor(scatter(seed + i + 50) * ((x1 - x0 - 0.5) / 0.23)) + (row % 2) / 2) * 0.23, y = 0.72 + row * 0.1;
    if (holes.some(([a, b, c, d]) => x > a - 0.24 && x < c + 0.24 && y > b - 0.24 && y < d + 0.2)) continue;
    mark(g, 0.2, 0.08, x, y, i % 3 ? 0.006 : 0.01, i % 3 ? C.ziegelDunkel : 0xb96a4e, { snow: 0 });
  }
  for (let i = 0; i < (x1 - x0) / 0.3; i++) g.box(0.09, 0.1, 0.06, x0 + 0.15 + i * 0.3, EAVE - 0.27, 0.03, C.stein, { snow: 0 });
}

/* Öffnungen, jeweils von außen gesehen. Nach Norden und Westen läuft die Wand spiegelverkehrt. */
const southW: Hole[] = [[-7.75, 0.95, -4.05, 2.4, 6, 2]];
const southE: Hole[] = [[3.6, FLOOR, 4.3, 2.5, 2, 1], [4.48, 0.95, 5.6, 2.4, 2, 2], [6.02, 0.8, 7.55, 2.4, 3, 2]];
const northW: Hole[] = [[4.5, 1.25, 5.7, 2.4, 3, 2]];
const northE: Hole[] = [[-5.35, 1.55, -4.35, 2.4, 2, 1]];
const west: Hole[] = [[MID - 0.75, 0.95, MID + 0.75, 2.4, 3, 2]];
const east: Hole[] = [[-MID - 0.7, 1.15, -MID + 0.7, 2.35, 1, 1]];
/** Setzt alle vier Flügelwände an ihren Platz. Reihenfolge: Süd W/O, Nord W/O, West, Ost */
const walls = (g: Geo, fn: (x0: number, x1: number, holes: readonly Hole[], i: number) => void) => {
  g.at(0, 0, SOUTH, 0, () => {
    fn(WEST, -HALL, southW, 0);
    fn(HALL, EAST, southE, 1);
  });
  g.at(0, 0, NORTH, Math.PI, () => {
    fn(HALL, -WEST, northW, 2);
    fn(-EAST, -HALL, northE, 3);
  });
  g.at(WEST, 0, 0, -Math.PI / 2, () => fn(NORTH, SOUTH, west, 4));
  g.at(EAST, 0, 0, Math.PI / 2, () => fn(-SOUTH, -NORTH, east, 5));
};
const WAIT = [0xe8dcb8, 0x55806c] as const, OFFICE = [0x9db7c4, 0x3c566a] as const, LOST = [0xd9a9a0, 0x7a4450] as const;

/** Tonnengewölbe: unten Kupfer, oben Glas */
const VN = 16, VR = 3.24, VAULT0 = NORTH + T, VAULT1 = SOUTH - T, VL = VAULT1 - VAULT0, VZ = (VAULT0 + VAULT1) / 2;
const strip = (i: number) => {
  const a = ((i + 0.5) / VN) * Math.PI;
  return { a, x: Math.cos(a) * VR, y: AY + Math.sin(a) * VR, w: (VR * Math.PI) / VN };
};
const solid = (i: number) => i < 4 || i > VN - 5;

/** Alles, was den Räumen innen Gestalt gibt: Böden, Putz, Decken, Schalterwand. Schon von weitem durch Fenster und Glasdach zu sehen. */
export const innenbau: Draw = (g) => {
    g.box(EAST - WEST - T * 2, FLOOR, SOUTH - NORTH - T * 2, (EAST + WEST) / 2, 0, MID, 0x5c3d26);
    g.box(HALL * 2 - 0.2, 0.02, SOUTH - NORTH - 0.2, 0, FLOOR - 0.005, MID, 0xd4c3a0, { stuff: 'stein' });
    g.at(0, 0, SOUTH, 0, () => frontLining(g));
    g.at(0, 0, NORTH, Math.PI, () => frontLining(g));
    walls(g, (x0, x1, holes, i) => {
      if (i === 1) lining(g, x0, x1, holes, ...OFFICE, { x: MIDDLE, inner: LOST[0], dado: LOST[1] });
      else if (i === 3) lining(g, x0, x1, holes, ...LOST, { x: -MIDDLE, inner: OFFICE[0], dado: OFFICE[1] });
      else lining(g, x0, x1, holes, (i === 5 ? LOST : WAIT)[0], (i === 5 ? LOST : WAIT)[1]);
    });
    // Trennwände mit Durchgang zum Wartesaal
    const gable: P2[] = [[NORTH + T, FLOOR - 0.005], [SOUTH - T, FLOOR - 0.005], [SOUTH - T, EAVE + 0.1], [MID, RIDGE - 0.02], [NORTH + T, EAVE + 0.1]];
    const back = gable.map(([x, y]): P2 => [-x, y]).reverse();
    const pass = rect(-0.55, FLOOR - 0.005, 0.55, 2.35);
    g.at(-HALL, 0, 0, -Math.PI / 2, () => {
      plate(g, gable, [pass], 0, 0.06, WAIT[0], { stuff: 'putz' });
      plate(g, gable, [pass], -0.1, 0.1, 0xe9d3a2, { stuff: 'putz' });
      for (const s of [-1, 1]) g.box(0.1, 2.15, 0.23, s * 0.55, FLOOR, -0.02, C.holzDunkel, { stuff: 'holz' });
      g.box(1.3, 0.13, 0.24, 0, 2.345, -0.02, C.holzDunkel, { stuff: 'holz' });
    });
    g.at(HALL, 0, 0, Math.PI / 2, () => {
      plate(g, back, [], 0, 0.06, OFFICE[0], { stuff: 'putz' });
      plate(g, back, [], -0.1, 0.1, 0xe9d3a2, { stuff: 'putz' });
    });
    g.at(MIDDLE, 0, 0, Math.PI / 2, () => {
      plate(g, back.map(([x, y]): P2 => [x, Math.min(y, EAVE)]), [], 0, 0.05, LOST[0], { stuff: 'putz' });
      plate(g, back.map(([x, y]): P2 => [x, Math.min(y, EAVE)]), [], -0.05, 0.05, OFFICE[0], { stuff: 'putz' });
    });
    // Giebelfelder über der Traufe und Decke aus Brettern, das Oberlicht bleibt frei
    for (const [x, ry, c] of [[WEST + T, Math.PI / 2, WAIT[0]], [EAST - T, -Math.PI / 2, LOST[0]]] as const) g.at(x, 0, MID, ry, () => plate(g, [[-1.6, EAVE - 0.02], [1.6, EAVE - 0.02], [0, RIDGE - 0.12]], [], 0, IN, c, { stuff: 'putz' }));
    for (const [x0, x1, r0, r1] of [[WEST + T, -HALL - 0.06, WEST + 0.75, -HALL - 0.55], [HALL + 0.06, EAST - T, HALL + 0.5, EAST - 0.45]] as const)
      for (const [a, b, s, d0, d1] of [[x0, x1, -1, 0, 1.72], [x0, x1, 1, 0, GLASS0 - 0.03], [x0, x1, 1, GLASS1 + 0.03, 1.72], [x0, r0 - 0.04, 1, GLASS0 - 0.03, GLASS1 + 0.03], [r1 + 0.04, x1, 1, GLASS0 - 0.03, GLASS1 + 0.03]] as const) slope(g, a, b, s, d0, d1, 0.03, 0xb08454, -0.05);
    for (let i = 0; i < VN; i++) if (solid(i)) { const { a, x, y, w } = strip(i); g.box(w + 0.03, 0.02, VL, x - Math.cos(a) * 0.055, y - Math.sin(a) * 0.055 - 0.01, VZ, i % 2 ? 0xd9c79c : 0xcdb888, { rz: a - Math.PI / 2, stuff: 'holz' }); }
    counters(g);
};

function doorLeaf(w: number, h: number, dir: 1 | -1, color: number): Draw {
  return dry((g) => {
    const x = (dir * w) / 2;
    for (const [q, t] of [[0, 0.42], [h - 0.1, 0.1]] as const) g.box(w, t, 0.055, x, q, 0, color);
    for (const s of [-1, 1]) g.box(0.09, h - 0.5, 0.055, x + s * (w / 2 - 0.045), 0.41, 0, color);
    g.box(w - 0.18, 0.05, 0.04, x, 1.12, 0, color);
    g.box(w - 0.2, 0.26, 0.075, x, 0.09, 0, 0x74492e);
    for (const s of [-1, 1]) {
      g.box(0.035, 0.34, 0.03, x + dir * (w / 2 - 0.06), 0.8, s * 0.055, C.messing);
      g.cyl(0.085, 0.085, 0.02, x, 1.36, s * 0.035, C.tanne, { rx: Math.PI / 2 }, 10);
      g.ball(0.025, x, 1.29, s * 0.05, 0xc8302a, {}, 5);
    }
  });
}

/** Drei Uhren in der Dienststube: die Stadt, die eigene, der Fernzug */
export const OFFICE_CLOCKS = [[3.98, 2.3], [4.62, 2.3], [5.26, 2.3]] as const;
const OC = 0.225, OZ = NORTH + T + IN + 0.09;
/** Pfeiffers eigene Uhr geht vor. Er nennt das vorausschauend. */
const AHEAD = 4 / 60;

function outside(g: Geo): void {
  g.at(0, 0, SOUTH, 0, () => frontFine(g));
  kastenFein(g);
  g.at(0, 0, NORTH, Math.PI, () => frontFine(g));
  walls(g, (x0, x1, holes, i) => wallFine(g, x0, x1, holes, 100 + i * 100));
  // Eiszapfen an der Nordtraufe
  const ey = RIDGE - Math.tan(SLOPE) * 2.02;
  for (let i = 0; i < 34; i++) {
    const x = i < 18 ? WEST + 0.1 + i * 0.28 : HALL + 0.2 + (i - 18) * 0.28, l = 0.1 + ((i * 7) % 5) * 0.05;
    g.cone(0.028, -l, x, ey + 0.02, MID - 2.03, 0xc4e2f0, { snow: 0 }, 5);
  }
  // Anschlag an der Nordseite, Fußmatte, Abstreifer, Postkasten für verspätete Entschuldigungen
  g.at(-6.6, 0, NORTH, Math.PI, () => dry((f) => {
    f.box(1.4, 0.95, 0.06, 0, 1.2, 0.05, C.holzDunkel);
    [[-0.44, 0.48, 0xf5ecd8], [0, 0.55, 0xbfd4e6], [0.44, 0.42, 0xf1d9a8]].forEach(([x, h, c], k) => {
      f.box(0.36, h!, 0.015, x!, 1.28 + (k % 2) * 0.06, 0.09, c!);
      for (let l = 0; l < 4; l++) f.box(0.24 - (l % 2) * 0.07, 0.022, 0.012, x!, 1.36 + l * 0.075 + (k % 2) * 0.06, 0.102, 0x6a5a48);
      f.ball(0.02, x!, 1.24 + h! + (k % 2) * 0.06, 0.105, 0xc8302a, {}, 5);
    });
  })(g));
  dry((f) => {
    f.box(1.5, 0.02, 0.5, 0, FLOOR + 0.012, SOUTH - 0.62, 0x5b4030);
    f.box(1.5, 0.02, 0.5, 0, FLOOR + 0.012, NORTH + 0.55, 0x5b4030);
  })(g);
}
/** Offener Dachstuhl */
function beams(g: Geo, xs: readonly number[]): void {
  for (const x of xs) {
    g.box(0.1, 0.12, SOUTH - NORTH - 0.3, x, 3.02, MID, C.holzDunkel, { stuff: 'holz' });
    g.box(0.09, RIDGE - 3.3, 0.09, x, 3.1, MID, C.holzDunkel, { stuff: 'holz' });
    for (const s of [-1, 1]) g.beam([x, 3.1, MID + s * 0.8], [x, 3.72, MID + s * 0.05], 0.04, C.holzDunkel, { stuff: 'holz' });
  }
}
function officeClocks(g: Geo): void {
  // Zifferblätter der Dienststube, darunter Schilder zum Ansehen statt Lesen: Haus, Pfeife, Fragezeichen
  OFFICE_CLOCKS.forEach(([x, y], i) => g.at(x, y, OZ, 0, () => dry((f) => {
    dial(f, OC, [0x6a4a22, C.messing, 0x35506b][i]!, true);
    f.box(0.36, 0.17, 0.02, 0, -0.44, -0.03, C.papier);
    if (i === 0) {
      f.box(0.1, 0.06, 0.02, 0, -0.42, -0.015, 0xa8553d);
      flat(f, [[-0.075, 0], [0.075, 0], [0, 0.055]], -0.004, C.schiefer);
    } else if (i === 1) {
      f.cyl(0.035, 0.035, 0.02, -0.03, -0.37, -0.012, C.messing, { rx: Math.PI / 2 }, 9);
      f.box(0.1, 0.03, 0.02, 0.04, -0.36, -0.012, C.messing);
    } else {
      f.torus(0.03, 0.011, 0, -0.33, -0.012, 0xb23a34);
      f.box(0.02, 0.03, 0.02, 0.006, -0.39, -0.012, 0xb23a34);
      f.box(0.02, 0.02, 0.02, 0.006, -0.42, -0.012, 0xb23a34);
    }
  })(g)));
}
/** Nahdetails in Stücken, die sich ohne Ruckeln nacheinander aufbauen lassen; `x` ist die Mitte. */
export const rooms: readonly { readonly x: number; readonly draw: Draw; /** gehört unter das Raumlicht */ readonly inside: boolean }[] = [
  { x: 0, draw: outside, inside: false },
  { x: 0, draw: hall, inside: true },
  { x: -5.9, draw: (g) => { waiting(g); beams(g, [-7.9, -6.4, -4.9]); }, inside: true },
  { x: -5.9, draw: waitingLoose, inside: true },
  { x: -5.9, draw: waitingGreen, inside: true },
  { x: 4.6, draw: (g) => { office(g); officeClocks(g); beams(g, [3.9, 5.3]); }, inside: true },
  { x: 6.8, draw: (g) => { lost(g); beams(g, [6.7]); }, inside: true },
];
const Z0 = NORTH + T + IN - 0.01, Z1 = SOUTH - T - IN + 0.01, OBEN = { y0: FLOOR, y1: 4.5, z0: Z0, z1: Z1 } as const;
/** Vier Räume, verbunden durch Türen und Glas. Lampen und Öfen stehen dort, wo die Zeichner sie hinstellen. */
export const lights: readonly InteriorPlan[] = [
  wartesaal,
  { box: { ...OBEN, x0: -HALL + 0.06, x1: HALL - 0.06, y1: 6.2 }, lights: [
    ...[[Z1, Math.PI], [Z0, 0]].flatMap(([z, ry]) => [{ kind: 'fenster', at: [0, 4.0, z!], size: [4, 1.7], ry: ry!, power: 0.7 }, { kind: 'fenster', at: [0, 1.7, z!], size: [5.4, 1.7], ry: ry!, power: 0.6 }] as const),
    { kind: 'fenster', at: [0, 5.9, MID], size: [4.4, 2.8], above: true, power: 0.7 },
    ...([[-1.7, 4.0], [0, 4.55], [1.7, 4.0]] as const).map(([x, y]) => ({ kind: 'lampe', at: [x, y, 0.55], power: 1.1 }) as const),
    { kind: 'lampe', at: [0, 4.2, -0.4], power: 0.7 }, { kind: 'lampe', at: [-1.6, 1.5, -0.9], power: 0.25 },
    ...HALL_FLAMES.map(([x, y, z]) => ({ kind: 'kerze', at: [x, y + 0.18, z + 0.08], power: 0.45 }) as const),
  ] },
  { box: { ...OBEN, x0: HALL + 0.06, x1: MIDDLE - 0.05 }, lights: [
    { kind: 'fenster', at: [4.6, 1.7, Z1], size: [1.9, 1.5], ry: Math.PI, power: 0.8 }, { kind: 'fenster', at: [4.75, 3.72, MID + 0.92], size: [1.8, 1.2], above: true, power: 0.8 },
    { kind: 'lampe', at: [4.62, 2.42, 0.45], power: 1 }, { kind: 'lampe', at: [4.58, 1.2, -1.04], power: 0.16, color: 0xc8f0b0 }, { kind: 'ofen', at: [3.78, 0.65, -0.78], power: 0.45 },
    { kind: 'kerze', at: [OFFICE_FLAME[0] + 0.1, OFFICE_FLAME[1] + 0.1, OFFICE_FLAME[2]], power: 0.3 },
  ] },
  { box: { ...OBEN, x0: MIDDLE + 0.05, x1: EAST - T - IN }, lights: [
    { kind: 'fenster', at: [6.78, 1.6, Z1], size: [1.5, 1.6], ry: Math.PI, power: 0.8 }, { kind: 'fenster', at: [6.6, 3.72, MID + 0.92], size: [1.5, 1.2], above: true, power: 0.8 },
    { kind: 'fenster', at: [EAST - T - IN, 1.75, MID], size: [1.4, 1.2], ry: -Math.PI / 2, power: 0.6 }, { kind: 'lampe', at: [6.72, 2.42, 0.5], power: 1.2 },
    { kind: 'kerze', at: [LOST_FLAME[0], LOST_FLAME[1] + 0.26, LOST_FLAME[2]], power: 0.4 },
  ] },
];

export const station: GlassModel<StationState> = {
  name: 'Bahnhof Tellerrand',
  area: { x0: WEST - 0.2, x1: EAST + 0.2, z0: -2.35, z1: 2.32, top: 8.3 },
  base: (g) => {
    // Stufe zur Stadt
    g.box(2.2, 0.15, 0.3, 0, 0, NORTH - 0.15, C.sockel);
    for (const [x, w, z] of [[0, 1.66, NORTH + T / 2], [0, 1.66, SOUTH - T / 2], [3.95, 0.68, SOUTH - T / 2]] as const) g.box(w, 0.03, T + 0.04, x, FLOOR - 0.005, z, C.holzDunkel, { snow: 0 });
    g.at(0, 0, SOUTH, 0, () => front(g));
    kasten(g);
    g.at(0, 0, NORTH, Math.PI, () => front(g));
    walls(g, (x0, x1, holes, i) => {
      wall(g, x0, x1, holes, i > 3);
    });
    wingRoof(g, WEST - 0.18, -HALL - 0.02, WEST + 0.75, -HALL - 0.55);
    wingRoof(g, HALL + 0.02, EAST + 0.18, HALL + 0.5, EAST - 0.45);
    // Gewölbe
    for (let i = 0; i < VN; i++) {
      const { a, x, y, w } = strip(i), o = { rz: a - Math.PI / 2, snow: 0 };
      if (solid(i)) {
        g.box(w + 0.03, 0.08, VL, x, y - 0.04, VZ, C.kupfer, o);
        if (i > 1 && i < VN - 2) g.box(w + 0.02, 0.1, VL - 0.05, x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09 - 0.05, VZ, C.schnee, { ...o, snow: 1 });
      }
      for (const z of [-0.58, 0.58]) g.box(w + 0.06, 0.1, 0.09, x, y - 0.05, VZ + z, C.rahmen, o);
    }
    for (let i = 4; i <= VN - 4; i++) {
      const a = (i / VN) * Math.PI;
      g.box(0.075, 0.13, VL, Math.cos(a) * VR, AY + Math.sin(a) * VR - 0.065, VZ, C.rahmen, { rz: a - Math.PI / 2, snow: 0.15 });
    }
    // Firsthaube mit Schnee
    g.box(0.5, 0.2, VL - 0.3, 0, AY + VR + 0.02, VZ, C.kupfer, { snow: 0 });
    g.box(0.66, 0.06, VL - 0.2, 0, AY + VR + 0.22, VZ, C.kupfer);
    g.box(0.6, 0.09, VL - 0.24, 0, AY + VR + 0.28, VZ, C.schnee);
    // Schornsteine: Wartesaalofen, Kanonenofen der Dienststube
    for (const [x, z, h] of [[-7.55, -0.8, 5.5], [5.3, -1.05, 5.0]] as const) {
      g.box(0.56, h - 3.3, 0.5, x, 3.3, z, C.ziegelDunkel);
      g.box(0.7, 0.12, 0.64, x, h, z, C.stein);
      g.cyl(0.13, 0.16, 0.3, x, h + 0.12, z, 0x3a3230, {}, 9);
    }
  },
  detail: (g) => rooms.forEach((r) => r.draw(g)),
  glass: (g) => {
    g.at(0, 0, SOUTH, 0, () => frontGlass(g));
    g.at(0, 0, NORTH, Math.PI, () => frontGlass(g));
    walls(g, (_a, _b, holes, i) => i < 5 && holeGlass(g, holes));
    roofGlass(g, WEST + 0.75, -HALL - 0.55);
    roofGlass(g, HALL + 0.5, EAST - 0.45);
    for (let i = 0; i < VN; i++) {
      const { a, x, y, w } = strip(i);
      if (!solid(i)) g.box(w, 0.012, VL, x, y - 0.006, VZ, 0xdff0ee, { rz: a - Math.PI / 2, snow: 0 });
    }
  },
  parts: [
    ...([['süd', SOUTH + 0.02, 1], ['nord', NORTH - 0.02, -1]] as const).flatMap(([n, z, s]) => [
      { name: `uhr/${n}/h`, at: [0, CLOCK_Y, z + s * 0.075] as const, draw: hand(CLOCK, false) },
      { name: `uhr/${n}/m`, at: [0, CLOCK_Y, z + s * 0.1] as const, draw: hand(CLOCK, true) },
    ]),
    ...OFFICE_CLOCKS.flatMap(([x, y], i) => [
      { name: `dienst/${i}/h`, at: [x, y, OZ + 0.07] as const, draw: hand(OC, false) },
      { name: `dienst/${i}/m`, at: [x, y, OZ + 0.092] as const, draw: hand(OC, true) },
    ]),
    { name: 'tür/nord/a', at: [-DOOR + 0.09, FLOOR, NORTH + 0.09], draw: doorLeaf(0.745, 1.92, 1, 0x8f3a2e) },
    { name: 'tür/nord/b', at: [DOOR - 0.09, FLOOR, NORTH + 0.09], draw: doorLeaf(0.745, 1.92, -1, 0x8f3a2e) },
    { name: 'tür/süd/a', at: [-DOOR + 0.09, FLOOR, SOUTH - 0.09], draw: doorLeaf(0.745, 1.92, 1, 0x2f5a4c) },
    { name: 'tür/süd/b', at: [DOOR - 0.09, FLOOR, SOUTH - 0.09], draw: doorLeaf(0.745, 1.92, -1, 0x2f5a4c) },
    { name: 'tür/dienst', at: [3.61, FLOOR, SOUTH - 0.09], draw: doorLeaf(0.68, 1.92, 1, 0x35506b) },
    {
      // Eine kleine Lok zeigt, woher der Wind kommt
      name: 'fahne', at: [0, AY + VR + 0.75, VZ],
      draw: (g) => {
        g.cyl(0.03, 0.045, 1.13, 0, -0.38, 0, C.eisenDunkel, { snow: 0 }, 6);
        g.box(0.9, 0.05, 0.05, 0, 0.7, 0, C.messing, { snow: 0.4 });
        g.box(0.3, 0.13, 0.12, 0.05, 0.8, 0, C.messing, { snow: 0.4 });
        g.box(0.16, 0.24, 0.15, -0.17, 0.78, 0, C.messing, { snow: 0.4 });
        g.cyl(0.045, 0.03, 0.14, 0.13, 0.92, 0, C.messing, { snow: 0.4 }, 7);
        for (const x of [-0.16, 0, 0.16]) g.cyl(0.055, 0.055, 0.15, x, 0.7, 0, C.messing, { rx: Math.PI / 2, snow: 0 }, 9);
        g.cone(0.07, 0.16, 0.5, 0.645, 0, C.messing, { rz: -Math.PI / 2, snow: 0 }, 5);
      },
    },
    {
      name: 'pendel', at: [4.62, 2.02, OZ + 0.03],
      draw: dry((g) => {
        g.box(0.014, 0.3, 0.01, 0, -0.3, 0, C.messing);
        g.cyl(0.05, 0.05, 0.018, 0, -0.33, 0, C.messing, { rx: Math.PI / 2 }, 12);
      }),
    },
  ],
  pose: (s) => {
    const open = (v = 0) => v * 1.45;
    const [h, m] = hands(s.hour), [ah, am] = hands(s.hour + AHEAD), [eh, em] = hands(s.express ?? 0);
    const flip = (p: { rz: number }): Pose => ({ ry: Math.PI, rz: p.rz });
    return {
      'uhr/süd/h': h, 'uhr/süd/m': m, 'uhr/nord/h': flip(h), 'uhr/nord/m': flip(m),
      'dienst/0/h': h, 'dienst/0/m': m, 'dienst/1/h': ah, 'dienst/1/m': am, 'dienst/2/h': eh, 'dienst/2/m': em,
      'tür/nord/a': { ry: -open(s.north) }, 'tür/nord/b': { ry: open(s.north) },
      'tür/süd/a': { ry: open(s.south) }, 'tür/süd/b': { ry: -open(s.south) }, 'tür/dienst': { ry: open(s.office) },
      fahne: { ry: s.wind ?? 0.5 }, pendel: { rz: Math.sin(((s.time ?? 0) * TAU) / 1.6) * 0.16 },
    };
  },
  lamps: [
    { x: 0, y: 4.2, z: 0.2, r: 6.5, color: C.warm, power: 0.85 },
    { x: -5.9, y: 2.6, z: 0.3, r: 4.6, color: C.warm, power: 0.75 },
    { x: 4.6, y: 2.4, z: 0.1, r: 3.6, color: 0xffd9a0, power: 0.7 },
    { x: 6.8, y: 2.5, z: 0.2, r: 3.4, color: C.warm, power: 0.65 },
    { x: 0, y: 2.1, z: NORTH - 1.1, r: 4.6, color: C.warm, power: 0.7 },
  ],
  windows: [],
  signs: [
    { text: 'Fahrkarten', w: 1.35, h: 0.26, o: { bg: '#2f5a4c', px: 140 }, at: [-2.02, 2.16, -0.555], ry: 0 },
    { text: 'Fundbüro', w: 1.5, h: 0.3, o: { bg: '#7a4450', px: 130 }, at: [6.78, 2.66, SOUTH + 0.075], ry: 0 },
    { text: 'Wartesaal', w: 1.7, h: 0.3, o: { bg: '#3f6a5a', px: 130 }, at: [-5.9, 2.66, SOUTH + 0.075], ry: 0 },
  ],
  smokes: [[-7.55, 5.95, -0.8], [5.3, 5.45, -1.05]],
};
