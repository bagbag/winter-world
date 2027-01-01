/** Maße der großen Landschaftsformen. Gelände, Farbe, Wald und Ansicht lesen dieselben Zahlen. */
import { makeRng } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';

export type Turned = { readonly x: number; readonly z: number; readonly ry: number; readonly w: number; readonly d: number };
/** Lage im gedrehten Kasten; |u| ≤ 1 und |v| ≤ 1 heißt innen */
export const local = (r: Turned, x: number, z: number): [u: number, v: number] => {
  const c = Math.cos(r.ry), s = Math.sin(r.ry), dx = x - r.x, dz = z - r.z;
  return [((dx * c - dz * s) * 2) / r.w, ((dx * s + dz * c) * 2) / r.d];
};

/* Bücherkuppen */
export type Book = Turned & { readonly y0: number; readonly y1: number; readonly color: number; /** Seite des Rückens: 1 vorn (+z), -1 hinten */ readonly spine: 1 | -1 };
const COVERS = [0x8a3436, 0x2f4d74, 0xb58635, 0x37644c, 0x66486f, 0x96522f, 0x3f6a75, 0x74283f] as const;
export const books: readonly Book[] = (() => {
  const rng = makeRng(87), out: Book[] = [];
  const stack = (x: number, z: number, w: number, d: number, n: number, high: number, first: number, back = 0.55) => {
    let y = 0;
    for (let i = 0; i < n; i++) {
      const k = 1 - (i / n) * 0.62, h = high * (0.8 + rng() * 0.4), bw = w * k * (0.94 + rng() * 0.08), bd = d * k * (0.94 + rng() * 0.08);
      // Nach hinten versetzt: Zur Stadt hin entstehen begehbare Stufen.
      out.push({ x: x + (rng() - 0.5) * w * (1 - k) * 0.35, z: z - (d - bd) * 0.5 * back, ry: (rng() - 0.5) * 0.2, w: bw, d: bd, y0: y, y1: (y += h), color: COVERS[(first + i) % COVERS.length]!, spine: 1 });
    }
  };
  stack(-242, -211, 80, 50, 7, 4.3, 1);
  stack(-330, -202, 74, 58, 6, 3.9, 4);
  stack(-176, -206, 46, 48, 5, 3.9, 0);
  stack(-137, -198, 28, 36, 3, 3.4, 5);
  stack(-354, -140, 34, 30, 3, 3.1, 2);
  stack(-150, -97, 40, 22, 2, 2.8, 6);
  return out;
})();
/** Großes offenes Buch als Talboden. Seiten und Zeilen baut buecherkuppen/aufklappbuch darüber. */
export const OPEN_BOOK: Turned = { x: -276, z: -97, ry: -0.05, w: 76, d: 34 };
/** Blaues Lesebändchen: fällt am Areal Papiermühle herab, läuft zwischen Bibliothek und Haus Randnotiz hindurch, unter dem Gleis durch und liegt dann quer über dem offenen Buch */
export const RIBBON: readonly XZ[] = [[-270, -152], [-268.9, -146], [-268.4, -140], [-268.4, -132], [-268.2, -124], [-269.5, -116], [-273.5, -104], [-276.5, -92], [-276, -82], [-280, -73]];
/** Halbe Breite. Mehr passt nicht zwischen die Häuser. */
export const RIBBON_HALF = 2;
/** So tief liegt das Bändchen unter dem Gleis, das dort auf einer Buchbrücke fährt. */
export const RIBBON_DIP = 1;

/* Gipsgebirge: x, z, Höhe, Halbmesser, Schärfe */
export const PEAKS: readonly (readonly [number, number, number, number, number])[] = [
  [20, -206, 62, 62, 1.15], [-50, -200, 46, 52, 1.1], [88, -208, 50, 50, 1.1], [146, -200, 38, 48, 1.1], [-92, -214, 25, 30, 1], [184, -222, 22, 30, 1], [-42, -152, 30, 27, 0.95], [-44, -126, 12, 18, 1],
];
/** Kahle Stelle, an der das Drahtgitter offen liegt */
export const WIRE_WINDOW = { x: 150, z: -172, rx: 17, rz: 12 } as const;
export const SALT = { x: 90, z: -156, r: 26 } as const;
export const SIEVE = { x: 20, z: -205, r: 10, y: 45 } as const;
/** Reißverschlussbahn und Fußweg zum Wetteramt: x, Höhe, z. Das Gelände trägt beide, Areal und Fußwege lesen dieselben Punkte. */
export const ZIPPER: readonly (readonly [x: number, y: number, z: number])[] = [
  [42, 8, -156], [42, 8, -161], [42, 8, -166.8], [40.4, 8.8, -170.4], [36.6, 10.2, -172.2], [31, 11.6, -172.6], [24, 12.8, -172], [15, 13.7, -170], [6, 14.7, -167.6],
  [-2.5, 16, -166], [-10, 18.6, -167.6], [-16.4, 21.9, -171.6], [-19.8, 25.8, -178], [-19.6, 30, -185], [-16.4, 34, -190.8], [-11, 37.2, -193.8],
  [-6, 38.6, -194], [-2, 38.8, -194], [2, 38.8, -194], [5, 38.8, -194],
];
export const SIEVE_PATH: readonly (readonly [x: number, y: number, z: number])[] = [[8.6, 38.8, -189.4], [13.5, 40.6, -190.2], [18.5, 43.2, -192.8], [21.9, 45, -195.9]];
/* Glutwinkel */
export const FURNACE = { x: 308, z: -178, r: 18, h: 23 } as const;
export const THERMOMETER = { x: 345, z: -200, h: 31 } as const;
/* Klemmenau: Platine mit abgerundeten Ecken */
export const BOARD: Turned = { x: 252, z: 0, ry: 0, w: 236, d: 124 };
/** Umriss der Platine: Kasten mit halber Breite und Tiefe, um r nach außen gerundet */
export const BOARD_RIM = { w: 111, d: 54.6, r: 7.4 } as const;
/** Abstand zu diesem Umriss, innen positiv. Der Bodenshader rechnet ihn ebenso. */
export const boardInset = (x: number, z: number): number => BOARD_RIM.r - Math.hypot(Math.max(Math.abs(x - BOARD.x) - BOARD_RIM.w, 0), Math.max(Math.abs(z - BOARD.z) - BOARD_RIM.d, 0));
/* Vorläufig */
export const GLUE = { x: 290, z: 205, rx: 15, rz: 10 } as const;
export const HALF_HILL = { x: 222, z: 108, r: 22, h: 12 } as const;
/* Harzmeer */
export const SEA = { level: -6, bed: -7.2 } as const;
export const SANDBAR = { x: 58, z: 203, rx: 31, rz: 17 } as const;
export const LIGHT_ISLE = { x: 122, z: 196, r: 15 } as const;
export const THUMBPRINT = { x: -58, z: 196, r: 25 } as const;
export const BUBBLE = { x: 6, z: 118, r: 7 } as const;
/* Wollweiden */
/** Halbmesser der Mulden, in denen die Knäuel liegen */
export const YARN: readonly (readonly [x: number, z: number, r: number])[] = [[-325, 184, 13], [-305, 192, 10], [-289.5, 186, 8]];
/** Halbe Breite des zugefrorenen Bachs */
export const CREEK_HALF = 2.7;
export const CREEK: readonly XZ[] = [[-262, 240], [-258, 222], [-236, 196], [-206, 178], [-170, 180], [-146, 174], [-135, 172]];

/** So breit bleibt in Vorläufig zwischen zwei Papierbögen die Holzplatte frei. */
export const FUGE = 2.5;

/** Weide in den Bücherkuppen: ein Blatt aus dem Schulheft, die Ecken im Uhrzeigersinn von oben gesehen. Der Zaun steht darauf. */
const HEFT: readonly XZ[] = [[-206, -171], [-183, -171], [-183, -154], [-206, -146]];
/** Kanten des Blatts als Normale nach innen und Versatz, das Blatt reicht 0,9 über den Zaun hinaus. */
export const HEFTRAND = HEFT.map(([ax, az], i) => {
  const [bx, bz] = HEFT[(i + 1) % HEFT.length]!, l = Math.hypot(bx - ax, bz - az), nx = (az - bz) / l, nz = (bx - ax) / l;
  return [nx, nz, 0.9 - nx * ax - nz * az] as const;
});
/** Abstand zum Rand des Blatts, innen positiv */
export const heftrand = (x: number, z: number): number => {
  let d = Infinity;
  for (let i = 0; i < HEFTRAND.length; i++) d = Math.min(d, HEFTRAND[i]![0] * x + HEFTRAND[i]![1] * z + HEFTRAND[i]![2]);
  return d;
};
