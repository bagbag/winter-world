import * as THREE from 'three';
import { HALF_X, HALF_Z } from '../world/layout.ts';
import { U } from './material.ts';

export type Lamp = { x: number; z: number; r: number; color: THREE.Color; q: number; power: number; on?: () => number };
export type Lights = Pick<LightMap, 'add'>;
const MAX = 720;
const STAMPS = 48;

/**
 * Draufsicht der Anlage als Textur: Jede Lampe malt einen weichen Lichtfleck.
 * Alle Oberflächen lesen daraus. So kosten hunderte Lichter nur einen Zeichenaufruf.
 */
export class LightMap {
  readonly rt = new THREE.WebGLRenderTarget(960, 600, { type: THREE.HalfFloatType, depthBuffer: false });
  readonly road = new THREE.WebGLRenderTarget(2048, 1280, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false });
  readonly lamps: Lamp[] = [];
  private cam = new THREE.OrthographicCamera(-HALF_X, HALF_X, HALF_Z, -HALF_Z, -1, 1);
  private scene = new THREE.Scene();
  private quads: THREE.InstancedMesh;
  private info: THREE.InstancedBufferAttribute;
  private snowScene = new THREE.Scene();
  private snowQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private stampScene = new THREE.Scene();
  private stamps: THREE.InstancedMesh;
  private stampInfo: THREE.InstancedBufferAttribute;
  private started = false;
  private m = new THREE.Matrix4();
  private c = new THREE.Color();

  constructor() {
    const g = new THREE.PlaneGeometry(2, 2);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    g.setAttribute('aCol', this.info);
    this.quads = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
        vertexShader: 'attribute vec3 aCol; varying vec3 vC; varying vec2 vP; void main(){ vC=aCol; vP=position.xy; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying vec3 vC; varying vec2 vP; void main(){ float d=dot(vP,vP); float a=max(0.0,1.0-d); gl_FragColor=vec4(vC*(a*a*0.55 + 0.6*a*exp(-d*9.0)),1.0); }',
      }),
      MAX,
    );
    this.quads.frustumCulled = false;
    this.scene.add(this.quads);

    this.snowQuad = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF_X * 2, HALF_Z * 2),
      new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, transparent: true, uniforms: { v: { value: 0 } }, blending: THREE.CustomBlending,
        vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform float v; void main(){ gl_FragColor=vec4(v,v,v,1.0); }',
      }),
    );
    this.snowScene.add(this.snowQuad);
    const sg = new THREE.PlaneGeometry(2, 2);
    this.stampInfo = new THREE.InstancedBufferAttribute(new Float32Array(STAMPS), 1);
    sg.setAttribute('aK', this.stampInfo);
    this.stamps = new THREE.InstancedMesh(
      sg,
      new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
        vertexShader: 'attribute float aK; varying float vK; varying vec2 vP; void main(){ vK=aK; vP=position.xy; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying float vK; varying vec2 vP; void main(){ float e=(1.0-smoothstep(0.75,1.0,abs(vP.x)))*(1.0-smoothstep(0.75,1.0,abs(vP.y))); gl_FragColor=vec4(vec3(1.0-e*vK),1.0); }',
      }),
      STAMPS,
    );
    this.stamps.frustumCulled = false;
    this.stampScene.add(this.stamps);
    U.uLight.value = this.rt.texture;
    U.uRoadSnow.value = this.road.texture;
  }

  /** uv.y der Karte wächst mit z, daher z direkt als y verwenden. */
  private put(i: number, x: number, z: number, r: number, cr: number, cg: number, cb: number): void {
    this.m.makeScale(r, r, 1).setPosition(x, z, 0);
    this.quads.setMatrixAt(i, this.m);
    this.info.setXYZ(i, cr, cg, cb);
  }
  add(x: number, z: number, r: number, color: number, q: number, power = 1, on?: () => number): Lamp {
    const l: Lamp = { x, z, r, color: new THREE.Color(color), q, power, on };
    this.lamps.push(l);
    return l;
  }
  render(gl: THREE.WebGLRenderer, night: number, power: readonly number[], moving: readonly Lamp[]): void {
    let n = 0;
    for (const list of [this.lamps, moving])
      for (const l of list) {
        const k = l.power * (l.on ? l.on() : night) * (l.q >= 0 ? power[l.q]! : 1);
        if (k < 0.004 || n >= MAX) continue;
        this.c.copy(l.color).multiplyScalar(k);
        this.put(n++, l.x, l.z, l.r, this.c.r, this.c.g, this.c.b);
      }
    this.quads.count = n;
    this.quads.instanceMatrix.needsUpdate = true;
    this.info.needsUpdate = true;
    this.draw(gl, this.scene, this.rt, true);
  }
  private draw(gl: THREE.WebGLRenderer, s: THREE.Scene, rt: THREE.WebGLRenderTarget, clear: boolean): void {
    const prev = gl.getRenderTarget(), auto = gl.autoClear;
    const cc = gl.getClearColor(new THREE.Color()), ca = gl.getClearAlpha();
    gl.setRenderTarget(rt);
    gl.autoClear = false;
    if (clear) {
      gl.setClearColor(0, 1);
      gl.clear(true, false, false);
    }
    gl.render(s, this.cam);
    gl.setRenderTarget(prev);
    gl.autoClear = auto;
    gl.setClearColor(cc, ca);
  }

  /** Schneedecke der Straßen fortschreiben und Spuren hineinfahren. */
  snow(gl: THREE.WebGLRenderer, level: number, fall: number, dt: number, tracks: readonly { x: number; z: number; ry: number; w: number; l: number; k: number }[]): void {
    const m = this.snowQuad.material;
    const pass = (v: number, src: THREE.BlendingDstFactor | THREE.BlendingSrcFactor, dst: THREE.BlendingDstFactor) => {
      m.uniforms.v!.value = v;
      m.blendSrc = src as THREE.BlendingSrcFactor;
      m.blendDst = dst;
      this.draw(gl, this.snowScene, this.road, false);
    };
    if (!this.started) {
      this.started = true;
      pass(level, THREE.OneFactor, THREE.ZeroFactor);
    }
    if (fall > 0.01) pass(fall * 0.03 * dt, THREE.OneMinusDstColorFactor, THREE.OneFactor);
    else pass(1 - 0.002 * dt, THREE.ZeroFactor, THREE.SrcColorFactor);
    const n = Math.min(STAMPS, tracks.length);
    if (!n) return;
    for (let i = 0; i < n; i++) {
      const t = tracks[i]!;
      this.m.makeRotationZ(Math.PI / 2 - t.ry).scale(new THREE.Vector3(t.l / 2, t.w / 2, 1)).setPosition(t.x, t.z, 0);
      this.stamps.setMatrixAt(i, this.m);
      this.stampInfo.setX(i, t.k);
    }
    this.stamps.count = n;
    this.stamps.instanceMatrix.needsUpdate = true;
    this.stampInfo.needsUpdate = true;
    this.draw(gl, this.stampScene, this.road, false);
  }
}
