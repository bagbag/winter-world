import * as THREE from 'three';
import { damp, lerp, smooth } from '../../core/math.ts';
import type { Lage } from '../../sim/streichholz.ts';
import type { Holz } from '../../world/wald.ts';
import { COACH_GLSL, INTERIOR_U } from '../interior.ts';
import type { Lamp } from '../lightmap.ts';
import { GLSL_COMMON, U } from '../material.ts';

/** Mehr Lampen macht der ganze Wald nicht, egal wie viel brennt. */
const HÖCHSTENS = 90;
/** Reichweite einer einzelnen Flamme, und wie viel ihr Schein am Tag noch ausmacht: Auf blauen Schatten wird mehr Rot zu Grau. */
const WEIT = 17, TAGS = 0.05;
/** So lange steigt nach dem Löschen noch heller Rauch auf: von … bis verliert er sich. */
const NACHRAUCH = [9, 28] as const;
/** Tafeln je Gruppe: ein Hof für die Ferne, Rauchballen, Funken */
const BALLEN = 3, FUNKEN = 4, TAFELN = 1 + BALLEN + FUNKEN;

/** Nachbarn, die zusammen eine Lampe sind. Die Gruppen stehen fest, nur ihre Mitte wandert mit dem, was gerade brennt. */
type Gruppe = { readonly hölzer: number[]; readonly lampe: Lamp & { hoch: number }; /** Wie weit auseinander steht, was brennt, und wie viel heller Rauch darüber zieht */ streu: number; rauch: number };

function gruppen(hölzer: readonly Holz[]): Gruppe[] {
  const brennbar = hölzer.flatMap((h, i) => (h.mütze ? [] : [i])), fern = (i: number, m: readonly [number, number]): number => Math.hypot(hölzer[i]!.x - m[0], hölzer[i]!.z - m[1]);
  let mitten: [number, number][] = [];
  for (let weit = 6; !mitten.length || mitten.length > HÖCHSTENS; weit += 0.25) {
    mitten = [];
    for (const i of brennbar) if (!mitten.some((m) => fern(i, m) < weit)) mitten.push([hölzer[i]!.x, hölzer[i]!.z]);
  }
  let teile: number[][] = [];
  for (let runde = 0; runde < 8; runde++) {
    teile = mitten.map(() => []);
    for (const i of brennbar) teile[mitten.reduce((best, m, k) => (fern(i, m) < fern(i, mitten[best]!) ? k : best), 0)]!.push(i);
    teile.forEach((l, k) => { if (l.length) mitten[k] = [l.reduce((s, i) => s + hölzer[i]!.x, 0) / l.length, l.reduce((s, i) => s + hölzer[i]!.z, 0) / l.length]; });
  }
  return teile.filter((l) => l.length).map((l) => ({ hölzer: l, lampe: { x: 0, z: 0, r: WEIT, hoch: 0, color: new THREE.Color(), q: -1, power: 0, on: () => 1 }, streu: 0, rauch: 0 }));
}

const VERTEX = /* glsl */ `${COACH_GLSL}
  attribute vec4 aOrt; attribute vec3 aArt; attribute float aNr;
  uniform float uTime, uWind, uPx, uRuhig, uDay; uniform vec3 uHaze;
  varying vec2 vQ; varying vec4 vF; flat varying vec2 vS;
  float zufall(float n){ return fract(sin(n*12.9898 + aArt.z*78.233)*43758.5453); }
  void main(){
    float glut = aArt.x, nach = aArt.y, t = uTime*mix(1.0, 0.45, uRuhig), stark = 0.0, gross = 0.0, vor = 0.0, u = 0.0;
    vec3 p = aOrt.xyz; vec2 wind = vec2(0.5 + 7.0*uWind, 0.12);
    if (aNr < 0.5) {
      // Der Hof: von nah nichts, aus der Ferne ein Glühen über der Gruppe
      vS = vec2(0.0, 0.0); gross = 9.0 + aOrt.w; vor = gross*0.85;
      stark = glut/(1.0 + 0.35*glut)*smoothstep(130.0, 300.0, distance(cameraPosition, p));
    } else if (aNr < ${(BALLEN + 0.5).toFixed(1)}) {
      float lauf = t*0.085 + aNr/${BALLEN.toFixed(1)} + aArt.z; u = fract(lauf); float e = floor(lauf) + aNr*7.0;
      vS = vec2(1.0, zufall(e)*40.0); gross = (1.5 + 0.35*aOrt.w)*(1.0 + 1.8*u);
      p += vec3((zufall(e + 1.0) - 0.5)*aOrt.w*1.3, 2.2 + 12.0*u*(1.0 - 0.35*u), (zufall(e + 2.0) - 0.5)*aOrt.w*1.3); p.xz += wind*u*u*6.0;
      stark = smoothstep(0.0, 0.22, u)*(1.0 - u)*(0.55*min(glut, 1.4) + 0.5*nach);
      // Wer nah dabei ist, schaut nicht durch Rauch: Was vor dem Blickpunkt steht, bleibt dort dünn.
      float blick = uHaze.x*0.8, weg = distance(cameraPosition, p); stark *= mix(1.0, 0.12, (1.0 - smoothstep(0.8, 1.15, weg/blick))*(1.0 - smoothstep(35.0, 90.0, blick)))*smoothstep(3.0, 9.0, weg);
    } else {
      float lauf = t*(0.26 + 0.05*mod(aNr, 3.0)) + aNr*0.37 + aArt.z; u = fract(lauf); float e = floor(lauf) + aNr*3.0;
      vS = vec2(2.0, 0.0);
      p += vec3((zufall(e) - 0.5)*aOrt.w*1.6 + 0.5*sin(u*8.0 + e), 0.8 + (4.0 + 6.0*zufall(e + 1.0))*u, (zufall(e + 2.0) - 0.5)*aOrt.w*1.6 + 0.4*cos(u*7.0 + e*2.0)); p.xz += wind*u*u*2.0;
      gross = max(0.075, 1.3*uPx*distance(cameraPosition, p));
      stark = step(zufall(e + 3.0), 0.25 + 0.3*glut)*min(glut*2.0, 1.0)*smoothstep(0.0, 0.1, u)*(1.0 - u)*(1.0 - uRuhig)*(1.0 - smoothstep(130.0, 220.0, distance(cameraPosition, p)));
    }
    vQ = position.xy; vF = vec4(stark, u, glut, nach);
    vec4 m = viewMatrix*vec4(p, 1.0); vec4 da = projectionMatrix*vec4(m.xy + position.xy*gross, m.z, 1.0);
    // Der Hof liegt in der Tiefe vor seiner Gruppe, sonst schnitten ihn die Wipfel ab.
    if (vor > 0.0) { vec4 q = projectionMatrix*vec4(m.xy, m.z + vor, 1.0); da.z = q.z/q.w*da.w; }
    gl_Position = stark < 0.004 || m.z + vor > -1.0 || (inCoach(p.xz, gross) && p.y < uCoachBox.w + gross) ? vec4(2.0, 2.0, 2.0, 1.0) : da;
  }`;
/** Vormultipliziert: Rauch deckt, Hof und Funken legen sich nur auf. */
const FRAGMENT = /* glsl */ `${GLSL_COMMON}
  varying vec2 vQ; varying vec4 vF; flat varying vec2 vS;
  void main(){
    float d = dot(vQ, vQ), a = max(0.0, 1.0 - d); if (a <= 0.0) discard;
    if (vS.x < 0.5) { gl_FragColor = vec4(vec3(1.0,0.30,0.06)*a*a*vF.x*mix(0.14, 0.02, uDay), 0.0); return; }
    if (vS.x > 1.5) { gl_FragColor = vec4(vec3(3.0,1.2,0.3)*a*vF.x, 0.0); return; }
    float n = vnoise(vQ*1.7 + vS.y)*0.65 + vnoise(vQ*3.9 - vS.y)*0.35;
    a = smoothstep(0.0, 0.85, a - (n - 0.35)*0.9*(0.3 + d))*vF.x;
    // Frischer Rauch nach dem Löschen ist hell, der über den Flammen dunkler. Von unten leuchten sie ihn an.
    float hell = vF.w/(vF.w + 0.6*vF.z + 0.01), warm = min(vF.z, 2.5)*(1.0 - vF.y)*(1.0 - vF.y)*(0.75 - 0.45*vQ.y);
    vec3 c = mix(mix(vec3(0.045,0.045,0.060), vec3(0.20,0.22,0.29), hell), mix(vec3(0.42,0.41,0.42), vec3(0.85,0.87,0.91), hell), uDay)*(0.85 + 0.3*vQ.y);
    c += feuerFarbe(warm)*mix(0.8, 0.2, uDay);
    gl_FragColor = vec4(c*a, a);
  }`;

/**
 * Was die Flammen der Streichhölzer um sich verbreiten: Licht für die Lichtkarte (`Lamp.hoch`), Rauch, Funkenflug und aus der Ferne ein Glutschein.
 * Rauch, Funken und Hof sind ein Aufruf mit einer Instanz je Gruppe; wo jede Tafel gerade ist, rechnet der Shader aus der Zeit. Brennt nichts, geschieht nichts.
 */
export class Feuerschein {
  readonly mesh: THREE.Mesh;
  private readonly gruppen: readonly Gruppe[];
  /** Je Holz: wie hell es gerade leuchtet, träge, damit nichts springt; und wo seine Flamme zuletzt saß */
  private readonly hell: Float32Array;
  private readonly ort: Float32Array;
  private readonly g = new THREE.InstancedBufferGeometry();
  private readonly aOrt: THREE.InstancedBufferAttribute;
  private readonly aArt: THREE.InstancedBufferAttribute;
  private readonly ruhig = { value: 0 };
  private still = true;

  constructor(hölzer: readonly Holz[]) {
    this.gruppen = gruppen(hölzer);
    this.hell = new Float32Array(hölzer.length);
    this.ort = new Float32Array(hölzer.length * 3);
    const ecken: number[] = [], nr: number[] = [], index: number[] = [];
    for (let k = 0; k < TAFELN; k++) {
      ecken.push(-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0);
      nr.push(k, k, k, k);
      index.push(...[0, 1, 2, 0, 2, 3].map((i) => k * 4 + i));
    }
    const neu = (n: number): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(this.gruppen.length * n), n).setUsage(THREE.DynamicDrawUsage);
    this.g.setAttribute('position', new THREE.Float32BufferAttribute(ecken, 3)).setAttribute('aNr', new THREE.Float32BufferAttribute(nr, 1)).setIndex(index);
    this.g.setAttribute('aOrt', (this.aOrt = neu(4))).setAttribute('aArt', (this.aArt = neu(3)));
    this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({
      uniforms: { ...U, ...INTERIOR_U, uRuhig: this.ruhig }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    // Vor den Flammen (4.1): Kein Rauch verdeckt ein Gesicht.
    this.mesh.renderOrder = 4.05;
  }
  /** Alle Feuerlampen dieses Bildes. `wurzel`: wo die Flamme dieses Holzes sitzt */
  update(lagen: ReadonlyMap<number, Lage>, wurzel: (i: number) => THREE.Vector3, t: number, dt: number, ruhig: boolean): readonly Lamp[] {
    if (this.still && !lagen.size) return [];
    const { hell, ort } = this, lampen: Lamp[] = [], tag = lerp(TAGS, 1, U.uNight.value);
    let n = 0;
    for (const [k, g] of this.gruppen.entries()) {
      let glut = 0, licht = 0, rauch = 0, sum = 0, x = 0, y = 0, z = 0, xx = 0;
      for (const i of g.hölzer) {
        const l = lagen.get(i), soll = l?.stufe === 3 && !l.unterwegs ? Math.min(l.kraft, 1.3) * smooth(0, 0.6, l.seit) : 0;
        const nach = l?.platz === 'holz' ? smooth(0.2, 2, l.aus) * (1 - smooth(...NACHRAUCH, l.aus)) : 0, h = damp(hell[i]!, soll, soll > hell[i]! ? 5 : 3.2, dt);
        hell[i] = h < 0.002 ? 0 : h;
        if (!hell[i] && !nach) continue;
        if (l) {
          const w = wurzel(i);
          ort.set([w.x, w.y + l.gehoben, w.z], i * 3);
        }
        // Jede flackert für sich, darum ist eine große Gruppe ruhiger als eine einzelne.
        const zuckt = ruhig ? 1 : 1 + 0.19 * Math.sin(t * (6.1 + (i % 7) * 0.4) + i * 2.4) + 0.12 * Math.sin(t * (13.3 - (i % 5) * 0.5) + i * 1.3), wiegt = h + 0.05 * nach, px = ort[i * 3]!, pz = ort[i * 3 + 2]!;
        glut += h;
        licht += h * zuckt;
        rauch += nach;
        sum += wiegt;
        x += px * wiegt;
        y += ort[i * 3 + 1]! * wiegt;
        z += pz * wiegt;
        xx += (px * px + pz * pz) * wiegt;
      }
      g.rauch = damp(g.rauch, Math.min(1, rauch * 0.7), 1.2, dt);
      if (sum) {
        x /= sum, y /= sum, z /= sum;
        Object.assign(g.lampe, { x, z, hoch: y });
        g.streu = Math.sqrt(Math.max(0, xx / sum - x * x - z * z));
      }
      g.lampe.r = WEIT + g.streu;
      g.lampe.power = licht * tag;
      if (glut) lampen.push(g.lampe);
      if (!glut && g.rauch < 0.01) continue;
      this.aOrt.setXYZW(n, g.lampe.x, g.lampe.hoch, g.lampe.z, g.streu);
      this.aArt.setXYZ(n++, glut, g.rauch, (k * 0.618) % 1);
    }
    this.still = !n;
    this.ruhig.value = ruhig ? 1 : 0;
    this.g.instanceCount = n;
    this.mesh.visible = n > 0;
    this.aOrt.needsUpdate = this.aArt.needsUpdate = n > 0;
    return lampen;
  }
}
