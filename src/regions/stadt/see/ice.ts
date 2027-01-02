import * as THREE from 'three';
import { TAU, makeRng } from '../../../core/math.ts';
import { abgeben, stift } from '../../../view/kopie.ts';
import { paint } from '../../../view/material.ts';
import { LAKE, lakeDist, poi, walk } from '../../../world/layout.ts';
import { HOLE, HOLE_R, RINK } from './masse.ts';

/*
 * Eis mit Tiefe. Eine Karte über den ganzen See trägt im Rotkanal den Abstand zum nächsten Riss,
 * im Grünkanal den zur nächsten Kufenspur und im Blaukanal Pulverschnee. Abstände statt Striche
 * bleiben auch aus der Nähe scharf. Blasen und Schneeränder rechnet das Material selbst.
 */
const X0 = LAKE.x - 24, Z0 = LAKE.z - 16, SX = 48, SZ = 32;

/** Kante der geräumten Bahn, als Anteil der Seeachsen. Die Läufer der Simulation fahren zwischen 0,30 und 0,69. */
export const LANE = { inner: 0.255, outer: 0.76 } as const;
/** Innenkante unter dem Winkel a: Die Insel in der Mitte ist nur ungefähr rund, sie wurde ja umfahren, nicht gezeichnet. */
export const island = (a: number): number => LANE.inner - 0.045 - 0.032 * Math.sin(a * 2 + 0.9) - 0.013 * Math.sin(a * 5 + 2);

export type IceState = {
  /** x, z und Blickrichtung des Wals, w ungenutzt: dieselbe Lage wie `whale` in ground.ts */
  readonly whale: THREE.IUniform<THREE.Vector4>;
  /** 0…1 Leuchten bei Nacht, `events.deep` */
  readonly deep: THREE.IUniform<number>;
  /** 0…1: Ist der Wal im See? In G11 zieht er um, dann fehlt auch der Schatten bei Tag. */
  readonly present: THREE.IUniform<number>;
  /** 0 frisch gefegt … 1 zerkratzt. 0 nimmt Kufenspuren und Pulverschnee weg. */
  readonly wear: THREE.IUniform<number>;
};

/**
 * Risse rot, Kufenspuren grün, Pulver blau. Risse und Spuren sind gut fünftausend kurze Strecken, die zur Mitte hin heller werden. Gerechnet statt gemalt:
 * Als Striche waren es 49.000, jeder mit `lighten`. In diesem Schritt verlor ein Pixel 7 (Mali-G710) beim Laden die Grafik.
 */
function iceMap(size: number): THREE.DataTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = Math.round((size * SZ) / SX);
  const g = stift(c, { alpha: false }), k = size / SX, rng = makeRng(1911);
  g.scale(k, k);
  g.translate(-X0, -Z0);
  const { width: W, height: H } = c, rot = new Uint8Array(W * H), grün = new Uint8Array(W * H);
  type P = readonly [number, number];
  /** Strecke mit rundem Ende, in der Mitte `peak`, am Rand bei `r` null. Wo sich Strecken treffen, gilt die hellere. */
  const strecke = (ziel: Uint8Array, [ax, az]: P, [bx, bz]: P, r: number, peak: number): void => {
    const x0 = (ax - X0) * k, y0 = (az - Z0) * k, dx = (bx - ax) * k, dy = (bz - az) * k, q = dx * dx + dy * dy || 1, weit = Math.max(r * k, 0.8);
    for (let y = Math.max(0, Math.floor(Math.min(y0, y0 + dy) - weit)), yn = Math.min(H - 1, Math.ceil(Math.max(y0, y0 + dy) + weit)); y <= yn; y++)
      for (let x = Math.max(0, Math.floor(Math.min(x0, x0 + dx) - weit)), xn = Math.min(W - 1, Math.ceil(Math.max(x0, x0 + dx) + weit)); x <= xn; x++) {
        const u = x + 0.5 - x0, v = y + 0.5 - y0, t = Math.min(1, Math.max(0, (u * dx + v * dy) / q)), w = 255 * peak * (1 - Math.hypot(u - dx * t, v - dy * t) / weit), i = y * W + x;
        if (w > ziel[i]!) ziel[i] = Math.round(w);
      }
  };

  // Risse: lange Brüche von Ufer zu Ufer, die sich verzweigen
  const crack = (x: number, z: number, a: number, len: number, peak: number, depth: number): void => {
    const p: P[] = [[x, z]];
    let q = a;
    for (let l = 0; l < len; l += 0.45) {
      q += (rng() - 0.5) * 0.3 + (rng() < 0.09 ? (rng() - 0.5) * 1.1 : 0) + (a - q) * 0.12;
      x += Math.cos(q) * 0.45;
      z += Math.sin(q) * 0.45;
      p.push([x, z]);
      if (depth < 3 && rng() < 0.055) crack(x, z, q + (rng() < 0.5 ? -1 : 1) * rng.range(0.45, 1.15), len * rng.range(0.16, 0.42), peak * 0.97, depth + 1);
    }
    // Zur Spitze hin läuft der Riss haarfein aus. Sterne beginnen in der Mitte, Seitenrisse an ihrem Hauptriss: dort sind sie am breitesten.
    for (let i = 1; i < p.length; i++) strecke(rot, p[i - 1]!, p[i]!, 0.32, peak * (1 - 0.1 * ((i - 0.5) / (p.length - 1)) ** 1.5));
  };
  for (let i = 0; i < 9; i++) {
    const a = rng() * TAU, b = a + Math.PI + rng.range(-0.9, 0.9), P = [Math.cos(a) * LAKE.rx, Math.sin(a) * LAKE.rz], Q = [Math.cos(b) * LAKE.rx, Math.sin(b) * LAKE.rz];
    crack(LAKE.x + P[0]!, LAKE.z + P[1]!, Math.atan2(Q[1]! - P[1]!, Q[0]! - P[0]!), rng.range(9, 34), 1, 0);
  }
  // Sterne im Eis: Hier hat sich jemand hingesetzt, ohne es vorzuhaben
  for (const [x, z] of [[84.6, 26.4], [71.2, 42], [90.2, 36.8], [66.8, 32.4], [96.6, 34.4]] as const) for (let i = 0; i < 7; i++) crack(x, z, (i / 7) * TAU + rng() * 0.5, rng.range(0.7, 1.7), 1, 3);

  // Kufenspuren. Schwächere Striche verschwinden zuerst, wenn gefegt wird.
  const trace = (p: readonly P[], peak: number): void => {
    // Zu den Enden hin leichter: Die Kufe setzt auf und hebt ab
    for (let i = 1; i < p.length; i++) {
      const t = (i - 0.5) / (p.length - 1), k1 = Math.min(1, t * 5, (1 - t) * 5);
      strecke(grün, p[i - 1]!, p[i]!, 0.15, peak * (0.55 + 0.45 * k1));
    }
  };
  for (let i = 0; i < 180; i++) {
    let m = rng.range(LANE.inner + 0.03, LANE.outer - 0.03), a = rng() * TAU;
    const span = rng.range(0.25, 1.5), drift = rng.range(-0.07, 0.07), sway = rng.range(0, 0.016), f = rng.range(3, 7), p: P[] = [];
    for (let t = 0; t <= 1; t += 0.05) {
      m += drift * 0.05;
      a += span * 0.05;
      const r = Math.min(LANE.outer - 0.02, Math.max(LANE.inner + 0.02, m)) + Math.sin(t * f * 2) * sway;
      p.push([LAKE.x + Math.cos(a) * LAKE.rx * r, LAKE.z + Math.sin(a) * LAKE.rz * r]);
    }
    trace(p, rng.range(0.5, 1));
  }
  // Achten der Pirouetten-Petra, Kreuz und Quer der Kinder am Tor
  for (let i = 0; i < 6; i++) {
    const b = i * 1.05 + rng() * 0.4, x = LAKE.x + Math.cos(b) * LAKE.rx * 0.5, z = LAKE.z + Math.sin(b) * LAKE.rz * 0.5, r = rng.range(0.6, 1.3), a = rng() * TAU, p: P[] = [];
    for (let t = 0; t <= 1.001; t += 0.02) { const u = t * TAU, q = Math.sin(u) * r * 1.5, s = Math.sin(u * 2) * r * 0.6; p.push([x + q * Math.cos(a) - s * Math.sin(a), z + q * Math.sin(a) + s * Math.cos(a)]); }
    trace(p, 0.95);
  }
  for (let i = 0; i < 46; i++) {
    let x = RINK.x + rng.range(-1.7, 1.7), z = RINK.z + rng.range(-3.6, 3.6), a = rng() * TAU;
    const bend = rng.range(-0.5, 0.5), p: P[] = [];
    for (let t = 0; t < 9; t++) {
      p.push([x, z]);
      a += bend * 0.4;
      x = Math.min(RINK.x + 1.8, Math.max(RINK.x - 1.8, x + Math.cos(a) * 0.32));
      z = Math.min(RINK.z + 3.9, Math.max(RINK.z - 3.9, z + Math.sin(a) * 0.32));
    }
    trace(p, rng.range(0.5, 1));
  }
  const eis = walk[poi.eis!]!;
  // Vom Einstieg biegt jeder in seine Bahn ein
  for (let i = 0; i < 15; i++) {
    const m = rng.range(0.36, 0.72), side = rng() < 0.7 ? 1 : -1, from = [eis.x + rng.range(-0.7, 0.6), eis.z + rng.range(0.4, 1.4)], p: P[] = [];
    for (let t = 0; t <= 1.001; t += 0.05) {
      const a = -1.34 + side * t * 0.55, e = t * t * (3 - 2 * t);
      p.push([from[0]! + (LAKE.x + Math.cos(a) * LAKE.rx * m - from[0]!) * e, from[1]! + (LAKE.z + Math.sin(a) * LAKE.rz * m - from[1]!) * e]);
    }
    trace(p, rng.range(0.6, 1));
  }

  // Besenstriche: Pulver in Bögen entlang der Bahn
  g.lineCap = 'round';
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 300; i++) {
    const m = rng.range(LANE.inner, LANE.outer), a = rng() * TAU, l = rng.range(0.1, 0.55);
    const w = rng.range(0.1, 0.5), v = rng.range(0.02, 0.07);
    // Weiche Ränder: von breit nach schmal und von lang nach kurz übereinander
    for (let q = 1; q <= 5; q++) {
      g.strokeStyle = `rgba(0,0,255,${v})`;
      g.lineWidth = w * (1.3 - q * 0.2);
      g.beginPath();
      g.ellipse(LAKE.x, LAKE.z, LAKE.rx * m, LAKE.rz * m, 0, a + l * 0.09 * q, a + l * (1 - 0.09 * q));
      g.stroke();
    }
  }
  const bild = g.getImageData(0, 0, W, H).data;
  for (let i = 0; i < rot.length; i++) {
    bild[i * 4] = rot[i]!;
    bild[i * 4 + 1] = grün[i]!;
  }
  const t = abgeben(new THREE.DataTexture(bild, W, H));
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  t.anisotropy = 8;
  return t;
}

const f1 = (v: number): string => v.toFixed(3);
const v2 = (x: number, z: number): string => `vec2(${f1(x)},${f1(z)})`;

const HEAD = /* glsl */ `
uniform sampler2D uIceMap; uniform vec4 uWhale; uniform float uDeep, uPresent, uWear;
float iceSnow, iceRough; vec3 iceGlow;
float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a, d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.0,1.0)); }
float ell(vec2 p, vec2 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.0)/max(k1,1e-4); }
vec3 iceTex(vec2 p){ return texture2D(uIceMap, (p-${v2(X0, Z0)})/${v2(SX, SZ)}).rgb; }
// Blasen: Je Zelle steigt ein Stapel auf und friert Schicht um Schicht fest.
float bubbles(vec2 p, float size, float gather, float layer){
  vec2 c=floor(p/size), f=p/size-c; float h=h21(c), h2=h21(c+37.1);
  float r=(0.06+0.17*h2*h2)*gather*(1.0-0.18*layer)*step(layer*0.24,h);
  if (r<0.012) return 0.0;
  float d=length(f-(0.28+0.44*vec2(h2,h21(c+11.7))));
  return smoothstep(r, r*0.86, d)*(0.42+0.58*smoothstep(r*0.55, r*0.95, d));
}`;

const FRAG = /* glsl */ `
vec2 p = vWp.xz;
if (distance(p, ${v2(HOLE.x, HOLE.z)}) < ${f1(HOLE_R)}) discard;
vec3 V3 = normalize(cameraPosition - vWp);
vec3 rd = refract(-V3, vec3(0.0,1.0,0.0), 0.7634);
vec2 slope = rd.xz / max(-rd.y, 0.2);
float px = length(fwidth(p));
float ring = length((p-${v2(LAKE.x, LAKE.z)})/${v2(LAKE.rx, LAKE.rz)});
// Der Seegrund liegt bei -0,9 und steigt am Ufer an
float shore = smoothstep(-0.86, -0.34, texture2D(uHeight, mapUv(p)).r);
float n = vnoise(p*0.23), n2 = vnoise(p*1.3+5.0), n3 = vnoise(p*5.0);

// Farbe aus zwei Tiefen: unten dunkel und wolkig, oben klar
float cloud = vnoise((p+slope*1.7)*0.31+3.0)*0.65 + vnoise((p+slope*0.9)*0.95)*0.35;
vec3 ice = mix(vec3(0.052,0.170,0.225), vec3(0.105,0.285,0.350), smoothstep(0.2,0.85,cloud));
ice = mix(ice, vec3(0.22,0.44,0.50), shore*0.7);

// Etwas Großes: bei Tag nur ein weicher Schatten, nachts leuchtet es
float body = 0.0; vec3 glow = vec3(0.0); vec2 toWhale = p - uWhale.xy;
if (uPresent > 0.001 && dot(toWhale,toWhale) < 220.0) {
  vec2 q = p + slope*1.25 - uWhale.xy; float ca=cos(uWhale.z), sa=sin(uWhale.z); q = vec2(q.x*ca+q.y*sa, -q.x*sa+q.y*ca);
  q.y += sin(uTime*0.9 + q.x*0.35)*0.035*(3.0-q.x);
  float taper = mix(1.0, 0.2, smoothstep(0.5,-6.0,q.x));
  float d = ell(q, vec2(6.2, 2.0*taper));
  d = min(d, ell(vec2(q.x+6.3, abs(q.y)-0.95)*mat2(0.86,0.5,-0.5,0.86), vec2(0.55,1.15)));
  d = min(d, ell(vec2(q.x-1.6, abs(q.y)-2.0)*mat2(0.8,0.6,-0.6,0.8), vec2(0.5,1.35)));
  body = 1.0 - smoothstep(-0.40,0.40,d);
  ice *= 1.0 - 0.70*body*uPresent*(1.0-uDeep);
  if (uDeep > 0.001) {
    float tight = 1.0 - smoothstep(-0.5,0.35,d), halo = exp(-max(d,0.0)*1.1)*(1.0-smoothstep(5.6,8.6,length(q)));
    float spots = smoothstep(0.80,0.93, vnoise(q*2.6))*tight;
    float eye = 1.0 - smoothstep(0.10,0.2, length(vec2(q.x-4.3, abs(q.y)-0.95)));
    glow = (vec3(0.04,0.34,0.40)*halo*0.5 + vec3(0.08,0.62,0.66)*tight*(0.30+0.35*smoothstep(-2.0,0.0,d)) + vec3(0.6,1.0,0.9)*spots*1.3 + vec3(1.0,0.95,0.7)*eye*1.6)*uDeep*uPresent;
  }
}

// Risse: oben ein scharfer Strich, darunter die Bruchfläche, sechs Schichten tief
vec3 tex = iceTex(p);
float wall = 0.0;
for (int i=1;i<7;i++){ float z=float(i)*0.085; vec2 q=p+slope*z; wall += smoothstep(0.80,0.98,iceTex(q).r)*(1.0-float(i)*0.13)*(0.35+0.9*vnoise(q*4.0+float(i))); }
float cut = smoothstep(0.86,0.96,tex.r)*(1.0-0.55*smoothstep(0.02,0.09,px));
ice = mix(ice, vec3(0.44,0.66,0.72), clamp(wall*0.15,0.0,0.6));
ice = mix(ice, vec3(0.80,0.90,0.94), cut*0.62);
ice += vec3(0.05,0.075,0.08)*tex.r*tex.r*smoothstep(0.03,0.16,px);

// Eingeschlossene Blasen, nur solange sie größer als ein Bildpunkt sind
float near = 1.0-smoothstep(0.02,0.075,px);
if (near > 0.0) {
  float gather = smoothstep(0.50,0.68, vnoise(p*0.42+19.0));
  // Wo der Wal ausgeatmet hat, sammeln sie sich unter dem Eis
  vec2 tail = toWhale - vec2(cos(uWhale.z),sin(uWhale.z))*4.6;
  gather = max(gather, uPresent*exp(-dot(tail,tail)*0.28));
  float b = 0.0;
  for (int i=0;i<4;i++){ float l=float(i); vec2 q=p+slope*(0.04+0.11*l); b += bubbles(q,0.62,gather,l)*(1.0-0.2*l) + 0.8*bubbles(q+31.7,0.27,gather,l)*(1.0-0.2*l); }
  ice = mix(ice, vec3(0.74,0.87,0.91), clamp(b*0.42,0.0,0.75)*near);
}

// Kufenspuren
float thin = mix(0.85,0.52,smoothstep(0.008,0.09,px)) + 0.62*(0.8-uWear);
float mark = smoothstep(thin, thin+0.10, tex.g)*(0.35+0.75*vnoise(p*2.3+4.0));
ice = mix(ice, vec3(0.74,0.86,0.92), mark*mix(0.62,0.42,smoothstep(0.02,0.2,px)));
ice = mix(ice, vec3(0.42,0.60,0.67), tex.g*0.16*uWear);

// Geräumt: die Bahn, der Einstieg, das Spielfeld der Kinder und Ansgars Trampelpfad
float wob = (n2-0.5)*0.030 + (n3-0.5)*0.012;
vec2 pn = (p-${v2(LAKE.x, LAKE.z)})/${v2(LAKE.rx, LAKE.rz)}; float pa = atan(pn.y,pn.x);
float isle = ${f1(LANE.inner - 0.045)} - 0.032*sin(pa*2.0+0.9) - 0.013*sin(pa*5.0+2.0);
float clear = smoothstep(-0.012,0.012,ring-isle+wob)*(1.0-smoothstep(${f1(LANE.outer - 0.012)},${f1(LANE.outer + 0.012)},ring+wob));
vec2 en = ${v2(walk[poi.eis!]!.x, walk[poi.eis!]!.z)};
clear = max(clear, 1.0-smoothstep(1.35,1.75, seg(p, en-vec2(0.0,0.6), en+vec2(-0.6,4.0))+wob*9.0));
vec2 rk = abs(p-${v2(RINK.x, RINK.z)}) - ${v2(RINK.w / 2 - 0.5, RINK.d / 2 - 0.5)};
clear = max(clear, 1.0-smoothstep(0.35,0.65, length(max(rk,0.0))+wob*8.0));
clear = max(clear, 1.0-smoothstep(0.8,1.2, seg(p, vec2(93.0,32.6), vec2(95.6,33.2))+wob*9.0));
clear = max(clear, 0.85*(1.0-smoothstep(0.3,0.75, seg(p, ${v2(HOLE.x, HOLE.z)}, vec2(66.0,37.4))+wob*9.0)));
clear = max(clear, 1.0-smoothstep(0.8,1.3, distance(p, ${v2(HOLE.x, HOLE.z)})+wob*9.0));
float drift = n*0.50 + n2*0.24 + n3*0.08 + shore*0.62 + uCover*0.20 + 0.10 + 0.22*(1.0-smoothstep(0.17,0.26,ring));
float open = smoothstep(0.50,0.74,drift);
float dust = clamp(tex.b*0.75*uWear + smoothstep(0.60,0.86, n2*0.6+n3*0.4)*0.16*uWear, 0.0, 0.55)*(0.55+0.6*uCover);
iceSnow = mix(open*0.95, max(dust, smoothstep(0.55,1.0,shore)*0.9), clear);
ice = mix(ice, vec3(0.80,0.86,0.95), iceSnow);
diffuseColor.rgb = ice;
iceRough = mix(0.16+0.30*max(mark*0.6,cut)+0.10*n3, 0.95, smoothstep(0.05,0.6,iceSnow));
// Aus der Ferne liegen viele Rillen in einem Bildpunkt: Der Sonnenspiegel wird breit und matt statt den ganzen See zu überstrahlen.
iceRough = max(iceRough, 0.46*smoothstep(0.015,0.12,px));

// Spiegelung: Himmel und die Lampen am Ufer
float bare = 1.0-iceSnow, fres = 0.045 + 0.955*pow(1.0-clamp(V3.y,0.0,1.0),5.0);
vec2 rv = -V3.xz/max(V3.y,0.25)*1.6; vec3 rl = vec3(0.0);
for (int i=1;i<6;i++) rl += lightAt(p + rv*float(i)*1.15 + (vec2(n2,n3)-0.5)*0.55);
iceGlow = bare*( rl*0.30*(0.18+fres) + fres*(vec3(0.42,0.52,0.64)*uDay + vec3(0.02,0.032,0.065)) + uAurora*vec3(0.03,0.20,0.13)*(0.4+fres) );
iceGlow += glow*(1.0-iceSnow*0.75)*(1.0-clamp(wall*0.12+cut*0.35,0.0,0.5));
`;

export type Ice = { readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; readonly state: IceState };

/** Eisfläche in Tischkoordinaten. `size` ist die Breite der Eiskarte; am Handy genügt die Hälfte. */
export function createIce(share: Partial<IceState> = {}, size = 2048): Ice {
  const state: IceState = {
    whale: share.whale ?? { value: new THREE.Vector4(LAKE.x, LAKE.z, 0, 0) }, deep: share.deep ?? { value: 0 },
    present: share.present ?? { value: 1 }, wear: share.wear ?? { value: 0.8 },
  };
  const m = paint({ snow: false, roughness: 1, head: HEAD, frag: FRAG }), map = iceMap(size), painted = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    painted.call(m, s, r);
    Object.assign(s.uniforms, { uIceMap: { value: map }, uWhale: state.whale, uDeep: state.deep, uPresent: state.present, uWear: state.wear });
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = iceRough;')
      .replace('#include <opaque_fragment>', 'outgoingLight += iceGlow;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'stadt/see:eis';
  m.addEventListener('dispose', () => map.dispose());

  // Der Rand taucht unter die Böschung
  const seg = 128, pos: number[] = [LAKE.x, LAKE.y, LAKE.z], idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU, c = Math.cos(a) * LAKE.rx, s = Math.sin(a) * LAKE.rz;
    let r = 0.6;
    while (r < 1.3 && lakeDist(LAKE.x + c * r, LAKE.z + s * r) < 1.05) r += 0.01;
    pos.push(LAKE.x + c * r, LAKE.y, LAKE.z + s * r);
    if (i) idx.push(0, i + 1, i);
  }
  const g = new THREE.BufferGeometry(), n = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'eis';
  mesh.receiveShadow = true;
  return { mesh, state };
}
