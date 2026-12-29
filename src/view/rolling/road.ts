import * as THREE from 'three';
import type { Geo } from '../geo.ts';
import { bulb, hash, head, lathe, lit, loft, once, pearl, plan, profile, rim, rod, shiny, sitter, soft, stander, text, type Draw, type Section } from './kit.ts';
import { busCabin } from '../cabin/bus.ts';
import { guests } from './coaches.ts';
import type { Look, Ride } from './types.ts';

/*
 * Straßenfahrzeuge. Achsen bei ±0,32 der Länge, weil die Simulation dort die Spur abtastet. Breite höchstens 1,45 ohne Spiegel.
 * „lack“ ist weiß gezeichnet und bekommt die Farbe beim Aufstellen, alles andere trägt seine eigene.
 */
export const AXLE = 0.32;
/** Längen für Fahrzeuge, die der Verkehr noch nicht kennt */
export const ROAD_LEN = { pkw: 2.7, kombi: 3.1, lieferwagen: 3.4, räumer: 3.6, elektro: 3.2, bus: 5.2, feuerwehr: 4.6, müllwagen: 4.2, traktor: 2.7, fahrrad: 1.3, pferdeschlitten: 3.8 } as const;
export type RoadKind = keyof typeof ROAD_LEN;
const BRASS = 0xdba94a, CHROME = 0xc9ced4, DARK = 0x26282c, CREAM = 0xf0e3c6, SNOW = 0xeaf1fa;
const col = new THREE.Color();

/* ------------------------------------------------------------ gemeinsame Teile */
const wheel = (r: number, w: number, cap: number): Draw => (g) => {
  const o = { rz: Math.PI / 2 };
  lathe(g, [[0, -w / 2 + 0.02], [r - 0.03, -w / 2], [r, -w / 2 + 0.035], [r, w / 2 - 0.035], [r - 0.03, w / 2], [r * 0.66, w / 2], [r * 0.62, w / 2 - 0.03], [0, w / 2 - 0.03]].map(([a, b]) => [a!, b!] as const).toReversed(), 0, 0, 0, 0x1d1e22, o, 16);
  for (const s of [-1, 1]) {
    g.cyl(r * 0.6, r * 0.6, 0.02, s * (w / 2 - 0.02), -0.01, 0, cap, shiny(0.6, o), 14);
    g.cyl(r * 0.24, r * 0.3, 0.05, s * (w / 2), -0.025, 0, CHROME, shiny(1, { rz: (-s * Math.PI) / 2 }), 8);
    for (let i = 0; i < 5; i++) g.box(0.012, r * 0.16, r * 0.16, s * (w / 2 - 0.006), Math.cos(i * 1.257) * r * 0.42 - r * 0.08, Math.sin(i * 1.257) * r * 0.42, DARK, { rx: i * 1.257 });
  }
};
const lampGlass = (g: Geo, x: number, y: number, z: number, r = 0.1): void => {
  rim(g, r * 1.08, 0.018, x, y, z, CHROME, shiny(1));
  g.cyl(r, r, 0.03, x, y - 0.015, z - 0.005, 0xdfe3df, shiny(0.8, { rx: Math.PI / 2 }), 12);
};
/** Leuchten erst, wenn der Wagen fährt: eigenes Teil, dessen Farbe die Helligkeit trägt */
const lights = (F: number, y: number, x: number, r = 0.1, ry = y, rx = x): Draw => (g) => {
  for (const s of [-1, 1]) g.cyl(r * 0.92, r * 0.92, 0.012, s * x, y - 0.006, F + 0.018, 0xfff0c8, bulb(3, { rx: Math.PI / 2 }), 10);
  for (const s of [-1, 1]) g.box(0.13, 0.09, 0.012, s * rx, ry - 0.045, -F - 0.022, 0xff3a24, bulb(1.6));
};
const rearGlass = (g: Geo, x: number, y: number, z: number): void => {
  for (const s of [-1, 1]) g.box(0.15, 0.11, 0.03, s * x, y - 0.055, z, 0x8a1f18, shiny(0.6));
};
const number = (g: Geo, s: string, y: number, F: number): void => {
  for (const e of [1, -1]) {
    g.box(0.4, 0.11, 0.015, 0, y - 0.055, e * (F + 0.03), 0xf7f3ea);
    text(g, s, 0, y, e * (F + 0.04), 0.07, e > 0 ? 0 : Math.PI, 0x1d1e22);
  }
};
const mirrors = (g: Geo, x: number, y: number, z: number): void => {
  for (const s of [-1, 1]) {
    rod(g, [s * x, y - 0.03, z], [s * (x + 0.1), y + 0.03, z + 0.02], 0.012, CHROME, shiny(1));
    soft(g, 0.09, 0.09, 0.03, s * (x + 0.12), y, z + 0.02, CHROME, shiny(1), 0.012);
  }
};
const bumper = (g: Geo, w: number, y: number, z: number, e: number): void => {
  soft(g, w, 0.1, 0.07, 0, y, z, CHROME, shiny(1), 0.03);
  for (const s of [-1, 1]) soft(g, 0.05, 0.15, 0.05, s * w * 0.28, y - 0.02, z + e * 0.03, CHROME, shiny(1), 0.02);
};
const roll = (r: Ride, part: string, x: number, rad: number, front = true, rear = true, zf = AXLE * r.len, zr = -AXLE * r.len, scale = 1): void => {
  const a = r.way / rad;
  for (const s of [-1, 1]) {
    if (front) r.put(part, r.body, s * x, rad, zf, a, r.steer, 0, scale);
    if (rear) r.put(part, r.body, s * x, rad, zr, a, 0, 0, scale);
  }
};
const shine = (r: Ride, part: string): void => {
  if (r.light > 0.02) r.put(part, r.body, 0, 0, 0, 0, 0, 0, 1, 1, 1, col.setScalar(r.light));
};
const exhaust = (r: Ride, x: number, y: number, z: number): void => {
  if (r.light > 0.3 && r.tick(r.v > 0.3 ? 2 : 1.2)) r.puff(x, y, z, 0.07, 0.9, 0.9, 0.35, -0.2);
};

/* ------------------------------------------------------------------ Privatautos */
type CarShape = { readonly len: number; readonly cabin: readonly [back: number, front: number]; readonly top: number; readonly bubble: number };
const SHAPES: Readonly<Record<'limousine' | 'flitzer' | 'kombi' | 'forst', CarShape>> = {
  limousine: { len: 2.7, cabin: [-0.92, 0.5], top: 1.3, bubble: 0.5 },
  flitzer: { len: 2.7, cabin: [-0.86, 0.56], top: 1.34, bubble: 0.85 },
  kombi: { len: 3.1, cabin: [-1.44, 0.52], top: 1.32, bubble: 0.35 },
  forst: { len: 2.7, cabin: [-1.24, 0.42], top: 1.42, bubble: 0.12 },
};
const SILL = 0.78;
const carBody = (c: CarShape): Draw => (g) => {
  const F = c.len / 2, W = 1.28, b = c.bubble, W1 = 0xffffff, o = shiny(0.45), [zb, zf] = c.cabin;
  const secs: Section[] = [
    { z: F - 0.01, w: W - 0.34 * b - 0.08, y0: 0.24, y1: 0.56 - 0.04 * b, r: 0.3 + b * 0.4 }, { z: F - 0.12, w: W - 0.12 * b - 0.02, y0: 0.2, y1: 0.68, r: 0.3 + b * 0.35 }, { z: F - 0.4, w: W, y0: 0.2, y1: 0.75, r: 0.25 + b * 0.3 },
    { z: zf, w: W, y0: 0.2, y1: SILL, r: 0.22 }, { z: zb, w: W, y0: 0.2, y1: SILL, r: 0.22 },
    { z: Math.min(zb - 0.02, -F + 0.3), w: W, y0: 0.2, y1: SILL - 0.05 * b, r: 0.25 + b * 0.3 }, { z: -F + 0.09, w: W - 0.12 * b - 0.02, y0: 0.2, y1: 0.7 - 0.06 * b, r: 0.3 + b * 0.3 }, { z: -F + 0.01, w: W - 0.34 * b - 0.08, y0: 0.24, y1: 0.58, r: 0.3 + b * 0.4 },
  ];
  loft(g, secs, W1, o);
  // Dach und Holme
  const T = c.top, wt = W - 0.26, a = 0.16 + b * 0.12;
  const L = zf - zb - a - (b > 0.3 ? 0.14 : 0.04), z0 = (zf - a + zb + (b > 0.3 ? 0.14 : 0.04)) / 2;
  plan(g, wt, L, 0.1 + b * 0.06, T - 0.08, W1, o, 0.12 + b * 0.18, 0.12 + b * 0.18, 0, 0.045, z0);
  const mid = (zf + zb) / 2 - 0.02;
  for (const s of [-1, 1]) {
    const x0 = s * (W / 2 - 0.06), x1 = s * (wt / 2 - 0.045);
    rod(g, [x0, SILL - 0.03, zf - 0.02], [x1, T - 0.05, z0 + L / 2 - 0.08], 0.034, W1, o);
    rod(g, [x0, SILL - 0.03, mid], [x1, T - 0.05, mid], 0.034, W1, o);
    rod(g, [x0, SILL - 0.03, zb + 0.03], [x1, T - 0.05, z0 - L / 2 + 0.08], 0.05, W1, o);
    if (c.len > 3) rod(g, [x0, SILL - 0.03, (mid + zb) / 2], [x1, T - 0.05, (mid + zb) / 2], 0.03, W1, o);
    // Kotflügel als Wulst über dem Rad
    for (const e of [1, -1]) g.add(once('wulst', () => new THREE.TorusGeometry(1, 0.13, 5, 12, Math.PI).rotateY(Math.PI / 2)), s * (W / 2 - 0.005), 0.27, e * AXLE * c.len, 1, 0.33, 0.33, W1, { ...o, sx: 0.4 });
  }
};
const carTrim = (c: CarShape, plateNo: string): Draw => (g) => {
  const F = c.len / 2, W = 1.28, [zb, zf] = c.cabin;
  for (const e of [1, -1]) {
    g.cyl(0.315, 0.315, W + 0.012, 0, 0.27 - W / 2 - 0.006, e * AXLE * c.len, 0x15161a, { rz: Math.PI / 2 }, 14);
    bumper(g, W + 0.04, 0.24, e * (F + 0.03), e);
  }
  // Innenraum: Bänke, Lenkrad, Armaturenbrett
  g.box(W - 0.2, 0.02, zf - zb - 0.08, 0, SILL - 0.006, (zf + zb) / 2, 0x2c241f, lit(0.12));
  for (const z of [(zf + zb) / 2 - 0.14, zb + 0.26]) for (const s of [-0.29, 0.29]) soft(g, 0.44, 0.26, 0.09, s, SILL - 0.05, z, 0xb98a56, lit(0.2), 0.03);
  rim(g, 0.12, 0.018, 0.29, SILL + 0.09, zf - 0.26, 0x17181b, { rx: -0.5 });
  g.box(W - 0.24, 0.08, 0.1, 0, SILL - 0.02, zf - 0.1, 0x4a3a30);
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 0.002);
    for (const z of [zf - 0.03, (zf + zb) / 2 - 0.02]) g.box(0.01, 0.36, 0.014, x, 0.36, z, 0x2a2b2f);
    g.box(0.025, 0.028, 0.12, x + s * 0.008, 0.62, (zf + zb) / 2 + 0.08, CHROME, shiny(1));
    g.box(0.014, 0.022, c.len - 0.7, x, 0.5, 0, CHROME, shiny(1));
    lampGlass(g, s * 0.4, 0.5, F + 0.0, 0.1);
  }
  // Kühlergrill lächelt
  for (let i = -3; i <= 3; i++) g.box(0.07, 0.03, 0.02, i * 0.068, 0.38 + i * i * 0.004, F + 0.004, CHROME, shiny(1, { rz: i * 0.12 }));
  rearGlass(g, 0.4, 0.52, -F - 0.005);
  number(g, plateNo, 0.31, F + 0.035);
  mirrors(g, W / 2 - 0.02, SILL + 0.06, zf - 0.06);
  for (const x of [-0.24, 0.24]) rod(g, [x, SILL + 0.02, zf + 0.01], [x - 0.2, SILL + 0.1, zf - 0.01], 0.008, DARK);
  g.cyl(0.03, 0.03, 0.12, -0.35, 0.16, -F - 0.03, 0x6a6e75, { rx: Math.PI / 2 }, 6);
  for (const s of [-0.34, 0.34]) g.box(0.03, 0.05, zf - zb - 0.5, s, c.top + 0.015, (zf + zb) / 2 - 0.04, CHROME, shiny(1));
};
const farCar = (c: CarShape): Draw => (g) => {
  const F = c.len / 2, [zb, zf] = c.cabin;
  g.box(1.28, 0.5, c.len - 0.04, 0, 0.24, 0, 0xffffff);
  g.box(1.1, 0.46, zf - zb - 0.1, 0, 0.74, (zf + zb) / 2, 0x2b2622);
  g.box(1.04, 0.12, zf - zb - 0.2, 0, c.top - 0.08, (zf + zb) / 2, 0xffffff);
  for (const e of [1, -1]) for (const s of [-1, 1]) g.cyl(0.27, 0.27, 0.16, s * 0.6, 0.19, e * AXLE * c.len, 0x1d1e22, { rz: Math.PI / 2 }, 8);
  for (const s of [-1, 1]) g.box(0.18, 0.15, 0.04, s * 0.4, 0.44, F, 0xe8e8dc);
};
/** Was auf dem Dach mitfährt; Ursprung auf dem Dachträger */
const ROOF: Readonly<Record<string, Draw>> = {
  tanne: (g) => {
    for (let i = 0; i < 5; i++) g.cone(0.33 - i * 0.05, 0.5, 0, 0.2 - 0.25, -0.62 + i * 0.34, i % 2 ? 0x2a5f3c : 0x1f4d30, { rx: Math.PI / 2 }, 10);
    g.cyl(0.045, 0.045, 0.3, 0, 0.05, -1.0, 0x6a4426, { rx: Math.PI / 2 }, 6);
    for (const z of [-0.45, 0.25]) rim(g, 0.27, 0.014, 0, 0.18, z, 0xe04a3a, { sy: 0.8 });
  },
  ski: (g) => {
    for (const [x, c] of [[-0.3, 0xb5342f], [-0.18, 0xb5342f], [0.08, 0xf0c437], [0.2, 0xf0c437]] as const) {
      g.box(0.09, 0.03, 1.8, x, 0.04, -0.02, c, shiny(0.4));
      g.box(0.09, 0.03, 0.2, x, 0.085, 0.95, c, shiny(0.4, { rx: -0.45 }));
      g.box(0.08, 0.06, 0.16, x, 0.07, -0.1, DARK);
    }
    for (const z of [-0.6, 0.5]) g.box(0.7, 0.03, 0.06, 0, 0.075, z, DARK);
  },
  schlitten: (g) => {
    for (const s of [-0.17, 0.17]) {
      rod(g, [s, 0.03, -0.55], [s, 0.03, 0.42], 0.022, 0xb5342f);
      rod(g, [s, 0.03, 0.42], [s, 0.2, 0.58], 0.022, 0xb5342f);
      for (const z of [-0.4, 0.3]) rod(g, [s, 0.03, z], [s, 0.18, z], 0.02, 0x8a5f3c);
    }
    for (let i = 0; i < 4; i++) g.box(0.085, 0.025, 1.05, -0.165 + i * 0.11, 0.18, -0.06, 0xc98f52);
    soft(g, 0.3, 0.17, 0.42, 0, 0.21, -0.2, 0x7a4a26, shiny(0.2), 0.03);
    g.box(0.31, 0.03, 0.06, 0, 0.29, -0.2, BRASS);
  },
  geschenke: (g) => {
    for (const [x, y, z, w, h, d, c, k] of [[-0.17, 0.02, -0.3, 0.42, 0.3, 0.42, 0xb8443a, 0xf0dca8], [0.24, 0.02, -0.22, 0.34, 0.22, 0.5, 0x3f74b5, 0xf4f1ea], [0, 0.02, 0.24, 0.6, 0.2, 0.36, 0x4fa382, 0xf0c437], [-0.05, 0.31, -0.26, 0.3, 0.2, 0.3, 0xf0c437, 0xb8322c]] as const) {
      soft(g, w, h, d, x, y, z, c, shiny(0.25), 0.02);
      g.box(w + 0.01, h + 0.014, 0.05, x, y - 0.004, z, k);
      g.box(0.05, h + 0.016, d + 0.01, x, y - 0.004, z, k);
      for (const s of [-1, 1]) pearl(g, 0.06, x + s * 0.055, y + h + 0.03, z, k, { sy: 0.6 });
    }
  },
  brennholz: (g) => {
    for (let i = 0; i < 9; i++) {
      const row = i < 5 ? 0 : 1;
      g.cyl(0.075, 0.075, 0.95, (row ? i - 6.5 : i - 2) * 0.155, 0.1 + row * 0.13 - 0.475, -0.1 + hash(i) * 0.08, 0x8a5a34, { rx: Math.PI / 2 }, 7);
      g.cyl(0.062, 0.062, 0.97, (row ? i - 6.5 : i - 2) * 0.155, 0.1 + row * 0.13 - 0.485, -0.1 + hash(i) * 0.08, 0xe0b878, { rx: Math.PI / 2 }, 7);
    }
    for (const z of [-0.4, 0.2]) g.box(0.8, 0.02, 0.05, 0, 0.3, z, 0xc79f4c);
    // Fernlicht für die Futterkrippe
    g.cyl(0.08, 0.06, 0.09, 0.32, 0.06, 0.55, CHROME, shiny(1, { rx: Math.PI / 2 }), 9);
  },
  hutschachtel: (g) => {
    g.cyl(0.24, 0.24, 0.26, -0.12, 0.02, -0.2, 0xe79aa6, shiny(0.25), 16);
    g.cyl(0.255, 0.255, 0.07, -0.12, 0.26, -0.2, 0xf4f1ea, shiny(0.25), 16);
    pearl(g, 0.07, -0.12, 0.36, -0.2, 0xb8322c, { sx: 1.5, sy: 0.7 });
    lathe(g, [[0.2, 0], [0.26, 0.2], [0.23, 0.2], [0.18, 0.04]], 0.2, 0.02, 0.26, 0xb98a56, {}, 12);
    // Strickzeug schaut aus dem Korb
    for (const [i, c] of [0xe04a3a, 0x3f74b5, 0xf0c437].entries()) g.ball(0.1, 0.13 + i * 0.075, 0.22, 0.22 + (i % 2) * 0.09, c, {}, 7);
    for (const s of [-1, 1]) rod(g, [0.2, 0.2, 0.26], [0.2 + s * 0.12, 0.48, 0.3], 0.01, CHROME, shiny(1));
  },
};
const CAST: Readonly<Record<string, readonly [shape: keyof typeof SHAPES, roof: keyof typeof ROOF, people: number]>> = {
  'Familie Winkler': ['limousine', 'tanne', 4], 'Oma Trudes Flitzer': ['flitzer', 'hutschachtel', 1], 'Der Skilehrer': ['kombi', 'ski', 1],
  'Förster Tann': ['forst', 'brennholz', 1], 'Tante Hedwig': ['flitzer', 'geschenke', 2], 'Das junge Paar': ['kombi', 'schlitten', 2],
};
/** Besetzung nach Namen; Unbekannte bekommen eine feste aus ihrem Startwert. */
export function castOf(name: string, kind: 'pkw' | 'kombi', seed: number): string {
  const c = CAST[name];
  if (c) return `auto/${c[0]}/${c[1]}/${c[2]}`;
  const roofs = Object.keys(ROOF), h = hash(seed + 5);
  return `auto/${kind === 'kombi' ? 'kombi' : h < 0.4 ? 'flitzer' : h < 0.8 ? 'limousine' : 'forst'}/${roofs[Math.floor(hash(seed + 9) * roofs.length)]}/${1 + Math.floor(hash(seed + 2) * 4)}`;
}
const CAR_PARTS: Record<string, Draw> = {
  rad: wheel(0.27, 0.17, CREAM), 'lkw/rad': wheel(0.36, 0.2, 0xb8443a), 'traktor/rad': wheel(0.36, 0.3, 0xf0c437),
  ...Object.fromEntries(Object.entries(ROOF).map(([k, d]) => [`dach/${k}`, d])),
};
for (const [k, c] of Object.entries(SHAPES)) {
  CAR_PARTS[`auto/${k}/lack`] = carBody(c);
  CAR_PARTS[`auto/${k}/zier`] = carTrim(c, { limousine: 'W-24', flitzer: 'OT-1', kombi: 'SKI-7', forst: 'F-3' }[k]!);
  CAR_PARTS[`auto/${k}/licht`] = lights(c.len / 2, 0.5, 0.4);
  CAR_PARTS[`auto/${k}/haube`] = (g) => plan(g, 1.0, c.cabin[1] - c.cabin[0] - 0.34, 0.1, 0, SNOW, {}, 0.22, 0.22, 0, 0.045, (c.cabin[0] + c.cabin[1]) / 2 - 0.05);
}
const carLooks = new Map<string, Look>();
/** Aussehen zu `castOf` */
export function carLook(id: string): Look {
  let l = carLooks.get(id);
  if (l) return l;
  const [, shape, roof, people] = id.split('/') as [string, keyof typeof SHAPES, string, string], c = SHAPES[shape];
  const seats = [[0.29, -0.02], [-0.29, -0.02], [-0.29, -1], [0.29, -1]].slice(0, Number(people)).map(([x, b]) => [x!, b === -1 ? c.cabin[0] + 0.36 : (c.cabin[0] + c.cabin[1]) / 2 - 0.02] as const);
  l = {
    parts: {}, far: farCar(c), pools: [],
    show: (r) => {
      const p = `auto/${shape}/`;
      r.put(`${p}lack`, r.body, 0, 0, 0, 0, 0, 0, 1, 1, 1, paintOf('pkw', r.hue));
      r.put(`${p}zier`, r.body);
      roll(r, 'rad', 0.585, 0.27);
      shine(r, `${p}licht`);
      r.put(`dach/${roof}`, r.body, 0, c.top + 0.06, (c.cabin[0] + c.cabin[1]) / 2 - 0.05);
      if (r.folk && r.light > 0.4) seats.forEach(([x, z], i) => r.put(`insasse/${(Math.floor(r.seed * 7) + i * 3) % 5}`, r.body, x, i > 1 ? 0.4 : 0.44, z, 0, Math.sin(r.time * 0.4 + i * 2) * 0.35 * (i ? 1 : 0.4)));
      if (r.snow > 0.03 && roof !== 'geschenke') r.put(`${p}haube`, r.body, 0, c.top - 0.07 + r.snow * 0.08);
      exhaust(r, -0.35, 0.2, -c.len / 2 - 0.05);
    },
  };
  carLooks.set(id, l);
  return l;
}
const VAN_COLORS = [new THREE.Color(0xb8332c), new THREE.Color(0x2f7550)] as const;
const tint = new THREE.Color();
/** Lackfarbe aus dem Farbton der Simulation; gilt auch für die Fernfassung. */
export const paintOf = (kind: RoadKind, hue: number): THREE.Color | undefined => (kind === 'lieferwagen' ? VAN_COLORS[hue < 0.2 ? 0 : 1] : kind === 'pkw' || kind === 'kombi' ? tint.setHSL(hue, 0.58, 0.45) : undefined);

/* ------------------------------------------------------------------ Lieferwagen */
const VF = 1.7;
/** Flügeltür: Angel im Ursprung, `s` = Wagenseite, das Blatt reicht zur Mitte. */
const vanDoor = (s: 1 | -1): [string, Draw][] => [
  [`lieferwagen/tür${s}`, (g) => soft(g, 0.68, 1.34, 0.05, -s * 0.34, 0, 0, 0xffffff, shiny(0.45), 0.022)],
  [`lieferwagen/türzier${s}`, (g) => {
    for (const y of [0.2, 1.06]) g.box(0.2, 0.035, 0.02, -s * 0.1, y, -0.03, 0x2a2b2f);
    g.box(0.4, 0.34, 0.012, -s * 0.36, 0.82, -0.028, 0x2b3640, shiny(0.7));
    g.box(0.035, 0.2, 0.03, -s * 0.62, 0.5, -0.04, CHROME, shiny(1));
    g.box(0.14, 0.1, 0.02, -s * 0.5, 0.05, -0.032, 0x8a1f18, shiny(0.6));
    g.box(0.6, 1.24, 0.008, -s * 0.34, 0.05, 0.028, 0xd8b078, lit(0.25));
  }],
  [`lieferwagen/schlusslicht${s}`, (g) => g.box(0.12, 0.08, 0.012, -s * 0.5, 0.06, -0.045, 0xff3a24, bulb(1.8))],
];
/** Liegeplätze im Laderaum, der hinterste zuerst: x, z, Papier, Band. Die Simulation lädt höchstens sechs Päckchen. */
export const CARGO = [
  [-0.19, -1.0, 0x4a86c5, 0xb5342f], [0.18, -0.97, 0xe6c14a, 0xb5342f], [-0.18, -0.63, 0x4fa382, 0xb5342f],
  [0.19, -0.6, 0xb8443a, 0xe0b95a], [-0.17, -0.26, 0xd98aa8, 0xb5342f], [0.18, -0.24, 0x7a63b0, 0xe0b95a],
] as const;
const VAN_FLOOR = 0.69;
const van: Look = {
  parts: {
    'lieferwagen/lack': (g) => {
      const W1 = 0xffffff, o = shiny(0.45), W = 1.42;
      loft(g, [{ z: VF - 0.01, w: 1.06, y0: 0.26, y1: 0.78, r: 0.4 }, { z: VF - 0.12, w: 1.3, y0: 0.22, y1: 0.88, r: 0.4 }, { z: VF - 0.42, w: W, y0: 0.22, y1: 0.98, r: 0.3 }, { z: 0.36, w: W, y0: 0.22, y1: 1.02, r: 0.12 }], W1, o);
      // Kasten aus einzelnen Wänden, hinten offen: Dort hängen die Türen.
      const zb = -VF + 0.03, L = 0.4 - zb, zc = (0.4 + zb) / 2;
      for (const s of [-1, 1]) {
        soft(g, 0.06, 1.5, L, s * (W / 2 - 0.03), 0.3, zc, W1, o, 0.028);
        rod(g, [s * 0.64, 1.0, 1.24], [s * 0.6, 1.5, 0.98], 0.035, W1, o);
      }
      g.box(W - 0.06, 1.4, 0.05, 0, 0.34, 0.37, W1, o);
      plan(g, W, L + 0.02, 0.16, 1.7, W1, o, 0.12, 0.05, 0, 0.06, zc);
      plan(g, W - 0.12, 0.78, 0.1, 1.5, W1, o, 0.2, 0.05, 0, 0.04, 0.68);
    },
    'lieferwagen/zier': (g) => {
      const W = 1.42;
      for (const e of [1, -1]) {
        g.cyl(0.33, 0.33, W + 0.012, 0, 0.29 - W / 2 - 0.006, e * AXLE * 3.4, 0x15161a, { rz: Math.PI / 2 }, 14);
        bumper(g, W, 0.24, e * (VF + 0.02), e);
      }
      // Laderaum mit Regal und Päckchen
      // Ladefläche auf 0,7: Dort stellt die Simulation das Päckchen ab, deshalb bleiben die Borde schmal.
      g.box(W - 0.14, 0.27, 1.98, 0, 0.42, -0.65, 0x9a7a50, lit(0.35));
      for (const s of [-1, 1]) {
        g.box(0.012, 1.26, 1.98, s * (W / 2 - 0.07), 0.44, -0.65, 0xd8b078, lit(0.4));
        g.box(0.14, 0.025, 1.3, s * 0.57, 1.15, -0.4, 0x9a6a3e, lit(0.35));
        for (let i = 0; i < 4; i++) soft(g, 0.13, 0.14 + hash(i + s) * 0.12, 0.24, s * 0.57, 1.175, -0.9 + i * 0.31, [0xb8443a, 0x3f74b5, 0x4fa382, 0xf0c437][(i + (s > 0 ? 1 : 0)) % 4]!, lit(0.35), 0.02);
      }
      g.box(W - 0.14, 1.26, 0.012, 0, 0.44, 0.33, 0xd8b078, lit(0.4));
      pearl(g, 0.05, 0, 1.63, -0.7, 0xffe2b0, bulb(1.8));
      // Führerhaus
      g.box(W - 0.2, 0.02, 0.8, 0, 1.015, 0.82, 0x2c241f, lit(0.12));
      rim(g, 0.14, 0.018, 0.32, 1.12, 1.06, DARK, { rx: -0.6 });
      soft(g, 1.1, 0.3, 0.08, 0, 1.0, 0.5, 0xb98a56, lit(0.2), 0.03);
      mirrors(g, W / 2 - 0.04, 1.12, 1.18);
      for (const s of [-1, 1]) {
        const x = s * (W / 2 + 0.003);
        for (const z of [0.44, 1.14]) g.box(0.01, 0.62, 0.014, x, 0.36, z, 0x2a2b2f);
        g.box(0.025, 0.03, 0.13, x + s * 0.01, 0.78, 0.6, CHROME, shiny(1));
        lampGlass(g, s * 0.44, 0.58, VF, 0.11);
        // Posthorn und Schrift
        text(g, 'PÄCKCHEN', x + s * 0.004, 0.72, -1.08, 0.15, (s * Math.PI) / 2, CREAM);
        rim(g, 0.13, 0.022, x + s * 0.01, 1.16, -1.15, BRASS, shiny(0.8, { ry: Math.PI / 2 }));
        g.cone(0.07, 0.16, x + s * 0.01, 1.2, -1.32, BRASS, shiny(0.8, { rx: 1.9 }), 8);
        g.box(0.012, 1.42, 0.17, x, 0.36, -0.42, CREAM);
      }
      for (let i = -3; i <= 3; i++) g.box(0.075, 0.032, 0.02, i * 0.073, 0.42 + i * i * 0.004, VF + 0.006, CHROME, shiny(1, { rz: i * 0.12 }));
      number(g, 'PK-24', 0.31, VF + 0.03);
      // Geschenkband und Schleife
      g.box(W + 0.01, 0.02, 0.17, 0, 1.855, -0.42, CREAM);
      g.box(0.17, 0.02, 2.02, 0, 1.853, -0.64, CREAM);
      for (const s of [-1, 1]) {
        g.ball(0.17, s * 0.17, 1.96, -0.42, CREAM, { sx: 1.25, sy: 0.7, sz: 0.8, rz: s * 0.35 }, 9);
        g.box(0.1, 0.02, 0.36, s * 0.13, 1.875, -0.2, CREAM, { ry: s * 0.5 });
      }
      pearl(g, 0.075, 0, 1.94, -0.42, 0xe0c48a);
    },
    'lieferwagen/licht': (g) => {
      for (const s of [-1, 1]) g.cyl(0.1, 0.1, 0.012, s * 0.44, 0.574, VF + 0.018, 0xfff0c8, bulb(3, { rx: Math.PI / 2 }), 10);
    },
    ...Object.fromEntries(([-1, 1] as const).flatMap((s) => vanDoor(s))),
    ...Object.fromEntries(CARGO.map(([, , box, tie], i): [string, Draw] => [`lieferwagen/päckchen${i}`, (g) => {
      const h = 0.2 + hash(i + 5) * 0.07;
      soft(g, 0.28, h, 0.28, 0, 0, 0, box, lit(0.3), 0.015);
      for (const [w, d] of [[0.06, 0.286], [0.286, 0.06]] as const) g.box(w, h + 0.004, d, 0, 0, 0, tie, lit(0.3));
      for (const s of [-1, 1]) g.ball(0.045, s * 0.045, h + 0.025, 0, tie, lit(0.3, { sy: 0.6 }), 6);
    }])),
    'lieferwagen/haube': (g) => plan(g, 1.3, 1.96, 0.12, 0, SNOW, {}, 0.14, 0.1, 0, 0.05, -0.64),
  },
  far: (g) => {
    g.box(1.42, 0.7, 3.36, 0, 0.26, 0, 0xffffff);
    g.box(1.42, 1.0, 2.05, 0, 0.82, -0.65, 0xffffff);
    g.box(1.2, 0.5, 0.72, 0, 0.98, 0.74, 0x2b2622);
    g.box(1.3, 0.1, 0.8, 0, 1.5, 0.7, 0xffffff);
    g.box(1.44, 1.5, 0.17, 0, 0.36, -0.42, 0xfff3d8);
    for (const e of [1, -1]) for (const s of [-1, 1]) g.cyl(0.29, 0.29, 0.18, s * 0.64, 0.2, e * AXLE * 3.4, 0x1d1e22, { rz: Math.PI / 2 }, 8);
  },
  show: (r) => {
    const c = paintOf('lieferwagen', r.hue);
    r.put('lieferwagen/lack', r.body, 0, 0, 0, 0, 0, 0, 1, 1, 1, c);
    r.put('lieferwagen/zier', r.body);
    roll(r, 'rad', 0.65, 0.29, true, true, AXLE * r.len, -AXLE * r.len, 1.07);
    shine(r, 'lieferwagen/licht');
    for (const s of [-1, 1]) {
      const a = -s * r.open * 1.95;
      r.put(`lieferwagen/tür${s}`, r.body, s * 0.69, 0.38, -VF + 0.02, 0, a, 0, 1, 1, 1, c);
      r.put(`lieferwagen/türzier${s}`, r.body, s * 0.69, 0.38, -VF + 0.02, 0, a);
      if (r.light > 0.02) r.put(`lieferwagen/schlusslicht${s}`, r.body, s * 0.69, 0.38, -VF + 0.02, 0, a, 0, 1, 1, 1, col.setScalar(r.light * (r.brake ? 1.6 : 0.8)));
    }
    // Man sieht nur durch die offenen Türen hinein.
    if (r.open > 0.02) CARGO.slice(0, Math.round(r.fill * CARGO.length)).forEach(([x, z], i) => r.put(`lieferwagen/päckchen${i}`, r.body, x, VAN_FLOOR, z, 0, (hash(i) - 0.5) * 0.3));
    if (r.folk && r.light > 0.4) r.put(r.hue < 0.2 ? 'botin' : 'bote', r.body, 0.32, 0.72, 0.62, 0, Math.sin(r.time * 0.5) * 0.15);
    if (r.snow > 0.03) r.put('lieferwagen/haube', r.body, 0, 1.75 + r.snow * 0.1);
    exhaust(r, -0.4, 0.2, -VF - 0.05);
  },
  pools: [],
};

/* ------------------------------------------------------- Winterdienste „Flocke“ und „Lawine“ */
const PF = 1.8;
const plough = (id: string, name: string, O: number, fahrer: string): Look => ({
  parts: {
    [`${id}/kasten`]: (g) => {
      const o = shiny(0.45);
      g.box(0.9, 0.18, 3.3, 0, 0.36, -0.05, 0x3a3d42);
      loft(g, [{ z: PF - 0.16, w: 1.0, y0: 0.42, y1: 0.98, r: 0.4 }, { z: PF - 0.3, w: 1.2, y0: 0.4, y1: 1.06, r: 0.35 }, { z: 0.96, w: 1.3, y0: 0.4, y1: 1.12, r: 0.25 }, { z: 0.02, w: 1.32, y0: 0.4, y1: 1.12, r: 0.06 }], O, o);
      for (const s of [-1, 1]) {
        rod(g, [s * 0.6, 1.1, 0.94], [s * 0.55, 1.78, 0.76], 0.04, O, o);
        g.box(0.06, 0.7, 0.12, s * 0.6, 1.1, 0.06, O, o);
        // Kotflügel und Tritt
        for (const z of [AXLE * 3.6, -AXLE * 3.6]) g.add(once('wulst', () => new THREE.TorusGeometry(1, 0.13, 5, 12, Math.PI).rotateY(Math.PI / 2)), s * 0.6, 0.38, z, 1, 0.44, 0.44, 0x3a3d42, { sx: 1.1 });
        g.box(0.16, 0.04, 0.4, s * 0.66, 0.42, 0.45, 0x3a3d42);
        lampGlass(g, s * 0.36, 0.78, PF - 0.15, 0.1);
        text(g, name, s * 0.668, 0.8, 0.48, 0.13, (s * Math.PI) / 2, 0xf4f1ea);
        // Warnstreifen
        for (let i = 0; i < 6; i++) g.box(0.012, 0.13, 0.1, s * 0.665, 0.5, -0.32 - i * 0.24, i % 2 ? 0xf4f1ea : 0xc23a35, { rx: 0.4 });
        for (const y of [0.88]) rod(g, [s * 0.55, y, PF - 0.5], [s * 0.6, 1.5, PF - 0.62], 0.014, CHROME, shiny(1));
      }
      g.box(1.2, 0.08, 0.08, 0, 1.08, 0.94, O, o);
      plan(g, 1.36, 1.02, 0.14, 1.76, O, o, 0.14, 0.08, 0, 0.05, 0.42);
      g.box(1.1, 0.02, 0.8, 0, 1.12, 0.46, 0x2c241f, lit(0.15));
      soft(g, 1.1, 0.36, 0.08, 0, 1.08, 0.14, 0x4a5a6a, lit(0.2), 0.03);
      rim(g, 0.15, 0.018, 0.3, 1.24, 0.7, DARK, { rx: -0.7 });
      // Streugutmulde
      for (const s of [-1, 1]) g.box(0.05, 0.62, 1.7, s * 0.56, 0.72, -0.92, 0x9aa1a8, shiny(0.4, { rz: -s * 0.2 }));
      for (const z of [-0.08, -1.76]) g.box(1.16, 0.62, 0.05, 0, 0.74, z, 0x9aa1a8, shiny(0.4));
      g.box(0.9, 0.1, 1.6, 0, 0.6, -0.92, 0x7a8188);
      mirrors(g, 0.58, 1.3, 0.92);
      // Kühler als freundliches Gesicht
      for (let i = -3; i <= 3; i++) g.box(0.085, 0.035, 0.02, i * 0.08, 0.56 + i * i * 0.006, PF - 0.145, 0xf4f1ea, { rz: i * 0.14 });
      rearGlass(g, 0.5, 0.66, -PF + 0.03);
      rod(g, [-0.5, 0.5, -PF + 0.02], [-0.5, 1.4, -PF + 0.1], 0.02, 0x8a6a48);
      g.box(0.22, 0.28, 0.03, -0.5, 1.36, -PF + 0.09, 0x3f6fa8);
    },
    'räumer/salz': (g) => {
      for (let i = 0; i < 9; i++) g.ball(0.26, (hash(i) - 0.5) * 0.5, 0.02, -0.35 - (i / 8) * 1.15, i % 3 ? 0xe79aa6 : 0xf0b4bd, { sy: 0.55, rx: i }, 6);
      g.box(1.04, 0.1, 1.6, 0, -0.06, -0.92, 0xe79aa6);
    },
    // Schild: Drehpunkt an der Stoßstange, unten schleift die Leiste
    'räumer/schild': (g) => {
      for (const s of [-0.35, 0.35]) rod(g, [s, 0, 0], [s, -0.02, 0.36], 0.035, 0x3a3d42);
      const pts: [number, number][] = [];
      for (let i = 0; i <= 6; i++) pts.push([0.52 - Math.sin((i / 6) * Math.PI) * 0.12, -0.36 + (i / 6) * 0.72]);
      const back = pts.map(([z, y]) => [z - 0.05, y] as [number, number]).reverse();
      profile(g, [...pts, ...back], 2.1, 0xf4f1ea, shiny(0.4), 0);
      for (let i = -4; i <= 4; i++) if (i % 2 === 0) for (let k = 0; k < 6; k++) g.box(0.2, 0.13, 0.012, i * 0.235, pts[k]![1], (pts[k]![0] + pts[k + 1]![0]) / 2 + 0.006, 0xc23a35, { rx: -Math.atan2(pts[k + 1]![0] - pts[k]![0], 0.12) * -1 });
      g.box(2.12, 0.05, 0.06, 0, -0.38, 0.51, 0x55595f, shiny(0.6));
      for (const s of [-1, 1]) {
        rod(g, [s * 1.02, 0.34, 0.5], [s * 1.02, 0.78, 0.5], 0.012, 0xf0c437);
        pearl(g, 0.035, s * 1.02, 0.8, 0.5, 0xff7a2a, bulb(0.8));
      }
    },
    'räumer/teller': (g) => {
      g.cyl(0.22, 0.2, 0.03, 0, 0, 0, CHROME, shiny(0.9), 14);
      for (let i = 0; i < 4; i++) g.box(0.19, 0.05, 0.02, Math.cos(i * 1.57) * 0.1, 0.03, Math.sin(i * 1.57) * 0.1, 0x55595f, { ry: -i * 1.57 });
      g.cyl(0.03, 0.03, 0.3, 0, 0, 0, 0x3a3d42, {}, 6);
    },
    'räumer/rundum': (g) => {
      g.cyl(0.09, 0.09, 0.03, 0, 0, 0, DARK, {}, 10);
      g.box(0.1, 0.12, 0.03, 0, 0.03, 0.03, 0xffb32a, bulb(3.4));
      g.box(0.1, 0.12, 0.02, 0, 0.03, -0.02, 0x8a5a1a);
    },
    'räumer/licht': lights(PF - 0.15, 0.78, 0.36, 0.1, 0.66, 0.5),
    'räumer/haube': (g) => plan(g, 1.26, 0.94, 0.11, 0, SNOW, {}, 0.14, 0.1, 0, 0.045, 0.42),
  },
  far: (g) => {
    g.box(1.3, 0.7, 1.7, 0, 0.42, 0.8, O);
    g.box(1.2, 0.66, 0.86, 0, 1.12, 0.42, 0x2b2622);
    g.box(1.36, 0.14, 1.02, 0, 1.76, 0.42, O);
    g.box(1.2, 0.6, 1.7, 0, 0.72, -0.92, 0x9aa1a8);
    g.box(1.0, 0.16, 1.5, 0, 1.3, -0.92, 0xe79aa6);
    g.box(2.1, 0.7, 0.08, 0, 0.08, PF + 0.4, 0xe6b0aa);
    for (const e of [1, -1]) for (const s of [-1, 1]) g.cyl(0.38, 0.38, 0.2, s * 0.6, 0.28, e * AXLE * 3.6, 0x1d1e22, { rz: Math.PI / 2 }, 8);
  },
  show: (r) => {
    r.put(`${id}/kasten`, r.body);
    r.put('räumer/salz', r.body, 0, 0.94 + r.fill * 0.32, 0);
    roll(r, 'lkw/rad', 0.6, 0.38, true, true, AXLE * r.len, -AXLE * r.len, 1.055);
    // Gehoben neigt sich das Schild nach hinten, gesenkt liegt die Leiste auf der Straße.
    const up = 1 - r.work;
    r.put('räumer/schild', r.body, 0, 0.46 + up * 0.26, PF - 0.12, -up * 0.32, 0.28 * r.work);
    r.put('räumer/teller', r.body, 0, 0.3, -PF - 0.1, 0, r.work > 0.5 && r.v > 0.1 ? r.time * 14 : 0);
    shine(r, 'räumer/licht');
    r.put('räumer/rundum', r.body, 0, 1.9, 0.42, 0, r.time * 5, 0, 1, 1, 1, col.setScalar(0.12 + 0.88 * r.light));
    if (r.folk && r.light > 0.3) r.put(fahrer, r.body, 0.3, 0.92, 0.32, 0, Math.sin(r.time * 0.5) * 0.2);
    if (r.snow > 0.03) r.put('räumer/haube', r.body, 0, 1.8 + r.snow * 0.09);
    if (r.work > 0.6 && r.v > 0.3) {
      if (r.tick(14)) r.puff(-1.05, 0.25, PF + 0.4, 0.2, 1, 0.9, 1, 0.3);
      if (r.tick(12)) r.puff((hash(r.time * 91) - 0.5) * 1.6, 0.2, -PF - 0.35 - hash(r.time * 37) * 0.5, 0.045, 0.95, 0.4, 0.4, -0.5);
    }
  },
  pools: [{ z: 0, r: 4.4, power: 0.7, kind: 'gelb' }],
});

/* ---------------------------------------------------------- Elektrikerin Volta */
const EF = 1.6;
const electric: Look = {
  parts: {
    'elektro/kasten': (g) => {
      const B = 0x2f66a8, o = shiny(0.45), W = 1.36;
      loft(g, [{ z: EF - 0.02, w: 1.0, y0: 0.26, y1: 0.8, r: 0.5 }, { z: EF - 0.14, w: 1.24, y0: 0.22, y1: 0.92, r: 0.45 }, { z: EF - 0.42, w: W, y0: 0.22, y1: 1.0, r: 0.3 }, { z: -EF + 0.1, w: W, y0: 0.22, y1: 1.0, r: 0.08 }, { z: -EF + 0.02, w: W - 0.06, y0: 0.24, y1: 0.98, r: 0.1 }], B, o);
      for (const e of [1, -1]) g.cyl(0.32, 0.32, W + 0.012, 0, 0.27 - W / 2 - 0.006, e * AXLE * 3.2, 0x15161a, { rz: Math.PI / 2 }, 14);
      // Oberteil cremefarben, seitlich Werkzeugklappen
      g.box(W - 0.08, 0.62, 1.7, 0, 0.99, -0.72, CREAM, o);
      plan(g, W - 0.04, 2.5, 0.12, 1.58, CREAM, o, 0.18, 0.08, 0, 0.05, -0.33);
      for (const s of [-1, 1]) {
        rod(g, [s * 0.6, 1.0, 1.14], [s * 0.56, 1.6, 0.86], 0.036, CREAM, o);
        g.box(0.05, 0.6, 0.1, s * 0.61, 1.0, 0.16, CREAM, o);
        const x = s * (W / 2 - 0.03);
        for (const z of [-0.35, -1.05]) {
          g.box(0.012, 0.46, 0.6, x, 1.06, z, 0xf7edd6);
          for (const [a, b, c, d] of [[0.46, 0.014, 1.06, -0.3], [0.46, 0.014, 1.06, 0.3]] as const) g.box(0.016, a, b, x, c, z + d, 0xb9a880);
          g.box(0.03, 0.03, 0.12, x + s * 0.012, 1.42, z, CHROME, shiny(1));
        }
        text(g, 'VOLTA', s * (W / 2 + 0.004), 0.7, 0.3, 0.2, (s * Math.PI) / 2, 0xf0c437);
        // Blitz
        for (const [y, z, q] of [[0.78, -0.62, 0.5], [0.66, -0.66, 0.5]] as const) g.box(0.014, 0.17, 0.06, s * (W / 2 + 0.002), y - 0.06, z, 0xf0c437, { rx: q });
        g.box(0.014, 0.035, 0.14, s * (W / 2 + 0.002), 0.71, -0.64, 0xf0c437);
        lampGlass(g, s * 0.4, 0.6, EF - 0.01, 0.105);
        g.box(0.014, 0.024, 2.7, s * (W / 2), 0.5, -0.05, 0xf0c437);
      }
      g.box(W - 0.2, 0.02, 0.8, 0, 1.0, 0.72, 0x2c241f, lit(0.12));
      soft(g, 1.08, 0.34, 0.08, 0, 0.98, 0.3, 0xb98a56, lit(0.2), 0.03);
      rim(g, 0.13, 0.018, 0.3, 1.11, 0.92, DARK, { rx: -0.6 });
      for (const e of [1, -1]) bumper(g, W, 0.25, e * (EF + 0.01), e);
      number(g, 'V-230', 0.32, EF + 0.02);
      rearGlass(g, 0.5, 0.66, -EF + 0.01);
      mirrors(g, W / 2 - 0.05, 1.12, 1.08);
      for (let i = -3; i <= 3; i++) g.box(0.07, 0.03, 0.02, i * 0.068, 0.43 + i * i * 0.004, EF - 0.005, CHROME, shiny(1, { rz: i * 0.12 }));
      // Kabeltrommel und Leitkegel am Heck, Drehkranz der Leiter
      g.cyl(0.2, 0.2, 0.05, 0.3, 1.0, -EF - 0.03, 0xe8892a, { rx: Math.PI / 2 }, 14);
      g.cyl(0.13, 0.13, 0.12, 0.3, 0.965, -EF - 0.05, 0x1d1e22, { rx: Math.PI / 2 }, 12);
      g.cyl(0.24, 0.27, 0.1, 0, 1.68, -1.05, 0x3a3d42, {}, 14);
      for (let i = 0; i < 2; i++) g.cone(0.09, 0.26, -0.34, 0.86 + i * 0.09, -EF - 0.07, i ? 0xf4f1ea : 0xe8632a, {}, 8);
      g.cyl(0.07, 0.07, 0.1, 0.4, 1.7, 0.6, 0xffa22a, bulb(1), 8);
    },
    // Leiter: Drehpunkt im Kranz, liegt nach vorn, zweiter Holm schiebt aus
    'elektro/leiter': (g) => ladder(g, 2.0, 0.42, CHROME),
    'elektro/ausschub': (g) => ladder(g, 1.8, 0.34, 0xf0c437),
    'elektro/licht': lights(EF - 0.01, 0.6, 0.4, 0.105, 0.66, 0.5),
    'elektro/haube': (g) => plan(g, W2, 2.36, 0.1, 0, SNOW, {}, 0.16, 0.1, 0, 0.045, -0.33),
  },
  far: (g) => {
    g.box(1.36, 0.76, 3.16, 0, 0.24, 0, 0x2f66a8);
    g.box(1.28, 0.6, 1.7, 0, 1, -0.72, CREAM);
    g.box(1.16, 0.58, 0.8, 0, 1, 0.6, 0x2b2622);
    g.box(1.32, 0.12, 2.5, 0, 1.58, -0.33, CREAM);
    g.box(0.42, 0.06, 2, 0, 1.84, -0.1, CHROME);
    for (const e of [1, -1]) for (const s of [-1, 1]) g.cyl(0.27, 0.27, 0.18, s * 0.62, 0.18, e * AXLE * 3.2, 0x1d1e22, { rz: Math.PI / 2 }, 8);
  },
  show: (r) => {
    r.put('elektro/kasten', r.body);
    roll(r, 'rad', 0.62, 0.28, true, true, AXLE * r.len, -AXLE * r.len, 1.035);
    shine(r, 'elektro/licht');
    // Erst drehen, dann aufrichten, dann ausschieben
    const turn = Math.min(1, r.work * 2) * -1.35, rise = Math.max(0, r.work * 1.6 - 0.6) * 1.0;
    for (const [p, out] of [['elektro/leiter', 0], ['elektro/ausschub', Math.max(0, r.work * 2 - 1) * 1.3]] as const) {
      const y = 1.84 + (p === 'elektro/ausschub' ? 0.045 * Math.cos(rise) : 0), k = Math.cos(rise) * out;
      r.put(p, r.body, Math.sin(turn) * k, y + Math.sin(rise) * out, -1.05 + Math.cos(turn) * k, -rise, turn);
    }
    if (r.folk && r.light > 0.4) r.put('volta', r.body, 0.3, 0.7, 0.48, 0, Math.sin(r.time * 0.6) * 0.2);
    if (r.snow > 0.03) r.put('elektro/haube', r.body, 0, 1.6 + r.snow * 0.09);
  },
  pools: [],
};
const W2 = 1.22;
function ladder(g: Geo, len: number, w: number, c: number): void {
  for (const s of [-1, 1]) g.box(0.035, 0.06, len, (s * w) / 2, 0, len / 2 - 0.1, c, shiny(0.8));
  for (let i = 0, n = Math.round(len / 0.2); i < n; i++) rod(g, [-w / 2, 0.03, i * 0.2], [w / 2, 0.03, i * 0.2], 0.014, c, shiny(0.8));
}

/* ------------------------------------------------------------------------ Bus */
const BF = 2.6;
const busWins = [-1.94, -1.22, -0.5, 0.22, 0.94], busSeats = busWins.flatMap((z) => [[0.42, z, 0], [-0.42, z, 0]] as const).filter(([x, z]) => !(x < 0 && z > 0.8));
const cabin = busCabin({ half: BF - 0.02, axle: AXLE * 5.2, windows: busWins, seats: busSeats });
/** Postbus: `ziel` steht auf dem Schild, `fahrer` sitzt am Steuer. Beide Busse teilen sich Innenraum, Lampen und Haube. */
const bus = (id: string, G: number, ziel: string, nummer: string, fahrer: string): Look => {
  const W = 1.44, S = 1.02, T = 1.72, L = BF * 2 - 0.04;
  const seats = busSeats, SITZ = 0.68;
  return {
    parts: {
      [`${id}/kasten`]: (g) => {
        const o = shiny(0.45);
        plan(g, W, L, S - 0.26, 0.26, G, o, 0.3, 0.2, 0.05);
        plan(g, W + 0.01, L + 0.01, 0.144, S - 0.14, CREAM, o, 0.3, 0.2, 0.05);
        for (const s of [-1, 1]) {
          for (const z of [-2.3, -1.58, -0.86, -0.14, 0.58, 1.3]) g.box(0.05, T - S + 0.03, 0.09, s * (W / 2 - 0.025), S, z, CREAM, o);
          g.box(0.06, T - S + 0.03, 0.05, s * (W / 2 - 0.1), S, BF - 0.1, CREAM, { ...o, ry: s * 0.8 });
          g.box(0.05, T - S + 0.03, 0.24, s * (W / 2 - 0.05), S, -BF + 0.16, CREAM, o);
          for (const e of [1, -1]) g.cyl(0.38, 0.38, 0.064, s * (W / 2 - 0.022), 0.3 - 0.002, e * AXLE * 5.2, 0x15161a, { rz: Math.PI / 2 }, 14);
          text(g, 'POSTBUS', s * (W / 2 + 0.006), 0.62, -0.2, 0.21, (s * Math.PI) / 2, CREAM);
          // Posthorn
          rim(g, 0.12, 0.024, s * (W / 2 + 0.012), 0.62, -1.12, CREAM, { ry: Math.PI / 2 });
          g.cone(0.07, 0.17, s * (W / 2 + 0.012), 0.66, -1.3, CREAM, { rx: 1.9 }, 8);
          lampGlass(g, s * 0.46, 0.56, BF, 0.11);
          // Girlande unter den Fenstern
          for (let i = 0; i < 16; i++) pearl(g, 0.05, s * (W / 2 + 0.02), 1.0 - Math.abs(Math.sin((i / 16) * Math.PI * 4)) * 0.07, -2.2 + i * 0.22, i % 4 === 3 ? 0xd63a2e : 0x2f6a3b);
        }
        g.box(W - 0.3, T - S, 0.04, 0, S, -BF + 0.06, CREAM);
        g.box(0.7, 0.4, 0.02, 0, 1.2, -BF + 0.03, 0x2b3640, shiny(0.7));
        g.box(0.05, T - S, 0.05, 0, S, BF - 0.05, CREAM, o);
        // Zielschild
        soft(g, 1.16, 0.2, 0.06, 0, T + 0.04, BF - 0.02, DARK, {}, 0.02);
        text(g, ziel, 0, T + 0.14, BF + 0.015, 0.105, 0, 0xffd27a, bulb(1.2));
        for (const e of [1, -1]) bumper(g, W, 0.24, e * (BF + 0.01), e);
        number(g, nummer, 0.32, BF + 0.02);
        for (let i = -4; i <= 4; i++) g.box(0.07, 0.035, 0.02, i * 0.07, 0.5 + i * i * 0.003, BF + 0.002, CHROME, shiny(1, { rz: i * 0.09 }));
        for (const s of [-1, 1]) g.box(0.15, 0.11, 0.03, s * 0.52, 0.56, -BF + 0.01, 0x8a1f18, shiny(0.6));
        mirrors(g, W / 2 - 0.04, 1.3, BF - 0.16);
        for (const s of [-1, 1]) rod(g, [s * 0.5, T + 0.36, -1.9], [s * 0.5, T + 0.36, 0.2], 0.016, CHROME, shiny(1));
        for (const [x, z, c] of [[-0.2, -1.5, 0x7a4a26], [0.22, -1.3, 0xb8443a], [0, -0.6, 0x3f74b5]] as const) soft(g, 0.36, 0.22, 0.5, x, T + 0.3, z, c, shiny(0.2));
      },
      'bus/dach': (g) => plan(g, W, L, 0.3, T, CREAM, shiny(0.45), 0.3, 0.2, 0, 0.12),
      'bus/raum': (g) => {
        g.box(W - 0.12, 0.03, L - 0.24, 0, 0.4, 0, 0x7a5a3a, lit(0.45));
        g.box(W - 0.14, 0.02, L - 0.4, 0, T - 0.01, 0, 0xf4dfb4, lit(0.75));
        for (const s of [-1, 1]) g.box(0.012, 0.6, L - 0.6, s * (W / 2 - 0.06), 0.42, -0.1, 0xd8a468, lit(0.45));
        for (const [x, z] of seats) {
          soft(g, 0.48, 0.24, 0.34, x, 0.44, z, 0xb5453a, lit(0.42), 0.04);
          soft(g, 0.48, 0.56, 0.08, x, 0.6, z - 0.2, 0xb5453a, lit(0.42), 0.03);
        }
        for (let i = 0; i < 4; i++) pearl(g, 0.045, 0, T - 0.06, -1.9 + i * 1.1, 0xffe2b0, bulb(2.2));
        rim(g, 0.17, 0.02, 0.36, 1.1, BF - 0.4, DARK, { rx: -0.9 });
      },
      ...Object.fromEntries([-1, 1].map((k) => [`${id}/tür${k}`, ((g) => {
        g.box(0.035, 1.34, 0.32, 0, 0, -k * 0.16, G, shiny(0.45));
        g.box(0.04, 0.6, 0.22, 0, 0.62, -k * 0.16, 0x2b3640, shiny(0.7));
        g.box(0.05, 0.4, 0.02, -0.02, 0.5, -k * 0.29, BRASS, shiny(1));
      }) as Draw])),
      'bus/licht': lights(BF, 0.56, 0.46, 0.11, 0.62, 0.52),
      'bus/haube': (g) => plan(g, W - 0.16, L - 0.2, 0.14, 0, SNOW, {}, 0.26, 0.18, 0, 0.06),
    },
    far: (g) => {
      g.box(W, S - 0.26, L, 0, 0.26, 0, G);
      g.box(W - 0.06, T - S, L - 0.08, 0, S, 0, 0xffbf74, lit(0.9));
      for (const s of [-1, 1]) for (const z of [-2.3, -1.58, -0.86, -0.14, 0.58, 1.3]) g.box(0.05, T - S, 0.12, s * (W / 2 - 0.02), S, z, CREAM);
      g.box(W, 0.28, L, 0, T, 0, CREAM);
      for (const e of [1, -1]) for (const s of [-1, 1]) g.cyl(0.34, 0.34, 0.18, s * 0.64, 0.25, e * AXLE * 5.2, 0x1d1e22, { rz: Math.PI / 2 }, 8);
    },
    show: (r) => {
      r.put(`${id}/kasten`, r.body);
      r.put('bus/dach', r.body);
      r.put('bus/raum', r.body);
      roll(r, 'rad', 0.63, 0.34, true, true, AXLE * r.len, -AXLE * r.len, 1.26);
      shine(r, 'bus/licht');
      // Falttür rechts (−x), zwei Flügel
      for (const [z, k] of [[1.98, 1], [1.34, -1]] as const) r.put(`${id}/tür${k}`, r.body, -W / 2 - 0.012, 0.32, z, 0, k * r.open * 1.35);
      if (r.folk) {
        r.put(fahrer, r.body, 0.36, 0.66, BF - 0.72, 0, Math.sin(r.time * 0.35) * 0.15);
        // Nachts fahren nur wenige mit.
        guests(r, seats, 0.62 - 0.35 * r.night, SITZ);
      }
      if (r.snow > 0.03) r.put('bus/haube', r.body, 0, T + 0.17 + r.snow * 0.1);
      exhaust(r, -0.4, 0.24, -BF - 0.05);
    },
    pools: [{ z: 0, r: 3.4, power: 0.3, kind: 'warm' }],
    seats: { at: seats, y: SITZ },
    cabin,
    // Vorn in der Mitte, neben dem Fahrer
    eye: { x: -0.16, y: 1.34, z: BF - 1.0 },
  };
};

/* ------------------------------------------------------------------- Feuerwehr */
const FF = 2.3;
const fireTruck: Look = {
  parts: {
    'feuerwehr/kasten': (g) => {
      const R = 0xc0302a, o = shiny(0.5), W = 1.42;
      loft(g, [{ z: FF - 0.02, w: 1.06, y0: 0.28, y1: 0.9, r: 0.5 }, { z: FF - 0.14, w: 1.24, y0: 0.26, y1: 1.02, r: 0.45 }, { z: FF - 0.6, w: 1.32, y0: 0.26, y1: 1.1, r: 0.35 }, { z: 0.72, w: W, y0: 0.26, y1: 1.1, r: 0.12 }, { z: -FF + 0.02, w: W, y0: 0.26, y1: 1.0, r: 0.06 }], R, o);
      for (const e of [1, -1]) g.cyl(0.4, 0.4, W + 0.012, 0, 0.34 - W / 2 - 0.006, e * AXLE * 4.6, 0x15161a, { rz: Math.PI / 2 }, 16);
      for (const s of [-1, 1]) {
        rod(g, [s * 0.62, 1.1, 1.56], [s * 0.58, 1.66, 1.36], 0.038, R, o);
        g.box(0.05, 0.6, 0.1, s * 0.64, 1.08, 0.42, R, o);
        const x = s * (W / 2 + 0.002);
        // Rollläden mit Gerät dahinter
        for (const z of [-0.35, -1.75]) {
          g.box(0.016, 0.42, 0.62, x, 0.44, z, CHROME, shiny(0.8));
          for (let i = 0; i < 5; i++) g.box(0.02, 0.012, 0.62, x + s * 0.001, 0.5 + i * 0.08, z, 0x8d9298);
        }
        // Schlauchrolle
        rim(g, 0.18, 0.045, x + s * 0.01, 0.72, -1.05, CREAM, { ry: Math.PI / 2 });
        rim(g, 0.09, 0.04, x + s * 0.01, 0.72, -1.05, 0xdcc9a0, { ry: Math.PI / 2 });
        text(g, 'FEUERWEHR', x + s * 0.004, 0.94, -1.0, 0.09, (s * Math.PI) / 2, CREAM);
        rod(g, [x - s * 0.05, 1.2, 0.3], [x - s * 0.05, 1.2, -2.1], 0.02, BRASS, shiny(1));
        for (const z of [0.3, -0.9, -2.1]) rod(g, [x - s * 0.05, 1.0, z], [x - s * 0.05, 1.2, z], 0.016, BRASS, shiny(1));
        lampGlass(g, s * 0.42, 0.68, FF - 0.01, 0.11);
        g.box(0.14, 0.03, 0.5, s * 0.7, 0.3, 0.75, 0x8d9298);
      }
      plan(g, W - 0.04, 1.12, 0.13, 1.62, R, o, 0.2, 0.08, 0, 0.05, 0.9);
      g.box(1.1, 0.02, 0.9, 0, 1.1, 0.95, 0x2c241f, lit(0.12));
      soft(g, 1.14, 0.34, 0.08, 0, 1.08, 0.52, DARK, lit(0.2), 0.03);
      rim(g, 0.15, 0.018, 0.32, 1.22, 1.2, DARK, { rx: -0.6 });
      // Messingglocke vorn, Kurbelwelle, Drehkranz
      lathe(g, [[0.12, 0], [0.09, 0.05], [0.075, 0.14], [0, 0.18]], -0.42, 1.12, 1.9, BRASS, shiny(1), 12);
      g.cyl(0.32, 0.36, 0.16, 0, 1.0, -1.5, 0x3a3d42, {}, 16);
      soft(g, 0.5, 0.26, 0.4, 0, 1.14, -1.62, R, o, 0.04);
      for (const e of [1, -1]) bumper(g, W, 0.26, e * (FF + 0.01), e);
      number(g, 'F-112', 0.34, FF + 0.02);
      for (let i = -3; i <= 3; i++) g.box(0.08, 0.034, 0.02, i * 0.078, 0.5 + i * i * 0.004, FF - 0.003, CHROME, shiny(1, { rz: i * 0.12 }));
      rearGlass(g, 0.54, 0.7, -FF + 0.01);
      mirrors(g, W / 2 - 0.06, 1.24, 1.5);
      for (const x of [-0.42, 0.42]) g.cyl(0.09, 0.1, 0.03, x, 1.75, 1.16, DARK, {}, 10);
    },
    'feuerwehr/leiter': (g) => {
      ladder(g, 3.4, 0.5, CHROME);
      for (const s of [-1, 1]) {
        g.box(0.025, 0.03, 3.3, s * 0.25, 0.2, 1.6, CHROME, shiny(0.8));
        for (let i = 0; i < 9; i++) rod(g, [s * 0.25, 0.04, i * 0.4], [s * 0.25, 0.2, i * 0.4 + (i % 2 ? -0.18 : 0.18)], 0.011, CHROME);
      }
      g.box(0.44, 0.12, 0.34, 0, -0.1, 0.02, 0x3a3d42);
    },
    'feuerwehr/ausschub': (g) => {
      ladder(g, 3.2, 0.4, 0xd9dee2);
      // Korb
      for (const [w, h, d, x, y, z] of [[0.52, 0.03, 0.4, 0, -0.06, 3.28], [0.52, 0.03, 0.02, 0, 0.36, 3.48], [0.52, 0.03, 0.02, 0, 0.36, 3.08], [0.02, 0.03, 0.4, 0.26, 0.36, 3.28], [0.02, 0.03, 0.4, -0.26, 0.36, 3.28]] as const) g.box(w, h, d, x, y, z, 0xf0c437);
      for (const s of [-1, 1]) for (const z of [3.09, 3.47]) g.box(0.02, 0.42, 0.02, s * 0.25, -0.05, z, 0xf0c437);
    },
    'feuerwehr/blau': (g) => {
      g.box(0.09, 0.1, 0.03, 0, 0.02, 0.025, 0x4a8cff, bulb(4));
      g.box(0.09, 0.1, 0.02, 0, 0.02, -0.02, 0x1f3f7a);
    },
    'feuerwehr/licht': lights(FF - 0.01, 0.68, 0.42, 0.11, 0.7, 0.54),
    'feuerwehr/haube': (g) => plan(g, 1.26, 1.0, 0.1, 0, SNOW, {}, 0.18, 0.1, 0, 0.045, 0.9),
  },
  far: (g) => {
    g.box(1.4, 0.78, 4.5, 0, 0.28, 0, 0xc0302a);
    g.box(1.22, 0.54, 0.98, 0, 1.08, 0.92, 0x2b2622);
    g.box(1.38, 0.13, 1.12, 0, 1.62, 0.9, 0xc0302a);
    g.box(0.5, 0.14, 3.5, 0, 1.5, -0.1, CHROME);
    g.box(1.43, 0.12, 2, 0, 0.88, -0.9, CREAM);
    for (const e of [1, -1]) for (const s of [-1, 1]) g.cyl(0.36, 0.36, 0.2, s * 0.62, 0.26, e * AXLE * 4.6, 0x1d1e22, { rz: Math.PI / 2 }, 8);
  },
  show: (r) => {
    r.put('feuerwehr/kasten', r.body);
    roll(r, 'lkw/rad', 0.635, 0.36);
    shine(r, 'feuerwehr/licht');
    const turn = Math.min(1, r.work * 2) * 0.9, rise = Math.max(0, r.work * 1.5 - 0.5) * 1.05, flat = 1 - Math.min(1, r.work * 3);
    // In Ruhe liegt die Leiter über dem Dach nach vorn, leicht angehoben
    const a = 0.13 * flat + 0.13 * (1 - flat) + rise;
    for (const [p, out] of [['feuerwehr/leiter', 0], ['feuerwehr/ausschub', Math.max(0, r.work * 2 - 1) * 2.4]] as const) {
      const k = Math.cos(a) * out;
      r.put(p, r.body, Math.sin(turn) * k, 1.44 + Math.sin(a) * out + (p === 'feuerwehr/ausschub' ? 0.05 : 0), -1.5 + Math.cos(turn) * k, -a, turn, 0, 1, 1, p === 'feuerwehr/ausschub' ? 0.98 : 1);
    }
    for (const [i, x] of [-0.42, 0.42].entries()) r.put('feuerwehr/blau', r.body, x, 1.78, 1.16, 0, r.time * 7 + i * 2, 0, 1, 1, 1, col.setScalar(r.work > 0.05 || r.v > 3.5 ? 1 : 0.15));
    if (r.folk) for (const [i, x] of [0.32, -0.32].entries()) r.put('feuerwehrmann', r.body, x, 0.78, 0.7, 0, Math.sin(r.time * 0.5 + i) * 0.3);
    if (r.snow > 0.03) r.put('feuerwehr/haube', r.body, 0, 1.64 + r.snow * 0.09);
    exhaust(r, -0.4, 0.24, -FF - 0.05);
  },
  pools: [{ z: 1.2, r: 4.4, power: 0.5, kind: 'blau' }],
};

/* ------------------------------------------------------------------- Müllwagen */
const MF = 2.1;
const garbage: Look = {
  parts: {
    'müllwagen/kasten': (g) => {
      const G = 0x6f9a3a, o = shiny(0.4), W = 1.42;
      g.box(0.9, 0.18, 4, 0, 0.36, 0, 0x3a3d42);
      plan(g, W - 0.06, 1.1, 0.64, 0.42, CREAM, o, 0.24, 0.06, 0, 0.05, 1.5);
      for (const s of [-1, 1]) {
        g.box(0.06, 0.62, 0.1, s * 0.62, 1.04, 1.0, CREAM, o);
        rod(g, [s * 0.58, 1.04, 1.92], [s * 0.56, 1.64, 1.84], 0.04, CREAM, o);
        lampGlass(g, s * 0.42, 0.66, MF - 0.03, 0.1);
        for (const e of [1, -1]) g.box(0.2, 0.05, 0.9, s * 0.62, 0.8 - (e > 0 ? 0 : 0.06), e * AXLE * 4.2, 0x3a3d42);
        const x = s * (W / 2 - 0.02);
        text(g, 'WEG DAMIT', x + s * 0.028, 1.2, -0.42, 0.2, (s * Math.PI) / 2, CREAM);
        for (const z of [0.62, -0.42, -1.4]) g.box(0.05, 1.1, 0.07, x, 0.66, z, 0x5b812d);
      }
      plan(g, W - 0.08, 1.06, 0.14, 1.62, CREAM, o, 0.2, 0.06, 0, 0.05, 1.46);
      g.box(1.1, 0.02, 0.8, 0, 1.05, 1.44, 0x2c241f, lit(0.12));
      rim(g, 0.15, 0.018, 0.32, 1.18, 1.68, DARK, { rx: -0.7 });
      profile(g, [[0.82, 0.62], [0.82, 1.7], [0.68, 1.86], [-1.36, 1.86], [-1.5, 1.72], [-1.5, 0.62]], W - 0.04, G, o, 0.04);
      for (const s of [-1, 1]) rod(g, [s * 0.68, 0.7, -1.9], [s * 0.68, 1.5, -1.6], 0.018, 0xf0c437);
      bumper(g, W, 0.26, MF, 1);
      number(g, 'M-7', 0.4, MF - 0.02);
      mirrors(g, W / 2 - 0.1, 1.2, 1.86);
      g.cyl(0.08, 0.09, 0.09, 0, 1.76, 1.46, 0xffa22a, bulb(1), 9);
      // Weihnachtsbaum vom letzten Jahr, vorn am Kühler
      for (let i = 0; i < 3; i++) g.cone(0.17 - i * 0.04, 0.18, 0, 0.62 + i * 0.12, MF + 0.03, 0x8a7a3a, { sz: 0.4 }, 7);
    },
    // Schütte am Heck: Drehpunkt oben, schwingt nach hinten auf
    'müllwagen/schütte': (g) => {
      profile(g, [[0, 0], [-0.5, -0.32], [-0.56, -1.04], [-0.42, -1.22], [0, -1.2]], 1.3, 0x5b812d, shiny(0.4), 0.03);
      g.box(1.1, 0.5, 0.03, 0, -1.02, -0.58, 0x2a2c30);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(0.12, 0.09, 0.02, s * 0.54, -0.98 + i * 0.16, -0.6, i % 2 ? 0xf4f1ea : 0xc23a35, { rz: 0.4 });
      for (const s of [-1, 1]) g.box(0.13, 0.09, 0.03, s * 0.5, -1.14, -0.56, 0x8a1f18, shiny(0.6));
      g.box(0.5, 0.03, 0.22, -0.4, -1.3, -0.56, 0x3a3d42);
    },
    'müllwagen/tonne': (g) => {
      profile(g, [[-0.14, 0.05], [0.14, 0.05], [0.18, 0.5], [-0.18, 0.5]], 0.34, 0x3a5a4a, shiny(0.3), 0.02);
      soft(g, 0.4, 0.05, 0.42, 0, 0.5, 0.01, 0x2f4a3c, shiny(0.3), 0.02);
      for (const s of [-1, 1]) g.cyl(0.055, 0.055, 0.04, s * 0.155, 0.035, -0.15, 0x1d1e22, { rz: Math.PI / 2 }, 7);
    },
    'müllwagen/licht': (g) => {
      for (const s of [-1, 1]) g.cyl(0.092, 0.092, 0.012, s * 0.42, 0.654, MF - 0.01, 0xfff0c8, bulb(3, { rx: Math.PI / 2 }), 10);
    },
    'müllwagen/haube': (g) => plan(g, 1.24, 2.1, 0.12, 0, SNOW, {}, 0.1, 0.1, 0, 0.05, -0.34),
  },
  far: (g) => {
    g.box(1.36, 0.64, 1.1, 0, 0.42, 1.5, CREAM);
    g.box(1.2, 0.58, 0.9, 0, 1.05, 1.44, 0x2b2622);
    g.box(1.34, 0.14, 1.06, 0, 1.62, 1.46, CREAM);
    g.box(1.38, 1.24, 2.3, 0, 0.62, -0.34, 0x6f9a3a);
    g.box(1.3, 0.9, 0.5, 0, 0.44, -1.74, 0x5b812d);
    for (const e of [1, -1]) for (const s of [-1, 1]) g.cyl(0.36, 0.36, 0.2, s * 0.62, 0.26, e * AXLE * 4.2, 0x1d1e22, { rz: Math.PI / 2 }, 8);
  },
  show: (r) => {
    r.put('müllwagen/kasten', r.body);
    roll(r, 'lkw/rad', 0.63, 0.36);
    shine(r, 'müllwagen/licht');
    r.put('müllwagen/schütte', r.body, 0, 1.76, -1.5, r.open * 0.75);
    // Die Tonne fährt beim Leeren hoch und kippt
    const k = Math.min(1, r.work * 1.4), t = Math.max(0, r.work * 3.5 - 2.5);
    if (r.work > 0.01) r.put('müllwagen/tonne', r.body, 0.1, 0.05 + k * 0.75, -2.42 + t * 0.12, t * 2.1);
    if (r.folk) {
      for (const [i, x] of [0.32, -0.32].entries()) r.put('müllmann', r.body, x, 0.72, 1.2, 0, Math.sin(r.time * 0.6 + i) * 0.3);
      r.put('müllmann/steher', r.body, -0.42, 0.49, -2.12, 0, r.work > 0.05 ? Math.PI / 2 : 0.1);
    }
    if (r.snow > 0.03) r.put('müllwagen/haube', r.body, 0, 1.76 + r.snow * 0.1);
    exhaust(r, 0.5, 1.95, 0.8);
  },
  pools: [{ z: 0, r: 3.4, power: 0.35, kind: 'gelb' }],
};

/* --------------------------------------------------------------------- Traktor */
/** Mitte des Anhängers hinter der des Traktors; die Länge dazu steht in sim/traffic.ts */
const TOW = -3.4;
const tractor: Look = {
  parts: {
    'traktor/kasten': (g) => {
      const R = 0x3f7f4a, o = shiny(0.45);
      loft(g, [{ z: 1.3, w: 0.44, y0: 0.42, y1: 0.98, r: 0.5 }, { z: 1.2, w: 0.54, y0: 0.4, y1: 1.06, r: 0.5 }, { z: 0.1, w: 0.6, y0: 0.4, y1: 1.12, r: 0.45 }], R, o);
      g.box(0.44, 0.34, 1.3, 0, 0.36, -0.5, 0x3a3d42);
      for (let i = 0; i < 6; i++) g.box(0.3, 0.03, 0.02, 0, 0.5 + i * 0.07, 1.305, CHROME, shiny(1));
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) g.box(0.012, 0.2, 0.05, s * 0.29, 0.66, 0.35 + i * 0.16, 0x2f6038);
        text(g, 'HANS', s * 0.306, 0.9, 0.62, 0.12, (s * Math.PI) / 2, 0xf0c437);
        lampGlass(g, s * 0.32, 0.94, 1.08, 0.075);
        // große Kotflügel
        g.add(once('blech', () => new THREE.CylinderGeometry(1, 1, 1, 10, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2)), s * 0.56, 0.5, -AXLE * 2.7, 0.34, 0.56, 0.56, R, o);
        rod(g, [s * 0.24, 0.42, AXLE * 2.7], [s * 0.5, 0.3, AXLE * 2.7], 0.04, 0x3a3d42);
        rod(g, [s * 0.42, 1.0, -1.1], [s * 0.42, 1.9, -1.02], 0.022, DARK);
        rod(g, [s * 0.4, 1.06, 0.0], [s * 0.4, 1.9, -0.12], 0.022, DARK);
      }
      // Verdeck, Sitz, Lenkrad, Auspuff mit Klappe
      plan(g, 1.0, 1.12, 0.07, 1.88, 0xe0b04a, {}, 0.12, 0.12, 0, 0.03, -0.58);
      soft(g, 0.44, 0.1, 0.36, 0, 0.86, -0.66, 0x7a4a26, {}, 0.03);
      soft(g, 0.44, 0.3, 0.07, 0, 0.92, -0.86, 0x7a4a26, {}, 0.03);
      rod(g, [0, 1.0, -0.02], [0, 1.26, -0.24], 0.018, DARK);
      rim(g, 0.17, 0.02, 0, 1.28, -0.26, DARK, { rx: -0.9 });
      g.cyl(0.04, 0.04, 0.62, 0.17, 1.08, 0.72, 0x3a3d42, shiny(0.4), 8);
      // Heubunde und ein Christbaum auf der Heckschaufel
      g.box(1.1, 0.06, 0.5, 0, 0.5, -1.45, 0x8a5f3c);
      for (const s of [-1, 1]) {
        g.cyl(0.24, 0.24, 0.5, s * 0.27, 0.56, -1.46, 0xdcb765, {}, 10);
        for (const y of [0.68, 0.92]) g.cyl(0.247, 0.247, 0.025, s * 0.27, y, -1.46, 0xc23a35, {}, 10);
      }
      rim(g, 0.19, 0.045, 0, 0.8, 1.36, 0x2f6a3b);
      pearl(g, 0.05, 0, 0.62, 1.4, 0xd63a2e);
    },
    'traktor/licht': (g) => {
      for (const s of [-1, 1]) {
        g.cyl(0.07, 0.07, 0.012, s * 0.32, 0.934, 1.1, 0xfff0c8, bulb(3, { rx: Math.PI / 2 }), 9);
        g.box(0.09, 0.07, 0.012, s * 0.62, 0.86, -1.42, 0xff3a24, bulb(1.6));
      }
    },
    // Anhänger: Ursprung in seiner Mitte, vorn die Deichsel zum Traktor
    'anhänger/kasten': (g) => {
      g.box(1.3, 0.1, 2.5, 0, 0.6, 0, 0x8a5f3c).box(0.5, 0.12, 2.3, 0, 0.48, 0, 0x3a3d42);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) g.box(0.05, 0.13, 2.5, s * 0.63, 0.72 + i * 0.16, 0, i % 2 ? 0xb5342f : 0xc84a3f);
        for (const z of [-1.18, 0, 1.18]) g.box(0.07, 0.52, 0.08, s * 0.665, 0.66, z, 0x6a4630);
        rod(g, [s * 0.4, 0.5, 1.2], [0, 0.46, 2.02], 0.035, 0x3a3d42);
        g.box(0.12, 0.09, 0.02, s * 0.52, 0.58, -1.26, 0x8a1f18, shiny(0.6));
      }
      for (const z of [-1.24, 1.24]) for (let i = 0; i < 3; i++) g.box(1.24, 0.13, 0.05, 0, 0.72 + i * 0.16, z, i % 2 ? 0xb5342f : 0xc84a3f);
      text(g, 'WOLLE', 0, 0.95, -1.275, 0.14, Math.PI, CREAM);
    },
    ...Object.fromEntries(([0xf3efe6, 0xe39aa8, 0x7fb2c4] as const).map((c, k): [string, Draw] => [`anhänger/ballen${k}`, (g) => {
      // Ein Ballen Wolle, mit Band verschnürt
      g.ball(0.33, 0, 0.28, 0, c, { sy: 0.86, sz: 1.15 }, 9);
      for (const a of [0, 0.7, -0.7]) rim(g, 0.32, 0.022, 0, 0.28, 0, k ? CREAM : 0xc84a3f, { ry: a, sy: 0.88 });
    }])),
    'traktor/klappe': (g) => g.box(0.1, 0.012, 0.1, 0, 0, 0.04, 0x55595f),
    'traktor/haube': (g) => plan(g, 0.9, 1.02, 0.11, 0, SNOW, {}, 0.12, 0.12, 0, 0.045, -0.58),
  },
  far: (g) => {
    g.box(0.58, 0.68, 1.3, 0, 0.4, 0.65, 0x3f7f4a);
    g.box(1.0, 0.07, 1.12, 0, 1.88, -0.58, 0xe0b04a);
    for (const s of [-1, 1]) {
      rod(g, [s * 0.42, 0.9, -1.05], [s * 0.42, 1.9, -1.02], 0.03, DARK);
      rod(g, [s * 0.4, 0.9, 0], [s * 0.4, 1.9, -0.12], 0.03, DARK);
      g.cyl(0.5, 0.5, 0.28, s * 0.56, 0.36, -AXLE * 2.7, 0x1d1e22, { rz: Math.PI / 2 }, 10);
      g.cyl(0.3, 0.3, 0.2, s * 0.52, 0.2, AXLE * 2.7, 0x1d1e22, { rz: Math.PI / 2 }, 8);
    }
    g.cyl(0.18, 0.24, 0.7, 0, 0.9, -0.62, 0x4a6a8a, {}, 7);
    g.box(1.05, 0.5, 0.48, 0, 0.55, -1.46, 0xdcb765);
  },
  tow: {
    z: TOW,
    far: (g) => {
      g.box(1.32, 0.5, 2.5, 0, 0.62, 0, 0xb5342f);
      for (const s of [-1, 1]) g.cyl(0.27, 0.27, 0.18, s * 0.6, 0.18, -0.15, 0x1d1e22, { rz: Math.PI / 2 }, 8);
    },
    load: (g) => {
      for (const [z, c] of [[0.75, 0xf3efe6], [0, 0xe39aa8], [-0.75, 0x7fb2c4]] as const) g.box(1.1, 0.42, 0.66, 0, 1.08, z, c);
    },
  },
  show: (r) => {
    r.put('traktor/kasten', r.body);
    const t = r.track(TOW);
    r.put('anhänger/kasten', t);
    for (const s of [-1, 1]) r.put('rad', t, s * 0.6, 0.27, -0.15, r.way / 0.27);
    for (let i = 0; i < 8; i++) if (i < Math.round(r.fill * 8)) r.put(`anhänger/ballen${(i * 2 + (i >> 1)) % 3}`, t, i < 6 ? (i % 2 ? 0.3 : -0.3) : 0, i < 6 ? 0.68 : 1.12, i < 6 ? 0.78 - (i >> 1) * 0.78 : 0.4 - (i - 6) * 0.8, 0, i * 1.3);
    roll(r, 'traktor/rad', 0.52, 0.3, true, false, AXLE * r.len, 0, 0.834);
    roll(r, 'traktor/rad', 0.56, 0.5, false, true, 0, -AXLE * r.len, 1.39);
    shine(r, 'traktor/licht');
    r.put('traktor/klappe', r.body, 0.17, 1.71, 0.68, r.light > 0.3 ? -0.5 - Math.abs(Math.sin(r.time * 9)) * 0.5 : 0);
    if (r.folk) r.put('bäuerin', r.body, 0, 0.94, -0.64, 0, Math.sin(r.time * 0.4) * 0.2);
    if (r.snow > 0.03) r.put('traktor/haube', r.body, 0, 1.86 + r.snow * 0.08);
    if (r.light > 0.3 && r.tick(r.v > 0.3 ? 6 : 3)) r.puff(0.17, 1.8, 0.72, 0.09, 0.5, 1.2, 1);
  },
  pools: [],
};

/* --------------------------------------------------------------------- Fahrrad */
const BR = 0.27, CRANK_R = 0.1, HUB = 0.29;
const bike: Look = {
  parts: {
    'fahrrad/rahmen': (g) => {
      const Z = AXLE * 1.3, R = 0xc0302a, o = shiny(0.4), b = (a: readonly number[], c: readonly number[], r = 0.018) => rod(g, a, c, r, R, o);
      b([0, HUB, 0], [0, 0.62, -0.14]);
      b([0, HUB, 0], [0, 0.6, 0.28]);
      b([0, 0.58, -0.12], [0, 0.64, 0.27]);
      for (const s of [-0.05, 0.05]) {
        b([s * 0.6, HUB, 0], [s, BR, -Z], 0.012);
        b([s * 0.4, 0.56, -0.12], [s, BR, -Z], 0.012);
      }
      soft(g, 0.13, 0.05, 0.22, 0, 0.63, -0.15, 0x3a241a, {}, 0.02);
      // Gepäckträger mit Paket, dahinter das Rücklicht
      g.box(0.16, 0.015, 0.34, 0, 0.56, -Z, DARK);
      soft(g, 0.28, 0.2, 0.3, 0, 0.575, -Z, 0x3f74b5, shiny(0.2), 0.02);
      g.box(0.285, 0.205, 0.04, 0, 0.575, -Z, 0xf4f1ea);
      for (const s of [-1, 1]) pearl(g, 0.045, s * 0.04, 0.8, -Z, 0xf4f1ea, { sy: 0.6 });
      for (const e of [1, -1]) g.add(once('schutz', () => new THREE.TorusGeometry(1, 0.05, 4, 10, Math.PI).rotateY(Math.PI / 2)), 0, BR, e * Z, 1, BR + 0.03, BR + 0.03, 0xf0e3c6, { sx: 0.7 });
      g.cyl(0.03, 0.03, 0.02, 0, 0.5, -Z - 0.2, 0xff3a24, bulb(1.8, { rx: Math.PI / 2 }), 7);
    },
    'fahrrad/lenker': (g) => {
      // Ursprung im Steuerrohr über dem Vorderrad
      const R = 0xc0302a, dz = AXLE * 1.3 - 0.28;
      for (const s of [-0.05, 0.05]) rod(g, [s, 0, 0], [s, BR - 0.62, dz], 0.013, R, shiny(0.4));
      rod(g, [0, -0.02, 0], [0, 0.16, -0.05], 0.016, CHROME, shiny(1));
      rod(g, [-0.2, 0.16, -0.08], [0.2, 0.16, -0.08], 0.014, CHROME, shiny(1));
      for (const s of [-1, 1]) rod(g, [s * 0.2, 0.16, -0.08], [s * 0.22, 0.14, -0.2], 0.018, DARK);
      g.cyl(0.05, 0.035, 0.07, 0, 0.03, 0.06, CHROME, shiny(1, { rx: Math.PI / 2 }), 9);
      g.cyl(0.042, 0.042, 0.012, 0, 0.06, 0.1, 0xfff0c8, bulb(2.6, { rx: Math.PI / 2 }), 9);
      pearl(g, 0.025, 0.12, 0.19, -0.08, BRASS, shiny(1));
    },
    'fahrrad/rad': (g) => {
      rim(g, BR - 0.018, 0.02, 0, 0, 0, 0x1d1e22, { ry: Math.PI / 2 });
      for (let i = 0; i < 4; i++) g.box(0.008, BR * 1.9, 0.008, 0, -BR * 0.95, 0, CHROME, { rx: (i / 4) * Math.PI });
      g.cyl(0.03, 0.03, 0.08, 0, -0.04, 0, CHROME, shiny(1, { rz: Math.PI / 2 }), 7);
    },
    'fahrrad/kurbel': (g) => {
      g.cyl(0.075, 0.075, 0.012, 0.045, -0.006, 0, CHROME, shiny(1, { rz: Math.PI / 2 }), 12);
      for (const s of [-1, 1]) {
        g.box(0.015, CRANK_R, 0.02, s * 0.065, s > 0 ? 0 : -CRANK_R, 0, CHROME, shiny(1));
        g.box(0.08, 0.02, 0.05, s * 0.11, s * CRANK_R - 0.01, 0, DARK);
      }
    },
    'fahrrad/radler': (g) => {
      // Oberkörper leicht vorgebeugt, Arme zum Lenker
      g.cyl(0.13, 0.17, 0.4, 0, 0.0, 0.04, 0xe0a030, { rx: 0.28 }, 9);
      g.ball(0.13, 0, 0.4, 0.1, 0xe0a030, { sy: 0.6 }, 7);
      for (const s of [-1, 1]) rod(g, [s * 0.15, 0.36, 0.1], [s * 0.21, 0.13, 0.32], 0.045, 0xe0a030);
      head(g, 0, 0.42, 0.12, 0xb5342f);
      // Der Schal weht hinterher
      rim(g, 0.13, 0.045, 0, 0.42, 0.1, 0x3f7a58, { rx: Math.PI / 2 });
      for (let i = 0; i < 3; i++) g.box(0.09 - i * 0.008, 0.025, 0.17, 0.06, 0.4 + i * 0.035, -0.09 - i * 0.15, i % 2 ? 0xf0e3c6 : 0x3f7a58, { rx: 0.22 });
    },
    'bein/ober': (g) => rod(g, [0, 0, 0], [0, -0.26, 0], 0.052, 0x3a4a6a),
    'bein/unter': (g) => {
      rod(g, [0, 0, 0], [0, -0.24, 0], 0.042, 0x3a4a6a);
      soft(g, 0.08, 0.06, 0.17, 0, -0.28, 0.035, 0x3a241a, {}, 0.02);
    },
  },
  far: (g) => {
    for (const e of [1, -1]) rim(g, BR - 0.02, 0.03, 0, BR, e * AXLE * 1.3, 0x1d1e22, { ry: Math.PI / 2 });
    rod(g, [0, 0.6, 0.3], [0, 0.6, -0.15], 0.03, 0xc0302a);
    g.cyl(0.12, 0.17, 0.42, 0, 0.66, -0.08, 0xe0a030, { rx: 0.28 }, 7);
    g.ball(0.17, 0, 1.24, 0.02, 0xb5342f, {}, 6);
    g.box(0.28, 0.2, 0.3, 0, 0.58, -0.42, 0x3f74b5);
    for (const s of [-1, 1]) rod(g, [s * 0.1, 0.66, -0.12], [s * 0.1, 0.25, 0.08], 0.05, 0x3a4a6a);
  },
  show: (r) => {
    const Z = AXLE * r.len, a = r.way / BR, c = a * 0.42;
    // Steht das Rad, lehnt es ein wenig
    const lean = r.v < 0.05 ? 0.07 : -r.steer * 0.3;
    r.put('fahrrad/rahmen', r.body, 0, 0, 0, 0, 0, lean);
    r.put('fahrrad/lenker', r.body, -Math.sin(lean) * 0.62, 0.62, 0.28, 0, r.steer, lean);
    r.put('fahrrad/rad', r.body, 0, BR, -Z, a);
    r.put('fahrrad/rad', r.body, Math.sin(r.steer) * (Z - 0.28), BR, 0.28 + Math.cos(r.steer) * (Z - 0.28), a, r.steer);
    r.put('fahrrad/kurbel', r.body, 0, HUB, 0, c);
    if (r.level > 0 && r.v < 0.05) return;
    r.put('fahrrad/radler', r.body, -Math.sin(lean) * 0.66, 0.66, -0.15, 0, 0, lean);
    for (const s of [-1, 1]) {
      // Zwei Knochen von der Hüfte zum Pedal
      const px = HUB + Math.cos(c) * s * CRANK_R + 0.05, pz = Math.sin(c) * s * CRANK_R - 0.02;
      const hy = 0.68, hz = -0.14, dy = px - hy, dz = pz - hz, d = Math.min(0.495, Math.hypot(dy, dz)), dir = Math.atan2(dz, -dy);
      const bend = Math.acos((0.26 ** 2 + d * d - 0.24 ** 2) / (2 * 0.26 * d)), t = -(dir + bend);
      const ky = hy - Math.cos(t) * 0.26, kz = hz - Math.sin(t) * 0.26;
      r.put('bein/ober', r.body, s * 0.1, hy, hz, t);
      r.put('bein/unter', r.body, s * 0.1, ky, kz, -Math.atan2(pz - kz, ky - px));
    }
  },
  pools: [],
};

/* -------------------------------------------------------------- Pferdeschlitten */
const HORSE_Z = 0.98, HORSE_Y = 0.74;
const sleigh: Look = {
  parts: {
    'schlitten/kasten': (g) => {
      const R = 0xa82e2a, o = shiny(0.45);
      for (const s of [-1, 1]) {
        // Kufe mit Schnecke
        rod(g, [s * 0.44, 0.035, -1.8], [s * 0.44, 0.035, -0.3], 0.03, BRASS, shiny(1));
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * 4.4, b = ((i + 1) / 9) * 4.4, r = (t: number) => 0.3 - t * 0.045;
          const p = (t: number) => [s * 0.44, 0.335 - Math.cos(t) * r(t), -0.3 + Math.sin(t) * r(t)];
          rod(g, p(a), p(b), 0.026, BRASS, shiny(1));
        }
        for (const z of [-1.6, -1.0, -0.45]) rod(g, [s * 0.44, 0.04, z], [s * 0.38, 0.36, z], 0.022, BRASS, shiny(1));
        rod(g, [s * 0.36, 0.42, -0.35], [s * 0.3, 0.72, 1.35], 0.022, 0x6a4426);
        rod(g, [s * 0.46, 0.92, -1.5], [s * 0.46, 0.68, -0.4], 0.018, BRASS, shiny(1));
      }
      // Schale mit geschwungener Rücklehne
      profile(g, [[-1.72, 0.36], [-0.34, 0.36], [-0.16, 0.5], [-0.06, 0.8], [-0.14, 0.82], [-0.26, 0.62], [-0.44, 0.5], [-1.2, 0.5], [-1.34, 0.54], [-1.66, 0.5]], 0.92, R, o, 0.02);
      for (const s of [-1, 1]) profile(g, [[-1.76, 0.38], [-0.4, 0.38], [-0.3, 0.6], [-0.9, 0.66], [-1.3, 0.8], [-1.7, 1.22], [-1.86, 1.24], [-1.8, 0.8]], 0.045, R, o, 0.01, s * 0.46);
      g.box(0.9, 0.7, 0.06, 0, 0.5, -1.72, R, { ...o, rx: -0.12 });
      soft(g, 0.84, 0.16, 0.42, 0, 0.5, -1.44, 0x3f6b54, {}, 0.05);
      soft(g, 0.84, 0.46, 0.1, 0, 0.66, -1.65, 0x3f6b54, {}, 0.04);
      soft(g, 0.84, 0.16, 0.26, 0, 0.5, -0.66, 0x3f6b54, {}, 0.05);
      // Decke über den Knien, Laternen, Goldranken
      soft(g, 0.8, 0.1, 0.46, 0, 0.7, -1.16, 0xd8b04a, {}, 0.05);
      for (let i = 0; i < 3; i++) g.box(0.81, 0.105, 0.04, 0, 0.698, -1.3 + i * 0.13, 0xb5342f);
      for (const s of [-1, 1]) {
        rod(g, [s * 0.48, 0.6, -0.36], [s * 0.52, 0.95, -0.34], 0.012, BRASS, shiny(1));
        g.cyl(0.05, 0.04, 0.12, s * 0.52, 0.93, -0.34, 0xffb347, bulb(2.6), 8);
        g.cone(0.07, 0.06, s * 0.52, 1.05, -0.34, BRASS, shiny(1), 8);
        text(g, 'NORDSTERN', s * 0.49, 0.5, -1.0, 0.09, (s * Math.PI) / 2, BRASS, shiny(0.8));
      }
    },
    'schlitten/pferd': (g) => {
      // Ursprung in der Körpermitte
      const B = 0x8a5230;
      g.ball(0.24, 0, 0, -0.26, B, { sz: 1.1, sy: 1.06 }, 11);
      g.ball(0.225, 0, 0.0, 0.26, B, { sz: 1.1, sy: 1.08 }, 11);
      g.cyl(0.22, 0.235, 0.52, 0, -0.26, 0, B, { rx: Math.PI / 2 }, 12);
      // Schabracke, Geschirr, Schellen
      soft(g, 0.49, 0.32, 0.44, 0, -0.04, -0.04, 0xb5342f, {}, 0.12);
      for (const s of [-1, 1]) g.box(0.012, 0.03, 0.42, s * 0.247, -0.02, -0.04, BRASS, shiny(0.8));
      rim(g, 0.25, 0.04, 0, 0.03, 0.36, 0x4a2f20, { rx: -0.25 });
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.1 + (i / 6) * 0.8);
        pearl(g, 0.03, Math.cos(a) * 0.28, 0.03 + Math.sin(a) * 0.28, 0.33 - Math.sin(a) * 0.05, BRASS, shiny(1));
      }
      // Schweif
      for (let i = 0; i < 4; i++) g.ball(0.075 - i * 0.008, 0, 0.1 - i * 0.12, -0.52 - Math.sin(i * 0.9) * 0.07, 0xe0c48a, { sy: 1.4 }, 6);
    },
    'schlitten/kopf': (g) => {
      const B = 0x8a5230, M = 0xe0c48a;
      rod(g, [0, -0.08, -0.06], [0, 0.34, 0.16], 0.12, B);
      g.ball(0.125, 0, 0.36, 0.18, B, { sy: 1.05 }, 9);
      g.cyl(0.07, 0.105, 0.28, 0, 0.19, 0.31, B, { rx: 2.15 }, 9);
      g.ball(0.085, 0, 0.23, 0.41, 0xb98a66, { sz: 0.9 }, 8);
      for (const s of [-1, 1]) {
        g.cone(0.035, 0.13, s * 0.065, 0.44, 0.13, B, { rz: -s * 0.2 }, 6);
        pearl(g, 0.022, s * 0.105, 0.37, 0.25, 0x1b1512);
        pearl(g, 0.012, s * 0.04, 0.23, 0.485, 0x4a2f20);
        rod(g, [s * 0.09, 0.24, 0.4], [s * 0.115, 0.42, 0.18], 0.01, 0x4a2f20);
      }
      for (let i = 0; i < 6; i++) pearl(g, 0.06, 0, 0.5 - i * 0.09, 0.12 - i * 0.05, M, { sx: 0.6 });
      pearl(g, 0.05, 0, 0.47, 0.25, M);
      // Federbusch
      g.cone(0.045, 0.2, 0, 0.5, 0.17, 0xb5342f, {}, 6);
      pearl(g, 0.05, 0, 0.7, 0.17, 0xb5342f, { sy: 1.4 });
    },
    'schlitten/bein': (g) => {
      rod(g, [0, 0.06, 0], [0, -0.26, 0], 0.062, 0x8a5230);
    },
    'schlitten/fessel': (g) => {
      rod(g, [0, 0, 0], [0, -0.24, 0], 0.044, 0x8a5230);
      pearl(g, 0.058, 0, -0.24, 0, 0xf0e3c6);
      g.cyl(0.05, 0.062, 0.07, 0, -0.33, 0.01, 0x2a2220, {}, 7);
    },
  },
  far: (g) => {
    g.box(0.92, 0.4, 1.5, 0, 0.36, -1.1, 0xa82e2a);
    g.box(0.9, 0.7, 0.1, 0, 0.5, -1.74, 0xa82e2a);
    for (const s of [-1, 1]) g.box(0.05, 0.05, 1.9, s * 0.44, 0.02, -1, BRASS);
    g.box(0.44, 0.46, 0.96, 0, 0.5, HORSE_Z, 0x8a5230);
    rod(g, [0, 0.8, HORSE_Z + 0.4], [0, 1.2, HORSE_Z + 0.65], 0.12, 0x8a5230);
    g.box(0.17, 0.17, 0.36, 0, 1.12, HORSE_Z + 0.76, 0x8a5230);
    for (const s of [-1, 1]) for (const z of [-0.32, 0.34]) g.box(0.09, 0.52, 0.09, s * 0.14, 0, HORSE_Z + z, 0x8a5230);
    for (const [z, c] of [[-0.66, 0x3a4a6a], [-1.44, 0xc7788a]] as const) g.cyl(0.13, 0.2, 0.6, 0, 0.6, z, c, {}, 7);
  },
  show: (r) => {
    r.put('schlitten/kasten', r.body);
    // Trab: diagonale Beinpaare, ein Doppelschritt auf 1,15 Weg
    const f = (r.way / 1.15) * Math.PI * 2, go = Math.min(1, r.v * 1.5), y = HORSE_Y + Math.abs(Math.sin(f)) * 0.035 * go;
    r.put('schlitten/pferd', r.body, 0, y, HORSE_Z, 0, r.steer * 0.4);
    const nod = go > 0.1 ? Math.sin(f * 2) * 0.06 : Math.max(0, Math.sin(r.time * 0.35)) * 0.9;
    r.put('schlitten/kopf', r.body, Math.sin(r.steer * 0.4) * 0.4, y + 0.14, HORSE_Z + 0.42, nod, r.steer * 0.7);
    for (const [i, [x, z]] of ([[-0.14, 0.34], [0.14, 0.34], [-0.14, -0.32], [0.14, -0.32]] as const).entries()) {
      const p = f + (i === 0 || i === 3 ? 0 : Math.PI), a = Math.sin(p) * 0.5 * go, k = Math.max(0, Math.cos(p)) * 0.9 * go;
      const t = -a, hip = y - 0.13;
      r.put('schlitten/bein', r.body, x, hip, HORSE_Z + z, t);
      r.put('schlitten/fessel', r.body, x, hip - Math.cos(t) * 0.25, HORSE_Z + z - Math.sin(t) * 0.25, t + k);
    }
    if (r.folk) {
      r.put('kutscher', r.body, 0, 0.66, -0.68, 0, Math.sin(r.time * 0.4) * 0.15);
      r.put('insasse/2', r.body, 0.2, 0.62, -1.42, 0, -0.3);
      r.put('insasse/3', r.body, -0.2, 0.6, -1.42, 0, 0.3 + Math.sin(r.time * 0.5) * 0.3, 0, 0.85);
      if (r.tick(1.3)) r.puff(0, y + 0.36, HORSE_Z + 0.95, 0.06, 1, 0.8, 0.25, 0.4);
    }
  },
  pools: [{ z: -0.3, r: 3, power: 0.5, kind: 'warm' }],
};

/* ------------------------------------------------------------------- Personal */
const CREW: Record<string, Draw> = {
  botin: (g) => sitter(g, 0, 0, 0, 0x2f5f8a, 0xb8443a, 'schirm'),
  bote: (g) => sitter(g, 0, 0, 0, 0x2f5f8a, 0x2f6b4a, 'schirm'),
  räumfahrer: (g) => {
    sitter(g, 0, 0, 0, 0xe8892a, 0x3f6fa8);
    g.box(0.41, 0.05, 0.41, 0, 0.14, 0, 0xf0ede0);
  },
  volta: (g) => {
    sitter(g, 0, 0, 0, 0xf0c437, 0x6a3a22, 'haar');
    g.ball(0.185, 0, 0.66, -0.01, 0xf4f1ea, { sy: 0.75 }, 9);
  },
  feuerwehrmann: (g) => {
    sitter(g, 0, 0, 0, 0x2a2c34, 0xc0302a, 'haar');
    g.ball(0.19, 0, 0.67, -0.01, 0xc0302a, shiny(0.5, { sy: 0.75 }), 9);
    g.cyl(0.22, 0.24, 0.02, 0, 0.63, -0.02, 0xc0302a, shiny(0.5), 12);
    g.box(0.4, 0.04, 0.4, 0, 0.13, 0, 0xf0e07a);
  },
  müllmann: (g) => sitter(g, 0, 0, 0, 0xe8752a, 0x4a7a52),
  'müllmann/steher': (g) => stander(g, 0, 0, 0, 0xe8752a, 0x3f74b5, 'mütze', 0, 0.3),
  bäuerin: (g) => {
    sitter(g, 0, 0, 0, 0x4a7a52, 0xc23a35);
    g.box(0.36, 0.1, 0.36, 0, 0.4, 0, 0xf0c437);
  },
  // Rosa fährt rechtsherum, ihr Bruder Linus linksherum.
  busfahrerin: (g) => {
    sitter(g, 0, 0, 0, 0x2a4a7a, 0x2a4a7a, 'schirm');
    g.box(0.36, 0.09, 0.36, 0, 0.4, 0, 0xc23a35);
  },
  busfahrer: (g) => {
    sitter(g, 0, 0, 0, 0x2a4a7a, 0x2a4a7a, 'schirm');
    g.box(0.36, 0.09, 0.36, 0, 0.4, 0, 0xf0c437);
  },
  schipper: (g) => {
    sitter(g, 0, 0, 0, 0x2f6fa3, 0xf0c437);
    g.box(0.41, 0.05, 0.41, 0, 0.14, 0, 0xf0ede0);
  },
  kutscher: (g) => {
    sitter(g, 0, 0, 0, 0x3a4a6a, 0x22242a, 'hut');
    g.cyl(0.13, 0.15, 0.2, 0, 0.7, 0, 0x22242a, {}, 10);
    for (const s of [-1, 1]) rod(g, [s * 0.15, 0.19, 0.2], [s * 0.22, 0.24, 1.9], 0.008, 0x4a2f20);
  },
  ...Object.fromEntries(([[0x2f6fa3, 0xe0b04a, 'mütze'], [0x7a4a3a, 0x5a4a3c, 'schirm'], [0xc7788a, 0xf0e3c6, 'mütze'], [0x4a8a5a, 0xb5342f, 'mütze'], [0x8a6aa2, 0x9a9188, 'haar']] as const).map(([c, h, s], i) => [`insasse/${i}`, ((g) => sitter(g, 0, 0, 0, c, h, s)) as Draw])),
};
export const ROAD_COMMON: Readonly<Record<string, Draw>> = { ...CAR_PARTS, ...CREW };
/** Fahrzeuge, die trotz gleicher Art ihr eigenes Gesicht haben */
const OWN = {
  'räumer/lawine': plough('räumer/lawine', 'LAWINE', 0x2f74a8, 'schipper'), 'bus/links': bus('bus/links', 0xb5402f, 'LINKSHERUM', 'PB-2', 'busfahrer'),
} as const satisfies Readonly<Record<string, Look>>;
const OWNER: Readonly<Record<string, keyof typeof OWN>> = { 'Winterdienst „Lawine“': 'räumer/lawine', 'Postbus „Linksherum“': 'bus/links' };
export const ROAD: Readonly<Record<Exclude<RoadKind, 'pkw' | 'kombi'> | keyof typeof OWN, Look>> = {
  lieferwagen: van, räumer: plough('räumer', 'FLOCKE', 0xe8892a, 'räumfahrer'), elektro: electric, bus: bus('bus', 0xd9a21f, 'RECHTSHERUM', 'PB-1', 'busfahrerin'), feuerwehr: fireTruck, müllwagen: garbage, traktor: tractor, fahrrad: bike, pferdeschlitten: sleigh, ...OWN,
};
/** Aussehen eines Straßenfahrzeugs, das kein Privatauto ist */
export const roadLook = (name: string, kind: RoadKind): keyof typeof ROAD => OWNER[name] ?? (kind as Exclude<RoadKind, 'pkw' | 'kombi'>);
