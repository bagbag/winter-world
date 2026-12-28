/** Strickschrift der Wollweiden: eine Zelle je Masche. Fernfarbe und Bodenshader lesen dieselbe. */
/** Breite und Höhe einer Masche in Welteinheiten */
export const STITCH = { w: 1.04, h: 0.84 } as const;
/** Maschen in einer Wiederholung, quer und längs */
export const COLS = 24, ROWS = 125;
/** Reihen eines Farbbands */
const BAND = 25;
/** Der Zopf: mittlere Masche, halbe Breite in Maschen, Maschen je Umlauf */
export const CABLE = { at: 12, half: 4, turn: 10 } as const;
/** Sanfte Bögen der Reihen: Weite, Wellenzahl x und z, Versatz. Klein genug, dass keine Masche mehr als ein Drittel gestaucht wird. */
export const BOW: readonly (readonly [number, number, number, number])[] = [[9, 0.021, 0.011, 1], [6, -0.017, 0.034, 2]];
/** Richtung quer zu den Reihen */
export const LEAN = { x: 0.34, z: 0.94 } as const;
export const rowOf = (x: number, z: number): number => (x * LEAN.x + z * LEAN.z + 23 + BOW.reduce((s, [a, u, v, p]) => s + a * Math.sin(x * u + z * v + p), 0)) / STITCH.h;

type Yarn = 'rose' | 'cream' | 'wine' | 'sage';
export const YARNS: Readonly<Record<Yarn, number>> = { rose: 0xb4585f, cream: 0xeed6b6, wine: 0x7d2c39, sage: 0x71896f };
const mod = (a: number, n: number): number => ((a % n) + n) % n;
const STAR = ['#....#....#', '##..###..##', '.##..#..##.', '..#.###.#..', '.....#.....', '#.#.###.#.#', '##.#####.##', '#.#.###.#.#', '.....#.....', '..#.###.#..', '.##..#..##.', '##..###..##', '#....#....#'];
const FIR = ['.....#.....', '....###....', '...##.##...', '....###....', '...#####...', '..##.#.##..', '...#####...', '..#######..', '.##.###.##.', '..#######..', '.#########.', '.....#.....', '.....#.....'];
const drawn = (m: readonly string[], c: number, r: number): boolean => m[r]?.[c] === '#';
const plain: readonly Yarn[] = ['rose', 'cream', 'rose', 'wine', 'cream'];

/** Garn einer Masche; `cable`, wo statt glatter Maschen ein Zopf läuft */
export function stitch(col: number, row: number): { yarn: Yarn; cable: boolean } {
  const c = mod(col, COLS), r = mod(row, ROWS), k = Math.floor(r / BAND), y = r % BAND, base = plain[k]!;
  const cable = k === 0 && Math.abs(c + 0.5 - CABLE.at) < CABLE.half;
  let yarn = base;
  if (k === 1 || k === 4) {
    const half = c % 12, edge = y === 1 || y === 23 || ((y === 3 || y === 21) && c % 2 === 0);
    // Raute und Stern im Wechsel, im zweiten hellen Band Tannen
    const ring = Math.abs(half - 5) + Math.abs(y - 12), motif = k === 4 ? drawn(FIR, half, y - 6) : c < 12 ? ring === 5 || ring === 6 || ring < 2 : drawn(STAR, half, y - 6);
    if (edge) yarn = 'wine';
    else if (motif) yarn = k === 1 ? 'wine' : 'sage';
  } else if (k === 2) {
    if (y % 6 === 3 && (c + (y % 12 === 3 ? 0 : 3)) % 6 === 0) yarn = 'cream';
  } else if (k === 3) {
    const zig = Math.abs((c % 8) - 4);
    if (y === 5 + zig || y === 15 + zig) yarn = 'cream';
    else if (y === 12 && c % 4 === 0) yarn = 'rose';
  }
  return { yarn, cable };
}
