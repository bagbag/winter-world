import * as THREE from 'three';

/*
 * Kasten und Kugel einer Form, auf die letzte Stelle wie `computeBoundingBox` und `computeBoundingSphere`.
 * three legt dafür je Ecke Zahlen an, und beim Aufbau sind es mehrere Millionen Ecken.
 */

/** Der Kasten, gerechnet nur, wenn er noch fehlt */
export function kasten(g: THREE.BufferGeometry): THREE.Box3 {
  if (g.boundingBox) return g.boundingBox;
  const a = g.getAttribute('position');
  if (!(a instanceof THREE.BufferAttribute && a.array instanceof Float32Array && a.itemSize === 3)) {
    g.computeBoundingBox();
    return g.boundingBox!;
  }
  const p = a.array, n = a.count * 3;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i += 3) {
    const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
    z1 = Math.max(z1, z);
  }
  return (g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)));
}
/** Die Kugel um die Mitte des Kastens, gerechnet nur, wenn sie noch fehlt. Der Kasten entsteht dabei mit. */
export function kugel(g: THREE.BufferGeometry): THREE.Sphere {
  if (g.boundingSphere) return g.boundingSphere;
  const a = g.getAttribute('position');
  if (!(a instanceof THREE.BufferAttribute && a.array instanceof Float32Array && a.itemSize === 3)) {
    g.computeBoundingSphere();
    return g.boundingSphere!;
  }
  const s = new THREE.Sphere(), { x, y, z } = kasten(g).getCenter(s.center), p = a.array, n = a.count * 3;
  let weit = 0;
  for (let i = 0; i < n; i += 3) {
    const dx = x - p[i]!, dy = y - p[i + 1]!, dz = z - p[i + 2]!;
    weit = Math.max(weit, dx * dx + dy * dy + dz * dz);
  }
  s.radius = Math.sqrt(weit);
  return (g.boundingSphere = s);
}
/** Der Kasten an seiner Stelle, wie `Box3.applyMatrix4` ohne Verzerrung */
export function kastenBei(g: THREE.BufferGeometry, { elements: e }: THREE.Matrix4, out: THREE.Box3): THREE.Box3 {
  const k = kasten(g), { min, max } = k;
  // Eine Form ohne Ecken hat keinen Kasten. Gerechnet käme keine Zahl heraus, und danach ließe sich nichts ordnen.
  if (k.isEmpty()) return out.copy(k);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    const x = i & 4 ? max.x : min.x, y = i & 2 ? max.y : min.y, z = i & 1 ? max.z : min.z;
    const u = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, v = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!, w = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!;
    x0 = Math.min(x0, u);
    y0 = Math.min(y0, v);
    z0 = Math.min(z0, w);
    x1 = Math.max(x1, u);
    y1 = Math.max(y1, v);
    z1 = Math.max(z1, w);
  }
  out.min.set(x0, y0, z0);
  out.max.set(x1, y1, z1);
  return out;
}
