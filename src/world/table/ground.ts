/** Bodenart: Farbe und Muster aus der Ferne, Werkstoff für das Nahmuster, Klang des Schritts. Reine Rechnung. */
import { clamp, fbm, noise2, smooth } from '../../core/math.ts';
import { Path } from '../../core/path.ts';
import { ALL_BUILT, boundsOf, edgeDistance, regionAt, regionId, type Built, type RegionId, type RegionKey } from './regions.ts';
import { forestAt } from './forest.ts';
import { relief } from './height.ts';
import { STITCH, YARNS, rowOf, stitch } from './knit.ts';
import { BOGEN, buchrand, glutrand, planrand, wollrand } from './naehte.ts';
import { Nearby, landRoads, ring } from './network.ts';
import { BUBBLE, CREEK, CREEK_HALF, FUGE, GLUE, HALF_HILL, LIGHT_ISLE, OPEN_BOOK, SALT, SANDBAR, SEA, THUMBPRINT, WIRE_WINDOW, boardInset, local } from './shapes.ts';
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

/** Kupfer und Lack der Platine */
export const GOLD = 0xdcae52, BOARD_TONES = [0x12583f, 0x2a7d59] as const;
const C = {
  needle: hex(0x2f3f35), moss: hex(0x46543d), dust: hex(0xd3a869), board: hex(BOARD_TONES[0]), boardLight: hex(BOARD_TONES[1]), gold: hex(GOLD),
  plaster: hex(0xf5f1e9), plasterDeep: hex(0x9fadc4), wire: hex(0x3e3f44), wireLight: hex(0xa7a9a8), salt: hex(0xec93a9), paper: hex(0xcfb27e), page: hex(0xf2e4c2), linen: hex(0xd8c6a2), ink: hex(0x6f6558), ribbon: hex(0x2458a6),
  ash: hex(0x2b2526), soil: hex(0x43352a), lawn: hex(0x5d6b38), slag: hex(0x52403d), clay: hex(0xa04c2b), ember: hex(0xf0641e), rose: hex(0xb4585f), cream: hex(0xeed6b6), wine: hex(0x7d2c39), sage: hex(0x71896f),
  ply: hex(0xbf9458), plyLight: hex(0xd6b076), graph: hex(0xc9dfe8), graphLine: hex(0x5d97b5), pencil: hex(0x45413e), glue: hex(0xf7efc6), news: hex(0xb9b6ab),
  deep: hex(0x0a3947), sea: hex(0x115e6c), shoal: hex(0x4fa9a4), ice: hex(0xc4e4e6), sand: hex(0xdfbc7e), white: hex(0xeef2f8),
};
/** Deckung als Abstand: ein halb an der Kante, voll zwei Einheiten dahinter. Der Shader macht daraus einen scharfen Rand. */
const within = (d: number): number => clamp(0.5 + d / 4);
const YARN_TONES = Object.fromEntries(Object.entries(YARNS).map(([k, v]) => [k, hex(v)])) as Record<keyof typeof YARNS, Tone>;
const hit = { d: 0, path: 0, i: 0 };
const nearCreek = new Nearby([new Path(CREEK)], 6), nearWay = new Nearby([ring, ...landRoads.map((r) => r.path)], 4);
const nearSketch = new Map(Object.entries(drawings).map(([k, l]) => [k as RegionKey, new Nearby(l.map((p) => new Path(p, false, 0.4)), 3)] as const));

/** x, z, Höhe, Abstand zum Nachbarn, grobes Rauschen, gebaute Regionen */
type Paint = (x: number, z: number, h: number, edge: number, n: number, built: Built) => Look;
const built: Record<Exclude<RegionKey, 'stadt'>, Paint> = {
  streichholzwald: (x, z, _h, e, n, all) => {
    const d = forestAt(x, z, all) * smooth(1, 12, e - noise2(x * 0.055, z * 0.055 + 3) * 30 + 5), mill = smooth(34, 8, Math.hypot(x + 246, (z - 12) * 1.3) + (n - 0.5) * 22);
    return mill > d ? { tone: C.dust, cover: mill * 0.85, belag: 'waldboden' } : { tone: mix(C.needle, C.moss, n), cover: d * 0.96, belag: 'waldboden' };
  },
  klemmenau: (x, z, _h, _e, n) => ({ tone: mix(C.board, C.boardLight, n * 0.45), cover: within(boardInset(x, z)), belag: 'platine' }),
  gipsgebirge: (x, z, h, e, n) => {
    // Den genauen Rand des Fensters zieht der Shader. Ringsum steht dafür noch ein Streifen Gips.
    const win = Math.hypot((x - WIRE_WINDOW.x) / WIRE_WINDOW.rx, (z - WIRE_WINDOW.z) / WIRE_WINDOW.rz) + (n - 0.5) * 0.5;
    if (win < 1) return { tone: C.plaster, cover: 1, belag: 'drahtgitter' };
    const s = smooth(1.15, 0.3, Math.hypot(x - SALT.x + 6, (z - SALT.z) * 1.3) / SALT.r + (n - 0.5) * 0.7);
    return { tone: mix(C.plaster, C.salt, s), cover: Math.max(s, smooth(9, 16, h), smooth(1.7, 1.3, win)) * smooth(0, 14, e), belag: 'gips' };
  },
  // Leinen, Buchseiten, Schlacke und Bauplan zeichnet der Shader. Hier steht ihr mittlerer Ton.
  buecherkuppen: (x, z) => {
    const [u, v] = local(OPEN_BOOK, x, z), open = Math.max(Math.abs(u), Math.abs(v)) < 1;
    return { tone: open ? C.page : C.linen, cover: open ? 1 : within(buchrand(x, z)), belag: 'papier' };
  },
  glutwinkel: (x, z, _h, _e, n) => ({ tone: mix(C.ash, C.slag, n), cover: within(glutrand(x, z)), belag: 'schlacke' }),
  wollweiden: (x, z) => {
    // Gestrickt wird im Shader, Masche für Masche nach derselben Strickschrift.
    const c = YARN_TONES[stitch(Math.floor(x / STITCH.w), Math.floor(rowOf(x, z))).yarn];
    let cover = within(wollrand(x, z));
    if (nearCreek.find(x, z, hit) && hit.d < CREEK_HALF + 1) {
      cover = 1;
      if (hit.d < CREEK_HALF) return { tone: C.ice, cover, belag: 'eis' };
    }
    return { tone: c, cover, belag: 'maschen' };
  },
  vorlaeufig: (x, z, _h, _e, n) => {
    const s = (x - HALF_HILL.x) / HALF_HILL.r;
    if (Math.hypot(x - HALF_HILL.x, z - HALF_HILL.z) < HALF_HILL.r) return { tone: s < -0.18 ? C.white : s < 0.3 ? C.news : C.ply, cover: 1, belag: s < -0.18 ? 'gips' : s < 0.3 ? 'papier' : 'drahtgitter' };
    if (Math.hypot((x - GLUE.x) / GLUE.rx, (z - GLUE.z) / GLUE.rz) + (n - 0.5) * 0.3 < 1) return { tone: C.glue, cover: 1, belag: 'leim' };
    // Bögen Millimeterpapier auf der Platte. In den Fugen sieht man das Holz.
    const seam = Math.min(...[...BOGEN.x, 2 * BOGEN.x[1] - BOGEN.x[0]].map((s) => Math.abs(x - s)), ...BOGEN.z.map((s) => Math.abs(z - s))), cover = within(planrand(x, z));
    return seam < FUGE / 2 ? { tone: C.ply, cover, belag: 'sperrholz' } : { tone: C.graph, cover, belag: 'pappe' };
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
