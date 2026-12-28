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
/** Tritt vor den Warmleitungen mit den Decken, lokal zur Leitung */
export const TRITT = { x: 0.1, y: 0.5, z: 1.2 } as const;
export const TURM: Lage = { x: 345, y: 0.6, z: -200, ry: OFEN.ry };
export const BLAESEREI: Lage = { x: 268, y: 0, z: -152.5, ry: 0 };
/** Das Ende ohne Guckkugel zeigt zur Bläserei. */
export const ALLEE: Lage = { x: 247.5, y: 0, z: -153, ry: -Math.PI / 2 };
export const KARTON: Lage = { x: 320, y: 0, z: -120, ry: 0 };

/** Wohnhäuser: Fuß und Grundfläche, wie der Plan sie meldet und das Modell sie ausfüllt. Tür nach +z. */
export type Haus = Lage & { readonly w: number; readonly d: number };
export const KACHELHAUS: Haus = { x: 347, y: 0, z: -156.4, ry: 0, w: 4.6, d: 4.6 };
export const SCHACHTEL: Haus = { x: 253, y: 0, z: -163, ry: 0, w: 5.2, d: 4 };
export const SECHSERPACK: Haus = { x: 330, y: 0, z: -117.8, ry: 0, w: 4.2, d: 3 };
/** Sicherungskasten am Weg zur Schmiede */
export const SICHERUNG: Lage = { x: 286.4, y: 0, z: -152.2, ry: 0 };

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

/** Bauwerk, das nach dem Ofen ausgerichtet ist */
const amOfen = (x: number, z: number, turn: number): Lage => { const [a, b] = toTable(OFEN, x, z); return { x: a, y: OFEN.y, z: b, ry: OFEN.ry + turn }; };
export const SCHMIEDE = amOfen(-21.5, 17, 0.5), ASCHE = amOfen(-9.5, 22.8, 0.35);
const BELLOWS = -1.62;
/** Die Düse zeigt auf die Mitte des Ofens. */
export const BALG = amOfen(22.4 * Math.sin(BELLOWS), 22.4 * Math.cos(BELLOWS), Math.atan2(Math.cos(BELLOWS), -Math.sin(BELLOWS)));

/** Ort im Glutwinkel; `height` ist die Bildhöhe beim Hinreisen. */
export const ort = (id: string, name: string, text: string, sign: Sign, [x, z]: XZ, y: number, rank: 1 | 2 | 3, height: number, yaw = 0): Place =>
  ({ id: `ort:${id}`, region: 'region:glutwinkel', name, text, sign, at: { x, y, z }, framing: { yaw, pitch: 0.42, height }, rank });
