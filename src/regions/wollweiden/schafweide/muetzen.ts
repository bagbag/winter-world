import type { Geo } from '../../../view/geo.ts';
import type { Model, Part, Pose } from '../../model.ts';
import { C, DRY, TAU, tile, button, circle, model, pompon, slab, stub, surface, ring, yarn, type Surface } from './kit.ts';
import { HERDE, garnfarbe, type Schaf } from './schaf.ts';

/*
 * Mützenständer: vierzehn Mützen, jede im Garn ihres Schafs. Tagsüber fehlt überall der Bommel, denn der weidet.
 * Fehlt beim Zählen einer, nimmt Zwirn dessen Mütze vom Haken und vergleicht damit Köpfe.
 */
export type MützenState = {
  /** leer: Bommel ist draußen; daheim: Bommel sitzt auf der Mütze; mit: Zwirn trägt sie bei sich */
  readonly haken: readonly ('leer' | 'daheim' | 'mit')[];
};
const seat = (i: number): readonly [number, number, number] => [-2.7 + (i % 7) * 0.9, i < 7 ? 2.18 : 1.16, 0.2];
const size = (s: Schaf): number => 0.72 + (s.r / 0.42 - 0.6) * 0.34;
const PALE = C.creme;
function hat(g: Geo, s: Schaf): void {
  const k = size(s), [a, b = PALE] = s.garn, two = (n: number, j: number): number => {
    switch (s.muster) {
      case 'halb': return n < 6 ? a : b;
      case 'ringel': return j % 2 ? a : b;
      case 'schopf': return j > 3 ? b : a;
      case 'streusel': return (n * 5 + j * 3) % 4 ? a : s.garn[1 + ((n + j * 2) % (s.garn.length - 1))]!;
      case 'meliert': return (n * 3 + j * 5) % 7 < 3 ? b : a;
      case 'uni': return j === 2 && n % 2 ? PALE : a;
    }
  };
  const dome: Surface = (u, v) => { const q = u * TAU, r = 0.3 * Math.sqrt(Math.max(0, 1 - Math.pow(v, 2.3))) + 0.02; return [Math.sin(q) * r * k, (0.02 + v * 0.42) * k, Math.cos(q) * r * k]; };
  surface(g, 12, 6, dome, a, { snow: 0, tint: two });
  surface(g, 20, 4, (u, v) => { const q = u * TAU, w = v * TAU, r = (0.31 + Math.cos(w) * 0.055 * (1 + 0.25 * (Math.round(u * 20) % 2))) * k; return [Math.sin(q) * r, (0.03 + Math.sin(w) * 0.085) * k, Math.cos(q) * r]; }, a === PALE ? C.senf : s.garn[1] ?? PALE, { snow: 0, flip: true });
  stub(g, 0, 0.43 * k, 0, 0.16 * k, [a, b], 4);
}
const hats: readonly Part[] = HERDE.flatMap((s, i): Part[] => {
  const at = seat(i), k = size(s);
  return [
    { name: `mütze${i}`, at, draw: (g) => hat(g, s) },
    { name: `bommel${i}`, at, draw: (g) => pompon(g, 0.17 * k, 36, garnfarbe(s, i), i + 60, { y: 0.52 * k, fine: 7 }) },
  ];
});
const roof: Surface = (u, v) => { const x = (u - 0.5) * 7.3, t = (v - 0.5) * 2; return [x, 3.42 - Math.abs(t) * 0.5 + 0.03 * Math.sin(u * 14) * Math.abs(t), t * 0.95]; };

export const mützenständer: Model<MützenState> = model<MützenState>({
  name: 'mützenständer', area: { x0: -3.8, x1: 4.4, z0: -1.1, z1: 1.3, top: 3.8 },
  base: (g) => {
    // Zwei Stricknadeln als Pfosten, Bretter aus Linealholz
    for (const s of [-1, 1]) { g.beam([s * 3.25, -0.2, -0.05], [s * 3.25, 3.55, -0.05], 0.09, C.holzHell, { snow: 0 }); g.ball(0.2, s * 3.25, 3.6, -0.05, s > 0 ? C.senf : C.petrol, { snow: 0.4 }, 10); }
    for (const y of [2.02, 1.0]) g.box(6.7, 0.42, 0.1, 0, y, -0.05, C.holz, { snow: 0.1 });
    g.box(6.7, 0.12, 0.6, 0, 0.42, 0.05, C.holzHell, { snow: 0.4 });
    for (const x of [-3.1, 0, 3.1]) g.box(0.14, 0.42, 0.5, x, 0, 0.05, C.holzDunkel);
    // Dach: aufgeschlagene Strickanleitung
    surface(g, 12, 2, roof, C.papier, { both: 0xe6dcc2, snow: 0.35, flip: true, hard: true });
  },
  detail: (g) => {
    // Rasterbild der Anleitung: Reihen und ein Muster in Papierblau, auf beiden Dachhälften
    for (const s of [-1, 1]) {
      for (let j = 0; j < 6; j++) for (let i = 0; i < 25; i++) { const m = Math.abs((i % 8) - 4) + Math.abs(j - 2.5); if (m > 2.6 && (m > 3.6 || i % 2 === 0 || i > 23)) continue; const p = roof(0.06 + i * 0.0342, 0.5 + s * (0.08 + j * 0.066)); tile(g, 0.2, 0.115, p[0], p[1] + 0.02, p[2], m < 1.6 ? C.beere : C.tinte, { rx: s * 0.485 - Math.PI / 2 }); }
    }
    HERDE.forEach((sh, i) => { const [x, y, z] = seat(i); g.beam([x, y + 0.02, -0.02], [x, y + 0.12, z], 0.04, C.holzHell, DRY); g.ball(0.055, x, y + 0.13, z, C.holzHell, DRY, 6); g.cyl(0.075, 0.075, 0.04, x + 0.33, y - 0.02, 0.01, sh.garn[0], { rx: Math.PI / 2, snow: 0 }, 9); });
    // Fünfzehnter Haken: eine Jacke, an der ein blauer Knopf fehlt. Drei sind noch da.
    g.beam([3.25, 2.5, 0.05], [3.95, 2.62, 0.1], 0.03, C.eisen, DRY);
    slab(g, [[-0.42, 0], [0.42, 0], [0.44, 0.75], [0.74, 0.12], [0.86, 0.22], [0.52, 1.08], [0.16, 1.18], [0, 1.06], [-0.16, 1.18], [-0.52, 1.08], [-0.86, 0.22], [-0.74, 0.12], [-0.44, 0.75]].map(([x, y]) => [x! * 0.62, y! * 0.95] as const), 0.12, 3.95, 1.44, 0.04, C.leinen, { snow: 0.1 });
    g.box(0.03, 0.98, 0.02, 3.95, 1.46, 0.16, 0xb9a98a, DRY);
    for (const y of [0, 1, 3]) button(g, 0.055, 0x3f6f9e, 4.0, 1.6 + y * 0.21, 0.18, { rx: Math.PI / 2, fine: 10, snow: 0 });
    yarn(g, [[4.0, 2.02, 0.17], [4.05, 1.97, 0.21], [4.02, 1.9, 0.2]], 0.01, C.wolle, { n: 4, sides: 3 });
    // Auf der Bank: ein Maßband, Fundsachen und eine Tasse
    surface(g, 1, 20, (u, v) => { const a = v * 14, r = 0.16 - v * 0.09; return [-2.2 + Math.cos(a) * r, 0.55 + u * 0.09, 0.12 + Math.sin(a) * r]; }, 0xf1cf52, { both: true, snow: 0 });
    slab(g, circle(0.3, 10, 1.3, 0.7), 0.05, 1.2, 0.54, 0.1, C.flieder, { lying: true, snow: 0 });
    g.cyl(0.09, 0.075, 0.18, 2.4, 0.54, 0.14, C.creme, DRY, 10);
    ring(g, 0.06, 0.018, 2.5, 0.63, 0.14, C.creme, DRY);
    for (const s of [-1, 1]) { g.beam([s * 2.2, 3.05, 0.1], [s * 2.2, 2.92, 0.35], 0.02, C.eisen, DRY); g.ball(0.11, s * 2.2, 2.85, 0.4, C.warm, { glow: 3, snow: 0 }, 8); }
  },
  parts: hats,
  pose: ({ haken }) => Object.fromEntries(HERDE.flatMap((_, i): [string, Pose][] => { const h = haken[i] ?? 'leer', tilt = { rx: 0.32, ry: ((i * 5) % 7) * 0.06 - 0.18, show: h !== 'mit' }; return [[`mütze${i}`, tilt], [`bommel${i}`, { ...tilt, show: h === 'daheim' }]]; })),
  lamps: [{ x: 0, y: 1.7, z: 1.4, r: 5.5, color: C.warm, power: 0.7 }],
  signs: [{ text: 'Bommel verloren? Erst hier nachsehen.', w: 4.2, h: 0.34, o: { bg: '#3b2a24', fg: '#f3e0b5', px: 150, border: '' }, at: [0, 2.72, 0.02], ry: 0 }],
});
