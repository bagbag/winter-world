import { TAU, clamp, fbm, lerp, makeRng, noise2, smooth, type Rng } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { HALF_X, HALF_Z, LAKE, heightAt, houses, lakeDist, roads, tunnels, railMain, type House } from '../../world/layout.ts';
import type { Geo } from '../geo.ts';
import { birke, kopfweide, linde, obstbaum } from './broadleaf.ts';
import { fichte, jungfichte, saeule, tanne, wetterfichte } from './conifers.ts';
import type { Field, Keep } from './keep.ts';
import type { TreeShape } from './skin.ts';
import { boulder, bush, hedge, log, puddle, reeds, rock, stump } from './undergrowth.ts';

export const FLORA = { fichte, tanne, saeule, wetterfichte, jungfichte, linde, birke, obstbaum, kopfweide } as const satisfies Record<string, TreeShape>;
export type Species = keyof typeof FLORA;
/** Reihenfolge der Arten; `Tree.kind` ist der Platz in dieser Liste */
export const SPECIES = Object.keys(FLORA) as Species[];
/** Deckt sich mit `Tree` aus `nature.ts`; `kind` zeigt in `SPECIES` */
export type Tree = { x: number; z: number; s: number; kind: number; ry: number };

export type Growth = {
  trees: Tree[];
  rocks: { x: number; z: number; s: number; round: boolean; seed: number }[];
  bushes: { x: number; z: number; s: number; seed: number }[];
  stumps: { x: number; z: number; s: number; seed: number }[];
  logs: { x: number; z: number; ry: number; len: number; r: number; plate: boolean }[];
  reeds: { x: number; z: number; s: number; seed: number }[];
  puddles: { x: number; z: number; s: number; seed: number }[];
  hedges: XZ[][];
};

const slope = (x: number, z: number): number => Math.hypot(heightAt(x + 0.8, z) - heightAt(x - 0.8, z), heightAt(x, z + 0.8) - heightAt(x, z - 0.8)) / 1.6;
type Mix = readonly (readonly [Species, number])[];
const draw = (m: Mix, rng: Rng): Species => {
  let r = rng() * m.reduce((a, [, k]) => a + k, 0);
  for (const [n, k] of m) if ((r -= k) <= 0) return n;
  return m[0]![0];
};

/** Dichte 0…1 und Mischung an einem Ort; `edge` 1 am Rand eines Bestands, 0 mitten darin */
type Site = { density: number; edge: number; mix: Mix; size: number };
const DEEP: Mix = [['fichte', 60], ['tanne', 34], ['wetterfichte', 6]];
const RIM: Mix = [['jungfichte', 46], ['fichte', 18], ['wetterfichte', 18], ['birke', 12]];
const HIGH: Mix = [['saeule', 76], ['wetterfichte', 12], ['jungfichte', 12]];
const MEADOW: Mix = [['tanne', 40], ['jungfichte', 34], ['birke', 16]];

const TOWN: Mix = [['linde', 46], ['birke', 22], ['obstbaum', 8], ['tanne', 24]];

/**
 * Was wo wächst. Eine grobe Welle bildet Bestände und Lichtungen, ihre Flanke ist der Waldrand.
 * Der Regionsvertrag kann die Dichte und Art direkt aus dieser Funktion nehmen.
 */
export function siteAt(x: number, z: number): Site {
  const h = heightAt(x, z), wave = fbm(x * 0.052 + 40, z * 0.052, 3) + (noise2(x * 0.31, z * 0.31) - 0.5) * 0.1;
  const west = smooth(-55, -61, x) * smooth(47, 41, z), north = smooth(-43, -48, z) * smooth(52, 46, x), alp = smooth(53, 57, x) * smooth(1, -3, z);
  const wood = Math.max(west, north * 0.95), cover = Math.max(wood, alp * 0.9 * (1 - h / 60));
  const stand = smooth(lerp(0.56, 0.39, cover), lerp(0.63, 0.5, cover), wave);
  if (cover > 0.3) return { density: stand * cover, edge: 1 - smooth(0.35, 0.95, stand), mix: h > 11 && alp > 0.4 ? HIGH : DEEP, size: h > 14 ? 0.72 : 1 };
  return { density: x > 50 ? stand * 0.5 : stand * 0.24, edge: 0.45, mix: x < 50 && x > -56 && z > -40 ? TOWN : MEADOW, size: 0.92 };
}

/** Freier Platz neben schon Gesetztem */
class Crowd {
  private cell = new Map<number, { x: number; z: number; r: number }[]>();
  private key = (a: number, b: number) => a * 4096 + b;
  free(x: number, z: number, r: number): boolean {
    const a = Math.floor(x / 4) + 512, b = Math.floor(z / 4) + 512;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of this.cell.get(this.key(a + i, b + j)) ?? []) if (Math.hypot(q.x - x, q.z - z) < q.r + r) return false;
    return true;
  }
  add(x: number, z: number, r: number): void {
    const k = this.key(Math.floor(x / 4) + 512, Math.floor(z / 4) + 512);
    const l = this.cell.get(k);
    if (l) l.push({ x, z, r });
    else this.cell.set(k, [{ x, z, r }]);
  }
}
/** Platz, den eine Krone bei Größe 1 beansprucht; dichter als breit, denn im Wald greifen Kronen ineinander */
const ROOM: Record<Species, number> = { fichte: 1, tanne: 1.16, saeule: 0.62, wetterfichte: 0.95, jungfichte: 1.15, linde: 1.75, birke: 1, obstbaum: 1.7, kopfweide: 1.25 };
/** Halbmesser, mit dem eine Krone Häuser und Wege nicht berühren darf */
const REACH: Record<Species, number> = { fichte: 1.2, tanne: 1.45, saeule: 0.8, wetterfichte: 1.35, jungfichte: 1.6, linde: 2, birke: 1.3, obstbaum: 1.9, kopfweide: 1.5 };

/** Lokaler Punkt eines Hauses: u quer, v nach vorn */
const local = (h: House, u: number, v: number): XZ => [h.x + u * Math.cos(h.ry) + v * Math.sin(h.ry), h.z - u * Math.sin(h.ry) + v * Math.cos(h.ry)];

/** Bewuchs der ganzen Anlage aus einem Startwert */
export function spread(keep: Keep, seed = 2024): Growth {
  const rng = makeRng(seed), crowd = new Crowd(), free: Field = keep.all;
  const out: Growth = { trees: [], rocks: [], bushes: [], stumps: [], logs: [], reeds: [], puddles: [], hedges: [] };
  const plant = (name: Species, x: number, z: number, s: number, dense = 1): boolean => {
    const r = ROOM[name] * s * dense;
    if (free.at(x, z) < REACH[name] * s + 0.2 || !crowd.free(x, z, r) || slope(x, z) > 1.2) return false;
    crowd.add(x, z, r);
    out.trees.push({ x, z, s, kind: SPECIES.indexOf(name), ry: rng() * TAU });
    return true;
  };

  // Gärten: Hecke und Obstbäume hinter ländlichen Häusern, Linden am Straßenrand
  for (const h of houses) {
    if (h.role === 'chalet') continue;
    const back = -h.d / 2 - rng.range(2.6, 3.6), wide = h.w / 2 + 0.7;
    let run: XZ[] = [];
    const flush = () => {
      const n = run.length;
      if (n > 5) {
        out.hedges.push([run[0]!, run[n - 1]!]);
        for (const [x, z] of run) crowd.add(x, z, 0.5);
      }
      run = [];
    };
    for (let u = -wide; u <= wide; u += 0.4) {
      const p = local(h, u, back);
      if (free.at(...p) > 0.75 && crowd.free(p[0], p[1], 0.3) && slope(...p) < 0.35 && siteAt(...p).density < 0.5) run.push(p);
      else flush();
    }
    flush();
    for (let i = 0; i < 9; i++) {
      const [x, z] = local(h, rng.range(-wide - 2, wide + 2), rng.range(-h.d / 2 - 6, h.d / 2 - 1));
      if (i < 5) plant(rng() < 0.72 ? 'obstbaum' : 'birke', x, z, rng.range(0.5, 0.66));
      else if (free.at(x, z) > 0.9 && crowd.free(x, z, 0.5)) {
        const s = rng.range(0.6, 0.95);
        crowd.add(x, z, 0.6);
        out.bushes.push({ x, z, s, seed: out.bushes.length });
      }
    }
  }
  for (const r of roads)
    for (let s = 9; s < r.path.len - 8; s += 5.2)
      for (const side of [-1, 1]) {
        if (rng() < 0.3) continue;
        const o = r.path.at(s + rng() * 2, { x: 0, y: 0, z: 0, dx: 1, dz: 0 }, side * rng.range(5.6, 8.2));
        if (siteAt(o.x, o.z).density < 0.5 && Math.abs(o.x) < 56) plant('linde', o.x, o.z, rng.range(0.72, 0.98));
      }

  // Seeufer: Schilfgürtel mit Lücken, Kopfweiden und Birken dahinter
  for (let i = 0; i < 700; i++) {
    const a = rng() * TAU, ring = (goal: number): XZ => {
      let k = 0.85;
      while (lakeDist(LAKE.x + Math.cos(a) * LAKE.rx * k, LAKE.z + Math.sin(a) * LAKE.rz * k) < goal) k += 0.01;
      return [LAKE.x + Math.cos(a) * LAKE.rx * k, LAKE.z + Math.sin(a) * LAKE.rz * k];
    };
    const belt = noise2(Math.cos(a) * 3.2 + 9, Math.sin(a) * 3.2 + 4), [x, z] = ring(rng.range(0.955, 1.03));
    if (belt > 0.42 && heightAt(x, z) < LAKE.y + 0.4 && keep.ways.at(x, z) > 1 && Math.hypot(x - 83, z - 20) > 4.5 && Math.hypot(x - 61, z - 39) > 2.6 && crowd.free(x, z, 0.24)) {
      crowd.add(x, z, 0.24);
      out.reeds.push({ x, z, s: rng.range(0.75, 1.15), seed: out.reeds.length });
    }
    if (i > 80) continue;
    const [u, v] = ring(rng.range(1.13, 1.42));
    if (belt < 0.62) plant(rng() < 0.62 ? 'kopfweide' : 'birke', u, v, rng.range(0.6, 0.85), 1.5);
  }

  // Wald: erst die Alten, dann füllt der Nachwuchs die Ränder
  for (const pass of [0, 1] as const) {
    const step = pass ? 1.9 : 1.6, spots: XZ[] = [];
    for (let z = -HALF_Z; z < HALF_Z; z += step) for (let x = -HALF_X; x < HALF_X; x += step) spots.push([x + rng() * step, z + rng() * step]);
    for (let i = spots.length - 1; i > 0; i--) {
      const j = rng.int(i + 1), t = spots[i]!;
      spots[i] = spots[j]!;
      spots[j] = t;
    }
    for (const [x, z] of spots) {
      if (free.at(x, z) < 0.6 || heightAt(x, z) > 27) continue;
      const q = siteAt(x, z), rim = Math.max(q.edge, 1 - smooth(1.5, 5, free.at(x, z)));
      if (rng() > (pass ? q.density * (0.1 + rim * 0.5) : q.density * (1 - rim * 0.45))) continue;
      const young = pass === 1, name = draw(q.mix === DEEP ? (rng() < rim * 0.8 || young ? RIM : DEEP) : q.mix, rng);
      const age = lerp(0.8, 1.32, smooth(0.3, 0.7, noise2(x * 0.06 + 3, z * 0.06 + 8)));
      const s = q.size * (name === 'obstbaum' ? rng.range(0.5, 0.66) : name === 'jungfichte' ? rng.range(0.26, 0.56) : young ? rng.range(0.5, 0.75) : age * rng.range(0.82, 1.14) * (1 - rim * 0.16));
      plant(name, x, z, s, young ? 0.8 : 1);
    }
  }

  // Lichtungen und Ränder: Stümpfe, Windwurf, Büsche, Findlinge
  for (let i = 0; i < 9000; i++) {
    const x = rng.range(-HALF_X, HALF_X), z = rng.range(-HALF_Z, HALF_Z), q = siteAt(x, z), f = free.at(x, z), pick = rng(), flat = slope(x, z);
    if (f < 0.9 || flat > 0.6 || heightAt(x, z) > 12) continue;
    const wild = q.mix === DEEP, open = q.density < 0.55;
    if (wild && open && pick < 0.05 && out.stumps.length < 40 && crowd.free(x, z, 0.5)) {
      crowd.add(x, z, 0.5);
      out.stumps.push({ x, z, s: rng.range(0.8, 1.25), seed: i });
    } else if (wild && pick > 0.95 && f > 2.4 && out.logs.length < 18 && crowd.free(x, z, 1)) {
      const ry = rng() * TAU, len = rng.range(2.4, 3.8), tip = (t: number) => heightAt(x + Math.cos(ry) * len * t, z + Math.sin(ry) * len * t);
      // Nur wo der gerade Stamm auf ganzer Länge aufliegt
      const ok = Math.abs(tip(0) - (tip(-0.5) + tip(0.5)) / 2) < 0.1 && [-0.6, -0.3, 0, 0.3, 0.6].every((t) => crowd.free(x + Math.cos(ry) * len * t, z + Math.sin(ry) * len * t, 0.35));
      if (!ok) continue;
      for (const t of [-0.55, -0.25, 0, 0.25, 0.55]) crowd.add(x + Math.cos(ry) * len * t, z + Math.sin(ry) * len * t, 0.5);
      out.logs.push({ x, z, ry, len, r: rng.range(0.16, 0.23), plate: rng() < 0.45 });
    } else if (pick > 0.4 && pick < 0.45 + q.edge * 0.09 && q.density > 0.04 && out.bushes.length < 200 && crowd.free(x, z, 0.5)) {
      crowd.add(x, z, 0.5);
      out.bushes.push({ x, z, s: rng.range(0.6, 1.05), seed: i });
    } else if (pick > 0.3 && pick < 0.308 && f > 1.4 && Math.abs(x + 12) > 40 && crowd.free(x, z, 1)) {
      const s = rng.range(0.55, 1.25);
      crowd.add(x, z, s * 1.1);
      out.rocks.push({ x, z, s, round: true, seed: i });
    } else if (pick > 0.32 && pick < 0.36 && flat < 0.08 && f < 5 && out.puddles.length < 16 && crowd.free(x, z, 1.1)) {
      crowd.add(x, z, 1);
      out.puddles.push({ x, z, s: rng.range(0.45, 0.85), seed: i });
    }
  }
  // Berg: Blockwerk unter steilen Stellen, je ein großer Brocken mit Trümmern darunter
  for (let i = 0; i < 900 && out.rocks.length < 210; i++) {
    const x = rng.range(50, 118), z = rng.range(-73, 3), h = heightAt(x, z), k = slope(x, z);
    if (h < 2 || k < 0.45 || k > 2.4 || noise2(x * 0.13 + 5, z * 0.13) < 0.47 || free.at(x, z) < 1.4) continue;
    if (tunnels.some(([a, b]) => { const m = railMain.nearest(x, z); return m.d < 5 && (Math.abs(m.s - a) < 6 || Math.abs(m.s - b) < 6); })) continue;
    const s = 0.5 + rng() ** 2 * 1.15, gx = (heightAt(x + 0.8, z) - heightAt(x - 0.8, z)) / 1.6 / k, gz = (heightAt(x, z + 0.8) - heightAt(x, z - 0.8)) / 1.6 / k;
    if (!crowd.free(x, z, s)) continue;
    crowd.add(x, z, s);
    out.rocks.push({ x, z, s, round: false, seed: i });
    for (let j = 0; j < 3; j++) {
      const d = s * (1.1 + j * 0.75), w = (rng() - 0.5) * s * 2.4, px = x - gx * d - gz * w, pz = z - gz * d + gx * w, r = s * rng.range(0.2, 0.42);
      if (free.at(px, pz) < r || !crowd.free(px, pz, r * 0.7)) continue;
      crowd.add(px, pz, r);
      out.rocks.push({ x: px, z: pz, s: r, round: false, seed: i * 4 + j });
    }
  }
  return out;
}

/** Alles außer den Bäumen ins Netz. `base` sieht man von weitem, `near` ist Kleinkram für die Nähe. */
export function buildUndergrowth(w: Growth, base: Geo, near: Geo): void {
  for (const r of w.rocks) {
    // Am Hang tiefer setzen, damit die Talseite nicht in der Luft hängt
    const y = heightAt(r.x, r.z) - clamp(slope(r.x, r.z) * r.s * 0.4, 0, r.s * 0.5);
    (r.round ? boulder : rock)(r.s < 0.3 ? near : base, r.x, y, r.z, r.s, r.seed);
  }
  for (const b of w.bushes) bush(base, b.x, heightAt(b.x, b.z), b.z, b.s, b.seed);
  for (const s of w.stumps) stump(near, s.x, heightAt(s.x, s.z), s.z, s.s, s.seed);
  for (const l of w.logs) log(base, l.x, l.z, l.ry, l.len, l.r, l.plate, heightAt);
  for (const r of w.reeds) reeds(near, r.x, Math.max(LAKE.y, heightAt(r.x, r.z)), r.z, r.s, r.seed);
  for (const p of w.puddles) puddle(near, p.x, p.z, p.s, p.seed, heightAt);
  for (const h of w.hedges) hedge(base, h, heightAt);
}
