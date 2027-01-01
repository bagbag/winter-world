import { clamp } from './math.ts';

export type XZ = readonly [number, number];
export type Pose = { x: number; y: number; z: number; dx: number; dz: number };
/** So viele Stützpunkte darf eine Suche auslassen, die um `far` zu weit weg ist: Je Punkt kommt ein Weg höchstens einen Schritt näher. */
const leap = (far: number, step: number): number => Math.max(0, Math.floor((far - 1e-3) / step));
/** Jeder wievielte Stützpunkt die erste Schätzung gibt */
const GROB = 24;
export const pose = (): Pose => ({ x: 0, y: 0, z: 0, dx: 1, dz: 0 });

/** Nach Bogenlänge abgetasteter Weg in der Ebene mit eigenem Höhenprofil. */
export class Path {
  readonly n: number;
  readonly len: number;
  readonly step: number;
  readonly xs: Float32Array;
  readonly zs: Float32Array;
  readonly ys: Float32Array;
  readonly closed: boolean;

  constructor(points: readonly XZ[], closed = false, step = 0.5) {
    this.closed = closed;
    const pts = closed ? [...points, points[0]!] : points;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    this.len = cum[cum.length - 1]!;
    this.n = Math.max(2, Math.round(this.len / step) + 1);
    this.step = this.len / (this.n - 1);
    this.xs = new Float32Array(this.n);
    this.zs = new Float32Array(this.n);
    this.ys = new Float32Array(this.n);
    let k = 1;
    for (let i = 0; i < this.n; i++) {
      const s = i * this.step;
      while (k < pts.length - 1 && cum[k]! < s) k++;
      const a = pts[k - 1]!, b = pts[k]!;
      const t = clamp((s - cum[k - 1]!) / Math.max(1e-6, cum[k]! - cum[k - 1]!));
      this.xs[i] = a[0] + (b[0] - a[0]) * t;
      this.zs[i] = a[1] + (b[1] - a[1]) * t;
    }
  }

  at(s: number, out: Pose, off = 0): Pose {
    if (this.closed) s = ((s % this.len) + this.len) % this.len;
    const f = clamp(s / this.step, 0, this.n - 1.0001);
    const i = Math.floor(f), t = f - i;
    const { xs, zs, ys, n } = this;
    const x0 = xs[i]!, z0 = zs[i]!, x1 = xs[i + 1]!, z1 = zs[i + 1]!;
    // Tangente zwischen den Stützstellen weich überblenden, damit nichts ruckartig dreht.
    const pi = i > 0 ? i - 1 : this.closed ? n - 2 : 0;
    const ni = i + 2 < n ? i + 2 : this.closed ? 1 : n - 1;
    const ax = x1 - xs[pi]!, az = z1 - zs[pi]!, bx = xs[ni]! - x0, bz = zs[ni]! - z0;
    let dx = ax + (bx - ax) * t, dz = az + (bz - az) * t;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    out.dx = dx;
    out.dz = dz;
    out.x = x0 + (x1 - x0) * t - dz * off;
    out.z = z0 + (z1 - z0) * t + dx * off;
    out.y = ys[i]! + (ys[i + 1]! - ys[i]!) * t;
    return out;
  }

  /** Parallelweg; positives `off` liegt rechts der Fahrtrichtung (bei +x also Richtung +z). */
  offset(off: number, from = 0, to = this.len): Path {
    const pts: XZ[] = [];
    const p = pose();
    const n = Math.max(1, Math.ceil((to - from) / 0.5));
    for (let i = 0; i <= n; i++) {
      this.at(from + ((to - from) * i) / n, p, off);
      pts.push([p.x, p.z]);
    }
    const r = new Path(pts);
    for (let i = 0; i < r.n; i++) r.ys[i] = this.at(from + ((to - from) * i) / (r.n - 1), p).y;
    return r;
  }

  reversed(): Path {
    const pts: XZ[] = [];
    for (let i = this.n - 1; i >= 0; i--) pts.push([this.xs[i]!, this.zs[i]!]);
    const r = new Path(pts, false, this.step);
    for (let i = 0; i < r.n; i++) r.ys[i] = this.ys[Math.min(this.n - 1, Math.max(0, this.n - 1 - i))]!;
    return r;
  }

  nearest(x: number, z: number): { s: number; d: number } {
    const { xs, zs, n, step } = this;
    let best = Infinity, rough = Infinity, bi = 0;
    // Erst wenige Stichproben: Ohne sie ginge die Suche Punkt für Punkt, solange der Weg näher kommt.
    for (let i = 0; i < n; i += GROB) {
      const d = (xs[i]! - x) ** 2 + (zs[i]! - z) ** 2;
      if (d < rough) rough = d;
    }
    let near = Math.sqrt(rough);
    for (let i = 0; i < n; i++) {
      const d = (xs[i]! - x) ** 2 + (zs[i]! - z) ** 2;
      if (d < best) {
        best = d;
        bi = i;
        if (d < rough) near = Math.sqrt((rough = d));
      }
      i += leap(Math.sqrt(d) - near, step);
    }
    return { s: bi * step, d: Math.sqrt(best) };
  }

  smoothY(passes: number, keepEnds = true): void {
    const { ys, n } = this;
    for (let p = 0; p < passes; p++) {
      let prev = this.closed ? ys[n - 2]! : ys[0]!;
      for (let i = 0; i < n; i++) {
        const cur = ys[i]!;
        const next = i + 1 < n ? ys[i + 1]! : this.closed ? ys[1]! : cur;
        if (!keepEnds || this.closed || (i > 0 && i < n - 1)) ys[i] = (prev + cur * 2 + next) / 4;
        prev = cur;
      }
    }
  }
}

/** Abstand zum nächsten von vielen geraden Stücken, in einem flachen Feld, weil beim Aufbau Tausende fragen */
export function legDistance(legs: readonly (readonly [XZ, XZ])[]): (x: number, z: number) => number {
  const f = Float64Array.from(legs.flatMap(([[ax, az], [bx, bz]]) => [ax, az, bx - ax, bz - az, (bx - ax) ** 2 + (bz - az) ** 2 || 1]));
  return (x, z) => {
    let best = Infinity, qx = Infinity, qz = 0;
    for (let i = 0; i < f.length; i += 5) {
      const px = x - f[i]!, pz = z - f[i + 1]!, dx = f[i + 2]!, dz = f[i + 3]!, t = clamp((px * dx + pz * dz) / f[i + 4]!), rx = px - dx * t, rz = pz - dz * t, d = rx * rx + rz * rz;
      if (d < best) best = d, qx = rx, qz = rz;
    }
    return Math.hypot(qx, qz);
  };
}

/** Zentripetale Catmull-Rom-Kurve als dichte Punktliste. */
export function spline(points: readonly XZ[], closed = false, sub = 24): XZ[] {
  const n = points.length;
  const get = (i: number): XZ => {
    if (closed) return points[((i % n) + n) % n]!;
    if (i < 0) return [2 * points[0]![0] - points[1]![0], 2 * points[0]![1] - points[1]![1]];
    if (i >= n) return [2 * points[n - 1]![0] - points[n - 2]![0], 2 * points[n - 1]![1] - points[n - 2]![1]];
    return points[i]!;
  };
  const out: XZ[] = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const d = (a: XZ, b: XZ) => Math.max(1e-4, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])));
    const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let k = 0; k < sub; k++) {
      const t = t1 + ((t2 - t1) * k) / sub;
      const c = (j: 0 | 1) => {
        const a1 = ((t1 - t) * p0[j] + t * p1[j]) / t1;
        const a2 = ((t2 - t) * p1[j] + (t - t1) * p2[j]) / (t2 - t1);
        const a3 = ((t3 - t) * p2[j] + (t - t2) * p3[j]) / (t3 - t2);
        const b1 = ((t2 - t) * a1 + t * a2) / t2;
        const b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
        return ((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1);
      };
      out.push([c(0), c(1)]);
    }
  }
  if (!closed) out.push(points[n - 1]!);
  return out;
}

/** Streckenzug mit kreisähnlich verrundeten Ecken. */
export function rounded(points: readonly XZ[], r: number): XZ[] {
  const out: XZ[] = [points[0]!];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1]!, b = points[i]!, c = points[i + 1]!;
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const k = Math.min(r, la / 2, lc / 2);
    const p: XZ = [b[0] + ((a[0] - b[0]) / la) * k, b[1] + ((a[1] - b[1]) / la) * k];
    const q: XZ = [b[0] + ((c[0] - b[0]) / lc) * k, b[1] + ((c[1] - b[1]) / lc) * k];
    for (let j = 0; j <= 10; j++) out.push(bezier(p, b, b, q, j / 10, 0.55));
  }
  out.push(points[points.length - 1]!);
  return out;
}

export function bezier(p0: XZ, c0: XZ, c1: XZ, p1: XZ, t: number, k = 1): XZ {
  const a: XZ = [p0[0] + (c0[0] - p0[0]) * k, p0[1] + (c0[1] - p0[1]) * k];
  const b: XZ = [p1[0] + (c1[0] - p1[0]) * k, p1[1] + (c1[1] - p1[1]) * k];
  const u = 1 - t;
  const f = (j: 0 | 1) => u * u * u * p0[j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t * t * t * p1[j];
  return [f(0), f(1)];
}

/** Schnittpunkte zweier Wege mit den Bogenlängen auf beiden, in der Reihenfolge von `a`. Brücken und Tunnel sortiert der Aufrufer aus. */
export function meets(a: Path, b: Path): { sa: number; sb: number; x: number; z: number }[] {
  const out: { sa: number; sb: number; x: number; z: number }[] = [];
  for (let i = 0; i < a.n - 1; i++) {
    const ax = a.xs[i]!, az = a.zs[i]!, ux = a.xs[i + 1]! - ax, uz = a.zs[i + 1]! - az;
    for (let k = 0; k < b.n - 1; k++) {
      const qx = b.xs[k]! - ax, qz = b.zs[k]! - az, off = leap(Math.sqrt(qx * qx + qz * qz) - a.step - b.step, b.step);
      if (off) {
        k += off - 1;
        continue;
      }
      const vx = b.xs[k + 1]! - b.xs[k]!, vz = b.zs[k + 1]! - b.zs[k]!;
      const det = ux * vz - uz * vx;
      if (det === 0) continue;
      const t = (qx * vz - qz * vx) / det, r = (qx * uz - qz * ux) / det;
      if (t >= 0 && t < 1 && r >= 0 && r < 1) out.push({ sa: (i + t) * a.step, sb: (k + r) * b.step, x: ax + ux * t, z: az + uz * t });
    }
  }
  return out;
}
