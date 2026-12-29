import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import { makeRng, type Rng } from '../../../core/math.ts';
import type { Draw, InteriorPlan } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import type { Auftritt } from '../auftritte.ts';

/** Bausteine der Gärten: Bretterwände mit Löchern, Dachflächen, Zäune, Tonne, Kompost, Zwerg. */

export { WARE } from '../../model.ts';
export type { Model, Part, Pose, V3 } from '../../model.ts';

/** Was unter dem Raumlicht einer Laube liegt. `at` und `ry` stellen sie in den Garten, alles andere rechnet in ihren eigenen Koordinaten. */
export type Raum = { readonly at: V3; readonly ry?: number; readonly plan: Pick<InteriorPlan, 'box' | 'lights'>; readonly fest: Draw; readonly nah: Draw };

/** Alles Bewegte hängt nur an Weltzeit, Uhr und den Auftritten, die ein Tipp ausgelöst hat. Ohne `folge` ruht der Griff des Gartens; `ruhig` heißt weniger Bewegung. */
export type Zeit = { readonly time: number; readonly day: number; readonly hour: number; readonly folge?: readonly Auftritt[]; readonly ruhig?: boolean };

/** Grundfläche eines Gartens; Pforte in der Mitte der Rückseite (−z, zum Gehweg). */
export const W = 6, D = 7, GATE = 0.62;
export const AREA = { x0: -W / 2 - 0.2, x1: W / 2 + 0.2, z0: -D / 2 - 0.2, z1: D / 2 + 0.2 } as const;

export const C = {
  schnee: 0xe6edf6, holz: 0x9a6a40, dunkel: 0x5a3b26, hell: 0xcf9f63, latte: 0xb98a56, erde: 0x4a3626, eisen: 0x343a40, stahl: 0xb3bcc3, messing: 0xd9a441,
  creme: 0xf0e4c8, rot: 0xb5342f, blau: 0x3f6d94, grün: 0x4f7a56, senf: 0xd29a3a, eis: 0xb4ddec, papier: 0xf5ecd8, haut: 0xe8b48c, tinte: 0x2a211d, stroh: 0xc9a65c, warm: 0xffbf73,
} as const;
/** Nichts auf diesem Teil: kein Schnee */
export const DRY: Opt = { snow: 0 };
/** Werkstoffe für alles unter Raumlicht */
export const HOLZ: Opt = { snow: 0, stuff: 'holz' }, BRETTER: Opt = { snow: 0, stuff: 'bretter' }, LATTEN: Opt = { snow: 0, stuff: 'latten' }, STOFF: Opt = { snow: 0, stuff: 'stoff' }, METALL: Opt = { snow: 0, stuff: 'metall' }, LACK: Opt = { snow: 0, stuff: 'lack' }, PAPIER: Opt = { snow: 0, stuff: 'putz' };
export const lampe: Opt = { snow: 0, glow: 3 };

const K = new THREE.Color();
export const tone = (c: number, k: number): number => K.set(c).multiplyScalar(k).getHex();
/** Eigene Zufallsfolge je Aufruf: `base` und `detail` hängen nie voneinander ab. */
export const seeded = (n: number): Rng => makeRng(0x5c4eb + n * 7919);
export const times = (n: number, f: (i: number) => void): void => { for (let i = 0; i < n; i++) f(i); };

export const many = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));

/* ------------------------------------------------------------- Körper */
const flat = (pos: number[]): THREE.BufferGeometry => {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.computeVertexNormals();
  return b;
};
const put = (g: Geo, b: THREE.BufferGeometry, color: number, o?: Opt): void => { g.add(b, 0, 0, 0, 1, 1, 1, color, o); b.dispose(); };
const QUADS = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]] as const;
/** Sechsflächner. Ecken 0…3 sind die Vorderseite gegen den Uhrzeigersinn, 4…7 liegen dahinter. */
/** `teil` 1 lässt die Rückseite weg, 2 zeichnet nur sie. */
export function hexa(g: Geo, p: readonly V3[], color: number, o?: Opt, teil: 0 | 1 | 2 = 0): void {
  put(g, flat(QUADS.filter((_, i) => !teil || (i === 1) === (teil === 2)).flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap((i) => [...p[i]!]))), color, o);
}
/** Platte über vier Ecken (gegen den Uhrzeigersinn von oben), nach unten verdickt */
export function plate(g: Geo, p: readonly [V3, V3, V3, V3], t: number, color: number, o?: Opt): void {
  hexa(g, [...p, ...p.map(([x, y, z]) => [x, y - t, z] as const)], color, o);
}
type P2 = readonly [number, number];
const SQUARE = new THREE.PlaneGeometry(1, 1).toNonIndexed();
/** Aufdruck: Rechteck um (x, y), Schauseite +z vor der Drehung, nur zwei Dreiecke */
export function patch(g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, o: Opt = DRY): void {
  g.add(SQUARE, x, y, z, w, h, 1, color, o);
}
const STAB = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true).rotateX(Math.PI / 2).toNonIndexed();
/** Balken wie `Geo.beam`; dünne Stäbe ohne Deckel und mit vier Seiten, denn davon gibt es hunderte */
export function stab(g: Geo, a: readonly number[], b: readonly number[], r: number, color: number, o: Opt = {}): void {
  if (r >= 0.025) { g.beam(a, b, r, color, o); return; }
  const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!, l = Math.hypot(dx, dy, dz);
  g.add(STAB, (a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2, (a[2]! + b[2]!) / 2, r, r, l, color, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}
const RINGE = new Map<string, THREE.BufferGeometry>();
/** Ring wie `Geo.torus`, je kleiner desto gröber */
export function reif(g: Geo, r: number, tube: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  const [n, m] = r < 0.08 ? [3, 7] : r < 0.12 ? [4, 9] : [5, 16], key = `${(tube / r).toFixed(2)}/${m}`;
  let q = RINGE.get(key);
  if (!q) { q = new THREE.TorusGeometry(1, tube / r, n, m).toNonIndexed(); RINGE.set(key, q); }
  g.add(q, x, y, z, r, r, r, color, o);
}
// Etwas größer, weil die groben Flächen innerhalb der Kugel liegen
const PERLE = new THREE.SphereGeometry(1.1, 5, 3).toNonIndexed();
/** Kügelchen bis rund 0,1 Halbmesser: Beeren, Nasen, Augen. Halb so teuer wie die gröbste `Geo.ball`, denn davon gibt es hunderte. Nicht für helle Birnen: Vor der Nacht sieht man ihre Ecken. */
export function perle(g: Geo, r: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  g.add(PERLE, x, y, z, r, r, r, color, o);
}
const BLATT = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).toNonIndexed();
/** Liegendes Laub: nur die Oberseite, die Dicke sähe niemand */
export function laub(g: Geo, w: number, d: number, x: number, y: number, z: number, color: number, o: Opt = DRY): void {
  g.add(BLATT, x, y, z, w, 1, d, color, o);
}
const MAENTEL = new Map<string, THREE.BufferGeometry>();
/** Kegelstumpf wie `Geo.cyl`, dessen Enden in anderen Teilen stecken: ohne Deckel, mit `oben` nur ohne den unteren */
function mantel(g: Geo, rt: number, rb: number, h: number, x: number, y: number, z: number, color: number, o: Opt, seg: number, oben = false): void {
  const k = (rt / rb).toFixed(3), key = `${k}/${seg}/${oben}`;
  let q = MAENTEL.get(key);
  if (!q) {
    q = new THREE.CylinderGeometry(rt / rb, 1, 1, seg, 1, !oben).toNonIndexed();
    // Reihenfolge in three: Mantel, oberer, unterer Deckel
    if (oben) for (const [name, a] of Object.entries(q.attributes)) q.setAttribute(name, new THREE.BufferAttribute(a.array.slice(0, seg * 9 * a.itemSize), a.itemSize));
    MAENTEL.set(key, q);
  }
  g.add(q, x, y + h / 2, z, rb, h, rb, color, o);
}
const DOTS = new Map<number, THREE.BufferGeometry>();
/** Flach auf dem Boden liegendes Rechteck, von oben sichtbar */
export const fleck = (g: Geo, w: number, d: number, x: number, y: number, z: number, ry: number, color: number, o: Opt = DRY): void => patch(g, w, d, x, y, z, color, { ...o, rx: -Math.PI / 2, ry });
const ROHRE = new Map<number, THREE.BufferGeometry>();
/** Säule ohne Deckel, wo man die Enden nie sieht */
export function saeule(g: Geo, r: number, h: number, x: number, y: number, z: number, color: number, o: Opt = DRY, seg = 6): void {
  let q = ROHRE.get(seg);
  if (!q) { q = new THREE.CylinderGeometry(1, 1, 1, seg, 1, true).toNonIndexed(); ROHRE.set(seg, q); }
  g.add(q, x, y + h / 2, z, r, h, r, color, o);
}
/** Runder Aufdruck, Schauseite +z vor der Drehung */
export function dot(g: Geo, r: number, x: number, y: number, z: number, color: number, o: Opt = DRY, seg = 8): void {
  let q = DOTS.get(seg);
  if (!q) { q = new THREE.CircleGeometry(1, seg).toNonIndexed(); DOTS.set(seg, q); }
  g.add(q, x, y, z, r, r, 1, color, o);
}
/** Drehkörper, Profil von unten nach oben */
export function lathe(g: Geo, p: readonly P2[], x: number, y: number, z: number, color: number, o?: Opt, seg = 16): void {
  const b = new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), seg), n = b.toNonIndexed();
  g.add(n, x, y, z, 1, 1, 1, color, o);
  b.dispose(); n.dispose();
}
/** Ausgesägte Platte in der xy-Ebene, mittig in der Tiefe */
export function cut(g: Geo, p: readonly P2[], t: number, x: number, y: number, z: number, color: number, o?: Opt): void {
  const b = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, c]) => new THREE.Vector2(a, c))), { depth: t, bevelEnabled: false, curveSegments: 1 });
  const n = b.index ? b.toNonIndexed() : b;
  n.translate(0, 0, -t / 2);
  g.add(n, x, y, z, 1, 1, 1, color, o);
  n.dispose();
}
/** Gebogene Fläche, Schauseite u × v; ohne `both` nur sie. `tint` tönt je Ecke */
export function sheet(g: Geo, nu: number, nv: number, at: (u: number, v: number) => V3, color: number, o: Opt = {}, tint?: (u: number, v: number) => number, both = true): void {
  const b = new THREE.BufferGeometry(), pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    pos.push(...at(i / nu, j / nv));
    const c = tint?.(i / nu, j / nv) ?? 1;
    col.push(c, c, c);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i;
    idx.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
  }
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  b.setIndex(idx);
  b.computeVertexNormals();
  const f = b.toNonIndexed(), r = f.clone(), P = r.getAttribute('position'), N = r.getAttribute('normal'), Q = r.getAttribute('color');
  const src = [P, N, Q].map((a) => a.array.slice());
  for (let i = 0; i < P.count; i += 3) for (let k = 0; k < 3; k++) {
    const s = (i + 2 - k) * 3, d = i + k;
    P.setXYZ(d, src[0]![s]!, src[0]![s + 1]!, src[0]![s + 2]!);
    N.setXYZ(d, -src[1]![s]!, -src[1]![s + 1]!, -src[1]![s + 2]!);
    Q.setXYZ(d, src[2]![s]!, src[2]![s + 1]!, src[2]![s + 2]!);
  }
  g.add(f, 0, 0, 0, 1, 1, 1, color, o);
  if (both) g.add(r, 0, 0, 0, 1, 1, 1, color, o);
  for (const q of [b, f, r]) q.dispose();
}
export const line = (g: Geo, p: readonly V3[], r: number, color: number, o?: Opt): void => { for (let i = 1; i < p.length; i++) stab(g, p[i - 1]!, p[i]!, r, color, o); };
export const sag = (a: V3, b: V3, drop: number, n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] as const;
});
/** Lichterkette: Kabel und Birnen */
export function lights(g: Geo, a: V3, b: V3, drop: number, n: number, colors: readonly number[] = [C.warm]): void {
  const p = sag(a, b, drop, n);
  line(g, p, 0.012, C.tinte, DRY);
  p.slice(1, -1).forEach(([x, y, z], i) => g.ball(0.05, x, y - 0.05, z, colors[i % colors.length]!, lampe, 5));
}

/* ------------------------------------------------------------- Laube */
/** Wer sein Raumlicht über `Site.interior` bekommt, zeichnet Außen- und Innenseite der Wände getrennt. Ohne Angabe beides, innen mit eigenem Schein. */
export type Schale = 'außen' | 'innen';
/** Öffnung in einer Bretterwand: untere und obere Kante an der Stelle x, sonst null */
export type Hole = (x: number) => readonly [number, number] | null;
export const rect = (x0: number, x1: number, y0: number, y1: number): Hole => (x) => (x >= x0 - 1e-4 && x <= x1 + 1e-4 ? [y0, y1] : null);
export const round = (cx: number, cy: number, r: number): Hole => (x) => {
  const q = r * r - (x - cx) ** 2;
  return q < -1e-6 ? null : [cy - Math.sqrt(Math.max(0, q)), cy + Math.sqrt(Math.max(0, q))];
};
/**
 * Senkrechte Bretter in der xy-Ebene, Schauseite +z. Außen `color`, innen eine zweite Lage in `inner`; `teil` zeichnet nur eine von beiden.
 * `top` ist die Oberkante an der Stelle x. Bretter enden genau an den Löchern.
 */
export function boards(g: Geo, x0: number, x1: number, y0: number, top: (x: number) => number, color: number, o: { seed: number; holes?: readonly Hole[]; cuts?: readonly number[]; step?: number; inner?: number; t?: number; snow?: number; teil?: Schale }): void {
  const rng = seeded(o.seed), step = o.step ?? 0.24, t = o.t ?? 0.05, n = Math.max(1, Math.round((x1 - x0) / step));
  const xs = [...new Set([...Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n), ...(o.cuts ?? [])])].sort((a, b) => a - b);
  const tones = Array.from({ length: xs.length }, () => 0.86 + rng() * 0.22), deep = Array.from({ length: xs.length }, (_, i) => (i % 2) * 0.014);
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i]!, b = xs[i + 1]!, m = (a + b) / 2, c = tone(color, tones[i]!), z = t / 2 - deep[i]!;
    const spans: [number, number, number, number][] = [];
    let lo: P2 = [y0, y0];
    const hs = (o.holes ?? []).filter((h) => h(m)).map((h) => [h(a) ?? h(m)!, h(b) ?? h(m)!] as const).sort((p, q) => p[0][0] - q[0][0]);
    for (const [ha, hb] of hs) { spans.push([lo[0], lo[1], hb[0], ha[0]]); lo = [ha[1], hb[1]]; }
    spans.push([lo[0], lo[1], top(b), top(a)]);
    for (const [la, lb, ub, ua] of spans) {
      if (ua - la < 0.01 && ub - lb < 0.01) continue;
      const p = [[a, la, z], [b, lb, z], [b, ub, z], [a, ua, z], [a, la, -t / 2], [b, lb, -t / 2], [b, ub, -t / 2], [a, ua, -t / 2]] as const;
      if (o.teil !== 'innen') hexa(g, p, c, { snow: o.snow ?? 0 }, 1);
      if (o.teil !== 'außen') hexa(g, p, tone(o.inner ?? color, 0.94 + (i % 2) * 0.08), o.teil ? LATTEN : DRY, 2);
    }
  }
}
/** Seitenwand: dieselben Bretter, Schauseite nach ±x; lokale x-Achse läuft dabei entlang z */
export function sideBoards(g: Geo, x: number, face: 1 | -1, draw: (u: (z: number) => number) => void): void {
  g.at(x, 0, 0, (face * Math.PI) / 2, () => draw((z) => -face * z));
}
/** Fensterrahmen mit Kreuz und Sims in der xy-Ebene */
export function frame(g: Geo, x: number, y: number, z: number, w: number, h: number, color: number): void {
  for (const s of [-1, 1]) { g.box(0.06, h + 0.12, 0.1, x + (s * w) / 2, y - 0.06, z, color, DRY); g.box(w, 0.06, 0.1, x, y + (s > 0 ? h - 0.008 : -0.052), z, color, DRY); }
  g.box(0.035, h, 0.04, x, y, z, color, DRY);
  g.box(w, 0.035, 0.04, x, y + h * 0.55, z, color, DRY);
  g.box(w + 0.2, 0.05, 0.2, x, y - 0.11, z, color);
}
/** Dachfläche mit Schneekissen darauf; Ecken: vorn links, vorn rechts, hinten rechts, hinten links */
export function roofPlate(g: Geo, p: readonly [V3, V3, V3, V3], color: number, snow = 0.12, inset = 0.07): void {
  plate(g, p, 0.07, color, { snow: 0.6 });
  const m = [0, 1, 2].map((k) => (p[0][k]! + p[1][k]! + p[2][k]! + p[3][k]!) / 4) as unknown as V3;
  const l = Math.max(...p.map((q) => Math.hypot(q[0] - m[0], q[2] - m[2])));
  const q = p.map((v) => v.map((a, k) => a + (m[k]! - a) * (inset / l)) as unknown as V3);
  if (snow) hexa(g, [...q.map(([x, y, z]) => { const s = 1 - (inset * 0.9) / l; return [m[0] + (x - m[0]) * s, m[1] + (y - m[1]) * s + snow, m[2] + (z - m[2]) * s] as const; }), ...q.map(([x, y, z]) => [x, y + 0.004, z] as const)], C.schnee);
}
export function icicles(g: Geo, a: V3, b: V3, n: number, seed: number, max = 0.26): void {
  const r = seeded(seed);
  times(n, (i) => {
    const t = (i + 0.2 + r() * 0.6) / n, l = max * (0.35 + r() * 0.65);
    g.cyl(0.022, 0, l, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - l, a[2] + (b[2] - a[2]) * t, C.eis, { snow: 0, glow: 0.12 }, 5);
  });
}

/* -------------------------------------------------------------- Zaun */
/** Geht am Zaun entlang: Mitte jedes Felds, Drehung (Schauseite außen) und Länge. Die Pforte bleibt frei. */
export function around(step: number, f: (x: number, z: number, ry: number, l: number, i: number) => void): void {
  let k = 0;
  const run = (ax: number, az: number, bx: number, bz: number, ry: number) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step));
    for (let i = 0; i < n; i++) f(ax + ((bx - ax) * (i + 0.5)) / n, az + ((bz - az) * (i + 0.5)) / n, ry, L / n, k++);
  };
  const x = W / 2, z = D / 2;
  run(-x, z, x, z, 0);
  run(x, z, x, -z, Math.PI / 2);
  run(x, -z, GATE, -z, Math.PI);
  run(-GATE, -z, -x, -z, Math.PI);
  run(-x, -z, -x, z, -Math.PI / 2);
}
/** Ecken und Torpfosten */
export const posts: readonly P2[] = [[-W / 2, D / 2], [W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2], [GATE, -D / 2], [-GATE, -D / 2]];
/** Pfortenflügel als bewegtes Teil: Drehpunkt am linken Pfosten, bei Tag angelehnt */
export const gatePose = (t: Zeit, open: number): { ry: number } => ({ ry: t.hour > 8 && t.hour < 18.5 ? open : 0 });

/* -------------------------------------------------- Wiederkehrendes */
/** Regentonne unter dem Fallrohr, obenauf Eis */
export function tonne(g: Geo, x: number, z: number, color: number, wood: boolean): void {
  lathe(g, [[0.26, 0], [0.31, 0.2], [0.33, 0.4], [0.31, 0.6], [0.28, 0.76], [0.25, 0.76], [0.25, 0.66]], x, 0, z, color, DRY, 11);
  dot(g, 0.258, x, 0.69, z, C.eis, { snow: 0.25, glow: 0.12, rx: -Math.PI / 2 }, 11);
  if (wood) for (const y of [0.17, 0.57]) saeule(g, 0.333, 0.05, x, y, z, C.eisen, DRY, 11);
}
/** Eis auf der Tonne von nahem: Sprung, eingefrorenes Laub, vergessene Gießkanne */
export function tonneNah(g: Geo, x: number, z: number, seed: number): void {
  const r = seeded(seed);
  times(3, (i) => { const a = r() * 6.3; laub(g, 0.07, 0.045, x + Math.cos(a) * 0.13, 0.696 + i * 0.004, z + Math.sin(a) * 0.13, [0xb4632c, 0xd29a3a, 0x7a4a2c][i]!, { snow: 0, ry: r() * 3 }); });
  line(g, [[x - 0.2, 0.695, z + 0.08], [x - 0.03, 0.695, z + 0.02], [x + 0.06, 0.695, z - 0.08], [x + 0.19, 0.695, z - 0.1]], 0.006, 0xf4fbff, DRY);
  g.cyl(0.02, 0.02, 0.1, x, 0.14, z + 0.36, C.messing, { snow: 0, rx: Math.PI / 2 }, 6);
  g.cyl(0.02, 0, 0.12, x, 0.02, z + 0.4, C.eis, DRY, 5);
}
/** Kompost aus Latten; es dampft ein wenig, wenn der Garten das meldet */
export function kompost(g: Geo, x: number, z: number, ry: number, color: number): void {
  g.at(x, 0, z, ry, () => {
    for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(0.07, 0.72, 0.07, s * 0.44, 0, q * 0.36, tone(color, 0.8));
    times(4, (i) => { for (const q of [-1, 1]) { if (q < 0 || i < 3) g.box(0.94, 0.1, 0.03, 0, 0.05 + i * 0.16, q * 0.41, color, { snow: 0.5 }); g.box(0.03, 0.1, 0.7, q * 0.49, 0.05 + i * 0.16, 0, color, { snow: 0.5 }); } });
    g.ball(0.42, 0, 0.36, 0, 0x4b3524, { sy: 0.55, sz: 0.78, snow: 0.55 }, 9);
  });
}
export function kompostNah(g: Geo, x: number, z: number, ry: number, seed: number): void {
  const r = seeded(seed);
  g.at(x, 0, z, ry, () => {
    times(9, (i) => { const a = r() * 6.3, q = 0.1 + r() * 0.2; laub(g, 0.12, 0.07, Math.cos(a) * q, 0.575 - q * 0.35, Math.sin(a) * q, [0xc9803a, 0x5d7f52, 0xe0b24a, 0x7a4a2c][i % 4]!, { snow: 0, ry: r() * 3, rz: (r() - 0.5) * 0.7 }); });
    reif(g, 0.07, 0.022, 0.16, 0.56, 0.08, 0xd9b48c, { snow: 0, rx: 1.2 });
    stab(g, [-0.26, 0.4, 0.1], [-0.42, 1.25, 0.16], 0.022, C.latte, DRY);
    g.box(0.18, 0.05, 0.03, -0.43, 1.24, 0.16, C.latte, { snow: 0, rz: 0.2 });
  });
}
/** Nummernschild am Torpfosten: die Zahl als Punkte wie auf einem Würfel, auch ohne Lesen erkennbar */
const PIPS: readonly (readonly P2[])[] = [[], [[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]], [[-1, 1], [1, 1], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [-1, 0], [0, 0], [1, 0], [-1, -1], [1, -1]]];
export function nummer(g: Geo, n: number, x: number, y: number, z: number, ry: number): void {
  g.at(x, y, z, ry, () => {
    g.box(0.24, 0.24, 0.03, 0, -0.12, 0, C.creme, DRY);
    for (const [a, b] of PIPS[n]!) dot(g, 0.026, a * 0.07, b * 0.07, 0.018, C.rot, DRY, 6);
  });
}
/** Trittplatten von der Pforte in den Garten */
export function tritte(g: Geo, p: readonly P2[], seed: number): void {
  const r = seeded(seed);
  p.forEach(([x, z]) => g.cyl(0.2, 0.22, 0.05, x, 0, z, tone(0x8f8983, 0.9 + r() * 0.2), { snow: 0.25, ry: r() * 3, sz: 0.8 }, 7));
}
export function schneehaufen(g: Geo, x: number, z: number, r: number, h: number, ry = 0): void {
  g.ball(r, x, 0.01, z, C.schnee, { sy: h / r, sz: 0.72, ry }, 9);
}
export function gieskanne(g: Geo, x: number, y: number, z: number, ry: number, color: number): void {
  g.at(x, y, z, ry, () => {
    g.cyl(0.11, 0.13, 0.22, 0, 0, 0, color, { snow: 0.4 }, 10);
    stab(g, [0.1, 0.06, 0], [0.33, 0.27, 0], 0.022, color, DRY);
    g.cyl(0.055, 0.03, 0.05, 0.34, 0.26, 0, color, { snow: 0, rz: -0.8 }, 8);
    line(g, [[-0.1, 0.05, 0], [-0.22, 0.14, 0], [-0.17, 0.27, 0], [0.02, 0.3, 0], [0.08, 0.22, 0]], 0.014, color, DRY);
  });
}
export function topf(g: Geo, x: number, y: number, z: number, r: number, color = 0xb4633c): void {
  g.cyl(r, r * 0.72, r * 1.5, x, y, z, color, { snow: 0.5 }, 9);
  g.cyl(r * 1.13, r * 1.13, r * 0.35, x, y + r * 1.25, z, color, { snow: 0.5 }, 9);
}
/** Becher, aus dem es dampfen darf */
export function becher(g: Geo, x: number, y: number, z: number, color: number): void {
  saeule(g, 0.048, 0.1, x, y, z, color, DRY, 7);
  dot(g, 0.048, x, y + 0.092, z, 0x5a3420, { snow: 0, rx: -Math.PI / 2 }, 7);
  reif(g, 0.03, 0.009, x + 0.06, y + 0.05, z, color, DRY);
}

/* -------------------------------------------------------------- Zwerg */
export type Zwergform = { hut: number; rock: number; /** 'ohne' lässt den linken Arm für ein bewegtes Teil frei */ arm?: 'hoch' | 'ab' | 'vorn' | 'ohne'; schlaf?: boolean; koffer?: boolean };
/** Ein Arm, s = −1 links; mit Farbe hält er eine Stimmkarte */
export function zwergArm(g: Geo, s: 1 | -1, wie: 'hoch' | 'ab' | 'vorn', rock: number, karte: number | null = null): void {
  const b: V3 = wie === 'hoch' ? [s * 0.2, 0.43, 0.03] : wie === 'vorn' ? [s * 0.12, 0.2, 0.17] : [s * 0.17, 0.13, 0.05];
  g.add(STAB, s * 0.05 + b[0] / 2, 0.125 + b[1] / 2, b[2] / 2, 0.04, 0.04, Math.hypot(b[0] - s * 0.1, b[1] - 0.25, b[2]), rock, { snow: 0, ry: Math.atan2(b[0] - s * 0.1, b[2]), rx: -Math.asin((b[1] - 0.25) / Math.hypot(b[0] - s * 0.1, b[1] - 0.25, b[2])) });
  g.box(0.055, 0.055, 0.055, b[0], b[1] - 0.028, b[2], C.haut, DRY);
  if (karte !== null) g.box(0.12, 0.09, 0.014, b[0], b[1] + 0.03, b[2], karte, DRY);
}
/** Gartenzwerg, 0,62 hoch, Fuß bei y = 0, Blick nach +z. Gröber gezeichnet (`fein` = false) bleibt der Umriss gleich. */
export function zwerg(g: Geo, f: Zwergform, fein: boolean): void {
  const n = fein ? 8 : 5;
  if (fein) for (const s of [-1, 1]) perle(g, 0.065, s * 0.07, 0.04, 0.03, 0x3a2a20, { snow: 0, sz: 1.4, sy: 0.75 });
  else g.box(0.24, 0.07, 0.16, 0, 0, 0.03, 0x3a2a20, DRY);
  mantel(g, 0.095, 0.145, 0.24, 0, 0.05, 0, f.rock, DRY, n, true);
  if (fein) g.cyl(0.143, 0.143, 0.035, 0, 0.12, 0, C.tinte, DRY, n);
  g.ball(0.1, 0, 0.35, 0, C.haut, DRY, n);
  // Bart als spitzer Lappen, Hut mit geknickter Spitze
  g.cyl(0.095, 0.015, 0.2, 0, 0.14, 0.06, 0xf4f0e8, { snow: 0, rx: -0.12, sz: 0.62 }, n);
  g.cyl(0.055, 0.125, 0.17, 0, 0.385, -0.01, f.hut, { snow: 0.45 }, n);
  mantel(g, 0, 0.056, 0.17, 0.015, 0.545, -0.025, f.hut, { snow: 0.5, rz: -0.25, rx: -0.2 }, n);
  if (f.arm !== 'ohne') zwergArm(g, -1, f.arm ?? 'ab', f.rock);
  zwergArm(g, 1, f.arm === 'vorn' ? 'vorn' : 'ab', f.rock);
  if (!fein) return;
  perle(g, 0.034, 0, 0.345, 0.105, 0xd98a6a, DRY);
  for (const s of [-1, 1]) {
    if (f.schlaf) g.box(0.034, 0.008, 0.01, s * 0.042, 0.37, 0.088, C.tinte, DRY);
    else perle(g, 0.013, s * 0.042, 0.375, 0.088, C.tinte, DRY);
    perle(g, 0.036, s * 0.035, 0.31, 0.088, 0xf4f0e8, { snow: 0, sx: 1.3, sy: 0.7 });
  }
  g.box(0.045, 0.04, 0.02, 0, 0.118, 0.143, C.messing, DRY);
  if (f.koffer) {
    g.box(0.18, 0.13, 0.07, 0.24, 0, 0.05, 0x8a5a34, { snow: 0.2 });
    for (const s of [-1, 1]) g.box(0.02, 0.138, 0.08, 0.24 + s * 0.05, 0, 0.05, C.messing, { snow: 0.2 });
    reif(g, 0.03, 0.009, 0.24, 0.14, 0.05, C.tinte, DRY);
    // Aufkleber aus aller Welt
    for (const [x, y, c] of [[0.2, 0.085, 0x3f78b8], [0.24, 0.05, 0xef9fb0], [0.29, 0.08, 0xf0b93a]] as const) g.box(0.032, 0.026, 0.01, x, y, 0.088, c, DRY);
  }
}

/* ------------------------------------------------- Rohbau und Möbel */
export type Rohbau = {
  readonly w: number; readonly d: number; readonly color: number; readonly inner: number; readonly seed: number;
  /** Oberkante der Seitenwände an der Tiefe z, der Giebel an der Stelle x */
  readonly side: (z: number) => number; readonly gable?: (x: number) => number;
  readonly back?: readonly Hole[]; readonly left?: readonly Hole[]; readonly right?: readonly Hole[];
  /** Kanten der Löcher, damit die Bretter dort enden; hinten in x, seitlich in z */
  readonly backCuts?: readonly number[]; readonly sideCuts?: readonly number[];
  readonly floor?: number;
};
/** Drei Bretterwände und Boden, vorn (+z) offen; die Innenhaut liegt unter dem Raumlicht der Laube. Löcher rechnen in lokalen Koordinaten der Laube. */
export function rohbau(g: Geo, r: Rohbau, teil: Schale): void {
  const { w, d } = r, y = r.floor ?? 0.14, top = r.gable ?? (() => r.side(-d / 2));
  if (teil === 'außen') g.box(w + 0.12, y, d + 0.12, 0, 0, 0, tone(C.dunkel, 0.9), DRY);
  else g.box(w - 0.06, 0.03, d - 0.04, 0, y, 0.02, C.holz, BRETTER);
  g.at(0, 0, -d / 2, Math.PI, () => boards(g, -w / 2, w / 2, y, (x) => top(-x), r.color, { seed: r.seed, inner: r.inner, holes: r.back?.map((h) => (x: number) => h(-x)), cuts: r.backCuts?.map((x) => -x), teil }));
  for (const s of [1, -1] as const) sideBoards(g, (s * w) / 2, s, (u) => boards(g, -d / 2, d / 2, y, (q) => r.side(u(q)) - 0.004, r.color, { seed: r.seed + 1 + s, inner: r.inner, holes: (s > 0 ? r.right : r.left)?.map((h) => (q: number) => h(u(q))), cuts: r.sideCuts?.map(u), teil }));
  if (teil === 'außen') for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(0.1, r.side((q * d) / 2) - 0.02, 0.1, (s * w) / 2, 0, (q * d) / 2, tone(r.color, 0.72), DRY);
}
/** Bretter unter dem Dach, Schauseite nach unten. Liegt knapp unter der Dachplatte und nur über dem Raum. */
export function decke(g: Geo, [x0, x1]: P2, [z0, z1]: P2, y: (x: number, z: number) => number, color: number): void {
  sheet(g, 1, 1, (u, v) => { const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * v; return [x, y(x, z), z]; }, color, BRETTER, undefined, false);
}
/** Fensterrahmen von innen, z ist die Mitte der Wand, `s` zeigt in den Raum. Der äußere (`frame`) bekommt nur das Licht der Straße. */
export function innenrahmen(g: Geo, x: number, y: number, z: number, s: 1 | -1, w: number, h: number, color: number): void {
  const leiste = (b: number, l: number, dx: number, dy: number): void => void g.box(b, l, 0.02, x + dx, y + dy, z + s * 0.055, color, LACK);
  for (const q of [-1, 1]) { leiste(0.062, h + 0.13, (q * w) / 2, -0.065); leiste(w + 0.06, 0.062, 0, q > 0 ? h - 0.009 : -0.053); }
  leiste(0.037, h, 0, 0); leiste(w, 0.037, 0, h * 0.55 - 0.001);
  // Verkleidet den Teil der Fensterbank, der in den Raum ragt
  g.box(w + 0.21, 0.056, 0.075, x, y - 0.113, z + s * 0.066, color, LACK);
}
export function regal(g: Geo, x: number, y: number, z: number, w: number, d = 0.2): void {
  g.box(w, 0.035, d, x, y, z, C.hell, HOLZ);
}
/** Einmachglas mit Deckel */
export function glas(g: Geo, x: number, y: number, z: number, color: number, k = 1): void {
  saeule(g, 0.055 * k, 0.13 * k, x, y, z, color, DRY);
  g.cyl(0.05 * k, 0.057 * k, 0.03 * k, x, y + 0.13 * k, z, C.rot, DRY, 6);
}
export function haengelampe(g: Geo, x: number, y: number, z: number, h: number, color: number): void {
  stab(g, [x, y, z], [x, y - h, z], 0.01, C.tinte, DRY);
  g.cyl(0.04, 0.15, 0.1, x, y - h - 0.08, z, color, LACK, 10);
  g.ball(0.065, x, y - h - 0.1, z, C.warm, lampe, 7);
}
export function hocker(g: Geo, x: number, z: number, y: number, color: number, h = 0.36): void {
  g.cyl(0.16, 0.16, 0.045, x, y + h - 0.045, z, color, LACK, 10);
  times(3, (i) => { const a = i * 2.1; stab(g, [x + Math.cos(a) * 0.08, y + h - 0.04, z + Math.sin(a) * 0.08], [x + Math.cos(a) * 0.15, y, z + Math.sin(a) * 0.15], 0.018, tone(color, 0.7), DRY); });
}
export function sessel(g: Geo, x: number, y: number, z: number, ry: number, color: number): void {
  g.at(x, y, z, ry, () => {
    g.box(0.56, 0.26, 0.5, 0, 0.06, 0, color, STOFF);
    g.box(0.44, 0.09, 0.42, 0, 0.32, 0.03, tone(color, 1.25), STOFF);
    g.box(0.56, 0.52, 0.14, 0, 0.3, -0.24, color, { ...STOFF, rx: -0.12 });
    g.cyl(0.07, 0.07, 0.56, 0, 0.5, -0.29, color, { ...STOFF, rz: Math.PI / 2 }, 9);
    for (const s of [-1, 1]) { g.box(0.1, 0.2, 0.46, s * 0.27, 0.3, 0, color, STOFF); g.cyl(0.06, 0.06, 0.46, s * 0.27, 0.27, 0, color, { ...STOFF, rx: Math.PI / 2 }, 8); }
  });
}
