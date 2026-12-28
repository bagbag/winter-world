import type { XZ } from '../../core/path.ts';
import type { Place, Sign } from '../../contract.ts';
import type { HousePlan } from '../contract.ts';

/** Ort in den Wollweiden mit üblichem Blick darauf */
export const place = (id: string, name: string, text: string, sign: Sign, [x, y, z]: readonly [number, number, number], rank: 1 | 2 | 3): Place =>
  ({ id: `ort:${id}`, region: 'region:wollweiden', name, text, sign, at: { x, y, z }, framing: { yaw: 0, pitch: 0.42, height: rank === 1 ? 34 : 20 }, rank });

/** Rechnet Punkte eines Bauwerks auf den Tisch um: Fuß bei x, z, um ry gedreht. */
export const von = (x: number, z: number, ry: number) => (lx: number, lz: number): XZ => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
/** Haus im eigenen Bauwerk: Die Tür liegt im Modell bei `tx`, `tz` und schaut nach +z. `d` ist die Tiefe dahinter. */
export function wohnung(key: string, name: string, [x, z, ry]: readonly [number, number, number], [tx, tz]: XZ, w: number, d: number): HousePlan {
  const [hx, hz] = von(x, z, ry)(tx, tz - 0.3 - d / 2);
  return { key, name, x: hx, z: hz, ry, w, d, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn', shell: 'eigen' };
}
