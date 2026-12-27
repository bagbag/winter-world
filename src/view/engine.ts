import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export type Quality = 'niedrig' | 'mittel' | 'hoch';
export const QUALITY: Record<Quality, { pixel: number; shadow: number; samples: number; dof: number; bloom: boolean; shadowEvery: number }> = {
  niedrig: { pixel: 1, shadow: 1024, samples: 0, dof: 0, bloom: true, shadowEvery: 3 },
  mittel: { pixel: 1.25, shadow: 2048, samples: 2, dof: 22, bloom: true, shadowEvery: 2 },
  hoch: { pixel: 2, shadow: 4096, samples: 4, dof: 44, bloom: true, shadowEvery: 1 },
};
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
const LEVELS = 5;

/** Zeichnet Szene → Tiefenunschärfe → sanftes Glühen → Tonwerte. */
export class Engine {
  readonly gl: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.5, 900);
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  quality: Quality = 'hoch';
  focus = 100;
  aperture = 1;
  /** Bereich um den Schärfepunkt, der ganz scharf bleibt: 0,4 heißt 40 % Abweichung in der Tiefe */
  sharp = 0.4;
  /** Größte Unschärfe als Anteil der Bildhöhe */
  blur = 0.006;
  exposure = 1;
  private main!: THREE.WebGLRenderTarget;
  private blurred!: THREE.WebGLRenderTarget;
  private chain: THREE.WebGLRenderTarget[] = [];
  private quad = new FullScreenQuad();
  private frame = 0;
  private dof = mat(
    /* glsl */ `varying vec2 vUv; uniform sampler2D tC,tD; uniform vec2 uPx; uniform float uNear,uFar,uFocus,uAp,uMax,uSharp;
    float lin(float d){ return uNear*uFar/(uFar-d*(uFar-uNear)); }
    float coc(float z){ float d=1.0-uFocus/z; return clamp(sign(d)*max(abs(d)-uSharp,0.0)*uAp,-1.0,1.0)*uMax; }
    void main(){
      vec3 c=texture2D(tC,vUv).rgb; float z=lin(texture2D(tD,vUv).r); float cc=abs(coc(z));
      float tot=1.0; float r=0.6; const float GA=2.39996323; float rad=uMax/float(TAPS)*1.0; float a=0.0;
      for(int i=0;i<TAPS;i++){ a+=GA; r=sqrt((float(i)+0.5)/float(TAPS))*uMax; vec2 o=vec2(cos(a),sin(a))*r;
        vec2 u=vUv+o*uPx; vec3 s=min(texture2D(tC,u).rgb,vec3(9.0)); float sz=lin(texture2D(tD,u).r); float sc=abs(coc(sz));
        if(sz>z) sc=min(sc,cc*2.0);
        float m=smoothstep(r-0.8,r+0.8,sc); c+=mix(c/tot,s,m); tot+=1.0; }
      gl_FragColor=vec4(c/tot,1.0); }`,
    { tC: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uNear: { value: 1 }, uFar: { value: 1 }, uFocus: { value: 1 }, uAp: { value: 1 }, uMax: { value: 8 }, uSharp: { value: 0 } },
    { TAPS: 44 },
  );
  private down = mat(
    `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uCut;
    void main(){ vec3 c=texture2D(tC,vUv).rgb*4.0; for(int i=0;i<4;i++){ vec2 o=vec2(float(i%2)*2.0-1.0,float(i/2)*2.0-1.0)*uPx; c+=texture2D(tC,vUv+o).rgb; } c/=8.0;
      if(uCut>0.0){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uCut,uCut*2.2,l); c=min(c,vec3(6.0)); } gl_FragColor=vec4(c,1.0); }`,
    { tC: { value: null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0 } },
  );
  private up = mat(
    `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; void main(){ vec3 c=vec3(0.0); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ float w=(x==0?2.0:1.0)*(y==0?2.0:1.0); c+=texture2D(tC,vUv+vec2(float(x),float(y))*uPx).rgb*w; } gl_FragColor=vec4(c/16.0,1.0); }`,
    { tC: { value: null }, uPx: { value: new THREE.Vector2() } },
  );
  private final = mat(
    /* glsl */ `varying vec2 vUv; uniform sampler2D tC,tB; uniform float uExp,uBloom,uAspect;
    vec3 aces(vec3 x){ x*=0.72; return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec3 c=texture2D(tC,vUv).rgb+texture2D(tB,vUv).rgb*uBloom; vec2 p=(vUv-0.5)*vec2(min(uAspect,1.6)/1.6,1.0); float v=1.0-smoothstep(0.35,0.95,length(p)*1.25)*0.62;
      c=aces(c*uExp*v); c=mix(vec3(dot(c,vec3(0.3,0.59,0.11))),c,1.10); c=pow(clamp(c,0.0,1.0),vec3(1.0/2.2)); c+=(h(gl_FragCoord.xy)-0.5)/255.0; gl_FragColor=vec4(c,1.0); }`,
    { tC: { value: null }, tB: { value: null }, uExp: { value: 1 }, uBloom: { value: 0.35 }, uAspect: { value: 1 } },
  );

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    this.gl.info.autoReset = false;
    this.gl.setClearColor(0x050608, 1);
    const s = this.sun.shadow;
    this.sun.castShadow = true;
    s.camera.left = -132;
    s.camera.right = 132;
    s.camera.top = 96;
    s.camera.bottom = -96;
    s.camera.near = 40;
    s.camera.far = 420;
    s.bias = -0.0004;
    s.normalBias = 0.08;
    s.radius = 2.2;
    this.scene.add(this.sun, this.sun.target, this.hemi);
  }

  setQuality(q: Quality): void {
    this.quality = q;
    const o = QUALITY[q];
    this.sun.shadow.mapSize.set(o.shadow, o.shadow);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    if (o.dof) {
      this.dof.defines.TAPS = o.dof;
      this.dof.needsUpdate = true;
    }
    this.resize();
  }
  resize(): void {
    const w = window.innerWidth, h = window.innerHeight, o = QUALITY[this.quality];
    let px = Math.min(window.devicePixelRatio, o.pixel);
    // Obergrenze für sehr große Bildschirme
    px = Math.min(px, Math.sqrt(5.2e6 / (w * h)));
    this.gl.setPixelRatio(px);
    this.gl.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const W = Math.round(w * px), H = Math.round(h * px);
    for (const t of [this.main, this.blurred, ...this.chain]) t?.dispose();
    this.main?.depthTexture?.dispose();
    const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.main = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: o.samples, depthTexture: depth });
    this.blurred = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
    this.chain = Array.from({ length: LEVELS }, (_, i) => new THREE.WebGLRenderTarget(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)), { type: THREE.HalfFloatType, depthBuffer: false }));
    this.final.uniforms.uAspect!.value = w / h;
  }
  get height(): number {
    return this.main.height;
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = m;
    this.gl.setRenderTarget(to);
    this.quad.render(this.gl);
  }
  render(): void {
    const o = QUALITY[this.quality], gl = this.gl;
    if (this.frame++ % o.shadowEvery === 0) gl.shadowMap.needsUpdate = true;
    gl.info.reset();
    gl.setRenderTarget(this.main);
    gl.clear();
    gl.render(this.scene, this.camera);
    let src = this.main;
    if (o.dof && this.aperture > 0.01) {
      const u = this.dof.uniforms;
      u.tC!.value = this.main.texture;
      u.tD!.value = this.main.depthTexture;
      (u.uPx!.value as THREE.Vector2).set(1 / this.main.width, 1 / this.main.height);
      u.uNear!.value = this.camera.near;
      u.uFar!.value = this.camera.far;
      u.uFocus!.value = this.focus;
      u.uAp!.value = this.aperture;
      u.uMax!.value = this.main.height * this.blur;
      u.uSharp!.value = this.sharp;
      this.pass(this.dof, this.blurred);
      src = this.blurred;
    }
    let from: THREE.WebGLRenderTarget = src;
    this.chain.forEach((t, i) => {
      this.down.uniforms.tC!.value = from.texture;
      (this.down.uniforms.uPx!.value as THREE.Vector2).set(1 / from.width, 1 / from.height);
      this.down.uniforms.uCut!.value = i === 0 ? 1.15 : 0;
      this.pass(this.down, t);
      from = t;
    });
    this.up.blending = THREE.AdditiveBlending;
    this.up.transparent = true;
    const auto = gl.autoClear;
    gl.autoClear = false;
    for (let i = LEVELS - 1; i > 0; i--) {
      const a = this.chain[i]!;
      this.up.uniforms.tC!.value = a.texture;
      (this.up.uniforms.uPx!.value as THREE.Vector2).set(1 / a.width, 1 / a.height);
      this.pass(this.up, this.chain[i - 1]!);
    }
    gl.autoClear = auto;
    this.final.uniforms.tC!.value = src.texture;
    this.final.uniforms.tB!.value = this.chain[0]!.texture;
    this.final.uniforms.uExp!.value = this.exposure;
    this.pass(this.final, null);
  }
}
