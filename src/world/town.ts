/** Lageplan der Stadt. Gelesen wird er über layout.ts. Einheit: 1 ≈ eine Figurenhöhe. +x rechts, +z zum Betrachter. */
import { clamp, fbm, lerp, makeRng, noise2, smooth } from '../core/math.ts';
import { Path, bezier, pose, rounded, spline, type XZ } from '../core/path.ts';
import { Nearby, landRoads } from './table/network.ts';

export const TOWN_X = 120;
export const TOWN_Z = 75;
export const ROAD_HALF = 2.4;
export const WALK_OFF = 3.1;
export const WALK_EDGE = 3.8;
export const LANE_OFF = 1.2;

/* ------------------------------------------------------------------ Bahn */

export const railMain = new Path(
  spline(
    [
      [36, 48], [51, 51], [66, 58], [82, 61], [98, 57], [108, 44], [111, 25], [111, 0], [109, -28], [99, -52], [78, -63], [48, -64], [15, -61],
      [-15, -60], [-45, -61], [-72, -60], [-95, -52], [-107, -34], [-110, -10], [-110, 15], [-109, 34], [-100, 45.5], [-88, 48], [-66, 48], [-40, 48], [-10, 48], [14, 48],
    ],
    true,
  ),
  true,
);
/** Kürzere Strecke zwischen Stadt und Berg; Abzweig bei (36,48), Einmündung bei (15,-61). */
export const railTown = new Path(spline([[36, 48], [44, 46], [49.5, 39], [50.5, 28], [50.5, 6], [49, -20], [45, -40], [36, -54], [25, -60], [15, -61]]));
export const sMerge = railMain.nearest(15, -61).s;
export const railLake = railMain.offset(0, 0, sMerge);
export const railFront = railMain.offset(0, sMerge, railMain.len);

export const RAILS = { front: railFront, lake: railLake, town: railTown } as const;

export type Siding = { from: number; to: number; off: number; ramp: number };
const frontS = (x: number, z = 48) => railFront.nearest(x, z).s;
export const SIDING_W: Siding = { from: frontS(-99, 45.8), to: frontS(-57), off: 4.4, ramp: 9 };
export const SIDING_S: Siding = { from: frontS(-46), to: frontS(20), off: 4.4, ramp: 11 };
export const S_WORKSHOP = frontS(-78);
export const S_STATION = frontS(-12);
export const sidingOffset = (sd: Siding, s: number): number => sd.off * smooth(sd.from, sd.from + sd.ramp, s) * (1 - smooth(sd.to - sd.ramp, sd.to, s));

/* ---------------------------------------------------------------- Straßen */

export type RoadEdge = { id: string; a: string; b: string; path: Path; walks: boolean; loop: boolean };
export const nodes: Record<string, XZ> = {
  iS: [-12, 18], iE: [6, 5], iN: [-12, -8], iW: [-30, 5],
  oS: [-12, 36], oE: [28, 6], oN: [-12, -34], oW: [-52, 5], cSW: [-52, 36], cSE: [28, 36],
  tE: [88, 8], tW: [-82, -5],
};
const road = (id: string, a: string, b: string, mid: XZ[], r = 6, walks = true): RoadEdge => ({
  id, a, b, walks, loop: a === b, path: new Path(rounded([nodes[a]!, ...mid, nodes[b]!], r)),
});
export const roads: RoadEdge[] = [
  road('ringSE', 'iS', 'iE', [[6, 18]]),
  road('ringNE', 'iE', 'iN', [[6, -8]]),
  road('ringNW', 'iN', 'iW', [[-30, -8]]),
  road('ringSW', 'iW', 'iS', [[-30, 18]]),
  road('armS', 'iS', 'oS', []),
  road('armE', 'iE', 'oE', [[17, 5.5]], 5),
  road('armN', 'iN', 'oN', []),
  road('armW', 'iW', 'oW', []),
  road('süd1', 'cSW', 'oS', []),
  road('süd2', 'oS', 'cSE', []),
  road('ost1', 'cSE', 'oE', []),
  road('ost2', 'oE', 'oN', [[28, -34]], 12),
  road('nord', 'oN', 'oW', [[-52, -34]], 12),
  road('west', 'oW', 'cSW', []),
  road('front', 'cSW', 'cSE', [[-52, 62], [28, 62]], 8),
  road('see', 'oE', 'tE', [[58, 8]], 20),
  road('wald', 'oW', 'tW', [[-66, 5]], 12),
  { id: 'wendeE', a: 'tE', b: 'tE', walks: false, loop: true, path: new Path(spline([[88, 8], [91.5, 4], [96, 3], [99.5, 5], [100, 8.5], [98, 12], [93, 12.5], [88, 8]])) },
  { id: 'wendeW', a: 'tW', b: 'tW', walks: false, loop: true, path: new Path(spline([[-82, -5], [-86, -1.5], [-91, -1.5], [-94, -5], [-93, -9.5], [-89, -11.5], [-85, -10], [-82, -5]])) },
];
/** Vorn liegt nördlich der Straße der Bauhof mit Parkbuchten statt Gehweg. */
export const hasWalk = (e: RoadEdge, side: 1 | -1): boolean => e.walks && !(e.id === 'front' && side < 0);
export const roadById = (id: string): RoadEdge => roads.find((r) => r.id === id)!;
/** Bahnübergänge: Straße, Gleis und Bogenlängen auf beiden. */
/** Bahnübergang der Stadt. `dx`, `dz` zeigt entlang der Straße. Landstraßen heißen `land/…`, auf ihnen fahren noch keine Autos. */
export type CrossingDef = { road: string; track: 'front' | 'lake' | 'town'; x: number; z: number; sRoad: number; sTrack: number; dx: number; dz: number };
export const crossingDefs: CrossingDef[] = (
  [
    ['front', 'front', -52, 48],
    ['front', 'front', 28, 48],
    ['see', 'town', 50.5, 7.4],
    ['land/wald', 'front', -110, -5],
    ['land/ost', 'lake', 111, 8],
  ] as const
).map(([road, track, x, z]) => {
  const path = road.startsWith('land/') ? landRoads.find((r) => `land/${r.id}` === road)!.path : roadById(road).path, s = path.nearest(x, z).s, o = path.at(s, pose());
  return { road, track, x, z, sRoad: s, sTrack: RAILS[track].nearest(x, z).s, dx: o.dx, dz: o.dz };
});

/* ----------------------------------------------------------------- Fahrspuren */

export const TRIM = 5.4;
const trimOf = (n: string) => (n === 'tE' || n === 'tW' ? 4 : TRIM);
export type Lane = {
  id: number; path: Path; edge: RoadEdge; dir: 1 | -1; from: string; to: string; conn: boolean; next: Lane[];
  /** Zebrastreifen am Ende bzw. am Anfang der Spur */
  zebraEnd: number; zebraStart: number;
  crossings: { i: number; s: number }[];
};
export type Zebra = { id: number; node: string; a: XZ; b: XZ; x: number; z: number; dx: number; dz: number };
export const zebras: Zebra[] = [];
export const lanes: Lane[] = [];

type Arm = { edge: RoadEdge; atStart: boolean; s: number; x: number; z: number; dx: number; dz: number; ang: number; zebra: number };
export const arms: Record<string, Arm[]> = {};
{
  const p = pose();
  for (const e of roads)
    for (const atStart of [true, false]) {
      const n = atStart ? e.a : e.b;
      const s = atStart ? trimOf(n) : e.path.len - trimOf(n);
      e.path.at(s, p);
      const sg = atStart ? 1 : -1;
      const [nx, nz] = nodes[n]!;
      const arm: Arm = { edge: e, atStart, s, x: p.x, z: p.z, dx: p.dx * sg, dz: p.dz * sg, ang: Math.atan2(p.z - nz, p.x - nx), zebra: -1 };
      if (e.walks && !n.startsWith('t')) {
        const w = WALK_OFF;
        arm.zebra = zebras.length;
        zebras.push({ id: zebras.length, node: n, a: [p.x - arm.dz * w, p.z + arm.dx * w], b: [p.x + arm.dz * w, p.z - arm.dx * w], x: p.x, z: p.z, dx: arm.dx, dz: arm.dz });
      }
      (arms[n] ??= []).push(arm);
    }
  for (const l of Object.values(arms)) l.sort((a, b) => a.ang - b.ang);

  const zebraAt = (e: RoadEdge, start: boolean) => Object.values(arms).flat().find((a) => a.edge === e && a.atStart === start)!.zebra;
  for (const e of roads)
    for (const dir of e.loop ? ([1] as const) : ([1, -1] as const)) {
      const sA = trimOf(e.a), sB = e.path.len - trimOf(e.b);
      let path = e.path.offset(e.loop ? 0 : LANE_OFF * dir, sA, sB);
      if (dir < 0) path = path.reversed();
      const crossings = crossingDefs.flatMap((c, i) => (c.road === e.id ? [{ i, s: path.nearest(c.x, c.z).s }] : []));
      lanes.push({
        id: lanes.length, path, edge: e, dir, from: dir > 0 ? e.a : e.b, to: dir > 0 ? e.b : e.a, conn: false, next: [],
        zebraEnd: zebraAt(e, dir < 0), zebraStart: zebraAt(e, dir > 0), crossings,
      });
    }
  const base = lanes.slice();
  const q = pose();
  for (const a of base)
    for (const b of base) {
      if (a.to !== b.from || (a.edge === b.edge && !a.edge.loop)) continue;
      if (a.edge.loop && b.edge.loop) continue;
      a.path.at(a.path.len, p);
      b.path.at(0, q);
      const d = Math.hypot(q.x - p.x, q.z - p.z) * 0.45;
      const pts: XZ[] = [];
      for (let i = 0; i <= 16; i++) pts.push(bezier([p.x, p.z], [p.x + p.dx * d, p.z + p.dz * d], [q.x - q.dx * d, q.z - q.dz * d], [q.x, q.z], i / 16));
      const c: Lane = { id: lanes.length, path: new Path(pts), edge: a.edge, dir: 1, from: a.to, to: a.to, conn: true, next: [b], zebraEnd: -1, zebraStart: -1, crossings: [] };
      lanes.push(c);
      a.next.push(c);
    }
}

/* ---------------------------------------------------------------- Gelände */

export const LAKE = { x: 78, z: 34, rx: 22, rz: 14.5, y: -0.28 };
export const river = new Path(spline([[73.5, -11.5], [72.6, -5], [73.6, 2], [74, 8], [74.6, 14], [77, 22]]));
export const PLATEAU = { x: 64, z: -24, r: 10, y: 11 };
export const PEAK = { x: 84, z: -44, r: 6.5, y: 36 };
export const RUIN = { x: -80, z: -33, y: 8 };
/** Geschenkefabrik im aufgeschnittenen Berg: vier Etagen, westlich von wingX nur drei. */
export const WORKSHOP = { x0: -114, x1: -64, y0: -5.4, y1: 14.9, z0: 65, wingX: -98, wingY: 10.3 };
/** Oberkante des Schnitts an der Vorderkante */
export const workshopTop = (x: number): number => (x < WORKSHOP.wingX ? WORKSHOP.wingY : WORKSHOP.y1);
export const TWEEZERS: XZ = [-37, 70.2];
export const SNOWMAN: XZ = [6, 70.5];
export const TREE: XZ = [-12, 5];
export const skiPath = new Path(spline([[88.5, -38.5], [94, -33], [95, -26], [90.5, -19], [93, -11], [97.5, -5], [97, -0.5]]));
export const liftPath = new Path([[101.5, -1], [93.5, -38]]);

export const lakeDist = (x: number, z: number): number => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + (noise2(x * 0.16, z * 0.16) - 0.5) * 0.14;

function natural(x: number, z: number): number {
  // Hügel nur außerhalb der Stadt
  const out = Math.max(smooth(38, 58, Math.abs(x + 12)), smooth(-38, -58, z));
  let h = !out ? 0 : Math.max(-0.1, (fbm(x * 0.035 + 5, z * 0.035 + 9, 3) - 0.42) * 7) * out * smooth(75, 66, Math.abs(z) * (z > 0 ? 1 : 0.8));
  h = Math.max(h, Math.abs(x - RUIN.x) < 17 && Math.abs(z - RUIN.z) < 17 ? RUIN.y * smooth(17, 5, Math.hypot(x - RUIN.x, (z - RUIN.z) * 1.1)) : 0);
  // Werkstattberg vorn links, Vorderseite aufgeschnitten
  const yard = smooth(-106, -101, x) * smooth(-58, -61, x) * smooth(49, 52, z) * smooth(59, 57.5, z);
  h = lerp(h, 0, yard);
  const wx = smooth(-119.5, -114.6, x) * smooth(-56.5, -63.2, x), wz = smooth(56.6, 64.4, z);
  if (wx * wz) h = Math.max(h, (lerp(12.2, 17.6, smooth(-104, -98.8, x)) + (fbm(x * 0.09, z * 0.09) - 0.5) * 4) * wx * wz);
  // Gebirge
  const cone = (px: number, pz: number, H: number, R: number, p: number) => Math.abs(x - px) >= R || Math.abs(z - pz) >= R ? 0 : H * Math.max(0, 1 - Math.hypot(x - px, z - pz) / R) ** p;
  let m = Math.max(cone(PEAK.x, PEAK.z, 43, 39, 1.25), cone(70, -53, 26, 23, 0.95), cone(103, -40, 27, 24, 0.95), cone(66, -27, 19, 19, 0.8));
  if (m > 0) {
    const ridge = 1 - Math.abs(fbm(x * 0.07 + 3, z * 0.07, 4) * 2 - 1);
    m *= 0.74 + ridge * 0.42;
    m += (fbm(x * 0.25, z * 0.25, 2) - 0.5) * 1.8 * smooth(1, 8, m);
    h = Math.max(h, m);
  }
  // Außerhalb ist der Anteil des Geländes genau 1, Abstand und Rauschen ändern daran nichts.
  const far = (o: { x: number; z: number; r: number }, soft: number): boolean => Math.abs(x - o.x) > o.r + soft || Math.abs(z - o.z) > o.r + soft;
  h = lerp(PLATEAU.y, h, far(PLATEAU, 5.5) ? 1 : smooth(PLATEAU.r, PLATEAU.r + 4.5, Math.hypot(x - PLATEAU.x, z - PLATEAU.z) + (noise2(x * 0.4, z * 0.4) - 0.5) * 1.5));
  h = lerp(PEAK.y, h, far(PEAK, 4) ? 1 : smooth(PEAK.r, PEAK.r + 4, Math.hypot(x - PEAK.x, z - PEAK.z)));
  return h;
}

export const GRID = 0.5;
export const TOWN_GX = Math.round((TOWN_X * 2) / GRID) + 1;
export const TOWN_GZ = Math.round((TOWN_Z * 2) / GRID) + 1;
export const townHeights = new Float32Array(TOWN_GX * TOWN_GZ);

export type Tunnel = { path: Path; s: number; x: number; z: number; dx: number; dz: number };
/** Tunnelportale; dx/dz zeigt aus dem Berg heraus. */
export const portals: Tunnel[] = [];
/** Tunnelabschnitte auf railMain */
export const tunnels: [number, number][] = [];

{
  /** Zieht das Gelände bis `r0` neben dem Weg ganz auf `y`, danach weich auslaufend bis `r1` */
  const stamp = (path: Path, r0: number, r1: number, y: (i: number, k: number) => number | null) => {
    const near = new Nearby([path], r1), hit = { d: 0, path: 0, i: 0 };
    const span = (l: Float32Array, half: number, n: number): [number, number] => [Math.max(0, Math.floor((Math.min(...l) - r1 + half) / GRID)), Math.min(n - 1, Math.ceil((Math.max(...l) + r1 + half) / GRID))];
    const [a0, a1] = span(path.xs, TOWN_X, TOWN_GX), [b0, b1] = span(path.zs, TOWN_Z, TOWN_GZ);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      if (!near.find(a * GRID - TOWN_X, b * GRID - TOWN_Z, hit)) continue;
      const d = Math.fround(hit.d), k = b * TOWN_GX + a;
      if (d >= r1) continue;
      const t = y(hit.i, k);
      if (t !== null) townHeights[k] = lerp(t, townHeights[k]!, smooth(r0, r1, d));
    }
  };
  for (let b = 0; b < TOWN_GZ; b++) for (let a = 0; a < TOWN_GX; a++) townHeights[b * TOWN_GX + a] = natural(a * GRID - TOWN_X, b * GRID - TOWN_Z);

  for (const r of roads) stamp(r.path, r.walks && !['see', 'wald'].includes(r.id) ? 5 : 9.5, 16, (_, k) => (Math.floor(k / TOWN_GX) * GRID - TOWN_Z > 65.5 ? null : 0));

  // Tunnel: dort, wo der Berg hoch genug über dem Gleis steht
  const inside = new Uint8Array(railMain.n);
  for (let i = 0; i < railMain.n; i++) inside[i] = natural(railMain.xs[i]!, railMain.zs[i]!) > 7 ? 1 : 0;
  let first = -1, last = -1;
  for (let i = 0; i < railMain.n; i++)
    if (inside[i]) {
      if (first < 0) first = i;
      last = i;
    }
  for (let i = first; i <= last; i++) inside[i] = 1;
  tunnels.push([first * railMain.step, last * railMain.step]);
  const p = pose();
  for (const [s, sg] of [[first * railMain.step, -1], [last * railMain.step, 1]] as const) {
    railMain.at(s, p);
    portals.push({ path: railMain, s, x: p.x, z: p.z, dx: p.dx * sg, dz: p.dz * sg });
  }
  stamp(railMain, 2.6, 6.5, (i) => (inside[i] ? null : 0));
  stamp(railTown, 2.6, 6.5, () => 0);
  for (const sd of [SIDING_W, SIDING_S]) stamp(railFront.offset(sd.off, sd.from + sd.ramp, sd.to - sd.ramp), 2.4, 4.6, () => 0);

  // Piste: weich fallend
  for (const [path, r0, r1] of [[skiPath, 3.4, 7.5], [liftPath, 1, 3.5]] as const) {
    for (let i = 0; i < path.n; i++) path.ys[i] = townHeightAt(path.xs[i]!, path.zs[i]!);
    path.smoothY(700);
    const f = path;
    stamp(path, r0, r1, (i) => f.ys[i]!);
  }
  stamp(river, 1.3, 3.2, () => -1);
  for (let b = 0; b < TOWN_GZ; b++)
    for (let a = 0; a < TOWN_GX; a++) {
      // Das Rauschen verschiebt das Ufer höchstens um 0,07.
      if (Math.abs(a * GRID - TOWN_X - LAKE.x) > LAKE.rx * 1.33 || Math.abs(b * GRID - TOWN_Z - LAKE.z) > LAKE.rz * 1.33) continue;
      const d = lakeDist(a * GRID - TOWN_X, b * GRID - TOWN_Z);
      const k = b * TOWN_GX + a;
      if (d < 1.25) townHeights[k] = lerp(-0.9, townHeights[k]!, smooth(0.93, 1.06, d));
    }
}

export function townHeightAt(x: number, z: number): number {
  const fx = clamp((x + TOWN_X) / GRID, 0, TOWN_GX - 1.001), fz = clamp((z + TOWN_Z) / GRID, 0, TOWN_GZ - 1.001);
  const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, k = b * TOWN_GX + a;
  return lerp(lerp(townHeights[k]!, townHeights[k + 1]!, u), lerp(townHeights[k + TOWN_GX]!, townHeights[k + TOWN_GX + 1]!, u), v);
}
export const BRIDGE = { x0: 69.6, x1: 78.2, z: 8 };
const DECK = 0.3;
/** Bahnsteig, Empfangsgebäude und die Rampe vom Fußweg herauf. 0 heißt: nicht am Bahnhof. */
function stationFloor(x: number, z: number): number {
  if (z < 39.9 || z > 46.65 || x < -31 || x > 7) return 0;
  if (z >= 43.5 || (x > -20.4 && x < -4.15)) return DECK;
  return x > -4.12 && x < -3.05 && z > 42.3 ? (DECK * (z - 42.3)) / 1.2 : 0;
}
/** Begehbare Höhe: Gelände, Brücke, Eis oder Bahnhof. */
export function townFloorAt(x: number, z: number): number {
  const deck = stationFloor(x, z);
  if (deck) return deck;
  if (x > BRIDGE.x0 && x < BRIDGE.x1 && Math.abs(z - BRIDGE.z) < WALK_EDGE + 0.3) return 0.04;
  if (x > 50 && z > 14 && lakeDist(x, z) < 1.02) return Math.max(LAKE.y, townHeightAt(x, z));
  return townHeightAt(x, z);
}

/* ---------------------------------------------------------------- Viertel */

/** Nummer in QUARTERS */
export function townQuarterAt(x: number, z: number): number {
  if (x < -56 && z > 52) return 5;
  if (z < -10 && x > 52) return 4;
  if (x > 50 && z < -2) return 4;
  if (x > 7.5 && z < 40) return 3;
  if (x < -31.5) return z < 45 ? 1 : 2;
  if (z < -9) return 0;
  return 2;
}
/** Trafohäuschen je Viertel, jeweils neben einer Straße. */
export const trafos: { q: number; x: number; z: number; ry: number }[] = [
  { q: 0, x: -22, z: -38.8, ry: 0 },
  { q: 1, x: -56.7, z: 20, ry: Math.PI / 2 },
  { q: 2, x: -30, z: 40.6, ry: Math.PI },
  { q: 3, x: 32.8, z: 24, ry: -Math.PI / 2 },
  { q: 4, x: 64.5, z: 12.9, ry: Math.PI },
];

/* ----------------------------------------------------------------- Häuser */

export type Role = 'wohn' | 'bäckerei' | 'club' | 'gasthof' | 'schule' | 'post' | 'chalet' | 'hütte';
export type House = {
  id: number; x: number; z: number; ry: number; y: number; w: number; d: number; floors: number;
  /** Bleibt für immer, daran hängt der Speicherstand: „h12“ in der Stadt, sonst „region/name“ */
  key: string;
  /** eigen: Das Areal zeichnet dieses Haus selbst. */
  shell?: 'eigen';
  style: 'fachwerk' | 'putz' | 'backstein' | 'holz'; hue: number; roof: number; quarter: number;
  door: XZ; role: Role; name: string; seed: number; gable: boolean;
};
export type Rect = { x: number; z: number; ry: number; w: number; d: number };
/** Reservierte Flächen für Sonderbauten und Plätze. */
export const reserved: Rect[] = [
  { x: -22, z: -21, ry: 0, w: 11, d: 19 }, // Kirche
  { x: -12, z: 42, ry: 0, w: 30, d: 6.5 }, // Bahnhof
  { x: -12, z: 57, ry: 0, w: 56, d: 7 }, // Güterbahnhof und Bauhof
  { x: 58, z: 0.4, ry: 0, w: 8, d: 7.4 }, // Seilbahn
  { x: -37, z: 70, ry: 0, w: 15, d: 9 }, // Pinzette
  { x: 6, z: 70.5, ry: 0, w: 16, d: 8 }, // Schneemannwiese
  { x: 74, z: 8, ry: 0, w: 8, d: 30 }, // Fluss
  { x: 97, z: -2, ry: 0, w: 14, d: 14 }, // Talstation Ski
  { x: 82, z: 17, ry: 0, w: 9, d: 9 }, // Seezugang
  ...trafos.map((t) => ({ x: t.x, z: t.z, ry: 0, w: 3, d: 3 })),
];

const corners = (r: Rect, pad = 0): XZ[] => {
  const c = Math.cos(r.ry), s = Math.sin(r.ry), w = r.w / 2 + pad, d = r.d / 2 + pad;
  return ([[-w, -d], [w, -d], [w, d], [-w, d]] as XZ[]).map(([a, b]) => [r.x + a * c + b * s, r.z - a * s + b * c] as const);
};
export function overlaps(a: Rect, b: Rect, pad = 0): boolean {
  const A = corners(a, pad), B = corners(b);
  for (const ry of [a.ry, b.ry])
    for (const [ax, az] of [[Math.cos(ry), -Math.sin(ry)], [Math.sin(ry), Math.cos(ry)]] as const) {
      const pa = A.map(([x, z]) => x * ax + z * az), pb = B.map(([x, z]) => x * ax + z * az);
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
  return true;
}
export const inRect = (r: Rect, x: number, z: number, pad = 0): boolean => {
  // Fast immer liegt der Punkt weit weg; das klärt sich ohne Winkel.
  const dx = x - r.x, dz = z - r.z, reach = (r.w + r.d) / 2 + 2 * pad;
  if (Math.abs(dx) > reach || Math.abs(dz) > reach) return false;
  const c = Math.cos(r.ry), s = Math.sin(r.ry);
  return Math.abs(dx * c - dz * s) < r.w / 2 + pad && Math.abs(dx * s + dz * c) < r.d / 2 + pad;
};

export const houses: House[] = [];
{
  const rng = makeRng(1224);
  const styles = ['fachwerk', 'putz', 'putz', 'backstein', 'fachwerk'] as const;
  const p = pose();
  const add = (h: Omit<House, 'id' | 'key' | 'door' | 'name' | 'role' | 'y' | 'quarter' | 'seed'>, role: Role = 'wohn') => {
    houses.push({
      ...h, id: houses.length, key: `h${houses.length}`, role, name: '', seed: rng(), y: townHeightAt(h.x, h.z), quarter: townQuarterAt(h.x, h.z),
      door: [h.x + Math.sin(h.ry) * (h.d / 2 + 0.3), h.z + Math.cos(h.ry) * (h.d / 2 + 0.3)],
    });
  };
  const clear = (r: Rect) => {
    if (reserved.some((q) => overlaps(r, q))) return false;
    if (houses.some((q) => overlaps(r, q, 0.25))) return false;
    const cs = [...corners(r), ...corners({ ...r, w: r.w * 0.5, d: r.d })];
    if (roads.some((e) => cs.some(([x, z]) => e.path.nearest(x, z).d < WALK_EDGE + 0.15))) return false;
    if ([railMain, railTown].some((e) => cs.some(([x, z]) => e.nearest(x, z).d < 3.4))) return false;
    return !cs.some(([x, z]) => Math.abs(x) > TOWN_X - 2 || z > TOWN_Z - 1.2 || z < -TOWN_Z + 2);
  };
  // [Straße, Seite (+1 rechts), Stockwerke, dicht?]
  const runs: [string, 1 | -1, number, number][] = [
    ['ringSE', 1, 3, 0.3], ['ringNE', 1, 3, 0.3], ['ringNW', 1, 3, 0.3], ['ringSW', 1, 3, 0.3],
    ['süd1', -1, 2, 0.8], ['süd2', -1, 2, 0.8], ['nord', -1, 2, 1.2], ['ost2', -1, 2, 1.2], ['west', -1, 2, 1],
    ['ost1', 1, 2, 1.6], ['ost2', 1, 2, 2.4], ['west', 1, 2, 2.4],
    ['nord', 1, 1, 6], ['see', 1, 1, 3], ['see', -1, 1, 5], ['wald', 1, 1, 9], ['wald', -1, 1, 12],
  ];
  for (const [id, side, fl, gap] of runs) {
    const e = roadById(id);
    let s = 6.2;
    while (s < e.path.len - 6) {
      const w = rng.range(5, 7.4), d = rng.range(5, 6.4);
      const set = WALK_EDGE + 0.35 + (gap > 1 ? rng.range(0.6, 1.8) : 0.05);
      e.path.at(s + w / 2, p, side * (set + d / 2));
      const r: Rect = { x: p.x, z: p.z, w, d, ry: Math.atan2(p.dz * side, -p.dx * side) };
      if (s + w < e.path.len - 5 && clear(r)) {
        const rural = gap > 2.2;
        add({ ...r, floors: Math.max(1, fl + (rng() < 0.3 ? -1 : 0)), style: rural && rng() < 0.6 ? 'holz' : rng.pick(styles), hue: rng(), roof: rng(), gable: rng() < 0.6 });
        s += w + 0.3 + gap * rng.range(0.4, 1.6);
      } else s += 0.6;
    }
  }
  // Bergdorf rund um die Kapelle
  for (const [x, z, a] of [[57.5, -27.5, 1.2], [59.5, -31.5, 0.6], [64.5, -32.6, 0], [69.8, -30.4, -0.7], [72.2, -25.4, -1.4], [57, -22.6, 1.7]] as const)
    add({ x, z, ry: a, w: 4.6, d: 4, floors: 2, style: 'holz', hue: rng(), roof: rng(), gable: true }, 'chalet');

  const claim = (x: number, z: number, role: Role) => {
    const h = houses.filter((q) => q.role === 'wohn').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]!;
    h.role = role;
    return h;
  };
  claim(-2, 24, 'bäckerei');
  Object.assign(claim(12, 13, 'club'), { gable: false, floors: 2 });
  claim(-24, 24, 'gasthof');
  claim(-36, 0, 'schule');
  claim(12, -3, 'post');
  claim(-92, -14, 'hütte');
}
export const houseOf = (r: Role): House => houses.find((h) => h.role === r)!;

/* ------------------------------------------------------------------ Markt */

export type Stall = { x: number; z: number; ry: number; kind: string; hue: number };
export const stalls: Stall[] = ['Glühwein', 'Mandeln', 'Kerzen', 'Bratwurst', 'Spielzeug', 'Lebkuchen', 'Mützen', 'Sterne'].map((kind, i) => {
  const row = i < 4 ? 0 : 1, k = i % 4;
  return { kind, x: -21.6 + k * 6.4, z: row ? 12.2 : -2.2, ry: row ? Math.PI : 0, hue: i / 8 };
});
/** Alles, was auf dem Marktplatz fest steht. Simulation, Ansicht und Prüfung lesen dieselben Maße. */
export const MARKET = {
  carousel: { x: -19.6, z: 5, r: 2.05 },
  pyramid: { x: -6.2, z: 5, r: 1.3 },
  barrel: { x: -23.9, z: 5, r: 0.36 },
  podium: { x: -1.9, z: 3.6, w: 3.6, d: 1.9, h: 0.4 },
  till: { x: -22.1, z: 2.1, w: 0.9, d: 0.9 },
  letterbox: { x: 1.1, z: 12.2, r: 0.4 },
  treeSale: { x: -17.9, z: -2.9, w: 1.9, d: 1.9 },
  crib: { x: -5.3, z: -2.8, w: 1.9, d: 1.4 },
  sleds: { x: -17.9, z: 12.9, w: 1.7, d: 1.6 },
  store: { x: -5.2, z: 12.9, w: 1.7, d: 1.5 },
  tables: [[-15.9, 2.5], [-15.9, 7.5], [-8.2, 2.3], [-8.2, 7.6], [-5.2, 7.7]] as XZ[],
  tableR: 0.34,
  /** Bänke am Baum, jeweils zwei Plätze; ry zeigt in Blickrichtung */
  benches: [[-13.2, 8.1, 0], [-10.8, 8.1, 0], [-13.2, 1.9, Math.PI], [-10.8, 1.9, Math.PI]] as (readonly [number, number, number])[],
  bins: [[-14.6, 1.8], [-9.6, 8.2], [-14.0, 10.8]] as XZ[],
  /** Lichterbögen über den beiden Eingängen */
  arches: [[-12, 14.0, 0], [-12, -4.0, Math.PI]] as (readonly [number, number, number])[],
  /** Oberkante des Querbalkens; dort sitzen die Spatzen */
  archY: 3.1,
};
/** Grundflächen, in denen niemand stehen darf */
export const marketSolids: Rect[] = [
  ...stalls.map((s) => ({ x: s.x, z: s.z + Math.cos(s.ry) * 0.72, ry: 0, w: 2.9, d: 0.6 })),
  ...[MARKET.podium, MARKET.till, MARKET.treeSale, MARKET.crib, MARKET.sleds, MARKET.store].map((r) => ({ x: r.x, z: r.z, ry: 0, w: r.w, d: r.d })),
  ...[MARKET.carousel, MARKET.pyramid, MARKET.barrel, MARKET.letterbox, { x: TREE[0], z: TREE[1], r: 2.2 }].map((r) => ({ x: r.x, z: r.z, ry: 0, w: r.r * 1.6, d: r.r * 1.6 })),
  ...MARKET.tables.map(([x, z]) => ({ x, z, ry: 0, w: MARKET.tableR * 1.6, d: MARKET.tableR * 1.6 })),
  ...MARKET.bins.map(([x, z]) => ({ x, z, ry: 0, w: 0.3, d: 0.3 })),
];

/* ------------------------------------------------------------------- Wege */

export type WalkNode = { id: number; x: number; z: number; links: WalkLink[] };
export type WalkLink = { to: number; len: number; pts: XZ[]; zebra: number; crossings: { i: number; s: number }[] };
export const walk: WalkNode[] = [];
export const poi: Record<string, number> = {};
export const doorNode: number[] = [];
/** Wegpunkte der beiden Marktgassen, von West nach Ost */
export const marketLane: { top: number[]; bot: number[] } = { top: [], bot: [] };
{
  const node = (x: number, z: number) => walk.push({ id: walk.length, x, z, links: [] }) - 1;
  const link = (a: number, b: number, pts?: XZ[], zebra = -1) => {
    const P: XZ[] = pts ?? [[walk[a]!.x, walk[a]!.z], [walk[b]!.x, walk[b]!.z]];
    const mk = (l: XZ[], to: number): WalkLink => {
      let len = 0;
      const crossings: { i: number; s: number }[] = [];
      for (let i = 1; i < l.length; i++) {
        const seg = Math.hypot(l[i]![0] - l[i - 1]![0], l[i]![1] - l[i - 1]![1]);
        crossingDefs.forEach((c, ci) => {
          const track = RAILS[c.track];
          const sd = (q: XZ) => {
            const o = pose();
            track.at(track.nearest(q[0], q[1]).s, o);
            return (q[0] - o.x) * -o.dz + (q[1] - o.z) * o.dx;
          };
          if (Math.hypot(l[i]![0] - c.x, l[i]![1] - c.z) < 9) {
            const u = sd(l[i - 1]!), v = sd(l[i]!);
            if (u * v < 0) crossings.push({ i: ci, s: len + (seg * Math.abs(u)) / (Math.abs(u) + Math.abs(v)) });
          }
        });
        len += seg;
      }
      return { to, len, pts: l, zebra, crossings };
    };
    walk[a]!.links.push(mk(P, b));
    walk[b]!.links.push(mk([...P].reverse(), a));
  };

  // Anschlüsse: Haustüren und Orte, die an den nächsten Gehweg gebunden werden
  type Att = { n: number; x: number; z: number; via: XZ[] };
  const atts: Att[] = [];
  const attach = (name: string | null, x: number, z: number, via: XZ[] = []): number => {
    const n = node(x, z);
    atts.push({ n, x, z, via });
    if (name) poi[name] = n;
    return n;
  };
  for (const h of houses) if (h.role !== 'chalet') doorNode[h.id] = attach(null, h.door[0], h.door[1]);
  attach('kirche', -22, -11.8);
  attach('bahnhof', -12, 39.4);
  attach('pinzette', -37, 66.2);
  attach('schneemann', 6, 66.2);
  attach('gärten', -16, 66.4);
  attach('gärten2', 19, 66.4);
  attach('seilbahn', 58, 4.1);
  attach('seeufer', 82, 12.4);
  attach('waldrand', -72, -2.5);
  attach('marktW', -25.6, 5);
  attach('marktE', 1.6, 5);
  // Durch die Mitte der Lichterbögen, nicht durch ihre Pfosten
  attach('marktS', -12, 13.6, [[-12, 14.9]]);
  attach('marktN', -12, -3.6, [[-12, -4.9]]);
  for (const t of trafos) attach('trafo' + t.q, t.x + Math.sin(t.ry) * 1.6, t.z + Math.cos(t.ry) * 1.6);

  type Side = { arm: Arm; right: number; left: number };
  const ends = new Map<Arm, Side>();
  for (const l of Object.values(arms))
    for (const a of l) {
      if (a.edge.loop) continue;
      const w = WALK_OFF;
      ends.set(a, { arm: a, right: node(a.x - a.dz * w, a.z + a.dx * w), left: node(a.x + a.dz * w, a.z - a.dx * w) });
    }
  for (const l of Object.values(arms)) {
    const w = l.filter((a) => !a.edge.loop);
    if (w.length > 1) w.forEach((a, i) => link(ends.get(a)!.right, ends.get(w[(i + 1) % w.length]!)!.left));
    for (const a of w) if (a.zebra >= 0) link(ends.get(a)!.left, ends.get(a)!.right, undefined, a.zebra);
  }
  const all = Object.values(arms).flat();
  type W = { path: Path; a: number; b: number; on: { s: number; n: number }[] };
  const walks: W[] = [];
  for (const e of roads) {
    if (!e.walks) continue;
    const A = ends.get(all.find((a) => a.edge === e && a.atStart)!)!, B = ends.get(all.find((a) => a.edge === e && !a.atStart)!)!;
    for (const side of [1, -1] as const) {
      if (!hasWalk(e, side)) continue;
      const path = e.path.offset(WALK_OFF * side, A.arm.s, B.arm.s);
      walks.push({ path, a: side > 0 ? A.right : A.left, b: side > 0 ? B.left : B.right, on: [] });
    }
  }
  for (const t of atts) {
    let best = walks[0]!, bs = 0, bd = Infinity;
    for (const w of walks) {
      const r = w.path.nearest(t.x, t.z);
      if (r.d < bd) {
        bd = r.d;
        bs = r.s;
        best = w;
      }
    }
    const p = best.path.at(bs, pose());
    const j = node(p.x, p.z);
    best.on.push({ s: bs, n: j });
    link(j, t.n, [[p.x, p.z], ...t.via, [t.x, t.z]]);
  }
  for (const w of walks) {
    w.on.sort((a, b) => a.s - b.s);
    const stops = [{ s: 0, n: w.a }, ...w.on, { s: w.path.len, n: w.b }];
    for (let i = 1; i < stops.length; i++) {
      const u = stops[i - 1]!, v = stops[i]!;
      const pts: XZ[] = [];
      const n = Math.max(1, Math.ceil((v.s - u.s) / 1));
      const p = pose();
      for (let k = 0; k <= n; k++) {
        w.path.at(u.s + ((v.s - u.s) * k) / n, p);
        pts.push([p.x, p.z]);
      }
      link(u.n, v.n, pts);
    }
  }

  // Marktplatz: zwei Gassen vor den Ständen um den Baum herum
  const xs = [-24, -21.6, -18.4, -15.2, -12, -8.8, -5.6, -2.4, 0];
  const top = xs.map((x) => node(x, 0.6)), bot = xs.map((x) => node(x, 9.4));
  marketLane.top = top;
  marketLane.bot = bot;
  for (let i = 1; i < xs.length; i++) {
    link(top[i - 1]!, top[i]!);
    link(bot[i - 1]!, bot[i]!);
  }
  link(top[0]!, poi.marktW!);
  link(bot[0]!, poi.marktW!);
  link(top[8]!, poi.marktE!);
  link(bot[8]!, poi.marktE!);
  link(top[4]!, poi.marktN!);
  link(bot[4]!, poi.marktS!);
  stalls.forEach((s, i) => {
    const l = s.z < 5 ? top : bot;
    const k = [1, 3, 5, 7][i % 4]!;
    poi['stand' + i] = l[k]!;
    const inner = node(s.x + 1.9, s.z + (s.z < 5 ? -0.2 : 0.2));
    // Verkäufer betreten den Stand seitlich
    link(l[k + 1]!, inner);
    poi['hinter' + i] = inner;
  });
  // Bahnsteig
  const plat = [-24, -18, -12, -6, 0].map((x) => node(x, 45.2));
  for (let i = 1; i < plat.length; i++) link(plat[i - 1]!, plat[i]!);
  const side = node(-3.6, 39.6), side2 = node(-3.6, 44.4);
  // Mit Abstand an den Bänken und der Wand vorbei
  link(poi.bahnhof!, side, [[-12, 39.4], [-11.4, 39], [-4.4, 39], [-3.6, 39.6]]);
  link(side, side2);
  link(side2, plat[3]!);
  plat.forEach((n, i) => (poi['gleis' + i] = n));
  // See
  const ice = node(83, 20.2);
  link(poi.seeufer!, ice);
  poi.eis = ice;
  // Bergdorf (nur per Seilbahn erreichbar)
  const v0 = node(61.5, -20.4), v1 = node(61.6, -25.6), v2 = node(65.4, -28), v3 = node(68.95, -24.6), v4 = node(65.2, -20.8), chap = node(66.6, -22.6);
  link(v0, v1);
  link(v1, v2);
  // Zwischen Kapelle und Sonnenterrasse hindurch; hinter der Kapelle ist kein Weg.
  link(v3, v4, [[68.95, -24.6], [68.95, -22.2], [65.9, -22.2], [65.2, -20.8]]);
  link(v4, v0);
  link(v4, chap);
  poi.bergbahn = v0;
  poi.kapelle = chap;
  for (const h of houses)
    if (h.role === 'chalet') {
      const n = node(h.door[0], h.door[1]);
      doorNode[h.id] = n;
      const to = [v0, v1, v2, v3, v4].sort((a, b) => Math.hypot(walk[a]!.x - h.x, walk[a]!.z - h.z) - Math.hypot(walk[b]!.x - h.x, walk[b]!.z - h.z))[0]!;
      link(n, to);
    }
}
