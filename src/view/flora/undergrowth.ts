import * as THREE from 'three';
import { TAU, lerp, makeRng, noise2 } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import type { Geo } from '../geo.ts';
import { pillow } from './broadleaf.ts';
import { SNOW, SNOW_SHADE, Skin, add3, color, mix3, type P3 } from './skin.ts';

type Height = (x: number, z: number) => number;

/* ------------------------------------------------------- Körper mit Haube */
type Lump = { v: P3[]; f: [number, number, number][] };
const ball = new Map<number, Lump>();
function sphere(detail: number): Lump {
  let l = ball.get(detail);
  if (l) return l;
  const p = new THREE.IcosahedronGeometry(1, detail).getAttribute('position'), v: P3[] = [], f: [number, number, number][] = [], ids = new Map<string, number>();
  const id = (i: number): number => {
    const q: P3 = [p.getX(i), p.getY(i), p.getZ(i)], k = q.map((c) => c.toFixed(3)).join();
    if (!ids.has(k)) ids.set(k, v.push(q) - 1);
    return ids.get(k)!;
  };
  for (let i = 0; i < p.count; i += 3) f.push([id(i), id(i + 1), id(i + 2)]);
  ball.set(detail, (l = { v, f }));
  return l;
}
/**
 * Unregelmäßiger Brocken; auf flachen Flächen liegt eine Haube, die am Rand auf den Stein ausläuft.
 * `cut` schleift die Flanken zu wenigen großen Bruchflächen ab.
 */
function lump(out: Skin, snow: Skin, at: P3, size: P3, seed: number, base: THREE.Color, o: { cut?: number; cap?: number; up?: number; soft?: number; detail?: number } = {}): void {
  const { v, f } = sphere(o.detail ?? 1), rng = makeRng(seed * 977 + 13), turn = rng() * TAU;
  const planes = Array.from({ length: o.cut ?? 0 }, (_, i): [P3, number] => {
    const a = i * 2.4 + rng(), y = rng() * 1.1 - 0.25, l = Math.hypot(1, y);
    return [[Math.cos(a) / l, y / l, Math.sin(a) / l], 0.52 + rng() * 0.3];
  });
  const pts = v.map((p): P3 => {
    const k = 0.8 + noise2(p[0] * 1.7 + seed * 3.1 + p[1], p[2] * 1.7 - p[1] * 1.3 + seed) * 0.42;
    let q: P3 = [p[0] * k, p[1] * k, p[2] * k];
    for (const [n, d] of planes) {
      const h = q[0] * n[0] + q[1] * n[1] + q[2] * n[2] - d;
      if (h > 0) q = add3(q, n, -h);
    }
    const c = Math.cos(turn), s = Math.sin(turn);
    return [at[0] + (q[0] * c + q[2] * s) * size[0], at[1] + q[1] * size[1], at[2] + (q[2] * c - q[0] * s) * size[2]];
  });
  const flat = f.map(([a, b, c]) => {
    const A = pts[a]!, B = pts[b]!, C = pts[c]!, u: P3 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w: P3 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const n: P3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    return n[1] / (Math.hypot(...n) || 1) > (o.up ?? 0.58);
  });
  const rim = new Set<number>();
  f.forEach((t, i) => {
    if (!flat[i]) for (const k of t) rim.add(k);
  });
  const lift = (o.cap ?? 0.12) * Math.min(1, size[1]);
  f.forEach((t, i) => {
    const m: P3 = [(pts[t[0]]![0] + pts[t[1]]![0] + pts[t[2]]![0]) / 3, (pts[t[0]]![1] + pts[t[1]]![1] + pts[t[2]]![1]) / 3, (pts[t[0]]![2] + pts[t[1]]![2] + pts[t[2]]![2]) / 3];
    if (m[1] < at[1] - size[1] * 0.45) return;
    const away: P3 = [m[0] - at[0], (m[1] - at[1]) / size[1], m[2] - at[2]];
    const q = t.map((k): P3 => (flat[i] ? [pts[k]![0], pts[k]![1] + (rim.has(k) ? 0.015 : lift), pts[k]![2]] : pts[k]!));
    if (flat[i]) snow.tri(q[0]!, q[1]!, q[2]!, [0, 1, 0], SNOW, 0.45);
    else out.tri(q[0]!, q[1]!, q[2]!, away, base.clone().multiplyScalar(0.72 + noise2(i * 3.7, seed) * 0.4 + away[1] * 0.12), o.soft ?? 0.1);
  });
}
const paint = (g: Geo, fn: (body: Skin, snow: Skin) => void, dust = 0.1): void => {
  const body = new Skin(), snow = new Skin();
  fn(body, snow);
  body.into(g, dust);
  snow.into(g, 1);
};

const STONES = [0x7b767c, 0x6d6870, 0x857d78].map(color);
/** Fels mit Bruchflächen und aufliegender Haube; `y` ist der Boden darunter */
export function rock(g: Geo, x: number, y: number, z: number, s: number, seed: number): void {
  const t = 0.72 + ((seed * 0.37) % 1) * 0.5;
  paint(g, (b, w) => lump(b, w, [x, y + s * t * 0.28, z], [s * 1.15, s * t, s], seed, STONES[seed % 3]!, { cut: 7 }));
}
/** Runder Findling aus der Eiszeit, halb eingesunken */
export function boulder(g: Geo, x: number, y: number, z: number, s: number, seed: number): void {
  paint(g, (b, w) => lump(b, w, [x, y + s * 0.2, z], [s * 1.2, s * 0.82, s * 1.05], seed, STONES[(seed + 1) % 3]!, { cut: 2, cap: 0.16, soft: 0.35 }));
}
/** Schneehaufen vom Räumen: Brocken über Brocken, unten grau vom Streugut */
export function heap(g: Geo, x: number, z: number, s: number, seed: number, height: Height): void {
  const rng = makeRng(seed * 31 + 7), grey = color(0xcbd3df);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + seed, r = i ? s * rng.range(0.45, 0.85) : 0, k = i ? s * rng.range(0.35, 0.6) : s * 0.85, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * 0.8;
    paint(g, (b, w) => lump(b, w, [px, height(px, pz) + k * 0.12, pz], [k, k * 0.72, k * 0.9], seed + i * 5, grey, { cap: 0.04, up: 0.3, soft: 0.55 }), 1);
  }
}

/** Dorn aus drei Flächen, unten offen */
function spike(s: Skin, a: P3, b: P3, r: number, c: THREE.Color): void {
  for (let k = 0; k < 3; k++) {
    const u = (k / 3) * TAU, v = ((k + 1) / 3) * TAU, m = (u + v) / 2;
    s.tri([a[0] + Math.cos(u) * r, a[1], a[2] + Math.sin(u) * r], [a[0] + Math.cos(v) * r, a[1], a[2] + Math.sin(v) * r], b, [Math.cos(m), 0.2, Math.sin(m)], c, 0.4);
  }
}
const LEAF = [0x3f5a42, 0x5c5138, 0x4a5f3c].map(color);
/** Busch: dunkler Kern, Reisig, Schneehaube. Jeder dritte ist kahl und trägt rote Beeren. */
export function bush(g: Geo, x: number, y: number, z: number, s: number, seed: number): void {
  const rng = makeRng(seed * 71 + 3), bare = seed % 3 === 1, wood = color(0x5a4336), berry = color(0xb0332b);
  paint(g, (b, w) => {
    if (!bare) lump(b, w, [x, y + s * 0.24, z], [s * 0.7, s * 0.66, s * 0.64], seed, LEAF[seed % 3]!, { cap: 0.08, up: 0.86, soft: 0.35, detail: 2 });
    for (let i = 0; i < (bare ? 15 : 8); i++) {
      const a = i * 2.4 + seed, t = bare ? 0.15 + ((i * 0.31) % 1) * 0.75 : 0.45 + ((i * 0.31) % 1) * 0.6, l = s * rng.range(0.75, 1.05), o: P3 = [x + Math.cos(a) * s * 0.12, y - 0.05, z + Math.sin(a) * s * 0.12];
      const e: P3 = [o[0] + Math.cos(a) * Math.sin(t) * l, y + Math.cos(t) * l, o[2] + Math.sin(a) * Math.sin(t) * l];
      spike(b, o, e, 0.022, wood);
      if (!bare) continue;
      const m = mix3(o, e, 0.72);
      if (i % 2) spike(b, m, [m[0], m[1] + 0.09, m[2]], 0.05, berry);
      else pillow(w, [m[0], m[1] - 0.015, m[2]], 0.07 * s + 0.02, 0.05, 4);
    }
  });
}

/** Geschnittene Hecke entlang einer Linie, oben ein durchgehendes Schneepolster */
export function hedge(g: Geo, line: readonly XZ[], height: Height, tall = 0.85, wide = 0.27): void {
  const green = color(0x35513b), pts: { p: XZ; n: XZ }[] = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 0.55)), nor: XZ = [-(bz - az) / l, (bx - ax) / l];
    for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push({ p: [lerp(ax, bx, k / n), lerp(az, bz, k / n)], n: nor });
  }
  const ring = pts.map(({ p, n }, i): P3[] => {
    const y = height(p[0], p[1]), j = (k: number) => (noise2(p[0] * 2.3 + k * 9, p[1] * 2.3) - 0.5) * 0.17, end = i === 0 || i === pts.length - 1 ? 0.75 : 1;
    return ([[-1.05, -0.05], [-1.12, 0.5], [-0.85, 0.96], [0, 1.1], [0.85, 0.96], [1.12, 0.5], [1.05, -0.05]] as const).map(([u, v], k): P3 => {
      const q = (u * wide + j(k)) * end;
      return [p[0] + n[0] * q, y + v * tall + (v > 0.3 ? j(k + 3) * 0.7 : 0), p[1] + n[1] * q];
    });
  });
  for (let i = 1; i < ring.length; i += 6)
    paint(g, (b, w) => {
      for (let j = i; j < Math.min(ring.length, i + 6); j++) {
        const A = ring[j - 1]!, B = ring[j]!, n = pts[j]!.n;
        for (let k = 0; k < 6; k++) {
          const top = k === 2 || k === 3, sd = k < 3 ? -1 : 1;
          (top ? w : b).quad(A[k]!, A[k + 1]!, B[k + 1]!, B[k]!, [n[0] * sd, top ? 1.6 : 0.2, n[1] * sd], top ? SNOW : green.clone().multiplyScalar((k === 0 || k === 5 ? 0.6 : 0.95) + noise2(j * 1.9, k * 3 + i) * 0.3), 0.25);
        }
      }
      for (const [j, s] of [[0, -1], [ring.length - 1, 1]] as const) {
        if (j < i - 1 || j > i + 5) continue;
        const R = ring[j]!, n = pts[j]!.n, out: P3 = [n[1] * s, 0, -n[0] * s];
        for (let k = 1; k < 6; k++) b.tri(R[0]!, R[k]!, R[k + 1]!, out, green);
      }
    });
}

/** Schnittfläche mit hellem Holz und Jahrring */
function disc(s: Skin, o: P3, u: P3, v: P3, r: number, n: number, out: P3): void {
  const c0 = color(0xd2a873), c1 = color(0xb98a58), p = (k: number, q: number): P3 => add3(add3(o, u, Math.cos((k / n) * TAU) * r * q), v, Math.sin((k / n) * TAU) * r * q);
  for (let k = 0; k < n; k++) {
    s.tri(o, p(k, 0.6), p(k + 1, 0.6), out, c0);
    s.quad(p(k, 0.6), p(k, 1), p(k + 1, 1), p(k + 1, 0.6), out, c1);
  }
}
/** Baumstumpf mit Wurzelanlauf und halb zugeschneiter Schnittfläche */
export function stump(g: Geo, x: number, y: number, z: number, s: number, seed: number): void {
  const bark = color(0x54402f), n = 8, h = 0.34 * s;
  paint(g, (b, w) => {
    const p = (k: number, top: boolean): P3 => {
      const a = (k / n) * TAU, r = s * (top ? 0.27 : k % 2 ? 0.5 : 0.33);
      return [x + Math.cos(a) * r, y + (top ? h : -0.08), z + Math.sin(a) * r];
    };
    for (let k = 0; k < n; k++) b.quad(p(k, false), p(k + 1, false), p(k + 1, true), p(k, true), [Math.cos(((k + 0.5) / n) * TAU), 0.3, Math.sin(((k + 0.5) / n) * TAU)], bark.clone().multiplyScalar(k % 2 ? 0.85 : 1.1), 0.2);
    disc(b, [x, y + h, z], [1, 0, 0], [0, 0, 1], s * 0.27, n, [0, 1, 0]);
    const a = seed * 1.3;
    pillow(w, [x + Math.cos(a) * s * 0.1, y + h, z + Math.sin(a) * s * 0.1], s * 0.2, s * 0.13, 7);
  }, 0);
}
/** Umgestürzter Stamm; `plate` stellt den Wurzelteller auf */
export function log(g: Geo, x: number, z: number, ry: number, len: number, r: number, plate: boolean, height: Height): void {
  const d: P3 = [Math.cos(ry), 0, Math.sin(ry)], side: P3 = [-d[2], 0, d[0]], bark = color(0x5a4534), n = 4, N = 7;
  // Der Stamm bleibt gerade und liegt auf der höchsten Stelle auf
  const end = (u: number) => height(x + d[0] * u, z + d[2] * u), y0 = end(-len / 2), y1 = end(len / 2), rise = Math.max(0, end(0) - (y0 + y1) / 2);
  const y = (u: number) => lerp(y0, y1, u / len + 0.5) + rise;
  const at = (i: number, k: number, lift = 0): P3 => {
    const t = i / n, a = (k / N) * TAU, q = r * (1 - t * 0.32), u = (t - 0.5) * len;
    return [x + d[0] * u + side[0] * Math.cos(a) * q, y(u) + r * 0.55 + Math.sin(a) * q + lift, z + d[2] * u + side[2] * Math.cos(a) * q];
  };
  paint(g, (b, w) => {
    for (let i = 0; i < n; i++)
      for (let k = 0; k < N; k++) {
        const m = ((k + 0.5) / N) * TAU, out: P3 = [side[0] * Math.cos(m), Math.sin(m), side[2] * Math.cos(m)], top = Math.sin(m) > 0.7;
        const e = (j: number, q: number) => (top && q !== 0 ? 0.05 : top ? 0.02 : 0) * (j === 0 || j === n ? 0.5 : 1);
        (top ? w : b).quad(at(i, k, e(i, 1)), at(i, k + 1, e(i, 1)), at(i + 1, k + 1, e(i + 1, 1)), at(i + 1, k, e(i + 1, 1)), out, top ? SNOW : bark.clone().multiplyScalar(0.8 + ((k * 5 + i * 3) % 4) * 0.12), 0.3);
      }
    const E: P3 = [x + d[0] * len * 0.5, y(len * 0.5) + r * 0.55, z + d[2] * len * 0.5], A: P3 = [x - d[0] * len * 0.5, y(-len * 0.5) + r * 0.55, z - d[2] * len * 0.5];
    disc(b, E, side, [0, 1, 0], r * 0.68, N, d);
    if (!plate) disc(b, A, side, [0, 1, 0], r, N, [-d[0], 0, -d[2]]);
    else {
      const R = r * 2.7, earth = color(0x3f2f25), p = (k: number, q: number, f: number): P3 => {
        const a = (k / 9) * TAU, s = R * q * (k % 2 ? 1 : 0.68);
        return [A[0] - d[0] * f + side[0] * Math.cos(a) * s, A[1] + Math.sin(a) * s, A[2] - d[2] * f + side[2] * Math.cos(a) * s];
      };
      for (let k = 0; k < 9; k++) {
        const m = ((k + 0.5) / 9) * TAU, out: P3 = [side[0] * Math.cos(m), Math.sin(m), side[2] * Math.cos(m)];
        b.tri([A[0] - d[0] * 0.16, A[1], A[2] - d[2] * 0.16], p(k, 1, 0.1), p(k + 1, 1, 0.1), [-d[0], 0, -d[2]], earth);
        b.tri(A, p(k, 1, 0), p(k + 1, 1, 0), d, earth);
        (out[1] > 0.6 ? w : b).quad(p(k, 1, 0), p(k + 1, 1, 0), p(k + 1, 1, 0.1), p(k, 1, 0.1), out, out[1] > 0.6 ? SNOW : bark);
      }
    }
    // Aststümpfe
    for (let i = 0; i < 3; i++) {
      const u = (i * 0.27 - 0.2) * len, a = i % 2 ? 0.5 : 2.5, o: P3 = [x + d[0] * u, y(u) + r * 0.55, z + d[2] * u];
      spike(b, o, [o[0] + side[0] * Math.cos(a) * r * 2.6 + d[0] * 0.15, o[1] + Math.sin(a) * r * 2.4, o[2] + side[2] * Math.cos(a) * r * 2.6 + d[2] * 0.15], r * 0.3, bark);
    }
  }, 0);
}

/** Schilfhorst: Halme, geknickte Blätter und Kolben mit Schneemützchen */
export function reeds(g: Geo, x: number, y: number, z: number, s: number, seed: number): void {
  const rng = makeRng(seed * 17 + 5), straw = [0xb79c62, 0xa3874f, 0xc7ae76].map(color), cob = color(0x5a3a24);
  paint(g, (b, w) => {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + seed, r = s * 0.42 * Math.sqrt(i / 9), o: P3 = [x + Math.cos(a) * r, y - 0.1, z + Math.sin(a) * r], h = s * rng.range(0.7, 1.15), lean = rng.range(0.04, 0.26);
      const e: P3 = [o[0] + Math.cos(a) * lean, o[1] + h, o[2] + Math.sin(a) * lean], c = straw[i % 3]!;
      spike(b, o, e, 0.022, c);
      if (i % 3 === 1) {
        const k: P3 = [e[0] + Math.cos(a) * 0.3, e[1] - 0.2, e[2] + Math.sin(a) * 0.3];
        spike(b, mix3(o, e, 0.8), k, 0.028, c);
      }
      if (i % 3) continue;
      const m = mix3(o, e, 0.78), q = 0.042, t = 0.2;
      for (let k = 0; k < 4; k++) {
        const u = (k / 4) * TAU, v = ((k + 1) / 4) * TAU, p = (n: number, f: number): P3 => [m[0] + Math.cos(n) * q, m[1] + f, m[2] + Math.sin(n) * q];
        b.quad(p(u, 0), p(v, 0), p(v, t), p(u, t), [Math.cos((u + v) / 2), 0, Math.sin((u + v) / 2)], cob, 0.4);
      }
      pillow(w, [m[0], m[1] + t - 0.01, m[2]], q * 1.25, 0.05, 4);
    }
  }, 0);
}

/** Gefrorene Pfütze mit weißem Reifrand; nur auf ebenem Boden */
export function puddle(g: Geo, x: number, z: number, s: number, seed: number, height: Height): void {
  const ice = color(0x86a6ba), deep = color(0x6b8ea6), n = 10;
  const p = (k: number, q: number, f: number): P3 => {
    const a = (k / n) * TAU, r = s * q * (0.75 + noise2(Math.cos(a) * 1.3 + seed * 5, Math.sin(a) * 1.3) * 0.5), px = x + Math.cos(a) * r * 1.35, pz = z + Math.sin(a) * r;
    return [px, height(px, pz) + f, pz];
  };
  paint(g, (b, w) => {
    for (let k = 0; k < n; k++) {
      b.tri([x, height(x, z) + 0.035, z], p(k, 0.6, 0.035), p(k + 1, 0.6, 0.035), [0, 1, 0], deep, 0.9);
      b.quad(p(k, 0.6, 0.035), p(k, 1, 0.04), p(k + 1, 1, 0.04), p(k + 1, 0.6, 0.035), [0, 1, 0], ice, 0.9);
      w.quad(p(k, 1, 0.04), p(k, 1.22, -0.02), p(k + 1, 1.22, -0.02), p(k + 1, 1, 0.04), [0, 1, 0], k % 2 ? SNOW : SNOW_SHADE);
    }
  }, 0);
}
