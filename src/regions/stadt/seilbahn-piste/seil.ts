import * as THREE from 'three';
import type { World } from '../../../sim/world.ts';
import { PEAK, heightAt } from '../../../world/layout.ts';

/** Tal-, Mittel- und Bergstation */
export const TAL = { x: 58, z: 0.4, y: 0 }, MITTE = { x: 61.2, z: -16.6, y: heightAt(61.2, -16.6) }, GIPFEL = { x: 80.4, z: -40.6, y: PEAK.y };
/** Je Farbe eine Gondel */
export const COLORS = [0xb5342f, 0xd9a83a, 0x31608a, 0x2f6b4a, 0xb5342f, 0xe4ddd0];

// Seilführung: hoch auf einer Seite, herunter auf der anderen
const stops = [new THREE.Vector3(TAL.x, 4.4, TAL.z), new THREE.Vector3(MITTE.x, MITTE.y + 3.9, MITTE.z), new THREE.Vector3(GIPFEL.x, GIPFEL.y + 3.9, GIPFEL.z)];
const pts: THREE.Vector3[] = [];
const HALF = 1.5;
const lane = (side: number) => {
  const l: THREE.Vector3[] = [];
  for (let i = 0; i < 2; i++) {
    const a = stops[i]!, b = stops[i + 1]!;
    const d = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
    const n = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(HALF * side);
    for (let k = 0; k <= 30; k++) {
      const t = k / 30;
      l.push(a.clone().lerp(b, t).add(n).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * (i ? 1.6 : 0.7), 0)));
    }
  }
  return l;
};
const up = lane(1), down = lane(-1).reverse();
const turn = (a: THREE.Vector3, b: THREE.Vector3, dir: THREE.Vector3) => {
  const c = a.clone().add(b).multiplyScalar(0.5), u = a.clone().sub(c);
  for (let k = 1; k < 10; k++) {
    const t = (k / 10) * Math.PI;
    pts.push(c.clone().addScaledVector(u, Math.cos(t)).addScaledVector(dir, Math.sin(t) * HALF));
  }
};
pts.push(...up);
turn(up[up.length - 1]!, down[0]!, new THREE.Vector3().subVectors(stops[2]!, stops[1]!).setY(0).normalize());
pts.push(...down);
turn(down[down.length - 1]!, up[0]!, new THREE.Vector3().subVectors(stops[0]!, stops[1]!).setY(0).normalize());
const cum = [0];
export const ring = [...pts, pts[0]!];
for (let i = 1; i < ring.length; i++) cum.push(cum[i - 1]! + ring[i]!.distanceTo(ring[i - 1]!));
const len = cum[cum.length - 1]!;
/** Lage am Seil und Fahrtrichtung bei Bogenlänge s */
function at(s: number, out: THREE.Vector3): number {
  s = ((s % len) + len) % len;
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (cum[m]! <= s) lo = m;
    else hi = m;
  }
  const a = ring[lo]!, b = ring[hi]!;
  out.lerpVectors(a, b, (s - cum[lo]!) / Math.max(1e-6, cum[hi]! - cum[lo]!));
  return Math.atan2(b.x - a.x, b.z - a.z);
}
/** Lage der Gondel i, Rückgabe ist ihre Blickrichtung */
export const cabinAt = (w: World, i: number, out: THREE.Vector3): number => at(w.cable + (i * len) / COLORS.length, out);
