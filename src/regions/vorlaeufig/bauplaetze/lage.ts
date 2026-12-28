/** Lagen ohne three: Bauwerke, Plan und Aufbau lesen dieselben Zahlen. */
export type Lage = { readonly x: number; readonly z: number; readonly ry: number };
/** Mitte der Allee. Die Ringbahn läuft bei z = 150, Haus 7 und 8 liegen dazwischen. Alles hier hängt an diesen Zahlen. */
export const ACHSE = 172, MITTE = 292;
/** Haus 1 bis 6 südlich der Allee, 7 und 8 nördlich, die Pforte immer zur Straße */
export const HAEUSER: readonly Lage[] = Array.from({ length: 8 }, (_, i) =>
  i < 6 ? { x: 254 + i * 14.8, z: ACHSE + 12, ry: Math.PI } : { x: 313.5 + (i - 6) * 14.8, z: ACHSE - 12, ry: 0 });

/** Bauhof: Bauwagen und Leimtopf */
export const WAGEN: Lage = { x: 236.5, z: ACHSE + 11, ry: 0.12 }, LEIM: Lage = { x: 238, z: ACHSE + 24.5, ry: 0.3 };
/** Haustür des Bauwagens, lokal, und ihre Treppe */
export const WAGENTUER = 1.7;
/** Tritt am Leimtopf, lokal: Mitte und Höhe jeder Stufe, die oberste zuerst */
export const TRITT: readonly (readonly [z: number, y: number])[] = [[-2.15, 2.2], [-2.68, 1.65], [-3.03, 1.1], [-3.38, 0.55]];
export const TISCH: Lage = { x: 301.2, z: ACHSE - 8.5, ry: -0.1 };
/** Maßband auf dem nördlichen Gehweg: von wo bis wo es liegt */
export const MASSBAND = { x0: MITTE + 17.6, x1: MITTE + 34.6, z: ACHSE - 5 } as const;
