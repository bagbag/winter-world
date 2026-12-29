import * as THREE from 'three';
import { HALF_Z } from '../../world/layout.ts';
import { boundsOf } from '../../world/table/index.ts';
import { SEA } from '../../world/table/shapes.ts';
import { U } from '../material.ts';
import { JE } from './arten.ts';

/** Mehr leuchtet nie zugleich. Was darüber ginge, bleibt weg. */
export const HÖCHSTENS = 9000;
const NAMEN = ['aOrt', 'aFlug', 'aFarbe', 'aDann', 'aArt'] as const;
/** Glieder je Schweif: So biegt er sich mit der Bahn. */
const GLIEDER = 5;

/**
 * Funken, deren Bahn die Grafikkarte allein aus Geburt, Schwung, Bremse und Fall rechnet. Das Hauptprogramm schreibt nur, wenn etwas dazukommt oder erlischt.
 * Jeder Funke ist ein Band entlang seiner letzten `schweif` Sekunden. Im Spiegel liegt dasselbe Band dort auf dem Wasser, wo man es von hier aus gespiegelt sieht.
 */
export class Funken {
  readonly group = new THREE.Group();
  private readonly daten = new THREE.InstancedInterleavedBuffer(new Float32Array(HÖCHSTENS * JE), JE).setUsage(THREE.DynamicDrawUsage);
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly eigen = { uT: { value: 0 }, uRuhig: { value: 0 } };
  constructor() {
    const band = new THREE.PlaneGeometry(2, 1, 1, GLIEDER);
    this.geo.setAttribute('position', band.getAttribute('position'));
    this.geo.setIndex(band.index);
    NAMEN.forEach((n, i) => this.geo.setAttribute(n, new THREE.InterleavedBufferAttribute(this.daten, 4, i * 4)));
    this.geo.instanceCount = 0;
    for (const spiegel of [false, true]) {
      const m = new THREE.Mesh(this.geo, this.stoff(spiegel));
      m.name = spiegel ? 'feuerwerk-spiegel' : 'feuerwerk';
      m.frustumCulled = false;
      m.renderOrder = spiegel ? 3 : 7;
      this.group.add(m);
    }
    this.group.visible = false;
  }
  /** Ersetzt, was fliegt. `ab`: Geburt des ersten Funkens auf der Uhr von `zeit`, die gerade 0 zeigt. Schon erloschene fallen weg. */
  fülle(sätze: readonly { readonly zahlen: Float32Array; readonly ab: number }[]): void {
    const ziel = this.daten.array as Float32Array;
    let n = 0;
    for (const { zahlen, ab } of sätze)
      for (let i = 0; i < zahlen.length && n < ziel.length; i += JE) {
        if (zahlen[i + 3]! + zahlen[i + 7]! + ab <= 0) continue;
        for (let j = 0; j < JE; j++) ziel[n + j] = zahlen[i + j]!;
        ziel[n + 3]! += ab;
        n += JE;
      }
    this.geo.instanceCount = n / JE;
    this.group.visible = n > 0;
    this.daten.clearUpdateRanges();
    this.daten.addUpdateRange(0, n);
    this.daten.needsUpdate = n > 0;
  }
  get zahl(): number {
    return this.geo.instanceCount;
  }
  zeit(t: number, ruhig: boolean): void {
    this.eigen.uT.value = t;
    this.eigen.uRuhig.value = ruhig ? 1 : 0;
  }
  private stoff(spiegel: boolean): THREE.ShaderMaterial {
    const b = boundsOf('harzmeer'), f = (n: number): string => n.toFixed(2);
    return new THREE.ShaderMaterial({
      uniforms: { ...this.eigen, uPx: U.uPx, uWelle: U.uWelle }, defines: spiegel ? { SPIEGEL: 1 } : {},
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec4 aOrt, aFlug, aFarbe, aDann, aArt; uniform float uT, uRuhig, uPx, uWelle;
        varying vec3 vC, vQ; varying vec3 vL;
        vec3 bahn(float t){
          float k = aArt.x, e = (1.0-exp(-k*t))/k; vec3 v = aFlug.xyz*e;
          if (aArt.w >= 1.0 && aArt.w < 2.0) v = v.x*vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]) + v.y*vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          vec3 p = aOrt.xyz + v - vec3(0.0, aArt.y*(t-e)/k, 0.0);
          #ifdef SPIEGEL
          // Wo der Blick zum gespiegelten Funken durch die Wasserfläche geht. In der Höhe gestaucht, so passt auch eine hohe Rakete noch ins Wasser vor der Brücke.
          float L = ${f(SEA.level + 0.06)}; p.y = mix(L, p.y, 0.7); float u = (cameraPosition.y-L)/max(cameraPosition.y - (2.0*L-p.y), 0.01);
          p = cameraPosition + (vec3(p.x, 2.0*L-p.y, p.z)-cameraPosition)*u; p.y = L;
          p.x += (sin(p.z*0.9 + uWelle*1.7) + 0.6*sin(p.z*2.3 - uWelle*2.6 + p.x*0.2))*0.35;
          #endif
          return p;
        }
        void main(){
          float t = uT-aOrt.w, l = aFlug.w; gl_Position = vec4(2.0,2.0,2.0,1.0);
          if (t <= 0.0 || t >= l) return;
          float schein = step(2.0, aArt.w), u = position.y+0.5, lang = min(aDann.w, t), ta = t-lang*(1.0-u);
          vec3 p = bahn(ta), kopf = bahn(t), ende = bahn(t-lang);
          vec4 a = viewMatrix*vec4(p,1.0); float d = -a.z; if (d < 1.0) return;
          // Nie dünner als ein guter Bildpunkt, sonst flimmert er von weitem.
          float r = max(aFarbe.w*(schein > 0.5 ? 0.45+0.55*smoothstep(0.0,0.5,t) : 1.0), uPx*d*(aArt.w >= 1.0 && aArt.w < 2.0 ? 2.5 : 1.25));
          vec2 zug = (viewMatrix*vec4(bahn(ta+0.02)-bahn(ta-0.02),0.0)).xy; float z = length(zug); zug = z > 1e-5 ? zug/z : vec2(0.0,1.0);
          #ifdef SPIEGEL
          r *= 1.25;
          #endif
          float weit = distance(kopf, ende)/r;
          a.xy += (vec2(-zug.y,zug.x)*position.x + zug*(u >= 1.0 ? 1.0 : u <= 0.0 ? -1.0 : 0.0))*r;
          vL = vec3(position.x, u*weit + (u >= 1.0 ? 1.0 : u <= 0.0 ? -1.0 : 0.0), weit); vQ = p;
          float q = t/l, zufall = fract(aArt.w);
          float hell = smoothstep(0.0, schein > 0.5 ? 0.16 : 0.03, t)*(schein > 0.5 ? exp(-t*2.6)*(1.0-q) : pow(1.0-smoothstep(aArt.w >= 1.0 ? 0.72 : 0.5,1.0,q),1.4));
          // Ruhig: Was lange steht, blendet ein.
          hell *= mix(1.0, smoothstep(0.0,1.4,t), uRuhig*step(2.5,l));
          // Dicht beisammen gäben sie zusammen einen weißen Ball. So geht jede in ihrer Farbe auf.
          if (schein < 0.5 && l > 1.4) hell *= mix(0.22, 1.0, smoothstep(0.0,0.45,t));
          // Jeder flimmert für sich, das Ganze bleibt ruhig.
          float f = 0.5+0.5*sin(uT*(19.0+zufall*17.0)+zufall*90.0); hell *= 1.0 - aArt.z*smoothstep(0.25,0.6,q)*f*(1.0-uRuhig);
          // Ein Bild glitzert noch einmal, bevor es vergeht.
          if (aArt.w >= 1.0 && aArt.w < 2.0) hell *= 1.0 + smoothstep(0.66,0.76,q)*(1.0-uRuhig)*(f*f*2.2-0.75);
          vC = mix(aFarbe.rgb, aDann.rgb, smoothstep(0.34,0.52,q));
          // Im ersten Augenblick glüht jeder heller.
          if (schein < 0.5) vC = (vC + vec3(0.30,0.24,0.18)*exp(-t*7.0)*(1.0-uRuhig))*2.6;
          vC *= hell;
          #ifdef SPIEGEL
          vec3 V = normalize(cameraPosition-kopf); vC *= 0.13 + 0.5*pow(1.0-V.y,3.0);
          #endif
          gl_Position = projectionMatrix*a;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uWelle; varying vec3 vC, vQ; varying vec3 vL;
        void main(){
          float s = vL.y < 0.0 ? vL.y : max(vL.y-vL.z,0.0), d = length(vec2(vL.x,s)), i = max(1.0-d,0.0);
          i = i*i*(0.35+0.65*i)*1.6; if (vL.z > 0.01) i *= mix(1.0, pow(clamp(vL.y/vL.z,0.0,1.0),1.6), smoothstep(0.3,2.5,vL.z));
          #ifdef SPIEGEL
          if (vQ.x < ${f(b.x0)} || vQ.x > ${f(b.x1)} || vQ.z < ${f(b.z0)} || vQ.z > ${f(Math.min(b.z1, HALF_Z))}) discard;
          i *= 0.45 + 0.55*smoothstep(-0.5,0.7, sin(vQ.z*2.1 + uWelle*2.2 + 1.7*sin(vQ.x*0.35 + uWelle*0.6)));
          #endif
          gl_FragColor = vec4(vC*i,1.0);
        }`,
    });
  }
}
