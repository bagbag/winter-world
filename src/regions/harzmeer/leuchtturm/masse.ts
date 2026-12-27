import type { V3 } from '../../model.ts';

/** Fuß des Turms auf der Insel. Zwei Einheiten rechts ihrer Mitte, damit auch das Wärterhaus auf ebenem Sand steht. */
export const TOWER: V3 = [124, -4.8, 196];
/** Wärterhaus links am Turm, ein wenig zu ihm gedreht */
export const HUT = { at: [TOWER[0] - 7.1, TOWER[1], TOWER[2] + 0.2] as V3, ry: 0.16 } as const;
