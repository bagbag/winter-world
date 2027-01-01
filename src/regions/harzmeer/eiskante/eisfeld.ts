import * as THREE from 'three';
import type { XZ } from '../../../core/path.ts';

/* Karte für den Meeresshader: wie nah das nächste Eis ist. Damit schimmert der helle Fuß unter Wasser, und am Rand steht ein Saum. */
/** Ausschnitt des Meeres in der Karte, und wie weit der Schimmer reicht. Zwei Bildpunkte je Einheit genügen, der Shader glättet. */
const FELD = { x0: -126, z0: 192, x1: 186, z1: 240, fein: 2, weit: 3 } as const;
export const RAHMEN = new THREE.Vector4(FELD.x0, FELD.z0, FELD.x1 - FELD.x0, FELD.z1 - FELD.z0);

/** Abstand zu einem Vieleck, innen 0 */
function abstand(x: number, z: number, p: readonly XZ[]): number {
  let d = Infinity, innen = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!, b = p[j]!, ax = a[0], az = a[1], bx = b[0], bz = b[1], ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
    d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) innen = !innen;
  }
  return innen ? 0 : d;
}
/** 1 am Eis, 0 ab `weit` Einheiten davor */
export function eisfeld(umrisse: readonly (readonly XZ[])[]): THREE.DataTexture {
  const { x0, z0, x1, z1, fein, weit } = FELD, w = (x1 - x0) * fein, h = (z1 - z0) * fein, data = new Uint8Array(w * h);
  for (const p of umrisse) {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), von = (v: number, o: number) => Math.max(0, Math.floor((v - weit - o) * fein)), bis = (v: number, o: number, n: number) => Math.min(n - 1, Math.ceil((v + weit - o) * fein));
    for (let j = von(Math.min(...zs), z0); j <= bis(Math.max(...zs), z0, h); j++) for (let i = von(Math.min(...xs), x0); i <= bis(Math.max(...xs), x0, w); i++) {
      const v = 255 * Math.max(0, 1 - abstand(x0 + (i + 0.5) / fein, z0 + (j + 0.5) / fein, p) / weit);
      if (v > data[j * w + i]!) data[j * w + i] = v;
    }
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
