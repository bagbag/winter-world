import { RUIN, heightAt } from '../../../world/layout.ts';

/** Rahmen von Palas und Hof: Ursprung auf der Hügelkuppe, um `DREHUNG` gedreht */
export const DREHUNG = 0.4, HOEHE = heightAt(RUIN.x, RUIN.z);
const C = Math.cos(DREHUNG), S = Math.sin(DREHUNG);
export const tisch = (x: number, z: number): readonly [x: number, z: number] => [RUIN.x + x * C + z * S, RUIN.z - x * S + z * C];
export const rahmen = (x: number, z: number): readonly [x: number, z: number] => [(x - RUIN.x) * C - (z - RUIN.z) * S, (x - RUIN.x) * S + (z - RUIN.z) * C];
/** Geländehöhe im Rahmen, 0 auf der Kuppe */
export const boden = (x: number, z: number): number => heightAt(...tisch(x, z)) - HOEHE;
