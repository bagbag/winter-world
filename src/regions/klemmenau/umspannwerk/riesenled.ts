import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { EIGEN } from '../dienst.ts';
import { C, DRY, bare, lit, still, turn, type P2 } from './kit.ts';
import { STROMKREIS } from './lage.ts';

/** Unterkante der großen Leuchtdiode: über den Ortsdrähten und den Dächern, damit man sie aus der Ferne sieht */
const FUSS = 5.5, R = 1.35;
const FARBEN = [0xffc247, 0xff5a4a, 0x55e08a, 0x5aa9ff] as const;
const kolben: P2[] = [[0, 0.45], [R, 0.45], [R, 1.9], [R * 0.86, 2.6], [R * 0.5, 3.05], [0, 3.2]];
export type LedState = { /** −1 aus, sonst welche Farbe */ readonly farbe: number };
/** Riesige Leuchtdiode mitten im Stromkreis. Rennen die Kinder, leuchtet sie, jede Viertelrunde in einer anderen Farbe. */
export const riesenled: Model<LedState> = {
  ...bare, name: 'Riesen-Leuchtdiode',
  area: { x0: -0.5, x1: 0.5, z0: -0.3, z1: 0.3, top: FUSS + 3.3 },
  base: (g) => { for (const s of [-1, 1]) g.box(0.17, FUSS + 0.2, 0.17, s * 0.34, 0, 0, C.zinn, DRY); },
  detail: () => undefined,
  parts: [
    { name: 'kragen', at: [0, FUSS, 0], draw: (g) => turn(g, [[0, 0], [R + 0.24, 0], [R + 0.24, 0.42], [R, 0.5]], 20, 0, 0, 0, C.creme, { snow: 0.3 }) },
    { name: 'aus', at: [0, FUSS, 0], draw: (g) => { turn(g, kolben, 20, 0, 0, 0, 0xe9dcc4, { snow: 0.35, glow: 0.35 }); g.ball(0.3, 0, 1.4, 0, C.zinnDunkel, lit(0), 8); } },
    ...FARBEN.map((c, i) => ({ name: `an${i}`, at: [0, FUSS, 0] as const, draw: (g: Geo) => {
      turn(g, kolben, 20, 0, 0, 0, c, still(1.7));
      // Ein Kranz kurzer Strahlen: So malen Kinder Licht.
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; g.beam([Math.sin(a) * (R + 0.45), 1.7, Math.cos(a) * (R + 0.45)], [Math.sin(a) * (R + 1.15), 1.95, Math.cos(a) * (R + 1.15)], 0.09, c, still(1.9)); }
    } })),
  ],
  pose: ({ farbe }) => Object.fromEntries([['aus', { show: farbe < 0 }], ...FARBEN.map((_, i) => [`an${i}`, { show: farbe === i }])]),
};
export function ledStand(w: World): LedState {
  const kind = w.people.visits.rooms.get('klemmenau/umspannwerk:stromkreis')?.seats.find((p) => p?.visible && p.speed > 0.5 && Math.abs(Math.hypot(p.x - STROMKREIS.x, p.z - STROMKREIS.z) - STROMKREIS.r) < 0.25);
  if (!kind || w.power.level[EIGEN]! <= 0.5) return { farbe: -1 };
  // Jede Viertelrunde eine Farbe. Losgelaufen wird in der Mitte eines Viertels, sonst blitzte die erste nur auf.
  const viertel = Math.atan2(kind.z - STROMKREIS.z, kind.x - STROMKREIS.x) / (Math.PI / 2) + 0.5;
  return { farbe: ((Math.floor(viertel) % 4) + 4) % 4 };
}
