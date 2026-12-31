import * as THREE from 'three';
import { INTERIOR_U } from '../interior.ts';
import { U } from '../material.ts';
import type { Cabin, Mirrored } from './types.ts';

/** So viele Leute, Lampen, Bänke und Scheiben spiegeln sich höchstens. */
const FOLK = 10, LAMPS = 8, BLOCKS = 14, PANES = 12;

/**
 * Alle Scheiben eines Wagens in einem Netz. Was sich darin spiegelt, ist nicht noch einmal gezeichnet: Der Shader verfolgt
 * den gespiegelten Strahl durch einen vereinfachten Wagen aus Wänden, Bänken, Lampen und Leuten.
 */
export class Glass {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly who = Array.from({ length: FOLK }, () => new THREE.Vector4(0, 0, 0, 0));
  private readonly coat = Array.from({ length: FOLK }, () => new THREE.Color());
  private readonly hat = Array.from({ length: FOLK }, () => new THREE.Color());

  constructor(c: Pick<Cabin, 'panes' | 'blocks' | 'walls'> & { readonly room: Pick<Cabin['room'], 'box' | 'lights'> }) {
    const pos: number[] = [], at: number[] = [], half: number[] = [], index: number[] = [];
    c.panes.forEach((p, i) => {
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        pos.push(p.x + (p.end ? (u * p.w) / 2 : 0), p.y + (v * p.h) / 2, p.z + (p.end ? 0 : (u * p.w) / 2));
        at.push((u * p.w) / 2, (v * p.h) / 2);
        half.push(p.w / 2, p.h / 2);
      }
      const o = i * 4;
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2));
    g.setAttribute('aHalf', new THREE.Float32BufferAttribute(half, 2));
    g.setIndex(index);
    const { box: b, lights } = c.room, vec = (v: readonly [number, number, number]) => new THREE.Vector3(...v), away = new THREE.Vector3(0, -99, 0);
    const fill = <T>(l: readonly T[], n: number, none: T): T[] => {
      if (l.length > n) throw new Error(`Spiegelung im Zugfenster: höchstens ${n}, hier ${l.length}`);
      return Array.from({ length: n }, (_, i) => l[i] ?? none);
    };
    const blocks = <T>(f: (q: Cabin['blocks'][number]) => T, none: T) => ({ value: fill(c.blocks.map(f), BLOCKS, none) });
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
      uniforms: {
        uNight: U.uNight, uDay: U.uDay, uCover: U.uCover, uHazeCol: U.uHazeCol, uCoachDark: INTERIOR_U.uCoachDark, uCoachLamp: INTERIOR_U.uCoachLamp,
        uLo: { value: new THREE.Vector3(b.x0, b.y0, b.z0) }, uHi: { value: new THREE.Vector3(b.x1, b.y1, b.z1) },
        uLamp: { value: fill(lights.filter((l) => l.kind === 'lampe').map((l) => vec(l.at)), LAMPS, away) },
        uFrom: blocks((q) => vec(q.from), away), uTo: blocks((q) => vec(q.to), away), uTone: blocks((q) => new THREE.Color(q.color), new THREE.Color()),
        uLow: { value: new THREE.Color(c.walls.low) }, uHigh: { value: new THREE.Color(c.walls.high) }, uSill: { value: c.walls.sill },
        uPane: { value: fill(c.panes.filter((p) => !p.end).map((p) => new THREE.Vector4(p.z, p.y, p.w / 2, p.h / 2)), PANES, new THREE.Vector4(0, 0, 0, 0)) },
        uWho: { value: this.who }, uCoat: { value: this.coat }, uHat: { value: this.hat },
      },
      vertexShader: /* glsl */ `attribute vec2 aAt, aHalf; varying vec2 vAt; varying vec3 vP, vE; flat varying vec2 vHalf;
        void main(){ vAt=aAt; vHalf=aHalf; vP=position; vE=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `varying vec2 vAt; varying vec3 vP, vE; flat varying vec2 vHalf;
        uniform float uNight, uDay, uCoachDark, uCoachLamp, uCover, uSill; uniform vec3 uHazeCol, uLo, uHi, uLow, uHigh, uLamp[${LAMPS}], uFrom[${BLOCKS}], uTo[${BLOCKS}], uTone[${BLOCKS}], uCoat[${FOLK}], uHat[${FOLK}];
        uniform vec4 uPane[${PANES}], uWho[${FOLK}];
        float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
        float ball(vec3 o, vec3 d, vec3 c, vec3 r){ o=(o-c)/r; d/=r; float a=dot(d,d), b=dot(o,d), q=b*b-a*(dot(o,o)-1.0); return q<0.0 || b>0.0 ? 1e9 : (-b-sqrt(q))/a; }
        // Licht von der Decke, nach unten dunkel, am Umriss verläuft es
        float lit(vec3 n, vec3 d){ n=normalize(n); return (0.18+0.95*smoothstep(-0.5,1.0,n.y))*smoothstep(0.0,0.6,-dot(n,d)); }
        float night, day;
        vec3 room(vec3 o, vec3 d){
          vec3 inv=1.0/(d+vec3(1e-5)), far=max((uLo-o)*inv,(uHi-o)*inv), c; float t=min(far.x,min(far.y,far.z)); vec3 p=o+d*t;
          if (t==far.x) { c=p.y<uSill ? uLow : uHigh; for (int i=0;i<${PANES};i++) { vec2 q=abs(p.zy-uPane[i].xy)-uPane[i].zw; if (max(q.x,q.y)<0.0) c=vec3(0.0); } }
          else c = t==far.y ? (d.y>0.0 ? uHigh*0.6 : uLow*0.3) : uLow;
          for (int i=0;i<${BLOCKS};i++) { vec3 a=(uFrom[i]-o)*inv, b=(uTo[i]-o)*inv, n=min(a,b), f=max(a,b); float x=max(n.x,max(n.y,n.z)); if (x>0.0 && x<min(f.x,min(f.y,f.z)) && x<t) { t=x; c=uTone[i]*(0.45+0.75*smoothstep(uFrom[i].y,uTo[i].y,o.y+d.y*x)); } }
          for (int i=0;i<${FOLK};i++) { vec4 w=uWho[i]; if (w.w<0.1) continue; float s=w.w, x;
            x=ball(o,d,w.xyz+vec3(0.0,0.50,0.0)*s,vec3(0.22,0.36,0.20)*s); if (x<t) { t=x; c=uCoat[i]*lit(o+d*x-w.xyz-vec3(0.0,0.50,0.0)*s,d); }
            x=ball(o,d,w.xyz+vec3(0.0,0.88,0.0)*s,vec3(0.165)*s); if (x<t) { t=x; c=vec3(0.80,0.52,0.38)*lit(o+d*x-w.xyz-vec3(0.0,0.88,0.0)*s,d); }
            x=ball(o,d,w.xyz+vec3(0.0,0.98,0.0)*s,vec3(0.185,0.15,0.185)*s); if (x<t) { t=x; c=uHat[i]*lit(o+d*x-w.xyz-vec3(0.0,0.98,0.0)*s,d); } }
          vec3 sum=c*(vec3(1.0,0.76,0.48)*night*0.55+uHazeCol*0.5*day);
          for (int i=0;i<${LAMPS};i++) { vec3 q=uLamp[i]-o; float b=dot(q,d), m=length(q-d*b); if (b>0.0 && b<t+0.25) sum+=vec3(1.0,0.78,0.5)*(smoothstep(0.075,0.045,m)*2.6+exp(-m*m*90.0)*0.3)*night; }
          return sum; }
        void main(){
          night=uCoachLamp; day=uDay*(1.0-uCoachDark);
          vec3 d=normalize(vP-vE), glow=vec3(0.0);
          // Im Tunnel wird die Scheibe zum Spiegel: Draußen tritt zurück, und da sitzt man selbst.
          // An den Stirnscheiben steht das Pult davor, dort spiegelt nichts.
          if (abs(vE.x)<abs(vP.x)) glow=room(vP-vec3(sign(vP.x)*0.03,0.0,0.0),vec3(-d.x,d.yz))*(0.075+0.9*pow(1.0-abs(d.x),5.0))*mix(0.7,1.25,night)*(1.0+uCoachDark);
          // Eisblumen wachsen vom Rand herein, unten am weitesten.
          vec2 e=vHalf-abs(vAt); float rim=min(e.x,e.y+0.05*step(0.0,vAt.y)), q=vP.z*sign(vP.x);
          float fern=vn(vec2(q,vP.y)*22.0)*0.6+vn(vec2(q+vP.y,vP.y-q)*61.0)*0.4, f=smoothstep(0.0,1.0,(0.055+0.045*uCover+(fern-0.5)*0.13-rim)/0.05);
          float a=f*(0.45+0.4*fern); vec3 ice=mix(vec3(0.95,0.68,0.42)*0.22,uHazeCol*1.5+0.12,day);
          gl_FragColor=vec4(glow+ice*a,mix(a,1.0,0.64*uCoachDark)); }`,
    }));
    this.mesh.frustumCulled = false;
    // Nach dem Schnee (5): Die Flocken fallen draußen.
    this.mesh.renderOrder = 6;
  }
  show(list: readonly Mirrored[]): void {
    this.who.forEach((v, i) => {
      const p = list[i];
      if (!p) return void v.set(0, 0, 0, 0);
      v.set(p.x, p.y, p.z, p.size);
      this.coat[i]!.set(p.coat);
      this.hat[i]!.set(p.hat);
    });
  }
}
