import { clamp } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DRY, lathe, tube } from './kit.ts';

/**
 * Der vorläufige Mond: ein Lampion, aufgespießt auf der Spitze des Bleistiftkrans. Ursprung ist der Boden unter dem Kran.
 * Tags liegt er zusammengefaltet auf der Spitze, am Abend zieht er sich auf und leuchtet bis zum Morgen.
 */
const R = 2.9, FUSS = 16.9, FALTEN = 9;
export type MondState = { /** 0 gefaltet … 1 rund */ readonly auf: number; readonly an: boolean };
export const mondAt = (w: World): MondState => {
  const h = w.hour, auf = h > 12 ? clamp((h - 16.3) / 0.7) : 1 - clamp((h - 7.2) / 0.7);
  return { auf: auf * auf * (3 - 2 * auf), an: auf > 0 };
};
/** Falten eines Lampions: außen rund, dazwischen je eine Kerbe */
const HUELLE = lathe(Array.from({ length: FALTEN * 2 + 1 }, (_, i) => {
  const a = (i / (FALTEN * 2)) * Math.PI, r = Math.sin(a) * R * (i % 2 ? 1 : 0.955);
  return [Math.max(0.3, r), R - Math.cos(a) * R] as const;
}), 18);
const auf = (a: number, y: number, k = 1.01): [number, number, number] => { const r = Math.sqrt(Math.max(0, R * R - y * y)) * k; return [Math.sin(a) * r, R + y, Math.cos(a) * r]; };
const kugel = (glow: number) => (g: Geo): void => {
  g.add(HUELLE, 0, 0, 0, 1, 1, 1, glow ? 0xffd98c : 0xf6e7bd, { snow: 0.2, glow });
  // Gesicht nach vorn und hinten: Er schläft schon, der Mund ist nur ein kleines Lächeln.
  for (const t of [0, Math.PI]) {
    const zug = (p: readonly [number, number][], r: number): void => void g.add(tube(p.map(([a, y]) => auf(t + a, y)), r, 7, 4), 0, 0, 0, 1, 1, 1, 0x6b4630, DRY);
    for (const s of [-1, 1]) {
      zug([[s * 0.62, 0.5], [s * 0.5, 0.28], [s * 0.34, 0.22], [s * 0.2, 0.42]], 0.1);
      const [x, y, z] = auf(t + s * 0.68, -0.45, 1);
      g.ball(0.42, x, y, z, 0xf2957a, { snow: 0, glow: glow * 0.7, ry: t + s * 0.68, sz: 0.16 }, 9);
    }
    zug([[-0.3, -0.75], [-0.12, -1.02], [0.12, -1.02], [0.3, -0.75]], 0.1);
    // Geflickt mit Klebeband
    const [x, y, z] = auf(t - 0.42, 1.55, 1.015);
    for (const rz of [0.5, -0.6]) g.box(1.3, 0.34, 0.05, x, y - 0.17, z, C.kreppband, { snow: 0, ry: t - 0.42, rx: -0.55, rz });
  }
  for (const y of [0, R * 2]) g.cyl(0.42, 0.42, 0.14, 0, y - 0.07, 0, C.pappeDunkel, DRY, 12);
};
export const mond: Model<MondState> = {
  name: 'Vorläufiger Mond', area: { x0: -R, x1: R, z0: -R, z1: R, top: FUSS + 2 * R + 0.2 }, base: () => {}, detail: () => {},
  parts: [{ name: 'papier', at: [0, FUSS, 0], draw: kugel(0) }, { name: 'licht', at: [0, FUSS, 0], draw: kugel(1.15) }],
  pose: ({ auf: a, an }) => { const sy = 0.1 + 0.9 * a; return { papier: { sy, show: !an }, licht: { sy, show: an } }; },
  lamps: [{ x: 0, y: FUSS + R, z: 0, r: 26, color: 0xffdf9e, power: 0.9 }], windows: [], signs: [], smokes: [],
};
