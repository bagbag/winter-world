/** Bodenart: Farbe und Muster aus der Ferne, Werkstoff für das Nahmuster, Klang des Schritts. Reine Rechnung. */
import { clamp, fbm, noise2, smooth } from '../../core/math.ts';
import { Path } from '../../core/path.ts';
import { ALL_BUILT, boundsOf, edgeDistance, regionAt, regionId, type Built, type RegionId, type RegionKey } from './regions.ts';
import { forestAt } from './forest.ts';
import { relief } from './height.ts';
import { Nearby, landRoads, ring } from './network.ts';
import { traces } from './places.ts';
import { BOARD, BUBBLE, CREEK, FURNACE, GLUE, HALF_HILL, LIGHT_ISLE, OPEN_BOOK, RIBBON, SALT, SANDBAR, SEA, THUMBPRINT, WIRE_WINDOW, books, local } from './shapes.ts';
import { drawings } from './raw.ts';

/** Werkstoff an der Oberfläche; danach wählt der Shader sein Nahmuster. */
export type Belag = 'schnee' | 'waldboden' | 'platine' | 'gips' | 'drahtgitter' | 'papier' | 'einband' | 'schlacke' | 'maschen' | 'pappe' | 'leim' | 'harz' | 'eis' | 'sand' | 'sperrholz';
/** Klang eines Schritts */
export type Tritt = 'schnee' | 'eis' | 'holz' | 'papier' | 'stein' | 'stoff' | 'sand' | 'blech';
const TRITT: Record<Belag, Tritt> = { schnee: 'schnee', waldboden: 'holz', platine: 'blech', gips: 'stein', drahtgitter: 'blech', papier: 'papier', einband: 'papier', schlacke: 'stein', maschen: 'stoff', pappe: 'papier', leim: 'eis', harz: 'eis', eis: 'eis', sand: 'sand', sperrholz: 'holz' };
export type Bodenart = {
  readonly region: RegionId; readonly belag: Belag; readonly tritt: Tritt;
  /** Farbe wie am Bildschirm (sRGB, 0…1) */
  readonly r: number; readonly g: number; readonly b: number;
  /** Deckung über dem gemeinsamen Schnee: 0 nur Schnee, 1 nur eigene Farbe */
  readonly cover: number;
};
type Tone = readonly [number, number, number];
type Look = { readonly tone: Tone; readonly cover: number; readonly belag: Belag };
const hex = (h: number): Tone => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix = (a: Tone, b: Tone, t: number): Tone => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const times = (a: Tone, k: number): Tone => [a[0] * k, a[1] * k, a[2] * k];
const fract = (v: number): number => v - Math.floor(v);
/** Abstand zur Mitte des nächsten Feldes, wenn sich Linien alle `step` wiederholen */
const every = (v: number, step: number): number => (fract(v / step) - 0.5) * step;
/** Strich mit halber Breite w um 0, Rand etwa einen Kartenpunkt weich */
const stroke = (d: number, w: number): number => smooth(w + 0.35, Math.max(0, w - 0.35), Math.abs(d));

const C = {
  needle: hex(0x2f3f35), moss: hex(0x46543d), dust: hex(0xd3a869), board: hex(0x12583f), boardLight: hex(0x2a7d59), gold: hex(0xdcae52),
  plaster: hex(0xf5f1e9), plasterDeep: hex(0x9fadc4), wire: hex(0x3e3f44), wireLight: hex(0xa7a9a8), salt: hex(0xec93a9), paper: hex(0xcfb27e), page: hex(0xf2e4c2), ink: hex(0x6f6558), ribbon: hex(0x2458a6),
  ash: hex(0x2b2526), soil: hex(0x43352a), lawn: hex(0x5d6b38), slag: hex(0x52403d), clay: hex(0xa04c2b), ember: hex(0xf0641e), rose: hex(0xb4585f), cream: hex(0xeed6b6), wine: hex(0x7d2c39), sage: hex(0x71896f),
  ply: hex(0xbf9458), plyLight: hex(0xd6b076), graph: hex(0xc9dfe8), graphLine: hex(0x5d97b5), pencil: hex(0x45413e), glue: hex(0xf7efc6), news: hex(0xb9b6ab),
  deep: hex(0x0a3947), sea: hex(0x115e6c), shoal: hex(0x4fa9a4), ice: hex(0xc4e4e6), sand: hex(0xdfbc7e), white: hex(0xeef2f8),
};
const hit = { d: 0, path: 0, i: 0 };
const nearTrace = new Nearby(traces.map((t) => new Path(t)), 10), nearRibbon = new Nearby([new Path(RIBBON)], 6), nearCreek = new Nearby([new Path(CREEK)], 6), nearWay = new Nearby([ring, ...landRoads.map((r) => r.path)], 4);
const nearSketch = new Map(Object.entries(drawings).map(([k, l]) => [k as RegionKey, new Nearby(l.map((p) => new Path(p, false, 0.4)), 3)] as const));
const mesh = (x: number, z: number, step: number, w: number): number => Math.max(stroke(every(x + z, step), w), stroke(every(x - z, step), w));

/** x, z, Höhe, Abstand zum Nachbarn, grobes Rauschen, gebaute Regionen */
type Paint = (x: number, z: number, h: number, edge: number, n: number, built: Built) => Look;
const built: Record<Exclude<RegionKey, 'stadt'>, Paint> = {
  streichholzwald: (x, z, _h, e, n, all) => {
    const d = forestAt(x, z, all) * smooth(1, 12, e - noise2(x * 0.055, z * 0.055 + 3) * 30 + 5), mill = smooth(34, 8, Math.hypot(x + 246, (z - 12) * 1.3) + (n - 0.5) * 22);
    return mill > d ? { tone: C.dust, cover: mill * 0.85, belag: 'waldboden' } : { tone: mix(C.needle, C.moss, n), cover: d * 0.96, belag: 'waldboden' };
  },
  klemmenau: (x, z, _h, _e, n) => {
    const [u, v] = local(BOARD, x, z), q = Math.hypot(Math.max(Math.abs(u) - 0.94, 0) * (BOARD.w / 2), Math.max(Math.abs(v) - 0.88, 0) * (BOARD.d / 2));
    if (q > 7.4) return { tone: C.board, cover: 0, belag: 'schnee' };
    let t = mix(C.board, C.boardLight, n * 0.45);
    // Reihen kleiner Lötaugen
    if (noise2(Math.floor(x / 42) * 3.1, Math.floor(z / 28) * 5.7) > 0.62) t = mix(t, C.gold, smooth(1.5, 0.9, Math.hypot(every(x, 7), every(z, 7))));
    if (nearTrace.find(x, z, hit)) {
      if (hit.d < 7.6) t = mix(C.board, C.boardLight, n * 0.45);
      for (const o of [0, 3, 6]) t = mix(t, C.gold, stroke(hit.d - o, 0.8));
    }
    t = mix(t, C.gold, stroke(q - 5.4, 0.9));
    return { tone: t, cover: 1 - 0.9 * smooth(0.62, 0.74, n + 0.09 * noise2(x * 0.2, z * 0.2)), belag: 'platine' };
  },
  gipsgebirge: (x, z, h, e, n) => {
    if (Math.hypot((x - WIRE_WINDOW.x) / WIRE_WINDOW.rx, (z - WIRE_WINDOW.z) / WIRE_WINDOW.rz) + (n - 0.5) * 0.5 < 1) return { tone: mix(C.wire, C.wireLight, mesh(x, z, 4.4, 0.45)), cover: 1, belag: 'drahtgitter' };
    const s = smooth(1.15, 0.3, Math.hypot(x - SALT.x + 6, (z - SALT.z) * 1.3) / SALT.r + (n - 0.5) * 0.7);
    // Spachtelzüge und Trockenrisse
    const trowel = noise2(x * 0.09 + z * 0.05, z * 0.42 - x * 0.2), crack = smooth(0.022, 0.006, Math.abs(noise2(x * 0.07 + 3, z * 0.07) - 0.5)) * smooth(10, 18, h);
    const t = mix(mix(C.plaster, C.plasterDeep, smooth(0.5, 0.95, trowel) * 0.6 * smooth(10, 18, h)), times(C.plasterDeep, 0.55), crack);
    return { tone: mix(t, C.salt, s), cover: Math.max(s, smooth(9, 16, h)) * smooth(0, 14, e), belag: 'gips' };
  },
  buecherkuppen: (x, z, _h, e, n) => {
    let top: (typeof books)[number] | undefined, at: readonly [number, number] = [0, 0];
    for (const b of books) {
      const q = local(b, x, z);
      if (Math.max(Math.abs(q[0]), Math.abs(q[1])) <= 1 && b.y1 > (top?.y1 ?? 0)) top = b, at = q;
    }
    if (top) {
      const rim = Math.min((1 - Math.abs(at[0])) * top.w, (1 - Math.abs(at[1])) * top.d) / 2;
      return { tone: mix(times(hex(top.color), 0.92 + n * 0.2), C.gold, stroke(rim - 2.6, 0.5) * 0.85), cover: 1, belag: 'einband' };
    }
    const [u, v] = local(OPEN_BOOK, x, z), q = Math.max(Math.abs(u), Math.abs(v)), row = (v * OPEN_BOOK.d) / 2;
    let t: Tone = times(mix(C.paper, C.page, n * 0.6), 0.95), cover = smooth(8, 24, e + (n - 0.5) * 30) * 0.86;
    if (q < 1) {
      const text = smooth(0.1, 0.14, Math.abs(u)) * smooth(0.92, 0.88, Math.abs(u)) * smooth(0.9, 0.84, Math.abs(v)), word = noise2(u * 14, Math.floor(row / 3.4) * 7.3);
      t = times(mix(C.page, C.ink, stroke(every(row, 3.4), 0.55) * text * smooth(0.24, 0.3, word) * 0.85), 1 - 0.45 * smooth(0.035, 0, Math.abs(u))), cover = 1;
    }
    if (nearRibbon.find(x, z, hit)) {
      const r = smooth(3.6, 3, hit.d);
      t = mix(t, mix(C.ribbon, C.ice, 0.35 * smooth(0.55, 0.8, noise2(x * 0.3, z * 0.3))), r), cover = Math.max(cover, r);
    }
    return { tone: t, cover, belag: 'papier' };
  },
  glutwinkel: (x, z, _h, e, n) => {
    const d = Math.hypot(x - FURNACE.x, z - FURNACE.z), crack = smooth(0.045, 0.012, Math.abs(noise2(x * 0.085 + 5, z * 0.085) - 0.5)) + smooth(0.03, 0.008, Math.abs(noise2(x * 0.16, z * 0.16 + 9) - 0.5)) * 0.7;
    // Gebrannter Ton tritt in runden Inseln zutage. Harte Kanten sähen von fern wie ein grobes Raster aus.
    const clay = noise2(x * 0.075 + 3, z * 0.09) + (noise2(x * 0.3, z * 0.3) - 0.5) * 0.16;
    const t = mix(mix(C.ash, C.slag, smooth(0.35, 0.7, n)), C.clay, smooth(0.6, 0.74, clay) * 0.75);
    // Rund um den Ofen ist der Boden getaut: feuchte Erde, darauf Moos. Dort glimmt keine Ritze.
    const thaw = smooth(30, 23, d + (n - 0.5) * 12), moss = smooth(0.36, 0.52, noise2(x * 0.21 + 11, z * 0.21));
    const warm = mix(mix(t, C.ember, clamp(crack) * smooth(76, 24, d) * (1 - thaw)), mix(C.soil, C.lawn, moss), thaw);
    return { tone: warm, cover: smooth(5, 20, e + (n - 0.5) * 34), belag: 'schlacke' };
  },
  wollweiden: (x, z, _h, e, n) => {
    const t = (z * 0.94 + x * 0.34 + noise2(x * 0.014 + 2, z * 0.014) * 46) / 21, i = Math.floor(t), f = t - i, k = ((i % 5) + 5) % 5;
    let c: Tone = [C.rose, C.cream, C.rose, C.wine, C.cream][k]!;
    // Norwegermuster in den hellen Bändern
    if (k === 1 || k === 4) {
      const q = Math.abs(every(x, 12)) / 6 + Math.abs(f - 0.5) * 2.4;
      c = mix(c, k === 1 ? C.wine : C.sage, smooth(0.8, 0.74, q) * smooth(0.3, 0.36, q));
      c = mix(c, C.wine, Math.max(stroke((f - 0.07) * 21, 0.6), stroke((f - 0.93) * 21, 0.6)));
    }
    // Maschen: V-förmige Schlingen in Reihen
    const loop = Math.abs(every(z + Math.abs(every(x, 2.6)) * 1.1, 2.6)) / 1.3;
    c = times(c, 0.84 + 0.22 * smooth(0.95, 0.35, loop));
    let cover = smooth(5, 17, e + (n - 0.5) * 24) * (1 - 0.8 * smooth(0.66, 0.78, n));
    if (nearCreek.find(x, z, hit)) {
      const r = smooth(3.2, 2.2, hit.d);
      c = mix(c, C.ice, r), cover = Math.max(cover, r);
      if (r > 0.5) return { tone: c, cover, belag: 'eis' };
    }
    return { tone: c, cover, belag: 'maschen' };
  },
  vorlaeufig: (x, z, _h, e, n) => {
    const hill = Math.hypot(x - HALF_HILL.x, z - HALF_HILL.z);
    if (hill < HALF_HILL.r) {
      // Der erste Hügel: links schon verputzt, in der Mitte Zeitung, rechts noch Draht
      const s = (x - HALF_HILL.x) / HALF_HILL.r + (n - 0.5) * 0.7;
      if (s < -0.15) return { tone: C.white, cover: 0.3, belag: 'gips' };
      return s < 0.3 ? { tone: times(C.news, 0.8 + 0.3 * noise2(x * 0.7, z * 0.3)), cover: 1, belag: 'papier' } : { tone: mix(times(C.ply, 0.7), C.wireLight, mesh(x, z, 4, 0.4)), cover: 1, belag: 'drahtgitter' };
    }
    const glue = Math.hypot((x - GLUE.x) / GLUE.rx, (z - GLUE.z) / GLUE.rz) + (n - 0.5) * 0.3;
    if (glue < 1) return { tone: mix(C.glue, C.white, smooth(1, 0.7, glue)), cover: 1, belag: 'leim' };
    // Aufgeklebte Bögen Millimeterpapier auf der Platte
    const sx = Math.floor((x - 199) / 61), sz = Math.floor((z - 84) / 51), px = x - 199 - sx * 61, pz = z - 84 - sz * 51, cover = smooth(4, 13, e + (n - 0.5) * 18);
    if (px < 2.5 || pz < 2.5) return { tone: plywood(x, z, false), cover, belag: 'sperrholz' };
    return { tone: mix(C.graph, C.graphLine, Math.max(stroke(every(px, 5), 0.12) * 0.55, stroke(every(px, 20), 0.45), stroke(every(pz, 5), 0.12) * 0.55, stroke(every(pz, 20), 0.45))), cover, belag: 'pappe' };
  },
  harzmeer: (x, z, h, _e, n) => {
    if (h > SEA.level + 0.02) {
      const isle = Math.min(Math.hypot((x - SANDBAR.x) / SANDBAR.rx, (z - SANDBAR.z) / SANDBAR.rz), Math.hypot(x - LIGHT_ISLE.x, z - LIGHT_ISLE.z) / LIGHT_ISLE.r);
      return { tone: C.sand, cover: isle < 1.6 ? 0.85 : 0.6 * smooth(1.8, 0.6, h - SEA.level), belag: 'sand' };
    }
    // Von oben zählt die Tiefe: dunkel in der Mitte, hell und vereist am Ufer.
    const far = smooth(1.1, 0.15, SEA.level - h);
    let t = mix(mix(mix(C.deep, C.sea, smooth(0.3, 0.7, n)), C.shoal, far), C.ice, smooth(0.6, 1, far) * 0.9);
    const p = Math.hypot(x - THUMBPRINT.x, (z - THUMBPRINT.z) * 1.35);
    t = mix(t, C.shoal, smooth(0.25, 0.7, Math.sin(p * 1.5 + noise2(x * 0.06, z * 0.06) * 7)) * 0.6 * smooth(THUMBPRINT.r, THUMBPRINT.r * 0.7, p));
    const b = Math.hypot(x - BUBBLE.x, z - BUBBLE.z);
    t = mix(t, C.ice, stroke(b - BUBBLE.r, 0.7) * 0.8 + 0.25 * smooth(BUBBLE.r, 0, b));
    // Eisschollen vor dem Tischrand
    const floe = smooth(0.6, 0.64, noise2(x * 0.09, z * 0.12 + 40) - 0.75 + 0.95 * smooth(30, 3, 240 - z) + 0.5 * smooth(0.95, 0.5, SEA.level - h));
    return { tone: mix(t, C.ice, floe), cover: 1, belag: floe > 0.5 ? 'eis' : 'harz' };
  },
};

function plywood(x: number, z: number, turned: boolean): Tone {
  const u = turned ? z : x, v = turned ? x : z, wave = noise2(u * 0.012, v * 0.05) * 9;
  const grain = noise2(u * 0.02 + 3, v * 0.8 + wave), broad = noise2(u * 0.01, v * 0.12 + wave * 0.3), knot = noise2(u * 0.05 + 30, v * 0.09);
  return times(mix(C.ply, C.plyLight, broad * 0.75 + grain * 0.25), 0.95 + 0.08 * grain - 0.16 * smooth(0.9, 0.97, knot));
}
const TURNED: ReadonlySet<RegionKey> = new Set<RegionKey>(['buecherkuppen', 'klemmenau', 'harzmeer']);
/** Rohe Platte: Holz, Höhenlinien der künftigen Landschaft, vorgezeichnete Wege, eine Skizze des Wahrzeichens. */
function raw(key: Exclude<RegionKey, 'stadt'>, x: number, z: number): Look {
  const b = boundsOf(key), shape = relief[key], turned = TURNED.has(key);
  const wood = times(plywood(x, z, turned), 1 - 0.4 * stroke(every((turned ? z - b.z0 : x - b.x0) + 42, 84), 0.2));
  const h = shape(x, z), steep = Math.hypot(shape(x + 0.8, z) - h, shape(x, z + 0.8) - h) / 0.8, step = key === 'harzmeer' ? 0.8 : key === 'gipsgebirge' ? 8 : 4;
  let dark = steep > 0.02 ? 0.4 * stroke(every(h, step) / Math.max(steep, 0.05), 0.2) : 0;
  if (nearWay.find(x, z, hit)) dark = Math.max(dark, 0.8 * stroke(hit.d - (hit.path ? 2.4 : 1.7), 0.28));
  if (nearSketch.get(key)?.find(x, z, hit)) dark = Math.max(dark, 0.95 * stroke(hit.d, 0.55));
  return { tone: mix(wood, C.pencil, dark), cover: 1, belag: 'sperrholz' };
}

/** `h` ist die Geländehöhe an dieser Stelle, am Meeresgrund also unter dem Wasser; beschrieben wird, was man von oben sieht. */
export function groundAt(x: number, z: number, h: number, all: Built = ALL_BUILT): Bodenart {
  const key = regionAt(x, z), region = regionId(key);
  if (key === 'stadt') return { region, belag: 'schnee', tritt: 'schnee', r: C.white[0], g: C.white[1], b: C.white[2], cover: 0 };
  const l = all.has(key) ? built[key](x, z, h, edgeDistance(boundsOf(key), x, z), fbm(x * 0.028 + 60, z * 0.028 + 17, 3), all) : raw(key, x, z);
  const belag = l.cover < 0.35 ? 'schnee' : l.belag;
  return { region, belag, tritt: TRITT[belag], r: l.tone[0], g: l.tone[1], b: l.tone[2], cover: clamp(l.cover) };
}
