import { heightAt } from '../../../world/layout.ts';
import { HALS, HÜGEL, punkt } from './lage.ts';

/** Die Wolle des Hügels als reine Rechnung: Das Bild zeichnet sie, und wer darauf herumhüpft, findet hier seinen Boden. */
type V3 = readonly [number, number, number];
const TAU = Math.PI * 2;
/** Locken: gleichmäßig verteilte Buckel auf der Kugel */
const LOCKEN = Array.from({ length: 110 }, (_, i): V3 => { const y = 1 - (2 * (i + 0.5)) / 110, r = Math.sqrt(1 - y * y), a = i * 2.39996 + Math.sin(i * 5.3) * 0.16; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
const WEIT = 0.3;
export const buckel = (x: number, y: number, z: number): number => {
  let d = 9;
  for (const [a, b, c] of LOCKEN) d = Math.min(d, (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2);
  return Math.sqrt(Math.max(0, 1 - d / (WEIT * WEIT)));
};
const { rx, ry_: hoch, rz, mitte } = HÜGEL;
/** So weit reicht die Wolle vom Scheitel nach unten, im Bogenmaß: am Hang bis in den Boden. */
export const TIEF = 2.75;
/** Punkt der Oberfläche in Richtung (x, y, z) */
const außen = (x: number, y: number, z: number): V3 => {
  const k = 0.86 + 0.16 * buckel(x, y, z);
  // Hinten breiter als vorn, wie es sich für Sitzfleisch gehört
  return [x * rx * k * (1 - z * 0.12), mitte + y * hoch * k * (1 - z * 0.07), z * rz * k];
};
export const haut = (u: number, v: number): V3 => {
  const a = u * TAU, t = 0.001 + v * TIEF, s = Math.sin(t);
  return außen(Math.sin(a) * s, Math.cos(t), Math.cos(a) * s);
};

/** So steil liegt der Leib am Hang. Der Kopf ruht eben auf der Kuppe. */
const [hx, hz] = punkt(HÜGEL, 0, HALS), [tx, tz] = punkt(HÜGEL, 0, -HALS);
export const GEFÄLLE = Math.atan2(heightAt(hx, hz) - heightAt(tx, tz), 2 * HALS);
export const FUSS = (heightAt(hx, hz) + heightAt(tx, tz)) / 2 - 0.2;
/** Punkt im Maß des Leibs (+z zum Kopf) am Tisch */
export const amTisch = (x: number, y: number, z: number): V3 => {
  const c = Math.cos(GEFÄLLE), s = Math.sin(GEFÄLLE), [a, b] = punkt(HÜGEL, x, z * c - y * s);
  return [a, FUSS + y * c + z * s, b];
};
/** Punkt im Maß des Kopfes, vom Hals aus. Ohne `y` auf dem Boden */
const KINN = punkt(HÜGEL, 0, HALS + 4.5), HALSHÖHE = heightAt(...KINN) + 2.77;
export const amKopf = (x: number, y: number | null, z: number): V3 => {
  const [a, b] = punkt(HÜGEL, x, HALS + z);
  return [a, y === null ? heightAt(a, b) : HALSHÖHE + y, b];
};
/** Fußpunkt auf der Wolle über (x, z) im Maß des Leibs, am Tisch. So tief stecken die Hufe im Flausch: */
const FLAUSCH = 0.16;
export function aufWolle(x: number, z: number): V3 {
  let px = x / rx, pz = z / rz, y = 1;
  for (let i = 0; i < 12; i++) {
    y = Math.sqrt(Math.max(0, 1 - px * px - pz * pz));
    const [qx, , qz] = außen(px, y, pz);
    px += (x - qx) / rx;
    pz += (z - qz) / rz;
  }
  return amTisch(x, außen(px, y, pz)[1] + FLAUSCH, z);
}
