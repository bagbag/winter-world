import { QUARTERS, TOWN_X, TOWN_Z, houseOf } from '../../../world/layout.ts';

const h = houseOf('club');
/** Mitte des Hauses am Boden. Der Raum schaut nach Südosten, weg von der Haustür: Von dort sieht der Betrachter hinein. */
export const ORT = { x: h.x, y: h.y, z: h.z, ry: h.ry + Math.PI } as const;
/** Stromviertel des Klubs. Was im Raum selbst leuchtet statt mit dessen Lampen, nennt es als `q`: die Miniatur etwa brennt auch nach Feierabend. */
export const STROM = QUARTERS.indexOf('Ostufer');
/** Alles lokal über dem Erdboden: Dielen, Oberkante der Mauerkrone */
export const BODEN = 2.85, KRONE = 4.59;
/** Halbe lichte Weite des Raums, halbe Außenmaße des Hauses */
export const INNEN = { x: h.w / 2 - 0.235, z: h.d / 2 - 0.235 } as const, AUSSEN = { x: h.w / 2, z: h.d / 2 } as const;
/** Die Anlage: Maßstab, Mitte und Oberkante der Platte */
export const K = 4.1 / (TOWN_X * 2);
export const TISCH = { z: 0.25, y: BODEN + 0.72, w: 4.1, d: TOWN_Z * 2 * K } as const;
/** Punkt des Klubs in Tischkoordinaten */
export const hinaus = (x: number, z: number): { x: number; z: number } => {
  const c = Math.cos(ORT.ry), s = Math.sin(ORT.ry);
  return { x: ORT.x + x * c + z * s, z: ORT.z - x * s + z * c };
};
