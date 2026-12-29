/** So hoch über dem Punkt, an dem eine Figur der Größe 1 steht, liegen im Sitzen die Schenkel auf: ein gewöhnlicher Stuhl. */
export const SITZ = 0.3;
/** Höhe einer sitzenden Figur, deren Sitzfläche bei `fläche` liegt. Kinder sitzen gleich hoch, ihre Beine sind nur kürzer. */
export const aufSitz = (fläche: number, size: number): number => fläche - SITZ * size;
