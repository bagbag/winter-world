import type { Stand } from '../ort.ts';

/* Maße ohne three, gemeinsam für Plan, Tagesläufe und Modelle. System der Weide: +z zeigt nach vorn zum Gleis. */

/** Mitte der Weide. Die Höhe ist die der Baufläche in world/table/ways.ts. */
export const WEIDE: Stand = { x: -194, y: 1.5, z: -164.5, ry: 0 };
/** Seitenlänge eines Buchstabens: Größer als ein Mensch, damit man sie von weitem lesen kann. */
export const GROSS = 1.9;
/** Setzkasten als Stall: Fächer von links nach rechts, das letzte gehört dem Ausrufezeichen. */
export const STALL = { x0: -9.2, fach: 2.3, zahl: 8, z: -5.4, tief: 2.2, h: 2.7, boden: 0.16 } as const;
export const fachMitte = (i: number): number => STALL.x0 + (i + 0.5) * STALL.fach;
export const STALLENDE = STALL.x0 + STALL.zahl * STALL.fach;
/** Zaun: Vorn läuft er schräg, immer gleich weit vom Ring. */
export const ZAUN = { x0: -12, x1: 10.5, z0: -6.8 } as const;
/** Vorderer Zaun an der Stelle x */
export const vorn = (x: number): number => 18.5 - (x - ZAUN.x0) * 0.378;
export const TOR = { z0: 2.6, z1: 4.4 } as const;
/** Der Hocker des Setzers ist ein Punkt. */
export const PUNKT = { x: -10.7, z: 3.4, r: 0.5, h: 0.42 } as const;
