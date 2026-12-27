import type * as THREE from 'three';
import { TAU, lerp, makeRng, type Rng } from '../../core/math.ts';
import { SNOW, Skin, add3, color, cross3, mix3, unit3, type P3, type TreeShape } from './skin.ts';

/** Aststück; `order` 0 Stamm, 1 Hauptast, 2 Ast, 3 Zweig */
type Limb = { a: P3; b: P3; ra: number; rb: number; order: number; tip: boolean; rank: number; inner: boolean };

const UP: P3 = [0, 1, 0];
/** Zwei Richtungen quer zum Ast: waagrecht und nach oben */
function frame(a: P3, b: P3): { side: P3; up: P3; slope: number } {
  const d = unit3([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const side = Math.abs(d[1]) > 0.98 ? ([1, 0, 0] as P3) : unit3(cross3(d, UP));
  return { side, up: unit3(cross3(side, d)), slope: Math.abs(d[1]) };
}
/** Stammstück mit waagrechten Ringen, damit Stücke ohne Fuge aneinanderstoßen */
function tube(s: Skin, l: Limb, n: number, c: THREE.Color): void {
  const ring = (o: P3, r: number, k: number): P3 => [o[0] + Math.cos((k / n) * TAU) * r, o[1], o[2] + Math.sin((k / n) * TAU) * r];
  for (let k = 0; k < n; k++) {
    const m = ((k + 0.5) / n) * TAU;
    s.quad(ring(l.a, l.ra, k), ring(l.a, l.ra, k + 1), ring(l.b, l.rb, k + 1), ring(l.b, l.rb, k), [Math.cos(m), 0, Math.sin(m)], c, 0.4);
  }
}
/**
 * Ast mit flacher Oberseite: Der Schnee ist ein Grat auf genau dieser Fläche und kann deshalb nie schweben.
 * Steile Stücke bleiben nackt.
 */
function limb(bark: Skin, snow: Skin, l: Limb, c: THREE.Color, thick: number): void {
  const { side, up, slope } = frame(l.a, l.b), white = slope < 0.86, k = white ? thick * (1 - slope * 0.55) : 0;
  const L = (o: P3, r: number) => add3(add3(o, side, -r), up, r * 0.35), R = (o: P3, r: number) => add3(add3(o, side, r), up, r * 0.35), B = (o: P3, r: number) => add3(o, up, -r);
  const T = (o: P3, r: number) => add3(o, up, r * (0.9 + k)), { a, b, ra, rb } = l, down: P3 = [-up[0], -up[1], -up[2]];
  const left = add3([-side[0], -side[1], -side[2]], down, 0.7), right = add3(side, down, 0.7);
  bark.quad(L(a, ra), B(a, ra), B(b, rb), L(b, rb), left, c, 0.25);
  bark.quad(R(a, ra), B(a, ra), B(b, rb), R(b, rb), right, c, 0.25);
  const q = white ? snow : bark, qc = white ? SNOW : c;
  // Dünne Äste tragen nur auf der Wetterseite, sonst verschwinden sie vor dem weißen Boden.
  const lee = white && l.order > 1;
  (lee ? bark : q).quad(L(a, ra), T(a, ra), T(b, rb), L(b, rb), add3(up, side, -0.5), lee ? c : qc, 0.25);
  q.quad(R(a, ra), T(a, ra), T(b, rb), R(b, rb), add3(up, side, 0.5), qc, 0.25);
}
/** Dünner Zweig: Dorn mit drei Seiten, die obere trägt Reif */
function twig(bark: Skin, snow: Skin, l: Limb, c: THREE.Color, wide = 1): void {
  const { side, up, slope } = frame(l.a, l.b), r = l.ra * wide;
  const L = add3(l.a, side, -r), R = add3(l.a, side, r), B = add3(l.a, up, -r * 1.3);
  if (slope < 0.8 && l.rank % 3 === 0) snow.tri(L, R, l.b, up, SNOW, 0.3);
  else bark.tri(L, R, l.b, up, c, 0.3);
  bark.tri(L, B, l.b, add3([-side[0], -side[1], -side[2]], up, -0.6), c, 0.3);
  bark.tri(R, B, l.b, add3(side, up, -0.6), c, 0.3);
}

type Crown = {
  seed: number; trunk: number; r: number; limbs: number;
  /** Länge der Hauptäste, Neigung gegen die Senkrechte, Biegung nach oben (+) oder unten (−) */
  reach: number; lean: number; bend: number;
  /** Stamm läuft bis zum Wipfel durch */
  leader: boolean; twigs: number; hang: number; bark: number; rod: number; crook: number;
};

function grow(c: Crown): Limb[] {
  const rng = makeRng(c.seed), out: Limb[] = [];
  let rank = 0;
  const put = (a: P3, b: P3, ra: number, rb: number, order: number, tip = false, inner = false) => out.push({ a, b, ra, rb, order, tip, inner, rank: rank++ });
  const dir = (az: number, tilt: number): P3 => [Math.cos(az) * Math.sin(tilt), Math.cos(tilt), Math.sin(az) * Math.sin(tilt)];
  const off = (): number => (rng() - 0.5) * c.crook;
  const knee: P3 = [off() * 0.4, c.trunk * 0.55, off() * 0.4], fork: P3 = [off() * 0.5, c.trunk, off() * 0.5];
  put([0, -0.25, 0], knee, c.r * 1.25, c.r * 0.9, 0);
  put(knee, fork, c.r * 0.9, c.r * 0.72, 0);
  const crown = 4.4 - c.trunk;
  const top: P3 = [fork[0] + off(), 4.4, fork[2] + off()];
  const m = c.leader ? add3(mix3(fork, top, 0.5), [off(), 0, off()], 0.3) : top;
  const along = (t: number): P3 => (t < 0.5 ? mix3(fork, m, t * 2) : mix3(m, top, t * 2 - 1));
  if (c.leader) {
    put(fork, m, c.r * 0.72, c.r * 0.4, 1);
    put(m, top, c.r * 0.4, 0.015, 1, true);
  }
  for (let i = 0; i < c.limbs; i++) {
    const az = i * 2.4 + rng() * 0.5, u = c.leader ? i / c.limbs : 0, from = c.leader ? along(u * 0.86) : fork;
    const len = c.reach * (1 - u * 0.62) * rng.range(0.88, 1.12), tilt = c.leader ? c.lean : lerp(c.lean * 0.35, c.lean, (i + 0.7) / c.limbs), r0 = c.r * (c.leader ? 0.36 : 0.52) * (1 - u * 0.4);
    let p = from, az1 = az, tl = tilt, r = r0;
    const parts = 3;
    for (let k = 0; k < parts; k++) {
      const l = (len / parts) * (k ? 0.95 : 1.15), q = add3(p, dir(az1, tl), l), r1 = r0 * (1 - (k + 1) / (parts + 0.35));
      put(p, q, r, r1, 1, k === parts - 1, k > 0);
      // Äste zweiter Ordnung wechseln die Seite
      const n = k === 0 && c.leader ? 1 : 2;
      for (let j = 0; j < n; j++) {
        const sd = (j + k + i) % 2 ? 1 : -1, s0 = mix3(p, q, 0.35 + j * 0.45 + rng() * 0.1), a2 = az1 + sd * rng.range(0.55, 1), t2 = tl + rng.range(-0.25, 0.25) - c.bend * 0.2, l2 = len * rng.range(0.32, 0.46);
        const m2 = add3(s0, dir(a2, t2), l2 * 0.55), e2 = add3(add3(m2, dir(a2 + off(), t2 - c.bend * 0.55), l2 * 0.72), UP, -c.hang * l2 * 0.4), rr = r1 * 0.5 + 0.005;
        put(s0, m2, rr, rr * 0.66, 2);
        put(m2, e2, rr * 0.66, 0.01, 2, true);
        for (let v = 0; v < c.twigs; v++) spray(rng, v % 2 ? m2 : mix3(m2, e2, 0.55), a2 + (v % 2 ? sd : -sd) * rng.range(0.4, 0.9), t2 - c.bend * 0.3, l2 * rng.range(0.75, 1.15));
      }
      p = q;
      r = r1;
      tl -= c.bend * 0.32;
      az1 += off() * 1.2;
    }
    for (let v = 0; v < 2; v++) spray(rng, p, az1 + (v ? 0.5 : -0.5), tl, len * 0.24);
  }
  function spray(q: Rng, a: P3, az: number, tilt: number, len: number): void {
    const b = add3(a, dir(az, Math.max(0.05, tilt)), len), e: P3 = [b[0], b[1] - c.hang * len * (0.7 + q() * 0.6), b[2]];
    put(a, e, 0.009, 0, 3, true);
  }
  // Auf Sollhöhe bringen, damit die Stufenwahl für alle Bäume gleich rechnet
  const high = Math.max(...out.map((l) => l.b[1])), k = crown / (high - c.trunk);
  const fit = (p: P3): P3 => (p[1] <= c.trunk ? p : [p[0], c.trunk + (p[1] - c.trunk) * k, p[2]]);
  return out.map((l) => ({ ...l, a: fit(l.a), b: fit(l.b) }));
}

type Trim = (bark: Skin, snow: Skin, limbs: readonly Limb[], level: 0 | 1 | 2) => void;
const broad = (c: Crown, trim?: Trim): TreeShape => {
  let limbs: Limb[] | null = null;
  return (g, level) => {
    limbs ??= grow(c);
    const bark = new Skin(), snow = new Skin(), B = color(c.bark), fine = color(c.rod);
    let shown: readonly Limb[] = limbs;
    if (level === 0)
      for (const l of limbs) {
        if (l.order === 0) tube(bark, l, 7, B);
        else if (l.order === 1) limb(bark, snow, l, B, 0.9);
        else if (l.order === 2 && !l.tip) limb(bark, snow, l, fine, 1.3);
        else twig(bark, snow, l, fine, l.order === 2 ? 1 : 1.1);
      }
    else {
      // Dieselben Äste, nur weniger: Reisig entfällt, der Rest wird entsprechend kräftiger.
      let from: P3 | null = null;
      // Das Reisig bildet den Umriss. Wo es entfällt, streckt sich die Krone auf dieselbe Höhe und Breite.
      const k = (4.4 - c.trunk) / (Math.max(...limbs.filter((l) => l.order < 3).map((l) => l.b[1])) - c.trunk);
      const wide = (p: P3): P3 => (p[1] <= c.trunk ? p : [p[0] * k, c.trunk + (p[1] - c.trunk) * k, p[2] * k]);
      const far = (shown = limbs.map((l) => ({ ...l, a: wide(l.a), b: wide(l.b) })));
      for (const l of far) {
        if (l.order === 0) tube(bark, l, level === 1 ? 5 : 3, B);
        else if (level === 1) {
          if (l.order === 1 && !l.tip && !l.inner) limb(bark, snow, l, B, 1.2);
          else if (l.order === 1) twig(bark, snow, { ...l, b: l.tip ? l.b : add3(l.b, [l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]], 0.4) }, B, 1.1);
          else if (l.order === 2 && !l.tip) twig(bark, snow, { ...l, b: far[l.rank + 1]!.b }, fine, 1.6);
        } else if (l.order === 1) {
          // Von fern: je Hauptast ein Dorn, dazu wenige Seitenäste
          from ??= l.a;
          if (!l.tip) continue;
          twig(bark, snow, { ...l, a: from, b: add3(l.b, [l.b[0] - from[0], l.b[1] - from[1], l.b[2] - from[2]], 0.08), ra: c.r * 0.42 }, B);
          from = null;
        } else if (l.order === 2 && !l.tip && l.rank % 3 === 0) twig(bark, snow, { ...l, b: far[l.rank + 1]!.b, ra: 0.055 }, fine);
      }
    }
    trim?.(bark, snow, shown, level);
    bark.into(g, 0);
    snow.into(g, 1);
  };
};

/** Kleines Kissen, das in einer Gabel oder auf einem Kopf liegt */
export function pillow(s: Skin, o: P3, r: number, h: number, n: number, c: THREE.Color = SNOW): void {
  const p = (k: number, q: number, y: number): P3 => [o[0] + Math.cos((k / n) * TAU) * r * q, o[1] + y, o[2] + Math.sin((k / n) * TAU) * r * q];
  for (let k = 0; k < n; k++) {
    const m = ((k + 0.5) / n) * TAU, out: P3 = [Math.cos(m), 0.9, Math.sin(m)];
    s.quad(p(k, 1, 0), p(k + 1, 1, 0), p(k + 1, 0.72, h * 0.75), p(k, 0.72, h * 0.75), out, c, 0.5);
    s.tri(p(k, 0.72, h * 0.75), p(k + 1, 0.72, h * 0.75), [o[0], o[1] + h, o[2]], [0, 1, 0], c, 0.5);
  }
}

/** Linde: kurzer Stamm, runde weite Krone */
export const linde = broad({ seed: 5, trunk: 1.2, r: 0.18, limbs: 8, reach: 2.05, lean: 1.3, bend: 0.36, leader: false, twigs: 2, hang: 0, bark: 0x5b483c, rod: 0x6b5344, crook: 0.55 });
/** Birke: heller, durchgehender Stamm mit hängendem Reisig */
export const birke = broad({ seed: 9, trunk: 1.1, r: 0.105, limbs: 9, reach: 1.45, lean: 0.75, bend: 0.12, leader: true, twigs: 1, hang: 0.8, bark: 0xd8d3ca, rod: 0x6a5048, crook: 0.3 }, (bark, _, limbs, level) => {
  if (level) return;
  const ink = color(0x39322d), rng = makeRng(3);
  for (const l of limbs.slice(0, 2))
    for (let i = 0; i < 4; i++) {
      const o = mix3(l.a, l.b, 0.25 + i * 0.2), r = lerp(l.ra, l.rb, 0.25 + i * 0.2) * 1.04, a = rng() * TAU, w = 0.5;
      const p = (q: number, y: number): P3 => [o[0] + Math.cos(q) * r, o[1] + y, o[2] + Math.sin(q) * r];
      bark.tri(p(a - w, 0), p(a + w, 0.01), p(a, 0.05), [Math.cos(a), 0, Math.sin(a)], ink);
    }
});
/** Obstbaum: niedrig, krumm, ein paar vergessene Äpfel. Wird mit Größe 0,5 bis 0,65 gepflanzt. */
export const obstbaum = broad({ seed: 16, trunk: 1.35, r: 0.27, limbs: 5, reach: 2.7, lean: 1.15, bend: 0.85, leader: false, twigs: 1, hang: 0, bark: 0x5f5046, rod: 0x6a5444, crook: 1 }, (bark, _, limbs, level) => {
  if (level === 2) return;
  const red = color(0xb93227);
  limbs.filter((l) => l.order === 2 && l.tip).forEach((l, i) => {
    if (i % 4) return;
    const o: P3 = [l.a[0], l.a[1] - 0.2, l.a[2]], r = 0.13;
    const v: P3[] = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]].map((q) => add3(o, q as unknown as P3));
    for (let k = 0; k < 4; k++) {
      const a = v[k]!, b = v[(k + 1) % 4]!, m = mix3(a, b, 0.5), out: P3 = [m[0] - o[0], 0, m[2] - o[2]];
      bark.tri(a, b, [o[0], o[1] + r, o[2]], add3(out, UP, 0.1), red, 0.6);
      bark.tri(a, b, [o[0], o[1] - r, o[2]], add3(out, UP, -0.1), red, 0.6);
    }
  });
});

/** Kopfweide: dicker Stumpf mit Knollenkopf, daraus gerade Ruten. Wird mit Größe 0,55 bis 0,75 gepflanzt. */
export const kopfweide: TreeShape = (g, level) => {
  const bark = new Skin(), snow = new Skin(), rng = makeRng(44), B = color(0x5c4c3e), rod = color(0x9a6a38);
  const n = level === 0 ? 8 : level === 1 ? 6 : 4, prof: readonly (readonly [number, number])[] = level === 2 ? [[0.42, -0.3], [0.34, 1.3], [0.62, 1.95]] : [[0.5, -0.3], [0.38, 0.3], [0.33, 1.1], [0.5, 1.5], [0.64, 1.8], [0.5, 2.1]];
  const at = (k: number, i: number): P3 => {
    const a = (k / n) * TAU, [r, y] = prof[i]!, q = r * (1 + (level === 2 ? 0 : Math.sin((k % n) * 2.6 + i * 1.7) * 0.13));
    return [Math.cos(a) * q + (y > 1 ? 0.06 : 0), y, Math.sin(a) * q];
  };
  for (let i = 1; i < prof.length; i++)
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * TAU;
      bark.quad(at(k, i - 1), at(k + 1, i - 1), at(k + 1, i), at(k, i), [Math.cos(a), prof[i]![0] < prof[i - 1]![0] ? 0.6 : -0.2, Math.sin(a)], B, 0.25);
    }
  pillow(snow, [0.06, level === 2 ? 1.93 : 2.02, 0], 0.6, 0.3, level === 0 ? 8 : 4);
  const rods = level === 0 ? 34 : level === 1 ? 20 : 9;
  for (let i = 0; i < rods; i++) {
    const a = i * 2.4, u = Math.sqrt((i + 0.5) / rods), s = 0.12 + u * 0.78 + (rng() - 0.5) * 0.12, len = 2.25 * (1.06 - u * 0.24) * (0.94 + rng() * 0.12);
    const p: P3 = [0.06 + Math.cos(a) * u * 0.46, 2.05 - u * 0.2, Math.sin(a) * u * 0.46], q: P3 = [p[0] + Math.cos(a) * Math.sin(s) * len, p[1] + Math.cos(s) * len, p[2] + Math.sin(a) * Math.sin(s) * len];
    twig(bark, snow, { a: p, b: q, ra: 0.034, rb: 0, order: 3, tip: true, rank: i, inner: false }, rod, level === 0 ? 1 : level === 1 ? 1.35 : 2);
  }
  bark.into(g, 0.1);
  snow.into(g, 1);
};
