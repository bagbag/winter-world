import * as THREE from 'three';
import { OBEN } from '../../regions/streichholzwald/flamme.ts';
import { KURZ, windy } from '../forest.ts';
import { paint } from '../material.ts';

/** So weit krümmt sich ein ganz verkohlter Kopf zur Seite, und so weit reicht das vom Scheitel hinunter. */
const KRUMM = 0.34, KRUMM_BIS = 2.1;
/** Um so viel steht der Kopf zur Seite, wenn das Holz so weit verkohlt ist, in Holzgrößen entlang seiner eigenen x-Achse. */
export const krümmung = (kohle: number): number => KRUMM * kohle * (1 - 0.6 / KRUMM_BIS) ** 2;

/** Erst nach der Maserung: Kohle deckt sie zu. */
const KOHLE = /* glsl */ `
    float tief = vOben - vSp.y, korn = vnoise(vec2(atan(vSp.x, vSp.z)*2.5, vSp.y*2.2)), rand = 0.25 + pow(vBrand.y, 0.65)*2.5 + (korn - 0.5)*0.7;
    float schwarz = smoothstep(0.02, 0.12, vBrand.y)*(1.0 - smoothstep(rand - 0.35, rand + 0.08, tief)), braun = smoothstep(0.02, 0.2, vBrand.y)*(1.0 - smoothstep(rand, rand + 0.8, tief));
    float risse = smoothstep(0.70, 0.86, vnoise(vec2(atan(vSp.x, vSp.z)*5.0, vSp.y*9.0)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.62, 0.40, 0.26), braun*0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.007, 0.006, 0.006), vec3(0.030, 0.027, 0.027), korn), schwarz*0.96);
    float bahn = smoothstep(0.42, 0.62, vnoise(vec2(atan(vSp.x, vSp.z)*2.2, vSp.y*0.55 + uTime*1.6)))*vBrand.w;
    diffuseColor.rgb = mix(diffuseColor.rgb*(1.0 - 0.45*vBrand.w), vec3(0.42, 0.62, 0.78), bahn*0.45);`;
/**
 * Ein Holz, das brennt oder gebrannt hat: Von oben wandert die Schwärze hinunter, an ihrem Rand glimmt es, darunter ist das Holz warm beleuchtet. Wird
 * es kürzer, rückt alles mit. Wasser läuft daran herunter. Es schwankt wie der Wald.
 */
const matBrand = ((): THREE.MeshStandardMaterial => {
  const m = windy(paint());
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    const pars = 'varying vec4 vBrand; varying float vOben;';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aBrand; ${pars}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      { vBrand = aBrand; float rest = aBrand.x, istKopf = step(${(OBEN - 0.63).toFixed(2)}, position.y), y0 = position.y; vOben = ${OBEN.toFixed(2)}*rest + 0.6;
        float klein = 1.0 - 0.2*smoothstep(0.3, 1.0, aBrand.y);
        if (istKopf > 0.5) { transformed.y = ${OBEN.toFixed(2)}*rest + (y0 - ${OBEN.toFixed(2)})*klein; transformed.xz *= klein; } else transformed.y = min(y0*rest, vOben - 1.1);
        float k = max(0.0, 1.0 - (vOben - transformed.y)/${KRUMM_BIS}); transformed.x += ${KRUMM}*aBrand.y*k*k; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${pars}`).replace('#include <roughnessmap_fragment>', `${KOHLE}\n#include <roughnessmap_fragment>`).replace('roughnessFactor - gloss', 'roughnessFactor - gloss - 0.12*vBrand.w').replace('#include <opaque_fragment>', `
      { float flackert = 0.86 + 0.14*vnoise(vec2(uTime*3.1, vWp.x*3.0)), saum = tief - rand + 0.05 + 0.22*(vnoise(vec2(atan(vSp.x, vSp.z)*6.0, vSp.y*4.0)) - 0.5), glimmt = smoothstep(0.075, 0.0, abs(saum))*smoothstep(0.3, 0.75, vnoise(vec2(atan(vSp.x, vSp.z)*4.0, uTime*0.4)));
        // Die Flamme leuchtet ihr Holz an, oben am stärksten.
        outgoingLight += (diffuseColor.rgb*vec3(1.4, 0.58, 0.16) + vec3(0.03, 0.008, 0.001))*vBrand.z*flackert*exp(-max(tief - 0.5, 0.0)*0.62);
        outgoingLight += vec3(1.3, 0.24, 0.025)*vBrand.z*(glimmt*0.8 + risse*schwarz*0.35*exp(-tief*1.4));
        // Ihr Schein läuft vom Fuß aus ohne Lücke nach unten aus.
        outgoingLight += vec3(1.25, 0.22, 0.02)*vBrand.z*flackert*0.62*exp(-max(tief - 0.5, 0.0)*mix(1.2, 2.3, schwarz)); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'brand' + key;
  return m;
})();

export class Brandhölzer {
  readonly mesh: THREE.InstancedMesh;
  private readonly brand: THREE.InstancedBufferAttribute;
  private readonly kurz: THREE.InstancedBufferAttribute;
  constructor(form: THREE.BufferGeometry, raum: number) {
    form.setAttribute('aBrand', (this.brand = new THREE.InstancedBufferAttribute(new Float32Array(raum * 4), 4)));
    form.setAttribute(KURZ, (this.kurz = new THREE.InstancedBufferAttribute(new Float32Array(raum), 1)));
    this.mesh = new THREE.InstancedMesh(form, matBrand, raum);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.count = 0;
  }
  beginnt(): void {
    this.mesh.count = 0;
  }
  get voll(): boolean {
    return this.mesh.count >= this.kurz.count;
  }
  /** `lage` wie im Wald; `kohle`, `glut` und `nass` gehen von 0 bis 1. */
  leg(lage: THREE.Matrix4, rest: number, kohle: number, glut: number, nass: number): void {
    const n = this.mesh.count++;
    this.mesh.setMatrixAt(n, lage);
    this.brand.setXYZW(n, rest, kohle, glut, nass);
    this.kurz.setX(n, 1 - rest);
  }
  fertig(): void {
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = this.brand.needsUpdate = this.kurz.needsUpdate = this.mesh.visible;
  }
}
