import type { XZ } from '../../../core/path.ts';
import { clamp, lerp, smooth } from '../../../core/math.ts';
import { LAKE } from './lage.ts';

/**
 * Der Stiefel im Leimsee, und fünf ziehen am Seil. Mit jedem Ruck kippt er ein Stück weiter, ein Leimfaden nach dem anderen reißt, bald steht er
 * nur noch auf der Zehenspitze. Dann reißt das Seil am Knoten, alle plumpsen hin, der Stiefel überlegt kurz und lässt sich zurückfallen.
 * Alles hier folgt aus der Sekunde des Ablaufs, ohne three.
 */
/** Stelle des Stiefels, zum See gerechnet. Die Spitze zeigt nach +z seiner Drehung. */
export const STIEFEL = { x: 2.6, z: -1.2, ry: 0.75 } as const;
export const FUSS: XZ = [LAKE.x + STIEFEL.x, LAKE.z + STIEFEL.z];
/** So liegt er in Ruhe: Der Absatz sank zuerst. */
export const RUHE = -0.17;
/** Unterkante der Zehenspitze, um die er kippt: Höhe und Abstand von `FUSS` in Zugrichtung */
export const SPITZE = { y: -0.1, z: 4.99 } as const;
/** Knoten vorn am Schaft, von der Spitze aus gemessen: Das Seil liegt als Schlinge um den Stiefel (`SCHLINGE` in leimsee.ts). */
const SCHLAUFE = { y: 8, z: -3.2 } as const;
const [DX, DZ] = [Math.sin(STIEFEL.ry), Math.cos(STIEFEL.ry)];
/** Punkt in Zugrichtung, `quer` nach rechts vom Seil aus gesehen, wenn man zum Stiefel schaut */
export const am = (d: number, quer = 0): XZ => [FUSS[0] + DX * d - DZ * quer, FUSS[1] + DZ * d + DX * quer];
/** Wer zieht, schaut zum Stiefel. */
export const ZUM_STIEFEL = STIEFEL.ry + Math.PI;

/* ------------------------------------------------------------- Ablauf */
/** Rucke: Sekunde, wie weit er dabei kippt (rad) und wo er danach hängen bleibt */
const RUCKE = [[4, 0.07, 0.03], [9.5, 0.14, 0.1], [15, 0.21, 0.17], [20.5, 0.3, 0.27], [26, 0.38, 0.35], [31.5, 0.46, 0.44], [37, 0.54, 0.52]] as const;
const LETZTER = 42.5, KIPPT = 0.585, HOFFT = 0.66;
/** Das Seil reißt ab; der Stiefel liegt wieder; alle stehen wieder an ihrem Platz und das Seil fliegt; es hält */
export const RISS = 48, PLATSCH = 51.6, WURF = 65, HÄLT = 66.6, DAUER = 70;
export const ruckt = (t: number): number => { const r = RUCKE.find(([s]) => t >= s && t < s + 1.4); return r ? smooth(0, 0.3, t - r[0]) * (1 - smooth(1.1, 1.4, t - r[0])) : t >= LETZTER && t < RISS ? 1 : 0; };
/** Wie weit der Stiefel gekippt ist, in rad */
export function kippt(t: number): number {
  if (t >= PLATSCH) return Math.max(0, 0.05 * Math.exp(-3 * (t - PLATSCH)) * Math.sin(9 * (t - PLATSCH)));
  if (t >= RISS) return t < RISS + 2 ? lerp(KIPPT, HOFFT, smooth(0, 1.6, t - RISS)) : HOFFT * (1 - clamp((t - RISS - 2) / (PLATSCH - RISS - 2)) ** 2.4);
  if (t >= LETZTER) return lerp(0.52, KIPPT, smooth(LETZTER, RISS - 1, t));
  let k = 0;
  for (const [s, hoch, bleibt] of RUCKE) k = t < s ? k : t < s + 1.3 ? lerp(k, hoch, smooth(s, s + 1.3, t)) : lerp(hoch, bleibt, smooth(s + 1.4, s + 2.2, t));
  return k;
}
/** Knoten am Stiefel, der um `k` gekippt ist: Abstand in Zugrichtung und Höhe */
export function schlaufe(k: number): { readonly d: number; readonly y: number } {
  const w = RUHE + k, s = Math.sin(w), c = Math.cos(w);
  return { d: SPITZE.z + SCHLAUFE.y * s + SCHLAUFE.z * c, y: SPITZE.y + SCHLAUFE.y * c - SCHLAUFE.z * s };
}

/* --------------------------------------------------------------- Leute */
/** Erst die Großen, hinten die Kinder */
export const ZIEHER = [1, 1.02, 0.98, 0.8, 0.78] as const;
const VORN = 12.9, ABSTAND = 1.2;
export const griffhöhe = (i: number): number => 0.72 * ZIEHER[i]!;
const LANG = Math.hypot(VORN - schlaufe(0).d, schlaufe(0).y - griffhöhe(0));
/** So weit sind sie zurückgewichen. Das Seil ist straff und wird nicht länger. */
export function zurück(t: number): number {
  const bis = (k: number): number => { const { d, y } = schlaufe(k); return Math.sqrt(LANG ** 2 - (y - griffhöhe(0)) ** 2) + d - VORN; };
  // Im Fallen rutschen sie noch ein Stück.
  return t < RISS ? bis(kippt(t)) : lerp(bis(KIPPT) + 0.5 * smooth(0, 0.4, t - RISS), 0, smooth(58.5, 63.5, t));
}
export const platz = (i: number, t: number): number => VORN + i * ABSTAND + zurück(t);
/** Abwechselnd links und rechts vom Seil */
export const seite = (i: number): number => (i % 2 ? 0.2 : -0.2);
/** Wer das Kommando gibt, steht daneben und geht mit. */
export const kommando = (t: number): XZ => am(VORN + 1.6 + zurück(t), -2.3);
/** Die Zieher halten das Seil. */
export const hält = (t: number): boolean => t < RISS || t >= WURF - 1;
export function tut(t: number): string {
  if (t < RISS) return ruckt(t) > 0.1 ? 'zieh' : 'steh';
  if (t < RISS + 4.4) return 'hinfall';
  if (t < 55.4) return 'verdutzt';
  if (t < 58.5) return 'lach';
  return t < 63.5 ? 'geh' : 'steh';
}
/** Der Weg heim, vorn um den See und hinter die Leimflasche */
export const HEIM: readonly XZ[] = [[300, 217], [290, 217.4], [275, 214], [265.4, 209.4], [264.6, 203], [270.5, 202.2]];

/* ---------------------------------------------------------------- Leim */
/** Fäden zwischen Leim und Sohle: Stelle an der Sohle (von `FUSS` aus) und ab welcher Neigung er reißt. Der letzte reißt nie. */
export const FÄDEN: readonly (readonly [x: number, z: number, reißt: number])[] = [[1.4, 1.9, 0.36], [-1.4, 1.7, 0.4], [1.35, 0.4, 0.45], [-1.35, 0.2, 0.5], [1, -1.1, 0.53], [-1, -1.2, 0.56], [0, -1.6, Infinity]];
/** Oberfläche des Leims unter dem Stiefel */
export const LEIMSPIEGEL = 0.28;
/** Punkt der Sohle nach dem Kippen: Höhe und Abstand in Zugrichtung */
export function sohle(z: number, k: number): { readonly d: number; readonly y: number } {
  const w = RUHE + k, dz = z - 5;
  return { d: SPITZE.z + dz * Math.cos(w), y: SPITZE.y - dz * Math.sin(w) };
}
