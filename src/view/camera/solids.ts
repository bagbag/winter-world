/** Was der Kamera im Weg steht, aus Lageplan und Bauplänen. Maße wie in buildings.ts, market.ts, nature.ts und workshop-rooms.ts. */
import { pose } from '../../core/path.ts';
import { FLOOR } from '../../sim/workshop.ts';
import type { World } from '../../sim/world.ts';
import {
  HALF_X, HALF_Z, MARKET, PEAK, RUIN, TREE, TWEEZERS, WORKSHOP, heightAt, houses, portals, stalls, trafos, workshopTop, type House, type Rect,
} from '../../world/layout.ts';
import type { Hollow, Solid, Terrain } from './sight.ts';
import { carAt, trainAt } from './subjects.ts';
import type { ViewWall } from './walls.ts';

export type TreeSpot = { readonly x: number; readonly z: number; readonly s: number; readonly kind: number };
/** Vereinfachte Grundfläche mit Oberkante, wie sie Regionen als `Content.blocks` liefern */
export type Block = Rect & { readonly top: number };

const box = (x: number, z: number, w: number, d: number, y0: number, y1: number, ry = 0): Solid => ({ kind: 'quader', x, z, ry, w, d, y0, y1 });
const roof = (x: number, z: number, w: number, d: number, y0: number, h: number, ry = 0): Solid => ({ kind: 'dach', x, z, ry, w, d, y0, y1: y0 + h });
const cone = (x: number, z: number, r0: number, r1: number, y0: number, y1: number): Solid => ({ kind: 'kegel', x, z, r0, r1, y0, y1 });
/** Lokale Lage in einem gedrehten Bau nach außen rechnen */
const from = (x: number, z: number, ry: number) => (lx: number, lz: number): [number, number] => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];

export function houseSolids(h: House): Solid[] {
  const top = h.y + h.floors * (h.role === 'chalet' ? 1.65 : 2) + 0.45;
  const walls = box(h.x, h.z, h.w + 0.16, h.d + 0.16, h.y - 0.2, top, h.ry);
  if (h.role === 'club') return [walls];
  const rise = (h.gable ? h.w : h.d) * (h.role === 'chalet' ? 0.36 : h.style === 'holz' ? 0.5 : 0.62) + 0.17;
  return [walls, h.gable ? roof(h.x, h.z, h.d + 0.7, h.w + 0.7, top, rise, h.ry + Math.PI / 2) : roof(h.x, h.z, h.w + 0.7, h.d + 0.7, top, rise, h.ry)];
}
export function treeSolid(t: TreeSpot): Solid {
  const y = heightAt(t.x, t.z) - 0.05, s = t.s;
  if (t.kind === 2) return cone(t.x, t.z, 0.75 * s, 0.45 * s, y + 1.2 * s, y + 2.5 * s);
  return t.kind === 1 ? cone(t.x, t.z, 0.86 * s, 0.06, y + 0.4 * s, y + 5.1 * s) : cone(t.x, t.z, 1.24 * s, 0.08, y + 0.4 * s, y + 4.1 * s);
}
export const blockSolid = (b: Block): Solid => box(b.x, b.z, b.w, b.d, heightAt(b.x, b.z) - 0.5, b.top, b.ry);

function station(): Solid[] {
  const out: Solid[] = [];
  for (const [x, w, h] of [[-17.9, 5, 3.7], [-12, 6.6, 5.1], [-6.1, 5, 3.7]] as const) out.push(box(x, 41.6, w, 3.8, 0, h), roof(x, 41.6, w + 0.6, 4.4, h, 1.9));
  // Bahnsteigdach mit Banner
  return [...out, box(-12, 45.3, 33, 2.3, 3, 3.28), box(-12, 46.38, 7.6, 0.1, 3.04, 4.2)];
}
function market(): Solid[] {
  const out: Solid[] = [];
  const [tx, tz] = TREE;
  out.push(cone(tx, tz, 2.15, 2.05, 0, 0.45), cone(tx, tz, 2.95, 0.3, 1.3, 10.9), cone(tx, tz, 0.4, 0.4, 0.4, 1.4));
  stalls.forEach((s, i) => {
    const L = from(s.x, s.z, s.ry), D = s.z < 5 ? 1 : -1;
    const put = (lx: number, lz: number, w: number, d: number, y0: number, y1: number) => out.push(box(...L(lx, lz), w, d, y0, y1, s.ry));
    put(0, 0.75, 2.9, 0.7, 0.05, 1.03);
    put(0, -0.9, 2.8, 0.12, 0.05, i === 3 ? 1.15 : 2.13);
    put(-D * 1.38, 0, 0.12, 1.7, 0.05, i === 3 ? 0.95 : 2.13);
    if (i !== 3) put(D * 1.38, 0.42, 0.12, 0.86, 0.05, 2.13);
    put(0, 0, 3.6, 2.8, 2.08, 2.35);
    out.push(roof(s.x, s.z, 3.3, 2.7, 2.35, 0.95, s.ry));
  });
  const { carousel: C, pyramid: P, till: K, crib: B, store: S, treeSale: T } = MARKET;
  out.push(cone(C.x, C.z, 0.46, 0.42, 0.2, 2.4), cone(C.x, C.z, 2.42, 2.4, 2.32, 2.72), cone(C.x, C.z, 2.42, 0.1, 2.72, 3.75));
  out.push(cone(P.x, P.z, P.r, 0.2, 0, 4.4), cone(K.x, K.z, 0.42, 0.4, 0, 2), cone(K.x, K.z, 0.66, 0.05, 2, 2.4));
  out.push(box(B.x, B.z, B.w, B.d, 0, 1.6), box(S.x, S.z, S.w, S.d, 0, 1), cone(T.x, T.z, T.w / 2, 0.3, 0, 1.6));
  return out;
}
function landmarks(): Solid[] {
  const out: Solid[] = [];
  // Kirche
  out.push(box(-22, -23.2, 7.3, 11, 0, 6.1), roof(-22, -23.2, 11.6, 8, 6.05, 5.1, Math.PI / 2), cone(-22, -28.6, 2.6, 2.6, 0, 5.7), cone(-22, -28.6, 3, 0.1, 5.7, 9.1));
  out.push(box(-22, -15.8, 4.1, 4.1, 0, 11.6), cone(-22, -15.8, 2.5, 0.1, 11.6, 19));
  // Güterhalle und Bauhof
  out.push(box(-14, 55.3, 28, 2.7, 0, 0.95), box(-24, 55.3, 7, 2.4, 0.9, 3.5), roof(-24, 55.3, 7.7, 3.4, 3.5, 1.3), box(8.5, 56.4, 9.5, 4.7, 0, 3.4));
  for (const t of trafos) out.push(box(t.x, t.z, 1.8, 1.6, 0, 2.15, t.ry), roof(t.x, t.z, 2.1, 1.9, 2.1, 0.8, t.ry));
  // Tunnelportale: zwei Pfeiler und der Bogen darüber
  for (const p of portals) {
    const ry = Math.atan2(p.dx, p.dz), L = from(p.x + p.dx * 0.6, p.z + p.dz * 0.6, ry);
    for (const s of [-1, 1]) out.push(box(...L(s * 3.4, 0), 3.4, 1.2, -0.3, 7.5, ry));
    out.push(box(...L(0, 0), 9.6, 1.2, 3.7, 7.6, ry));
  }
  // Seilbahn: Tal, Bergdorf, Gipfel. Offene Hallen, darum Dach und Rückwand getrennt.
  out.push(box(58, 1.9, 5.6, 2, 0, 2.8), box(58, 0.2, 6.4, 6, 5, 5.45), box(58, 2.8, 5.6, 0.2, 2.8, 5));
  for (const [x, z, y, w, ry] of [[61.2, -16.6, heightAt(61.2, -16.6), 4.6, -0.15], [80.4, -40.6, PEAK.y, 5, -0.7]] as const) out.push(box(x, z, w + 0.4, 4, y + 4.2, y + 4.65, ry), box(x, z, w, 3.6, y - 1.2, y + 0.3, ry));
  const ski = heightAt(105.3, -2.4) - 0.1;
  out.push(box(105.3, -2.4, 4.2, 3.6, ski, ski + 2.1, -Math.PI / 2), roof(105.3, -2.4, 5, 4.8, ski + 2.05, 1.9, -Math.PI / 2));
  // Kapelle, Sternwarte
  const ky = heightAt(66.8, -25);
  out.push(box(66.8, -25.2, 2.8, 4, ky, ky + 2.5), roof(66.8, -25.2, 4.7, 3.4, ky + 2.5, 2.05, Math.PI / 2), box(66.8, -23.6, 1.1, 1.1, ky, ky + 4.4), cone(66.8, -23.6, 0.8, 0.05, ky + 4.4, ky + 6.5));
  out.push(cone(86.4, -45.4, 2.4, 2.3, PEAK.y - 0.3, PEAK.y + 2.6), cone(86.4, -45.4, 2.3, 1.2, PEAK.y + 2.4, PEAK.y + 4.6), box(83.4, -44.8, 3.7, 2.7, PEAK.y, PEAK.y + 2.35));
  // Ruine: Turm und die beiden Mauern
  const R = from(RUIN.x, RUIN.z, 0.4), ry = heightAt(RUIN.x, RUIN.z) - 0.2;
  const [ax, az] = R(-3.4, -1.6);
  out.push(cone(ax, az, 2.3, 2, ry, ry + 7.8), box(...R(2.8, -2.6), 9.4, 0.7, ry, ry + 2.4, 0.4), box(...R(7.6, 0.6), 0.7, 5.6, ry, ry + 1.8, 0.4));
  out.push(cone(TWEEZERS[0], TWEEZERS[1], 0.9, 0.3, 0, 9.6));
  // Gartenlauben
  for (const [x, i] of [[-23.5, 0], [-16.5, 1], [-9, 2], [19, 4], [26, 5], [33, 6], [40, 7]] as const) {
    const lx = x + (i % 2 ? 1.2 : -1.2), a = i % 2 ? -0.1 : 0.12;
    out.push(box(lx, 72, 2.5, 2.1, 0, 1.7, a), roof(lx, 72, 2.9, 2.7, 1.7, 1, a));
  }
  return out;
}
/** Zwischendecken und Trennwände der Fabrik. Maschinen fehlen: Zwischen ihnen findet das Auge seinen Weg. */
function factory(): Solid[] {
  const W = WORKSHOP, z = (W.z0 + HALF_Z) / 2, d = HALF_Z - W.z0, out: Solid[] = [];
  const slab = (x0: number, x1: number, y: number, h: number) => out.push(box((x0 + x1) / 2, z, x1 - x0, d, y - h, y));
  for (const f of [1, 2]) slab(W.x0, W.x1, FLOOR[f]!, 0.36);
  slab(W.wingX, W.x1, FLOOR[3], 0.36);
  // Trennwände gehen hinten bis zur Decke; davor läuft über Bahn und Gang nur ein Sturz durch.
  const wall = (x: number, f: number) => {
    const y = FLOOR[f]!, top = f === 3 ? W.y1 : FLOOR[f + 1]! - 0.3;
    out.push(box(x, W.z0 + 1.1, 0.3, 2.2, y, top));
    if (!(f === 2 && x === W.wingX)) out.push(box(x, W.z0 + 4.65, 0.3, 4.9, y + 3.3, top));
  };
  for (const [f, xs] of [[0, [-101, -98, -86.6, -79.2]], [1, [-101, -98, -84.6, -76.2]], [2, [-98, -83.5]], [3, [-86.6, -76]]] as const) for (const x of xs) wall(x, f);
  return out;
}

/** Alles Feste der heutigen Stadt. `trees` ist das Ergebnis von plantTrees(); es ist bei gleichem Startwert immer dasselbe. */
export function citySolids(trees: readonly TreeSpot[], extra: readonly Block[] = []): Solid[] {
  return [...houses.flatMap(houseSolids), ...trees.map(treeSolid), ...station(), ...market(), ...landmarks(), ...factory(), ...extra.map(blockSolid)];
}
const W = WORKSHOP;
const hollows: Hollow[] = [
  { x0: W.x0, x1: W.wingX, z0: W.z0, z1: HALF_Z + 1, y0: W.y0, y1: W.wingY },
  { x0: W.wingX, x1: W.x1, z0: W.z0, z1: HALF_Z + 1, y0: W.y0, y1: W.y1 },
];
export const cityTerrain: Terrain = { half: [HALF_X, HALF_Z], height: heightAt, hollows };
export const cityWalls: ViewWall[] = [
  { id: 'fabrik', x: (W.x0 + W.x1) / 2, z: HALF_Z, ry: 0, w: W.x1 - W.x0, low: W.y0 + 2, high: (u) => workshopTop((W.x0 + W.x1) / 2 + u) - 2, depth: 4, room: HALF_Z - W.z0 },
];

const o = pose();
/** Züge und Autos, wie sie in `ahead` Sekunden ungefähr stehen werden */
export function movers(w: World, ahead = 0): Solid[] {
  const out: Solid[] = [];
  for (const t of w.rail.trains)
    t.cars.forEach((c, k) => {
      if (ahead && t.v > 0.05) trainAt(w, t.id, c.back + c.len / 2, ahead, o);
      else w.rail.carPose(t, k, o);
      out.push({ kind: 'quader', x: o.x, z: o.z, ry: Math.atan2(o.dx, o.dz), w: 1.7, d: c.len, y0: 0.1, y1: 2.35, of: `zug:${t.id}` });
    });
  for (const c of w.traffic.cars) {
    carAt(w, c.id, ahead, o);
    out.push({ kind: 'quader', x: o.x, z: o.z, ry: Math.atan2(o.dx, o.dz), w: 1.5, d: c.len, y0: 0.1, y1: 1.75, of: `auto:${c.id}` });
  }
  return out;
}
