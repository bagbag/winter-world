import { clamp } from '../../core/math.ts';
import { pose, type Path, type XZ } from '../../core/path.ts';
import {
  GRID, LINK_IN, LINK_OUT, TOWN_GX, TOWN_GZ, TOWN_X, TOWN_Z, LAKE, PEAK, PLATEAU, RUIN, WALK_EDGE, WORKSHOP, heightAt, houses, inRect, lakeDist, liftPath, railMain, railTown, reserved, river, roads, skiPath,
  trafos, tunnels, walk, type Rect,
} from '../../world/layout.ts';

/** Standpunkt und Ziel einer Kamera, die nichts vor der Linse haben darf */
export type Sight = { eye: readonly [number, number, number]; look: readonly [number, number, number] };

/** Abstandsfeld: Entfernung jedes Bodenpunkts zur nächsten belegten Stelle. Eine Frage kostet einen Zugriff. */
export class Field {
  private d = new Float32Array(TOWN_GX * TOWN_GZ).fill(1e4);
  /** Belegt alle Rasterpunkte im Kasten, für die `hit` gilt */
  mark(x0: number, z0: number, x1: number, z1: number, hit: (x: number, z: number) => boolean): this {
    const cx = (v: number) => clamp(Math.round((v + TOWN_X) / GRID), 0, TOWN_GX - 1), cz = (v: number) => clamp(Math.round((v + TOWN_Z) / GRID), 0, TOWN_GZ - 1);
    for (let b = cz(z0); b <= cz(z1); b++) for (let a = cx(x0); a <= cx(x1); a++) if (hit(a * GRID - TOWN_X, b * GRID - TOWN_Z)) this.d[b * TOWN_GX + a] = 0;
    return this;
  }
  disc(x: number, z: number, r: number): this {
    return this.mark(x - r, z - r, x + r, z + r, (a, b) => Math.hypot(a - x, b - z) <= r);
  }
  rect(r: Rect, pad = 0): this {
    const R = Math.hypot(r.w, r.d) / 2 + pad;
    return this.mark(r.x - R, r.z - R, r.x + R, r.z + R, (x, z) => inRect(r, x, z, pad));
  }
  line(pts: readonly XZ[], r: number): this {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.4));
      for (let k = 0; k <= n; k++) this.disc(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, r);
    }
    return this;
  }
  path(p: Path, r: number, skip?: (s: number) => boolean): this {
    for (let i = 0; i < p.n; i++) if (!skip?.(i * p.step)) this.disc(p.xs[i]!, p.zs[i]!, r);
    return this;
  }
  /** Entfernungen ausrechnen; danach wird nur noch gelesen */
  seal(): this {
    const D = this.d, q = GRID, r = GRID * Math.SQRT2;
    const relax = (i: number, j: number, w: number) => {
      if (D[j]! + w < D[i]!) D[i] = D[j]! + w;
    };
    for (let b = 0; b < TOWN_GZ; b++)
      for (let a = 0; a < TOWN_GX; a++) {
        const i = b * TOWN_GX + a;
        if (a) relax(i, i - 1, q);
        if (b) relax(i, i - TOWN_GX, q);
        if (a && b) relax(i, i - TOWN_GX - 1, r);
        if (b && a < TOWN_GX - 1) relax(i, i - TOWN_GX + 1, r);
      }
    for (let b = TOWN_GZ - 1; b >= 0; b--)
      for (let a = TOWN_GX - 1; a >= 0; a--) {
        const i = b * TOWN_GX + a;
        if (a < TOWN_GX - 1) relax(i, i + 1, q);
        if (b < TOWN_GZ - 1) relax(i, i + TOWN_GX, q);
        if (a < TOWN_GX - 1 && b < TOWN_GZ - 1) relax(i, i + TOWN_GX + 1, r);
        if (b < TOWN_GZ - 1 && a) relax(i, i + TOWN_GX - 1, r);
      }
    return this;
  }
  /** Freier Umkreis; außerhalb der Platte 0 */
  at(x: number, z: number): number {
    const a = Math.round((x + TOWN_X) / GRID), b = Math.round((z + TOWN_Z) / GRID);
    return a < 0 || b < 0 || a >= TOWN_GX || b >= TOWN_GZ ? 0 : this.d[b * TOWN_GX + a]!;
  }
}

/** Fuchsbau und sein nächtlicher Weg, wie in `people.ts` */
export const FOX: readonly XZ[] = [[-71, -26], [-70.5, -20], [-68.5, -12], [-71.5, -5.5], [-72, -2.5]];
/** Standorte der Rehe und der Futterkrippe, wie in `regions/stadt/westwald/build.ts` */
const DEER: readonly XZ[] = [[-66, 34], [-68.4, 35.5], [-88, 22], [-97, -26], [-69.6, 33]];

export type Keep = {
  /** Alles, worauf nichts wachsen darf */
  all: Field;
  /** Nur Verkehrsflächen: Straße mit Gehweg, Gleis, Fußwege. Daran enden Verwehungen. */
  ways: Field;
};

/** Verkehrsflächen, Bauten, Wasser, Pisten und Blicke der Kameras in zwei Abstandsfelder zeichnen */
export function keepClear(sights: readonly Sight[] = []): Keep {
  const all = new Field(), ways = new Field();
  for (const f of [all, ways]) {
    for (const r of roads) f.path(r.path, r.walks ? WALK_EDGE : r.loop ? 2.6 : 3);
    f.path(railMain, 1.9, (s) => tunnels.some(([a, b]) => s > a + 2 && s < b - 2)).path(railTown, 1.9).path(LINK_IN.path, 1.9).path(LINK_OUT.path, 1.9);
    for (const n of walk) for (const l of n.links) if (l.to > n.id) f.line(l.pts, 0.5);
    f.line(FOX, 0.5);
    f.mark(-27.5, -5.5, 3.5, 15.5, () => true).mark(-41, 53, 24, 60.5, () => true).mark(-104, 53, -61, 57.5, () => true);
  }
  // Rampen und Nebengleise am vorderen Bahnfeld
  all.mark(-100, 48, 24, 57.5, () => true).mark(-30, 66, 44, TOWN_Z, () => true);
  all.mark(WORKSHOP.x0 - 1, WORKSHOP.z0 - 12, WORKSHOP.x1 + 1, 60.8, () => true);
  for (const h of houses) all.rect(h, 0.2).disc(h.door[0], h.door[1], 1.1);
  for (const r of reserved) all.rect(r);
  for (const t of trafos) all.disc(t.x, t.z, 1.6);
  all.mark(LAKE.x - 26, LAKE.z - 18, LAKE.x + 26, LAKE.z + 18, (x, z) => lakeDist(x, z) < 1.04);
  all.path(river, 2.2).path(skiPath, 4.2).path(liftPath, 1.8);
  all.disc(PLATEAU.x, PLATEAU.z, 8.6).disc(PEAK.x, PEAK.z, 8).disc(RUIN.x, RUIN.z, 8.6).disc(-71, -27, 2.4).disc(105.3, -2.4, 4);
  for (const [x, z] of DEER) all.disc(x, z, 1.4);
  all.disc(-68.2, 34.4, 4.6);
  // Kameras: rundum frei, dazu die Sichtlinie, solange sie tief über dem Boden liegt
  for (const { eye, look } of sights)
    for (let t = 0; t <= 0.96; t += 0.02) {
      const x = eye[0] + (look[0] - eye[0]) * t, y = eye[1] + (look[1] - eye[1]) * t, z = eye[2] + (look[2] - eye[2]) * t;
      if (Math.abs(x) < TOWN_X && Math.abs(z) < TOWN_Z && y - heightAt(x, z) < 5.6) all.disc(x, z, t < 0.1 ? 1.6 : 0.8);
    }
  const edge = (x: number, z: number) => Math.abs(x) > TOWN_X - 1 || Math.abs(z) > TOWN_Z - 1;
  all.mark(-TOWN_X, -TOWN_Z, TOWN_X, TOWN_Z, edge);
  return { all: all.seal(), ways: ways.seal() };
}

/** Punkte eines Wegs im Abstand `step`, seitlich versetzt */
export function along(p: Path, step: number, off = 0, from = 0, to = p.len): { x: number; z: number; dx: number; dz: number; s: number }[] {
  const o = pose(), n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = from + ((to - from) * i) / n;
    p.at(s, o, off);
    return { x: o.x, z: o.z, dx: o.dx, dz: o.dz, s };
  });
}
