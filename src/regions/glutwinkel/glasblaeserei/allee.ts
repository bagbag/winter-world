import type { Geo } from '../../../view/geo.ts';
import { DRY, F, bauble, dab, tube, zone, type GlassModel, type V3 } from './kit.ts';

/** Kugelallee: Christbaumkugeln an Aufhängern aus Draht. In jeder brennt eine Kerze, sie hängt nicht am Netz. */
export type AlleeState = {
  /** Brennende Laternen, 0…LATERNEN. Fehlt der Sand (K4), fallen einzelne aus. */
  readonly brennen: number;
};
/** Kugel: Halbmesser, Höhe über dem Fuß, Abstand vom Pfosten zur Mitte der Allee hin */
export const R = 0.75, HANG = 2.35, OUT = 1.05;
const TINT = [F.rot, F.gruen, F.gold, F.blau, F.silber] as const;
/** In der Reihenfolge, in der sie stehen bleiben: Die ersten fallen zuletzt aus. */
export const PLATZ: readonly { readonly x: number; readonly z: number; readonly ry: number; readonly kind: number }[] = [0, 7, 4, 9, 2, 5, 8, 1, 6, 3].map((i) => {
  const s = i % 2 ? 1 : -1, row = Math.floor(i / 2);
  return { x: s * 2.55, z: -10 + row * 5, ry: s > 0 ? Math.PI : 0, kind: (row + (s > 0 ? 2 : 0)) % 5 };
});
export const LATERNEN = PLATZ.length;
/** Höhe des Geländes am Fuß jeder Laterne, lokal */
export type Ground = (x: number, z: number) => number;
const eben: Ground = () => 0;

const hook: V3[] = [[0, 0.4, 0], [0, 2.9, 0], [0.12, 3.75, 0], [0.55, 4.1, 0], [0.98, 3.85, 0], [1.08, 3.55, 0], [OUT, 3.35, 0], [0.96, 3.38, 0]];
function post(g: Geo): void {
  g.cyl(0.36, 0.5, 0.55, 0, -0.08, 0, F.ton, { snow: 0.4 }, 12);
  g.cyl(0.55, 0.55, 0.16, 0, -0.1, 0, F.tonHell, { snow: 0.6 }, 12);
  tube(g, hook, 0.065, F.messing, { snow: 0.3 }, 22, 6);
}
function lacquer(g: Geo, kind: number): void {
  const x = OUT, y = HANG;
  if (kind === 0) {
    // Zuckerguss, der herunterläuft
    zone(g, R, x, y, 0, 0.62, 0.86, F.kreme, DRY, 24);
    for (let i = 0; i < 10; i++) for (let k = 0; k <= i % 3; k++) dab(g, R, x, y, 0, 0.58 - k * 0.13, (i / 10) * Math.PI * 2, 0.12 - k * 0.012, F.kreme, 9);
  } else if (kind === 1) {
    for (const l of [-0.3, 0.3]) zone(g, R, x, y, 0, l - 0.04, l + 0.04, F.gold, DRY, 24);
    for (let i = 0; i < 12; i++) dab(g, R, x, y, 0, 0, (i / 12) * Math.PI * 2, 0.13, F.kreme, 4);
  } else if (kind === 2) {
    for (let i = 0; i < 26; i++) dab(g, R, x, y, 0, Math.asin(0.8 - (i / 25) * 1.6), i * 2.4, 0.075, i % 3 ? F.kreme : F.rot, 10);
  } else if (kind === 3) {
    for (let i = 0; i < 7; i++) for (let k = 0; k < 3; k++) {
      const a = (i / 7) * Math.PI * 2 + (k % 2) * 0.45, l = 0.4 - k * 0.4;
      for (let q = 0; q < 3; q++) dab(g, R, x, y, 0, l, a, 0.026 + (q === 1 ? 0.06 : 0), F.kreme, q === 1 ? 4 : 5);
    }
  } else for (const [l, c] of [[-0.45, F.rot], [-0.15, F.gruen], [0.15, F.rot], [0.45, F.gruen]] as const) zone(g, R, x, y, 0, l - 0.06, l + 0.06, c, DRY, 24);
}
const orb = (g: Geo, q: (typeof PLATZ)[number], y: number, glow: number) => g.at(q.x, y, q.z, q.ry, () => bauble(g, R, OUT, HANG, 0, TINT[q.kind]!, { snow: 1, glow }, 20));

export function kugelallee(ground: Ground = eben): GlassModel<AlleeState> {
  const each = (g: Geo, near: boolean) => {
    for (const q of PLATZ) g.at(q.x, ground(q.x, q.z), q.z, q.ry, () => (near ? lacquer(g, q.kind) : post(g)));
  };
  const lit = (s: AlleeState) => Math.min(LATERNEN, Math.max(0, Math.round(s.brennen)));
  const sy = ground(0, 13.2);
  return {
    name: 'Kugelallee',
    area: { x0: -3.4, x1: 3.4, z0: -10.8, z1: 14.6, top: 4.4 },
    base: (g) => {
      each(g, false);
      // Fuß der Guckkugel am Ende der Allee
      g.cyl(0.62, 0.95, 0.5, 0, sy - 0.1, 13.2, F.ton, { snow: 0.4 }, 16);
      g.cyl(1.0, 1.0, 0.18, 0, sy - 0.1, 13.2, F.tonHell, { snow: 0.6 }, 16);
    },
    detail: (g) => {
      each(g, true);
      g.torus(0.52, 0.06, 0, sy + 0.42, 13.2, F.messing, { rx: Math.PI / 2, snow: 0 });
      // Zwei Tritte: einer für Kinder, einer für Eitle
      g.box(0.7, 0.24, 0.42, -0.62, ground(-0.62, 11.8), 11.8, F.holz, { ry: 0.2, snow: 0.3 });
      g.box(0.7, 0.12, 0.42, 0.62, ground(0.62, 11.8), 11.8, F.holzHell, { ry: -0.2, snow: 0.3 });
      // Wegweiser
      const y = ground(-3, 12.4);
      g.cyl(0.07, 0.09, 1.7, -3, y - 0.1, 12.4, F.holzDunkel, { snow: 0.3 }, 7);
      g.box(1.7, 0.42, 0.08, -2.75, y + 1.15, 12.46, F.holzDunkel, { snow: 0.7, ry: 0.15 });
    },
    glass: (g) => {
      g.ball(1.15, 0, sy + 1.5, 13.2, F.silber, { snow: 1 }, 36);
    },
    clear: () => {},
    parts: [],
    skins: {},
    heat: () => 0,
    pose: () => ({}),
    stacks: [
      { name: 'brennt', skin: 'glas', near: false, size: LATERNEN, count: lit, each: (g, i) => orb(g, PLATZ[i]!, ground(PLATZ[i]!.x, PLATZ[i]!.z), PLATZ[i]!.kind === 4 ? 0.3 : 0.6) },
      // von hinten gezählt: Was nicht brennt, hängt dunkel da
      { name: 'dunkel', skin: 'glas', near: false, size: LATERNEN, count: (s) => LATERNEN - lit(s), each: (g, i) => orb(g, PLATZ[LATERNEN - 1 - i]!, ground(PLATZ[LATERNEN - 1 - i]!.x, PLATZ[LATERNEN - 1 - i]!.z), 0) },
    ],
    /** Gleiche Reihenfolge wie PLATZ: Lampe i brennt, solange i < brennen. */
    lamps: PLATZ.map((q) => ({ x: q.x + Math.cos(q.ry) * OUT, y: HANG, z: q.z, r: 4.6, color: [0xff8a5c, 0x9fe0a0, 0xffc766, 0x8fb8ff, 0xffe2bd][q.kind]!, power: 0.75 })),
    windows: [],
    signs: [{ text: 'Kugelallee', w: 1.6, h: 0.34, o: { bg: '#2b4a3a', px: 150 }, at: [-2.75 + 0.05 * 0.15, ground(-3, 12.4) + 1.36, 12.46 + 0.05], ry: 0.15 }],
    smokes: [],
  };
}
