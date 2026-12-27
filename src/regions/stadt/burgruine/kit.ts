import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';

/** Farben und Mauerwerk der Ruine. */
export const F = {
  stein: [0x87807a, 0x7a736d, 0x948b81, 0x8b8378, 0x756f6b, 0x9a9084], werkstein: 0xada293, werksteinDunkel: 0x968b7d, fugen: 0x5d5752,
  schnee: 0xe6edf6, brett: 0x8f6540, brettHell: 0xb98a56, brettDunkel: 0x5f412a, rinde: 0x4a3222, schnitt: 0xd2a56c, eisen: 0x2f3338, russ: 0x231d1a,
  pappe: 0xc39a63, pappeHell: 0xc9a470, erde: 0x54463a, glut: 0xff6a24, flamme: 0xff8a2c, kern: 0xffd27a, warm: 0xffb765, rot: 0xb8352c, creme: 0xf0e4c8, blau: 0x3f6d94, senf: 0xd29a3a, stroh: 0xc9a65c,
} as const;
const EFEU = [0x213f29, 0x2c5030, 0x1a3323, 0x3a5c33, 0x5a4a30] as const;
/** Trocken: hier bleibt kein Schnee liegen. */
export const DRY: Opt = { snow: 0 };

/** Fester Zufall aus zwei ganzen Zahlen, 0…1 */
export const wurf = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7 + 17.3) * 43758.5453;
  return v - Math.floor(v);
};
const wahl = <T>(l: readonly T[], r: number): T => l[Math.min(l.length - 1, Math.floor(r * l.length))]!;

/** Sammelt Flächen mit eigener Farbe. Jede zeigt vom Punkt `weg` fort. */
export class Netz {
  private pos: number[] = [];
  private col: number[] = [];
  private c = new THREE.Color();
  tri(a: V3, b: V3, c: V3, farbe: number, weg: V3): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const s = (uy * vz - uz * vy) * (a[0] - weg[0]) + (uz * vx - ux * vz) * (a[1] - weg[1]) + (ux * vy - uy * vx) * (a[2] - weg[2]);
    this.pos.push(...a, ...(s < 0 ? c : b), ...(s < 0 ? b : c));
    this.c.set(farbe);
    for (let i = 0; i < 3; i++) this.col.push(this.c.r, this.c.g, this.c.b);
  }
  viereck(a: V3, b: V3, c: V3, d: V3, farbe: number, weg: V3): void {
    this.tri(a, b, c, farbe, weg);
    this.tri(a, c, d, farbe, weg);
  }
  /** Sechsflächner: Ecken 0…3 einer Seite im Umlauf, 4…7 gegenüber */
  block(p: readonly V3[], farbe: number): void {
    const m: V3 = [0, 1, 2].map((k) => p.reduce((s, q) => s + q[k]!, 0) / 8) as unknown as V3;
    for (const [a, b, c, d] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]] as const) this.viereck(p[a]!, p[b]!, p[c]!, p[d]!, farbe, m);
  }
  in(g: Geo, o?: Opt): void {
    if (!this.pos.length) return;
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    b.computeVertexNormals();
    g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, o);
  }
}

/** Ort im Mauerwerk: `u` längs, `v` Höhe, `s` 0 Innenseite … 1 Außenseite, `p` Vorsprung aus der jeweiligen Seite */
export type Wand = (u: number, v: number, s: number, p?: number) => V3;
/** Gerade Wand von (ax, az) nach (bx, bz), u in Einheiten. Die Außenseite liegt rechts der Laufrichtung. */
export function gerade(ax: number, az: number, bx: number, bz: number, dick: number): { at: Wand; lang: number } {
  const lang = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / lang, dz = (bz - az) / lang;
  return { lang, at: (u, v, s, p = 0) => {
    const o = (s - 0.5) * dick + (s > 0.5 ? p : -p);
    return [ax + dx * u - dz * o, v, az + dz * u + dx * o];
  } };
}
export type Loch = { readonly u0: number; readonly u1: number; readonly v0: number; readonly v1: number };
export type Mauer = {
  readonly at: Wand; readonly u0: number; readonly u1: number;
  /** Höhe der Mauerkrone und Fuß (unter dem Boden) an der Stelle u */
  readonly krone: (u: number) => number; readonly fuss: (u: number) => number;
  /** Steinlänge in Einheiten von u */
  readonly stein: number; readonly keim: number;
  readonly loch?: readonly Loch[];
  /** Hier fehlen die Steine der Außenseite. */
  readonly kahl?: Loch;
  /** Geschlossener Ring */
  readonly rund?: boolean;
  /** Innenseite glatt statt Stein für Stein vortretend */
  readonly glattInnen?: boolean;
};
export const LAGE = 0.4;

/** Mauer aus einzelnen Steinen im Verband. Krone, Löcher und Bruchkanten sind geschlossen, auf offenen Steinen liegt Schnee. */
export const mauer = (g: Geo, m: Mauer): void => steine(g, m, false);
/** Nahstufe derselben Mauer: Zwei von drei Steinen treten mit gefasten Kanten vor. */
export const relief = (g: Geo, m: Mauer): void => steine(g, m, true);
function steine(g: Geo, m: Mauer, nah: boolean): void {
  const netz = new Netz(), weiss = new Netz(), { at } = m, lang = m.u1 - m.u0, n = Math.max(1, Math.round(lang / m.stein));
  const im = (l: Loch, u: number, v: number): boolean => u > l.u0 && u < l.u1 && v > l.v0 && v < l.v1;
  const um = (u: number): number => (m.rund ? m.u0 + ((((u - m.u0) % lang) + lang) % lang) : u);
  const fest = (u0: number, v: number): boolean => {
    const u = um(u0);
    return u >= m.u0 && u <= m.u1 && v < m.krone(u) && v > m.fuss(u) - LAGE && !m.loch?.some((l) => im(l, u, v));
  };
  let tief = Infinity, hoch = -Infinity;
  for (let i = 0; i <= 60; i++) { const u = m.u0 + (lang * i) / 60; tief = Math.min(tief, m.fuss(u)); hoch = Math.max(hoch, m.krone(u)); }
  for (let c = Math.floor(tief / LAGE); c * LAGE < hoch; c++) {
    const v0 = c * LAGE, v1 = v0 + LAGE, vm = (v0 + v1) / 2, halb = c & 1 ? 0.5 : 0;
    const fuge = (i: number): number => {
      const k = m.rund ? ((i % n) + n) % n : i;
      return m.u0 + (lang * (i + halb + (wurf(k, c + m.keim) - 0.5) * 0.36)) / n;
    };
    for (let i = m.rund ? 0 : -1; i < n; i++) {
      const cut = [fuge(i), fuge(i + 1)];
      if (!m.rund) { cut[0] = i < 0 || (i === 0 && !halb) ? m.u0 : cut[0]!; cut[1] = i === n - 1 ? m.u1 : cut[1]!; }
      if (cut[1]! - cut[0]! < 1e-3 || (!m.rund && i < 0 && !halb)) continue;
      for (const l of m.loch ?? []) if (vm > l.v0 && vm < l.v1) for (const e of [l.u0, l.u1]) for (const q of m.rund ? [e, e + lang] : [e]) if (q > cut[0]! + 1e-3 && q < cut[cut.length - 1]! - 1e-3) cut.push(q);
      cut.sort((a, b) => a - b);
      for (let k = 1; k < cut.length; k++) {
        const a = cut[k - 1]!, b = cut[k]!, um2 = (a + b) / 2;
        if (!fest(um2, vm)) continue;
        const r = wurf(i * 7 + k, c * 3 + m.keim), farbe = wahl(F.stein, r), mitte = at(um2, vm, 0.5), rand = m.kahl && im(m.kahl, um(um2), vm) ? 0.7 : 1, eu = Math.min((0.03 * (b - a)) / Math.max(0.05, Math.hypot(at(b, vm, 1)[0] - at(a, vm, 1)[0], at(b, vm, 1)[2] - at(a, vm, 1)[2])), (b - a) * 0.3);
        for (const s of [1, 0]) {
          if (s && m.kahl && im(m.kahl, um(um2), vm)) continue;
          const A = at(a, v0, s), B = at(b, v0, s), C = at(b, v1, s), D = at(a, v1, s), z = wurf(i + 31 * s, c * 5 + m.keim);
          if (!nah) { netz.viereck(A, B, C, D, farbe, mitte); continue; }
          if (z < 0.36 || (!s && m.glattInnen)) continue;
          const p = 0.03 + (z - 0.36) ** 2 * 0.16;
          const a1 = at(a + eu, v0 + 0.03, s, p), b1 = at(b - eu, v0 + 0.03, s, p), c1 = at(b - eu, v1 - 0.03, s, p), d1 = at(a + eu, v1 - 0.03, s, p);
          netz.viereck(a1, b1, c1, d1, farbe, mitte);
          netz.viereck(A, B, b1, a1, F.fugen, mitte); netz.viereck(B, C, c1, b1, F.fugen, mitte); netz.viereck(C, D, d1, c1, farbe, mitte); netz.viereck(D, A, a1, d1, F.fugen, mitte);
        }
        if (nah) continue;
        const d = (b - a) * 0.08, oben = [a + d, um2, b - d].filter((u) => !fest(u, vm + LAGE)).length;
        // Im Rund stoßen die Lagen als Vielecke aneinander: Ihre Oberseiten schließen die Schlitze dazwischen.
        if (oben || m.rund) {
          netz.viereck(at(a, v1, 0), at(b, v1, 0), at(b, v1, rand), at(a, v1, rand), farbe, mitte);
          // Schneehaube, nur wo wirklich Himmel ist
          if (oben === 3 && r > 0.12 && !m.loch?.some((l) => im(l, um(um2), vm + LAGE))) {
            const h = 0.07 + wurf(i, c + 91) * 0.1, q = (b - a) * 0.12;
            const u4 = [at(a, v1, 0, 0.03), at(b, v1, 0, 0.03), at(b, v1, 1, 0.03), at(a, v1, 1, 0.03)], o4 = [at(a + q, v1 + h, 0, -0.06), at(b - q, v1 + h, 0, -0.06), at(b - q, v1 + h, 1, -0.06), at(a + q, v1 + h, 1, -0.06)];
            weiss.viereck(o4[0]!, o4[1]!, o4[2]!, o4[3]!, F.schnee, mitte);
            for (let w = 0; w < 4; w++) weiss.viereck(u4[w]!, u4[(w + 1) % 4]!, o4[(w + 1) % 4]!, o4[w]!, F.schnee, mitte);
          }
        }
        if ([a + d, b - d].some((u) => !fest(u, vm - LAGE))) netz.viereck(at(a, v0, 0), at(b, v0, 0), at(b, v0, 1), at(a, v0, 1), farbe, mitte);
        for (const [u, t] of [[a, a - 0.01], [b, b + 0.01]] as const) if (!fest(t, vm)) netz.viereck(at(u, v0, 0), at(u, v0, 1), at(u, v1, 1), at(u, v1, 0), farbe, mitte);
      }
    }
  }
  netz.in(g, { snow: 0.8 });
  weiss.in(g);
}

/** Rundbogen aus Keilsteinen in der xy-Ebene, Mitte (x, y), dazu die Zwickel bis zum rechteckigen Loch darüber */
export function bogen(g: Geo, x: number, y: number, z: number, r: number, stark: number, tief: number, loch: { halb: number; hoch: number }, n: number, schluss = 0): void {
  const netz = new Netz(), t = tief / 2 - 0.05;
  const am = (a: number, q: number, w: number): V3 => [x + Math.cos(a) * q, y + Math.sin(a) * q, z + w];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI + 0.012, b = ((i + 1) / n) * Math.PI - 0.012, mitte = i === (n - 1) / 2, k = r + stark + (mitte ? schluss : wurf(i, 5) * 0.05), w = tief / 2 + (mitte && schluss ? 0.05 : 0);
    netz.block([am(a, r, w), am(b, r, w), am(b, k, w), am(a, k, w), am(a, r, -w), am(b, r, -w), am(b, k, -w), am(a, k, -w)], i % 2 ? F.werkstein : F.werksteinDunkel);
  }
  // Zwickel
  const m = 12, rand = (a: number): V3 => {
    const c = Math.cos(a), s = Math.sin(a), k = Math.min(loch.halb / Math.max(1e-6, Math.abs(c)), loch.hoch / Math.max(1e-6, s));
    return [x + c * k, y + s * k, z];
  };
  for (let i = 0; i < m; i++) for (const s of [1, -1]) {
    const a = (i / m) * Math.PI, b = ((i + 1) / m) * Math.PI, A = rand(a), B = rand(b), w = s * t, q = r + 0.02;
    netz.viereck(am(a, q, w), am(b, q, w), [B[0], B[1], z + w], [A[0], A[1], z + w], F.stein[1], [x, y, z]);
    const ecke = Math.atan2(loch.hoch, loch.halb);
    for (const e of [ecke, Math.PI - ecke]) if (e > a && e < b) { const E = rand(e); netz.tri([A[0], A[1], z + w], [E[0], E[1], z + w], [B[0], B[1], z + w], F.stein[1], [x, y, z]); }
  }
  netz.in(g, { snow: 0.8 });
}

/** Efeu: Blätter auf der Außenseite, `wo` liefert (u, v) oder null, wo nichts wächst */
export function efeu(g: Geo, at: Wand, wo: (r: (k: number) => number) => readonly [number, number] | null, n: number, gross: number, keim: number, s = 1): void {
  const netz = new Netz();
  for (let i = 0; i < n; i++) {
    const r = (k: number): number => wurf(i * 13 + k, keim), p = wo(r);
    if (!p) continue;
    const [u, v] = p, h = 0.09 + r(5) * 0.07, m = at(u, v, s, h), w = at(u, v, s, h - 1), e = at(u + 0.01, v, s, h);
    const l = Math.hypot(e[0] - m[0], e[2] - m[2]) || 1, tx = (e[0] - m[0]) / l, tz = (e[2] - m[2]) / l, nx = m[0] - w[0], nz = m[2] - w[2], k = gross * (0.7 + r(6) * 0.6), a = (r(7) - 0.5) * 1.6, c = Math.cos(a), q = Math.sin(a);
    // Herzform grob als Raute, Spitze nach unten und vom Stein weg
    const o = (x: number, y: number, z: number): V3 => [m[0] + tx * (x * c - y * q) * k + nx * z * k, m[1] + (x * q + y * c) * k, m[2] + tz * (x * c - y * q) * k + nz * z * k];
    const A = o(0, 0.4, 0), B = o(0.48, 0.12, 0.12), C = o(0, -0.62, 0.3), D = o(-0.48, 0.12, 0.12), f = wahl(EFEU, r(8));
    netz.tri(A, B, C, f, w); netz.tri(A, C, D, f, w);
  }
  netz.in(g, { snow: 0.75 });
}

/** Einzelner Brocken, leicht verzogen; y ist die Unterkante. */
export function brocken(g: Geo, x: number, y: number, z: number, k: number, keim: number): void {
  const r = (i: number): number => wurf(keim, i), p = ([[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1], [-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1]] as const).map(([a, b, c], i): V3 => {
    const X = a * k * (0.42 + r(i) * 0.16), Z = c * k * (0.3 + r(i + 9) * 0.14), w = r(30) * 6;
    return [x + X * Math.cos(w) + Z * Math.sin(w), y + b * k * (0.44 + r(i + 20) * 0.2), z - X * Math.sin(w) + Z * Math.cos(w)];
  }), n = new Netz();
  n.block(p, wahl(F.stein, r(40)));
  n.in(g);
}
export const schnur = (a: V3, b: V3, tief: number, n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - tief * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as const;
});
export const kette = (g: Geo, pts: readonly V3[], r: number, farbe: number, o?: Opt): void => {
  for (let i = 1; i < pts.length; i++) g.beam(pts[i - 1]!, pts[i]!, r, farbe, o);
};
/** Holzscheit entlang z mit heller Schnittfläche */
export function scheit(g: Geo, x: number, y: number, z: number, r: number, l: number, o: Opt = {}): void {
  g.cyl(r, r, l, x, y - l / 2, z, F.rinde, { snow: 0.4, ...o, rx: Math.PI / 2 }, 6);
  for (const s of [-1, 1]) g.cyl(r * 0.84, r * 0.84, 0.012, x + Math.sin(o.ry ?? 0) * s * (l / 2), y - 0.006, z + Math.cos(o.ry ?? 0) * s * (l / 2), F.schnitt, { ...o, snow: 0, rx: Math.PI / 2 }, 6);
}
