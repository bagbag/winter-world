/** Wo im Glutwinkel was steht. Reine Zahlen: Pläne und Aufbau lesen beide hier. */
import type { Place, Sign } from '../../contract.ts';
import type { XZ } from '../../core/path.ts';
import type { Block } from '../contract.ts';

/** Fuß eines Bauwerks. `y` ist die Höhe seiner ebenen Baufläche, `pads` in world/table/ways.ts. */
export type Lage = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number };

/** Mitte des Ofens. Etwas nordöstlich des Entwurfs (300, −165), damit der Halt am Großen Ring frei bleibt. */
export const OFEN: Lage = { x: 308, y: 0, z: -178, ry: -0.35 };
/** Mitte der Werkssiedlung */
export const SIEDLUNG: Lage = { x: 351, y: 0, z: -148, ry: 0 };
export const TURM: Lage = { x: 345, y: 0.6, z: -200, ry: OFEN.ry };
export const BLAESEREI: Lage = { x: 268, y: 0, z: -152.5, ry: 0 };
/** Das Ende ohne Guckkugel zeigt zur Bläserei. */
export const ALLEE: Lage = { x: 247.5, y: 0, z: -153, ry: -Math.PI / 2 };
export const KARTON: Lage = { x: 320, y: 0, z: -120, ry: 0 };

type Turned = Pick<Lage, 'x' | 'z' | 'ry'>;
/** Punkt eines Bauwerks → Tisch */
export const toTable = (o: Turned, x: number, z: number): XZ => [o.x + x * Math.cos(o.ry) + z * Math.sin(o.ry), o.z - x * Math.sin(o.ry) + z * Math.cos(o.ry)];
/** Tisch → Punkt eines Bauwerks */
export const toLocal = (o: Turned, x: number, z: number): XZ => [(x - o.x) * Math.cos(o.ry) - (z - o.z) * Math.sin(o.ry), (x - o.x) * Math.sin(o.ry) + (z - o.z) * Math.cos(o.ry)];
/** Rechteck eines Bauwerks → Tisch, `turn` dreht es zusätzlich um seine Mitte */
export const rectAt = (o: Turned, x: number, z: number, w: number, d: number, turn = 0) => {
  const [a, b] = toTable(o, x, z);
  return { x: a, z: b, ry: o.ry + turn, w, d };
};
export const blockAt = (o: Turned, x: number, z: number, w: number, d: number, top: number, turn = 0, solid = true): Block => ({ ...rectAt(o, x, z, w, d, turn), top, solid });

/** Ort im Glutwinkel; `height` ist die Bildhöhe beim Hinreisen. */
export const ort = (id: string, name: string, text: string, sign: Sign, [x, z]: XZ, y: number, rank: 1 | 2 | 3, height: number, yaw = 0): Place =>
  ({ id: `ort:${id}`, region: 'region:glutwinkel', name, text, sign, at: { x, y, z }, framing: { yaw, pitch: 0.42, height }, rank });
