import * as THREE from 'three';
import type { Peep } from './rig.ts';

/** Kamera und Ziel; w: Radius am Ziel und Stärke 0 … 1 */
const uniforms = { uPeepA: { value: new THREE.Vector4(0, 0, 0, 1) }, uPeepB: { value: new THREE.Vector4(0, 0, 1, 0) } };

/**
 * Letztes Mittel, wenn kein freier Standpunkt zu erreichen ist: Alles zwischen Kamera und Ziel wird gerastert durchsichtig.
 * Gerastert statt gemischt, weil undurchsichtige Flächen so ihre Tiefe und ihre Reihenfolge behalten. Ein Rest bleibt stehen,
 * damit man noch sieht, wodurch man schaut. Boden und Ziel selbst bleiben ganz: Der Kegel endet kurz vor dem Ziel.
 */
export const PEEP_HEAD = /* glsl */ `uniform vec4 uPeepA, uPeepB;
void peep(vec3 p){
  if (uPeepB.w < 0.004) return;
  vec3 ab = uPeepB.xyz - uPeepA.xyz; float l = length(ab), t = dot(p - uPeepA.xyz, ab)/(l*l);
  if (t < 0.0 || (1.0 - t)*l < uPeepA.w*0.75) return;
  float r = distance(p, uPeepA.xyz + ab*t) / (uPeepA.w*t + 0.05);
  float a = uPeepB.w * 0.92 * (1.0 - smoothstep(0.75, 1.25, r));
  if (fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < a) discard;
}
`;

/** Eine Oberfläche dafür vorbereiten; sie muss `vWp` führen, sonst bleibt sie, wie sie ist. Vor dem ersten Bild aufrufen. */
export function pierce(m: THREE.Material): void {
  if (m.userData.peep || m instanceof THREE.MeshDepthMaterial) return;
  m.userData.peep = true;
  const compile = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    compile.call(m, s, r);
    if (!/varying[^;]*\bvec3\b[^;]*\bvWp\b/.test(s.fragmentShader)) return;
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, (q) => `${PEEP_HEAD}${q}\npeep(vWp);`);
  };
  m.customProgramCacheKey = () => `${key.call(m)}|durchblick`;
  m.needsUpdate = true;
}
/** Alle Oberflächen unter `root`; `skip` nimmt den Boden aus. */
export function pierceAll(root: THREE.Object3D, skip: (o: THREE.Object3D) => boolean): void {
  if (skip(root)) return;
  if (root instanceof THREE.Mesh) for (const m of Array.isArray(root.material) ? root.material : [root.material]) pierce(m);
  for (const c of root.children) pierceAll(c, skip);
}
/** Einmal je Bild nach `rig.update` */
export function showPeep(p: Peep): void {
  uniforms.uPeepA.value.set(p.from.x, p.from.y, p.from.z, p.radius);
  uniforms.uPeepB.value.set(p.to.x, p.to.y, p.to.z, p.amount);
}
