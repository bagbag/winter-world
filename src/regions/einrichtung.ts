import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, makeRng, type Rng } from '../core/math.ts';
import type { Geo, Opt } from '../view/geo.ts';
import type { V3 } from './model.ts';

/** Einrichtung für Innenräume, die dem Blick aus der Nähe standhält: Kerzen, Tannengrün, Bücher, Polster. Rund wirkt sie über glatte Normalen, nicht über viele Dreiecke. */
const GRÜN = [0x2c5b34, 0x376b3d, 0x244d30, 0x427548] as const;
const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, (g = g.index ? g.toNonIndexed() : g));
  }
  return g;
};
const turned = (key: string, p: readonly (readonly [number, number])[], seg: number): THREE.BufferGeometry => once(key, () => new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), seg));

/** Tannenzweig entlang +z, Länge 1: Nadeln schräg nach vorn, innen dunkel, Spitzen hell */
const zweigForm = (): THREE.BufferGeometry => once('zweig', () => {
  const r = makeRng(31), pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (let i = 0; i < 12; i++) {
    const t = i / 12, a = i * 2.4 + r() * 0.5, l = (0.36 - 0.2 * t) * r.range(0.8, 1.15), c = Math.cos(a), s = Math.sin(a), w = 0.08;
    const root = [c * 0.02, s * 0.02, t * 0.8], tip = [c * l, s * l, t * 0.8 + 0.28];
    for (const k of [1, -1]) {
      pos.push(root[0]! - s * w * k, root[1]! + c * w * k, root[2]!, root[0]! + s * w * k, root[1]! - c * w * k, root[2]!, ...tip);
      for (const v of [0.55, 0.55, 1.35]) { nor.push(c * 0.8, s * 0.8 + 0.35, 0.3); col.push(v, v, v); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
});
/** Zweig der Länge l von a in Richtung d */
export function zweig(g: Geo, a: V3, d: V3, l: number, r: Rng, dick = 1): void {
  const n = Math.hypot(...d) || 1;
  g.add(zweigForm(), a[0], a[1], a[2], l * dick, l * dick, l, r.pick(GRÜN), { ry: Math.atan2(d[0], d[2]), rx: -Math.asin(d[1] / n), rz: r() * TAU });
}
/** Dichte Girlande entlang eines Zugs. `kugel` und `licht` sind Abstände in Einheiten, 0 lässt sie weg. */
export function girlande(g: Geo, zug: readonly V3[], dicke: number, o: { seed: number; kugel?: number; licht?: number; glow?: number }): void {
  const r = makeRng(o.seed), step = dicke * 0.6;
  let ball = (o.kugel ?? 0) * 0.5, bulb = 0;
  for (let i = 1; i < zug.length; i++) {
    const a = zug[i - 1]!, b = zug[i]!, d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), n = Math.max(1, Math.round(l / step));
    for (let k = 0; k < n; k++) {
      const t = (k + r() * 0.6) / n, p: V3 = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t], q = 0.55 * l;
      zweig(g, p, [d[0] + r.range(-q, q), d[1] + r.range(-q, q), d[2] + r.range(-q, q)], dicke * r.range(1.5, 2), r, 1.15);
      const s = l / n, on = (e: number, c: number, glow = 0) => { const w = r() * TAU; g.ball(e, p[0] + Math.cos(w) * dicke * 0.45, p[1] + Math.sin(w) * dicke * 0.3, p[2] + dicke * 0.5, c, glow ? { glow, snow: 0, stuff: 'birne' } : { snow: 0 }, glow ? 4 : 6); };
      if (o.kugel && (ball -= s) < 0) { ball += o.kugel; on(dicke * 0.3, r.pick([0xb3221c, 0xd9a441, 0xb3221c]), 0); }
      if (o.licht && (bulb -= s) < 0) { bulb += o.licht; on(dicke * 0.13, 0xffdf9e, o.glow ?? 3); }
    }
  }
}
/** Kranz an einer Wand nach +z oder, mit `liegend`, unter der Decke */
export function kranz(g: Geo, radius: number, x: number, y: number, z: number, o: { seed: number; liegend?: boolean; dicke?: number }): void {
  const p = Array.from({ length: 17 }, (_, i): V3 => { const a = (i / 16) * TAU, u = Math.cos(a) * radius, v = Math.sin(a) * radius; return o.liegend ? [x + u, y, z + v] : [x + u, y + v, z]; });
  girlande(g, p, o.dicke ?? radius * 0.3, { seed: o.seed, kugel: radius * 0.8 });
}
/** Schleife mit zwei Enden, nach +z */
export function schleife(g: Geo, b: number, x: number, y: number, z: number, c: number): void {
  for (const s of [-1, 1]) {
    g.add(once('schlaufe', () => new THREE.TorusGeometry(1, 0.31, 4, 9)), x + s * b * 0.27, y, z, b * 0.24, b * 0.24, b * 0.24, c, { rz: s * 0.3, sx: 1.25, sy: 0.75, sz: 1.5 });
    g.box(b * 0.15, b * 0.62, b * 0.03, x + s * b * 0.13, y - b * 0.66, z - b * 0.02, c, { rz: s * 0.24 });
  }
  g.ball(b * 0.12, x, y, z + b * 0.03, c, {}, 6);
}
const FLAMME = [[0, 0], [0.55, 0.12], [0.8, 0.34], [0.62, 0.62], [0.26, 0.86], [0, 1]] as const;
/** Kerze mit Wachsrand, Tropfen, Docht und Flamme; y ist ihr Fuß. Die Quelle dazu gehört in den Raumplan. */
export function kerze(g: Geo, x: number, y: number, z: number, h: number, o: { r?: number; color?: number; seed?: number; glow?: number } = {}): void {
  const r = o.r ?? 0.035, c = o.color ?? 0xf3e6c8, q = makeRng(o.seed ?? Math.round((x * 91 + z * 57 + h * 33) * 100));
  g.add(turned('kerze', [[1, 0], [1, 0.95], [0.93, 1], [0.5, 0.965], [0, 0.96]], 8), x, y, z, r, h, r, c);
  for (let i = 0; i < 2; i++) { const a = q() * TAU, l = h * q.range(0.12, 0.4); g.ball(r * 0.2, x + Math.cos(a) * r, y + h - l * 0.5, z + Math.sin(a) * r, c, { sy: (l * 2.4) / r }, 4); }
  g.cyl(r * 0.07, r * 0.07, r * 0.6, x, y + h * 0.96, z, 0x2a1c14, {}, 5);
  // Das Wachs unter der Flamme schimmert durch.
  g.cyl(r * 0.96, r * 1.01, h * 0.16, x, y + h * 0.82, z, 0xffc27a, { glow: 0.5 }, 8);
  g.add(turned('flamme', FLAMME, 6), x, y + h * 0.96 + r * 0.35, z, r * 0.62, r * 2.9, r * 0.62, 0xffa63c, { glow: o.glow ?? 3.4 });
}
/** Geschmückter Tannenbaum aus Zweigen; y ist sein Fuß. Lämpchen hängen am Netz. */
export function baum(g: Geo, x: number, y: number, z: number, h: number, o: { seed: number; farben?: readonly number[] }): void {
  const r = makeRng(o.seed), R = h * 0.29, farben = o.farben ?? [0xb3221c, 0xd9a441, 0xf1e8d8], rows = 11;
  g.cyl(h * 0.012, h * 0.03, h * 0.98, x, y, z, 0x5a3c26, { stuff: 'holz' }, 9);
  // Dunkler Kern, damit man nicht hindurchsieht
  g.cone(R * 0.62, h * 0.8, x, y + h * 0.13, z, 0x18331f, {}, 12);
  for (let i = 0; i < rows; i++) {
    const t = i / rows, w = R * (1 - t) ** 0.85 + 0.05, n = Math.round(6 + 9 * (1 - t)), yy = y + h * (0.14 + 0.8 * t);
    for (let k = 0; k < n; k++) {
      const a = ((k + r() * 0.5) / n) * TAU + i, c = Math.cos(a), s = Math.sin(a), l = w * r.range(0.85, 1.1), d: V3 = [c, -0.34 + t * 0.5, s];
      zweig(g, [x + c * l * 0.3, yy, z + s * l * 0.3], d, l * 0.8, r, 1.25);
      const out: V3 = [x + c * l * 0.98, yy + d[1] * l * 0.62, z + s * l * 0.98];
      if (k % 3 === i % 3) g.ball(h * 0.015, out[0], out[1] - h * 0.018, out[2], r.pick(farben), {}, 6);
      else if (k % 3 === (i + 1) % 3) g.ball(h * 0.007, out[0], out[1] + h * 0.004, out[2], 0xffdf9e, { glow: 3, stuff: 'birne' }, 4);
    }
  }
}
/** Weiches Kissen, Polster, Päckchen: Quader mit runden Kanten; y ist die Unterkante. */
export const polster = (g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o?: Opt): void => void g.add(once('polster', () => new RoundedBoxGeometry(1, 1, 1, 1, 0.24)), x, y + h / 2, z, w, h, d, color, { stuff: 'stoff', ...o });
/** Buch, liegend; der Schnitt ist hell, der Rücken liegt bei −x. */
export function buch(g: Geo, x: number, y: number, z: number, color: number, ry = 0, s = 1): void {
  g.at(x, y, z, ry, () => {
    g.box(0.135, 0.028, 0.18, 0.004, 0.006, 0, 0xe9dcc0);
    for (const v of [0, 0.034]) g.box(0.15, 0.006, 0.196, 0, v, 0, color);
    g.cyl(0.02, 0.02, 0.196, -0.073, -0.078, 0, color, { rx: Math.PI / 2 }, 6);
  }, s);
}
