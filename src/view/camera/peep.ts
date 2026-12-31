import * as THREE from 'three';
import type { Peep } from './rig.ts';

/** Kamera und Ziel; w: Radius am Ziel und Stärke 0 … 1 */
export const peepUniforms = { uPeepA: { value: new THREE.Vector4(0, 0, 0, 1) }, uPeepB: { value: new THREE.Vector4(0, 0, 1, 0) } };

const ZU = 0.004;
export const guckloch = (): boolean => peepUniforms.uPeepB.value.w >= ZU;

/**
 * Letztes Mittel, wenn kein freier Standpunkt zu erreichen ist: Alles zwischen Kamera und Ziel wird gerastert durchsichtig.
 * Gerastert statt gemischt, weil undurchsichtige Flächen so ihre Tiefe und ihre Reihenfolge behalten. Ein Rest bleibt stehen,
 * damit man noch sieht, wodurch man schaut. Das Ziel bleibt ganz: Der Kegel endet kurz davor. `paint` in material.ts baut es ein.
 */
export const PEEP = /* glsl */ `uniform vec4 uPeepA, uPeepB;
void peep(vec3 p){
  if (uPeepB.w < ${ZU}) return;
  vec3 ab = uPeepB.xyz - uPeepA.xyz; float l = length(ab), t = dot(p - uPeepA.xyz, ab)/(l*l);
  if (t < 0.0 || (1.0 - t)*l < uPeepA.w*0.75) return;
  float r = distance(p, uPeepA.xyz + ab*t) / (uPeepA.w*t + 0.05);
  float a = uPeepB.w * 0.92 * (1.0 - smoothstep(0.75, 1.25, r));
  if (fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < a) discard;
}
`;

/** Einmal je Bild nach `rig.update`; `on` ist aus, solange eine andere Kamera das Bild bestimmt. */
export function showPeep(p: Peep, on: boolean): void {
  peepUniforms.uPeepA.value.set(p.from.x, p.from.y, p.from.z, p.radius);
  peepUniforms.uPeepB.value.set(p.to.x, p.to.y, p.to.z, on ? p.amount : 0);
}
