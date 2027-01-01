import * as THREE from 'three';
import { vorab } from './hochladen.ts';
import { abzug } from './kopie.ts';
import { GLSL_COMMON, U } from './material.ts';

/** Fenster mit räumlichem Innenleben: Zimmer, Lampe und Silhouetten entstehen im Shader. */
/** Schaltplätze (`house`): zuerst die Häuser nach Nummer, danach die Regeln der Areale */
export const SLOTS = 1024;
export type Win = { m: THREE.Matrix4; w: number; h: number; house: number; q: number; seed: number; kind: number };
export const KIND = { zufall: -1, baum: 0, bogen: 1, leser: 2, katze: 3, familie: 4, pflanze: 5, backstube: 6, regal: 7 } as const;

function atlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  const s = 128;
  c.width = s * 4;
  c.height = s * 2;
  const g = c.getContext('2d')!;
  const cell = (i: number, fn: () => void) => {
    g.save();
    g.translate((i % 4) * s, Math.floor(i / 4) * s);
    g.beginPath();
    g.rect(1, 1, s - 2, s - 2);
    g.clip();
    fn();
    g.restore();
  };
  const person = (x: number, y: number, k: number, coat: string, hair = '#3a241a') => {
    g.fillStyle = coat;
    g.beginPath();
    g.roundRect(x - 15 * k, y - 34 * k, 30 * k, 60 * k, 13 * k);
    g.fill();
    g.fillStyle = '#e8b48c';
    g.beginPath();
    g.arc(x, y - 46 * k, 13 * k, 0, 7);
    g.fill();
    g.fillStyle = hair;
    g.beginPath();
    g.arc(x, y - 50 * k, 13.5 * k, Math.PI, 0);
    g.fill();
  };
  cell(0, () => {
    g.fillStyle = '#1d4a2b';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(64, 10 + i * 20);
      g.lineTo(64 - 18 - i * 9, 46 + i * 22);
      g.lineTo(64 + 18 + i * 9, 46 + i * 22);
      g.fill();
    }
    g.fillStyle = '#5a3a22';
    g.fillRect(58, 110, 12, 14);
  });
  cell(1, () => {
    g.strokeStyle = '#7a4a22';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(64, 122, 46, Math.PI, 0);
    g.stroke();
    g.fillStyle = '#fff3d0';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      g.fillRect(62 + Math.cos(a) * 46, 104 + Math.sin(a) * 46, 5, 15);
    }
  });
  cell(2, () => {
    g.fillStyle = '#5b2f2a';
    g.beginPath();
    g.roundRect(26, 62, 62, 66, 14);
    g.fill();
    person(58, 98, 0.95, '#35506b', '#b9b2a6');
    g.fillStyle = '#efe6cf';
    g.fillRect(66, 78, 26, 18);
  });
  cell(3, () => {
    g.fillStyle = '#16121a';
    g.beginPath();
    g.ellipse(64, 106, 17, 22, 0, 0, 7);
    g.arc(64, 76, 13, 0, 7);
    g.moveTo(52, 70);
    g.lineTo(54, 54);
    g.lineTo(63, 64);
    g.moveTo(76, 70);
    g.lineTo(74, 54);
    g.lineTo(65, 64);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#16121a';
    g.beginPath();
    g.moveTo(78, 122);
    g.quadraticCurveTo(108, 122, 98, 92);
    g.stroke();
    g.fillStyle = '#ffd75e';
    g.fillRect(57, 73, 5, 4);
    g.fillRect(67, 73, 5, 4);
  });
  cell(4, () => {
    person(28, 92, 0.95, '#8c2f2b');
    person(100, 92, 0.95, '#2f5d4a', '#8a5a2c');
    person(64, 98, 0.7, '#c99a3a', '#6b3f22');
    g.fillStyle = '#6e4526';
    g.fillRect(12, 100, 104, 9);
    g.fillStyle = '#f7ead0';
    g.beginPath();
    g.ellipse(64, 99, 17, 5, 0, 0, 7);
    g.fill();
  });
  cell(5, () => {
    g.fillStyle = '#a24a2c';
    g.fillRect(48, 104, 32, 22);
    g.fillStyle = '#b8202c';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.ellipse(64 + Math.cos(i * 2.4) * 22, 84 + Math.sin(i * 1.7) * 17, 13, 7, i, 0, 7);
      g.fill();
    }
  });
  cell(6, () => {
    person(48, 92, 1, '#f3efe6', '#f3efe6');
    g.fillStyle = '#f3efe6';
    g.beginPath();
    g.ellipse(48, 32, 19, 12, 0, 0, 7);
    g.fill();
    g.fillStyle = '#7b4a26';
    g.fillRect(8, 98, 112, 9);
    g.fillStyle = '#c98a3e';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(70 + i * 15, 93, 9, 6, 0, 0, 7);
      g.fill();
    }
  });
  cell(7, () => {
    g.fillStyle = '#4a2f1c';
    g.fillRect(14, 20, 100, 108);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 9; x++) {
        g.fillStyle = ['#8c2f2b', '#35506b', '#c99a3a', '#2f5d4a', '#7d6a8c'][(x * 3 + y * 5) % 5]!;
        g.fillRect(19 + x * 10.3, 27 + y * 25 + ((x * 7) % 5), 8.5, 18 - ((x * 7) % 5));
      }
  });
  const t = abzug(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Windows {
  readonly mesh: THREE.InstancedMesh;
  private state = new Uint8Array(SLOTS * 4);
  private tex = new THREE.DataTexture(this.state, SLOTS, 1);
  private neu = false;

  constructor(list: Win[]) {
    const g = new THREE.PlaneGeometry(1, 1);
    const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 3);
    this.mesh = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...U, uAtlas: { value: atlas() }, uState: { value: this.tex } },
        vertexShader: `attribute vec4 iA; attribute vec3 iB; varying vec4 vA; varying vec3 vB; varying vec2 vQ; varying vec3 vRo; varying vec3 vPos; varying vec3 vWp;
        void main(){ vA=iA; vB=iB; vQ=uv; vec3 p=vec3(position.xy*iB.xy, 0.0);
          mat4 m = modelMatrix*instanceMatrix; vec4 w=m*vec4(p,1.0); vWp=w.xyz;
          mat3 r = mat3(m); vRo = transpose(r)*(cameraPosition - m[3].xyz); vPos=p;
          gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `${GLSL_COMMON}
        uniform sampler2D uAtlas, uState; varying vec4 vA; varying vec3 vB; varying vec2 vQ; varying vec3 vRo; varying vec3 vPos; varying vec3 vWp;
        void main(){
          vec2 S = vB.xy; vec4 st = texture2D(uState, vec2((vA.x+0.5)/${SLOTS}.0, 0.5));
          float on = st.r * uPower[int(vA.y+0.5)];
          float seed = vA.z; on *= step(0.16, fract(seed*7.31)) ;
          float tree = st.g;
          // Bei einem Tipp aufs Haus schaut aus jedem Fenster eine Katze.
          // Rahmen und Sprossen
          vec2 e = (0.5-abs(vQ-0.5))*S; float fr = 1.0-smoothstep(0.045,0.06,min(e.x,e.y));
          vec2 m = abs(vQ-vec2(0.5,0.60))*S; fr = max(fr, 1.0-smoothstep(0.018,0.03,min(m.x,m.y)));
          vec3 rd = normalize(vPos - vRo);
          // Zimmer: Quader hinter dem Fenster
          vec3 half3 = vec3(S.x*0.5+0.35, S.y*0.5+0.28, 0.0); float D = 1.35;
          vec3 inv = 1.0/(rd + vec3(1e-5));
          float tx = ((rd.x>0.0?half3.x:-half3.x)-vPos.x)*inv.x, ty=((rd.y>0.0?half3.y:-half3.y)-vPos.y)*inv.y, tz=(-D)*inv.z;
          float t = min(min(tx,ty),tz); vec3 h = vPos + rd*t;
          vec3 wall = mix(vec3(0.80,0.42,0.22), vec3(0.72,0.58,0.32), fract(seed*3.7)); wall = mix(wall, vec3(0.42,0.52,0.46), step(0.72,fract(seed*5.1)));
          vec3 c = wall; if (t==ty) c = rd.y<0.0 ? vec3(0.42,0.24,0.13) : vec3(0.85,0.74,0.6);
          if (t==tz) { c *= 0.94+0.12*step(0.5,fract(h.x*3.3)); vec2 p=(h.xy-vec2(half3.x*0.45*(fract(seed*9.0)-0.5),half3.y*0.35)); if(abs(p.x)<0.2&&abs(p.y)<0.15) c = mix(vec3(0.25,0.35,0.42),vec3(0.8,0.7,0.5),step(0.0,p.y+0.05*sin(p.x*20.0))); }
          float lamp = 1.0/(1.0+2.2*dot(h-vec3(0.0,half3.y*0.75,-D*0.5),h-vec3(0.0,half3.y*0.75,-D*0.5)));
          c *= 0.22+1.35*lamp;
          // Silhouettenebene
          float zp = -0.42; vec3 q = vPos + rd*((zp)*inv.z);
          float kind = vA.w; float glowTree = 0.0;
          if (kind < 0.5) kind = tree>0.5 ? 0.0 : 5.0;
          if (st.b > 0.5) kind = 3.0;
          float sz = min(S.y*1.0, 1.15);
          vec2 u = vec2(q.x/sz+0.5, (q.y + half3.y)/sz - 0.06);
          if (u.x>0.01&&u.x<0.99&&u.y>0.01&&u.y<0.99) {
            vec2 cell = vec2(mod(kind,4.0), floor(kind/4.0+0.01));
            vec4 s = texture2D(uAtlas, vec2((cell.x+u.x)/4.0, 1.0-(cell.y+1.0-u.y)/2.0));
            c = mix(c, s.rgb*(0.6+0.6*lamp), s.a);
            if (kind<0.5) { vec2 g=u*vec2(11.0,12.0); vec2 f=fract(g)-0.5; float r=h21(floor(g)+seed); float tw=0.75+0.25*sin(uTime*(0.8+r)*uTwinkle+r*20.0);
              glowTree = s.a*(1.0-smoothstep(0.12,0.26,length(f)))*step(0.55,r)*tw; }
            if (kind>0.5&&kind<1.5) { c += s.a*step(0.7,s.r)*vec3(1.2,0.8,0.35); }
          }
          // Vorhang, von beiden Seiten zu
          if (abs(vQ.x-0.5)*2.0 > 1.001-st.a) c = vec3(0.62,0.13,0.12)*(0.72+0.28*sin(vQ.x*S.x*46.0));
          vec3 warm = vec3(1.0,0.72,0.42)*1.12;
          vec3 lit = c*warm*on;
          vec3 tc = 0.5+0.5*cos(6.28*(h21(floor(q.xy*9.0)+seed)+vec3(0.0,0.33,0.67)));
          lit += glowTree*mix(vec3(1.0,0.7,0.3),tc,0.5)*2.4*step(0.5,vA.w<0.5?tree:0.0)*uPower[int(vA.y+0.5)]*max(uNight,0.3);
          // Glas
          float fres = 0.06+0.55*pow(max(1.0-abs(rd.z),0.0),3.0);
          vec3 glass = mix(vec3(0.055,0.075,0.11), vec3(0.42,0.50,0.60)*(0.35+0.4*vQ.y), uDay*0.75);
          vec3 col = mix(glass*(0.25+0.75*uDay)+c*0.10*uDay, lit, on) + fres*vec3(0.55,0.65,0.8)*uDay*0.45;
          float frost = smoothstep(0.32,0.0,min(e.x,e.y)+0.10*vnoise(vQ*14.0))*0.35; col = mix(col, vec3(0.8,0.88,1.0)*(0.06+0.6*uDay+0.25*on), frost*0.55);
          vec3 frame = vec3(0.86,0.83,0.76)*(vec3(0.9,0.88,0.84)*uDay*0.8+vec3(0.05,0.065,0.11)+lampLight(vWp,vec3(0.0,0.0,0.0))) + feuerAuf(vec3(0.86,0.83,0.76), vWp, vec3(0.0), 0.0);
          col = mix(col, frame, fr);
          gl_FragColor = vec4(applyMist(col,vWp,cameraPosition),1.0);
        }`,
      }),
      list.length,
    );
    list.forEach((w, i) => {
      this.mesh.setMatrixAt(i, w.m);
      const k = w.kind >= 0 ? w.kind : w.seed < 0.34 ? 0 : 1 + Math.floor(((w.seed * 13.7) % 1) * 5) + (w.seed > 0.9 ? 2 : 0);
      a.set([w.house, w.q, w.seed, k === 6 ? 7 : k], i * 4);
      if (w.kind === 6) a[i * 4 + 3] = 6;
      b.set([w.w, w.h, 0], i * 3);
    });
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 3));
    this.mesh.computeBoundingSphere();
    this.tex.needsUpdate = true;
    vorab(this.tex);
  }
  /** `katzen` und `vorhang` nur, wenn das Haus einen Tipp beantwortet */
  set(slot: number, lit: number, tree: number, katzen = 0, vorhang = 0): void {
    this.wert(slot * 4, lit);
    this.wert(slot * 4 + 1, tree);
    this.wert(slot * 4 + 2, katzen);
    this.wert(slot * 4 + 3, vorhang);
  }
  private wert(o: number, v: number): void {
    const alt = this.state[o];
    this.state[o] = v * 255;
    if (this.state[o] !== alt) this.neu = true;
  }
  flush(): void {
    if (this.neu) this.tex.needsUpdate = true;
    this.neu = false;
  }
}
