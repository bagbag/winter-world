import type { Place, Sign } from '../../contract.ts';

/** Ort im Harzmeer mit üblichem Blick darauf */
export const place = (id: string, name: string, text: string, sign: Sign, [x, y, z]: readonly [number, number, number], rank: 1 | 2 | 3, height: number, yaw = 0): Place =>
  ({ id: `ort:${id}`, region: 'region:harzmeer', name, text, sign, at: { x, y, z }, framing: { yaw, pitch: 0.36, height }, rank });
