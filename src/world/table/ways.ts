/** Vorschlag, wie sich Ring, Landstraßen und Bach ins Gelände legen. Das Fundament darf ihn durch seine eigenen Trassen ersetzen. */
import { clamp, lerp, smooth } from '../../core/math.ts';
import { Path, pose } from '../../core/path.ts';
import { boundsOf, distanceTo, regionAt, type Built, type RegionKey } from './regions.ts';
import { BLEND, type RegionHeight } from './height.ts';
import { Nearby, inSpan, landRoads, ring, ringCrossings } from './network.ts';
import { CREEK } from './shapes.ts';

const creek = new Path(CREEK);
/** Ebene Bauflächen: Mitte, halbe Ausdehnung, Höhe. Dahinter läuft das Gelände auf `soft` Einheiten aus. */
export type Pad = { readonly region: RegionKey; readonly x: number; readonly z: number; readonly rx: number; readonly rz: number; readonly y: number; readonly soft: number };
const pad = (region: RegionKey, x: number, z: number, rx: number, rz: number, y: number, soft = 8): Pad => ({ region, x, z, rx, rz, y, soft });
export const pads: readonly Pad[] = [
  pad('streichholzwald', -236, 8, 32, 24, 0.6), pad('streichholzwald', -270, -13, 9, 5, 5), pad('streichholzwald', -286, 8, 9, 9, 1.4),
  pad('buecherkuppen', -260, -157, 48, 20, 0.4, 5), pad('buecherkuppen', -212, -112, 24, 14, 0.4), pad('gipsgebirge', 30, -131, 19, 15, 8), pad('gipsgebirge', 84, -138, 30, 13, 8, 6), pad('gipsgebirge', -40, -180, 9, 8, 26, 7), pad('gipsgebirge', 43, -160, 8, 9, 8),
  pad('klemmenau', 362, 19, 18, 22, 0), pad('glutwinkel', 262, -128, 26, 20, 0), pad('glutwinkel', 254, -152, 23, 7, 0), pad('glutwinkel', 308, -170, 26, 24, 0), pad('glutwinkel', 344, -148, 16, 12, 0), pad('glutwinkel', 320, -120, 9, 7, 0), pad('glutwinkel', 345, -200, 9, 8, 0.6),
  pad('wollweiden', -218, 108, 10, 8, 0, 22), pad('wollweiden', -234, 135.5, 19, 16.5, 0), pad('wollweiden', -174, 125, 24, 9, 3), pad('wollweiden', -200, 170, 10, 4, 1.6),
];
export type Ways = { readonly of: RegionHeight; /** Straßen mit Höhenprofil, Reihenfolge wie `landRoads` */ readonly roads: readonly Path[] };
export function layWays(natural: RegionHeight, built: Built): Ways {
  const joined: RegionHeight = (key, x, z) => {
    let h = natural(key, x, z);
    if (built.has(key)) for (const p of pads) if (p.region === key) {
      const d = Math.hypot(x - clamp(x, p.x - p.rx, p.x + p.rx), z - clamp(z, p.z - p.rz, p.z + p.rz));
      if (d < p.soft) h = lerp(p.y, h, smooth(0, p.soft, d));
    }
    return h;
  };
  const crossingsOf = (id: string) => ringCrossings.filter((c) => c.road === id);
  const roads = landRoads.map(({ id, path }) => {
    const p = new Path(Array.from(path.xs, (x, i) => [x, path.zs[i]!] as const), false, path.step);
    const pin = new Uint8Array(p.n);
    for (let i = 0; i < p.n; i++) {
      const x = p.xs[i]!, z = p.zs[i]!, k = regionAt(x, z);
      p.ys[i] = joined(k, x, z);
      if (k === 'stadt' || !built.has(k) || distanceTo(boundsOf('stadt'), x, z) < 1) pin[i] = 1;
      if (crossingsOf(id).some((c) => Math.abs(i * p.step - c.sRoad) < 5) && k !== 'stadt') p.ys[i] = ring.at(crossingsOf(id).reduce((a, c) => (Math.abs(i * p.step - c.sRoad) < Math.abs(i * p.step - a.sRoad) ? c : a)).sRing, pose()).y, pin[i] = 1;
    }
    for (let r = 0; r < 1600; r++) {
      let prev = p.ys[0]!;
      for (let i = 1; i < p.n - 1; i++) {
        const cur = p.ys[i]!;
        if (!pin[i]) p.ys[i] = (prev + cur * 2 + p.ys[i + 1]!) / 4;
        prev = cur;
      }
    }
    return p;
  });
  // Kreuzungen: Alle Straßen, die sich an einem Ende treffen, enden auf derselben Höhe.
  const ends = roads.flatMap((p) => [[p, 0], [p, p.n - 1]] as const);
  for (const [p, i] of ends) {
    const same = ends.filter(([q, j]) => Math.hypot(q.xs[j]! - p.xs[i]!, q.zs[j]! - p.zs[i]!) < 0.5), y = same.reduce((s, [q, j]) => s + q.ys[j]!, 0) / same.length;
    for (const [q, j] of same) {
      const off = y - q.ys[j]!;
      for (let k = 0; k < Math.min(q.n, 60); k++) {
        const m = j ? q.n - 1 - k : k;
        if (regionAt(q.xs[m]!, q.zs[m]!) !== 'stadt') q.ys[m] = q.ys[m]! + off * smooth(60, 0, k);
      }
    }
  }
  const nearRing = new Nearby([ring], 14), nearRoad = new Nearby(roads, 14), hit = { d: 0, path: 0, i: 0 };
  const S = boundsOf('stadt'), M = boundsOf('harzmeer');

  const of: RegionHeight = (key, x, z) => {
    let h = joined(key, x, z);
    if (key === 'stadt' || !built.has(key)) return h;
    // Bis an die Stadtgrenze gleicht nichts an; der Damm beginnt erst dahinter.
    const free = smooth(0.2, 2.6, distanceTo(S, x, z));
    // Ins Meer hinein läuft der Damm auf zwölf Einheiten aus, danach trägt die Brücke.
    const land = key === 'harzmeer' ? smooth(BLEND, 0, Math.min(x - M.x0, M.x1 - x)) : 1;
    if (free * land === 0) return h;
    if (nearRoad.find(x, z, hit) && !landRoads[hit.path]!.pencil) h = lerp(roads[hit.path]!.ys[hit.i]!, h, 1 - (1 - smooth(3.6, 13, hit.d)) * free * land);
    if (nearRing.find(x, z, hit) && inSpan(ring.xs[hit.i]!, ring.zs[hit.i]!)?.kind !== 'tunnel') h = lerp(ring.ys[hit.i]!, h, 1 - (1 - smooth(3, 13, hit.d)) * free * land);
    if (key === 'wollweiden') for (let i = 0; i < creek.n; i += 4) {
      const d = Math.hypot(creek.xs[i]! - x, creek.zs[i]! - z);
      if (d < 5) return h - 1.1 * smooth(5, 1.5, d) * smooth(0, 14, M.x0 - x);
    }
    return h;
  };
  return { of, roads };
}
