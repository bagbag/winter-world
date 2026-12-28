import { clamp, smooth } from '../core/math.ts';

/* Bewegungen, die Haltung und Regie gemeinsam kennen müssen: Sonst hinge in der Luft, was jemand dabei im Arm hält. */

/** Ruhiger Atem eines großen Schläfers: langsam ein, länger aus. −1 … 1. Wer sich an ihn lehnt, geht im selben Takt mit. */
export const atem = (t: number): number => { const p = (t / 7.5) % 1; return p < 0.42 ? -Math.cos((p / 0.42) * Math.PI) : Math.cos(((p - 0.42) / 0.58) * Math.PI); };
/** Verbeugung, 0 … 1: hinunter, unten ein Augenblick Andacht, wieder hoch */
export const verneigung = (seit: number): number => smooth(0.3, 1.3, seit) * (1 - smooth(2.4, 3.4, clamp(seit, 0, 9)));
/** So weit kippt der Oberkörper dabei um die Hüfte, im Bogenmaß */
export const VERNEIGT = 0.62;
