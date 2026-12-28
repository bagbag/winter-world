import { smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import { ZWINGE } from '../kalender.ts';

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

/** Ehrentribüne, lokal: drei Ränge zu sechs Hockern, Blick nach +z; Höhe ist die Sitzfläche. Der letzte Hocker oben rechts bleibt Gästen von auswärts. */
export const TRIBUENE = { step: 0.5, stool: 0.42 } as const;
export const SITZE: readonly (readonly [x: number, y: number, z: number])[] = [0, 1, 2].flatMap((r) =>
  [0, 1, 2, 3, 4, 5].map((c) => [-2.7 + c * 1.02 + (c > 2 ? 0.3 : 0), r * TRIBUENE.step + TRIBUENE.stool + (r ? 0.02 : 0), 0.9 - r * 1.15] as const));

/** Bett der Bürgermeisterin, lokal zum Rathaus. Ihr Haus im Sinn der Simulation: Wer schläft, liegt hier. */
export const BETT = { x: 6.05, z: -1.85, w: 1.4, d: 2.7 } as const;
/** Fingerhut an der Zwinge, lokal, und seine Fahrt: 0 unten … 1 auf Höhe der Plattform */
export const FINGERHUT = { x: -2.4, z: 3.55, hub: 14.8, boden: 0.18 } as const;
export const aufzug = (hour: number): number => smooth(ZWINGE.auf[0], ZWINGE.auf[1], hour) - smooth(ZWINGE.ab[0], ZWINGE.ab[1], hour);
/** Hier hängt die Zugschnur vom Griff der Zwinge herab, lokal. */
export const SCHNUR = { x: 2.5, z: 5.15 } as const;
