/**
 * Sucht Flächen, die sich um denselben Platz streiten. Liegen zwei verschieden aussehende Flächen fast in einer Ebene und
 * schauen in dieselbe Richtung, entscheidet das Runden der Tiefe, welche man sieht: Sie flimmern, sobald sich etwas bewegt.
 *
 * Gemeldet wird ein Paar, wenn alles zutrifft:
 *  1. gleiche Blickrichtung. Rückseiten zeichnet niemand, Rücken an Rücken stört also nicht.
 *  2. verschiedenes Aussehen (`differs`). Gleiches auf Gleichem sieht man nicht.
 *  3. Abstand kleiner als `need` für die Breite der Überlappung.
 *  4. Vor der Überlappung ist irgendwo freie Luft (`open`): kein Körper steckt darüber, und sie liegt nicht auf dem Boden.
 */
import * as THREE from 'three';
import { Geo } from '../src/view/geo.ts';

export type Teil = {
  readonly shape: THREE.BufferGeometry; readonly at: THREE.Matrix4;
  readonly r: number; readonly g: number; readonly b: number; readonly snow: number; readonly glow: number; readonly q: number; readonly stuff: number;
  /** Bauwerk oder Fahrzeug */
  readonly wo: string;
  /** Zeile im Quelltext, wenn bekannt */
  readonly von?: string;
  /** Regelwerk des Materials: Nur gleiche lassen sich an `snow`, `q` und `stuff` vergleichen. */
  readonly art: Art;
  /** Netz, das gerade ausgeblendet ist. Zwei verschiedene davon sind meist Fassungen desselben Dings und nie zugleich da. */
  readonly aus?: THREE.Object3D | undefined;
  readonly netz?: boolean;
  /** Nur zwischen diesen Entfernungen der Kamera zu sehen, wenn es grobe und feine Fassungen gibt */
  readonly sicht?: readonly [ab: number, bis: number];
};
/** welt: aMat ist Schnee, Leuchten, Viertel, Werkstoff. wagen: aMat ist Eigenlicht, Leuchten, Glanz (rolling/kit.ts). farbe: nur Farbe */
export type Art = 'welt' | 'wagen' | 'farbe';
export type Fund = {
  readonly a: Teil; readonly b: Teil;
  /** Schwerpunkt der Überlappung, ihre Normale, sichtbare Fläche, Breite, Abstand und nötiger Abstand */
  readonly at: readonly [number, number, number]; readonly n: readonly [number, number, number]; readonly area: number; readonly wide: number; readonly gap: number; readonly need: number;
};
/** Was welche Regel verworfen hat, damit keine zu viel schluckt */
export type Bilanz = { teile: number; paare: number; gleich: number; genug: number; klein: number; verdeckt: number };

/* ------------------------------------------------------ nötiger Abstand */

/*
 * Tiefe mit 24 Bit: Eine Stufe misst d²/(nah·2²⁴) in Entfernung d. Zwei Stufen trennen sicher.
 * - Freie Kamera (`lens` in camera/rig.ts): nah = 0,02·Abstand des Blickziels, mindestens 0,3. Was dreimal so weit weg ist wie
 *   das Ziel, liegt noch klar im Bild. Gerechnet bis 190, dem Abstand, aus dem man den Tisch als Ganzes sieht.
 * - Mitfahren (`lens` in session.ts): nah = 0,08 im Führerstand, 0,05 am Platz. Gerechnet bis 25: So weit reicht der
 *   Bahnsteig gegenüber. Weiter draußen bräuchte alles Zentimeter; das löst die Nahebene, nicht das Modell.
 * - Netze der Welt liegen bis 380 Einheiten vom Ursprung. Einfache Fließkommazahlen runden dort auf 0,00003, über zwei Matrizen
 *   kommt rund ein Zehntausendstel zusammen. Näher als 0,0004 kommt sich deshalb nichts.
 * Ein schmaler Streifen ist ab `wide`·800 Einheiten kleiner als zwei Bildpunkte; für ihn zählt nur, was davor liegt.
 */
const STEP = 2 ** -24, PIXELS = 800, ROUND = 0.0004;
export function need(wide: number, bis = Infinity): number {
  const seen = Math.min(wide * PIXELS, bis), free = Math.min(190, seen), seat = Math.min(25, seen);
  return Math.max(ROUND, (2 * STEP * free * free) / Math.max(0.3, (0.02 * free) / 3), (2 * STEP * seat * seat) / 0.05);
}
const MOST = need(Infinity);
/** Schmaler oder kleiner ist auch aus nächster Nähe nur ein Punkt. */
const THIN = 0.004, TINY = 0.0002;
/** Normalen, deren Flächen auf ein Zehntel Einheit weniger als `ROUND` auseinanderlaufen */
const SAME = Math.cos(0.004);
/** So viel freie Luft muss vor einer Stelle sein, damit eine Kamera hineinsieht. */
const AIR = 0.12;
/** Tiefer sitzt kein Auge über Boden oder Fußboden (Kind auf einer Bank); die freie Kamera schaut ohnehin nur abwärts. Unterseiten darunter sieht niemand. */
const EYE = 0.9;

/* ------------------------------------------------------------- Flächen */

/** Ebene Stücke einer Form: Dreiecke gleicher Ebene und Eckfarbe zusammen, neun Zahlen je Dreieck */
type Facet = { readonly tris: Float64Array; readonly tint: readonly [number, number, number] };
const facetsOf = (() => {
  const known = new WeakMap<THREE.BufferGeometry, Facet[]>();
  return (g: THREE.BufferGeometry): Facet[] => {
    const old = known.get(g);
    if (old) return old;
    const p = g.getAttribute('position'), c = g.getAttribute('color'), n = g.index ? g.index.count : p.count, by = new Map<string, { t: number[]; tint: [number, number, number] }>();
    const at = (i: number): number => (g.index ? g.index.getX(i) : i);
    for (let i = 0; i + 2 < n; i += 3) {
      const [a, b, d] = [at(i), at(i + 1), at(i + 2)], t = [a, b, d].flatMap((k) => [p.getX(k), p.getY(k), p.getZ(k)]);
      const [nx, ny, nz, l] = normal(t, 0);
      if (l < 1e-12) continue;
      const tint: [number, number, number] = c ? [c.getX(a), c.getY(a), c.getZ(a)] : [1, 1, 1];
      const key = [nx, ny, nz, nx * t[0]! + ny * t[1]! + nz * t[2]!, ...tint].map((v) => Math.round(v * 2000)).join();
      const f = by.get(key);
      if (f) f.t.push(...t);
      else by.set(key, { t, tint });
    }
    const made = [...by.values()].map((f) => ({ tris: Float64Array.from(f.t), tint: f.tint }));
    known.set(g, made);
    return made;
  };
})();
/** Normale eines Dreiecks ab Stelle i und doppelte Fläche */
function normal(t: ArrayLike<number>, i: number): [number, number, number, number] {
  const ux = t[i + 3]! - t[i]!, uy = t[i + 4]! - t[i + 1]!, uz = t[i + 5]! - t[i + 2]!, vx = t[i + 6]! - t[i]!, vy = t[i + 7]! - t[i + 1]!, vz = t[i + 8]! - t[i + 2]!;
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z);
  return l ? [x / l, y / l, z / l, l] : [0, 0, 0, 0];
}
/** Eine Fläche in der Welt */
type Face = { readonly tris: Float64Array; readonly nx: number; readonly ny: number; readonly nz: number; readonly box: Float64Array; readonly tint: readonly [number, number, number] };
function boxOf(t: Float64Array): Float64Array {
  const b = new Float64Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  for (let i = 0; i < t.length; i++) {
    const k = i % 3;
    if (t[i]! < b[k]!) b[k] = t[i]!;
    if (t[i]! > b[k + 3]!) b[k + 3] = t[i]!;
  }
  return b;
}
const meets = (a: Float64Array, b: Float64Array, e: number): boolean => a[0]! <= b[3]! + e && b[0]! <= a[3]! + e && a[1]! <= b[4]! + e && b[1]! <= a[4]! + e && a[2]! <= b[5]! + e && b[2]! <= a[5]! + e;

/* ------------------------------------------------------------ Aussehen */

const root = (v: number): number => Math.sqrt(Math.max(0, v));
function differs(a: Teil, ta: Facet['tint'], b: Teil, tb: Facet['tint'], up: number): boolean {
  const d = Math.abs(root(a.r * ta[0]) - root(b.r * tb[0])) + Math.abs(root(a.g * ta[1]) - root(b.g * tb[1])) + Math.abs(root(a.b * ta[2]) - root(b.b * tb[2]));
  if (d > 0.03 || Math.abs(a.glow - b.glow) > 0.05) return true;
  if (a.art !== b.art || a.art === 'farbe') return false;
  if (a.art === 'wagen') return Math.abs(a.snow - b.snow) > 0.1 || Math.abs(a.q - b.q) > 0.15;
  return a.stuff !== b.stuff || (up > 0.25 && Math.abs(a.snow - b.snow) > 0.1);
}

/* -------------------------------------------------------- Überlappung */

/** Schneidet das Vieleck `p` (x, y im Wechsel) mit einem Dreieck, beide links herum */
function clip(p: number[], t: readonly number[]): number[] {
  for (let e = 0; e < 3 && p.length; e++) {
    const x0 = t[e * 2]!, y0 = t[e * 2 + 1]!, x1 = t[((e + 1) % 3) * 2]!, y1 = t[((e + 1) % 3) * 2 + 1]!, out: number[] = [], n = p.length / 2;
    const side = (i: number): number => (x1 - x0) * (p[i * 2 + 1]! - y0) - (y1 - y0) * (p[i * 2]! - x0);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = side(i), b = side(j);
      if (a >= 0) out.push(p[i * 2]!, p[i * 2 + 1]!);
      if (a >= 0 !== b >= 0) {
        const k = a / (a - b);
        out.push(p[i * 2]! + (p[j * 2]! - p[i * 2]!) * k, p[i * 2 + 1]! + (p[j * 2 + 1]! - p[i * 2 + 1]!) * k);
      }
    }
    p = out;
  }
  return p;
}
type Piece = { readonly area: number; readonly pts: readonly (readonly [number, number, number])[] };
/** Gemeinsame Stücke zweier Flächen auf der Ebene von `a`, dazu der Abstand von `b` in ihrer Mitte */
function overlap(a: Face, b: Face): { pieces: Piece[]; area: number; wide: number; gap: number; low: number; high: number } | null {
  const { nx, ny, nz } = a, ux0 = Math.abs(nx) < 0.7 ? 1 : 0, dot = ux0 ? nx : ny;
  let ux = ux0 - nx * dot, uy = (ux0 ? 0 : 1) - ny * dot, uz = -nz * dot;
  const l = Math.hypot(ux, uy, uz);
  ux /= l, uy /= l, uz /= l;
  const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux, ox = a.tris[0]!, oy = a.tris[1]!, oz = a.tris[2]!;
  const flat = (f: Face): number[][] => {
    const out: number[][] = [];
    for (let i = 0; i < f.tris.length; i += 9) {
      const t: number[] = [];
      for (let k = i; k < i + 9; k += 3) {
        const x = f.tris[k]! - ox, y = f.tris[k + 1]! - oy, z = f.tris[k + 2]! - oz;
        t.push(x * ux + y * uy + z * uz, x * vx + y * vy + z * vz);
      }
      out.push(t);
    }
    return out;
  };
  const A = flat(a), B = flat(b), h = (x: number, y: number, z: number): number => (((b.tris[0]! - x) * b.nx + (b.tris[1]! - y) * b.ny + (b.tris[2]! - z) * b.nz) / (nx * b.nx + ny * b.ny + nz * b.nz));
  const pieces: Piece[] = [];
  let area = 0, gap = 0, low = Infinity, high = -Infinity, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, s0 = Infinity, s1 = -Infinity, d0 = Infinity, d1 = -Infinity;
  for (const p of A) for (const q of B) {
    if (Math.max(p[0]!, p[2]!, p[4]!) < Math.min(q[0]!, q[2]!, q[4]!) || Math.max(q[0]!, q[2]!, q[4]!) < Math.min(p[0]!, p[2]!, p[4]!) || Math.max(p[1]!, p[3]!, p[5]!) < Math.min(q[1]!, q[3]!, q[5]!) || Math.max(q[1]!, q[3]!, q[5]!) < Math.min(p[1]!, p[3]!, p[5]!)) continue;
    const c = clip(p, q), n = c.length / 2;
    if (n < 3) continue;
    let s = 0;
    for (let i = 1; i + 1 < n; i++) s += (c[i * 2]! - c[0]!) * (c[i * 2 + 3]! - c[1]!) - (c[i * 2 + 2]! - c[0]!) * (c[i * 2 + 1]! - c[1]!);
    s /= 2;
    if (s < 1e-9) continue;
    let mx = 0, my = 0;
    const pts: [number, number, number][] = [], world = (x: number, y: number): [number, number, number] => [ox + ux * x + vx * y, oy + uy * x + vy * y, oz + uz * x + vz * y];
    for (let i = 0; i < n; i++) {
      const x = c[i * 2]!, y = c[i * 2 + 1]!;
      mx += x / n;
      my += y / n;
      x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y), s0 = Math.min(s0, x + y), s1 = Math.max(s1, x + y), d0 = Math.min(d0, x - y), d1 = Math.max(d1, x - y);
      const g = h(...world(x, y));
      low = Math.min(low, g), high = Math.max(high, g);
    }
    // Mitte und etwas eingerückte Ecken als Stichproben für die Sicht
    pts.push(world(mx, my));
    for (let i = 0; i < n; i++) pts.push(world(mx + (c[i * 2]! - mx) * 0.85, my + (c[i * 2 + 1]! - my) * 0.85));
    const g = h(...pts[0]!);
    gap += g * s;
    area += s;
    pieces.push({ area: s, pts });
  }
  if (!area) return null;
  const long = Math.max(x1 - x0, y1 - y0, (s1 - s0) / Math.SQRT2, (d1 - d0) / Math.SQRT2);
  return { pieces, area, wide: area / long, gap: gap / area, low, high };
}

/* --------------------------------------------------------------- Suche */

/** Raster mit Feldern in Zweierpotenzen: Jedes Teil liegt dort, wo es höchstens wenige Felder belegt. */
class Raster {
  private readonly levels = new Map<number, Map<number, number[]>>();
  private readonly stamp: Uint32Array;
  private turn = 0;
  readonly boxes: readonly Float64Array[];
  readonly level: Int8Array;
  constructor(boxes: readonly Float64Array[]) {
    this.boxes = boxes;
    this.stamp = new Uint32Array(boxes.length);
    this.level = new Int8Array(boxes.length);
    boxes.forEach((b, i) => {
      const k = Math.max(-2, Math.ceil(Math.log2(Math.max(b[3]! - b[0]!, b[4]! - b[1]!, b[5]! - b[2]!, 1e-6))));
      this.level[i] = k;
      let l = this.levels.get(k);
      if (!l) this.levels.set(k, (l = new Map()));
      this.cells(b, 2 ** k, (c) => {
        const list = l.get(c);
        if (list) list.push(i);
        else l.set(c, [i]);
      });
    });
  }
  private cells(b: Float64Array, s: number, fn: (c: number) => void): void {
    const e = MOST, x1 = Math.floor((b[3]! + e) / s), y1 = Math.floor((b[4]! + e) / s), z1 = Math.floor((b[5]! + e) / s);
    for (let x = Math.floor((b[0]! - e) / s); x <= x1; x++) for (let y = Math.floor((b[1]! - e) / s); y <= y1; y++) for (let z = Math.floor((b[2]! - e) / s); z <= z1; z++) fn((x + 32768) * 4294967296 + (y + 32768) * 65536 + (z + 32768));
  }
  /** Alle Teile, deren Hülle `b` berührt, jedes einmal; auf Wunsch nur die in Feldern ab der Stufe `least` */
  near(b: Float64Array, least = -Infinity): number[] {
    const out: number[] = [], turn = ++this.turn, seen = (i: number): void => {
      if (this.stamp[i] === turn) return;
      this.stamp[i] = turn;
      if (meets(b, this.boxes[i]!, MOST)) out.push(i);
    };
    for (const [k, l] of this.levels) {
      if (k < least) continue;
      const s = 2 ** k;
      // Für viel kleinere Felder ist es schneller, die belegten durchzugehen.
      if (((b[3]! - b[0]!) / s + 2) * ((b[4]! - b[1]!) / s + 2) * ((b[5]! - b[2]!) / s + 2) > l.size) for (const list of l.values()) list.forEach(seen);
      else this.cells(b, s, (c) => l.get(c)?.forEach(seen));
    }
    return out;
  }
}
/** Blick aus der Fläche heraus: gerade, schräg und flach, je viermal */
const LOOK: readonly (readonly [number, number, number])[] = [[0, 0, 1], ...[0.7, 1.25].flatMap((a) => [0.4, 1.97, 3.54, 5.11].map((k) => [Math.sin(a) * Math.cos(k), Math.sin(a) * Math.sin(k), Math.cos(a)] as const))];
/** Weiter reicht kein Körper, in dem etwas steckt. */
const FAR = 14, STRIDE = 1;

const BODEN: Teil = { shape: new THREE.BufferGeometry(), at: new THREE.Matrix4(), r: 1, g: 1, b: 1, snow: 1, glow: 0, q: 0, stuff: 0, wo: 'boden', von: 'boden', art: 'farbe' };
const aus = (a: Teil, b: Teil): boolean => a.aus !== b.aus && a.netz === true && b.netz === true;

/** Höhe des Bodens; `y` sagt, ob man darüber steht oder in einer Höhle darunter. */
export type Boden = (x: number, z: number, y: number) => number;
export class Flaechen {
  readonly bilanz: Bilanz = { teile: 0, paare: 0, gleich: 0, genug: 0, klein: 0, verdeckt: 0 };
  private readonly teile: readonly Teil[];
  private readonly faces: (Face[] | undefined)[] = [];
  private readonly raster: Raster;
  private readonly ground: Boden | null;
  private readonly augen: THREE.Box3 | null;
  /** `ground`: Höhe des Bodens. Was darunter liegt oder dicht darüber nach unten schaut, sieht niemand. `augen`: Raum, in dem Kameras sein können; was ihm ganz den Rücken kehrt, sieht niemand. */
  constructor(teile: readonly Teil[], ground: Boden | null = null, augen: THREE.Box3 | null = null) {
    this.teile = teile;
    this.augen = augen;
    this.ground = ground;
    this.bilanz.teile = teile.length;
    const v = new THREE.Box3();
    this.raster = new Raster(teile.map((t) => {
      if (!t.shape.boundingBox) t.shape.computeBoundingBox();
      v.copy(t.shape.boundingBox!).applyMatrix4(t.at);
      return new Float64Array([v.min.x, v.min.y, v.min.z, v.max.x, v.max.y, v.max.z]);
    }));
  }
  private of(i: number): Face[] {
    let f = this.faces[i];
    if (f) return f;
    const { shape, at: { elements: e } } = this.teile[i]!;
    f = [];
    for (const { tris, tint } of facetsOf(shape)) {
      const t = new Float64Array(tris.length);
      for (let k = 0; k < t.length; k += 3) for (let a = 0; a < 3; a++) t[k + a] = e[a]! * tris[k]! + e[a + 4]! * tris[k + 1]! + e[a + 8]! * tris[k + 2]! + e[a + 12]!;
      const [nx, ny, nz, l] = normal(t, 0);
      if (l > 1e-10) f.push({ tris: t, nx, ny, nz, box: boxOf(t), tint });
    }
    return (this.faces[i] = f);
  }
  /** Deckflächen, die fast genau im Boden liegen */
  boden(): Fund[] {
    const { ground, teile } = this, out: Fund[] = [];
    if (ground) for (let i = 0; i < teile.length; i++) {
      const b = this.raster.boxes[i]!, y = ground((b[0]! + b[3]!) / 2, (b[2]! + b[5]!) / 2, (b[1]! + b[4]!) / 2);
      if (b[4]! < y - 0.5 || b[1]! > y + 0.5) continue;
      for (const f of this.of(i)) {
        if (f.ny < 0.98 || f.box[4]! - f.box[1]! > 0.5) continue;
        let area = 0, close = 0, at: [number, number, number] | undefined, gap = 0;
        for (let k = 0; k < f.tris.length; k += 9) {
          const [, , , l] = normal(f.tris, k), t = f.tris;
          area += l / 2;
          for (const [u, v] of [[1 / 3, 1 / 3], [0.15, 0.15], [0.7, 0.15], [0.15, 0.7]] as const) {
            const p = [0, 1, 2].map((a) => t[k + a]! * (1 - u - v) + t[k + 3 + a]! * u + t[k + 6 + a]! * v) as [number, number, number], d = p[1] - ground(p[0], p[2], p[1]);
            if (Math.abs(d) >= MOST || !this.open(p, f, Math.max(0, -d) + 0.003)) continue;
            close += l / 8;
            at ??= p;
            gap = Math.max(gap, Math.abs(d));
          }
        }
        if (at && close > area / 2 && close > 0.02) out.push({ a: teile[i]!, b: BODEN, at, n: [f.nx, f.ny, f.nz], area: close, wide: Math.sqrt(close), gap, need: MOST });
      }
    }
    return out;
  }
  /** Sucht alle Paare; `ask` wählt aus, wessen Paare zählen. */
  suche(ask: (a: Teil, b: Teil) => boolean = () => true): Fund[] {
    const { teile, raster } = this, out: Fund[] = [];
    // Kleine suchen große, unter gleich großen das frühere das spätere: So findet sich jedes Paar einmal.
    for (let i = 0; i < teile.length; i++) for (const j of raster.near(raster.boxes[i]!, raster.level[i])) {
      if (j === i || (j < i && raster.level[i] === raster.level[j]) || !ask(teile[i]!, teile[j]!) || aus(teile[i]!, teile[j]!)) continue;
      const a = raster.boxes[i]!, b = raster.boxes[j]!, both = new Float64Array(6);
      for (let k = 0; k < 3; k++) both[k] = Math.max(a[k]!, b[k]!) - MOST, both[k + 3] = Math.min(a[k + 3]!, b[k + 3]!) + MOST;
      const A = this.of(i).filter((f) => meets(f.box, both, 0)), B = this.of(j).filter((f) => meets(f.box, both, 0));
      for (const f of A) for (const g of B) if (f.nx * g.nx + f.ny * g.ny + f.nz * g.nz > SAME && meets(f.box, g.box, MOST)) this.pair(i, f, j, g, out);
    }
    return out;
  }
  private pair(i: number, f: Face, j: number, g: Face, out: Fund[]): void {
    const { bilanz } = this, a = this.teile[i]!, b = this.teile[j]!, o = overlap(f, g);
    // Kreuzen sich zwei Ebenen schräg, gibt es eine saubere Schnittlinie.
    if (!o || o.high - o.low > 4 * MOST) return;
    bilanz.paare++;
    const [from, to] = [0, 1].map((k) => (k ? Math.min : Math.max)(...[a, b].map((t) => t.sicht?.[k] ?? (k ? Infinity : 0)))) as [number, number];
    if (from >= to) return;
    const least = need(o.wide, to), gap = o.low < 0 && o.high > 0 ? 0 : Math.min(Math.abs(o.low), Math.abs(o.high));
    if (gap >= least) return void bilanz.genug++;
    if (!differs(a, f.tint, b, g.tint, f.ny)) return void bilanz.gleich++;
    if (o.wide < THIN || o.area < TINY || o.wide * PIXELS < from) return void bilanz.klein++;
    // Die größten Stücke stehen für alle.
    const lift = Math.max(0, o.high) + 0.001, probe = o.pieces.sort((p, q) => q.area - p.area).slice(0, 6);
    let area = 0, whole = 0, at: readonly [number, number, number] | undefined;
    for (const p of probe) {
      const seen = p.pts.filter((q) => this.open(q, f, lift));
      whole += p.area;
      area += (p.area * seen.length) / p.pts.length;
      at ??= seen[0];
    }
    area *= o.area / whole;
    if (!at || area < TINY) return void bilanz.verdeckt++;
    out.push({ a, b, at, n: [f.nx, f.ny, f.nz], area, wide: o.wide, gap, need: least });
  }
  /** Ist vor dieser Stelle in irgendeiner Richtung freie Luft? Trifft der erste Blick eine Fläche von innen, steckt die Stelle in einem Körper. */
  private open(p: readonly [number, number, number], { nx, ny, nz }: Face, lift: number): boolean {
    const x = p[0] + nx * lift, y = p[1] + ny * lift, z = p[2] + nz * lift, { ground } = this;
    if (ground && y < ground(x, z, y) - 0.01) return false;
    const { augen: A } = this;
    if (A && ((nx > 0 ? A.max.x : A.min.x) - x) * nx + ((ny > 0 ? A.max.y : A.min.y) - y) * ny + ((nz > 0 ? A.max.z : A.min.z) - z) * nz <= 0) return false;
    const k = Math.abs(nx) < 0.7 ? 1 : 0, dot = k ? nx : ny, ux = k - nx * dot, uy = 1 - k - ny * dot, uz = -nz * dot, l = Math.hypot(ux, uy, uz), vx = (ny * uz - nz * uy) / l, vy = (nz * ux - nx * uz) / l, vz = (nx * uy - ny * ux) / l;
    return LOOK.some(([a, b, c]) => {
      const dx = (ux / l) * a + vx * b + nx * c, dy = (uy / l) * a + vy * b + ny * c, dz = (uz / l) * a + vz * b + nz * c;
      // Nach unten muss Platz für ein Auge sein, sonst genügt ein Spalt.
      const room = dy < 0 && ny < -0.5 ? EYE / -dy : AIR;
      if (ground && y + dy * room < ground(x + dx * room, z + dz * room, y)) return false;
      // Zählt mit, in wie viele Körper der Blick ein- und austritt. Tritt er öfter aus als ein, begann er in einem.
      // Ein Körper dicht davor versperrt den Blick mit seiner fernen Seite. Fehlt die, steht er auf links oder ist ein einseitiges Blatt, und die Kamera sieht hindurch, wenn dahinter Platz für sie ist.
      let deep = 0, first = true, zu = false;
      for (let from = 0; from < FAR; from += STRIDE) for (const hit of this.ray(x, y, z, dx, dy, dz, from, from + STRIDE)) {
        if (first && hit > 0 && hit < room) {
          const far = hit + AIR;
          if (dy < 0 && ny < -0.5) return false;
          if (ground && y + dy * far < ground(x + dx * far, z + dz * far, y + dy * far)) return false;
          zu = true;
        }
        first = false;
        deep += hit > 0 ? 1 : -1;
        if (deep < 0 || (zu && deep === 0)) return false;
      }
      return true;
    });
  }
  /** Alle Treffer zwischen `from` und `to` der Reihe nach: Entfernung, beim Austritt aus einem Körper negativ */
  private ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, from: number, to: number): number[] {
    const box = new Float64Array(6), hits: number[] = [];
    [x, y, z].forEach((o, k) => {
      const d = [dx, dy, dz][k]!, a = o + d * from, b = o + d * to;
      box[k] = Math.min(a, b), box[k + 3] = Math.max(a, b);
    });
    for (const i of this.raster.near(box)) {
      const q = this.raster.boxes[i]!, slab = (o: number, d: number, k: number): void => {
        const a = (q[k]! - 1e-6 - o) / d, b = (q[k + 3]! + 1e-6 - o) / d;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      };
      let t0 = from, t1 = to;
      slab(x, dx || 1e-12, 0), slab(y, dy || 1e-12, 1), slab(z, dz || 1e-12, 2);
      if (t0 > t1) continue;
      for (const f of this.of(i)) {
        const down = dx * f.nx + dy * f.ny + dz * f.nz;
        if (Math.abs(down) < 1e-6) continue;
        const t = ((f.tris[0]! - x) * f.nx + (f.tris[1]! - y) * f.ny + (f.tris[2]! - z) * f.nz) / down;
        if (t >= from && t < to && inside(f, x + dx * t, y + dy * t, z + dz * t)) hits.push(down < 0 ? t : -t - 1e-9);
      }
    }
    return hits.sort((a, b) => Math.abs(a) - Math.abs(b));
  }
}
function inside({ tris: t, nx, ny, nz, box }: Face, x: number, y: number, z: number): boolean {
  if (x < box[0]! - 1e-6 || x > box[3]! + 1e-6 || y < box[1]! - 1e-6 || y > box[4]! + 1e-6 || z < box[2]! - 1e-6 || z > box[5]! + 1e-6) return false;
  const left = (a: number, b: number): boolean => {
    const ex = t[b]! - t[a]!, ey = t[b + 1]! - t[a + 1]!, ez = t[b + 2]! - t[a + 2]!, px = x - t[a]!, py = y - t[a + 1]!, pz = z - t[a + 2]!;
    return (ey * pz - ez * py) * nx + (ez * px - ex * pz) * ny + (ex * py - ey * px) * nz >= -1e-9;
  };
  for (let i = 0; i < t.length; i += 9) if (left(i, i + 3) && left(i + 3, i + 6) && left(i + 6, i)) return true;
  return false;
}

/* -------------------------------------------------------------- Sammeln */

/** Merkt sich zu jedem Bauteil, welche Zeile es gezeichnet hat, und zu jedem Netz aus `Geo.build` seine Bauteile. */
const lines = new WeakMap<object, Error>(), built = new WeakMap<THREE.BufferGeometry, Geo['parts']>();
{
  const { add, build } = Geo.prototype, limit = 9;
  Geo.prototype.add = function (...a) {
    add.apply(this, a);
    const old = Error.stackTraceLimit;
    Error.stackTraceLimit = limit;
    lines.set(this.parts.at(-1)!, new Error());
    Error.stackTraceLimit = old;
    return this;
  };
  Geo.prototype.build = function () {
    const g = build.apply(this);
    built.set(g, [...this.parts]);
    return g;
  };
}
/** Formen eines Sammelnetzes in der Reihenfolge ihrer Nummern */
const batched = new WeakMap<THREE.BatchedMesh, THREE.BufferGeometry[]>();
{
  const { addGeometry } = THREE.BatchedMesh.prototype;
  THREE.BatchedMesh.prototype.addGeometry = function (g, ...rest) {
    const id = addGeometry.call(this, g, ...rest), l = batched.get(this) ?? [];
    l[id] = g;
    batched.set(this, l);
    return id;
  };
}
/** Die zeichnenden Zeilen, ohne die Körper aus geo.ts */
export function lineOf(p: object): string | undefined {
  const s = lines.get(p)?.stack?.split('\n').slice(2).map((l) => /\/src\/(.*?):(\d+):(\d+)/.exec(l)).filter((m) => m && m[1] !== 'view/geo.ts').map((m) => `${m![1]!}:${m![2]!}`);
  return s?.filter((l, i) => l !== s[i - 1]).slice(0, 3).join(' < ');
}
const STILL = new THREE.Matrix4();
/** Bauteile eines Sammlers, auf Wunsch versetzt und eingefärbt */
export function teileVon(parts: Geo['parts'], wo: string, art: Art = 'welt', at: THREE.Matrix4 = STILL, tint?: THREE.Color): Teil[] {
  return parts.map((p) => ({
    shape: p.shape, at: at === STILL ? p.at : new THREE.Matrix4().multiplyMatrices(at, p.at), r: p.r * (tint?.r ?? 1), g: p.g * (tint?.g ?? 1), b: p.b * (tint?.b ?? 1), snow: p.snow, glow: p.glow, q: p.q, stuff: p.stuff,
    wo, art, get von() { return lineOf(p) ?? '?'; },
  }));
}
/** Zerlegt ein fertiges Netz in Läufe gleicher Farbe und gleichen Werkstoffs. */
const runs = new WeakMap<THREE.BufferGeometry, Omit<Teil, 'at' | 'wo' | 'art' | 'von'>[]>();
function runsOf(g: THREE.BufferGeometry): Omit<Teil, 'at' | 'wo' | 'art' | 'von'>[] {
  const old = runs.get(g);
  if (old) return old;
  const p = g.getAttribute('position'), c = g.getAttribute('color'), m = g.getAttribute('aMat'), out: Omit<Teil, 'at' | 'wo' | 'art' | 'von'>[] = [];
  if (p) {
    const n = g.index ? g.index.count : p.count, at = (i: number): number => (g.index ? g.index.getX(i) : i);
    let key = '', pos: number[] = [], look: number[] = [];
    const flush = (): void => {
      if (!pos.length) return;
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const [r, gg, b, snow, glow, q, stuff] = look as [number, number, number, number, number, number, number];
      out.push({ shape, r, g: gg, b, snow, glow, q, stuff });
      pos = [];
    };
    for (let i = 0; i + 2 < n; i += 3) {
      const k = at(i), now = [...(c ? [c.getX(k), c.getY(k), c.getZ(k)] : [1, 1, 1]), ...(m ? [m.getX(k), m.getY(k), m.getZ(k), m.getW(k)] : [0, 0, 0, 0])], s = now.map((v) => v.toFixed(3)).join();
      if (s !== key) flush(), key = s, look = now;
      for (const j of [k, at(i + 1), at(i + 2)]) pos.push(p.getX(j), p.getY(j), p.getZ(j));
    }
    flush();
  }
  runs.set(g, out);
  return out;
}
/** Alle Netze unter `top`. Durchsichtiges und Linien bleiben weg, sie schreiben keine Tiefe. */
export function netze(top: THREE.Object3D, wo: string, skip: (o: THREE.Object3D) => boolean = () => false): Teil[] {
  const out: Teil[] = [], at = new THREE.Matrix4(), tint = new THREE.Color();
  top.updateMatrixWorld(true);
  const walk = (o: THREE.Object3D, path: string, off?: THREE.Object3D): void => {
    if (skip(o)) return;
    if (!o.visible) off = o;
    const name = o.name ? `${path}/${o.name}` : path;
    if (o instanceof THREE.BatchedMesh) for (let i = 0; i < o.instanceCount; i++) {
      const parts = o.getVisibleAt(i) && built.get(batched.get(o)![o.getGeometryIdAt(i)]!);
      if (!parts) continue;
      o.getMatrixAt(i, at);
      o.getColorAt(i, tint);
      if (Math.abs(at.determinant()) > 1e-12) for (const t of teileVon(parts, name, 'welt', new THREE.Matrix4().multiplyMatrices(o.matrixWorld, at), tint)) out.push(Object.assign(t, { netz: true, aus: off }));
    }
    else if (o instanceof THREE.Mesh) {
      const g = o.geometry as THREE.BufferGeometry, mat = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshStandardMaterial, known = built.get(g), base = mat.color ?? tint.set(1, 1, 1);
      if (mat.depthWrite !== false) {
        const art: Art = g.getAttribute('aMat') ? 'welt' : 'farbe', put = (m: THREE.Matrix4, c: THREE.Color): void => {
          if (known) for (const t of teileVon(known, name, art, m, c)) out.push(Object.assign(t, { netz: true, aus: off }));
          else for (const r of runsOf(g)) out.push({ ...r, at: m, r: r.r * c.r, g: r.g * c.g, b: r.b * c.b, wo: name, art, netz: true, aus: off });
        };
        if (o instanceof THREE.InstancedMesh) for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, at);
          if (Math.abs(at.determinant()) < 1e-12) continue;
          if (o.instanceColor) o.getColorAt(i, tint);
          else tint.set(1, 1, 1);
          put(new THREE.Matrix4().multiplyMatrices(o.matrixWorld, at), tint);
        }
        else put(o.matrixWorld.clone(), base);
      }
    }
    for (const c of o.children) walk(c, name, off);
  };
  walk(top, wo);
  return out;
}

/* -------------------------------------------------------------- Bericht */

const hex = (t: Teil): string => `#${new THREE.Color(t.r, t.g, t.b).getHexString()}`;
export const nenne = (f: Fund): string => `${f.a.wo}${f.b.wo === f.a.wo ? '' : ` × ${f.b.wo}`} bei ${f.at.map((v) => v.toFixed(3)).join(' / ')}, Blick ${f.n.map((v) => v.toFixed(1)).join('/')}: ${hex(f.a)} (${f.a.von ?? '?'}) auf ${hex(f.b)} (${f.b.von ?? '?'}), ${(f.area * 1e4).toFixed(0)} cm², ${(f.wide * 100).toFixed(1)} cm breit, Abstand ${(f.gap * 1000).toFixed(2)} statt ${(f.need * 1000).toFixed(2)} mm`;
/** Fasst Funde zusammen, die dieselben zwei Zeilen erzeugen; die auffälligsten zuerst */
export function gruppen(l: readonly Fund[]): { readonly n: number; readonly area: number; readonly first: Fund }[] {
  const by = new Map<string, { n: number; area: number; first: Fund }>();
  for (const f of l) {
    const key = f.a.von && f.b.von ? [f.a.von, f.b.von].sort().join('|') : `${f.a.wo}|${f.b.wo}|${hex(f.a)}|${hex(f.b)}`, g = by.get(key);
    if (!g) by.set(key, { n: 1, area: f.area, first: f });
    else {
      g.n++;
      g.area += f.area;
      if (f.area > g.first.area) g.first = f;
    }
  }
  return [...by.values()].sort((a, b) => b.area - a.area);
}
/** Meldung für einen Test: je Stelle im Quelltext eine Zeile */
export function liste(l: readonly Fund[]): string {
  const g = gruppen(l);
  return g.length ? `${g.length} Stellen, ${l.length} Paare:\n${g.map((x) => `${x.n}× ${nenne(x.first)}`).join('\n')}` : '';
}
