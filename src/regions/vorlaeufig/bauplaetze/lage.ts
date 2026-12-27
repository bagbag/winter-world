/** Lagen ohne three: Bauwerke, Plan und Aufbau lesen dieselben Zahlen. */
export type Lage = { readonly x: number; readonly z: number; readonly ry: number };
/** Mitte der Allee. Die Ringbahn läuft bei z = 150, Haus 7 und 8 liegen dazwischen. Alles hier hängt an diesen Zahlen. */
export const ACHSE = 172, MITTE = 292;
/** Haus 1 bis 6 südlich der Allee, 7 und 8 nördlich, die Pforte immer zur Straße */
export const HAEUSER: readonly Lage[] = Array.from({ length: 8 }, (_, i) =>
  i < 6 ? { x: 254 + i * 14.8, z: ACHSE + 12, ry: Math.PI } : { x: 313.5 + (i - 6) * 14.8, z: ACHSE - 12, ry: 0 });
