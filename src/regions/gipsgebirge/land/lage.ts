import type { XZ } from '../../../core/path.ts';

/** Ebene von Halt, Schalter und Steckdose */
export const BODEN = 8;
/** Salzlampe auf dem Gipfel über dem Stollen. Der Gipfel darunter ist auf 40 eingeebnet (`pads` in world/table/ways.ts), knapp über der Unterkante des Holzfußes. */
export const LAMPE = { x: 86, y: 42.9, z: -205, fuss: 7.8 } as const;
/** Steckdose in der Gipswand hinter dem Tunnel und Schnurschalter auf der Stufe davor */
export const DOSE = { x: 84, z: -169.8, w: 11.4 } as const, SCHALTER = { x: 71, y: 8.5, z: -162, w: 8, d: 3.4, h: 1.7 } as const;
/** Bahnsteig auf der Dorfseite, östlich neben der Verladung. Das Gleis liegt bei −z. */
export const STEIG = { x0: 62.6, x1: 75, z0: -148.35, z1: -145, y: 0.6, treppe: 63.7 } as const;
export const steigFloor = (z: number): number => BODEN + (z <= STEIG.z1 ? STEIG.y : z < STEIG.z1 + 0.45 ? 0.4 : 0.2);
export const BANK = { x: 71, z: -145.95, w: 3.9, d: 0.7, h: 0.45 } as const;

/** Bergwege mit höchstens gut 40 % Steigung, aus dem Gelände gerechnet: Sie kehren, statt gerade hinaufzugehen. */
export const TALWEG: readonly XZ[] = [[52, -158], [57, -170], [55, -173], [57, -176], [57, -182]];
export const LAMPENWEG: readonly XZ[] = [[57, -182], [59, -188], [62, -190], [61, -196], [63, -194], [64, -199], [66, -200], [68, -197], [68, -194], [73, -192], [72, -195], [75, -195], [82, -191], [80, -194], [82, -192], [86, -196]];
export const AMTSWEG: readonly XZ[] = [[57, -182], [56, -181], [56, -184], [53, -183], [53, -185], [49, -181], [49, -183], [46, -179], [44, -182], [46, -184], [44, -183], [47, -189], [43, -186], [46, -191], [41, -198], [42, -200], [36, -200], [33, -199], [31.6, -195.6], [27, -192.8], [23.4, -194]];
/** Von der Lampe über den Grat zum Drahtfenster. Unten herum läge das Gleis im Weg. */
export const GRATWEG: readonly XZ[] = [[86, -196], [94.3, -197.3], [95, -195], [97, -193], [93, -194], [95, -191], [98, -190], [106, -194], [110, -193], [111, -190], [118, -195], [124, -187], [125, -181], [131, -171], [140, -163], [146, -160]];

/** Wegleuchten: kleine Salzlampen auf Pfosten. Drei weitere stehen am Bahnsteig. */
export const LEUCHTEN: readonly XZ[] = [[58.8, -172.4], [59.4, -184.6], [48, -186.6], [88.6, -193.6], [109, -195.6], [148.6, -160.85]];
export const STEIGLEUCHTEN: readonly number[] = [62.74, 74.75];
/** Kabel vom Schalter den Berg hinauf, um die Wege herum, so weit es geht */
export const KABEL_BERG: readonly XZ[] = [[67, -162], [64.4, -162.8], [63, -166], [64, -172], [66.6, -179], [70.4, -186.5], [76, -190], [78.4, -197], [79.6, -203.5]];
export const KABEL_TAL: readonly XZ[] = [[75, -162], [78.4, -161.2], [82, -162.8], [85.4, -161.6], [87.4, -163.4], [87, -166]];
