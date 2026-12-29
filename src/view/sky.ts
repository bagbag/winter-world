import * as THREE from 'three';
import { TAU, clamp, makeRng, smooth } from '../core/math.ts';
import { HALF_X, HALF_Z, heightAt } from '../world/layout.ts';
import { Events } from '../sim/events.ts';
import { gehupt } from '../sim/antworten.ts';
import type { World } from '../sim/world.ts';
import { Geo } from './geo.ts';
import type { Lamp } from './lightmap.ts';
import { GLSL_COMMON, U, matMoving } from './material.ts';
import type { Smoke } from './buildings.ts';
import { griff } from '../sim/griffe.ts';
import { FIGUREN, amHimmel, type Figur } from '../sim/sternbilder.ts';
import { Sternbild } from './sternbild/index.ts';
import { COACH_GLSL, INTERIOR_U } from './interior.ts';

/** Wo die Sternbilder stehen: hinter dem Tisch und knapp über den Bergen, wie die Sternschnuppen im Regen. So sieht man sie auch vom ganzen Tisch aus. */
const HIMMEL: Readonly<Record<Figur, { readonly x: number; readonly y: number; readonly k: number }>> = { katze: { x: -86, y: 78, k: 46 }, zug: { x: 2, y: 88, k: 42 }, schaf: { x: 95, y: 87, k: 44 } };
const HINTEN = -236;
const PUFFS = 420;
const SPARKS = 2600;

/** Farbe der Funken am Lagerfeuer */
const FUNKE = [3, 1.3, 0.35] as const;
/** So lange faucht der Brenner nach einem Tipp, in Sekunden. */
const FAUCHT = 1.7;
/** Höhe der Korbkante des Heißluftballons */
const KANTE = 0.85;
/** Halbe Maße des Schneefelds um die Blickstelle. Zwischen den Kamerahöhen in WIDE wechselt Flocke für Flocke auf den ganzen Tisch, so springt beim Zoomen nichts. */
const BOX_X = 120, BOX_Z = 75, WIDE = '150.0, 330.0';

/** Korb, wie man ihn sieht, wenn man darin steht: Weidengeflecht, Lederwulst, Sandsäcke und eine Kiste */
function korbInnen(g: Geo): void {
  g.snow = 0;
  const H = 0.575, WEIDE = [0xb07d45, 0x9a6a3a] as const;
  g.box(H * 2, 0.06, H * 2, 0, 0, 0, 0x7a5430, { stuff: 'bretter' });
  for (let q = 0; q < 4; q++) g.at(0, 0, 0, (q * Math.PI) / 2, () => {
    g.box(H * 2, 0.79, 0.03, 0, 0.01, H, 0x6b4a30);
    // Ruten, abwechselnd vor und hinter den Staken
    for (let i = 0; i < 15; i++) for (let k = 0; k < 10; k++) g.box(0.112, 0.046, 0.026, -H + 0.0575 + k * 0.115, 0.06 + i * 0.049, H - ((i + k) % 2 ? 0.028 : 0.014), WEIDE[(i + k) % 2]!);
    g.cyl(0.062, 0.062, H * 2 + 0.04, 0, 0.84 - H - 0.02, H, 0x7a3a22, { rz: Math.PI / 2 }, 12);
    for (const x of [-0.3, 0, 0.3]) g.cyl(0.066, 0.066, 0.03, x, 0.825, H, 0xd8a94a, { rz: Math.PI / 2 }, 12);
    g.ball(0.075, H, 0.82, H, 0x7a3a22, {}, 10);
    // Sandsäcke außen über dem Rand
    for (const x of [-0.17, 0.2]) g.beam([x, 0.86, H + 0.05], [x, 0.62, H + 0.13], 0.012, 0xe8dcc0).ball(0.1, x, 0.52, H + 0.14, 0xcbb284, { sy: 1.3 }, 9);
  });
  g.box(0.36, 0.3, 0.3, -0.3, 0.06, -0.32, 0xc99a5a, { stuff: 'bretter' });
}
/** Alles, was in der Luft ist: Schnee, Rauch, Polarlicht, Ballon, Schlitten, Feuerwerk. */
export class Sky {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = [];
  readonly snow: THREE.Points;
  private snowMat: THREE.ShaderMaterial;
  private puffs: THREE.InstancedMesh;
  private puffData: { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; tone: number; dense: number }[] = [];
  private puffInfo: THREE.InstancedBufferAttribute;
  private aurora: THREE.Mesh;
  private auroraMat: THREE.ShaderMaterial;
  private balloon = new THREE.Group();
  /** Schießt hoch, wenn jemand am Brenner zieht */
  private flamme: THREE.Mesh;
  private hülle: THREE.Mesh;
  private gäste: THREE.Mesh;
  private aussen: THREE.Mesh;
  private innen: THREE.Mesh;
  /** Der Betrachter steht im Korb: Dann hält der Ballon still und schaut in Fahrtrichtung. */
  mitflug = false;
  /** Wo er in diesem Bild landet, von außen gesehen: Wer mitgeflogen ist, kommt an, obwohl der Ballon seine Runde weiterfliegt. */
  landung: { readonly x: number; readonly y: number; readonly z: number; readonly kurs: number } | null = null;
  private meteor: THREE.Mesh;
  private readonly bilder = new Map<Figur, Sternbild>();
  private sparks: THREE.Points;
  private sparkPos = new Float32Array(SPARKS * 3);
  private sparkVel = new Float32Array(SPARKS * 3);
  private sparkCol = new Float32Array(SPARKS * 3);
  private sparkLife = new Float32Array(SPARKS);
  private nextSpark = 0;
  /** Wo der Schlitten im letzten Bild war: Schwebt er am Schornstein, glitzert nichts. */
  private spur = { x: 0, z: 0 };
  /** Sekunden bis zur nächsten Kugel: über dem Markt, über einem feiernden Viertel */
  private readonly burst = [0, 0];
  private chimney = 0;
  private rng = makeRng(17);
  private smokes: Smoke[];
  onBurst: (x: number, y: number, z: number) => void = () => {};
  calm = false;

  constructor(smokes: Smoke[]) {
    this.smokes = smokes;
    const N = 9000;
    const p = new Float32Array(N * 3), a = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      p[i * 3] = (this.rng() * 2 - 1) * BOX_X;
      p[i * 3 + 1] = this.rng() * 60;
      p[i * 3 + 2] = (this.rng() * 2 - 1) * BOX_Z;
      a[i] = this.rng();
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    sg.setAttribute('aR', new THREE.BufferAttribute(a, 1));
    this.snowMat = new THREE.ShaderMaterial({
      uniforms: { ...U, ...INTERIOR_U, uFall: { value: 0 }, uWind: { value: new THREE.Vector2() }, uDrop: { value: 0 }, uScale: { value: 1 } },
      transparent: true, depthWrite: false,
      vertexShader: `${COACH_GLSL}attribute float aR; uniform float uTime,uFall,uDrop,uScale; uniform vec2 uWind; uniform sampler2D uHeight; varying float vA;
      void main(){ vec3 p=position; float v=0.75+aR*0.6; p.y=mod(p.y-uDrop*v,60.0)-1.0;
        p.x+=sin(uTime*0.7+aR*40.0)*0.8+uWind.x*(1.0+aR*0.3); p.z+=cos(uTime*0.55+aR*31.0)*0.8+uWind.y;
        // Das Schneefeld liegt um die Stelle, auf die die Kamera schaut; von ganz oben reicht es über den Tisch.
        vec3 f=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]), c=cameraPosition; float all=step(mix(${WIDE},fract(aR*97.0)),c.y);
        vec2 at=(c.xz+f.xz*min(c.y/max(-f.y,0.05),40.0+c.y*2.0))*(1.0-all), box=mix(vec2(${BOX_X}.0,${BOX_Z}.0),vec2(${HALF_X}.0,${HALF_Z}.0),all);
        p.xz=at+mod(p.xz*box/vec2(${BOX_X}.0,${BOX_Z}.0)-at+box,2.0*box)-box;
        vec4 m=modelViewMatrix*vec4(p,1.0); float d=-m.z;
        vA=step(aR,uFall)*step(abs(p.x),${HALF_X}.0)*step(abs(p.z),${HALF_Z}.0)*smoothstep(60.0,48.0,p.y)*(uCoachRoom>0.5 ? smoothstep(0.7,1.6,d) : smoothstep(1.5,5.0,d));
        // Wer im Zug sitzt, sitzt im Trockenen.
        if (inCoach(p.xz,0.12) && p.y<uCoachBox.w+0.2) vA=0.0;
        gl_PointSize=clamp((0.16+aR*0.12)*uScale/d,1.4,16.0); gl_Position=projectionMatrix*m; if(vA<0.01) gl_Position=vec4(2.0,2.0,2.0,1.0); }`,
      fragmentShader: `uniform float uDay; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.12,d)*vA*0.85; gl_FragColor=vec4(mix(vec3(0.34,0.40,0.54),vec3(0.98),uDay),a); }`,
    });
    this.snow = new THREE.Points(sg, this.snowMat);
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 5;
    this.group.add(this.snow);

    const pg = new THREE.PlaneGeometry(1, 1);
    this.puffInfo = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3);
    pg.setAttribute('aI', this.puffInfo);
    this.puffs = new THREE.InstancedMesh(
      pg,
      new THREE.ShaderMaterial({
        uniforms: { ...U, ...INTERIOR_U }, transparent: true, depthWrite: false,
        vertexShader: COACH_GLSL + 'attribute vec3 aI; varying vec3 vI; varying vec2 vQ; varying vec3 vW; void main(){ vI=aI; vQ=uv-0.5; vec4 c=instanceMatrix*vec4(0.0,0.0,0.0,1.0); vW=c.xyz; float s=length(instanceMatrix[0].xyz); vec4 m=viewMatrix*c; m.xy+=position.xy*s; gl_Position=projectionMatrix*m; if(inCoach(vW.xz,s*0.5) && vW.y<uCoachBox.w+s*0.5) gl_Position=vec4(2.0,2.0,2.0,1.0); }',
        fragmentShader: `${GLSL_COMMON} varying vec3 vI; varying vec2 vQ; varying vec3 vW; void main(){ float d=length(vQ); float a=smoothstep(0.5,0.05,d); a*=mix(a,1.0,vI.z*0.75)*vI.x; vec3 c=mix(mix(vec3(0.10,0.12,0.17),vec3(0.30,0.33,0.41),vI.z),mix(vec3(0.86,0.87,0.90),vec3(0.27,0.29,0.34),vI.z),uDay)*vI.y*(0.86+mix(0.3,0.7,vI.z)*vQ.y)+lightAt(vW.xz)*mix(0.09,0.2,vI.z); gl_FragColor=vec4(c,a); }`,
      }),
      PUFFS,
    );
    this.puffs.frustumCulled = false;
    this.puffs.renderOrder = 4;
    this.group.add(this.puffs);

    // Polarlicht: gefalteter Vorhang hinter und über der Anlage
    const ag = new THREE.PlaneGeometry(1, 1, 160, 1);
    this.auroraMat = new THREE.ShaderMaterial({
      uniforms: { ...U, uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime; varying vec2 vQ; void main(){ vQ=uv; float x=(uv.x-0.5)*900.0; float t=uTime*0.10;
        vec3 p=vec3(x, 58.0+uv.y*100.0+sin(uv.x*7.0+t)*11.0, -212.0+sin(uv.x*9.0+t*1.6)*17.0+sin(uv.x*21.0-t)*6.0-uv.y*10.0); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`,
      fragmentShader: `uniform float uTime,uA; varying vec2 vQ; float h(float n){return fract(sin(n)*43758.5);} float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(h(i),h(i+1.0),f);}
        void main(){ float t=uTime*0.12; float ray=0.35+0.65*n1(vQ.x*70.0+t*2.0)*n1(vQ.x*23.0-t); float env=smoothstep(0.0,0.18,vQ.x)*smoothstep(1.0,0.82,vQ.x)*(0.45+0.55*n1(vQ.x*6.0+t));
        float v=smoothstep(0.0,0.10,vQ.y)*pow(max(1.0-vQ.y,0.0),1.7); vec3 c=mix(vec3(0.12,0.95,0.50),vec3(0.45,0.25,0.85),smoothstep(0.15,0.75,vQ.y)); gl_FragColor=vec4(c*ray*env*v*uA*0.62,1.0); }`,
    });
    this.aurora = new THREE.Mesh(ag, this.auroraMat);
    this.aurora.frustumCulled = false;
    this.group.add(this.aurora);

    // Heißluftballon
    const bg = new Geo();
    bg.snow = 0.25;
    const env = new THREE.SphereGeometry(1, 24, 16).toNonIndexed();
    const col = new Float32Array(env.getAttribute('position').count * 3);
    const A = new THREE.Color(0xc23a35), B = new THREE.Color(0xf0e2c4);
    const ep = env.getAttribute('position');
    for (let i = 0; i < ep.count; i += 3) {
      const cx = (ep.getX(i) + ep.getX(i + 1) + ep.getX(i + 2)) / 3, cz = (ep.getZ(i) + ep.getZ(i + 1) + ep.getZ(i + 2)) / 3;
      const k = Math.floor(((Math.atan2(cz, cx) / TAU + 1) % 1) * 12) % 2 ? A : B;
      for (let j = 0; j < 3; j++) k.toArray(col, (i + j) * 3);
    }
    for (let i = 0; i < ep.count; i++) if (ep.getY(i) < 0) {
      const k = 1 + ep.getY(i) * 0.12;
      ep.setXYZ(i, ep.getX(i) * k, ep.getY(i) * 1.32, ep.getZ(i) * k);
    }
    env.computeVertexNormals();
    env.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // Die Hülle hängt an der Korbkante: Von dort aus füllt sie sich und sinkt zusammen.
    bg.add(env, 0, 6.4 - KANTE, 0, 3, 3, 3, 0xffffff, { glow: -0.12 });
    for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) bg.beam([x, 0, z], [x * 1.9, 2.7 - KANTE, z * 1.9], 0.018, 0x3a2a1c);
    bg.cyl(0.14, 0.18, 0.3, 0, 1.6 - KANTE, 0, 0x8d8f96, { snow: 0 });
    bg.cone(0.13, 0.55, 0, 1.9 - KANTE, 0, 0xffa53c, { glow: -3, snow: 0 }, 7);
    const fg = new Geo();
    fg.snow = 0;
    fg.cone(0.3, 1.5, 0, 0, 0, 0xff9a2e, { glow: -3 }, 9);
    fg.cone(0.16, 1, 0, 0.02, 0, 0xfff0b0, { glow: -4 }, 9);
    this.flamme = fg.mesh(matMoving);
    this.flamme.position.y = 1.9;
    this.balloon.add(this.flamme);
    // Wer mitfliegt, steht in einem richtigen Korb; von außen genügt der einfache.
    const korb = new Geo();
    korbInnen(korb);
    const schlicht = new Geo(), leute = new Geo();
    schlicht.box(1.15, 0.8, 1.15, 0, 0, 0, 0x9a6a3a, { snow: 0 });
    schlicht.box(1.25, 0.12, 1.25, 0, 0.78, 0, 0x6b4a30, { snow: 0.3 });
    leute.snow = 0;
    for (const [x, c] of [[-0.2, 0x31608a], [0.25, 0x2f6b4a]] as const) {
      leute.ball(0.16, x, 1.28, 0.1, 0xe9b48e, { snow: 0 }, 8);
      leute.ball(0.18, x, 1.36, 0.08, c, { snow: 0, sy: 0.7 }, 8);
      leute.cyl(0.13, 0.17, 0.4, x, 0.75, 0.1, c, { snow: 0 }, 8);
    }
    this.hülle = bg.mesh(matMoving);
    this.hülle.position.y = KANTE;
    this.balloon.add(this.hülle, (this.aussen = schlicht.mesh(matMoving)), (this.gäste = leute.mesh(matMoving)), (this.innen = korb.mesh(matMoving)));
    this.group.add(this.balloon);

    const mg = new THREE.PlaneGeometry(1, 1);
    this.meteor = new THREE.Mesh(
      mg,
      new THREE.ShaderMaterial({
        uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vQ; void main(){ vQ=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform float uA; varying vec2 vQ; void main(){ float w=1.0-smoothstep(0.0,0.5*vQ.x+0.02,abs(vQ.y-0.5)); gl_FragColor=vec4(vec3(1.0,0.93,0.75)*w*pow(max(vQ.x,0.0),2.5)*uA*2.0,1.0); }',
      }),
    );
    this.meteor.visible = false;
    this.group.add(this.meteor);

    for (const f of FIGUREN) {
      const s = new Sternbild('himmel'), { x, y, k } = HIMMEL[f];
      s.mesh.position.set(x, y, HINTEN);
      s.mesh.scale.setScalar(k);
      this.bilder.set(f, s);
      this.group.add(s.mesh);
    }

    const spg = new THREE.BufferGeometry();
    spg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    spg.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3));
    this.sparks = new THREE.Points(
      spg,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
        uniforms: { uScale: this.snowMat.uniforms.uScale! },
        vertexShader: 'uniform float uScale; varying vec3 vC; void main(){ vC=color; vec4 m=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(uScale*0.62/-m.z,2.0,26.0); gl_Position=projectionMatrix*m; }',
        fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-0.5); gl_FragColor=vec4(vC*(1.0-smoothstep(0.0,0.5,d))*3.4,1.0); }',
      }),
    );
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
    for (let i = 0; i < 6; i++) this.lamps.push({ x: 0, z: 0, r: 10, color: new THREE.Color(0xffb060), q: -1, power: 0 });
  }

  /** `dense` 0 zarter Dunst … 1 dicker Lokdampf: deckt stärker, hebt sich am Tag vom Schnee ab und bleibt nachts sichtbar */
  puff(x: number, y: number, z: number, size: number, tone: number, life: number, vy = 1, vx = 0, vz = 0, dense = 0): void {
    if (this.puffData.length >= PUFFS) this.puffData.shift();
    this.puffData.push({ x, y, z, vx, vy, vz, age: 0, life, size, tone, dense });
  }

  setScale(px: number): void {
    this.snowMat.uniforms.uScale!.value = px;
  }

  update(w: World, dt: number): void {
    const we = w.weather, u = this.snowMat.uniforms;
    u.uFall!.value = we.snowfall * (this.calm ? 0.5 : 1);
    u.uDrop!.value += dt * (2.6 + we.wind * 3.4) * (this.calm ? 0.6 : 1);
    (u.uWind!.value as THREE.Vector2).x += dt * we.wind * we.wind * 11 * (this.calm ? 0.4 : 1);
    (u.uWind!.value as THREE.Vector2).y += dt * we.wind * we.wind * 2;
    this.snow.visible = we.snowfall > 0.005;

    // Schornsteine der Häuser
    this.chimney += dt;
    if (this.chimney > 0.075) {
      this.chimney = 0;
      const s = this.smokes[this.rng.int(this.smokes.length)]!;
      const h = w.hour;
      if (h > 5 && h < 23.5) this.puff(s.x, s.y, s.z, 0.42, 1, 5, 0.75, we.wind * 1.2 + 0.12, 0.1);
    }
    const m = new THREE.Matrix4();
    let n = 0;
    this.puffData = this.puffData.filter((p) => (p.age += dt) < p.life);
    for (const p of this.puffData) {
      const t = p.age / p.life;
      p.x += (p.vx + we.wind * 1.4 * t) * dt;
      p.y += p.vy * (1 - t * 0.6) * dt;
      p.z += p.vz * dt;
      const s = p.size * (1 + t * 3.4);
      m.makeScale(s, s, s).setPosition(p.x, p.y, p.z);
      this.puffs.setMatrixAt(n, m);
      this.puffInfo.setXYZ(n, (0.62 + 0.36 * p.dense) * smooth(0, 0.1, t) * (1 - t), p.tone, p.dense);
      n++;
    }
    this.puffs.count = n;
    this.puffs.instanceMatrix.needsUpdate = true;
    this.puffInfo.needsUpdate = true;

    this.auroraMat.uniforms.uA!.value = w.events.aurora;
    this.aurora.visible = w.events.aurora > 0.002;

    const { landung } = this, b = landung ? { ...landung, on: 1, prall: 1 } : Events.balloon(w.hour), faucht = gehupt(w, 'fahrzeug:ballon');
    this.balloon.position.set(b.x, b.y, b.z);
    this.hülle.visible = b.prall > 0.01;
    this.hülle.scale.set(0.25 + 0.75 * b.prall, b.prall, 0.25 + 0.75 * b.prall);
    this.flamme.visible = !landung && faucht < FAUCHT;
    if (this.flamme.visible) this.flamme.scale.set(1, Math.sin(clamp(faucht / FAUCHT) * Math.PI) ** 0.5 * (1 + 0.12 * Math.sin(w.time * 37)) + 0.01, 1);
    if (this.mitflug || landung) this.balloon.rotation.set(0, landung?.kurs ?? Events.kurs(w.hour), 0);
    else {
      // Am Boden steht der Korb gerade und dreht sich nicht.
      const luft = smooth(0.1, 5, b.y - heightAt(b.x, b.z));
      this.balloon.rotation.set(Math.sin(w.time * 0.4) * 0.025 * luft, Events.kurs(w.hour) + Math.sin(w.time * 0.03) * 0.6 * luft, Math.cos(w.time * 0.33) * 0.025 * luft);
    }
    // Von nahem gesehen ist es immer der richtige Korb.
    this.innen.visible = this.mitflug || !!landung;
    this.aussen.visible = !this.innen.visible;
    this.gäste.visible = !this.mitflug && !landung && b.on > 0;

    // Hinter dem Weihnachtsmann glitzert es, solange er fliegt.
    const { fahrt, lage: g } = w.weihnachtsmann, fliegt = fahrt && g.y > 3 && Math.hypot(g.x - this.spur.x, g.z - this.spur.z) > dt * 1.5;
    Object.assign(this.spur, { x: g.x, z: g.z });
    if (fliegt) {
      const c = Math.cos(g.kurs), s = Math.sin(g.kurs);
      for (let i = 0; i < (this.calm ? 1 : 4); i++) {
        const q = (this.rng() - 0.5) * 1.2, z = -1.2 - this.rng() * 1.5;
        this.spark(g.x + c * q + s * z, g.y + 0.1, g.z - s * q + c * z, (this.rng() - 0.5) * 1.6, -0.5, (this.rng() - 0.5) * 1.6, [0.26, 0.18, 0.07], 3.4);
      }
    }
    Object.assign(this.lamps[0]!, fahrt ? { x: g.x, z: g.z, r: 13, power: 0.26 } : { power: 0 });

    const mt = w.events.t.sternschnuppe!;
    this.meteor.visible = mt >= 0;
    if (mt >= 0) {
      const k = mt / Events.duration('sternschnuppe');
      // Im Regen fällt jede woanders und knapp über den Bergen, damit man sie auch vom ganzen Tisch aus sieht. Tief fällt auch die, die das Fernrohr der Sternwarte ruft: Dann steht man davor.
      const n = w.events.regen?.n ?? 0, von = n ? -330 + ((n * 0.618) % 1) * 400 : -110;
      this.meteor.position.set(von + k * 230, (n || griff(w, 'ding:fernrohr').mal ? 84 + Math.sin(n * 2.4) * 8 : 128) - k * 34, -235);
      this.meteor.scale.set(52, 2.2, 1);
      this.meteor.rotation.z = -0.145;
      (this.meteor.material as THREE.ShaderMaterial).uniforms.uA!.value = Math.sin(k * Math.PI);
    }

    // Sternbilder dieser Nacht. Am Tag und hinter dichten Wolken verblassen sie, von hinten sieht man sie nicht.
    const oben = amHimmel(w), klar = (1 - smooth(0.05, 0.4, w.daylight)) * (1 - 0.55 * we.cloud);
    for (const [f, s] of this.bilder) {
      const q = oben.find((o) => o.figur === f), stark = q ? smooth(0, 2.5, q.seit) * klar : 0;
      s.steht(f, U.uNight.value > 0 ? stark : 0, w.time, this.calm);
    }

    // Feuerwerk: weiche Kugeln, langsam verglühend
    const fw = w.events.t.feuerwerk!, { fest } = w.events;
    for (const [n, am] of [fw >= 0 && fw < Events.duration('feuerwerk') - 3 ? [-12, -11] as const : null, fest && fest.t < 13 ? fest.at : null].entries()) {
      if (!am) continue;
      const groß = n === 0;
      if ((this.burst[n]! -= dt) <= 0) {
        this.burst[n] = this.rng.range(1.1, 2) * (this.calm ? 2 : 1);
        // Ein Viertel feiert kleiner und tiefer als die ganze Stadt.
        const [mx, mz] = am, weit = groß ? 1 : 0.42;
        const x = mx + this.rng.range(-26, 26) * weit, y = groß ? this.rng.range(30, 44) : this.rng.range(19, 26), z = mz + this.rng.range(-15, 15) * weit;
        const c = this.rng.pick([[1, 0.62, 0.25], [1, 0.32, 0.28], [0.4, 0.75, 1], [0.5, 1, 0.55], [1, 0.85, 0.6]] as const);
        const speed = this.rng.range(13, 19) * (groß ? 1 : 0.6), N = groß ? 240 : 130;
        for (let i = 0; i < N; i++) {
          const a = Math.acos(1 - (2 * (i + 0.5)) / N), f = i * 2.39996;
          this.spark(x, y, z, Math.sin(a) * Math.cos(f) * speed, Math.cos(a) * speed, Math.sin(a) * Math.sin(f) * speed, c, 3 + this.rng() * 0.7);
        }
        Object.assign(this.lamps[1]!, { x, z, r: 34, power: 0.3 });
        this.lamps[1]!.color.setRGB(c[0], c[1], c[2]);
        this.onBurst(x, y, z);
      }
    }
    this.lamps[1]!.power *= Math.exp(-dt * 1.2);
    const loco = b.on ? 0.18 * (1 - w.daylight) : 0;
    Object.assign(this.lamps[2]!, { x: b.x, z: b.z, power: loco });
    for (let i = 0; i < SPARKS; i++) {
      if (this.sparkLife[i]! <= 0) continue;
      this.sparkLife[i]! -= dt;
      const j = i * 3, drag = Math.exp(-dt * 1.35);
      this.sparkVel[j]! *= drag;
      this.sparkVel[j + 1] = this.sparkVel[j + 1]! * drag - dt * 1.9;
      this.sparkVel[j + 2]! *= drag;
      const f = this.sparkLife[i]! <= 0 ? 0 : Math.exp(-dt * (this.sparkLife[i]! > 1.4 ? 0.35 : 2.3));
      for (let k = 0; k < 3; k++) {
        this.sparkPos[j + k]! += this.sparkVel[j + k]! * dt;
        this.sparkCol[j + k]! *= f;
      }
    }
    this.sparks.geometry.getAttribute('position').needsUpdate = true;
    this.sparks.geometry.getAttribute('color').needsUpdate = true;
  }
  /** Ein Schwung Funken aus einem Feuer. Sie steigen auf und verglühen. */
  funken(x: number, y: number, z: number): void {
    for (let i = 0; i < 34; i++) {
      const a = this.rng() * TAU, r = 0.25 + this.rng() * 0.7;
      this.spark(x + Math.cos(a) * 0.12, y, z + Math.sin(a) * 0.12, Math.cos(a) * r, 1.8 + this.rng() * 2.4, Math.sin(a) * r, FUNKE, 1.5 + this.rng() * 1.2);
    }
  }
  private spark(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: readonly number[], life: number): void {
    const i = this.nextSpark, j = i * 3;
    this.nextSpark = (i + 1) % SPARKS;
    this.sparkPos.set([x, y, z], j);
    this.sparkVel.set([vx, vy, vz], j);
    this.sparkCol.set([c[0]!, c[1]!, c[2]!], j);
    this.sparkLife[i] = life;
  }
}
