import * as THREE from 'three';
import { Events } from '../sim/events.ts';
import { BALL, BROCKEN, BÄUMCHEN, FLIEGER, SKIER, blase, brocken, flieger, landung, mütze, schneeball, type SzenenName } from '../sim/szenen.ts';
import type { World } from '../sim/world.ts';
import type { V3 } from '../regions/model.ts';
import { Geo } from './geo.ts';
import { U, matMoving } from './material.ts';

const O = new THREE.Object3D(), VOR = new THREE.Vector3();
/** So liegt der Haufen, der vom Schneeball bleibt: Die Skier zeigen nach oben. */
const HAUFEN = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.6, 0));

function strickmütze(): THREE.BufferGeometry {
  const g = new Geo();
  g.snow = 0;
  const ROT = 0xc23a35, WEISS = 0xf4ead6;
  g.cyl(1.72, 1.82, 0.7, 0, -0.35, 0, WEISS, {}, 24);
  for (let i = 0; i < 6; i++) {
    const r = (h: number): number => 1.68 * Math.cos((h / 6) * 1.32), y = 0.35 + i * 0.36;
    g.cyl(r(i + 1), r(i), 0.36, 0, y, 0, i % 2 ? WEISS : ROT, {}, 24);
  }
  g.ball(0.62, 0, 2.85, 0, WEISS, {}, 14);
  return g.build();
}
/** Alte Weihnachtsbogen: So bunt sieht man sie auch über dem Schnee. */
const PAPIER = Array.from({ length: FLIEGER }, (_, i) => [0xd23a34, 0xf0b429, 0x2f7fc1, 0x3c9a5f, 0xe8703a, 0xfbf7ec][i % 6]!);
/** Klumpig statt kugelrund. Unterwegs blieb an ihm hängen, was am Hang stand. */
function schneekugel(): THREE.BufferGeometry {
  const g = new Geo();
  g.snow = 0;
  const k = new THREE.IcosahedronGeometry(1, 5), p = k.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], r = 1 + 0.045 * Math.sin(x * 5 + y * 3) + 0.04 * Math.sin(z * 6 - y * 4) + 0.02 * Math.sin(x * 13 + z * 11);
    p.setXYZ(i, x * r, y * r, z * r);
  }
  k.computeVertexNormals();
  g.add(k, 0, 0, 0, 1, 1, 1, 0xe6eef8);
  /** Vom Schnee aus geradewegs nach außen, `a` und `b` in Halbmessern */
  const raus = ([x, y, z]: V3, a: number, b: number, dick: number, farbe: number): void => {
    const l = Math.hypot(x, y, z);
    g.beam([(x / l) * a, (y / l) * a, (z / l) * a], [(x / l) * b, (y / l) * b, (z / l) * b], dick, farbe);
  };
  for (const [wo, k] of BÄUMCHEN)
    for (const [a, b, dick] of [[0.9, 1.12, 0.3], [1.1, 1.32, 0.22], [1.3, 1.52, 0.14], [1.5, 1.68, 0.06]] as const) raus(wo, 1 + (a - 1) * k, 1 + (b - 1) * k, dick * k, 0x2f6b46);
  // Zwei Skier und ein sehr langer roter Schal
  for (const [wo, b] of SKIER) raus(wo, 0.8, b, 0.055, 0xf0b429);
  g.torus(0.99, 0.1, 0, 0, 0, 0xc23a35);
  return g.build();
}
function papierflieger(): THREE.BufferGeometry {
  // Spitze nach +z, zwei Flügel und der Kiel
  const p = [0, 0, 1.9, -1.15, 0.18, -1.3, -0.12, 0.1, -1.3, 0, 0, 1.9, 0.12, 0.1, -1.3, 1.15, 0.18, -1.3, 0, 0, 1.9, -0.12, 0.1, -1.3, 0, -0.5, -1.2, 0, 0, 1.9, 0, -0.5, -1.2, 0.12, 0.1, -1.3];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
const seife = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uDay: U.uDay, uT: { value: 0 }, uDa: { value: 0 } },
  vertexShader: 'uniform float uT; varying vec3 vN, vV, vP; void main(){ vP=position; vec3 p=position*(1.0+0.025*sin(uT*2.1+position.y*3.0)+0.02*sin(uT*1.7+position.x*4.0)); vec4 m=modelViewMatrix*vec4(p,1.0); vV=-m.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*m; }',
  fragmentShader: /* glsl */ `
    uniform float uDay, uT, uDa; varying vec3 vN, vV, vP;
    void main(){
      vec3 n = normalize(vN), v = normalize(vV);
      float rand = pow(1.0 - abs(dot(n, v)), 2.2);
      float schicht = vP.y*2.6 + sin(vP.x*2.4 + uT*0.4)*0.9 + rand*3.2 + uT*0.25;
      vec3 bunt = 0.5 + 0.5*cos(6.2832*(schicht*0.32 + vec3(0.0, 0.33, 0.67)));
      vec3 R = reflect(-v, n);
      float glanz = smoothstep(0.93, 0.97, dot(R, normalize(vec3(-0.45, 0.7, 0.55)))) + 0.5*smoothstep(0.975, 0.99, dot(R, normalize(vec3(0.5, -0.5, 0.7))));
      gl_FragColor = vec4(mix(bunt, vec3(1.0), glanz) * (0.45 + 0.6*uDay), uDa * clamp(0.26 + rand*1.1 + glanz, 0.0, 0.97));
    }`,
});

/** Die kleinen Schauspiele des Taktgebers. Gezeichnet wird nur, was gerade läuft. */
export class Szenen {
  readonly group = new THREE.Group();
  private readonly mütze = new THREE.Mesh(strickmütze(), matMoving);
  private readonly ball = new THREE.Mesh(schneekugel(), matMoving);
  private readonly blase = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), seife());
  private readonly flieger = new THREE.InstancedMesh(papierflieger(), new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, flatShading: true }), FLIEGER);

  private readonly brocken = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1, color: 0xf2f6fc, flatShading: true }), BROCKEN);

  constructor() {
    PAPIER.forEach((f, i) => this.flieger.setColorAt(i, new THREE.Color(f)));
    this.flieger.frustumCulled = this.brocken.frustumCulled = false;
    for (const m of [this.mütze, this.ball, this.flieger, this.brocken]) m.castShadow = true;
    this.group.add(this.mütze, this.ball, this.blase, this.flieger, this.brocken);
    for (const m of this.group.children) m.visible = false;
  }
  update(w: World, ruhig: boolean): void {
    const { szenen } = w.events, zeit = (was: SzenenName): number => szenen.get(was)?.t ?? 0;
    this.mütze.visible = szenen.has('mütze');
    this.ball.visible = szenen.has('schneeball');
    this.blase.visible = szenen.has('blase');
    this.flieger.visible = szenen.has('flieger');
    if (this.mütze.visible) {
      const t = zeit('mütze');
      const q = mütze(t, Events.balloon(w.hour));
      this.mütze.position.set(q.x, q.y, q.z);
      this.mütze.rotation.set(0, t * 0.15, ruhig ? q.kipp * 0.4 : q.kipp);
      this.mütze.scale.setScalar(Math.max(0.001, q.da));
    }
    this.brocken.visible = this.ball.visible && zeit('schneeball') > BALL.platzt;
    if (this.brocken.visible) {
      for (let i = 0; i < BROCKEN; i++) {
        const q = brocken(zeit('schneeball'), i);
        O.position.set(q.x, q.y, q.z);
        O.rotation.set(i, i * 1.7, 0);
        O.scale.set(1, 0.72, 0.86).multiplyScalar(Math.max(0.001, q.r));
        O.updateMatrix();
        this.brocken.setMatrixAt(i, O.matrix);
      }
      this.brocken.instanceMatrix.needsUpdate = true;
    }
    if (this.ball.visible) {
      const t = zeit('schneeball');
      // Steht er, schaut er weiter dorthin, wohin er zuletzt rollte.
      const q = schneeball(t), rollt = Math.min(Math.max(t, BALL.rollt + 0.1), BALL.liegt - 0.3), a = schneeball(rollt), v = schneeball(rollt + 0.1);
      this.ball.position.set(q.x, q.y, q.z);
      this.ball.rotation.set(0, Math.atan2(v.x - a.x, v.z - a.z), 0);
      this.ball.rotateX(q.roll);
      this.ball.quaternion.slerp(HAUFEN, q.rest);
      this.ball.scale.setScalar(Math.max(0.001, q.r));
    }
    if (this.blase.visible) {
      const t = zeit('blase');
      const q = blase(t), u = (this.blase.material as THREE.ShaderMaterial).uniforms;
      this.blase.position.set(q.x, q.y, q.z);
      this.blase.scale.setScalar(Math.max(0.001, q.r));
      u.uDa!.value = q.da;
      u.uT!.value = ruhig ? 0 : t;
    }
    if (this.flieger.visible) {
      const t = zeit('flieger');
      for (let i = 0; i < FLIEGER; i++) {
        const q = flieger(t, i), z = Math.min(t, landung(i) - 1), a = flieger(z, i), v = flieger(z + 0.2, i), n = flieger(z + 0.8, i), flach = t < landung(i) ? 1 : 0;
        O.position.set(q.x, q.y, q.z);
        O.lookAt(VOR.set(q.x + v.x - a.x, q.y + (v.y - a.y) * flach, q.z + v.z - a.z));
        // In die Kurve legen
        const kurve = Math.atan2(n.x - v.x, n.z - v.z) - Math.atan2(v.x - a.x, v.z - a.z);
        O.rotateZ(-flach * Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(kurve), Math.cos(kurve)) * 4)));
        O.scale.setScalar(Math.max(0.001, q.da * 2.4));
        O.updateMatrix();
        this.flieger.setMatrixAt(i, O.matrix);
      }
      this.flieger.instanceMatrix.needsUpdate = true;
    }
  }
}
