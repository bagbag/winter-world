/** Maße des Ortes in Tischkoordinaten. Eis und Bauten lesen dieselben. */

/** Eisloch und Hocker: unverändert, hier sitzt Ansgar in der Simulation (60,6 / 38,6, Blick 0,7). */
export const HOLE = { x: 61.6, z: 39.5 } as const;
export const HOLE_R = 0.6;
export const STOOL = { x: 60.6, z: 38.6, face: 0.7 } as const;
/** Schnürbank, westlich der Wege zum Einstieg */
export const BENCH = { x: 79.3, z: 14.7, ry: -0.05 } as const;
/** Lage der beiden Bauten am Nordufer; die Lichterkette hängt sich an ihre Traufen */
export const HUT = { x: 88.7, z: 16.6, ry: 0.03 } as const;
export const PAVILION = { x: 96.4, z: 19.5, ry: -0.5 } as const;
/** Spielfeld der Kinder in der Ostbucht, außerhalb aller Läuferbahnen */
export const RINK = { x: 96.6, z: 33.6, w: 4.2, d: 8.4 } as const;
