import * as THREE from 'three';
import { TAU, makeRng } from '../core/math.ts';
import { HOCKER } from '../world/fundstuecke.ts';
import { HALF_X, HALF_Z } from '../world/layout.ts';
import { starGeo } from './buildings.ts';
import { fassbar } from './fassung.ts';
import { gestuft } from './fein.ts';
import { blueprint, crates, floorThings, tinkering } from './furnishing.ts';
import { Geo, bake, type Part } from './geo.ts';
import { ablegen, packen } from './kopie.ts';
import type { Mood } from './light.ts';
import { GLSL_COMMON, U } from './material.ts';
import { FRAG_STUFF } from './surface.ts';
import type { Prints } from './table/prints.ts';

/**
 * Das Bastelzimmer um den Tisch: Boden, Wände, Fenster, Möbel und ihr Licht. Es macht den Tag mit,
 * bleibt aber dunkler und farbärmer als die Anlage. Das ganze Licht ist gerechnet, nicht geworfen:
 * keine Schattenkarte, ein Zeichenaufruf.
 */
const FLOOR = -56, HIGH = 270;
/** Innenseite der Wände links und rechts */
export const PARLOR_SIDE = HALF_X + 300;
const SIDE = PARLOR_SIDE, BACK = -(HALF_Z + 180), FRONT = HALF_Z + 330;
/** Steht die Kamera im Zimmer? Sonst muss der Shader Wände weglassen, die im Weg sind. */
export const drinnen = (p: THREE.Vector3): boolean => Math.abs(p.x) <= SIDE && p.z >= BACK && p.z <= FRONT && p.y <= FLOOR + HIGH;
/** Fenster im gleichen Abstand an Rückwand, Vorderwand und linker Wand */
const EVERY = 190, WIDE = 92, SILL = 58, TALL = 122;
/** Das Fenster der Rückwand links der Mitte: Glaskugeln spiegeln es. Mitte, dann halbe Breite und Höhe */
export const PARLOR_WINDOW = { x: -EVERY / 2, y: FLOOR + SILL + TALL / 2, z: BACK, w: WIDE / 2, h: TALL / 2 };
const RIM = 8;
/** Kennwert im Leuchtkanal: Hier blickt man durch die Scheibe nach draußen. */
const PANE = 20;
/** Hier steht ein Zifferblatt mit der Weltzeit. */
const DIAL = 28, CLOCK = 116, GEHÄUSE = 0x4a3222;
/** Was im Zimmer nachts brennt: Schirm der Leselampe und Glut hinter der Ofentür. Der Shader rechnet mit genau diesen Orten. */
const READING = [-SIDE + 178, FLOOR + 92, BACK + 62] as const, STOVE = [SIDE - 74, FLOOR + 31, FRONT - 205] as const;

/** Schwibbogen auf der Fensterbank: Halbmesser des Bogens quer und hoch, außen */
const BOGEN = { rx: 21, ry: 15, breit: 3.2 } as const;
/** Ausgesägtes, vorn bei z = `dick` / 2: der Bogen und darunter Kirche und Tannen */
function bogenBretter(): readonly { readonly form: THREE.BufferGeometry; readonly farbe: number; readonly z: number }[] {
  const brett = (dick: number, ...shapes: THREE.Shape[]): THREE.BufferGeometry => new THREE.ExtrudeGeometry(shapes, { depth: dick, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -dick / 2);
  const zug = (...p: readonly (readonly [number, number])[]): THREE.Shape => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  const { rx, ry, breit } = BOGEN, rund = new THREE.Shape();
  rund.moveTo(rx, 1).absellipse(0, 1, rx, ry, 0, Math.PI, false, 0).lineTo(breit - rx, 1).absellipse(0, 1, rx - breit, ry - breit, Math.PI, 0, true, 0);
  const tanne = (x: number, h: number): THREE.Shape => zug([x - 0.4, 1], [x + 0.4, 1], [x + 0.4, 2], [x + h * 0.36, 2], [x + h * 0.16, 1 + h * 0.5], [x + h * 0.25, 1 + h * 0.5], [x, 1 + h], [x - h * 0.25, 1 + h * 0.5], [x - h * 0.16, 1 + h * 0.5], [x - h * 0.36, 2], [x - 0.4, 2]);
  const kirche = zug([-4.4, 1], [4.6, 1], [4.6, 4.2], [3.4, 6.2], [-1.2, 6.2], [-1.2, 7.4], [-2.8, 11], [-4.4, 7.4]);
  for (const [x, y] of [[-2.8, 5.6], [0.6, 2.4], [2.8, 2.4]] as const) kirche.holes.push(new THREE.Path().absellipse(x, y + 0.5, 0.55, 0.9, 0, TAU, false, 0));
  return [{ form: brett(2.6, rund), farbe: 0xb67a42, z: 0 }, { form: brett(0.9, kirche, tanne(8.4, 7.6), tanne(-8, 8.2), tanne(12.6, 5), tanne(-12.4, 5.4)), farbe: 0x8a5a30, z: 0.2 }];
}
/** Lichterbogen aus dem Erzgebirge, sieben Kerzen auf dem Rücken. Fuß ist die Fensterbank. */
function schwibbogen(g: Geo, bretter: ReturnType<typeof bogenBretter>): void {
  g.box(46, 1.6, 5, 0, 0, 0, 0x9a6335);
  for (const { form, farbe, z } of bretter) g.add(form, 0, 0, z, 1, 1, 1, farbe, { glow: 0.1 });
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.75) / 7.5) * Math.PI, x = Math.cos(a) * (BOGEN.rx - 0.6), y = 1 + Math.sin(a) * (BOGEN.ry - 0.6);
    g.cyl(1.25, 0.8, 1.5, x, y, 0, 0x9a6335, {}, 8);
    g.cyl(0.62, 0.62, 2.6, x, y + 1.4, 0, 0xe9dcc0, { glow: 0.35 }, 8);
    g.cone(0.85, 3, x, y + 4.1, 0, 0xffb765, { glow: 2.2 }, 6);
  }
}

const L = {
  uSunTo: { value: new THREE.Vector3(0, 1, 0) },
  uRoomSun: { value: new THREE.Color(0) },
  uRoomSky: { value: new THREE.Color(0) },
  uOutTop: { value: new THREE.Color(0) },
  uOutLow: { value: new THREE.Color(0) },
  uFlakes: { value: 0 },
  uHour: { value: 12 },
};
/** Einmal je Bild aus der Lichtstimmung */
export function lightParlor(m: Mood, snowfall: number, hour: number): void {
  L.uHour.value = hour;
  // Flacher als draußen: So reichen die Sonnenflecken durch das ganze Zimmer und unter den Tisch.
  L.uSunTo.value.set(m.sunDir.x, m.sunDir.y * 0.42, m.sunDir.z).normalize();
  L.uRoomSun.value.copy(m.roomSun);
  L.uRoomSky.value.copy(m.roomSky);
  L.uOutTop.value.copy(m.outTop);
  L.uOutLow.value.copy(m.outLow);
  L.uFlakes.value = snowfall;
}

const f = (x: number) => `(${x.toFixed(1)})`;
const v3 = (p: readonly number[]) => `vec3(${p.map((x) => x.toFixed(1)).join(',')})`;
const LIGHT = /* glsl */ `
  uniform float uK,uFlakes,uHour,uScale; uniform vec3 uSunTo,uRoomSun,uRoomSky,uOutTop,uOutLow;
  varying vec3 vCol,vN,vW; varying vec4 vAux;
  float h1(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float n1(vec2 p){ vec2 i=floor(p),q=fract(p); q=q*q*(3.0-2.0*q); return mix(mix(h1(i),h1(i+vec2(1,0)),q.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),q.x),q.y); }
  // weicher Kasten: 1 innen
  float box1(float x, float a, float b, float s){ return smoothstep(a-s,a+s,x)*(1.0-smoothstep(b-s,b+s,x)); }
  // Fensteröffnung samt Sprossen, a waagerecht, y Höhe, s Unschärfe
  float pane(float a, float y, float s){ a=abs(fract(a/${f(EVERY)})-0.5)*${f(EVERY)}; float y0=${f(FLOOR + SILL)}, y1=${f(FLOOR + SILL + TALL)};
    float bars=max(1.0-smoothstep(1.2,1.2+s*1.6,a), 1.0-smoothstep(1.0,1.0+s*1.6,abs(y-(y0+${f(TALL * 0.62)}))));
    return (1.0-smoothstep(${f(WIDE / 2)}-s,${f(WIDE / 2)}+s,a))*box1(y,y0,y1,s)*(1.0-bars*(1.0-smoothstep(3.0,14.0,s)*0.7)); }
  float sunSpot(vec3 p, vec3 n){
    float nl=max(dot(n,uSunTo),0.0); if(nl<=0.0) return 0.0;
    // Schatten der Anlage
    float t=(-7.0-p.y)/uSunTo.y; if(t>0.0){ vec2 q=p.xz+uSunTo.xz*t; float s=2.0+t*0.03; if(box1(q.x,-${f(HALF_X + RIM)},${f(HALF_X + RIM)},s)*box1(q.y,-${f(HALF_Z + RIM)},${f(HALF_Z + RIM)},s)>0.98) return 0.0; nl*=1.0-box1(q.x,-${f(HALF_X + RIM)},${f(HALF_X + RIM)},s)*box1(q.y,-${f(HALF_Z + RIM)},${f(HALF_Z + RIM)},s); }
    float tz=uSunTo.z>0.0?(${f(FRONT)}-p.z)/uSunTo.z:(${f(BACK)}-p.z)/uSunTo.z, tx=(-${f(SIDE)}-p.x)/min(uSunTo.x,-0.0001);
    bool side=uSunTo.x<0.0 && tx<tz; float d=side?tx:tz; if(!side && uSunTo.z<0.0 && p.z<${f(BACK)}+6.0) return 0.0; vec3 q=p+uSunTo*d;
    return pane(side?q.z:q.x, q.y, 0.6+d*0.012)*nl;
  }
  vec3 outside(){
    vec2 a=abs(vN.z)>0.5?vW.xy:vec2(vW.z,vW.y); vec3 r=normalize(vW-cameraPosition);
    float y=(vW.y-${f(FLOOR + SILL)})/${f(TALL)} - r.y*0.35, x=a.x*0.011+(abs(vN.z)>0.5?r.x:r.z)*0.5;
    vec3 c=mix(uOutLow,uOutTop,smoothstep(0.25,1.05,y));
    float hill=0.34+0.10*n1(vec2(x*1.7,1.0))+0.05*n1(vec2(x*5.0,2.0)); vec3 snow=mix(vec3(0.05,0.075,0.17),mix(uOutLow,vec3(0.80,0.86,0.95),0.65)*0.92,uDay);
    c=mix(c, mix(uOutLow,snow,0.45), smoothstep(hill+0.012,hill-0.012,y));
    float k=x*13.0, tr=0.24+0.13*n1(vec2(floor(k)*3.1,5.0))*(1.0-abs(fract(k)-0.5)*2.0)+0.03*n1(vec2(x*3.0,8.0));
    c=mix(c, mix(vec3(0.02,0.04,0.06),vec3(0.17,0.25,0.25),uDay), smoothstep(tr+0.008,tr-0.008,y)*0.85);
    c=mix(c, snow*mix(0.9,1.05,n1(vec2(x*6.0,y*9.0))), smoothstep(0.215,0.195,y+0.02*n1(vec2(x*4.0,3.0))));
    for(int i=0;i<3;i++){ float s=float(i)*0.6+1.0; vec2 q=vec2(x*22.0/s+sin(uTime*0.23+float(i))*0.3, y*20.0/s+uTime*(0.55/s)); vec2 g=floor(q), o=vec2(h1(g+float(i)*7.0),h1(g+3.7))*0.6+0.2; c=mix(c, mix(vec3(0.30,0.36,0.5),vec3(1.0),uDay), (1.0-smoothstep(0.07,0.16,length(fract(q)-o)))*step(h1(g+9.0),uFlakes*0.9)*0.75); }
    // Eisblumen in den Ecken der Scheibe
    float ax=abs(fract(a.x/${f(EVERY)})-0.5)*2.0*${f(EVERY / WIDE)}, ay=(vW.y-${f(FLOOR + SILL)})/${f(TALL)}; float e=max(ax,abs(ay*2.0-1.0)); c=mix(c, mix(vec3(0.10,0.13,0.24),vec3(0.86,0.91,0.97),uDay), smoothstep(0.80,1.10,e+0.22*n1(a*0.35))*0.65);
    return c;
  }
  float hand(vec2 p, float turn, float len, float wide){ float a=turn*6.28319; vec2 d=vec2(sin(a),cos(a)); float t=clamp(dot(p,d),-0.14,len); return 1.0-smoothstep(wide,wide+0.03,length(p-d*t)); }
  // Uhren hängen genau auf dem Fensterraster zwischen zwei Fenstern; rechts heißt: aus dem Zimmer gesehen.
  vec4 dial(){ float a=abs(vN.z)>0.5?vW.x*sign(vN.z):-vW.z*sign(vN.x); vec2 p=vec2((fract(a/${f(EVERY)}+0.5)-0.5)*${f(EVERY)}, vW.y-${f(FLOOR + CLOCK)})/16.5; float r=length(p); if(r>1.0) return vec4(0.0);
    float k=atan(p.x,p.y)/6.28319*12.0, tick=(1.0-smoothstep(0.03,0.055,abs(fract(k+0.5)-0.5)*0.52*r))*step(0.76,r)*step(r,0.92);
    float ink=max(tick,max(hand(p,uHour/12.0,0.46,0.045),hand(p,fract(uHour),0.72,0.03))); return vec4(mix(vec3(0.62,0.55,0.41),vec3(0.045,0.032,0.022),ink),1.0); }
  void main(){
    // Blickt die Kamera von außen durch eine Wand, fehlt auch alles, was an ihr hängt.
    #ifndef DRINNEN
    vec3 eye=cameraPosition; float deep=vW.y>${f(FLOOR + 2)}?150.0:22.0;
    if((eye.z<${f(BACK)}&&vW.z<${f(BACK)}+deep)||(eye.z>${f(FRONT)}&&vW.z>${f(FRONT)}-deep)||(eye.x<${f(-SIDE)}&&vW.x<deep-${f(SIDE)})||(eye.x>${f(SIDE)}&&vW.x>${f(SIDE)}-deep)||(eye.y>${f(FLOOR + HIGH)}&&vW.y>${f(FLOOR + HIGH - 22)})) discard;
    #endif
    vec3 vC=vCol; float glow=vAux.y;
    #ifdef MAP
      vC*=texture2D(uMap,vUv0).rgb;
    #endif
    if(uRich>0.5&&vAux.w>0.5){ vec4 diffuseColor=vec4(vC,1.0); float vDist=distance(vW,cameraPosition)*uScale; ${FRAG_STUFF} vC=diffuseColor.rgb; }
    if(glow>${f(DIAL - 1)}){ vec4 q=dial(); glow=0.0;
      #ifdef LEICHT
      // Hinter dem Blatt liegt die dunkle Scheibe der Uhr.
      vC=q.a<0.5?vec3(${new THREE.Color(GEHÄUSE).toArray().map((x) => x.toFixed(4)).join(',')}):q.rgb; }
      #else
      if(q.a<0.5) discard; vC=q.rgb; }
      #endif

    else if(glow>${f(PANE - 1)}){ gl_FragColor=vec4(outside()*mix(0.34,0.62,uDay),1.0); return; }
    vec3 q=vec3(clamp(vW.x,-${f(HALF_X - 10)},${f(HALF_X - 10)}),4.0,clamp(vW.z,-${f(HALF_Z - 7)},${f(HALF_Z - 7)})); vec3 D=q-vW; float d=length(D); D/=d;
    float nl=max(dot(vN,D),0.0)*0.75+0.25, fall=1.0/(1.0+d*d*0.0011);
    // Rückschein der Anlage: nachts wie bisher, am Tag das Weiß des Schnees
    vec3 spill=mix(vec3(0.24,0.17,0.13), vec3(0.34,0.34,0.36), uDay)*fall*nl;
    // Tageshelle: von den Fensterwänden her, in Ecken und unter dem Tisch gedämpft
    float up=(vW.y-${f(FLOOR)}), ab=min(${f(SIDE)}-abs(vW.x), min(vW.z-${f(BACK)}, ${f(FRONT)}-vW.z));
    float open=(0.42+0.58*smoothstep(0.0,120.0,up+max(vN.y,0.0)*300.0))*(0.45+0.55*smoothstep(0.0,90.0,ab+(1.0-abs(vN.y))*400.0));
    float under=box1(vW.x,-${f(HALF_X)},${f(HALF_X)},34.0)*box1(vW.z,-${f(HALF_Z)},${f(HALF_Z)},34.0)*step(vW.y,-8.0);
    float facing=0.62+0.26*vN.z-0.18*vN.x+0.20*max(vN.y,0.0);
    vec3 day=uRoomSky*open*facing*(1.0-0.80*under) + (uRoomSun.b>0.002?uRoomSun*sunSpot(vW,vN)*0.8:vec3(0.0));
    // Teilt der Sonnenfleck den Raum, hellt er ihn auch auf.
    day+=uRoomSun*0.07*(1.0-under);
    // Nacht: Leselampe und Ofenglut, beide warm und schwächer als jedes Fenster der Stadt. Unter der Platte nimmt sie den Lampenschein weg.
    vec3 night=vec3(0.034,0.040,0.062);
    if(uNight>0.0){ vec3 a=${v3(READING)}-vW, b=${v3(STOVE)}-vW; float la=length(a), lb=length(b);
      float down=0.45+0.55*smoothstep(-0.15,0.35,a.y/la);
      night+=vec3(1.0,0.60,0.27)*0.62*down*(max(dot(vN,a/la),0.0)*0.8+0.2)/(1.0+la*la*0.00016)*(1.0-0.85*under)
           +vec3(1.0,0.34,0.10)*0.62*(max(dot(vN,b/lb),0.0)*0.8+0.2)/(1.0+lb*lb*0.00010)*(0.96+0.04*sin(uTime*0.6*uTwinkle)); }
    vec3 c=vC*(spill+day+night*uNight)*uK;
    c+=vC*vec3(0.02,0.12,0.08)*uAurora*fall;
    float tw=0.75+0.25*sin(uTime*0.7*uTwinkle+vW.x*3.1+vW.y*1.7);
    // Lampenschirm und Glut (q −1) leuchten ruhig und nur nachts; der Rest funkelt wie immer.
    c+=vC*glow*(vAux.z<0.0?uNight:tw*mix(0.75,0.55,uDay));
    // Luft im Zimmer: Fernes wird weicher und blasser, damit die Anlage vorn bleibt
    float far=1.0-exp(-max(distance(vW,cameraPosition)-250.0,0.0)*0.0011); c=mix(c, vec3(dot(c,vec3(0.3,0.59,0.11)))*0.72+uRoomSky*0.10, far*0.62*uDay);
    gl_FragColor=vec4(c,1.0); }`;

/**
 * Lichtstimmung des Zimmers als Material. `k` hellt auf. `scale` ist die Größe der Werkstoffmuster: 1 für Modelle der Anlage,
 * kleiner für Dinge des Zimmers, deren Maserung gröber ist. `map` legt ein bedrucktes Blatt auf.
 */
export function roomMaterial(k = 1, scale = 0.25, map: THREE.Texture | null = null): THREE.ShaderMaterial {
  return fassbar(new THREE.ShaderMaterial({
    defines: map ? { MAP: 1 } : {},
    uniforms: { ...U, ...L, uK: { value: k }, uScale: { value: scale }, uMap: { value: map } },
    vertexShader: `#include <batching_pars_vertex>
      attribute vec3 color; attribute vec4 aMat; varying vec3 vCol,vN,vW; varying vec4 vAux;
      #ifdef MAP
        varying vec2 vUv0;
      #endif
      void main(){ vCol=color; vAux=aMat; mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
        m=m*instanceMatrix;
      #endif
      #ifdef USE_BATCHING
        m=m*getBatchingMatrix(getIndirectIndex(gl_DrawID));
      #endif
      vN=normalize(mat3(m)*normal); vec4 w=m*vec4(position,1.0); vW=w.xyz;
      #ifdef MAP
        vUv0=uv;
      #endif
      gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `#include <common>
      ${GLSL_COMMON}
      // Im Zimmer steht alles still, das Muster darf also im Raum der Welt haften und kommt ohne eigene Werte je Ecke aus.
      #define vViewPosition (cameraPosition-vW)
      #define vSp (vW*uScale)
      #define vSn vN
      #ifdef MAP
        varying vec2 vUv0; uniform sampler2D uMap;
      #endif
      ${LIGHT}`,
  }), 'leicht', 'drinnen');
}

/** Der Raum selbst als ein Netz. Aufschriften kommen auf das gemeinsame Blatt. */
export function buildParlor(prints: Prints): THREE.Group {
  const g = new Geo(), rng = makeRng(41), flat = new THREE.PlaneGeometry(1, 1).toNonIndexed();
  g.snow = 0;
  const bogen = bogenBretter();
  const oak = 0x7a5233, dark = 0x4a3222, wall = 0x66756f, panel = 0x6d5440, white = 0xb9ad98;
  const Y = FLOOR, depth = FRONT - BACK, mid = (FRONT + BACK) / 2;
  // Dielen
  for (let x = -SIDE, i = 0; x < SIDE; x += 19, i++) for (let z = BACK - (i % 3) * 90; z < FRONT; z += 270) g.add(flat, x + 9.5, Y, z + 135, 18.6, 269, 1, [0x6a4a31, 0x745238, 0x62442d, 0x6e4d34][rng.int(4)]!, { rx: -Math.PI / 2 });
  g.add(flat, 0, Y - 0.6, mid, SIDE * 2, depth, 1, 0x22170f, { rx: -Math.PI / 2 });
  // Teppich unter der Anlage
  const tx = HALF_X + 62, tz = HALF_Z + 52;
  for (const [k, c] of [[0, 0x7b2f2c], [9, 0xb79a68], [13, 0x35424f], [30, 0xb79a68], [33, 0x7b2f2c]] as const) g.add(flat, 0, Y + 0.3 + k * 0.02, 0, (tx - k) * 2, (tz - k) * 2, 1, c, { rx: -Math.PI / 2 });
  // Decke nur von unten sichtbar: Die Kamera darf in der Totale darüber stehen.
  g.add(flat, 0, Y + HIGH, mid, SIDE * 2, depth, 1, 0x8b8272, { rx: Math.PI / 2 });

  /** Wand mit Fenstern, von innen gesehen; `a` läuft in Weltrichtung an ihr entlang */
  const side = (ry: number, len: number, off: number, holes: boolean, seen: boolean) => {
    // Mittelpunkt der Wand liegt bei (0,0) der gedrehten Gruppe, die Wand blickt nach +z.
    const at = ry === 0 ? [0, BACK] : ry === Math.PI ? [0, FRONT] : ry > 0 ? [-SIDE, mid] : [SIDE, mid];
    g.at(at[0]!, 0, at[1]!, ry, () => {
      g.add(flat, 0, Y + HIGH / 2, 0, len, HIGH, 1, wall);
      g.box(len, 46, 2, 0, Y, 1, panel);
      g.box(len, 3, 4.5, 0, Y + 46, 2, oak);
      g.box(len, 9, 3.6, 0, Y, 1.8, dark);
      for (let x = -len / 2 + 14; x < len / 2; x += 27) g.box(20, 28, 0.8, x, Y + 13, 2.2, 0x7b604a);
      g.box(len, 5, 5, 0, Y + HIGH - 20, 2, 0x8d8371);
      if (!holes) return;
      // Fenster sitzen im Raster der Weltkoordinate, weil auch die Sonnenflecken danach rechnen.
      const sign = ry === 0 || ry < 0 ? 1 : -1;
      for (let k = Math.ceil((-len / 2 + off) / EVERY - 0.5); (k + 0.5) * EVERY < len / 2 + off; k++) {
        const x = ((k + 0.5) * EVERY - off) * sign;
        if (Math.abs(x) > len / 2 - 70) continue;
        const y = Y + SILL;
        g.add(flat, x, y + TALL / 2, 0.6, WIDE, TALL, 1, 0xffffff, { glow: PANE });
        for (const s of [-1, 1]) {
          g.box(7, TALL + 14, 4, x + s * (WIDE / 2 + 3), y - 6, 2, white);
          g.box(2.2, TALL, 3, x + (s * WIDE) / 4, y, 1.4, white);
          // Vorhänge in Falten
          // Neben dem Bauplan in der Mitte der Vorderwand bleibt der Vorhang weg.
          if (seen && !(ry === Math.PI && Math.abs(x) < EVERY && s * x < 0)) for (let i = 0; i < 6; i++) g.box(4.6, TALL + 34 - (i % 2) * 0.4, 3 + (i % 2) * 2.4, x + s * (WIDE / 2 + 8 + i * 4.2), y - 20 + (i % 2) * 0.2, 4, i % 2 ? 0x7d3d36 : 0x66332d);
        }
        g.box(3.4, TALL, 3.4, x, y, 1.6, white);
        g.box(WIDE, 3, 3.4, x, y + TALL * 0.62 - 1.5, 1.6, white);
        g.box(WIDE + 22, 7, 5, x, y + TALL, 2, white);
        g.box(WIDE + 30, 3, 15, x, y - 5, 7, white);
        if (!seen) continue;
        g.box(WIDE + 78, 2.4, 2.4, x, y + TALL + 16, 8, dark);
        // Heizkörper, auf der Bank eine Kleinigkeit
        for (let i = -7; i <= 7; i++) g.box(4.4, 38, 6.8, x + i * 5.4, Y + 9, 6.1, 0xa79d8c);
        if (k % 2) {
          g.cyl(5, 3.8, 8, x + 22, y - 2, 8, 0x9a5638, {}, 12);
          for (let i = 0; i < 6; i++) g.beam([x + 22, y + 6, 8], [x + 22 + Math.cos(i) * 5, y + 15 + (i % 3) * 2, 8 + Math.sin(i) * 4], 0.8, 0x3b6a42);
          for (let i = 0; i < 4; i++) g.ball(2.2, x + 22 + Math.cos(i * 1.7) * 5, y + 17 + (i % 2) * 2, 8 + Math.sin(i * 1.7) * 4, 0xb23a35, {}, 7);
        } else {
          g.at(x, y - 2, 8, 0, () => schwibbogen(g, bogen));
        }
      }
      if (!seen) return;
      // Zwischen den Fenstern abwechselnd Regal, Bild und Uhr
      for (let k = Math.ceil((-len / 2 + off) / EVERY); k * EVERY < len / 2 + off; k++) {
        const x = (k * EVERY - off) * sign;
        if (Math.abs(x) > len / 2 - 45) continue;
        const what = ((k % 3) + 3) % 3;
        if (ry === Math.PI && k === 0) blueprint(g, x, Y + 116, 1);
        else if (what === 0) {
          for (const y of [52, 86, 120]) {
            g.box(66, 2.4, 15, x, Y + y, 8.5, oak);
            for (let u = -29; u < 27; ) {
              const w = 4 + rng() * 7, h = 10 + rng() * 14;
              if (rng() < 0.82) g.box(w, h, 10, x + u + w / 2, Y + y + 2.4, 8, [0x7c3a34, 0x3b5264, 0xa88445, 0x3f6151, 0x6a5b74, 0x9a8f7c][rng.int(6)]!);
              u += w + 0.6;
            }
          }
          for (const s of [-1, 1]) g.box(2.4, 104, 15, x + s * 33, Y + 48, 8.5, oak);
        } else if (what === 1) {
          g.box(56, 42, 2.4, x, Y + 88, 1.4, 0x7d5d36);
          g.box(49, 35, 1, x, Y + 91.5, 2.5, 0x8ea2ae);
          g.box(49.4, 12.2, 1, x, Y + 91.3, 2.8, 0xc8ced2);
          g.cone(13, 20, x - 9, Y + 100, 3, 0x5d6c73, { sz: 0.05 }, 4);
          g.cone(9, 14, x + 9, Y + 100, 3.1, 0x6d7b80, { sz: 0.05 }, 4);
        } else {
          g.cyl(19, 19, 3, x, Y + CLOCK, 1.5, GEHÄUSE, { rx: Math.PI / 2 }, 28);
          // Vieleck: mit etwas Luft über dem Blatt, sonst fehlen am Rand Proben, und ganz auf dem Gehäuse
          g.add(new THREE.CircleGeometry(18.8, 16).toNonIndexed(), x, Y + CLOCK, 4.6, 1, 1, 1, 0xcfc4ac, { glow: DIAL });
        }
      }
    });
  };
  side(0, SIDE * 2, 0, true, true);
  side(Math.PI / 2, depth, mid, true, true);
  side(Math.PI, SIDE * 2, 0, true, true);
  prints.put('plan', 34, 5.3, [0, Y + 94, FRONT - 1.4], Math.PI);
  side(-Math.PI / 2, depth, mid, false, true);

  // Tür und Werkbank an der rechten Wand
  g.at(SIDE, 0, mid, -Math.PI / 2, () => {
    g.box(78, 176, 4, 60, Y, 2, white);
    g.box(68, 171, 3, 60, Y, 3.4, 0x7a5a40);
    for (const y of [16, 92]) for (const s of [-1, 1]) g.box(25, y > 50 ? 66 : 58, 1.4, 60 + s * 15.5, Y + y, 5, 0x86664a);
    g.ball(2.6, 33, Y + 84, 7, 0xb79a58, {}, 10);
    g.box(150, 5, 46, -90, Y + 62, 25, oak);
    for (const x of [-160, -20]) for (const z of [8, 42]) g.box(7, 62, 7, x, Y, z, dark);
    g.box(150, 48, 2, -90, Y + 78, 2, 0x5f4a37);
    for (let i = 0; i < 9; i++) g.box(3, 16 + (i % 4) * 5, 2, -152 + i * 15, Y + 92, 4, [0x8f949a, 0xa04038, 0x3f5f7a][i % 3]!);
    for (let i = 0; i < 7; i++) g.cyl(3.4, 3.4, 8, -146 + i * 9, Y + 67, 14, [0xa84038, 0x3b6a8a, 0xc49a3c, 0x44704e][i % 4]!, {}, 12);
    g.box(22, 14, 16, -40, Y + 67, 20, 0x9a7a52);
  });
  // Weihnachtsbaum in der Ecke
  const X = SIDE - 105, Z = BACK + 95;
  g.cyl(13, 10, 17, X, Y, Z, 0x7b332d, {}, 16);
  for (let i = 0; i < 7; i++) g.cone(57 - i * 7.2, 46, X, Y + 14 + i * 23, Z, i % 2 ? 0x274a37 : 0x2c523d, {}, 22);
  for (let i = 0; i < 170; i++) {
    const t = rng(), a = rng() * TAU, r = (57 - t * 50) * 0.84;
    g.ball(1.2 + rng() * 0.7, X + Math.cos(a) * r, Y + 18 + t * 160, Z + Math.sin(a) * r, [0xffb765, 0xff6a4a, 0xffd98a, 0x7fc4ff][i % 4]!, { glow: 1.5 }, 6);
  }
  g.add(starGeo(), X, Y + 206, Z, 9, 9, 9, 0xffd98a, { glow: 1.6 });
  for (let i = 0; i < 9; i++) {
    const w = 15 + rng() * 17, h = 9 + rng() * 17, a = i * 0.7 + 1.4, x = X + Math.cos(a) * (62 + (i % 2) * 14), z = Z + Math.sin(a) * (54 + (i % 2) * 16);
    const c = [0xa03a34, 0x3d5f78, 0xb08a42, 0x47684f, 0xc9bda6][i % 5]!;
    g.at(x, 0, z, rng() * 3, () => {
      g.box(w, h, w * 0.8, 0, Y, 0, c);
      g.box(w * 0.16, h + 0.4, w * 0.82, 0, Y, 0, 0xd9c9a4);
      g.box(w * 1.01, h + 0.4, w * 0.14, 0, Y, 0, 0xd9c9a4);
    });
  }
  crates(g, prints, Y);
  tinkering(g, prints, Y);
  floorThings(g, Y, STOVE[0], STOVE[2], [HALF_X + 62 - 21, HALF_Z + 52 - 21]);
  // Hocker links am Tisch: Darauf steht, wer an die hintere Reihe will, und manchmal sitzt dort jemand. Sitz auf HOCKER.y.
  {
    const { x, y, z } = HOCKER;
    g.cyl(15, 15, 3, x, y - 3, z, oak, {}, 24);
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.5) * TAU / 4, foot = [x + Math.cos(a) * 14, Y, z + Math.sin(a) * 14], head = [x + Math.cos(a) * 9.5, y - 3, z + Math.sin(a) * 9.5];
      g.beam(foot, head, 1.4, dark);
    }
    g.torus(11.3, 0.8, x, Y + 15, z, dark, { rx: Math.PI / 2 });
  }
  // Sessel und Bausatzkartons entlang der Rückwand
  g.at(-SIDE + 110, 0, BACK + 90, 0.7, () => {
    g.box(64, 20, 57, 0, Y + 14, 0, 0x4c6a5c);
    g.box(68, 60, 15, 0, Y + 14, -28, 0x456154);
    for (const s of [-1, 1]) g.box(14, 40, 58, s * 34, Y + 8, 0, 0x456154);
    g.box(34, 26, 9, 4, Y + 34, -16, 0xa88445, { rx: -0.25 });
  });
  for (let i = 0; i < Math.floor(SIDE / 60); i++) {
    const x = -SIDE + 240 + i * 118 + rng() * 26;
    if (x > SIDE - 210) break;
    let y = Y;
    for (let k = 0; k < 1 + (i % 3); k++) {
      const w = 40 - k * 7, h = 13 + rng() * 9;
      g.box(w, h, 28 - k * 3, x, y, BACK + 28, [0x8f7350, 0x7c3a34, 0x3b5264, 0xa88445, 0x44634f][rng.int(5)]!, { ry: (rng() - 0.5) * 0.3 });
      y += h;
    }
  }
  // Leselampe neben dem Sessel
  {
    const [x, y, z] = READING, brass = 0x8a6f3c;
    g.cyl(11, 12.5, 2.4, x, Y, z, brass, {}, 20);
    g.cyl(1, 1, y - Y + 8, x, Y, z, brass, {}, 8);
    g.cyl(10, 19, 21, x, y - 6, z, 0xd8a05c, { glow: 0.62, q: -1 }, 24);
    for (const [r, h] of [[19.3, -6.2], [10.3, 14.4]] as const) g.cyl(r, r, 0.9, x, y + h, z, 0x7a4b2a, {}, 24);
  }
  // Ofen: gusseiserner Kasten auf Beinen, das Rohr geht in die Wand
  g.at(SIDE - 34, 0, STOVE[2], -Math.PI / 2, () => {
    const iron = 0x2f3233, edge = 0x45494a;
    g.box(92, 1.6, 72, 0, Y, 6, 0x4b4f52);
    for (const x of [-25, 25]) for (const z of [-15, 17]) g.cyl(2.6, 1.8, 12, x, Y + 1.6, z, iron, {}, 8);
    g.box(62, 58, 44, 0, Y + 13, 0, iron);
    for (const [y, h] of [[12, 3.4], [70, 4]] as const) g.box(68, h, 50, 0, Y + y, 0, edge);
    g.box(44, 27, 2.4, 0, Y + 24, 22.6, edge);
    // Glut hinter der Scheibe, davor die Stäbe der Tür
    g.box(36, 19, 0.6, 0, Y + 28, 24, 0xb8380f, { glow: 0.3, q: -1 });
    for (let i = 0; i < 9; i++) g.ball(3 + rng() * 2.4, -15 + i * 3.8, Y + 30 + rng() * 2.5, 23.4, i % 2 ? 0xff7a26 : 0xe2501a, { glow: 0.5, q: -1, sz: 0.5 }, 8);
    for (let i = -3; i <= 3; i++) g.box(1.1, 20, 1.2, i * 5.6, Y + 27.5, 25, iron);
    g.box(44, 9, 2, 0, Y + 56, 22.8, edge);
    g.ball(1.8, 24, Y + 37, 26, 0xb79a58, {}, 10);
    g.cyl(6.4, 6.4, 74, 0, Y + 74, -6, iron, {}, 14);
    g.beam([0, Y + 145, -8], [0, Y + 145, -33], 6.4, iron);
    g.cyl(9.5, 9.5, 2, 0, Y + 144, -33, edge, { rx: Math.PI / 2 }, 16);
    // Kessel, Holzkorb
    g.cyl(6, 8.4, 9, 15, Y + 74, 4, 0x7d3a30, {}, 16);
    g.ball(1.4, 15, Y + 84, 4, 0x2a2421, {}, 8);
    g.torus(6, 0.7, 15, Y + 85, 4, 0x2a2421);
    g.cyl(19, 16, 20, 66, Y, 6, 0x8c6a42, {}, 14);
    for (let i = 0; i < 9; i++) g.cyl(3.4, 3.4, 30, 56 + (i % 5) * 5, Y + 12 + Math.floor(i / 5) * 6, 6 + (i % 3) * 2 - 15, i % 2 ? 0x7a5a3a : 0x927049, { rx: Math.PI / 2 }, 8);
  });
  // Ein Netz je Wand: Beim Blick auf die Anlage ist meist keine im Bild.
  const out = new THREE.Group(), material = roomMaterial(), walls = new Map<string, Part[]>(), m = new THREE.Vector3();
  for (const p of g.parts) {
    p.shape.computeBoundingSphere();
    m.copy(p.shape.boundingSphere!.center).applyMatrix4(p.at);
    const u = m.x / SIDE, v = (m.z - mid) / (depth / 2), k = Math.max(Math.abs(u), Math.abs(v)) < 0.7 ? 'mitte' : Math.abs(u) > Math.abs(v) ? `x${Math.sign(u)}` : `z${Math.sign(v)}`;
    walls.get(k)?.push(p) ?? walls.set(k, [p]);
  }
  for (const parts of walls.values()) {
    const mesh = new THREE.Mesh(ablegen(packen(bake(parts))), material);
    // Als letztes der festen Netze: Was die Anlage verdeckt, rechnet dann niemand.
    mesh.renderOrder = 1;
    gestuft(mesh, null);
    out.add(mesh);
  }
  return out;
}
