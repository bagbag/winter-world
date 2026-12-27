import type { Place, Sign } from '../../contract.ts';

/** Ort in Vorläufig mit üblichem Blick darauf */
export const place = (id: string, name: string, text: string, sign: Sign, [x, y, z]: readonly [number, number, number], rank: 1 | 2 | 3, yaw = 0): Place =>
  ({ id: `ort:${id}`, region: 'region:vorlaeufig', name, text, sign, at: { x, y, z }, framing: { yaw, pitch: 0.42, height: rank === 1 ? 34 : 20 }, rank });
