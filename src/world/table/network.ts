/** Verlauf von Ringbahn und Landstraßen über den ganzen Tisch. Lagen, keine Betriebsregeln. */
import { smooth } from '../../core/math.ts';
import { Path, pose, spline, type XZ } from '../../core/path.ts';
import { regionAt, type Built } from './regions.ts';

/** Der Große Ring. Am Kragenknopf läuft er 9,7 neben dem Stadtgleis, dazwischen steht die Umladehalle. Gerade über das Meer, damit die Glieder der Zollstockbrücke passen. */
export const ring = new Path(spline([
  [-119.78, 5], [-119.78, 15], [-119.78, 25], [-119.9, 34], [-122.5, 50], [-133, 78], [-158, 103], [-195, 112], [-250, 112], [-296, 114], [-311, 117], [-320, 126], [-321.5, 138], [-314, 150], [-298, 155.5], [-265, 156.2], [-235, 156], [-200, 155], [-150, 150], [-100, 150],
  [-20, 150], [60, 150], [140, 150], [205, 150], [265, 150.5], [290, 150.3], [318, 146], [346, 122], [346, 88], [326, 50], [302, 15], [298, -20], [310, -62], [338, -96], [336, -124], [308, -138],
  [262, -139], [225, -145], [170, -150], [110, -150], [60, -150], [38, -149.2], [18, -149.2], [0, -150], [-60, -150], [-115, -154], [-165, -155], [-198, -146], [-228, -131], [-264, -125], [-304, -117.5], [-338, -106], [-351, -84], [-336, -58], [-300, -42], [-250, -36], [-200, -40],
  [-160, -40], [-134, -32], [-122.3, -14], [-119.9, -4],
], true), true);
/** Über dem Meer und in der Ebene auf Höhe 0, zum Bahnhof Oberputz sanft auf 8 hinauf: höchstens 7 von 100. */
export const OBERPUTZ_Y = 8;
for (let i = 0; i < ring.n; i++) if (ring.zs[i]! < -118) ring.ys[i] = OBERPUTZ_Y * smooth(262, 92, ring.xs[i]!) * smooth(-168, -8, ring.xs[i]!);
export type Stop = { readonly name: string; readonly x: number; readonly z: number };
export const ringStops: readonly Stop[] = [
  { name: 'Kragenknopf', x: -119.78, z: 15 }, { name: 'Masche', x: -215, z: 113.5 }, { name: 'Brückenhalt', x: 10, z: 150 }, { name: 'Vorläufig', x: 273, z: 150 }, { name: 'Klemmenau', x: 299, z: 0 },
  { name: 'Glutwinkel', x: 285, z: -139 }, { name: 'Oberputz', x: 60, z: -150 }, { name: 'Eselsohr', x: -230, z: -131 }, { name: 'Span', x: -240, z: -36 },
];
/** Liegt hier Gleis? Das Stück am Kragenknopf steht auf Stadtboden, gehört aber zum Streichholzwald. */
export const ringHere = (built: Built, x: number, z: number): boolean => { const key = regionAt(x, z); return built.has(key === 'stadt' ? 'streichholzwald' : key); };
/** Hier verformt der Ring das Gelände nicht. */
export type Span = { readonly kind: 'brücke' | 'tunnel'; readonly x0: number; readonly x1: number; readonly z: number };
export const ringSpans: readonly Span[] = [
  { kind: 'brücke', x0: -130, x1: 190, z: 150 },
  // Beide Enden liegen dort, wo der Fels das Portal überragt.
  { kind: 'tunnel', x0: -52, x1: -29, z: -150 },
  // hinter der Kristallkammer des Salzstollens
  { kind: 'tunnel', x0: 76, x1: 104, z: -150 },
];
export const inSpan = (x: number, z: number): Span | undefined => ringSpans.find((s) => x > s.x0 && x < s.x1 && Math.abs(z - s.z) < 14);

const line = (...p: XZ[]): XZ[] => spline(p, false, 16);
/** Halbe Fahrbahnbreite wie in der Stadt */
export const ROAD_HALF = 2.4;
export type Road = { readonly id: string; readonly path: Path; /** nur aufgezeichnet, auch wenn die Region gebaut ist */ readonly pencil?: boolean };
/** Kehre am Ende eines Straßenstücks: eine Schleife rechts neben der Fahrbahn, vorn steht man zurück, wo man herkam. */
function turn(way: Path): Path {
  const o = way.at(way.len, pose());
  return new Path(line(...([[0, 0], [4.5, 0.2], [9, 1.2], [11.5, 5], [9.5, 9], [5, 9.5], [1.5, 6], [0, 0]] as const).map(([f, r]): XZ => [o.x + o.dx * f - o.dz * r, o.z + o.dz * f + o.dx * r])));
}
/** Landstraße, die bei `s` eine Kehre hat. Dahinter geht sie als stille Stichstraße weiter. */
function turning(id: string, name: string, path: Path, s: number): readonly Road[] {
  const way = path.offset(0, 0, s);
  return [{ id, path: way }, { id: `kehre-${id}`, path: turn(way) }, { id: name, path: path.offset(0, s) }];
}
/** Von den beiden Wendeschleifen der Stadt in jede Landregion. Die ersten Meter liegen auf unverändertem Stadtboden. */
export const landRoads: readonly Road[] = [
  { id: 'wald', path: new Path(line([-94, -5], [-107, -5], [-120, -5], [-134, -5], [-158, -2], [-178, 1], [-204, 8], [-226, 13])) },
  { id: 'nordwest', path: new Path(line([-178, 1], [-183, -18], [-182, -40], [-188, -78], [-200, -100], [-214, -111])) },
  { id: 'nord', path: new Path(line([-214, -111], [-190, -118], [-155, -122], [-116, -119], [-70, -110], [-20, -106], [24, -112], [60, -114], [104, -112], [150, -108], [204, -109], [250, -113])) },
  { id: 'nordost', path: new Path(line([250, -113], [264, -98], [267, -75], [267.5, -44], [267.5, -14], [266, -3.5], [260, 1.6], [254, 2])) },
  { id: 'ost', path: new Path(line([100, 8], [111, 8], [120, 8], [136, 8], [170, 6], [214, 2], [254, 2])) },
  ...turning('südost', 'rathausweg', new Path(line([254, 2], [250.2, 14], [250, 30], [252, 75], [250, 104], [252, 128])), 118),
  { id: 'allee', path: new Path(line([252, 128], [252, 152], [262, 172], [300, 172], [340, 172])), pencil: true },
  ...turning('südwest', 'spinnweg', new Path(line([-226, 13], [-240, 38], [-236, 75], [-222, 100], [-214, 118], [-214, 138])), 84),
];
/** Straße kreuzt Ring; in der Ortskarte fehlt hier niemals die Schranke. */
export type RingCrossing = { readonly road: string; readonly sRoad: number; readonly sRing: number; readonly x: number; readonly z: number };
export const ringCrossings: readonly RingCrossing[] = landRoads.flatMap(({ id, path }) => {
  const out: RingCrossing[] = [];
  let was = Infinity, best = Infinity, at = -1;
  for (let i = 0; i < path.n; i += 2) {
    const d = ring.nearest(path.xs[i]!, path.zs[i]!).d;
    if (d < 1 && d < best) best = d, at = i;
    if (d >= 1 && was < 1 && at >= 0) out.push({ road: id, sRoad: at * path.step, sRing: ring.nearest(path.xs[at]!, path.zs[at]!).s, x: path.xs[at]!, z: path.zs[at]! }), best = Infinity, at = -1;
    was = d;
    // Je Schritt kommt die Straße dem Ring höchstens um ihre Schrittweite näher.
    if (d > 3) i += 2 * Math.floor((d - 2) / (2 * path.step));
  }
  return out;
});

/** Gesicherter Übergang über den Ring. `dx`, `dz` zeigt entlang der Straße oder des Fußwegs, `half` ist deren halbe Breite samt Rand. */
export type RingGate = { readonly x: number; readonly z: number; readonly s: number; readonly dx: number; readonly dz: number; readonly half: number };
/** Alle Übergänge des Rings: erst die der Straßen, dann die der Fußwege. Die Züge halten hier, solange nicht gesichert ist. */
export const ringGates: readonly RingGate[] = [
  ...ringCrossings.map((c) => {
    const o = landRoads.find((r) => r.id === c.road)!.path.at(c.sRoad, pose());
    return { x: c.x, z: c.z, s: c.sRing, dx: o.dx, dz: o.dz, half: 2.75 };
  }),
  // Gipsdorf, Halt Glutwinkel, Eselsohr, Weidetor, Halt Klemmenau, Festplatz Vorläufig
  ...([[37, -150], [285, -139], [-231, -134.6], [-232, 156], [298.5, 0], [244.5, 150.4]] as const).map(([x, z]) => {
    const { s } = ring.nearest(x, z), o = ring.at(s, pose());
    return { x: o.x, z: o.z, s, dx: -o.dz, dz: o.dx, half: 1.3 };
  }),
];

const NONE: readonly number[] = [];
/** Nächster Stützpunkt mehrerer Wege, nur innerhalb von `reach`. */
export class Nearby {
  /** Je Zelle vier Zahlen je Stützpunkt: Weg, Nummer, x, z */
  private readonly cells = new Map<number, number[]>();
  /** Je Sechzehntel einer Zelle nur die Stützpunkte, die dort irgendwo die nächsten sein können. Entsteht bei der ersten Frage. */
  private readonly blocks = new Map<number, readonly number[]>();
  private last = NaN;
  private lastBlock: readonly number[] = NONE;
  private readonly reach: number;
  constructor(paths: readonly Path[], reach: number) {
    this.reach = reach;
    paths.forEach((p, k) => {
      for (let i = 0; i < p.n; i++) {
        const key = this.key(Math.floor(p.xs[i]! / reach), Math.floor(p.zs[i]! / reach)), l = this.cells.get(key);
        if (l) l.push(k, i, p.xs[i]!, p.zs[i]!);
        else this.cells.set(key, [k, i, p.xs[i]!, p.zs[i]!]);
      }
    });
  }
  private key(a: number, b: number): number {
    return (a + 32768) * 65536 + b + 32768;
  }
  private block(a: number, b: number, i: number, k: number): readonly number[] {
    const { reach } = this, side = reach / 4, x0 = a * reach + i * side, z0 = b * reach + k * side;
    const all: number[][] = [];
    // Quadrat des Abstands, in dem von jeder Stelle des Stücks aus sicher ein Stützpunkt liegt
    let most = reach * reach;
    for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) {
      const l = this.cells.get(this.key(u, v));
      if (!l) continue;
      all.push(l);
      for (let q = 0; q < l.length; q += 4) {
        const dx = Math.max(l[q + 2]! - x0, x0 + side - l[q + 2]!), dz = Math.max(l[q + 3]! - z0, z0 + side - l[q + 3]!), d = dx * dx + dz * dz;
        if (d < most) most = d;
      }
    }
    if (!all.length) return NONE;
    const out: number[] = [];
    for (const l of all) for (let q = 0; q < l.length; q += 4) {
      const px = l[q + 2]!, pz = l[q + 3]!;
      const dx = Math.max(x0 - px, px - x0 - side, 0), dz = Math.max(z0 - pz, pz - z0 - side, 0);
      if (dx * dx + dz * dz <= most * 1.00001 + 1e-6) out.push(l[q]!, l[q + 1]!, px, pz);
    }
    return out;
  }
  find(x: number, z: number, out: { d: number; path: number; i: number }): boolean {
    const { reach } = this, a = Math.floor(x / reach), b = Math.floor(z / reach);
    const i = Math.min(3, Math.floor((x / reach - a) * 4)), k = Math.min(3, Math.floor((z / reach - b) * 4)), key = this.key(a * 4 + i, b * 4 + k);
    // Meist fragt jemand gleich nebenan weiter.
    if (key !== this.last) {
      let own = this.blocks.get(key);
      if (!own) this.blocks.set(key, (own = this.block(a, b, i, k)));
      this.last = key;
      this.lastBlock = own;
    }
    const l = this.lastBlock;
    let best = reach * reach;
    out.path = -1;
    for (let q = 0; q < l.length; q += 4) {
      const dx = l[q + 2]! - x, dz = l[q + 3]! - z, d = dx * dx + dz * dz;
      if (d < best) best = d, out.path = l[q]!, out.i = l[q + 1]!;
    }
    out.d = Math.sqrt(best);
    return out.path >= 0;
  }
}
