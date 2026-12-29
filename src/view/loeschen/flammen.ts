import * as THREE from 'three';
import { COACH_GLSL, INTERIOR_U } from '../interior.ts';
import { GLSL_COMMON, U } from '../material.ts';

/** So hoch über der Mitte des Kopfs endet eine Flamme mit dieser Kraft, und so hoch sitzt ihr Mund. Der Shader rechnet genauso. */
export const HÖHE = (kraft: number): number => 0.8 + 1.7 * kraft;
export const MUND = (kraft: number): number => 0.44 + 0.36 * kraft - 0.24 * (0.5 + 0.5 * Math.min(kraft, 1.25));

/** Eine Flamme, wie sie gerade aussieht. Längen in Kopfgrößen: Der Kopf ist rund 0,43 breit und 0,6 hoch. */
export type Flamme = {
  /** Wo sie wurzelt: die Mitte des Kopfs in der Welt, und so groß ist er */ x: number; y: number; z: number; s: number;
  /** 0 Funke, 1 voll, darüber wütend; in die Länge gezogen; eigene Zahl für die Bewegung */ kraft: number; streck: number; eigen: number;
  /** 0 am Kopf verwurzelt, 1 hat sich gelöst und schwebt als Tropfen */ los: number;
  /** So weit biegt sich ihre Spitze in der Welt, waagerecht; und wie tief eine Delle auf der Seite ist, von der sie sich wegbiegt */ bx: number; bz: number; delle: number;
  /** Augen offen 0…1,4, Mund breit und hoch, geschlossene Augen als Bogen, Lächeln als Bogen, Zunge heraus. 0…1 blendet das Gesicht ein. */
  augeL: number; augeR: number; mundX: number; mundY: number; zu: number; lächelt: number; zunge: number; gesicht: number;
};
/** Der Faden, an dem ein Funke noch kurz am Kopf hängt */
export type Faden = { von: THREE.Vector3; nach: THREE.Vector3; dicke: number };

const HAUPT = /* glsl */ `
  uniform float uRuhig; varying vec2 vP; varying vec4 vGr; varying vec3 vB; varying vec4 vG1, vG2; varying vec3 vW;
  float bewegt(){ return uTime*mix(1.0, 0.35, uRuhig); }`;
const VERTEX = /* glsl */ `${COACH_GLSL}
  attribute vec4 aOrt, aGr, aG1, aG2; attribute vec3 aBieg, aHoch;
  uniform float uTime; ${HAUPT}
  void main(){
    float kr = aGr.x, faden = step(1.5, aGr.w), H = (0.80 + 1.70*kr)*aGr.y;
    vec3 zu = normalize(cameraPosition - aOrt.xyz), oben = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    // Von oben gesehen richtet sie sich etwas zum Bild auf, sonst sähe man nur einen Punkt.
    vec3 up = faden > 0.5 ? normalize(aHoch) : normalize(vec3(0.0, 1.0, 0.0) + oben*0.55), seit = normalize(cross(up, zu));
    vec2 q = position.xy; float weit = faden > 0.5 ? 0.3 : 1.0 + 0.95*kr + length(aBieg.xy)*0.85;
    vP = faden > 0.5 ? vec2(q.x*weit, q.y*kr) : vec2(q.x*weit, mix(-1.35, H + 0.8, q.y));
    vGr = aGr; vG1 = aG1; vG2 = aG2;
    vB = vec3(dot(vec3(aBieg.x, 0.0, aBieg.y), seit), aBieg.z, H);
    vec3 p = aOrt.xyz + (seit*vP.x + up*vP.y)*aOrt.w; vW = p;
    gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
    // Sie umhüllt den Kopf: Gezeichnet wird sie dort, wo sie sitzt, in der Tiefe aber knapp davor.
    vec4 vor = projectionMatrix*viewMatrix*vec4(p + zu*0.62*aOrt.w, 1.0); gl_Position.z = vor.z/vor.w*gl_Position.w;
    if (inCoach(p.xz, 0.1) && p.y < uCoachBox.w) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const FRAGMENT = /* glsl */ `${GLSL_COMMON} ${HAUPT}
  float bogen(vec2 p, float r, float w){ float a = abs(length(p) - r); return max(a - w, p.y - 0.02); }
  float oval(vec2 p, vec2 r){ return (length(p/r) - 1.0)*min(r.x, r.y); }
  void main(){
    float kr = vGr.x, t = bewegt(), e = vGr.z, H = vB.z, los = min(vGr.w, 1.0);
    if (vGr.w > 1.5) {
      // Der Faden: dünn, am hellsten in der Mitte, reißt in der Mitte zuerst.
      float u = vP.y/kr, w = vGr.y*(0.35 + abs(u - 0.5)*1.5)*(1.0 + 0.3*sin(u*14.0 - t*20.0)), a = 1.0 - smoothstep(w*0.3, w, abs(vP.x + 0.05*sin(u*9.0 + t*14.0)));
      gl_FragColor = vec4(vec3(2.6, 1.15, 0.25)*a, a*0.7); return;
    }
    // Gebogen wird von der Wurzel an, als Bogen: Der Fuß bleibt am Kopf, und nichts wird schief.
    float krumm = clamp(vB.x/H*1.7, -1.75, 1.75)/H; vec2 m = vP;
    if (abs(krumm) > 0.02 && vP.y > 0.0) { float r = 1.0/krumm, q = r - vP.x; m = vec2(r - sign(r)*length(vec2(q, vP.y)), atan(vP.y*sign(r), q*sign(r))*r); }
    float y = m.y, hoch = clamp((y + 0.1)/H, 0.0, 1.3);
    float gh = (0.44 + 0.36*kr)*mix(1.0, 0.86, los)*(vGr.y*0.4 + 0.6), gs = 0.50 + 0.50*min(kr, 1.25), x = m.x, voll = smoothstep(0.1, 0.5, kr);
    float zug = t*(1.5 + 0.35*kr);
    float n1 = vnoise(vec2(x*1.5 + e*7.0, y*1.15 - zug)), n2 = vnoise(vec2(x*3.4 - e*3.0, y*2.3 - zug*1.7 + 9.0));
    x += (n1 - 0.5)*0.75*hoch*(0.5 + 0.5*kr);
    // Umriss: schmal am Kopf, bauchig, spitz. Unten leckt sie an den Seiten herunter.
    float B = 0.47 + 0.38*kr, hb = 0.12 + 0.44*kr, u = clamp((y - hb)/max(H - hb, 0.01), 0.0, 1.0);
    float w = mix(0.53, B, smoothstep(-0.15, hb, y));
    if (y > hb) w = B*pow(1.0 - u, 1.05)*(1.0 + 0.35*u);
    // Wo das Gesicht sitzt, bleibt sie breit.
    w = max(w, gs*0.60*(1.0 - smoothstep(0.25, 0.95, abs(y - gh)/gs)));
    float saum = -0.36 - 0.24*vnoise(vec2(x*5.0 + e, t*1.1)), fuss = smoothstep(saum - 0.12, saum + 0.2, y);
    // Gelöst schließt sie sich unten zum Tropfen.
    fuss = mix(fuss, smoothstep(-0.5, -0.3, y), los); w *= mix(1.0, y < hb ? sqrt(max(0.0, 1.0 - pow((y - hb)/(hb + 0.42), 2.0))) : 1.0, los);
    // Getroffen: Auf der Wasserseite fehlt ihr ein Stück.
    float seite = -sign(vB.x + 1e-4)*x; w -= vB.y*0.34*smoothstep(0.0, 0.3, seite)*exp(-pow((y - 0.25)*1.3, 2.0));
    float d = w - abs(x);
    // Zungen ringsum: Jede wächst, neigt sich, wird wieder kürzer, und keine wie die andere.
    for (int i = 0; i < 4; i++) { float k = float(i), s = i < 2 ? -1.0 : 1.0, au = mod(k, 2.0), z = 0.5 + 0.5*sin(t*(1.25 + 0.22*k) + e*9.0 + k*2.1);
      float y0 = hb*(0.85 - 0.25*au), lang = (H - y0)*(0.52 + 0.30*z - 0.20*au), v = (y - y0)/lang; if (v < -0.3 || v > 1.0) continue;
      float mitte = s*B*(0.38 + 0.22*au + (0.16 + 0.38*au)*v*v) + 0.09*B*sin(v*3.5 - t*2.2 + k*2.0)*max(v, 0.0);
      d = max(d, B*(0.33 - 0.04*au)*pow(1.0 - max(v, 0.0), 0.75)*smoothstep(-0.3, 0.12, v) - abs(x - mitte)); }
    // Oben reißt ab und zu ein Fetzen ab und verglüht.
    float ab = fract(t*0.42 + e*3.0), ay = H*(0.86 + 0.42*ab); d = max(d, (0.17*B + 0.05)*(1.0 - ab)*smoothstep(0.0, 0.2, ab)*(1.0 - los) - length(vec2(x - 0.12*sin(ab*5.0 + e*8.0), (y - ay)*0.6)));
    float f = d/B + (n2 - 0.5)*mix(0.08, 0.30, smoothstep(0.1, 0.9, u));
    f = min(f, 1.0)*fuss;
    float a = smoothstep(0.02, 0.30, f), warm = smoothstep(0.02, 0.75, f);
    // Das Gesicht sitzt im hellen Kern.
    vec2 g = vec2(m.x, y - gh)/gs;
    float kern = exp(-dot(g*vec2(1.0, 0.95), g*vec2(1.0, 0.95))*3.1);
    // Der Kopf darunter: Man sieht ihn als dunkle Glut durch die Flamme.
    float kopf = (1.0 - smoothstep(0.30, 0.47, length(vec2(vP.x, (y + 0.02)*0.78))))*(1.0 - los), glut = 0.5 + 0.5*vnoise(vP*6.0 + vec2(e, -t*0.5));
    vec3 c = mix(vec3(0.95, 0.10, 0.008), vec3(1.15, 0.30, 0.02), smoothstep(0.0, 0.40, warm));
    c = mix(c, vec3(1.25, 0.60, 0.06), smoothstep(0.40, 0.95, warm)*(1.0 - 0.6*u));
    c = mix(c, vec3(1.35, 0.94, 0.26), clamp(kern*1.1, 0.0, 1.0)*a);
    a *= mix(1.0, 0.72, smoothstep(0.35, 1.0, u));
    // Unten ein Hauch Blau, wo sie am Kopf ansetzt.
    float blau = (1.0 - smoothstep(-0.42, -0.12, y))*(1.0 - los)*(1.0 - smoothstep(0.1, 0.6, f))*smoothstep(0.46, 0.54, length(vec2(vP.x, (y + 0.02)*0.78)));
    c = mix(c, vec3(0.04, 0.15, 0.70), blau*0.6); a *= 1.0 - blau*0.6;
    float durch = kopf*(1.0 - smoothstep(0.35, 0.75, kern)*0.9)*smoothstep(0.45, -0.2, y);
    c = mix(c, vec3(0.75, 0.09, 0.01)*glut, durch*0.75); a = mix(a, a*0.62, durch);
    // Funken steigen auf und verglühen.
    float funke = 0.0;
    for (int i = 0; i < 3; i++) { float k = float(i), z = fract(t*(0.34 + 0.07*k) + e*1.7 + k*0.37), m = floor(t*(0.34 + 0.07*k) + e*1.7 + k*0.37);
      vec2 o = vec2((h21(vec2(m, k + e)) - 0.5)*1.1*B + sin(z*7.0 + k*2.0)*0.14 + vB.x*z, H*0.45 + z*(H*0.55 + 0.55)); funke += smoothstep(0.036, 0.010, distance(vec2(vP.x, vP.y), o))*(1.0 - z)*smoothstep(0.0, 0.2, z); }
    funke *= (1.0 - uRuhig)*voll*(1.0 - los);
    float px = max(fwidth(g.x), 0.004);
    if (vG2.w > 0.01) {
      vec3 dunkel = vec3(0.055, 0.012, 0.004); float da = 0.0; vec3 dc = dunkel;
      for (int i = 0; i < 2; i++) { float s = i == 0 ? -1.0 : 1.0, offen = i == 0 ? vG1.x : vG1.y; vec2 q = g - vec2(s*0.225, 0.13);
        float b = vG2.x > 0.5 && offen < 0.5 ? bogen(q - vec2(0.0, 0.04), 0.115, 0.03) : oval(q, vec2(0.105*max(1.0, offen), 0.16*max(0.17, offen)));
        float m = 1.0 - smoothstep(-px, px, b); da = max(da, m);
        if (offen > 0.5) dc = mix(dc, vec3(2.2), 1.0 - smoothstep(-px, px, length(q - vec2(-0.032, 0.062*offen)) - 0.036)); }
      vec2 q = g - vec2(0.0, -0.17); float m;
      if (vG2.y > 0.5) m = 1.0 - smoothstep(-px, px, bogen(q - vec2(0.0, 0.05), 0.13, 0.028));
      else { vec2 r = vec2(0.15*vG1.z, 0.155*vG1.w); m = 1.0 - smoothstep(-px, px, oval(q, r)); dc = mix(dc, vec3(1.25, 0.20, 0.17), m*(1.0 - smoothstep(-px, px, oval(q + vec2(0.0, r.y*0.62), r*vec2(0.68, 0.6))))); }
      da = max(da, m);
      if (vG2.z > 0.02) { float z = 1.0 - smoothstep(-px, px, oval(q + vec2(0.0, 0.05 + 0.10*vG2.z), vec2(0.085, 0.04 + 0.13*vG2.z))); dc = mix(dc, vec3(1.35, 0.22, 0.19), z); da = max(da, z); }
      for (int i = 0; i < 2; i++) c = mix(c, vec3(1.9, 0.42, 0.10), 0.5*exp(-dot(g - vec2(i == 0 ? -0.37 : 0.37, -0.09), g - vec2(i == 0 ? -0.37 : 0.37, -0.09))*90.0)*vG2.w);
      c = mix(c, dc, da*vG2.w); a = max(a, da*vG2.w*smoothstep(0.0, 0.1, a));
    }
    // Am Tag ist die Sonne heller als jede Flamme: Dort deckt sie mehr und strahlt weniger.
    float mitte = clamp(kern*1.25, 0.0, 1.0);
    c *= mix(mix(vec3(1.75, 1.22, 0.9), vec3(1.0, 0.90, 0.70), mitte), mix(vec3(1.12, 0.92, 0.8), vec3(0.88), mitte), uDay);
    // Der Schein ringsum: Er legt sich nur auf, deckt nichts zu, und trägt sie bis in die Ferne.
    vec2 hofP = vec2(vP.x - vB.x*0.4, vP.y - gh)/vec2(0.62 + 0.50*kr, 0.80 + 0.72*kr); float hof = exp(-dot(hofP, hofP)*1.7)*(0.75 + 0.25*n1);
    vec2 rand = vec2(1.0 - abs(vP.x)/(1.0 + 0.95*kr + abs(vB.x)*0.8), min(vP.y + 1.35, H + 0.8 - vP.y)); hof *= smoothstep(0.0, 0.35, rand.x)*smoothstep(0.0, 0.5, rand.y); a = clamp(a*mix(0.9, 1.0, uDay), 0.0, 1.0);
    vec3 schein = vec3(1.0, 0.27, 0.03)*hof*mix(0.62, 0.16, uDay)*(1.0 - a);
    if (a + funke + hof < 0.01) discard;
    gl_FragColor = vec4(schein + c*a*(1.0 - funke) + vec3(3.0, 1.3, 0.3)*funke, max(a*(1.0 - 0.12*u), funke));
  }`;

/**
 * Alle Flammen in einem Aufruf: je eine Tafel, die zur Kamera schaut, und alles darauf rechnet der Shader, auch das Gesicht. So lecken Zungen am Kopf
 * herunter, der Kopf glüht durch, und aus der Ferne ist es dieselbe Flamme ohne Gesicht.
 */
export class Flammen {
  readonly mesh: THREE.Mesh;
  private readonly g = new THREE.InstancedBufferGeometry();
  private readonly a: Record<'aOrt' | 'aGr' | 'aG1' | 'aG2' | 'aBieg' | 'aHoch', THREE.InstancedBufferAttribute>;
  private readonly ruhig = { value: 0 };
  private n = 0;

  private readonly raum: number;

  constructor(raum: number) {
    this.raum = raum;
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)).setIndex([0, 1, 2, 0, 2, 3]);
    const neu = (n: number): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(raum * n), n).setUsage(THREE.DynamicDrawUsage);
    this.a = { aOrt: neu(4), aGr: neu(4), aG1: neu(4), aG2: neu(4), aBieg: neu(3), aHoch: neu(3) };
    for (const [k, v] of Object.entries(this.a)) this.g.setAttribute(k, v);
    this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({
      uniforms: { ...U, ...INTERIOR_U, uRuhig: this.ruhig }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    // Nach allem Rauch (4): Ihr Gesicht bleibt immer klar.
    this.mesh.renderOrder = 4.1;
  }
  /** Zeichnet genau diese, die fernste zuerst. */
  zeige(l: Flamme[], fäden: readonly Faden[], auge: THREE.Vector3, ruhig: boolean): void {
    const weit = (f: Flamme): number => (f.x - auge.x) ** 2 + (f.y - auge.y) ** 2 + (f.z - auge.z) ** 2, { a } = this;
    this.ruhig.value = ruhig ? 1 : 0;
    this.n = 0;
    for (const { von, nach, dicke } of fäden) {
      if (this.n >= this.raum) break;
      const i = this.n++;
      a.aOrt.setXYZW(i, von.x, von.y, von.z, 1);
      a.aGr.setXYZW(i, von.distanceTo(nach), dicke, 0, 2);
      a.aBieg.setXYZ(i, 0, 0, 0);
      a.aHoch.setXYZ(i, nach.x - von.x, nach.y - von.y, nach.z - von.z);
    }
    for (const f of l.sort((p, q) => weit(q) - weit(p))) {
      if (this.n >= this.raum) break;
      const i = this.n++;
      a.aOrt.setXYZW(i, f.x, f.y, f.z, f.s);
      a.aGr.setXYZW(i, f.kraft, f.streck, f.eigen, f.los);
      a.aBieg.setXYZ(i, f.bx, f.bz, f.delle);
      a.aHoch.setXYZ(i, 0, 1, 0);
      a.aG1.setXYZW(i, f.augeL, f.augeR, f.mundX, f.mundY);
      a.aG2.setXYZW(i, f.zu, f.lächelt, f.zunge, f.gesicht);
    }
    this.g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) for (const v of Object.values(a)) v.clearUpdateRanges(), v.addUpdateRange(0, this.n * v.itemSize), (v.needsUpdate = true);
  }
}
