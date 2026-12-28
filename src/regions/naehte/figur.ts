import type { Folk } from '../../view/folk/folk.ts';
/** Leute an den Nähten. Sie gehören nur zum Bild und haben keinen Tageslauf. */
export const figur = (name: string, coat: number, hat: number, size = 1, hold = ''): Folk => ({ x: 0, y: 0, z: 0, heading: 0, phase: 0, size, coat, hat, pose: 'steh', hold, carry: false, alpha: 1, name, ...(size < 0.8 ? { kind: 'kind' } : {}) });
