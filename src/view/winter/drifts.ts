import { TAU, clamp, noise2, smooth } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { plots } from '../../regions/stadt/plots.ts';
import { BRIDGE, WALK_EDGE, arms, crossingDefs, doorNode, hasWalk, heightAt, houses, roads, walk, type House } from '../../world/layout.ts';
import { along, type Field, type Keep } from '../flora/keep.ts';
import { SNOW, SNOW_SHADE, Skin, add3, color, cross3, unit3, type P3 } from '../flora/skin.ts';
import { heap } from '../flora/undergrowth.ts';
import type { Geo } from '../geo.ts';

/** Der Wind kommt aus Nordwest: Dort und im Windschatten gegenüber liegt am meisten. */
const WIND: XZ = [-0.8, -0.6];
/** Schnee am Boden: etwas dunkler als auf Dächern, damit er in die Fläche übergeht */
const LYING = SNOW.clone().multiplyScalar(0.96), DIRTY = color(0xaeb6c2), CREST = SNOW.clone();
/** Im Seeareal legt dessen eigener Bau die Schneehaufen. */
const SHORE = plots.find((p) => p.id === 'stadt/see')!.ground;
export const atLake = (x: number, z: number): boolean => SHORE.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
/** Stationen je Bauteil. Kurze Stücke, damit der Kern sie nach Größe und Kachel ordnen kann. */
const CHUNK = 5;

/** Querschnitt entlang einer Linie: beliebig viele Punkte von innen nach außen */
type Rib = { pts: P3[]; tint?: number };
function sweep(g: Geo, ribs: readonly (Rib | null)[]): void {
  // Geglättete Normalen aus den Nachbarn in beide Richtungen: Schnee hat keine Kanten.
  const normal = (i: number, k: number): P3 => {
    const r = ribs[i]!.pts, a = r[Math.max(0, k - 1)]!, b = r[Math.min(r.length - 1, k + 1)]!, c = (ribs[i - 1] ?? ribs[i])!.pts[k]!, d = (ribs[i + 1] ?? ribs[i])!.pts[k]!;
    const n = unit3(cross3([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]])), up: P3 = n[1] < 0 ? [-n[0], -n[1], -n[2]] : n;
    // Am Saum geht die Neigung in den Boden über
    return k === 0 || k === r.length - 1 ? unit3(add3(up, [0, 1, 0], 1.2)) : up;
  };
  let s = new Skin(), n = 0;
  const flush = () => {
    s.into(g, 1);
    s = new Skin();
    n = 0;
  };
  for (let i = 1; i < ribs.length; i++) {
    const a = ribs[i - 1], b = ribs[i];
    if (!a || !b) continue;
    for (let k = 1; k < a.pts.length; k++) {
      const c = (k === 1 ? CREST : LYING).clone().lerp(DIRTY, ((a.tint ?? 0) + (b.tint ?? 0)) / 2);
      const tone = k === a.pts.length - 1 && !a.tint ? c.lerp(SNOW_SHADE, 0.25) : c, A = a.pts[k - 1]!, B = a.pts[k]!, C = b.pts[k]!, D = b.pts[k - 1]!, nA = normal(i - 1, k - 1), nC = normal(i, k);
      s.round(A, B, C, nA, normal(i - 1, k), nC, tone);
      s.round(A, C, D, nA, nC, normal(i, k - 1), tone);
    }
    if (++n >= CHUNK) flush();
  }
  flush();
}

/**
 * Verwehung am Fuß einer Wand oder eines Zauns. Sie lehnt sich an die Linie, läuft flach aus und endet vor
 * jedem Weg. `side` zeigt von der Wand weg, `open` gibt frei zu haltende Stellen an (Türen, Tore).
 */
export function driftAlong(g: Geo, line: readonly XZ[], side: (i: number) => XZ, high: number, wide: number, ways: Field, open: (x: number, z: number) => number = () => 1): void {
  const ribs = line.map(([x, z], i): Rib | null => {
    const n = side(i), wind = Math.abs(n[0] * WIND[0] + n[1] * WIND[1]), wave = noise2(x * 0.55 + 3, z * 0.55), k = open(x, z) * (0.3 + wind * 0.45 + wave * 0.65);
    const end = i === 0 || i === line.length - 1 ? 0.25 : 1;
    let w = wide * (0.55 + k * 0.7) * end;
    while (w > 0.2 && ways.at(x + n[0] * w, z + n[1] * w) < 0.3) w -= 0.12;
    const h = high * k * end * clamp(w / (wide * 0.6));
    if (h < 0.035 || w < 0.22) return null;
    const p = (u: number, v: number): P3 => [x + n[0] * u, heightAt(x + n[0] * u, z + n[1] * u) + v, z + n[1] * u];
    return { pts: [p(-0.04, h), p(w * 0.32, h * 0.72), p(w * 0.68, h * 0.24), p(w, -0.04)] };
  });
  sweep(g, ribs);
}

/** Rund um ein Haus, mit freier Tür und flacher Straßenfront */
function houseDrift(g: Geo, h: House, ways: Field): void {
  const w = h.w / 2 + 0.08, d = h.d / 2 + 0.08, pts: XZ[] = [], nor: XZ[] = [], c = Math.cos(h.ry), s = Math.sin(h.ry);
  const put = (u: number, v: number, nu: number, nv: number) => {
    pts.push([h.x + u * c + v * s, h.z - u * s + v * c]);
    nor.push([nu * c + nv * s, -nu * s + nv * c]);
  };
  const front = new Set<number>();
  for (const [ax, az, bx, bz, nu, nv] of [[-w, d, w, d, 0, 1], [w, d, w, -d, 1, 0], [w, -d, -w, -d, 0, -1], [-w, -d, -w, d, -1, 0]] as const) {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.75);
    for (let i = 0; i <= n; i++) {
      if (nv === 1) front.add(pts.length);
      put(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, nu, nv);
    }
    // Ecke ausrunden
    const [mu, mv] = nv === 1 ? [1, 1] : nu === 1 ? [1, -1] : nv === -1 ? [-1, -1] : [-1, 1];
    put(bx, bz, mu * 0.7, mv * 0.7);
  }
  pts.push(pts[0]!);
  nor.push(nor[0]!);
  // Vor der Tür ist geschippt, unter den Fenstern bleibt es unter der Bank
  const open = (x: number, z: number) => smooth(0.95, 1.7, Math.hypot(x - h.door[0], z - h.door[1]));
  driftAlong(g, pts, (i) => nor[i]!, h.role === 'chalet' ? 0.38 : 0.46, 0.95, ways, open);
}

/** Wall aus geräumtem Schnee; `clear` sagt je Station, wie hoch er sein darf (0 Lücke) */
function ridge(g: Geo, line: readonly { x: number; z: number; dx: number; dz: number }[], out: 1 | -1, high: number, wide: number, dirt: number, clear: (x: number, z: number, i: number) => number): void {
  sweep(g, line.map(({ x, z, dx, dz }, i): Rib | null => {
    const k = clear(x, z, i) * (0.4 + noise2(x * 1.1 + 7, z * 1.1) * 0.65 + noise2(x * 2.9, z * 2.9 + 3) * 0.35);
    if (k < 0.04) return null;
    const nx = -dz * out, nz = dx * out, h = high * k, w = wide * (0.15 + Math.min(1, k * 1.3) * 0.85), j = (noise2(x * 2.3, z * 2.3 + 5) - 0.5) * wide * 0.3;
    const p = (u: number, v: number): P3 => [x + nx * u, heightAt(x + nx * u, z + nz * u) + v, z + nz * u];
    return { tint: dirt * (0.5 + noise2(x * 0.25, z * 0.25) * 0.5), pts: [p(0, -0.03), p(w * 0.22 + j, h * 0.86), p(w * 0.52 + j, h), p(w * 0.8 + j, h * 0.45), p(w + j, -0.04)] };
  }));
}

/** Räumwälle am Fahrbahnrand und hinter dem Gehweg, dazu Haufen an den Ecken */
export function roadBanks(base: Geo, near: Geo, keep: Keep): void {
  const links = walk.flatMap((n) => n.links.filter((l) => l.to > n.id).flatMap((l) => l.pts));
  const doors = links.filter(([x, z]) => roads.every((r) => !r.walks || r.path.nearest(x, z).d > WALK_EDGE - 0.6));
  const near2 = (list: readonly XZ[], x: number, z: number) => list.reduce((m, p) => Math.min(m, Math.hypot(p[0] - x, p[1] - z)), 9);
  const bridge = (x: number, z: number) => x > BRIDGE.x0 - 1.5 && x < BRIDGE.x1 + 1.5 && Math.abs(z - BRIDGE.z) < 7;
  for (const r of roads) {
    const ends = Object.values(arms).flat().filter((a) => a.edge === r);
    const lane = (x: number, z: number) => (bridge(x, z) || crossingDefs.some((c) => Math.hypot(c.x - x, c.z - z) < 6) ? 0 : 1);
    for (const side of [-1, 1] as const) {
      const paved = r.walks && hasWalk(r, side);
      if (r.walks) {
        // Schmaler Saum auf der Bordsteinkante, unterbrochen an Übergängen
        const off = paved ? 2.42 : 2.5;
        const line = along(r.path, 0.6, side * off);
        const gap = (x: number, z: number, i: number) => {
          const s = line[i]!.s;
          return lane(x, z) * (ends.some((a) => (a.atStart ? s < a.s + 1.6 : s > a.s - 1.6)) ? 0 : 1) * smooth(0.36, 0.5, noise2(s * 0.21 + side * 9, r.path.len));
        };
        ridge(near, line, side, paved ? 0.13 : 0.26, paved ? 0.36 : 0.8, 0.85, gap);
      }
      // Hinter dem Gehweg ist Platz: Dorthin fliegt alles, was die Schaufel hebt.
      const off = r.walks ? (paved ? WALK_EDGE + 0.12 : 3.4) : 2.75;
      ridge(base, along(r.path, 0.6, side * off), side, 0.4, 1.05, 0.12, (x, z) => {
        const o = [x, z] as const;
        return lane(x, z) * smooth(0.75, 1.3, near2(doors, x, z)) * smooth(0.25, 1.1, keep.all.at(...o) + (r.walks ? 0.35 : 0.25)) * smooth(0.3, 0.44, noise2(x * 0.16 + 2, z * 0.16 + 6));
      });
    }
  }
  // Haufen dort, wo der Pflug dreht
  let k = 0;
  for (const list of Object.values(arms))
    for (const a of list)
      for (const side of [-1, 1]) {
        const x = a.x + a.dx * 1.6 - a.dz * side * 5.1, z = a.z + a.dz * 1.6 + a.dx * side * 5.1;
        if (!atLake(x, z) && keep.all.at(x, z) > 1 && near2(doors, x, z) > 1.7) heap(base, x, z, 0.62 + ((k * 0.37) % 1) * 0.4, k, heightAt);
        k++;
      }
}

/** Freigeschippte Wege von der Haustür bis zum Gehweg, links und rechts mit Schaufelrand */
export function doorPaths(near: Geo): void {
  for (const h of houses) {
    const n = doorNode[h.id];
    if (n === undefined) continue;
    for (const l of walk[n]!.links) {
      const line: { x: number; z: number; dx: number; dz: number }[] = [];
      for (let i = 1; i < l.pts.length; i++) {
        const [ax, az] = l.pts[i - 1]!, [bx, bz] = l.pts[i]!, d = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(d / 0.4));
        for (let k = i === 1 ? 0 : 1; k <= m; k++) line.push({ x: ax + ((bx - ax) * k) / m, z: az + ((bz - az) * k) / m, dx: (bx - ax) / d, dz: (bz - az) / d });
      }
      const own = line.filter((p) => h.role === 'chalet' || roads.every((r) => !r.walks || r.path.nearest(p.x, p.z).d > WALK_EDGE + 0.1));
      if (own.length < 3) continue;
      for (const side of [-1, 1] as const)
        ridge(near, own.map((p) => ({ ...p, x: p.x - p.dz * side * 0.52, z: p.z + p.dx * side * 0.52 })), side, 0.2, 0.42, 0.1, (_, __, i) => (i === 0 || i === own.length - 1 ? 0.5 : 1));
    }
  }
}

/** Verwehungen an allen Häusern, die der Baukasten zeichnet */
export function houseDrifts(base: Geo, keep: Keep): void {
  for (const h of houses) if (!h.shell) houseDrift(base, h, keep.ways);
}
/** Verwehung beiderseits eines geraden Zauns, mit Lücke bei `gate` */
export function fenceDrift(g: Geo, a: XZ, b: XZ, ways: Field, gate?: XZ): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(l / 0.7)), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
  const line = Array.from({ length: n + 1 }, (_, i): XZ => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  for (const s of [-1, 1]) driftAlong(g, line, () => [nx * s, nz * s], 0.3, 0.7, ways, (x, z) => (gate ? smooth(0.9, 1.5, Math.hypot(x - gate[0], z - gate[1])) : 1));
}
/** Weiche Schneewelle im freien Gelände, quer zum Wind */
export function dune(g: Geo, x: number, z: number, len: number, high: number, seed: number): void {
  const a = Math.atan2(WIND[1], WIND[0]) + TAU / 4 + (noise2(seed, 1) - 0.5) * 0.7, dx = Math.cos(a), dz = Math.sin(a), n = 9;
  sweep(g, Array.from({ length: n + 1 }, (_, i): Rib => {
    const t = i / n, k = Math.sin(t * Math.PI) ** 0.8, bow = Math.sin(t * Math.PI) * len * 0.12, u = (t - 0.5) * len, px = x + dx * u - dz * bow, pz = z + dz * u + dx * bow, w = 0.35 + k * high * 3.4;
    const p = (v: number, h: number): P3 => {
      const qx = px + dz * v, qz = pz - dx * v;
      return [qx, heightAt(qx, qz) + h, qz];
    };
    // Lee steil, Luv flach
    return { pts: [p(-w * 0.42, -0.05), p(-w * 0.12, high * k), p(w * 0.3, high * k * 0.62), p(w, -0.05)] };
  }));
}
