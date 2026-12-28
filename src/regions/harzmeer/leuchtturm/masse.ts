import type { XZ } from '../../../core/path.ts';
import type { V3 } from '../../model.ts';

/** Fuß des Turms auf der Insel. Zwei Einheiten rechts ihrer Mitte, damit auch das Wärterhaus auf ebenem Sand steht. */
export const TOWER: V3 = [124, -4.8, 196];
/** Wärterhaus links am Turm, ein wenig zu ihm gedreht */
export const HUT = { at: [TOWER[0] - 7.1, TOWER[1], TOWER[2] + 0.2] as V3, ry: 0.16 } as const;

/** Boden der Galerie über dem Fuß des Turms */
export const GALLERY_Y = 14.15;
/** Quasts Plätze auf der Galerie, von der Turmachse aus. Bis 1,9 dreht sich der Löffelstiel, bei 3,1 steht das Geländer. */
export const HATCH: XZ = [-1.95, -1.1];
export const SCOPE = { at: [1.44, 2.32] as XZ, ry: 0.5 } as const;
export const STOOL: XZ = [-1.38, 2.32];
export const HOIST_POST: XZ = [2.75, 0];
/** Nebelhorn rechts vor dem Turm, von der Turmachse aus */
export const HORN: XZ = [2.9, 4.9];
/** Wo die Möwen sitzen, solange es still ist, von der Turmachse aus */
export const MÖWEN: readonly XZ[] = [[-2.6, 6.9], [4.7, 6.9], [5.9, 3.6], [-1.5, 8.6], [2.6, 8.8]];
/** Haustür des Wärterhauses, vom Haus aus */
export const HUT_DOOR: XZ = [-0.75, 1.5];
/** Punkt am Wärterhaus in Tischkoordinaten */
export const atHut = (x: number, z: number): XZ => [HUT.at[0] + x * Math.cos(HUT.ry) + z * Math.sin(HUT.ry), HUT.at[2] - x * Math.sin(HUT.ry) + z * Math.cos(HUT.ry)];
