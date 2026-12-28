import * as THREE from 'three';
import { approach, clamp, makeRng, smooth } from '../../core/math.ts';
import { pose, type Path, type Pose } from '../../core/path.ts';
import { FREITAG, RING_POINTS } from '../../sim/freitag.ts';
import { JOIN, type EdgeId, type Guest, type Train } from '../../sim/rail.ts';
import type { World } from '../../sim/world.ts';
import { LINK_IN, LINK_OUT, RAILS, SIDING_S, SIDING_W, crossingDefs, railFront, railLake, railMain, railTown, sMerge, sidingOffset, type Link, type Siding } from '../../world/layout.ts';
import { ring, ringGates } from '../../world/table/index.ts';
import { wayDist } from '../../world/walkway.ts';
import { Geo } from '../geo.ts';
import { liegt } from '../../sim/weiche.ts';
import type { Lamp } from '../lightmap.ts';
import { Depot, GAUGE, RAIL, bulb, hash, lathe, lit, mat, once, pearl, rim, rod, shiny, soft, stander, text, type Draw } from './kit.ts';

/*
 * Bahntechnik: Oberbau, Weichen, Signale, Schranken, Wasserkran, Bekohlung, Prellbock, Stellwerk.
 * Alles Bewegte liest die Simulation: Weichen und Signale die Belegung der Blockabschnitte, Schranken die Übergänge, Kran und Kohle den Halt.
 * Seiten: „rechts“ ist (−dz, dx) zur jeweiligen Laufrichtung, wie bei `Path.offset`.
 */
type At = (s: number, out: Pose) => void;
const HEAD = 0.036;
const THROW = 0.13;
/** So weit müssen zwei Schienen auseinander sein, damit ein Spurkranz dazwischenpasst. */
const HEEL = 0.27;
const TOE = 0.012;
/** Bis zu diesem Gleisabstand liegen beide Gleise auf gemeinsamen, längeren Schwellen. */
const SHARED = 1.97;
const RUST = 0x6f5a4c, STEEL = 0xaab0b8, RED = 0xc23a35, WHITE = 0xf4f1ea, IRON = 0x34373d, TIMBER = 0x57432f;

const siding = (sd: Siding): At => (s, out) => {
  const q = pose();
  railFront.at(s - 0.1, q, sidingOffset(sd, s - 0.1));
  railFront.at(s + 0.1, out, sidingOffset(sd, s + 0.1));
  const dx = out.x - q.x, dz = out.z - q.z, l = Math.hypot(dx, dz) || 1;
  railFront.at(s, out, sidingOffset(sd, s));
  out.dx = dx / l;
  out.dz = dz / l;
};

/* ------------------------------------------------------------------ Weichen */
type Points = {
  /** Belegungsabschnitt der Simulation, der diese Weiche schützt */
  readonly zone: number;
  /** Stamm- und Zweiggleis, `u` zählt von der Zungenspitze weg */
  readonly main: At; readonly branch: At;
  /** Zweig liegt rechts (+1) oder links (−1), vom Weichenanfang aus gesehen */
  readonly side: 1 | -1;
  readonly toe: number; readonly heel: number;
  readonly takes: (t: Train, next: EdgeId) => boolean;
};
const apart = (main: At, branch: At, u: number): number => {
  const a = pose(), b = pose();
  main(u, a);
  branch(u, b);
  return (b.x - a.x) * -a.dz + (b.z - a.z) * a.dx;
};
const away = (at: At, from: number, dir: 1 | -1): At => (u, out) => {
  at(from + u * dir, out);
  out.dx *= dir;
  out.dz *= dir;
};
const points = (zone: number, main: At, branch: At, takes: Points['takes']): Points => {
  let toe = 0, heel = 0;
  for (let u = 0; u < 12 && !heel; u += 0.02) {
    const d = Math.abs(apart(main, branch, u));
    if (!toe && d > TOE) toe = u;
    if (d > HEEL) heel = u;
  }
  return { zone, main, branch, side: apart(main, branch, heel) > 0 ? 1 : -1, toe, heel, takes };
};
const mainAt: At = (s, out) => void railMain.at(s, out);
const frontAt: At = (s, out) => void railFront.at(s, out);
const townAt: At = (s, out) => void railTown.at(s, out);
const toTown = (t: Train, next: EdgeId): boolean => (t.edge === 'front' ? next : t.edge) === 'town';
const fromTown = (t: Train): boolean => (t.edge === 'front' ? t.prev : t.edge) === 'town';
const freight = (t: Train): boolean => t.kind === 'güter';
const ringAt: At = (s, out) => void ring.at(s, out);
const inAt: At = (s, out) => void LINK_IN.path.at(s, out);
const outAt: At = (s, out) => void LINK_OUT.path.at(s, out);
/** Kommt er gerade über den Nordbogen, will er zum Südbogen? Beides kann nur der Kurze Freitag. */
const fromRing = (t: Train): boolean => (t as Partial<Guest>).joins === JOIN;
const toRing = (t: Train): boolean => ((t as Partial<Guest>).leaves ?? Infinity) < Infinity;
export const POINTS: readonly Points[] = [
  points(0, away(mainAt, sMerge, -1), away(townAt, railTown.len, -1), fromTown),
  points(1, away(mainAt, 0, 1), away(townAt, 0, 1), toTown),
  ...[SIDING_W, SIDING_S].flatMap((sd, i) => [
    points(2 + i * 2, away(frontAt, sd.from, 1), away(siding(sd), sd.from, 1), freight),
    points(3 + i * 2, away(frontAt, sd.to, -1), away(siding(sd), sd.to, -1), freight),
  ]),
  points(6, away(frontAt, LINK_IN.to, -1), away(inAt, LINK_IN.path.len, -1), fromRing),
  points(7, away(frontAt, LINK_OUT.from, 1), away(outAt, 0, 1), toRing),
];
/** Die beiden im Großen Ring, in der Reihenfolge von `RingRail.blocks` */
const ON_RING: readonly Points[] = [
  points(0, away(ringAt, LINK_IN.from, 1), away(inAt, 0, 1), () => false),
  points(1, away(ringAt, LINK_OUT.to, -1), away(outAt, LINK_OUT.path.len, -1), () => false),
];
const ALL_POINTS = [...POINTS, ...ON_RING];
/** Wie der Zug sie braucht, dem sie gerade gehört; null: Sie gehört niemandem und bleibt liegen. */
function wanted(w: World, i: number): boolean | null {
  const p = ALL_POINTS[i]!;
  if (i >= POINTS.length) {
    const { holder } = w.ring.blocks.list[p.zone]!;
    return holder === null ? null : holder === FREITAG;
  }
  const t = w.rail.holder(p.zone);
  // Die Bahnhofsweiche folgt sofort der Hand, wenn gerade kein Zug sie braucht.
  return t ? p.takes(t, w.rail.nextEdge(t, 'front')) : p.zone === 1 ? liegt(w) : null;
}

/* ------------------------------------------------------------------ Oberbau */
/** Querschnitt entlang eines Wegs ziehen; `ring` liefert je Stelle Punkte (rechts, hoch) in gleicher Zahl. */
function sweep(g: Geo, at: At, stops: readonly number[], ring: (s: number) => readonly (readonly [number, number])[], color: (face: number, s: number) => number, snow: (face: number) => number): void {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], o = pose(), c = new THREE.Color();
  const cuts = stops.map((s) => {
    at(s, o);
    return { s, p: ring(s).map(([r, y]) => [o.x - o.dz * r, o.y + y, o.z + o.dx * r] as const), rx: -o.dz, rz: o.dx, f: ring(s) };
  });
  for (let k = 0; k + 1 < cuts.length; k++) {
    const a = cuts[k]!, b = cuts[k + 1]!;
    for (let f = 0; f + 1 < a.p.length; f++) {
      const n = (q: typeof a) => {
        const dr = q.f[f + 1]![0] - q.f[f]![0], dy = q.f[f + 1]![1] - q.f[f]![1], l = Math.hypot(dr, dy) || 1;
        return [(q.rx * -dy) / l, dr / l, (q.rz * -dy) / l];
      };
      const na = n(a), nb = n(b), quad = [[a.p[f]!, na], [a.p[f + 1]!, na], [b.p[f + 1]!, nb], [a.p[f]!, na], [b.p[f + 1]!, nb], [b.p[f]!, nb]] as const;
      c.set(color(f, a.s));
      for (const [p, m] of quad) {
        pos.push(...p);
        nor.push(...m);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  if (!pos.length) return;
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // Ursprung in die Mitte: `Tiles` sortiert Teile nach ihrer Lage in die Kacheln.
  b.computeBoundingBox();
  const m = b.boundingBox!.getCenter(new THREE.Vector3());
  g.add(b.translate(-m.x, -m.y, -m.z), m.x, m.y, m.z, 1, 1, 1, 0xffffff, { snow: snow(0) });
}
/** Stützstellen: eng im Bogen, weit in der Geraden */
function stations(at: At, a: number, b: number, max: number): number[] {
  const out = [a], o = pose();
  at(a, o);
  let s = a, yaw = Math.atan2(o.dx, o.dz);
  for (let t = a + 0.5; t < b - 0.25; t += 0.5) {
    at(t, o);
    const y = Math.atan2(o.dx, o.dz), turn = Math.abs(Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)));
    if (turn > 0.07 || t - s >= max) {
      out.push((s = t));
      yaw = y;
    }
  }
  out.push(b);
  return out;
}
const SECTION: readonly (readonly [number, number])[] = [[-0.07, 0.145], [-0.014, 0.17], [-HEAD, 0.225], [-HEAD, RAIL], [HEAD, RAIL], [HEAD, 0.225], [0.014, 0.17], [0.07, 0.145]];
const SLEEPER = (): THREE.BufferGeometry => once('schwelle', () => {
  // Ohne Unterseite
  const b = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), keep = [0, 1, 2, 4, 5].flatMap((f) => Array.from({ length: 6 }, (_, i) => f * 6 + i)), q = new THREE.BufferGeometry();
  for (const n of ['position', 'normal'] as const) q.setAttribute(n, new THREE.Float32BufferAttribute(keep.flatMap((i) => [b.getAttribute(n).getX(i), b.getAttribute(n).getY(i), b.getAttribute(n).getZ(i)]), 3));
  return q;
});
export type Track = {
  readonly at: At; readonly from: number; readonly to: number;
  /** Schienenstücke auslassen: Seite in Laufrichtung des Gleises */
  readonly cuts: readonly { readonly side: 1 | -1; readonly a: number; readonly b: number }[];
  readonly skip?: (s: number) => boolean;
  /** Abstand eines Zweiggleises an dieser Stelle, rechts positiv; NaN ohne Zweig */
  readonly beside?: (s: number) => number;
  /** Zweiggleis: Schwellen erst, wo es eigene hat */
  readonly own?: (s: number) => boolean;
};
/** Schotter, Schwellen und Schienen eines Gleises. Wo Gleise zusammenlaufen, liegen ihre Schwellen übereinander: `rank` stuft sie ab, das höhere liegt tiefer. In Stücken, damit `Tiles` sie auf Kacheln verteilen kann. */
export function layTrack(t: Track, g: Geo, seed: number, rank = t.own ? 1 : 0): void {
  const rng = makeRng(seed), o = pose(), plank = (s: number) => crossingAt(t.at, s);
  const runs = (skip: (s: number) => boolean, step: number, fn: (a: number, b: number) => void) => {
    let a = Number.NaN;
    for (let s = t.from; s <= t.to + 1e-6; s += step) {
      const off = skip(s), last = s + step > t.to + 1e-6;
      if (!off && Number.isNaN(a)) a = s;
      if (!Number.isNaN(a) && (off || last)) {
        const e = last && !off ? t.to : s;
        if (e - a > 0.02) fn(a, e);
        a = Number.NaN;
      }
    }
  };
  const chunks = (list: readonly number[], fn: (part: readonly number[]) => void) => {
    let i = 0;
    while (i + 1 < list.length) {
      let k = i + 1;
      while (k + 1 < list.length && list[k]! - list[i]! < 24) k++;
      fn(list.slice(i, k + 1));
      i = k;
    }
  };
  const gone = (s: number) => t.skip?.(s) ?? false, low = Math.max(0, rank) * 0.018;
  runs((s) => gone(s) || plank(s), 0.5, (a, b) => chunks(stations(t.at, a, b, 2.5), (part) => {
    const ragged = (s: number, k: number) => 1.24 + (hash(s * 3.7 + k + seed) - 0.5) * 0.22;
    sweep(g, t.at, part, (s) => [[-ragged(s, 1), 0.006], [-0.98, 0.1 - low], [0.98, 0.1 - low], [ragged(s, 2), 0.006]], (f, s) => (f === 1 ? BALLAST[Math.floor(hash(s + f) * 3)]! : BALLAST[3 + Math.floor(hash(s * 1.3 + f) * 2)]!), () => 0.14);
  }));
  // Am Ende bleibt Platz für die erste Schwelle: Ein Ring schließt sich hier.
  for (let s = t.from + 0.2; s < t.to - 0.07; s += 0.62) {
    if (gone(s) || plank(s) || (t.own && !t.own(s))) continue;
    t.at(s + 0.2, o);
    const rise = o.y;
    t.at(s - 0.2, o);
    const tilt = -Math.atan((rise - o.y) / 0.4);
    t.at(s, o);
    const d = t.beside?.(s) ?? Number.NaN, w = Math.abs(d) < SHARED ? d : 0, len = 1.9 + Math.abs(w), jog = (rng() - 0.5) * 0.05;
    g.add(SLEEPER(), o.x - o.dz * (w / 2 + jog), o.y + 0.1 - rank * 0.005, o.z + o.dx * (w / 2 + jog), len, 0.1, 0.25, [0x4a3829, 0x57432f, 0x513f30, 0x5d4a38][Math.floor(rng() * 4)]!, { ry: Math.atan2(o.dx, o.dz) + (rng() - 0.5) * 0.03, rx: tilt, snow: 0.16 });
  }
  for (const side of [1, -1] as const) {
    // Genau an den Schnitten trennen, nicht am Raster
    const cuts = t.cuts.filter((c) => c.side === side).sort((p, q) => p.a - q.a);
    runs(gone, 0.5, (a, b) => {
      let from = a;
      for (const c of [...cuts, { a: b, b }]) {
        const to = Math.min(b, c.a);
        if (to - from > 0.01) chunks(stations(t.at, from, to, 5), (part) => sweep(g, t.at, part, () => SECTION.map(([r, y]) => [side * GAUGE + r, y] as const), (f) => (f === 3 ? STEEL : RUST), () => 0));
        from = Math.max(from, Math.min(b, c.b));
      }
    });
  }
}
const BALLAST = [0xa39c94, 0x979189, 0xaea8a0, 0x8d8780, 0x9c968e] as const;
/** Alle Übergänge in der Reihenfolge von `World.gates` */
const CROSSINGS = [
  ...crossingDefs.map((c) => ({ ...c, y: 0, half: 2.75, at: RAILS[c.track].at(c.sTrack, pose()) })),
  ...ringGates.map((c) => ({ ...c, y: ring.at(c.s, pose()).y, at: ring.at(c.s, pose()) })),
];
const crossingAt = (at: At, s: number): boolean => {
  const o = pose();
  at(s, o);
  return CROSSINGS.some((c) => Math.hypot(c.x - o.x, c.z - o.z) < c.half + 0.95);
};

/** Schienenlücken einer Weiche: `own` ist das Gleis, das sie bekommt, `origin` ihr Anfang darauf, `dir` die Richtung, in der sie sich öffnet. */
function gaps(p: Points, own: 'main' | 'branch', origin: number, dir: 1 | -1): { side: 1 | -1; a: number; b: number }[] {
  const side = (own === 'main' ? p.side : -p.side) * dir as 1 | -1, span = (a: number, b: number, q: 1 | -1) => ({ side: q, a: Math.min(origin + a * dir, origin + b * dir), b: Math.max(origin + a * dir, origin + b * dir) });
  // Im Stamm fehlt die Schiene auf der Zweigseite, im Zweig die andere: Dort liegen die Zungen.
  return own === 'main' ? [span(p.toe, p.heel, side)] : [span(-1, p.heel, side), span(-1, p.toe, (-side) as 1 | -1)];
}
/** Abstand des Zweigs vom Stamm bei `s`, rechts der Fahrtrichtung positiv; NaN, wo keiner liegt */
function twin(s: number, list: readonly (readonly [p: Points, origin: number, dir: 1 | -1])[]): number {
  for (const [p, origin, dir] of list) {
    const u = (s - origin) * dir;
    if (u > 0 && u < 30) return apart(p.main, p.branch, u) * dir;
  }
  return Number.NaN;
}
/** Was der Große Ring an seinen beiden Weichen anders macht, für `layTrack` */
export const ringTrack: Pick<Track, 'cuts' | 'beside'> = {
  cuts: [...gaps(ON_RING[0]!, 'main', LINK_IN.from, 1), ...gaps(ON_RING[1]!, 'main', LINK_OUT.to, -1)],
  beside: (s) => twin(s, [[ON_RING[0]!, LINK_IN.from, 1], [ON_RING[1]!, LINK_OUT.to, -1]]),
};

function cityTracks(): Track[] {
  const [north, south, wi, wo, si, so, herein, hinaus] = POINTS as [Points, Points, Points, Points, Points, Points, Points, Points];
  const L = railMain.len, wrap = (c: { side: 1 | -1; a: number; b: number }) => (c.a < 0 ? [{ ...c, a: c.a + L, b: L }, { ...c, a: 0 }] : [c]);
  const o = pose();
  const beside = (s: number): number => {
    for (const sd of [SIDING_W, SIDING_S]) {
      const f = s - sMerge, d = sidingOffset(sd, f);
      if (f > sd.from && f < sd.to && d > 0.01) return d;
    }
    const link = twin(s - sMerge, [[herein, LINK_IN.to, -1], [hinaus, LINK_OUT.from, 1]]);
    if (!Number.isNaN(link)) return link;
    railMain.at(s, o);
    for (const u of s < 14 ? [s] : s > sMerge - 14 && s < sMerge ? [railTown.len - (sMerge - s)] : []) {
      const q = pose(), x = o.x, z = o.z, dx = o.dx, dz = o.dz;
      railTown.at(u, q);
      return (q.x - x) * -dz + (q.z - z) * dx;
    }
    return Number.NaN;
  };
  const clear = (s: number) => {
    townAt(s, o);
    return s > 20 && s < railTown.len - 20 ? true : railMain.nearest(o.x, o.z).d > SHARED;
  };
  return [
    { at: mainAt, from: 0, to: L, beside, cuts: [...gaps(north, 'main', sMerge, -1), ...gaps(south, 'main', 0, 1), ...gaps(wi, 'main', sMerge + SIDING_W.from, 1), ...gaps(wo, 'main', sMerge + SIDING_W.to, -1), ...gaps(si, 'main', sMerge + SIDING_S.from, 1), ...gaps(so, 'main', sMerge + SIDING_S.to, -1), ...gaps(herein, 'main', sMerge + LINK_IN.to, -1), ...gaps(hinaus, 'main', sMerge + LINK_OUT.from, 1)].flatMap(wrap) },
    { at: townAt, from: 0, to: railTown.len, own: clear, cuts: [...gaps(south, 'branch', 0, 1), ...gaps(north, 'branch', railTown.len, -1)] },
    ...([[SIDING_W, wi, wo], [SIDING_S, si, so]] as const).map(([sd, a, b]): Track => ({ at: siding(sd), from: sd.from, to: sd.to, own: (s) => sidingOffset(sd, s) > SHARED, cuts: [...gaps(a, 'branch', sd.from, 1), ...gaps(b, 'branch', sd.to, -1)] })),
    { at: inAt, from: 0, to: LINK_IN.path.len, own: lone(LINK_IN, ring, railFront), cuts: [...gaps(ON_RING[0]!, 'branch', 0, 1), ...gaps(herein, 'branch', LINK_IN.path.len, -1)] },
    { at: outAt, from: 0, to: LINK_OUT.path.len, own: lone(LINK_OUT, railFront, ring), cuts: [...gaps(hinaus, 'branch', 0, 1), ...gaps(ON_RING[1]!, 'branch', LINK_OUT.path.len, -1)] },
  ];
}

/** Hier hat ein Bogen eigene Schwellen. */
const lone = (l: Link, a: Path, b: Path) => (s: number): boolean => {
  const o = l.path.at(s, pose());
  return s < l.free ? a.nearest(o.x, o.z).d > SHARED : s < l.meet || b.nearest(o.x, o.z).d > SHARED;
};

/* ---------------------------------------------------------- Weichenzungen */
/** Zunge als starres Teil; Ursprung an der Wurzel, dort dreht sie. */
function blade(p: Points, which: 'main' | 'branch'): { draw: Draw; at: THREE.Matrix4; len: number } {
  const at = which === 'main' ? p.main : p.branch, side = which === 'main' ? p.side : -p.side, h = pose();
  at(p.heel, h);
  // Drehpunkt auf der Schiene, nicht in Gleismitte: Sonst wandert die Wurzel beim Umlegen.
  const heel = mat(new THREE.Matrix4(), h.x - h.dz * side * GAUGE, 0, h.z + h.dx * side * GAUGE, 0, Math.atan2(h.dx, h.dz)), back = heel.clone().invert();
  const list = Array.from({ length: 7 }, (_, i) => p.toe + ((p.heel - p.toe) * i) / 6);
  return {
    at: heel, len: p.heel - p.toe,
    draw: (g) => {
      const q = new Geo();
      sweep(q, at, list, (u) => {
        // Die Zunge wird zur Spitze hin schmal, damit sie sich an die Backenschiene legt.
        const a = side * (GAUGE - HEAD), b = side * Math.min(GAUGE + HEAD, GAUGE + Math.abs(apart(p.main, p.branch, u)) - HEAD - 0.003), l = Math.min(a, b), r = Math.max(a, b);
        return [[l, 0.15], [l, RAIL - 0.004], [r, RAIL - 0.004], [r, 0.15]];
      }, () => 0xc3c8ce, () => 0.04);
      const b = q.build();
      b.applyMatrix4(back);
      g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, shiny(0.8));
    },
  };
}

/* ------------------------------------------------------------------ Signale */
type Post = { readonly x: number; readonly z: number; readonly yaw: number; readonly go: (w: World) => boolean };
/** Freie Fahrt nur für den Zug, dem der Abschnitt gehört, und nur bis seine Spitze vorbei ist: `d` ist ihr Weg bis zum Signal. */
const near = (d: number): boolean => d > -0.4 && d < 70;
const mark = (at: Path, s: number, right: number, go: Post['go']): Post => {
  const o = at.at(s, pose(), right);
  return { x: o.x, z: o.z, yaw: Math.atan2(-o.dx, -o.dz), go };
};
/** Signal am Stadtgleis; `only` entscheidet, welche Züge es angeht. */
const post = (zone: number, edge: EdgeId, s: number, right = 1.72, only: (t: Train) => boolean = () => true): Post => mark(RAILS[edge], s, right, (w) => {
  const t = w.rail.holder(zone);
  return !!t && t.edge === edge && near(s - t.s) && only(t);
});
/** Signal am Ring für alle, die auf ihm selbst zur Weiche `block` kommen */
const ringPost = (block: number, s: number): Post => mark(ring, s, 1.72, (w) => {
  const { line, freitag, blocks } = w.ring, { holder } = blocks.list[block]!, v = line.vehicles.find((q) => q.id === holder);
  return v ? near(line.ahead(v, s)) : holder === FREITAG && !!freitag && near(freitag.ahead('ring', s));
});
/** Vor jedem geschützten Abschnitt eines, näher daran als die 1,2 Einheiten, die `Rail` beim Warten Abstand hält; an den Ausweichen stehen beide zwischen den Gleisen, das rechte gilt dem Güterzug. */
export const POSTS: readonly Post[] = [
  post(1, 'front', railFront.len - 4.3), post(0, 'lake', railLake.len - 14.9), post(0, 'town', railTown.len - 14.9),
  ...[SIDING_W, SIDING_S].flatMap((sd, i) => [
    post(2 + i * 2, 'front', sd.from - 1.8), post(3 + i * 2, 'front', sd.to - sd.ramp - 0.9, 1.4, (t) => !freight(t)), post(3 + i * 2, 'front', sd.to - sd.ramp - 0.9, sd.off - 1.4, freight),
  ]),
  // Am Stadtgleis stehen sie auf der Seite, auf der kein Bogen liegt, vor dem Südbogen ist dort auch kein Bahnsteig.
  post(6, 'front', JOIN - 0.9, -1.72, (t) => !fromRing(t)), post(7, 'front', LINK_OUT.from - 1.8, -1.72),
  mark(LINK_IN.path, LINK_IN.meet - 0.9, 1.72, (w) => w.rail.holder(6) === w.rail.guest && !!w.ring.freitag && near(w.ring.freitag.ahead('herein', LINK_IN.meet - 0.9))),
  mark(LINK_OUT.path, LINK_OUT.meet - 0.9, -1.72, (w) => w.ring.blocks.list[1]!.holder === FREITAG && !!w.ring.freitag && near(w.ring.freitag.ahead('hinaus', LINK_OUT.meet - 0.9))),
  ringPost(0, RING_POINTS.herein[0] - 0.9), ringPost(1, RING_POINTS.hinaus[0] - 0.9),
];
const ARM_Y = 3.5;
const mast = (g: Geo): void => {
  g.box(0.5, 0.16, 0.5, 0, 0, 0, 0x9a958c, { snow: 0.6 });
  for (const x of [-0.09, 0.09]) for (const z of [-0.09, 0.09]) rod(g, [x, 0.1, z], [x * 0.7, 3.7, z * 0.7], 0.02, WHITE);
  for (let i = 0; i < 8; i++) for (const [ax, bx, az, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) {
    const y = 0.2 + i * 0.43, k = 0.09 - i * 0.003, q = i % 2 ? -1 : 1;
    rod(g, [ax * k, q > 0 ? y : y + 0.43, az * k], [bx * k, q > 0 ? y + 0.43 : y, bz * k], 0.01, WHITE);
  }
  g.cone(0.12, 0.16, 0, 3.7, 0, RED, { snow: 1 }, 8);
  for (let i = 0; i < 7; i++) g.box(0.2, 0.02, 0.03, 0, 0.5 + i * 0.4, -0.12, IRON, { snow: 0 });
};

/* --------------------------------------------------------------- Bauteile */
/** Schrankenbaum aus `n` Feldern zu 0,62, nach −x über den Weg, Gegengewicht bei +x. Neun reichen über eine Straße, elf auch über ihren Gehweg, fünf über einen Fußweg. */
function boom(g: Geo, n: number): void {
  for (let k = 0; k < n; k++) g.box(0.62, 0.13 - k * 0.006, 0.09 - k * 0.004, -0.35 - k * 0.62, -0.065 + k * 0.003, 0, k % 2 ? WHITE : RED);
  for (const s of [-1, 1]) g.box(0.75, 0.12, 0.04, 0.3, -0.06, s * 0.17, IRON);
  soft(g, 0.34, 0.34, 0.42, 0.62, -0.17, 0, IRON, {}, 0.04);
  g.cyl(0.07, 0.07, 0.5, 0, -0.25, 0, IRON, { rx: Math.PI / 2 }, 8);
  for (const x of boomLamps(n)) g.cyl(0.05, 0.05, 0.1, -x, 0.05, 0, 0x5a1a14, {}, 7);
}
const boomLamps = (n: number): number[] => [0.34, 0.68, 0.95].map((k) => k * n * 0.62);
const bulbs = (g: Geo, n: number): void => { for (const x of boomLamps(n)) g.cyl(0.056, 0.056, 0.07, -x, 0.07, 0, 0xff3a24, bulb(3), 7); };
const PARTS: Record<string, Draw> = {
  'weiche/laterne': (g) => {
    g.cyl(0.03, 0.03, 0.6, 0, 0.1, 0, IRON, {}, 6);
    soft(g, 0.24, 0.24, 0.24, 0, 0.62, 0, IRON, {}, 0.03);
    g.cone(0.15, 0.1, 0, 0.86, 0, IRON, {}, 8);
    // Quer zum Gleis steht ein Balken, längs ein Pfeil.
    for (const e of [1, -1]) {
      g.box(0.05, 0.17, 0.01, 0, 0.655, e * 0.124, 0xfff3d8, bulb(1.8));
      g.box(0.01, 0.05, 0.17, e * 0.124, 0.7, 0, 0xffc04a, bulb(1.8));
    }
  },
  'weiche/hebel': (g) => {
    rod(g, [0, 0, 0], [0, 0.62, 0], 0.022, IRON);
    g.cyl(0.13, 0.13, 0.09, 0, 0.5, -0.045, WHITE, { rx: Math.PI / 2 }, 12);
    g.box(0.27, 0.13, 0.095, 0, 0.44, 0, 0x26282c);
  },
  'signal/flügel': (g) => {
    g.box(1.02, 0.2, 0.03, 0.56, -0.1, 0.1, RED);
    g.cyl(0.19, 0.19, 0.032, 1.14, -0.016, 0.1, RED, { rx: Math.PI / 2 }, 14);
    g.box(0.9, 0.09, 0.006, 0.56, -0.045, 0.118, WHITE);
    g.cyl(0.11, 0.11, 0.006, 1.14, -0.003, 0.119, WHITE, { rx: Math.PI / 2 }, 12);
    g.box(1.1, 0.18, 0.006, 0.6, -0.09, 0.082, WHITE);
    // Blendenscheiben links vom Drehpunkt
    for (const [a, c] of [[Math.PI, 0x7a1f18], [Math.PI * 0.75, 0x1f6a3a]] as const) rim(g, 0.09, 0.018, Math.cos(a) * 0.24, Math.sin(a) * 0.24 - 0.0, 0.1, c);
    g.cyl(0.05, 0.05, 0.12, 0, 0, 0.06, IRON, { rx: Math.PI / 2 }, 8);
  },
  'signal/rot': (g) => pearl(g, 0.075, 0, 0, 0, 0xff2a18, bulb(3.4)),
  'signal/grün': (g) => pearl(g, 0.075, 0, 0, 0, 0x35ff7a, bulb(2.6)),
  'schranke/baum': (g) => boom(g, 9),
  'schranke/licht': (g) => bulbs(g, 9),
  'schranke/baum/lang': (g) => boom(g, 11),
  'schranke/licht/lang': (g) => bulbs(g, 11),
  'schranke/baum/kurz': (g) => boom(g, 5),
  'schranke/licht/kurz': (g) => bulbs(g, 5),
  'blinker': (g) => g.cyl(0.1, 0.1, 0.02, 0, -0.01, 0, 0xff2a18, bulb(4, { rx: Math.PI / 2 }), 12),
  'wasserkran/arm': (g) => {
    // Ausleger nach +z, Drehpunkt in der Säule
    g.cyl(0.15, 0.13, 0.3, 0, -0.1, 0, 0x2f5f4a, {}, 12);
    rod(g, [0, 0.06, 0], [0, 0.06, 2.05], 0.085, 0x2f5f4a);
    rod(g, [0, 0.62, 0], [0, 0.14, 1.5], 0.016, IRON);
    rod(g, [0, 0.1, 0], [0, 0.64, 0], 0.03, 0x2f5f4a);
    lathe(g, [[0.085, 0], [0.1, 0.1], [0.075, 0.16], [0, 0.17]], 0, 0.02, 2.05, 0x2f5f4a, {}, 10);
    rim(g, 0.13, 0.02, 0.0, 0.06, 0.55, 0xc79f4c, { ry: Math.PI / 2 });
    // Eiszapfen
    for (let i = 0; i < 6; i++) g.cone(0.022, 0.12 + hash(i) * 0.16, 0, -0.03 - 0.12 - hash(i) * 0.16, 0.3 + i * 0.26, 0xdff0fa, shiny(1, { rx: Math.PI }), 5);
    g.cyl(0.07, 0.09, 0.14, 0, 0.12, -0.02, 0xffb347, bulb(1.6), 8);
  },
  'wasserkran/schlauch': (g) => {
    g.cyl(0.075, 0.095, 1, 0, -1, 0, 0x4a3a2c, {}, 9);
    g.cyl(0.1, 0.1, 0.05, 0, -1, 0, 0xc79f4c, shiny(1), 9);
  },
  'bekohlung/arm': (g) => {
    rod(g, [0, 0, 0], [0, 0, 2.56], 0.06, 0x74302a);
    rod(g, [0, 0, -0.7], [0, 0, 0], 0.06, 0x74302a);
    rod(g, [0, 0.7, 0], [0, 0.03, 2.4], 0.018, IRON);
    rod(g, [0, 0.7, 0], [0, 0.03, -0.6], 0.018, IRON);
    rod(g, [0, 0, 0], [0, 0.72, 0], 0.05, 0x74302a);
    soft(g, 0.3, 0.34, 0.36, 0, -0.17, -0.72, IRON, {}, 0.04);
    rim(g, 0.09, 0.025, 0, 0.0, 2.56, IRON, { ry: Math.PI / 2 });
  },
  'bekohlung/seil': (g) => g.box(0.022, 1, 0.022, 0, -1, 0, 0x26282c),
  'bekohlung/kübel': (g) => {
    lathe(g, [[0, 0], [0.24, 0.02], [0.32, 0.4], [0.29, 0.4], [0.22, 0.06], [0, 0.05]], 0, -0.62, 0, 0x5a5d63, {}, 10);
    for (const s of [-1, 1]) rod(g, [s * 0.3, -0.24, 0], [0, 0, 0], 0.012, IRON);
  },
  'bekohlung/kohle': (g) => { for (let i = 0; i < 7; i++) g.ball(0.11, Math.cos(i * 2.4) * 0.13 * (i ? 1 : 0), -0.24 + (i ? 0 : 0.05), Math.sin(i * 2.4) * 0.13, i % 2 ? 0x24262b : 0x30333a, { rx: i, ry: i * 2 }, 5); },
  stellwerk: (g) => signalBox(g),
  'stellwerk/wärter': (g) => stander(g, 0, 0, 0, 0x2f4a7a, 0x22304a, 'schirm', 0, 0.3),
  'stellwerk/hebel': (g) => {
    rod(g, [0, 0, 0], [0, 0.52, 0], 0.016, STEEL, shiny(1));
    pearl(g, 0.04, 0, 0.54, 0, RED);
  },
};
function signalBox(g: Geo): void {
  const B = 0x9a4f38, W = 3.4, D = 2.2, F = 1.75, C = 0xf0e3c6, G = 0x2f5f4a;
  g.box(W + 0.12, 0.2, D + 0.12, 0, 0, 0, 0x8d8780);
  g.box(W, F - 0.2, D, 0, 0.2, 0, B);
  // Ecksteine und Sturzbänder statt gemalter Ziegel
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 6; i++) g.box(i % 2 ? 0.26 : 0.18, 0.2, i % 2 ? 0.18 : 0.26, x * (W / 2 - 0.08), 0.26 + i * 0.245, z * (D / 2 - 0.08), 0xd8c9a8);
  for (const x of [-0.95, 0.1]) {
    g.box(0.52, 0.72, 0.03, x, 0.7, D / 2 + 0.01, 0xffca7a, lit(0.7));
    for (const [w, h, a, b] of [[0.6, 0.06, 0, 0.66], [0.6, 0.08, 0, 1.4], [0.04, 0.74, 0, 0.69], [0.52, 0.04, 0, 1.04]] as const) g.box(w, h, 0.05, x + a, b, D / 2 + 0.02, C);
  }
  g.box(0.68, 1.4, 0.05, 1.15, 0.2, D / 2 + 0.01, G);
  pearl(g, 0.035, 0.92, 0.85, D / 2 + 0.06, 0xc79f4c, shiny(1));
  // Obergeschoss: Boden, Brüstung, Pfosten, offener Fensterkranz
  g.box(W + 0.3, 0.1, D + 0.3, 0, F, 0, 0x6a4a30);
  const y = F + 0.1;
  for (const s of [-1, 1]) {
    g.box(W + 0.1, 0.42, 0.06, 0, y, s * (D / 2 + 0.02), C);
    g.box(0.06, 0.42, D + 0.1, s * (W / 2 + 0.02), y, 0, C);
    for (let i = 0; i <= 5; i++) g.box(0.06, 0.86, 0.06, -W / 2 + (i / 5) * W, y + 0.42, s * (D / 2 + 0.02), C);
    for (const z of [-0.36, 0.36]) g.box(0.06, 0.86, 0.06, s * (W / 2 + 0.02), y + 0.42, z, C);
    g.box(W + 0.12, 0.07, 0.08, 0, y + 0.4, s * (D / 2 + 0.02), G);
    g.box(0.08, 0.07, D + 0.12, s * (W / 2 + 0.02), y + 0.4, 0, G);
  }
  g.box(W, 0.02, D, 0, y, 0, 0x8a5f3c, lit(0.5));
  g.box(W, 0.03, D, 0, y + 1.27, 0, 0xf4dfb4, lit(0.85));
  // Hebelbank, Tisch mit Gleistafel, Ofen
  g.box(1.9, 0.34, 0.3, -0.3, y, -0.62, G, lit(0.45));
  g.box(1.5, 0.5, 0.03, -0.3, y + 0.72, -0.98, 0x26303a, lit(0.4));
  for (let i = 0; i < 6; i++) pearl(g, 0.03, -0.9 + i * 0.24, y + 0.95 + (i % 2) * 0.1, -0.95, i % 3 ? 0x35ff7a : 0xff4a2a, bulb(2));
  g.box(0.7, 0.04, 0.42, 1.15, y + 0.5, 0.6, 0x9a6a3e, lit(0.5));
  g.cyl(0.06, 0.05, 0.1, 1.05, y + 0.54, 0.6, WHITE, lit(0.5), 8);
  g.cyl(0.16, 0.18, 0.6, 1.3, y, -0.6, 0x26282c, lit(0.2), 10);
  g.box(0.12, 0.09, 0.01, 1.3, y + 0.2, -0.42, 0xff8a2a, bulb(2.4));
  g.cyl(0.05, 0.05, 2.2, 1.3, y + 0.55, -0.6, IRON, {}, 7);
  g.ball(0.09, 0, y + 1.16, 0, 0xffe2b0, bulb(2.6), 8);
  // Dach mit Schnee, Gauben fehlen absichtlich: nur ein Schild
  g.roof(W + 0.9, 0.95, D + 0.9, 0, y + 1.3, 0, 0x4a4f58);
  g.roof(W + 0.8, 0.95, D + 0.75, 0, y + 1.38, 0, 0xeaf1fa);
  soft(g, 1.9, 0.3, 0.05, 0, y + 0.05, D / 2 + 0.09, 0x22406a, {}, 0.02);
  text(g, 'STELLWERK', 0, y + 0.2, D / 2 + 0.125, 0.15, 0, WHITE);
  // Außentreppe
  for (let i = 0; i < 8; i++) g.box(0.26, 0.05, 0.6, W / 2 + 2.1 - i * 0.24, 0.18 + i * 0.22, 0.3, 0x7a5a3c);
  for (const z of [0.02, 0.58]) {
    rod(g, [W / 2 + 2.2, 0.1, z], [W / 2 + 0.2, F, z], 0.03, 0x6a4a30);
    rod(g, [W / 2 + 2.2, 0.75, z], [W / 2 + 0.2, F + 0.65, z], 0.022, G);
    rod(g, [W / 2 + 2.2, 0, z], [W / 2 + 2.2, 0.75, z], 0.022, G);
  }
  // Girlande unter dem Umgang
  for (let i = 0; i <= 20; i++) pearl(g, i % 4 === 2 ? 0.05 : 0.065, -W / 2 + (i / 20) * W, y - 0.02 - Math.abs(Math.sin((i / 20) * Math.PI * 5)) * 0.1, D / 2 + 0.18, i % 4 === 2 ? 0xd63a2e : 0x2f6a3b);
}

/* --------------------------------------------- Lokbehandlung, Stumpfgleis, Stellwerk */
const spotAt = (s: number, right: number) => {
  const o = pose();
  railFront.at(s, o, right);
  return { x: o.x, z: o.z, yaw: Math.atan2(o.dx, o.dz) };
};
/**
 * Tendermitte des Winterexpress, wenn er vor der Ausweiche West warten muss: `Rail` hält 1,2 vor dem Abschnitt, Lok und halber Tender sind 7,4 lang.
 * Dort stehen Wasserkran und Bekohlung, damit am Bahnsteig der Blick auf Lok und Empfangshalle frei bleibt.
 */
const TENDER_BACK = 7.4;
const TENDER_S = SIDING_W.from - 1 - 1.2 - TENDER_BACK;
export const PLACES = {
  wasserkran: spotAt(TENDER_S - 0.7, 2.2), bekohlung: spotAt(TENDER_S + 2.1, 2.2),
  /** Stumpfgleis hinter der Ausweiche Süd; der Prellbock steht am Ende. */
  stumpf: { from: SIDING_S.to - SIDING_S.ramp, len: 7.6 },
  stellwerk: { x: 18.2, z: 56.8, yaw: 0 },
} as const;

/** Das Andreaskreuz steht außen neben dem Gegengewicht. */
const CROSS_X = 1.05;
function fixtures(g: Geo): void {
  g.snow = 0.4;
  for (const p of ALL_POINTS) {
    const o = pose();
    p.main(p.toe, o);
    // Stellgestänge unter den Schienen bis zum Hebel auf der Gegenseite
    const r = -p.side * 0.42;
    g.box(1.95, 0.035, 0.06, o.x - o.dz * r, 0.125, o.z + o.dx * r, IRON, { ry: Math.atan2(o.dx, o.dz), snow: 0 });
    g.box(0.5, 0.12, 0.6, o.x + o.dz * p.side * 1.45, 0.02, o.z - o.dx * p.side * 1.45, TIMBER, { ry: Math.atan2(o.dx, o.dz) });
  }
  for (const p of POSTS) g.at(p.x, 0, p.z, p.yaw, () => mast(g));
  for (const c of CROSSINGS) {
    const o = c.at, end = c.half + 0.55;
    const ry = Math.atan2(o.dx, o.dz);
    // Bohlen lassen neben jeder Schiene eine Rille für den Spurkranz frei
    for (const [k, w] of [[-1.16, 1.02], [0, 0.88], [1.16, 1.02]] as const)
      for (let u = -end; u <= end + 0.01; u += 0.6) g.box(w, 0.2, 0.55, c.x - o.dz * k + o.dx * u, c.y + 0.055, c.z + o.dx * k + o.dz * u, [0x6a5846, 0x74614d, 0x625040][Math.floor(hash(u * 3 + k) * 3)]!, { ry, snow: 0.15 });
  }
  for (const { x, y, z, ry, back } of GATES) {
    g.at(x, y, z, ry, () => {
      soft(g, 0.52, 1.0, 0.5, 0, 0, 0, 0x7f868d, { snow: 0.6 }, 0.05);
      g.box(0.36, 0.5, 0.02, 0, 0.3, -0.26, 0x6a7178, { snow: 0 });
      for (const e of [1, -1]) g.box(0.1, 0.36, 0.05, 0, 0.86, e * 0.28, IRON, { snow: 0 });
      // Andreaskreuz mit Wechselblinker und Läutewerk; der Verkehr sieht es von vorn (+z).
      g.at(CROSS_X, 0, back, 0, () => {
        g.cyl(0.055, 0.065, 2.7, 0, 0, 0, WHITE, { snow: 0 }, 8);
        for (const a of [0.62, -0.62]) for (const [w, c2] of [[1.24, WHITE], [0.4, RED]] as const) {
          if (w > 1) g.box(w, 0.17, 0.035, 0, 2.3, 0.08 + (a > 0 ? 0.02 : 0), c2, { rz: a, snow: 0.2 });
          else for (const e of [1, -1]) g.box(0.2, 0.178, 0.043, e * Math.cos(a) * 0.53, 2.296 + e * Math.sin(a) * 0.53, 0.08 + (a > 0 ? 0.02 : 0), c2, { rz: a, snow: 0 });
        }
        g.box(0.78, 0.3, 0.05, 0, 1.56, 0.06, 0x1d1e22, { snow: 0.3 });
        for (const e of [1, -1]) {
          g.cyl(0.125, 0.125, 0.05, e * 0.22, 1.685, 0.1, 0x4a1510, { rx: Math.PI / 2, snow: 0 }, 12);
          g.box(0.27, 0.02, 0.16, e * 0.22, 1.846, 0.15, 0x1d1e22);
        }
        lathe(g, [[0.15, 0], [0.12, 0.05], [0.08, 0.13], [0, 0.17]], 0, 2.72, 0, 0xc79f4c, { snow: 0.5 }, 12);
      });
    });
  }
  const { wasserkran: k, bekohlung: b, stumpf } = PLACES;
  g.at(k.x, 0, k.z, k.yaw, () => {
    g.box(0.9, 0.14, 0.9, 0, 0, 0, 0x8d8780);
    lathe(g, [[0.3, 0.14], [0.3, 0.22], [0.2, 0.32], [0.15, 0.5], [0.13, 2.7], [0.19, 2.76], [0.19, 2.9], [0.13, 2.94]], 0, 0, 0, 0x2f5f4a, { snow: 0 }, 12);
    rim(g, 0.17, 0.03, 0.22, 1.1, 0, RED, { ry: Math.PI / 2, snow: 0 });
    rod(g, [0.1, 1.1, 0], [0.22, 1.1, 0], 0.025, IRON);
    g.box(0.4, 0.03, 0.55, 0, 0.14, 0, IRON);
  });
  // Bekohlung: Bansen aus Bohlen, voll Kohle; davor das Podest mit dem Kran (Säule beweglich)
  g.at(b.x, 0, b.z, b.yaw, () => {
    g.box(1.0, 0.7, 0.9, 0, 0, 0, 0x7a7670);
    g.cyl(0.14, 0.18, 3.55, 0, 0.7, 0, 0x74302a, { snow: 0 }, 10);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(0.07, 0.17, 2.6, s * 0.58, 0.03 + i * 0.2, 1.9, i % 2 ? TIMBER : 0x634c36);
    for (const z of [0.62, 3.2]) for (let i = 0; i < 4; i++) g.box(1.2, 0.17, 0.07, 0, 0.036 + i * 0.2, z, i % 2 ? 0x634c36 : TIMBER);
    for (const s of [-1, 1]) for (const z of [0.7, 1.9, 3.1]) g.box(0.1, 0.95, 0.1, s * 0.66, 0, z, 0x4a3829);
    for (let i = 0; i < 46; i++) {
      const u = hash(i * 1.7), v = hash(i * 2.9 + 4), h = 0.62 - Math.abs(v - 0.5) * 0.5 - Math.abs(u - 0.5) * 0.24;
      g.ball(0.13 + hash(i) * 0.07, (u - 0.5) * 0.94, h, 0.78 + v * 2.25, [0x202227, 0x2a2d33, 0x34373e][i % 3]!, { rx: i, ry: i * 2.3, snow: 0.1 }, 5);
    }
    g.box(1.1, 0.5, 2.5, 0, 0, 1.9, 0x1d1f23, { snow: 0.3 });
    rod(g, [0.3, 0.72, 0.75], [0.5, 1.5, 0.9], 0.02, 0x8a6a48);
    g.box(0.2, 0.26, 0.03, 0.51, 1.46, 0.91, IRON);
  });
  // Prellbock mit Laterne und Schneemütze
  const e = spotAt(stumpf.from + stumpf.len, SIDING_S.off);
  g.at(e.x, 0, e.z, e.yaw, () => {
    for (const s of [-GAUGE, GAUGE]) {
      rod(g, [s, 0.2, -1.4], [s, 1.0, -0.12], 0.05, IRON);
      rod(g, [s, 0.2, 0.1], [s, 1.0, -0.1], 0.05, IRON);
    }
    soft(g, 1.9, 0.36, 0.2, 0, 0.78, -0.12, 0x7a5a3c, { snow: 1 }, 0.03);
    for (let i = 0; i < 5; i++) g.box(0.24, 0.36, 0.012, -0.76 + i * 0.38, 0.78, -0.227, i % 2 ? WHITE : RED, { snow: 0 });
    for (const s of [-1, 1]) {
      g.cyl(0.07, 0.07, 0.18, s * 0.5, 0.86, -0.33, IRON, { rx: Math.PI / 2, snow: 0 }, 8);
      g.cyl(0.16, 0.16, 0.05, s * 0.5, 0.93, -0.44, 0x55595f, { rx: Math.PI / 2, snow: 0 }, 12);
    }
    g.cyl(0.08, 0.08, 0.17, 0, 1.18, -0.12, 0xff3a24, { glow: -1.6, snow: 0 }, 8);
    g.cone(0.12, 0.1, 0, 1.35, -0.12, IRON, {}, 8);
    g.ball(0.6, 0, 0.05, 0.75, 0xeaf1fa, { sy: 0.6, sx: 1.5 }, 10);
  });
}
/** So viel Platz braucht, wer neben der Mitte des Gehwegs geht, bis zur Mitte des Schrankenkastens. */
const PASS = 0.75;
/** So weit bleibt das Andreaskreuz von der Gleismitte: halbe Wagenbreite, sein eigener Arm und etwas Luft. */
const CLEAR = 1.6;
/** Schrankenantriebe: rechts der Spur, die auf das Gleis zufährt. +z schaut dem Verkehr entgegen, der Weg liegt bei −x. */
const GATES = CROSSINGS.flatMap((c, i) => [1, -1].map((s) => {
  const ry = Math.atan2(c.dx, c.dz) + (s > 0 ? Math.PI : 0), at = (side: number, back = 0): readonly [number, number] => [c.x - (c.dx * (2.9 + back) + c.dz * side) * s, c.z - (c.dz * (2.9 + back) - c.dx * side) * s];
  // Läuft ein Gehweg mit, steht der Kasten hinter ihm, und der Baum sperrt auch den Gehweg.
  let side = c.half, back = 0;
  while (side < c.half + 2 && wayDist(...at(side)) < PASS) side += 0.05;
  // Quert die Straße schräg, rückt das Kreuz dem Verkehr entgegen, sonst ragt es in den Zug.
  const track = i < crossingDefs.length ? RAILS[crossingDefs[i]!.track] : ring;
  while (back < 3 && track.nearest(...at(side + CROSS_X, back)).d < CLEAR) back += 0.05;
  const [x, z] = at(side);
  return { i, x, y: c.y, z, ry, back, size: c.half < 2 ? '/kurz' : side > c.half + 0.3 ? '/lang' : '' } as const;
}));

/* ------------------------------------------------------------------ Ansicht */
export class TrackView {
  /** Alles Unbewegte, für `Tiles` */
  readonly fixed = new Geo();
  /** Weichenzungen, Signalflügel, Schranken, Kräne, Stellwerk */
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = [];
  /** Stellung je Weiche, 0 Stamm, 1 Zweig; auch für den Klang beim Umlegen */
  readonly set = ALL_POINTS.map(() => 0);
  private readonly free = POSTS.map(() => 0);
  private readonly depot: Depot;
  private readonly blades: { readonly at: THREE.Matrix4; readonly len: number; readonly name: string; readonly i: number; readonly main: boolean }[] = [];
  private readonly gates: readonly ((typeof GATES)[number] & { readonly m: THREE.Matrix4 })[];
  private readonly posts: readonly THREE.Matrix4[];
  private readonly levers: readonly THREE.Matrix4[];
  private readonly places: Record<'wasserkran' | 'bekohlung' | 'stellwerk', THREE.Matrix4>;
  private wait = 0;
  private water = 0;
  private coal = 0;
  private readonly a = new THREE.Matrix4();
  private readonly t = new THREE.Matrix4();
  private readonly tone = new THREE.Color();

  constructor() {
    const { stumpf } = PLACES;
    const stub: Track = { at: (s, o) => void railFront.at(s, o, SIDING_S.off), from: stumpf.from, to: stumpf.from + stumpf.len, own: (s) => SIDING_S.off - sidingOffset(SIDING_S, s) > SHARED, cuts: [] };
    cityTracks().forEach((t, i) => layTrack(t, this.fixed, 11 + i, t.own ? 1 + i * 0.1 : 0));
    layTrack(stub, this.fixed, 11 + cityTracks().length, 2);
    fixtures(this.fixed);

    const parts: Record<string, Draw> = { ...PARTS };
    ALL_POINTS.forEach((p, i) => {
      for (const w of ['main', 'branch'] as const) {
        const b = blade(p, w), name = `zunge/${i}/${w}`;
        parts[name] = b.draw;
        this.blades.push({ at: b.at, len: b.len, name, i, main: w === 'main' });
      }
    });
    this.depot = new Depot(parts, 260);
    this.group.add(this.depot.mesh);
    const place = (x: number, y: number, z: number, yaw: number) => mat(new THREE.Matrix4(), x, y, z, 0, yaw);
    this.gates = GATES.map((p) => ({ ...p, m: place(p.x, p.y, p.z, p.ry) }));
    this.posts = POSTS.map((p) => place(p.x, 0, p.z, p.yaw));
    this.levers = ALL_POINTS.map((p) => {
      const o = pose();
      p.main(p.toe, o);
      return place(o.x + o.dz * p.side * 1.45, 0.13, o.z - o.dx * p.side * 1.45, Math.atan2(o.dx, o.dz));
    });
    const { wasserkran: k, bekohlung: b, stellwerk: h } = PLACES;
    this.places = { wasserkran: place(k.x, 2.96, k.z, k.yaw), bekohlung: place(b.x, 4.25, b.z, b.yaw), stellwerk: place(h.x, 0, h.z, h.yaw) };
  }

  update(w: World, dt: number, camera?: THREE.Camera): void {
    const d = this.depot, night = 1 - smooth(0.12, 0.62, w.daylight * w.weather.clarity), { trains } = w.rail;
    const eye = camera?.getWorldPosition(E);
    d.begin();
    this.lamps.length = 0;
    const put = (name: string, at: THREE.Matrix4, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sy = 1, color?: THREE.Color) => {
      const m = this.t.multiplyMatrices(at, mat(this.a, x, y, z, rx, ry, rz, 1, sy, 1)), e = m.elements;
      const far = eye ? Math.hypot(e[12]! - eye.x, e[13]! - eye.y, e[14]! - eye.z) : 0;
      if (far < 170) d.put(name, m, far > 30 ? 1 : 0, color);
    };
    // Weichen: umgelegt wird nur für den Zug, dem der Abschnitt gehört; ohne Zug bleibt die letzte Stellung.
    ALL_POINTS.forEach((_, i) => {
      const branch = wanted(w, i);
      if (branch !== null) this.set[i] = approach(this.set[i]!, branch ? 1 : 0, dt / 0.9);
      const k = smooth(0, 1, this.set[i]!);
      put('weiche/laterne', this.levers[i]!, 0, 0, -0.16, 0, (k * Math.PI) / 2);
      put('weiche/hebel', this.levers[i]!, 0, 0, 0.16, 0, 0, (0.5 - k) * 1.5);
    });
    for (const b of this.blades) {
      const p = ALL_POINTS[b.i]!, k = smooth(0, 1, this.set[b.i]!), shift = p.side * THROW * (b.main ? -k : 1 - k);
      put(b.name, b.at, 0, 0, 0, 0, shift / b.len);
    }
    // Signale
    POSTS.forEach((p, i) => {
      this.free[i] = approach(this.free[i]!, p.go(w) ? 1 : 0, dt / 0.7);
      const k = smooth(0, 1, this.free[i]!), m = this.posts[i]!;
      put('signal/flügel', m, 0, ARM_Y, 0, 0, 0, k * 0.785);
      put(k > 0.5 ? 'signal/grün' : 'signal/rot', m, -0.24, ARM_Y, 0.07, 0, 0, 0, 1, this.tone.setScalar(0.35 + 0.65 * night));
    });
    // Schranken und Wechselblinker
    for (const g of this.gates) {
      const c = w.gates[g.i]!, up = (smooth(0, 1, c.bar) - 1) * 1.42, on = c.closed || c.bar > 0.02;
      put(`schranke/baum${g.size}`, g.m, 0, 0.98, 0, 0, 0, up);
      if (!on) continue;
      const beat = Math.floor(w.time * 2.6) % 2;
      put('blinker', g.m, CROSS_X + (beat ? 0.22 : -0.22), 1.685, g.back + 0.135);
      put(`schranke/licht${g.size}`, g.m, 0, 0.98, 0, 0, 0, up);
      this.lamps.push({ x: g.x, z: g.z, r: 3, color: RED_LIGHT, q: -1, power: 0.5 + 0.2 * beat });
    }
    // Wasser und Kohle gibt es, sobald der Tender am Platz steht. Weiter geht es ohne Vorwarnung, also schwenkt beides rasch zurück.
    const loco = trains.find((t) => t.cars[0]?.kind === 'dampflok');
    this.wait = loco && loco.v < 0.01 && loco.edge === 'front' && Math.abs(loco.s - TENDER_BACK - TENDER_S) < 0.6 ? this.wait + dt : 0;
    this.water = approach(this.water, this.wait > 1 && this.wait < 13 ? 1 : 0, dt / (this.wait ? 3 : 1.5));
    this.coal = approach(this.coal, this.wait > 2 && this.wait < 10.5 ? 1 : 0, dt / (this.wait ? 4.5 : 2.2));
    {
      const m = this.places.wasserkran, turn = smooth(0, 0.7, this.water), drop = smooth(0.7, 1, this.water), a = Math.PI - (turn * Math.PI) / 2;
      put('wasserkran/arm', m, 0, 0, 0, 0, a);
      put('wasserkran/schlauch', m, Math.sin(a) * 2.05, 0.02, Math.cos(a) * 2.05, 0, 0, 0, 0.38 + drop * 0.42);
    }
    {
      // Von der Kohle im Bansen über den Tender; der Kübel kippt dort.
      const m = this.places.bekohlung, turn = smooth(0.12, 0.72, this.coal), dip = Math.max(1 - smooth(0, 0.12, this.coal), smooth(0.72, 0.95, this.coal) * 0.42);
      const a = turn * AIM, x = Math.sin(a) * 2.56, z = Math.cos(a) * 2.56, l = 0.55 + dip * 2.3 * (this.coal < 0.4 ? 1 : 0.5), tip = smooth(0.9, 1, this.coal) * 2;
      put('bekohlung/arm', m, 0, 0, 0, 0, a);
      put('bekohlung/seil', m, x, 0, z, 0, 0, 0, l);
      put('bekohlung/kübel', m, x, -l, z, 0, a, tip);
      if (tip < 1) put('bekohlung/kohle', m, x, -l, z, 0, a, tip);
    }
    {
      const m = this.places.stellwerk, y = 1.87;
      put('stellwerk', m);
      // Jeder Hebel gehört zu einer Weiche; der Wärter steht beim zuletzt bewegten.
      const moving = this.set.findIndex((k) => k > 0.02 && k < 0.98);
      this.set.forEach((k, i) => put('stellwerk/hebel', m, lever(i), y + 0.3, -0.62, (0.5 - smooth(0, 1, k)) * 0.8));
      if (moving >= 0) this.desk = lever(moving);
      this.stand = this.stand + clamp(this.desk - this.stand, -dt * 0.8, dt * 0.8);
      put('stellwerk/wärter', m, this.stand, y, -0.12, 0, moving >= 0 ? Math.PI : Math.PI + Math.sin(w.time * 0.23) * 1.2);
      this.lamps.push({ x: PLACES.stellwerk.x, z: PLACES.stellwerk.z, r: 4.2, color: WARM, q: -1, power: 0.55 });
    }
    d.end();
  }
  private desk = 0;
  private stand = 0;
}
/** Platz auf der Hebelbank des Stellwerks */
const lever = (i: number): number => -1.05 + (i * 1.5) / (ALL_POINTS.length - 1);
/** Richtung vom Kran zum vorderen Teil des Tenders, gemessen von der Fahrtrichtung aus */
const AIM = Math.atan2(2.15, -1.6);
const RED_LIGHT = new THREE.Color(0xff3010), WARM = new THREE.Color(0xffd29a), E = new THREE.Vector3();
