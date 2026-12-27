import type { Place, Sign } from '../../contract.ts';
import type { V3 } from '../model.ts';

/** Ort im Streichholzwald mit üblichem Blick darauf */
export const ort = (id: string, name: string, text: string, sign: Sign, [x, y, z]: V3, rank: 1 | 2 | 3, height = rank === 1 ? 34 : 20): Place =>
  ({ id: `ort:${id}`, region: 'region:streichholzwald', name, text, sign, at: { x, y, z }, framing: { yaw: 0, pitch: 0.42, height }, rank });
