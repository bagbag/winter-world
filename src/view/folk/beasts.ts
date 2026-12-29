/** Tiere auf demselben Netz und mit derselben Knochentextur wie die Leute. */
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth } from '../../core/math.ts';
import type { Geo } from '../geo.ts';
import { bake, loft, type Detail, type Layer, type Row } from './cloth.ts';
import { limb, move, mul, put, turn } from './skeleton.ts';

export type Species = 'hund' | 'dackel' | 'spitz' | 'katze' | 'reh' | 'hirsch' | 'fuchs' | 'pferd' | 'schaf' | 'bommelschaf' | 'ziege' | 'vogel';
export type BeastPose = 'steh' | 'geh' | 'sitz' | 'liegt' | 'frisst' | 'schau' | 'flieg' | 'bettelt' | 'putzt';
/** Ein Tier, wie es die Ansicht braucht. Den Weg macht der Aufrufer, den Gang errechnet die Ansicht aus der Bewegung. */
export type Beast = { kind: Species; x: number; y: number; z: number; heading: number; pose: BeastPose; alpha: number; /** Hängt kopfüber */ over?: boolean; size?: number; /** Fellfarbe statt der üblichen */ coat?: number; /** 0…1, unterscheidet Zwillinge */ seed?: number; wurst?: boolean; /** Was hinten angespannt ist. Deichseln sind steif: gleiche Richtung, `HITCH` dahinter */ pulls?: 'pferdeschlitten' };
/** Abstand der Schlittenmitte hinter dem Pferd und Plätze darauf (vor, hoch, seitlich). Fahrgäste sitzen mit der Haltung `sitz`. */
export const HITCH = 1.72, SEATS = [[0.12, 0.33, 0.2], [0.12, 0.33, -0.2], [-0.55, 0.33, 0.2], [-0.55, 0.33, -0.2]] as const;

/** Maße in Einheiten der Welt: Schulterhöhe, halbe Breite, Beine vorn und hinten, Rumpf, Hals, Kopf */
type Frame = {
  readonly leg: number; readonly x: number; readonly zf: number; readonly zb: number; readonly r: number; readonly belly: number;
  readonly neck: readonly [y: number, z: number]; readonly head: readonly [y: number, z: number]; readonly skull: number; readonly snout: number; readonly foot: number;
  readonly coat: number; readonly light: number; readonly dark: number;
};
const F: Record<Exclude<Species, 'vogel'>, Frame> = {
  hund: { leg: 0.26, x: 0.075, zf: 0.17, zb: -0.18, r: 0.105, belly: 0.085, neck: [0.34, 0.2], head: [0.46, 0.27], skull: 0.095, snout: 0.12, foot: 0.032, coat: 0x9a6a40, light: 0xf0e0c4, dark: 0x4a3222 },
  dackel: { leg: 0.12, x: 0.07, zf: 0.2, zb: -0.23, r: 0.085, belly: 0.08, neck: [0.2, 0.23], head: [0.3, 0.3], skull: 0.078, snout: 0.13, foot: 0.03, coat: 0x6a3f26, light: 0xb87a48, dark: 0x3a2218 },
  spitz: { leg: 0.17, x: 0.065, zf: 0.1, zb: -0.11, r: 0.12, belly: 0.115, neck: [0.27, 0.11], head: [0.37, 0.16], skull: 0.09, snout: 0.07, foot: 0.026, coat: 0xf2ebdd, light: 0xffffff, dark: 0x2a2220 },
  katze: { leg: 0.155, x: 0.045, zf: 0.1, zb: -0.11, r: 0.066, belly: 0.06, neck: [0.2, 0.12], head: [0.27, 0.165], skull: 0.068, snout: 0.022, foot: 0.02, coat: 0xd08a42, light: 0xf6ead8, dark: 0x3a2a22 },
  fuchs: { leg: 0.2, x: 0.055, zf: 0.15, zb: -0.16, r: 0.09, belly: 0.075, neck: [0.27, 0.18], head: [0.36, 0.25], skull: 0.085, snout: 0.13, foot: 0.024, coat: 0xc8622a, light: 0xf6ead8, dark: 0x2f201c },
  reh: { leg: 0.56, x: 0.09, zf: 0.24, zb: -0.26, r: 0.15, belly: 0.14, neck: [0.7, 0.3], head: [0.99, 0.42], skull: 0.09, snout: 0.14, foot: 0.022, coat: 0xa8703f, light: 0xf2e4cc, dark: 0x2f211b },
  hirsch: { leg: 0.66, x: 0.11, zf: 0.29, zb: -0.31, r: 0.19, belly: 0.17, neck: [0.84, 0.36], head: [1.18, 0.5], skull: 0.105, snout: 0.17, foot: 0.027, coat: 0x8a5a36, light: 0xe6d2b4, dark: 0x2c1f1a },
  pferd: { leg: 0.78, x: 0.14, zf: 0.42, zb: -0.44, r: 0.25, belly: 0.25, neck: [1.02, 0.5], head: [1.46, 0.76], skull: 0.125, snout: 0.3, foot: 0.05, coat: 0x8a5230, light: 0xf0e2c8, dark: 0x2c201c },
  schaf: { leg: 0.23, x: 0.085, zf: 0.13, zb: -0.14, r: 0.17, belly: 0.17, neck: [0.4, 0.18], head: [0.47, 0.28], skull: 0.075, snout: 0.085, foot: 0.026, coat: 0xf1e9d9, light: 0xffffff, dark: 0x3a322f },
  bommelschaf: { leg: 0.2, x: 0.09, zf: 0.1, zb: -0.11, r: 0.21, belly: 0.21, neck: [0.4, 0.16], head: [0.45, 0.27], skull: 0.075, snout: 0.08, foot: 0.026, coat: 0xe9dfca, light: 0xffffff, dark: 0x3a322f },
  ziege: { leg: 0.32, x: 0.08, zf: 0.17, zb: -0.18, r: 0.115, belly: 0.12, neck: [0.45, 0.21], head: [0.6, 0.3], skull: 0.078, snout: 0.1, foot: 0.026, coat: 0xe6dccb, light: 0xffffff, dark: 0x4a3a32 },
};
const HALF = Math.PI / 2;
/** Knochen: 0 Rumpf, 1 Hals, 2 Kopf, 3 Augen, 4 Schwanz, 5 Schwanzende, 6/7 Ohren, 8…15 Beine, 16/17 Flügel */
const midY = (f: Frame) => f.leg + f.r * 0.45;

function quad(kind: Exclude<Species, 'vogel'>, coat: number | undefined): Layer[] {
  const f = F[kind], c = coat ?? f.coat, y = midY(f), out: Layer[] = [];
  const wool = kind === 'schaf' || kind === 'bommelschaf', deer = kind === 'reh' || kind === 'hirsch';
  const seg = (d: Detail, n = 11) => [n, 7, 5][d]!;
  const add = (b: number, key: string, make: Layer['make'], far = true) => void out.push({ hang: `b${b}`, key: `${kind}-${c}-${key}`, make: (g, d) => (far || d < 2) && make(g, d) });
  /** Drechselteil längs: Reihen [z, Radius, Versatz nach unten] */
  const along = (g: Geo, d: Detail, rows: readonly Row[], color: number, x: number, yy: number, z: number, o: { rx?: number; flat?: number; n?: number } = {}) => g.add(loft(rows, seg(d, o.n), o.flat ?? 1), x, yy, z, 1, 1, 1, color, { rx: HALF + (o.rx ?? 0) });
  add(0, 'rumpf', (g, d) => {
    if (wool) {
      if (d === 2) return void g.ball(f.r * 1.08, 0, y + 0.02, 0, c, { sz: 1.2 }, 7);
      g.ball(f.r, 0, y + 0.02, 0, c, { sz: 1.18 }, 11);
      const n = d ? 14 : kind === 'schaf' ? 40 : 64;
      for (let i = 0; i < n; i++) {
        const v = 1 - (2 * i + 1) / n, a = i * 2.39996, r = Math.sqrt(1 - v * v), k = kind === 'schaf' ? 0.96 : 0.99;
        if (kind === 'schaf') g.ball(f.r * (d ? 0.42 : 0.3), Math.sin(a) * r * f.r * k, y + 0.02 + v * f.r * k, Math.cos(a) * r * f.r * k * 1.18, i % 3 ? c : f.light, {}, 6);
        // Bommel: lauter Wollfäden
        else g.beam([Math.sin(a) * r * f.r * 0.8, y + 0.02 + v * f.r * 0.8, Math.cos(a) * r * f.r * 0.8 * 1.15], [Math.sin(a) * r * f.r * 1.17, y + 0.02 + v * f.r * 1.17, Math.cos(a) * r * f.r * 1.17 * 1.12], d ? 0.034 : 0.021, i % 4 ? c : 0xc8352b);
      }
      return;
    }
    const { zf, zb, r, belly } = f;
    along(g, d, d === 2 ? [[zb - r * 0.75, 0], [zb, r * 0.95], [zf, r], [zf + r * 0.85, 0]] : [[zb - r * 0.9, 0], [zb - r * 0.7, r * 0.5], [zb - r * 0.2, r * 0.92], [zb + r * 0.4, r * 0.97], [(zf + zb) / 2, belly], [zf - r * 0.2, r * 1.02], [zf + r * 0.35, r * 0.88], [zf + r * 0.75, r * 0.5], [zf + r * 0.92, 0]], c, 0, y, 0);
    if (d) return;
    if (kind !== 'pferd') g.ball(r * 0.8, 0, y - r * 0.3, zf + r * 0.2, f.light, { sz: 0.92, sy: 0.95 }, 9);
    if (deer) g.ball(r * 0.62, 0, y + r * 0.12, zb - r * 0.38, f.light, { sy: 0.95 }, 8);
    if (kind === 'reh') for (let i = 0; i < 12; i++) for (const s of [-1, 1]) if (i % 2) g.ball(0.014, s * r * 0.72, y + r * (0.62 + (i % 3) * 0.05), zb + 0.03 + i * 0.035, f.light, { sx: 0.6 }, 4);
    if (kind === 'spitz') for (let i = 0; i < 9; i++) g.ball(r * 0.5, Math.sin(i * 0.7) * r * 0.7, y + Math.cos(i * 0.7) * r * 0.7, zf + 0.02, i % 2 ? c : f.light, {}, 6);
    if (kind === 'pferd') {
      // Geschirr mit Glöckchen
      g.torus(r * 0.95, 0.026, 0, y + 0.06, zf + 0.1, 0x9b2f28, { rx: 0.25, sy: 1.12 });
      for (const s of [-1, 1]) g.beam([s * r * 0.98, y, zf], [s * r * 0.98, y + 0.02, zb - 0.1], 0.016, 0x4a2f22);
      g.torus(r * 1.03, 0.017, 0, y, 0.05, 0x4a2f22, {});
      for (let i = -3; i <= 3; i++) g.ball(0.03, Math.sin(i * 0.4) * r * 1.05, y + 0.06 - Math.cos(i * 0.4) * r * 0.9, zf + 0.16, 0xe8b84a, {}, 7);
    }
    if (kind === 'hund') g.torus(0.078, 0.014, 0, f.neck[0] + 0.045, f.neck[1] + 0.035, 0xc8352b, { rx: HALF - 0.6 });
    if (kind === 'dackel') g.torus(0.066, 0.013, 0, f.neck[0] + 0.035, f.neck[1] + 0.025, 0x2f7a55, { rx: HALF - 0.6 });
  });
  const [ny, nz] = f.neck, [hy, hz] = f.head, nl = Math.hypot(hy - ny, hz - nz), na = Math.atan2(hz - nz, hy - ny);
  add(1, 'hals', (g, d) => {
    const r = wool ? f.skull * 0.9 : f.r;
    g.add(loft([[-r * 0.5, 0], [-r * 0.25, r * 0.7], [nl * 0.5, lerp(r * 0.62, f.skull * 0.72, 0.5)], [nl, f.skull * 0.72], [nl + f.skull * 0.5, 0]], seg(d), kind === 'pferd' ? 1.2 : 1), 0, ny, nz, 1, 1, 1, wool ? f.dark : c, { rx: na });
    if (kind === 'pferd') for (let i = 0; i < (d ? 3 : 8); i++) {
      const u = i / (d ? 2 : 7);
      g.ball(0.066, 0.02, lerp(ny + 0.17, hy + 0.13, u), lerp(nz - 0.1, hz - 0.08, u), f.dark, { sx: 0.55, sy: 1.3 }, d ? 4 : 7);
    }
    if (kind === 'hirsch' && !d) for (let i = 0; i < 5; i++) g.ball(0.06, 0, lerp(ny + 0.02, hy - 0.12, i / 4), lerp(nz + 0.13, hz + 0.05, i / 4), 0x6a4630, { sy: 1.2 }, 6);
  });
  const face = wool ? f.dark : c, cat = kind === 'katze';
  add(2, 'kopf', (g, d) => {
    const s = f.skull, l = f.snout;
    g.ball(s, 0, hy, hz, face, { sy: 0.94, sz: cat ? 0.92 : 1.05 }, [12, 7, 5][d]);
    const drop = kind === 'pferd' ? 0.62 : deer || wool || kind === 'ziege' ? 0.34 : 0.16;
    if (cat) {
      if (!d) for (const e of [-1, 1]) g.ball(0.026, e * 0.017, hy - 0.018, hz + s * 0.82, f.light, {}, 7);
      g.ball(0.0105, 0, hy - 0.004, hz + s * 0.98, 0xd98a8a, {}, 5);
      if (!d) for (const e of [-1, 1]) for (const k of [-0.1, 0.12]) g.beam([e * 0.03, hy - 0.014, hz + s * 0.9], [e * 0.105, hy - 0.014 + k * 0.12, hz + s * 0.72], 0.0016, 0xf4efe6);
    } else {
      along(g, d, [[0, s * 0.72], [l * 0.5, s * (kind === 'pferd' ? 0.6 : 0.5)], [l * 0.9, s * (kind === 'pferd' ? 0.6 : 0.4)], [l * 1.08, s * 0.2], [l * 1.1, 0]], kind === 'fuchs' || kind === 'hund' || deer ? (d ? c : f.light) : kind === 'dackel' ? f.light : face, 0, hy - s * 0.22, hz + s * 0.45, { rx: drop, n: 9 });
      const cy = hy - s * 0.22 - Math.sin(drop) * l * 1.02, cz = hz + s * 0.45 + Math.cos(drop) * l * 1.02;
      if (kind !== 'pferd') g.ball(s * 0.2, 0, cy + s * 0.14, cz, 0x1b1412, { sx: 1.15 }, 7);
      else if (!d) for (const e of [-1, 1]) g.ball(0.013, e * 0.04, cy + 0.03, cz + 0.005, 0x1b1412, {}, 5);
      if (kind === 'pferd') g.ball(0.045, 0, hy - 0.02, hz + 0.135, f.light, { sy: 2.4, sz: 0.4, rx: 0.5 }, 7);
      if (kind === 'fuchs' && !d) for (const e of [-1, 1]) g.ball(s * 0.5, e * s * 0.6, hy - s * 0.3, hz + s * 0.3, f.light, { sz: 0.8, sy: 0.7 }, 7);
    }
    if (wool) g.ball(s * 0.85, 0, hy + s * 0.72, hz - s * 0.2, c, { sy: 0.7 }, [8, 5, 4][d]);
    if (kind === 'ziege') g.cone(0.024, -0.1, 0, hy - 0.13, hz + 0.15, f.light, {}, 5);
    if (kind === 'hirsch' || kind === 'ziege')
      for (const e of [-1, 1]) {
        const p = kind === 'ziege' ? [[0.03, 0.06, 0], [0.05, 0.15, -0.05], [0.07, 0.19, -0.13]] : [[0.04, 0.08, 0], [0.13, 0.22, -0.05], [0.21, 0.36, -0.02], [0.2, 0.5, 0.06]];
        for (let i = 0; i + 1 < p.length; i++) g.beam([e * p[i]![0]!, hy + p[i]![1]!, hz + p[i]![2]!], [e * p[i + 1]![0]!, hy + p[i + 1]![1]!, hz + p[i + 1]![2]!], 0.019 - i * 0.003, 0xd3bd94);
        if (kind === 'hirsch' && d < 2) for (const [a, b2, z] of [[0.13, 0.22, 0.12], [0.21, 0.36, 0.1], [0.07, 0.13, 0.12]] as const) g.beam([e * a, hy + b2, hz - 0.03], [e * (a + 0.02), hy + b2 + 0.09, hz + z], 0.011, 0xd3bd94);
      }
    if (kind === 'pferd') g.ball(0.05, 0, hy + 0.13, hz + 0.04, f.dark, { sy: 1.4, rx: 0.5 }, 6);
  });
  add(3, 'augen', (g, d) => {
    const s = f.skull;
    for (const e of [-1, 1]) {
      const wide = deer || wool || kind === 'pferd' || kind === 'ziege', a = wide ? 1.0 : 0.52, r = s * (cat ? 0.21 : 0.17);
      const x = Math.sin(a) * s * 0.95 * e, z = Math.cos(a) * s * 0.95;
      if (cat && !d) g.ball(r * 1.15, x, hy + s * 0.12, hz + z * 0.93, 0x9fc25a, { sz: 0.6 }, 8);
      g.ball(r, x * 1.0, hy + s * 0.12, hz + z * (cat ? 0.97 : 1), wool ? 0xf2ead8 : 0x17100e, { sy: 1.2, sx: cat ? 0.5 : 0.85 }, d ? 5 : 8);
      if (wool) g.ball(r * 0.62, x * 1.09, hy + s * 0.12, hz + z * 1.09, 0x17100e, {}, 5);
      if (!d) g.ball(r * 0.33, x * 1.08 + 0.003, hy + s * 0.2, hz + z * 1.09, 0xffffff, { glow: -0.35 }, 4);
    }
  }, false);
  for (const [i, e] of [1, -1].entries())
    add(6 + i, 'ohr', (g, d) => {
      const s = f.skull;
      if (kind === 'hund' || kind === 'dackel') g.ball(s * 0.55, e * s * 0.98, hy - s * 0.08, hz - s * 0.12, f.dark, { sx: 0.36, sy: 1.35, sz: 0.85 }, [8, 5, 4][d]);
      else if (kind === 'fuchs' || cat || kind === 'spitz') {
        g.cone(s * 0.42, s * 0.95, e * s * 0.55, hy + s * 0.55, hz - s * 0.1, c, { sz: 0.5, rz: -e * 0.18 }, d ? 4 : 6);
        if (!d) g.cone(s * 0.26, s * 0.62, e * s * 0.55, hy + s * 0.62, hz + s * 0.04, kind === 'fuchs' ? f.dark : 0xe2a08e, { sz: 0.4, rz: -e * 0.18 }, 5);
      } else {
        const l = kind === 'pferd' ? 0.6 : 1;
        g.ball(s * 0.46, e * s * (kind === 'pferd' ? 0.55 : 1.18), hy + s * (kind === 'pferd' ? 1.15 : 0.5), hz - s * 0.25, face, kind === 'pferd' ? { sx: 0.5, sy: 1.5, sz: 0.5 } : { sx: 1.5 * l, sy: 0.55, sz: 0.4, rz: e * (wool ? -0.35 : 0.45) }, [7, 5, 4][d]);
      }
    });
  const ty = y + f.r * 0.45, tz = f.zb - f.r * 0.72;
  add(4, 'schwanz', (g, d) => {
    if (kind === 'fuchs') {
      along(g, d, [[-0.36, 0.05], [-0.26, 0.085], [-0.12, 0.068], [0, 0.022]], c, 0, ty, tz, { n: 8 });
      along(g, d, [[-0.45, 0], [-0.42, 0.03], [-0.355, 0.0505]], f.light, 0, ty, tz, { n: 8 });
    } else if (cat) for (let i = 0; i < (d ? 2 : 5); i++) g.ball(0.02, 0, ty + (i / (d ? 1 : 4)) ** 1.5 * 0.16, tz - 0.01 - (i / (d ? 1 : 4)) * 0.075, i % 2 ? f.dark : c, { sy: d ? 3 : 1.6 }, 6);
    else if (kind === 'spitz') g.ball(0.085, 0, ty + 0.06, tz + 0.02, f.light, { sx: 0.75 }, [9, 5, 4][d]);
    else if (kind === 'pferd') for (const [i, r] of [0.05, 0.068, 0.05].entries()) g.ball(r, 0, ty - 0.08 - i * 0.16, tz - 0.05 - i * 0.015, f.dark, { sy: 2.1 }, [7, 5, 4][d]);
    else if (deer || wool || kind === 'ziege') g.ball(f.r * 0.28, 0, ty, tz, deer ? f.light : c, { sy: 1.3 }, [7, 5, 4][d]);
    else g.beam([0, ty, tz], [0, ty + 0.13, tz - 0.12], 0.018, c), g.ball(0.018, 0, ty + 0.13, tz - 0.12, c, {}, 5);
  });
  // Beine: vorn links, vorn rechts, hinten links, hinten rechts
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? -1 : 1, z = i < 2 ? f.zf : f.zb, x = s * f.x, up = f.leg * 0.52, ft = f.foot, back = i > 1, sock = kind === 'fuchs' || wool || deer || kind === 'pferd';
    add(8 + i * 2, `bein${i}`, (g, d) => {
      if (d === 2) return void g.add(loft([[-up, ft], [0.02, ft * 2]], 3), x, f.leg, z, 1, 1, 1, wool ? f.dark : c);
      g.add(loft([[-up - ft * 0.4, 0], [-up, ft * 1.05], [-up * 0.45, ft * (back ? 1.9 : 1.5)], [0, ft * (back ? 2.6 : 2)], [ft * 2, 0]], d ? 5 : 8, back ? 1.25 : 1), x, f.leg, z, 1, 1, 1, wool ? f.dark : c);
    });
    add(9 + i * 2, `lauf${i}`, (g, d) => {
      const low = sock ? (kind === 'pferd' ? f.light : f.dark) : c;
      if (d === 2) return void g.add(loft([[-(f.leg - up), ft], [0, ft]], 3), x, f.leg - up, z, 1, 1, 1, low);
      g.add(loft([[-(f.leg - up) + ft * 0.5, ft * 0.82], [-(f.leg - up) * 0.5, ft * 0.8], [0, ft * 1.02], [ft * 0.5, 0]], d ? 5 : 8), x, f.leg - up, z, 1, 1, 1, kind === 'pferd' ? c : low);
      g.ball(ft * 1.25, x, ft * 0.72, z + ft * 0.45, deer || kind === 'pferd' || wool || kind === 'ziege' ? 0x2a211d : low, { sy: 0.72, sz: 1.25 }, d ? 5 : 7);
      if (kind === 'pferd' && !d) g.ball(ft * 1.35, x, ft * 2.1, z, f.light, { sy: 1.1 }, 7);
    });
  }
  return out;
}

function bird(coat = 0xc8452f): Layer[] {
  const k = `vogel-${coat}-`, back = 0x5a4a42;
  return [
    { hang: 'b0', key: k + 'rumpf', make: (g, d) => {
      g.ball(0.062, 0, 0.085, 0, back, { sz: 1.3 }, [9, 6, 5][d]);
      if (d < 2) g.ball(0.055, 0, 0.078, 0.018, coat, { sz: 1.2 }, [9, 6][d]);
      g.box(0.042, 0.01, 0.1, 0, 0.098, -0.11, back, { rx: 0.25 });
      if (!d) for (const s of [-1, 1]) g.beam([s * 0.02, 0.04, 0.0], [s * 0.022, 0.0, 0.012], 0.004, 0x3a2a22);
    } },
    { hang: 'b2', key: k + 'kopf', make: (g, d) => {
      g.ball(0.044, 0, 0.145, 0.052, back, {}, [9, 6, 5][d]);
      if (d === 2) return;
      g.ball(0.034, 0, 0.137, 0.07, coat, {}, 7);
      g.cone(0.012, 0.034, 0, 0.128, 0.1, 0xe0a83a, { rx: HALF }, 5);
      for (const s of [-1, 1]) g.ball(0.0085, s * 0.026, 0.152, 0.083, 0x120d0c, {}, 5);
    } },
    ...[1, -1].map((s, i): Layer => ({ hang: `b${16 + i}`, key: k + 'flügel', make: (g, d) => void g.add(loft([[0, 0.052], [0.07, 0.05], [0.15, 0.026], [0.17, 0]], d ? 5 : 8, 0.14), s * 0.042, 0.1, -0.006, 1, 1, 1, 0x6e5a4e, { rz: -s * HALF, ry: 0, rx: 0 }) })),
  ];
}
export const beastLayers = (kind: Species, coat?: number): Layer[] => (kind === 'vogel' ? bird(coat) : quad(kind, coat));
export const furnish = (kind: Species, coat: number | undefined, d: Detail): THREE.BufferGeometry => bake(beastLayers(kind, coat), {}, d, { girth: 1, head: 1 }, true);
/** Höhe für die Wahl der Feinheit */
export const tallness = (kind: Species): number => (kind === 'vogel' ? 0.2 : F[kind].head[0] + 0.1);
/** Halsband im Rahmen des Tiers */
export const collar = (kind: Species): readonly [number, number] => (kind === 'vogel' ? [0.1, 0] : [F[kind].neck[0] + 0.05, F[kind].neck[1] + 0.02]);

/* -------------------------------------------------------------- Bewegung */
export const Q = { lift: 0, pitch: 1, roll: 2, neck: 3, neckY: 4, nod: 5, turn: 6, tilt: 7, tail: 8, tailY: 9, eyes: 10, ears: 11, wing: 12, f0: 13 } as const;
export const TUNES = 13 + 8;
/** Gangart nach Tempo: Schritt, Trab, Galopp. Reihenfolge der Beine wie bei echten Vierbeinern. */
const PH = [[0.25, 0.75, 0, 0.5], [0, 0.5, 0.5, 0], [0.5, 0.62, 0, 0.12]] as const;
const gear = (v: number): number => (v < 2.6 ? 0 : v < 7.5 ? 1 : 2);
const dutyOf = (v: number): number => [0.66, 0.5, 0.36][gear(v)]!;
/** Länge eines Schrittkreises in Weltmaß, `v` in Beinlängen je Sekunde */
export const beastCycle = (kind: Species, v: number): number => (kind === 'vogel' ? 0.12 : (F[kind].leg * lerp(0.55, 1.15, clamp(v / 7))) / dutyOf(v));
export const legOf = (kind: Species): number => (kind === 'vogel' ? 0.05 : F[kind].leg);

export type BeastCtx = { time: number; seed: number; step: number; speed: number; since: number };
export function tune(o: Float32Array, kind: Species, act: BeastPose, c: BeastCtx): void {
  o.fill(0);
  o[Q.eyes] = 1;
  const t = c.time + c.seed * 71;
  if (kind === 'vogel') {
    if (act === 'flieg') {
      // Flattern und Gleiten im Wechsel
      const flap = smooth(-0.55, 0.1, Math.sin(t * 1.7));
      o[Q.wing] = 1.55 + Math.sin(t * 27) * 0.95 * flap - (1 - flap) * 0.12;
      o[Q.lift] = -Math.sin(t * 27) * 0.012 * flap;
      o[Q.pitch] = -0.1;
      return;
    }
    const hop = c.speed > 0.3 ? Math.abs(Math.sin(t * 9)) * 0.045 : 0, u = (t * 0.9) % 3;
    o[Q.lift] = hop;
    o[Q.pitch] = act === 'frisst' && u < 1.6 ? Math.max(0, Math.sin(u * 11)) * 0.75 : 0;
    o[Q.turn] = Math.round(Math.sin(t * 2.1) * 2.4) * 0.35;
    return;
  }
  const f = F[kind], L = f.leg, tail = kind === 'hund' || kind === 'dackel' || kind === 'spitz';
  o[Q.turn] = (Math.sin(t * 0.37) + Math.sin(t * 0.91 + 1) * 0.5) * 0.3;
  o[Q.nod] = Math.sin(t * 0.5) * 0.05;
  o[Q.ears] = Math.sin(t * 0.7) > 0.93 ? Math.sin(t * 24) * 0.3 : 0;
  o[Q.tailY] = tail ? Math.sin(t * 9) * 0.45 * (0.55 + 0.45 * Math.sin(t * 0.4)) : Math.sin(t * 0.9) * 0.22;
  const foot = (i: number, y: number, z: number) => {
    o[Q.f0 + i * 2] = y;
    o[Q.f0 + i * 2 + 1] = z;
  };
  switch (act) {
    case 'geh': {
      const g = gear(c.speed), D = dutyOf(c.speed), S = beastCycle(kind, c.speed) * D, a = smooth(0.1, 0.9, c.speed);
      for (let i = 0; i < 4; i++) {
        const p = (((c.step + PH[g]![i]!) % 1) + 1) % 1;
        if (p < D) foot(i, 0, S * (0.5 - p / D) * a);
        else {
          const u = (p - D) / (1 - D), e = u * u * (3 - 2 * u);
          foot(i, Math.sin(Math.PI * u) * L * (g === 2 ? 0.34 : 0.2) * a, S * (e - 0.5) * a);
        }
      }
      const q = c.step * TAU;
      o[Q.lift] = g === 0 ? Math.cos(q * 2) * L * 0.02 : g === 1 ? Math.abs(Math.sin(q)) * L * 0.07 : (0.5 + 0.5 * Math.sin(q + 2.4)) * L * 0.42;
      o[Q.pitch] = g === 2 ? Math.sin(q + 0.6) * 0.17 : 0;
      o[Q.roll] = Math.sin(q) * (g ? 0.02 : 0.045) * a;
      o[Q.neck] = (g === 0 ? Math.cos(q * 2) * 0.07 : 0.1) + (g === 2 ? -Math.sin(q + 0.6) * 0.2 : 0);
      o[Q.nod] = 0;
      o[Q.turn]! *= 0.25;
      o[Q.tail] = g ? -0.35 : Math.sin(q * 2) * 0.05;
      if (g === 2 && (kind === 'reh' || kind === 'hirsch')) o[Q.tail] = 1;
      break;
    }
    case 'sitz': case 'bettelt':
      {
        // Der Rumpf sitzt auf, die Schultern bleiben auf Höhe der Vorderbeine; lange Hunde sitzen flacher.
        const y = midY(f), low = f.r * 0.9, rise = Math.max(0.2, Math.min(0.68, (y * 1.1 - low) / (f.zf - f.zb))), a = Math.asin(rise), pull = f.zf * (1 - Math.cos(a));
        o[Q.pitch] = -a;
        o[Q.lift] = low - y - f.zb * rise;
        foot(0, 0, -pull);
        foot(1, 0, -pull);
        foot(2, 0, L * 0.42 - f.zb * (1 - Math.cos(a)));
        foot(3, 0, L * 0.42 - f.zb * (1 - Math.cos(a)));
      }
      o[Q.neck] = 0.22;
      o[Q.nod] = act === 'bettelt' ? 0.12 : 0.5;
      if (act === 'bettelt') {
        o[Q.turn]! *= 0.2;
        o[Q.tilt] = Math.sin(t * 0.8) > 0.3 ? 0.28 : 0;
      }
      o[Q.tail] = 0.5;
      break;
    case 'liegt':
      // Der Schwanz von `hund` und `dackel` ragt 0,825 rad auf und ist 0,177 lang: hinunter, bis die Spitze am Boden liegt.
      if (kind === 'hund' || kind === 'dackel') o[Q.tail] = -0.825 - Math.asin(clamp((midY(f) + f.r * 0.45 - L * 0.86 - 0.02) / 0.177));
      o[Q.lift] = -L * 0.86;
      foot(0, 0, L * 0.7);
      foot(1, 0, L * 0.55);
      foot(2, 0, L * 0.72);
      foot(3, 0, L * 0.6);
      o[Q.neck] = 0.5 + Math.sin(t * 1.1) * 0.02;
      o[Q.nod] = -0.2;
      o[Q.eyes] = Math.sin(t * 0.13) > -0.4 ? 0.1 : 0.7;
      break;
    case 'frisst': {
      // Kopf am Boden; alle paar Sekunden aufschauen und lauschen
      const up = smooth(0.72, 0.86, Math.sin(t * 0.45)), down = 1 - up, reach = Math.atan2(f.head[1] - f.neck[1], f.head[0] - f.neck[0]);
      o[Q.neck] = down * (2.45 - reach) * (kind === 'schaf' || kind === 'bommelschaf' ? 0.55 : kind === 'dackel' ? 0.5 : 0.88);
      o[Q.nod] = down * (-0.75 + Math.sin(t * 7) * 0.06);
      o[Q.pitch] = down * 0.09;
      o[Q.turn] = up * o[Q.turn]! * 2;
      foot(0, 0, L * 0.12);
      foot(1, 0, -L * 0.14);
      break;
    }
    case 'putzt':
      tune(o, kind, 'sitz', c);
      o[Q.f0] = L * 0.75;
      o[Q.f0 + 1] = L * 0.2;
      o[Q.nod] = 0.75 + Math.sin(t * 6) * 0.12;
      o[Q.turn] = 0.25;
      o[Q.eyes] = 0.1;
      return;
    case 'schau':
      o[Q.neck] = -0.1;
      o[Q.nod] = -0.12;
      o[Q.turn]! *= 1.7;
      break;
  }
}

/** Angelegter Flügel: Spitze nach hinten unten, Fläche an der Flanke */
const fold = (sd: number): number[] => {
  const ex = [0.1, -0.25 * sd, -0.963 * sd], ez = [0, 0.968, -0.251];
  const ey = [ez[1]! * ex[2]! - ez[2]! * ex[1]!, ez[2]! * ex[0]! - ez[0]! * ex[2]!, ez[0]! * ex[1]! - ez[1]! * ex[0]!];
  return [0, 1, 2].flatMap((k) => [ex[k]!, ey[k]!, ez[k]!]);
};
const FOLD_L = fold(1), FOLD_R = fold(-1);

const m3 = () => new Float64Array(9), v3 = () => new Float64Array(3);
const Rb = m3(), Rn = m3(), Rk = m3(), T = m3(), L3 = m3(), A = m3(), Z = m3(), pb = v3(), pn = v3(), pk = v3(), p = v3(), s = v3(), h = v3(), e = v3(), pole = v3();
export function solveBeast(o: Float32Array, kind: Species, out: Float32Array, at: number): void {
  const b = (n: number) => at + n * 12;
  if (kind === 'vogel') {
    turn(Rb, o[Q.pitch]!, 0, 0);
    p[0] = 0; p[1] = 0.07 + o[Q.lift]!; p[2] = 0;
    for (let i = 0; i < 18; i++) put(out, b(i), Rb, p, 0, 0.07, 0);
    turn(L3, 0, o[Q.turn]!, 0);
    mul(Rk, Rb, L3);
    move(pk, Rb, 0, 0.05, 0.04, p);
    put(out, b(2), Rk, pk, 0, 0.12, 0.04);
    for (const [i, sd] of [1, -1].entries()) {
      const w = o[Q.wing]!;
      turn(L3, 0, 0, sd * (w - HALF * (w > 0.2 ? 1 : 0.98)));
      // Angelegt liegt der Flügel am Rumpf, sonst schlägt er seitlich.
      if (w < 0.2) L3.set(sd > 0 ? FOLD_L : FOLD_R);
      mul(T, Rb, L3);
      move(pk, Rb, sd * 0.042, 0.03, -0.006, p);
      put(out, b(16 + i), T, pk, sd * 0.042, 0.1, -0.006);
    }
    return;
  }
  const f = F[kind], y = midY(f), up = f.leg * 0.52, low = f.leg - up;
  turn(Rb, o[Q.pitch]!, 0, o[Q.roll]!);
  pb[0] = 0; pb[1] = y + o[Q.lift]!; pb[2] = 0;
  for (const i of [0, 5]) put(out, b(i), Rb, pb, 0, y, 0);
  turn(L3, o[Q.neck]!, o[Q.turn]! * 0.45 + o[Q.neckY]!, 0);
  mul(Rn, Rb, L3);
  move(pn, Rb, 0, f.neck[0] - y, f.neck[1], pb);
  put(out, b(1), Rn, pn, 0, f.neck[0], f.neck[1]);
  turn(L3, o[Q.nod]!, o[Q.turn]! * 0.7, o[Q.tilt]!);
  mul(Rk, Rn, L3);
  move(pk, Rn, 0, f.head[0] - f.neck[0], f.head[1] - f.neck[1], pn);
  put(out, b(2), Rk, pk, 0, f.head[0], f.head[1]);
  move(p, Rk, 0, f.skull * 0.12, 0, pk);
  put(out, b(3), Rk, p, 0, f.head[0] + f.skull * 0.12, f.head[1], 1, Math.max(0.1, o[Q.eyes]!), 1);
  for (const [i, sd] of [1, -1].entries()) {
    turn(L3, 0, sd * o[Q.ears]!, sd * o[Q.ears]! * 0.6);
    mul(T, Rk, L3);
    move(p, Rk, sd * f.skull * 0.6, f.skull * 0.5, 0, pk);
    put(out, b(6 + i), T, p, sd * f.skull * 0.6, f.head[0] + f.skull * 0.5, f.head[1]);
  }
  turn(L3, o[Q.tail]!, o[Q.tailY]!, 0);
  mul(T, Rb, L3);
  move(p, Rb, 0, f.r * 0.45, f.zb - f.r * 0.72, pb);
  put(out, b(4), T, p, 0, y + f.r * 0.45, f.zb - f.r * 0.72);
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? -1 : 1) * f.x, z = i < 2 ? f.zf : f.zb;
    move(s, Rb, x, f.leg - y, z, pb);
    h[0] = x; h[1] = o[Q.f0 + i * 2]!; h[2] = z + o[Q.f0 + i * 2 + 1]!;
    pole[0] = 0; pole[1] = 0; pole[2] = i < 2 ? 1 : -1;
    const k = limb(s, h, up, low, pole, 1.16, A, Z, e);
    if (i > 1) for (const q of [0, 2, 3, 5, 6, 8]) {
      A[q] = -A[q]!;
      Z[q] = -Z[q]!;
    }
    put(out, b(8 + i * 2), A, s, x, f.leg, z, 1, k, 1);
    put(out, b(9 + i * 2), Z, e, x, low, z, 1, k, 1);
  }
}
