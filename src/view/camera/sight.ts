/**
 * Freie Sicht als Rechenaufgabe: einfache Körper in einem groben Raster statt Strahlen gegen Dreiecke.
 * Kennt weder three noch die Welt; was im Weg steht, kommt als Liste herein (siehe solids.ts).
 */

import type { Roehre } from '../table/roehren.ts';

/** Alle Körper stehen aufrecht. ry dreht wie `Rect` im Lageplan. */
export type Solid =
  | { readonly kind: 'quader'; readonly x: number; readonly z: number; readonly ry: number; readonly w: number; readonly d: number; readonly y0: number; readonly y1: number; readonly of?: string }
  /** Satteldach, First entlang der eigenen x-Achse, y0 ist die Traufe */
  | { readonly kind: 'dach'; readonly x: number; readonly z: number; readonly ry: number; readonly w: number; readonly d: number; readonly y0: number; readonly y1: number; readonly of?: string }
  /** Kegelstumpf, Radius r0 unten und r1 oben (r1 höchstens r0) */
  | { readonly kind: 'kegel'; readonly x: number; readonly z: number; readonly r0: number; readonly r1: number; readonly y0: number; readonly y1: number; readonly of?: string };
/** Ausgeschnittener Raum im Gelände: aufgeschnittener Berg, Tunnel, Bühne */
export type Hollow = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number; readonly y0: number; readonly y1: number };
export type Terrain = { readonly half: readonly [x: number, z: number]; readonly height: (x: number, z: number) => number; /** Worauf man steht, auch Steg, Bühne und Eis; fehlt es, zählt `height` */ readonly floor?: (x: number, z: number) => number; readonly hollows: readonly Hollow[]; /** Tunnel, durch die die Kamera einem Zug folgt */ readonly roehren?: readonly Roehre[] };

const CELL = 8;
const FREE = Infinity;

/** Körper mit vorab berechneter Drehung und Reichweite */
class Body {
  readonly s: Solid;
  readonly c: number;
  readonly n: number;
  /** Umkreis in der Ebene */
  readonly r: number;
  mark = 0;
  constructor(s: Solid) {
    this.s = s;
    this.c = s.kind === 'kegel' ? 1 : Math.cos(s.ry);
    this.n = s.kind === 'kegel' ? 0 : Math.sin(s.ry);
    this.r = s.kind === 'kegel' ? s.r0 : Math.hypot(s.w, s.d) / 2;
  }
  /** Erster Treffer der Strecke a + t·d für t in [t0, t1], sonst FREE */
  hit(ax: number, ay: number, az: number, dx: number, dy: number, dz: number, t0: number, t1: number): number {
    const s = this.s, px = ax - s.x, pz = az - s.z;
    // Höhenbereich zuerst: Er sortiert die meisten aus.
    if (dy === 0) {
      if (ay < s.y0 || ay > s.y1) return FREE;
    } else {
      let a = (s.y0 - ay) / dy, b = (s.y1 - ay) / dy;
      if (a > b) [a, b] = [b, a];
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) return FREE;
    }
    if (s.kind === 'kegel') {
      const k = (s.r1 - s.r0) / (s.y1 - s.y0), r = s.r0 + (ay - s.y0) * k, q = dy * k;
      const A = dx * dx + dz * dz - q * q, B = px * dx + pz * dz - r * q, C = px * px + pz * pz - r * r;
      if (A * t0 * t0 + 2 * B * t0 + C <= 0) return t0;
      if (A > 0) {
        const D = B * B - A * C;
        if (D < 0) return FREE;
        const t = (-B - Math.sqrt(D)) / A;
        return t >= t0 && t <= t1 ? t : FREE;
      }
      if (A * t1 * t1 + 2 * B * t1 + C > 0) return FREE;
      if (Math.abs(A) < 1e-9) return -C / (2 * B);
      return (-B - Math.sqrt(Math.max(0, B * B - A * C))) / A;
    }
    const { c, n } = this;
    const lx = px * c - pz * n, lz = px * n + pz * c, ex = dx * c - dz * n, ez = dx * n + dz * c;
    const clip = (p: number, e: number): boolean => {
      // Halbraum p + t·e <= 0
      if (e === 0) return p <= 0;
      const t = -p / e;
      if (e > 0) t1 = Math.min(t1, t);
      else t0 = Math.max(t0, t);
      return t0 <= t1;
    };
    const w = s.w / 2, d = s.d / 2;
    if (!clip(lx - w, ex) || !clip(-lx - w, -ex)) return FREE;
    if (s.kind === 'quader') return clip(lz - d, ez) && clip(-lz - d, -ez) ? t0 : FREE;
    const k = d / (s.y1 - s.y0), o = (ay - s.y0) * k - d;
    return clip(lz + o, ez + dy * k) && clip(-lz + o, -ez + dy * k) ? t0 : FREE;
  }
  /** Liegt der Punkt im Körper oder näher als r daran? Ecken zählen etwas großzügiger. */
  near(x: number, y: number, z: number, r: number): boolean {
    const s = this.s, px = x - s.x, pz = z - s.z;
    if (y < s.y0 - r || y > s.y1 + r) return false;
    const u = Math.min(1, Math.max(0, (y - s.y0) / (s.y1 - s.y0)));
    if (s.kind === 'kegel') return Math.hypot(px, pz) < s.r0 + (s.r1 - s.r0) * u + r;
    const lx = Math.abs(px * this.c - pz * this.n), lz = Math.abs(px * this.n + pz * this.c);
    return lx < s.w / 2 + r && lz < (s.d / 2) * (s.kind === 'dach' ? 1 - u : 1) + r;
  }
}

export class Sight {
  /** Zählt jede Prüfung mit. Danach teilt die Wegsuche des Rundgangs ihre Arbeit auf die Bilder auf. */
  geprüft = 0;
  readonly terrain: Terrain;
  /** Solange die Kamera selbst in einem Tunnel steckt: der lichte Raum darin. Von außen bleibt der Berg zu. */
  rohr: ((x: number, y: number, z: number) => boolean) | null = null;
  private readonly nx: number;
  private readonly nz: number;
  private readonly ox: number;
  private readonly oz: number;
  private readonly cells: Body[][];
  private readonly top: Float32Array;
  private readonly ground: Float32Array;
  private moving: Body[] = [];
  private stamp = 0;

  constructor(terrain: Terrain, solids: readonly Solid[]) {
    this.terrain = terrain;
    const [hx, hz] = terrain.half;
    this.ox = -hx - CELL;
    this.oz = -hz - CELL;
    this.nx = Math.ceil((2 * hx) / CELL) + 2;
    this.nz = Math.ceil((2 * hz) / CELL) + 2;
    const n = this.nx * this.nz;
    this.cells = Array.from({ length: n }, () => []);
    this.top = new Float32Array(n).fill(-1e9);
    this.ground = new Float32Array(n).fill(-1e9);
    for (const s of solids) {
      const b = new Body(s);
      for (let j = this.row(s.z - b.r); j <= this.row(s.z + b.r); j++)
        for (let i = this.col(s.x - b.r); i <= this.col(s.x + b.r); i++) {
          const k = j * this.nx + i;
          this.cells[k]!.push(b);
          this.top[k] = Math.max(this.top[k]!, s.y1);
        }
    }
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++) {
        let h = -1e9;
        for (let b = 0; b <= CELL; b++)
          for (let a = 0; a <= CELL; a++) {
            const x = this.ox + i * CELL + a, z = this.oz + j * CELL + b;
            if (Math.abs(x) <= hx && Math.abs(z) <= hz) h = Math.max(h, terrain.height(x, z));
          }
        this.ground[j * this.nx + i] = h + 0.3;
      }
  }
  private col(x: number): number {
    return Math.min(this.nx - 1, Math.max(0, Math.floor((x - this.ox) / CELL)));
  }
  private row(z: number): number {
    return Math.min(this.nz - 1, Math.max(0, Math.floor((z - this.oz) / CELL)));
  }
  /** Züge und Autos für die folgenden Fragen. `of` nennt den Besitzer, damit niemand sich selbst verdeckt. */
  movers(list: readonly Solid[]): void {
    this.moving = list.map((s) => new Body(s));
  }
  inHollow(x: number, y: number, z: number): boolean {
    for (const h of this.terrain.hollows) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && y > h.y0 && y < h.y1) return true;
    return false;
  }
  private underground(x: number, y: number, z: number): boolean {
    const [hx, hz] = this.terrain.half;
    return Math.abs(x) <= hx && Math.abs(z) <= hz && y < this.terrain.height(x, z) - 0.02 && !this.inHollow(x, y, z) && !this.rohr?.(x, y, z);
  }

  /** Anteil des Wegs von a nach b bis zum ersten Hindernis; Infinity, wenn der Blick frei ist. `upto` prüft nur den Anfang. `drin`: Körper, in denen b selbst liegt, zählen nicht. */
  first(ax: number, ay: number, az: number, bx: number, by: number, bz: number, not?: string, upto = 1, drin = false): number {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    let best = FREE;
    for (const m of this.moving) {
      if (m.s.of !== undefined && m.s.of === not) continue;
      const t = m.hit(ax, ay, az, dx, dy, dz, 0, upto);
      if (t < best && !(drin && m.near(bx, by, bz, 0))) best = t;
    }
    // Auf das Raster zuschneiden
    let t0 = 0, t1 = upto;
    const W = this.nx * CELL, D = this.nz * CELL;
    for (const [p, e, L] of [[ax - this.ox, dx, W], [az - this.oz, dz, D]] as const) {
      if (e === 0) {
        if (p < 0 || p > L) return best;
        continue;
      }
      const a = -p / e, b = (L - p) / e;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
    }
    if (t0 > t1) return best;
    const stamp = ++this.stamp, eps = 1e-6;
    let i = this.col(ax + dx * (t0 + eps)), j = this.row(az + dz * (t0 + eps));
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const ti = dx ? CELL / Math.abs(dx) : FREE, tj = dz ? CELL / Math.abs(dz) : FREE;
    let ni = dx ? (this.ox + (i + (dx > 0 ? 1 : 0)) * CELL - ax) / dx : FREE, nj = dz ? (this.oz + (j + (dz > 0 ? 1 : 0)) * CELL - az) / dz : FREE;
    const flat = Math.hypot(dx, dz);
    for (let t = t0; ; ) {
      const e = Math.min(ni, nj, t1), k = j * this.nx + i, low = Math.min(ay + dy * t, ay + dy * e);
      if (low < this.top[k]!)
        for (const b of this.cells[k]!) {
          if (b.mark === stamp) continue;
          b.mark = stamp;
          if (b.s.of !== undefined && b.s.of === not) continue;
          const h = b.hit(ax, ay, az, dx, dy, dz, 0, upto);
          if (h < best && !(drin && b.near(bx, by, bz, 0))) best = h;
        }
      if (low < this.ground[k]! && best > t) {
        const n = Math.max(1, Math.ceil(((e - t) * flat) / 0.8));
        for (let q = 1; q <= n; q++) {
          const u = t + ((e - t) * q) / n;
          if (u >= best) break;
          if (this.underground(ax + dx * u, ay + dy * u, az + dz * u)) {
            best = u;
            break;
          }
        }
      }
      if (best <= e || e >= t1) return best;
      t = e;
      if (ni <= nj) {
        i += si;
        ni += ti;
      } else {
        j += sj;
        nj += tj;
      }
      if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return best;
    }
  }
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number, not?: string, upto = 1, drin = false): boolean {
    this.geprüft++;
    return this.first(ax, ay, az, bx, by, bz, not, upto, drin) === FREE;
  }

  /** Steht hier ein Bau (Wand oder Dach) näher als r? Bäume und Stangen zählen nicht. */
  amBau(x: number, y: number, z: number, r: number): boolean {
    for (let j = this.row(z - r); j <= this.row(z + r); j++) for (let i = this.col(x - r); i <= this.col(x + r); i++) for (const b of this.cells[j * this.nx + i]!) if (b.s.kind !== 'kegel' && b.near(x, y, z, r)) return true;
    return false;
  }
  /** Steckt ein Punkt in etwas, klebt er näher als r daran oder tiefer als `above` über dem Boden? */
  crowded(x: number, y: number, z: number, r: number, above = r): boolean {
    this.geprüft++;
    for (const m of this.moving) if (m.near(x, y, z, r)) return true;
    if (this.underground(x, y - above, z)) return true;
    const k = this.row(z) * this.nx + this.col(x);
    if (y < this.top[k]! + r) for (const b of this.cells[k]!) if (b.near(x, y, z, r)) return true;
    return false;
  }
}
