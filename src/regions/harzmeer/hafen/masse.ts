import type { V3 } from '../../model.ts';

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
/** Laufbrücke vom Kai auf das Floß, Mitte */
export const GANGWAY: V3 = [20.25, EDGE[1], 85.25];
/** „Bis hier“ an der Alten Kante, der Wand hinter dem Kai */
export const MARK: V3 = [-4.4, EDGE[1] + 2.5, 75.01];
