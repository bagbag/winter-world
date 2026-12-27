import * as THREE from 'three';
import type { XZ } from '../../../core/path.ts';
import { makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { C, button, normalAt, pin, surface, yarn, type Surface } from './kit.ts';

/*
 * Strick zum Anfassen. Die Fläche des Bodens zeichnet der Shader (decke.ts), alles was übersteht, kommt von hier:
 * Maschen als Relief, Naht, Flicken, Bündchen, Fransen, Laufmasche. Jeder Baustein folgt einer Höhe, liegt also auch am Hang auf.
 */
export type Height = (x: number, z: number) => number;
export const FLAT: Height = () => 0;

const hue = new THREE.Color();
/**
 * Rechte Maschen auf einer Fläche: je Feld ein V aus zwei Schenkeln, 8 Dreiecke. u läuft entlang der Reihe, v nach oben.
 * Als Nahdetail über dieselbe Fläche aus `surface` legen. `color` darf null liefern, dort bleibt die Grundform frei.
 */
export function stitches(g: Geo, nu: number, nv: number, f: Surface, color: (i: number, j: number) => number | null, o: Opt & { lift?: number; flip?: boolean } = {}): void {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], s = o.flip ? -1 : 1, lift = o.lift ?? 0.05;
  const at = (u: number, v: number, h: number): readonly [V3, V3] => {
    const a = Math.min(1, Math.max(0, u)), b = Math.min(1, Math.max(0, v)), p = f(a, b), n = normalAt(f, a, b);
    return [[p[0] + n[0] * h * s, p[1] + n[1] * h * s, p[2] + n[2] * h * s], [n[0] * s, n[1] * s, n[2] * s]];
  };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const c = color(i, j);
    if (c === null) continue;
    hue.set(c);
    for (const m of [-1, 1]) {
      const p = (x: number, y: number, h: number) => at((i + 0.5 + m * x) / nu, (j + y) / nv, h);
      const foot = p(0.05, -0.14, lift * 0.2), tip = p(0.4, 0.98, lift * 0.3), inner = p(0.04, 0.5, lift * 0.25), outer = p(0.48, 0.32, lift * 0.25), ridge = p(0.25, 0.42, lift);
      for (const [q, k] of [[[foot, outer, ridge], 0.86], [[outer, tip, ridge], 1], [[tip, inner, ridge], 1.06], [[inner, foot, ridge], 0.8]] as const) {
        const t = m * s > 0 ? q : [q[1], q[0], q[2]];
        const e = new THREE.Vector3(t[1]![0][0] - t[0]![0][0], t[1]![0][1] - t[0]![0][1], t[1]![0][2] - t[0]![0][2]).cross(new THREE.Vector3(t[2]![0][0] - t[0]![0][0], t[2]![0][1] - t[0]![0][1], t[2]![0][2] - t[0]![0][2])).normalize();
        // Halb Facette, halb Fläche: sichtbarer Faden, ohne zu flimmern
        for (const [a, n] of t) { pos.push(...a); nor.push(e.x * 0.55 + n[0], e.y * 0.55 + n[1], e.z * 0.55 + n[2]); col.push(hue.r * k, hue.g * k, hue.b * k); }
      }
    }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, { snow: 0.2, ...o });
  b.dispose();
}

/** Teilt eine Linie in gleiche Schritte und legt sie auf den Boden. */
export function along(line: readonly XZ[], step: number, h: Height): { readonly p: V3; readonly dx: number; readonly dz: number }[] {
  const len = [0];
  for (let i = 1; i < line.length; i++) len.push(len[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const total = len.at(-1)!, n = Math.max(1, Math.round(total / step));
  return Array.from({ length: n + 1 }, (_, k) => {
    const s = (k / n) * total;
    let i = 1;
    while (i < line.length - 1 && len[i]! < s) i++;
    const l = len[i]! - len[i - 1]!, t = (s - len[i - 1]!) / l, [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    return { p: [x, h(x, z), z], dx: (bx - ax) / l, dz: (bz - az) / l };
  });
}
/** Überwendliche Naht: schräge Stiche quer über die Fuge zweier Bahnen, 18 Dreiecke je Stich */
export function seam(g: Geo, line: readonly XZ[], h: Height = FLAT, color: number = C.wolle, step = 0.85, width = 0.42): void {
  for (const { p: [x, , z], dx, dz } of along(line, step, h)) {
    const q = (a: number, b: number, up: number): V3 => { const px = x + dx * a - dz * b, pz = z + dz * a + dx * b; return [px, h(px, pz) + up, pz]; };
    yarn(g, [q(-0.16, -width, -0.05), q(-0.08, -width * 0.5, 0.1), q(0.08, width * 0.5, 0.1), q(0.16, width, -0.05)], 0.065, color, { n: 3, sides: 3, snow: 0.35 });
  }
}
/** Flicken aus kariertem Stoff oder Strick mit Heftstichen, Mitte bei (x, z). Die Stiche gehören ins Nahdetail. */
export function patch(x: number, z: number, w: number, d: number, ry: number, colors: readonly [number, number, number], h: Height = FLAT): { readonly base: (g: Geo) => void; readonly detail: (g: Geo) => void } {
  const nu = Math.max(4, Math.round(w)), nv = Math.max(4, Math.round(d)), c = Math.cos(ry), s = Math.sin(ry);
  const at = (a: number, b: number, up: number): V3 => { const px = x + a * c + b * s, pz = z - a * s + b * c; return [px, h(px, pz) + up, pz]; };
  const round = (t: number) => Math.min(1, Math.min(t, 1 - t) * 14);
  // Rand taucht in den Boden, so braucht der Flicken keine Seitenwände
  const f: Surface = (u, v) => at((u - 0.5) * w, (0.5 - v) * d, -0.05 + 0.15 * Math.min(round(u), round(v)));
  return {
    base: (g) => surface(g, nu * 2, nv * 2, f, colors[0], { snow: 0.3, tint: (i, j) => ((i >> 1) % 2 ? ((j >> 1) % 2 ? colors[1] : colors[0]) : (j >> 1) % 2 ? colors[0] : colors[2]) }),
    detail: (g) => {
      const edge = (n: number, p: (t: number) => readonly [number, number, number, number]) => { for (let i = 0; i < n; i++) { const [a, b, da, db] = p((i + 0.5) / n); yarn(g, [at(a - da, b - db, 0), at(a, b, 0.16), at(a + da, b + db, 0)], 0.05, C.wolle, { n: 3, sides: 3, snow: 0.2 }); } };
      for (const e of [-1, 1]) {
        edge(nu * 2, (t) => [(t - 0.5) * w * 0.94, e * (d / 2 - 0.12), 0, 0.26]);
        edge(nv * 2, (t) => [e * (w / 2 - 0.12), (t - 0.5) * d * 0.94, 0.26, 0]);
      }
    },
  };
}
/** Geripptes Bündchen als Wulst am Rand der Decke. `out` ist die Seite, zu der die Decke endet: 1 rechts der Linie. */
export function hem(g: Geo, line: readonly XZ[], h: Height = FLAT, color: number = C.creme, r = 0.55, step = 0.5): void {
  const pts = along(line, step, h), n = pts.length - 1, dark = new THREE.Color(color).multiplyScalar(0.72).getHex();
  surface(g, n, 6, (u, v) => {
    const i = Math.min(n - 1, Math.floor(u * n)), t = u * n - i, a = pts[i]!, b = pts[i + 1]!, ang = (v * 1.5 - 0.25) * Math.PI;
    const x = a.p[0] + (b.p[0] - a.p[0]) * t, z = a.p[2] + (b.p[2] - a.p[2]) * t, off = Math.cos(ang) * r;
    return [x - a.dz * off, a.p[1] + (b.p[1] - a.p[1]) * t + Math.sin(ang) * r * 0.8, z + a.dx * off];
  }, color, { snow: 0.4, tint: (i) => (i % 2 ? color : dark), both: color });
}
/** Fransen am Deckenrand: geknotete Bündel, die nach rechts der Linie hängen. Grundform ein Strang, nah die Fäden und Knoten. */
export function fringe(line: readonly XZ[], h: Height = FLAT, colors: readonly number[] = [C.creme, C.beere, C.petrol], o: { step?: number; length?: number; seed?: number } = {}): { readonly base: (g: Geo) => void; readonly detail: (g: Geo) => void } {
  const step = o.step ?? 1.3, len = o.length ?? 2.6, spots = along(line, step, h);
  const each = (fn: (x: number, y: number, z: number, nx: number, nz: number, c: number, r: () => number, l: number) => void) => {
    const rnd = makeRng(o.seed ?? 5);
    spots.forEach(({ p, dx, dz }, i) => fn(p[0], p[1], p[2], -dz, dx, colors[i % colors.length]!, rnd, len * rnd.range(0.85, 1.12)));
  };
  return {
    base: (g) => each((x, y, z, nx, nz, c, r, l) => {
      const w = r() * 0.3 - 0.15, e: V3 = [x + nx * 0.75 - nz * w, y - l, z + nz * 0.75 + nx * w];
      g.beam([x, y + 0.1, z], [x + nx * 0.55, y - 0.35, z + nz * 0.55], 0.13, c, { snow: 0.4 });
      g.beam([x + nx * 0.55, y - 0.3, z + nz * 0.55], e, 0.19, c, { snow: 0.1 });
    }),
    detail: (g) => each((x, y, z, nx, nz, c, r, l) => {
      g.ball(0.26, x + nx * 0.55, y - 0.38, z + nz * 0.55, c, { snow: 0.4, sy: 0.8 }, 7);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + r(), b = 0.2 + r() * 0.12, ex = x + nx * 0.7 + Math.sin(a) * b * 1.5, ez = z + nz * 0.7 + Math.cos(a) * b * 1.5;
        yarn(g, [[x + nx * 0.55 + Math.sin(a) * 0.1, y - 0.45, z + nz * 0.55 + Math.cos(a) * 0.1], [x + nx * 0.62 + Math.sin(a) * b, y - l * 0.6, z + nz * 0.62 + Math.cos(a) * b], [ex, y - l * (0.97 + r() * 0.12), ez]], 0.055, c, { n: 4, sides: 3 });
      }
    }),
  };
}
/** Laufmasche: Leiter aus Querfäden in einer Rinne, unten hält eine Stecknadel die letzte Schlaufe fest. */
export function ladder(g: Geo, from: XZ, to: XZ, h: Height = FLAT, color: number = C.wolle): void {
  const pts = along([from, to], 0.42, h), n = pts.length - 1;
  pts.forEach(({ p: [x, , z], dx, dz }, i) => {
    const w = 0.14 + 0.36 * Math.sin((Math.min(i + 1, n) / n) * Math.PI * 0.8), q = (b: number, up: number): V3 => { const px = x - dz * b, pz = z + dx * b; return [px, h(px, pz) + up, pz]; };
    if (i < n) yarn(g, [q(-w, 0), q(0, 0.06 + 0.03 * (i % 2)), q(w, 0)], 0.035, color, { n: 4, sides: 3 });
    for (const s of [-1, 1]) g.ball(0.085, ...q(s * (w + 0.05), 0.02), color, { snow: 0.3, sz: 1.4, ry: Math.atan2(dx, dz) }, 6);
  });
  const e = pts[n]!;
  yarn(g, [[e.p[0] - 0.12, e.p[1], e.p[2]], [e.p[0] - 0.2, e.p[1] + 0.2, e.p[2]], [e.p[0], e.p[1] + 0.36, e.p[2]], [e.p[0] + 0.2, e.p[1] + 0.2, e.p[2]], [e.p[0] + 0.12, e.p[1], e.p[2]]], 0.045, color, { n: 10 });
  pin(g, e.p[0] - 0.25, e.p[1], e.p[2] + 0.1, 1.15, C.senf, { rz: -0.5 });
}
/** Waschzettel, der aus einer Naht schaut: Band auf zwei Metern Länge, Zeichen statt Text */
export function careLabel(g: Geo): void {
  const f: Surface = (u, v) => [(u - 0.5) * 1.7, v * 1.55, Math.sin(v * 2.4) * 0.35 - v * 0.25];
  surface(g, 2, 6, f, C.papier, { both: true, snow: 0.1 });
  const ink = (pts: readonly (readonly [number, number])[], loop = false) => { for (const s of [-1, 1]) yarn(g, pts.map(([u, v]) => { const p = f(u, v), n = normalAt(f, u, v); return [p[0] + n[0] * 0.012 * s, p[1] + n[1] * 0.012 * s, p[2] + n[2] * 0.012 * s] as const; }), 0.014, C.tinte, { sides: 3, n: pts.length * 2, loop }); };
  ink([[0.12, 0.62], [0.16, 0.42], [0.34, 0.42], [0.38, 0.62], [0.31, 0.58], [0.25, 0.63], [0.19, 0.58]], true);
  ink(Array.from({ length: 8 }, (_, i) => [0.56 + Math.sin(i * 0.785) * 0.09, 0.52 + Math.cos(i * 0.785) * 0.1] as const), true);
  ink([[0.72, 0.42], [0.9, 0.42], [0.88, 0.56], [0.76, 0.58]], true);
  ink([[0.71, 0.36], [0.92, 0.66]]);
  ink([[0.15, 0.82], [0.5, 0.82], [0.85, 0.82]]);
  ink([[0.2, 0.25], [0.5, 0.25], [0.7, 0.25]]);
  for (const s of [-1, 1]) button(g, 0.09, C.senf, s * 0.7, 0.12, 0.14, { rx: Math.PI / 2, fine: 10, snow: 0 });
}
