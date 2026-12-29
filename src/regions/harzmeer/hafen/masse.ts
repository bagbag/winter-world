import type { XZ } from '../../../core/path.ts';
import type { V3 } from '../../model.ts';
import { LIEGT } from '../fahrplan.ts';

/** Kai: Breite entlang x, Tiefe nach −z, Oberkante bei y = 0 im Modell */
export const QUAY = { length: 40, field: 8, depth: 11 } as const;
/** Mitte der Kaikante. Auf −5,4 passt der Kai zum Meeresspiegel −6, zum Grund −7,2 und zum Werkstattboden. */
export const EDGE: V3 = [0, -5.4, 86];
/** Lage auf dem Kai in Tischkoordinaten */
export const onQuay = (x: number, z: number, y = 0): V3 => [EDGE[0] + x, EDGE[1] + y, EDGE[2] + z];

/** Dominotreppe: Tritte und Podest, von x = 0 nach +x steigend */
export const STAIRS = (() => {
  const rise = -EDGE[1], n = Math.round(rise / 0.225), run = 0.36, landing = 1.5, half = Math.floor(n / 2);
  return { rise, n, run, landing, half, step: rise / n, foot: half * run, length: n * run + landing, middle: half * (rise / n) } as const;
})();
/** Gehhöhe über dem Kai: Rampe durch die Mitten der Tritte, x ab dem Fuß der Treppe */
export function stairHeight(x: number): number {
  const { run, step, foot, landing, middle, rise } = STAIRS, slope = (d: number) => (d / run + 0.5) * step;
  return x < foot + landing ? Math.min(middle, slope(Math.max(0, x))) : Math.min(rise, middle + slope(x - foot - landing));
}

export const CRANE = onQuay(-6.4, -2.7);
export const SHED = onQuay(6, -7.4);
/** Der Kai beginnt links bei −20, davor braucht der Fuß der Treppe Platz zum Umdrehen. */
export const STAIR = onQuay(-18.1, -10.1);
/** Laternen auf dem Kai */
export const LANTERNS: readonly V3[] = [onQuay(-15, -2.4), onQuay(1.2, -2.2), onQuay(13.4, -2.4)];
/** Mitte des Imbissfloßes. Seine offene Ecke liegt neben dem rechten Ende des Kais. */
export const RAFT: V3 = [26.9, EDGE[1], 88.5];
export const onRaft = (x: number, z: number): V3 => [RAFT[0] + x, RAFT[1], RAFT[2] + z];
/** Laufbrücke vom Kai auf das Floß, Mitte und Breite. Breit genug, dass zwei darauf plaudern können. */
export const GANGWAY: V3 = [20.25, EDGE[1], 85.1];
export const GANGWAY_WIDTH = 2.1;
/** „Bis hier“ an der Alten Kante, der Wand hinter dem Kai */
export const MARK: V3 = [-4.4, EDGE[1] + 2.5, 74.7];

/* ---------------------------------------------------------------- Leben */
/** Höhe des Drehkranzes, davon zählt der Haken. `GROUNDED`: Die Last setzt gerade auf. */
export const PIVOT_Y = 3.3;
export const GROUNDED = 2.83 - PIVOT_Y;
/** Boden des Führerhauses auf dem Drehkranz, mitgedreht um die Drehachse */
export const CAB: V3 = [-1.05, 0.56, -0.05];
/** Leiter hinten am Kran: wo man unten und oben steht. Oben verschwindet man in der Luke. */
export const LADDER = { foot: [CRANE[0], CRANE[2] - 2.4] as XZ, top: [CRANE[0], CRANE[2] - 1.55] as XZ, height: 2.9 } as const;
/** Hierher fällt der Würfel vom Kran, auf die Kaikante: Er lehnt am Poller, wo niemand geht und die Last nicht aufsetzt. */
export const WURF = onQuay(-10.5, 0, 0.05);
/** Sechs Möwen sitzen auf der Kaikante vor dem Kran. */
export const SITZE: readonly V3[] = [-8.3, -7.5, -6.6, -5.7, -4.9, -4].map((x) => onQuay(x, -0.42, 0.06));
/** Hüpfkästchen aus Kreide, Mitten der fünf Reihen vom Wasser zur Wand */
export const HOPS: readonly XZ[] = [0, 1, 2, 3, 4].map((i) => [-13.2, EDGE[2] - 3.4 - i * 0.7]);
/** „Zur halben Nuss“: Haus der Fährfrau an der Alten Kante */
export const NUT_HOUSE = onQuay(-1.3, -9.4);
/** Liegeplatz der Nussschale am Kai, Bug nach +x */
export const BERTH: V3 = [LIEGT.hafen[0], -6, LIEGT.hafen[1]];
export const PLANK = { x: BERTH[0] + 0.1, z0: 85.75, z1: 87.05 } as const;
/** Bank der Wartenden und Brett für die Mittagspause, Sitzhöhe 0,5 */
export const WAITING = onQuay(-16.4, -3.8);
export const BREAK_BOARD = onQuay(-6.6, -7.7);
export const FUSE_BOX = onQuay(8.2, -4.94, 0.95);
/** Dose des Imbisses, darin das Podest hinter der Theke und davor die Stufe für Gäste */
export const TIN = onRaft(-0.4, -1.7);
export const PODIUM = { w: 3.6, d: 0.75, z: 0.66, top: 0.6 } as const;
export const STEP = { w: 3.5, d: 0.6, z: 2.12, top: 0.3 } as const;
/** Gästetische: Mitte und Drehung. Rechts sitzt Poller. */
export const TABLES = { left: { at: onRaft(-4, 2), ry: 0.8 }, right: { at: onRaft(4.1, 2.2), ry: 1.4 } } as const;
export const STOOL = { r: 1.32, from: 0.5, seat: 0.54 } as const;
/** Mitten der drei Hocker eines Tisches */
export const stools = ({ at, ry }: { readonly at: V3; readonly ry: number }): XZ[] => [0, 1, 2].map((i) => {
  const a = STOOL.from + (i / 3) * Math.PI * 2 + ry;
  return [at[0] + Math.sin(a) * STOOL.r, at[2] + Math.cos(a) * STOOL.r];
});
