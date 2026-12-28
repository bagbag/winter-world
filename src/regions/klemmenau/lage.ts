/** Bausteine für Lagen in Klemmenau. Reine Zahlen: Pläne und Aufbau lesen beide hier. */
import type { Place, Sign } from '../../contract.ts';
import type { XZ } from '../../core/path.ts';
import type { Block, HousePlan } from '../contract.ts';

/** Fuß eines Bauwerks in Tischkoordinaten. Die Höhe setzt das Gelände. */
export type Fuß = { readonly x: number; readonly z: number; readonly ry: number };
/** Höhe der Platine, auf der Werk und Siedlung stehen, wie in world/table/height.ts */
export const PLATINE = 1.6;

/** Punkt eines Bauwerks → Tisch */
export const punkt = (o: Fuß, x: number, z: number): XZ => [o.x + x * Math.cos(o.ry) + z * Math.sin(o.ry), o.z - x * Math.sin(o.ry) + z * Math.cos(o.ry)];
/** Rechteck eines Bauwerks → Tisch */
export const rechteck = (o: Fuß, x: number, z: number, w: number, d: number) => {
  const [a, b] = punkt(o, x, z);
  return { x: a, z: b, ry: o.ry, w, d };
};
/** Grundfläche, durch die niemand hindurchgeht. `top` zählt ab dem Boden. */
export const klotz = (o: Fuß, x: number, z: number, w: number, d: number, top: number): Block => ({ ...rechteck(o, x, z, w, d), top, solid: true });

/** Bewohntes Bauwerk, das sein Areal selbst zeichnet. `x` ist die Mitte der Haustür auf der Schauseite. */
export const haus = (key: string, name: string, o: Fuß, x: number, w: number, d: number): HousePlan => {
  const [a, b] = punkt(o, x, 0);
  return { key, name, x: a, z: b, ry: o.ry, w, d, floors: 1, style: 'putz', hue: 0, roof: 0, gable: false, role: 'wohn', shell: 'eigen' };
};

/** Ort in Klemmenau; `height` ist die Bildhöhe beim Hinreisen. */
export const ort = (id: string, name: string, text: string, sign: Sign, [x, z]: XZ, y: number, rank: 1 | 2 | 3, height: number, yaw = 0): Place =>
  ({ id: `ort:${id}`, region: 'region:klemmenau', name, text, sign, at: { x, y, z }, framing: { yaw, pitch: 0.42, height }, rank });
