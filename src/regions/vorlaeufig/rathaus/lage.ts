import type { XZ } from '../../../core/path.ts';

/** Lagen und Trittflächen, ohne three: Bauwerke, Plan und Aufbau lesen dieselben Zahlen. */
type Spot = { readonly x: number; readonly z: number; readonly ry: number };
export const HALL = { x: 270, z: 130 } as const;
export const LAKE = { x: 290, z: 205 } as const;
export const VISE = { x: 345, z: 200 } as const;
/** Nullpunkt des Anlegers; das Land endet bei x = 195 */
export const PIER = { x: 198, z: 160 } as const;
export const SAND: Spot = { x: 206, z: 163.8, ry: 0.2 };
export const STAGE: Spot = { x: HALL.x - 8.6, z: HALL.z + 9.4, ry: 0.75 };
export const STAND: Spot = { x: HALL.x + 9, z: HALL.z + 9.2, ry: -0.95 };

/** Lokaler Punkt eines gedrehten Bauwerks in Tischkoordinaten */
export const from = (s: Spot, x: number, z: number): XZ => [s.x + x * Math.cos(s.ry) + z * Math.sin(s.ry), s.z - x * Math.sin(s.ry) + z * Math.cos(s.ry)];

/** Trittfläche im Portal, lokal: vorn fünf Stufen bis `front`, hinten zwei bis `back` */
export const PORTAL = { y: 1, front: 3.1, back: -1.93 } as const;
export function portalFloor(z: number): number {
  if (z > 1.42) return 1 - 0.2 * Math.min(4, Math.ceil((z - 1.42) / 0.42));
  return z > -1.18 ? PORTAL.y : z > -1.55 ? 0.62 : 0.31;
}

/** Fähranleger, lokal: Höhe des Landkopfs, Anfang und Ende des Lineals, Ausdehnung des Floßes, Höhenunterschied bis zu dessen Deck */
export const STEG = { deck: 0.14, head: -3, foot: -15.4, float: [-23.4, -15.2], drop: 5.4 } as const;
export function pierFloor(x: number): number {
  const { deck, head, foot, drop } = STEG;
  return x >= head ? deck : x <= foot ? -drop : deck + 0.12 - ((deck + drop) * (head - x)) / (head - foot);
}
