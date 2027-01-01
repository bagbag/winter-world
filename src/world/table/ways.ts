/** Vorschlag, wie sich Ring, Landstraßen und Bach ins Gelände legen. Das Fundament darf ihn durch seine eigenen Trassen ersetzen. */
import { clamp, lerp, smooth } from '../../core/math.ts';
import { Path, pose } from '../../core/path.ts';
import { boundsOf, distanceTo, regionAt, type Built, type RegionKey } from './regions.ts';
import { BLEND, type RegionHeight } from './height.ts';
import { Nearby, inSpan, landRoads, ring, ringCrossings } from './network.ts';
import { CREEK, RIBBON, RIBBON_DIP, RIBBON_HALF, SIEVE, SIEVE_PATH, ZIPPER } from './shapes.ts';

const creek = new Path(CREEK), ribbon = new Path(RIBBON);
/** Ebene Bauflächen: Mitte, halbe Ausdehnung, Höhe. Dahinter läuft das Gelände auf `soft` Einheiten aus. */
export type Pad = { readonly region: RegionKey; readonly x: number; readonly z: number; readonly rx: number; readonly rz: number; readonly y: number; readonly soft: number };
const pad = (region: RegionKey, x: number, z: number, rx: number, rz: number, y: number, soft = 8): Pad => ({ region, x, z, rx, rz, y, soft });
export const pads: readonly Pad[] = [
  pad('streichholzwald', -155.2, -12, 4.6, 5.6, 3.2, 4), pad('streichholzwald', -236, 8, 32, 24, 0.6), pad('streichholzwald', -270, -13, 9, 5, 5), pad('streichholzwald', -286, 8, 9, 9, 1.4),
  pad('buecherkuppen', -194, -164.5, 13, 7, 1.5, 5),
  pad('buecherkuppen', -291.5, -138, 20.5, 13, 0.4, 5), pad('buecherkuppen', -260, -157, 48, 20, 0.4, 5), pad('buecherkuppen', -212, -112, 24, 14, 0.4), pad('buecherkuppen', -207, -90.5, 7, 6.5, 0.4, 4), pad('gipsgebirge', -8, -117.2, 11.5, 5.2, 2.9, 5), pad('gipsgebirge', 30, -131, 19, 15, 8), pad('gipsgebirge', 84, -138, 30, 13, 8, 6), pad('gipsgebirge', -38, -177, 10, 11, 26, 7), pad('gipsgebirge', 43, -160, 8, 9, 8),
  // Ebener Gipfel unter der Salzlampe: Ihr Holzfuß steht frei, kein Grat schneidet ihn.
  pad('gipsgebirge', 86, -206, 7.5, 6.5, 40, 5),
  pad('gipsgebirge', 31.5, -157, 5.5, 5.5, 8, 5), pad('gipsgebirge', 1.2, -193.1, 7.8, 5.9, 38.8, 5), pad('gipsgebirge', 150, -171.5, 6.5, 7, 9, 5),
  pad('klemmenau', 362, 19, 18, 22, 0), pad('glutwinkel', 219.5, -118.5, 7, 5.2, 0.7, 4), pad('glutwinkel', 262, -128, 26, 20, 0), pad('glutwinkel', 253, -152, 24, 7, 0), pad('glutwinkel', 304, -170, 30, 26, 0), pad('glutwinkel', 347, -148, 20, 16, 0), pad('glutwinkel', 320, -120, 9, 7, 0), pad('glutwinkel', 293.5, -125.5, 4.5, 7.5, 0, 5), pad('glutwinkel', 345, -200, 9, 8, 0.6),
  pad('wollweiden', -218, 108, 10, 8, 0, 22), pad('wollweiden', -236, 135.5, 21, 16.5, 0), pad('wollweiden', -174, 125, 24, 9, 1), pad('wollweiden', -139, 141, 5, 6.5, 0), pad('wollweiden', -262, 174, 29, 15.5, 0.5, 16),
  pad('wollweiden', -325, 184, 7, 7, 3.5, 6), pad('wollweiden', -305, 192, 5.5, 5.5, 2, 6), pad('wollweiden', -290, 186, 5, 5, 0.5, 6), pad('wollweiden', -200, 178.4, 3, 9.5, 2),
  // Die Baufläche am Mühlenufer reicht über die Grenze, sonst klafft dort eine Stufe. Dahinter die Böschung unter dem Mehlsteg.
  pad('harzmeer', -139, 141, 5, 6.5, 0),
  pad('harzmeer', -125, 141, 8.3, 6.5, -7.2, 1.2),
  // Wassertiefe unter dem Floß am Fähranleger; das Ufer dahinter bleibt
  pad('harzmeer', 178.7, 160.5, 4.6, 6, -7.2, 4),
];
/** Weg am Berg: Das Gelände liegt bis `half` beiderseits auf der Höhe der Punkte weniger `deep`. Bergwärts (Norden) steht eine Wand, talwärts bleibt der Blick frei. */
type Ledge = { readonly line: readonly (readonly [x: number, y: number, z: number])[]; readonly half: number; readonly deep: number };
const ledges: readonly Ledge[] = [{ line: SIEVE_PATH, half: 1.2, deep: 0 }, { line: ZIPPER.slice(4, 9), half: 5.4, deep: 1.3 }, { line: ZIPPER, half: 3.1, deep: 1.3 }];
const WALL = 2.2, OPEN = 0.45, BANK = 1.3;
/** Kasten und Höhen eines Wegs am Berg, um weit Entferntes ohne Abstandssuche zu erledigen */
const spans = new Map(ledges.map((l) => {
  const [xs, ys, zs] = [0, 1, 2].map((k) => l.line.map((p) => p[k]!)) as [number[], number[], number[]];
  return [l, { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), low: Math.min(...ys) - l.deep, high: Math.max(...ys) - l.deep }] as const;
}));
function onLedge(ledge: Ledge, x: number, z: number, h: number): number {
  const { line, half, deep } = ledge, s = spans.get(ledge)!, least = Math.max(s.x0 - x, x - s.x1, s.z0 - z, z - s.z1) - half;
  // So weit weg liegt `h` sicher zwischen Böschung und Wand.
  if (least > 0 && h > s.high - least * BANK + 1e-6 && h < s.low + least * OPEN - 1e-6) return h;
  let near = Infinity, y = 0, side = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!, ax = a[0], ay = a[1], az = a[2], by = b[1], dx = b[0] - ax, dz = b[2] - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), pz = az + dz * t, qx = x - ax - dx * t, qz = z - pz;
    if (qx * qx + qz * qz > near * near * 1.000001) continue;
    const d = Math.hypot(qx, qz);
    if (d < near) near = d, y = ay + (by - ay) * t - deep, side = z - pz;
  }
  const over = Math.max(0, near - half);
  return clamp(h, y - over * BANK, y + over * lerp(WALL, OPEN, smooth(-0.3, 0.6, side / Math.max(near, 0.01))));
}
export type Ways = { readonly of: RegionHeight; /** Straßen mit Höhenprofil, Reihenfolge wie `landRoads` */ readonly roads: readonly Path[] };
/** `links`: Gleise auf Höhe 0, die vom Ring in die Stadt führen */
export function layWays(natural: RegionHeight, built: Built, links: readonly Path[] = []): Ways {
  const flat = new Map([...built].map((key) => [key, pads.filter((p) => p.region === key)] as const));
  const joined: RegionHeight = (key, x, z) => {
    const bare = natural(key, x, z);
    let h = bare;
    const own = flat.get(key);
    for (let i = 0; own && i < own.length; i++) {
      const p = own[i]!;
      if (Math.abs(x - p.x) >= p.rx + p.soft || Math.abs(z - p.z) >= p.rz + p.soft) continue;
      const d = Math.hypot(x - clamp(x, p.x - p.rx, p.x + p.rx), z - clamp(z, p.z - p.rz, p.z + p.rz));
      if (d < p.soft) h = lerp(p.y, h, smooth(0, p.soft, d));
    }
    if (key === 'gipsgebirge' && built.has(key) && x > -60 && x < 70 && z < -140 && z > -225) {
      // Der ebene Gipfel unter dem Wetteramt bleibt unberührt.
      const free = smooth(SIEVE.r, SIEVE.r + 2, Math.hypot(x - SIEVE.x, z - SIEVE.z));
      for (let i = 0; i < ledges.length; i++) h = onLedge(ledges[i]!, x, z, h);
      h = lerp(bare, h, free);
    }
    return h;
  };
  const crossingsOf = (id: string) => ringCrossings.filter((c) => c.road === id);
  const pins: Uint8Array[] = [];
  const roads = landRoads.map(({ id, path }) => {
    const p = new Path(Array.from(path.xs, (x, i) => [x, path.zs[i]!] as const), false, path.step);
    const pin = new Uint8Array(p.n);
    for (let i = 0; i < p.n; i++) {
      const x = p.xs[i]!, z = p.zs[i]!, k = regionAt(x, z);
      p.ys[i] = joined(k, x, z);
      if (k === 'stadt' || !built.has(k) || distanceTo(boundsOf('stadt'), x, z) < 1) pin[i] = 1;
      if (crossingsOf(id).some((c) => Math.abs(i * p.step - c.sRoad) < 5) && k !== 'stadt') p.ys[i] = ring.at(crossingsOf(id).reduce((a, c) => (Math.abs(i * p.step - c.sRoad) < Math.abs(i * p.step - a.sRoad) ? c : a)).sRing, pose()).y, pin[i] = 1;
    }
    pins.push(pin);
    return p;
  });
  // Gabelung: Wo zwei Straßen vom selben Ende aus nebeneinander laufen, ziehen sie sich auf gleiche Höhe. Sonst steht zwischen ihnen eine Stufe.
  const beside = roads.flatMap((p, a) => roads.flatMap((q, b) => {
    if (a >= b || landRoads[a]!.pencil || landRoads[b]!.pencil || ![0, p.n - 1].some((i) => [0, q.n - 1].some((k) => Math.hypot(p.xs[i]! - q.xs[k]!, p.zs[i]! - q.zs[k]!) < 0.5))) return [];
    return Array.from(p.xs, (x, i) => {
      const { s, d } = q.nearest(x, p.zs[i]!), k = Math.round(s / q.step);
      return { a, b, i, k, pull: k > 0 && k < q.n - 1 ? 0.5 * smooth(8, 4, d) : 0 };
    }).filter((o) => o.pull > 0);
  }));
  for (let r = 0; r < 1600; r++) {
    roads.forEach(({ ys }, a) => {
      const pin = pins[a]!;
      let prev = ys[0]!, cur = ys[1]!;
      for (let i = 1; i < pin.length - 1; i++) {
        const next = ys[i + 1]!;
        if (!pin[i]) ys[i] = (prev + cur * 2 + next) / 4;
        prev = cur;
        cur = next;
      }
    });
    for (const { a, b, i, k, pull } of beside) {
      const p = roads[a]!.ys, q = roads[b]!.ys, off = (q[k]! - p[i]!) * pull;
      if (!pins[a]![i]) p[i] = p[i]! + off;
      if (!pins[b]![k]) q[k] = q[k]! - off;
    }
  }
  /** Hebt ein Ende einer Straße um `off` und läuft bis zum 60. Stützpunkt aus. Die Stadt bleibt, wie sie ist. */
  const lift = (p: Path, end: number, off: number): void => {
    for (let k = 0; k < Math.min(p.n, 60); k++) {
      const m = end ? p.n - 1 - k : k;
      if (regionAt(p.xs[m]!, p.zs[m]!) !== 'stadt') p.ys[m] = p.ys[m]! + off * smooth(60, 0, k);
    }
  };
  // Kreuzungen: Alle Straßen, die sich an einem Ende treffen, enden auf derselben Höhe.
  const ends = roads.flatMap((p) => [[p, 0], [p, p.n - 1]] as const);
  for (const [p, i] of ends) {
    const same = ends.filter(([q, j]) => Math.hypot(q.xs[j]! - p.xs[i]!, q.zs[j]! - p.zs[i]!) < 0.5), y = same.reduce((s, [q, j]) => s + q.ys[j]!, 0) / same.length;
    for (const [q, j] of same) lift(q, j, y - q.ys[j]!);
  }
  // Einmündungen: Endet eine Straße mitten auf einer anderen, liegt sie dort auf deren Höhe. Sonst steht auf der Kreuzung eine Stufe.
  for (const [p, i] of ends) for (const q of roads) {
    const { s, d } = q.nearest(p.xs[i]!, p.zs[i]!), m = Math.round(s / q.step);
    if (q !== p && d < 0.5 && m > 1 && m < q.n - 2) lift(p, i, q.ys[m]! - p.ys[i]!);
  }
  const rails = [ring, ...links], nearRing = new Nearby(rails, 14), nearRoad = new Nearby(roads, 14), road = { d: 0, path: 0, i: 0 }, hit = { d: 0, path: 0, i: 0 };
  const creekX = Math.min(...creek.xs) - 5, creekEnd = Math.max(...creek.xs) + 5, creekZ = Math.min(...creek.zs) - 5, creekLow = Math.max(...creek.zs) + 5;
  const S = boundsOf('stadt'), M = boundsOf('harzmeer');

  const of: RegionHeight = (key, x, z) => {
    let h = joined(key, x, z);
    if (key === 'stadt' || !built.has(key)) return h;
    const byRoad = nearRoad.find(x, z, road) && !landRoads[road.path]!.pencil, rail = nearRing.find(x, z, hit), byRail = rail && inSpan(rails[hit.path]!.xs[hit.i]!, rails[hit.path]!.zs[hit.i]!)?.kind !== 'tunnel';
    const byCreek = key === 'wollweiden' && x > creekX && x < creekEnd && z > creekZ && z < creekLow;
    if (!byRoad && !rail && !byCreek) return h;
    // Bis an die Stadtgrenze gleicht nichts an; der Damm beginnt erst dahinter.
    const free = smooth(0.2, 2.6, distanceTo(S, x, z));
    // Ins Meer hinein trägt der Damm bis zum Brückenkopf, darunter fällt er ab.
    const land = key === 'harzmeer' ? smooth(BLEND, 6, Math.min(x - M.x0, M.x1 - x)) : 1;
    if (free * land === 0) return h;
    if (byRoad) h = lerp(roads[road.path]!.ys[road.i]!, h, 1 - (1 - smooth(3.6, 13, road.d)) * free * land);
    // Auf der Straße läuft der Bahndamm schon nach 5 aus: So weit liegt sie am Übergang eben, dahinter gilt ihre eigene Rampe.
    if (byRail) h = lerp(rails[hit.path]!.ys[hit.i]!, h, 1 - (1 - smooth(3, byRoad ? lerp(5, 13, smooth(3.6, 13, road.d)) : 13, hit.d)) * free * land);
    // Rinne für das Lesebändchen, nur unter dem Gleis
    if (key === 'buecherkuppen' && nearRing.find(x, z, hit) && hit.path === 0 && hit.d < 9) {
      const under = smooth(9, 3.4, hit.d), { d } = ribbon.nearest(x, z);
      if (d < RIBBON_HALF + 1.6) h -= RIBBON_DIP * under * smooth(RIBBON_HALF + 1.6, RIBBON_HALF + 0.3, d);
    }
    if (byCreek) for (let i = 0; i < creek.n; i += 4) {
      const d = Math.hypot(creek.xs[i]! - x, creek.zs[i]! - z);
      if (d < 5) return h - 1.1 * smooth(5, 1.5, d) * smooth(0, 14, M.x0 - x);
    }
    return h;
  };
  return { of, roads };
}
