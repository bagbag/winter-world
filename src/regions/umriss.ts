import type { Framing, Place } from '../contract.ts';

type Spanne = readonly [von: number, bis: number];
/**
 * Ein Ort samt den Rändern seiner Hauptsache in Tischkoordinaten: links und rechts, Fuß und Spitze, hinten und vorn.
 * `wunsch` nennt nur, was am Blick anders sein soll als bei den übrigen Orten der Gegend. `hochkant`: links und rechts auf dem Handy, wenn das Ganze dafür zu breit ist.
 */
export const ganz = (p: Place, [x0, x1]: Spanne, [y0, y1]: Spanne, [z0, z1]: Spanne, wunsch: Partial<Framing> = {}, hochkant?: Spanne): Place =>
  ({ ...p, framing: { ...p.framing, ...wunsch }, umriss: { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: 0, w: x1 - x0, d: z1 - z0, y0, y1, ...(hochkant && { hochkant: { x: (hochkant[0] + hochkant[1]) / 2, w: hochkant[1] - hochkant[0] } }) } });
