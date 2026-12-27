/** Maße, die Plan und Modelle teilen. Ohne three. */

/** Nadelbrücke: quer über den Bach, `y` ist die Uferhöhe, `half` die halbe Länge des Gehwegs, `foot` der Punkt, an dem man vom Kissen auf die Wiese tritt */
export const BRÜCKE = { x: -200, z: 178.4, ry: -1.63, y: 2, half: 6.6, foot: 8.9 } as const;
/** Gehfläche der Nadelbrücke: hängt zwischen den Nadeln leicht durch */
export const walkY = (x: number): number => 0.62 - 0.2 * (1 - (x / BRÜCKE.half) ** 2);
/** Höhe eines Fußgängers: Gehfläche, Nadelkissen, dann hinunter zur Wiese */
export const stepY = (x: number): number => (Math.abs(x) < BRÜCKE.half ? walkY(x) : 0.62 * Math.min(1, Math.max(0, BRÜCKE.foot - Math.abs(x)) / 0.9));

/** Mehlsteg: +z des Modells zeigt nach Osten aufs Meer, sein Fuß liegt auf dem Wasserspiegel. */
export const STEG = { x: -133, z: 140, ry: Math.PI / 2, y: -6 } as const;
/** Oberkante an Land und auf dem Steg, dazu die Ränder des Stegs im Modell */
export const LAND = 6, DECK = 1.35, X0 = -1.75, X1 = 2.45, Z1 = 15.4;
