import * as THREE from 'three';
import { CABLE_LEN, ropeAt } from '../../../sim/cableway.ts';
import type { World } from '../../../sim/world.ts';
import { PEAK, heightAt } from '../../../world/layout.ts';

/** Fußpunkte der Tal-, Mittel- und Bergstation */
export const TAL = { x: 58, z: 0.4, y: 0 }, MITTE = { x: 61.2, z: -16.6, y: heightAt(61.2, -16.6) }, GIPFEL = { x: 80.4, z: -40.6, y: PEAK.y };
/** Halber Abstand der beiden Seile, zugleich der Halbmesser der Seilscheiben */
export const HALF = 1.5;
/** Je Gondel eine Farbe. Die letzte ist die Packgondel. */
export const COLORS = [0xb5342f, 0xd9a83a, 0x31608a, 0x2f6b4a, 0x8c3f5a, 0xe4ddd0];

/** Das Seil knickt an der Mittelstation im Grundriss. Über diese Länge gemittelt fahren die Gondeln dort rund. */
const EASE = 0.75, SAMPLES = [-1, -0.5, 0, 0.5, 1] as const;
/** Lage am Seil bei Bogenlänge s, Rückgabe ist die Fahrtrichtung */
export function at(s: number, out: THREE.Vector3): number {
  out.set(0, 0, 0);
  let ax = 0, az = 0, bx = 0, bz = 0;
  for (const k of SAMPLES) {
    const r = ropeAt(s + k * EASE);
    out.x += r.x / SAMPLES.length;
    out.y += r.y / SAMPLES.length;
    out.z += r.z / SAMPLES.length;
    if (k < 0) [ax, az] = [ax + r.x, az + r.z];
    if (k > 0) [bx, bz] = [bx + r.x, bz + r.z];
  }
  return Math.atan2(bx - ax, bz - az);
}
/** Lage der Gondel i, Rückgabe ist ihre Blickrichtung */
export const cabinAt = (w: World, i: number, out: THREE.Vector3): number => at(w.people.cableway.place(i), out);

/** Seil als Linienzug in Bogenlängen, geschlossen */
export const ring: readonly THREE.Vector3[] = Array.from({ length: Math.ceil(CABLE_LEN / 0.8) + 1 }, (_, i, l = Math.ceil(CABLE_LEN / 0.8)) => {
  const p = new THREE.Vector3();
  at((i * CABLE_LEN) / l, p);
  return p;
});
