import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { Own, Quality } from '../contract.ts';
import { gleich } from '../stufen.ts';
import { gilt, hört, schalter, umstellen, vorab, type Schalter } from './fassung.ts';
import type { Fein } from './fein.ts';
import { hochladen } from './hochladen.ts';
import { sunMap } from './shadows.ts';

export type { Quality };
/**
 * `pixel`: Bildpunkte je CSS-Pixel. `mehr` erlaubt kleinen Fenstern bis zu so viele, wenn `KLEIN` für mindestens `DICHT` reicht; 0: nie. `samples`: Proben je
 * Bildpunkt für glatte Kanten, erst bei groben, dann bei feinen Bildpunkten (ab `DICHT`); 0: keine. `reihen`: Bildzeilen je CSS-Pixel, nach denen sich die Feinheit `fein` richtet.
 * `farShadow` ist die Breite der Fernkarte, `ao` die Zahl der Abtastungen der Umgebungsverdeckung; 0 lässt den Schritt weg. `leicht`: einfache Shader, siehe fassung.ts.
 * `schmal`: Bild und Glühen mit vier statt acht Byte je Bildpunkt (R11G11B10F). Blau stuft dann gröber ab, zu sehen ist das erst bei zehnfach verstärktem Kontrast.
 */
export type Settings = { leicht: boolean; schmal: boolean; pixel: number; mehr: number; reihen: number; shadow: number; samples: readonly [grob: number, fein: number]; dof: number; ao: number; bloom: boolean; farShadow: number; fein: Fein };
/** Zeichnet alles ab gut einem halben Bildpunkt. Die Werte bei `niedrig` sind für Tablets und Telefone, deren Grafik an vielen kleinen Dreiecken schwer trägt. Nah fehlen dort Kleinigkeiten an Figuren. */
const VOLL: Fein = { teile: 0.6, weit: Infinity, leinen: 0.6, ganz: 0, boden: 0.6, masche: 2, zelle: 18000 };
/**
 * Werte je Reihe des Grafikmenüs. Die Stufen stellen sich daraus zusammen (`gleich` in stufen.ts). „mittel“ zeichnet nah und in der Stadt dieselben Teile wie „hoch“
 * und spart bei `fein` nur in der Ferne. Größere Schattenkarten als 2048 zeigen sich erst in doppelter Vergrößerung.
 */
export const QUALITY: Record<Quality, Settings> = {
  niedrig: { leicht: true, schmal: true, pixel: 1, mehr: 0, reihen: 1, shadow: 1024, samples: [0, 0], dof: 0, ao: 0, bloom: true, farShadow: 0, fein: { teile: 0.75, weit: 800, leinen: 0.2, ganz: 0.6, boden: 1.2, masche: 4, zelle: 9000 } },
  mittel: { leicht: true, schmal: true, pixel: 1.25, mehr: 1.8, reihen: 1.25, shadow: 2048, samples: [2, 2], dof: 22, ao: 0, bloom: true, farShadow: 0, fein: { teile: 0.6, weit: 800, leinen: 0.6, ganz: 0.3, boden: 0.9, masche: 3, zelle: 9000 } },
  hoch: { leicht: false, schmal: true, pixel: 2, mehr: 0, reihen: 1.5, shadow: 2048, samples: [4, 2], dof: 22, ao: 9, bloom: true, farShadow: 2048, fein: VOLL },
};
/** Neue Shader brauchen die Effekte und eine Auflösung, mit der sich die Zahl der Proben ändert, siehe `hole`. */
function settings({ pixel, shadow, parts, effects, dichte = Infinity }: Own): Settings {
  const { leicht, schmal, samples, dof, ao, bloom } = QUALITY[effects], { shadow: near, farShadow } = QUALITY[shadow], { fein, reihen } = QUALITY[parts];
  const { pixel: p, mehr } = pixel === 'voll' ? { pixel: Infinity, mehr: 0 } : QUALITY[pixel];
  return { leicht, schmal, pixel: Math.min(p, dichte), mehr, reihen, shadow: near, farShadow, samples, dof, ao, bloom, fein };
}
/**
 * So viele Bildpunkte höchstens. Je Bildpunkt gehen knapp 30 Byte für Farbe, Tiefe, Unschärfe, Glühen und Leinwand weg und 12 je Abtastung der Kantenglättung.
 * Eine Stufe braucht damit höchstens 400 MB. „Voll“ darf bis 4K, dort mit höchstens zwei Abtastungen: 440 MB. Mehr riskiert, dass der Browser die Grafik wegnimmt.
 */
const MOST = 5.2e6, MOST_VOLL = 3840 * 2160;
/** Bis hierher zeichnet die Auflösung „mittel“ feiner als sonst: Ein Telefon kommt damit auf gut die doppelte Zahl Bildpunkte, größere Fenster bleiben, wie sie sind. */
const KLEIN = 1.1e6;
/** Ab so vielen Bildpunkten je CSS-Pixel gilt ein Bildpunkt als fein. */
const DICHT = 1.6;
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
const LEVELS = 5;
/** Wie `main` gebaut ist: Proben je Bildpunkt und Format. Der letzte Teil eines Shaders richtet sich nach beidem. */
type Bauart = { readonly samples: number; readonly schmal: boolean };
const format = (schmal: boolean) => (schmal ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { format: THREE.RGBAFormat, type: THREE.HalfFloatType });
const gleichGebaut = (a: Bauart, b: Bauart): boolean => a.samples === b.samples && a.schmal === b.schmal;
const stück = (was: Stück, { samples, schmal }: Bauart) => `${was} ${samples}${schmal ? ' schmal' : ''}` as const;
/** Ebene, die nur das Sonnenlicht sieht und die Kamera nicht, siehe `nurSchatten` */
export const NUR_SCHATTEN = 1;
/** Was sich für sich vorbereiten lässt: in welchem Zustand, und welche Materialien es betrifft (ohne Angabe alle) */
type Stück = 'voll' | 'leicht';
const VOLL_AN: ReadonlySet<Schalter> = new Set(), LEICHT_ZU: ReadonlySet<Schalter> = new Set(['leicht', 'drinnen']), LEICHT_OFFEN: ReadonlySet<Schalter> = new Set(['leicht']);
/** Von draußen schaut man schon beim Herantreten ins Zimmer, deshalb wird beides zusammen vorbereitet. */
const STÜCKE: Record<Stück, readonly (readonly [ReadonlySet<Schalter>, (readonly Schalter[])?])[]> = {
  voll: [[VOLL_AN]], leicht: [[LEICHT_ZU], [LEICHT_OFFEN, ['drinnen']]],
};
/** Stelle im Bild in CSS-Pixeln */
export type ImagePoint = { readonly x: number; readonly y: number };
/** So viele Bildpunkte misst `distances` in einem Zug. */
const POINTS = 1024;
/** So viele ms behält jedes Bild seine Tiefe, nachdem `distances` danach gefragt hat: Wer auf ein Ding zeigt, fragt mehrmals je Sekunde. */
const GEFRAGT = 1000;
/** Auf welcher Seite eine Fläche Schatten wirft, wie in WebGLShadowMap von three */
const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as const;
/** Tiefenwert zu Entfernung, für beide Richtungen der Tiefe (siehe `reversedDepthBuffer`) */
const LIN = /* glsl */ `float linear(float d, float near, float far){
#ifdef USE_REVERSED_DEPTH_BUFFER
  return near*far/(near+d*(far-near));
#else
  return near*far/(far-d*(far-near));
#endif
}`;
// Die Kantenglättung wertet Eckenwerte in der Mitte des Bildpunkts aus, auch wenn das Dreieck sie nicht deckt. Bei schmalen Dreiecken kommen dabei negative
// Farben und unendliche Normalen heraus, und ein einziger solcher Punkt blitzt über das Glühen als heller Hof auf. `centroid` bleibt in der Fläche.
// Lagen (`vWp`, `vViewPosition`) bleiben ohne: Ihre Ableitungen brauchen das gleichmäßige Raster.
for (const n of ['color_pars_vertex', 'color_pars_fragment', 'normal_pars_vertex', 'normal_pars_fragment'] as const) {
  const inside = THREE.ShaderChunk[n].replace(/^(\s*)varying /gm, '$1centroid varying ');
  if (inside === THREE.ShaderChunk[n]) throw new Error(`${n} von three hat sich geändert, siehe engine.ts`);
  THREE.ShaderChunk[n] = inside;
}

/** Halbmesser der Unschärfe in Bildpunkten für die Entfernung z */
const SCHÄRFE = /* glsl */ `uniform float uNear,uFar,uFocus,uAp,uMax,uSharp;
    ${LIN} float lin(float d){ return linear(d, uNear, uFar); }
    float coc(float z){ float d=1.0-uFocus/z; return min(max(abs(d)-uSharp,0.0)*uAp,1.0)*uMax; }`;

type Drawn = THREE.Object3D & { material: THREE.Material | THREE.Material[]; geometry: THREE.BufferGeometry };
/** Netze mit gleicher Sorte zeichnet die Grafikkarte auf dieselbe Weise. Was three beim Übersetzen unterscheidet, muss hier stehen, sonst entsteht ein Shader erst im Bild. */
function sort(o: THREE.Mesh): string {
  const m = [o.material].flat() as (THREE.Material & { map?: unknown; emissiveMap?: unknown; fragmentShader?: string; flatShading?: boolean })[], i = o instanceof THREE.InstancedMesh;
  return JSON.stringify([
    m.map((q) => [q.type, q.customProgramCacheKey(), q.fragmentShader, q.blending, q.transparent, q.side, q.alphaToCoverage, q.vertexColors, q.flatShading, !!q.map, !!q.emissiveMap, schalter(q)]),
    Object.keys(o.geometry.attributes).sort(), o.geometry.getAttribute('color')?.itemSize, !!o.geometry.index, i, i && !!o.instanceColor, 'isBatchedMesh' in o, o.castShadow, o.receiveShadow, !!o.customDepthMaterial,
  ]);
}
const stoffe = (o: THREE.Mesh): THREE.Material[] => [o.material].flat();
const nothing = (): void => {};
/** Zeigt ein Netz mit einem einzigen Dreieck, auch wenn es selbst oder etwas darüber gerade verborgen ist. Die Rückgabe stellt alles wieder her. */
function alone(o: THREE.Mesh): () => void {
  const { frustumCulled, onBeforeRender, onBeforeShadow, geometry: g } = o, { start, count } = g.drawRange, hidden: THREE.Object3D[] = [];
  const n = o instanceof THREE.InstancedMesh ? o.count : 0, copies = g instanceof THREE.InstancedBufferGeometry ? g.instanceCount : 0;
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) hidden.push(p), (p.visible = true);
  o.frustumCulled = false;
  o.onBeforeRender = o.onBeforeShadow = nothing;
  g.setDrawRange(0, 3);
  if (o instanceof THREE.InstancedMesh) o.count = 1;
  if (g instanceof THREE.InstancedBufferGeometry) g.instanceCount = 1;
  return () => {
    for (const p of hidden) p.visible = false;
    Object.assign(o, { frustumCulled, onBeforeRender, onBeforeShadow });
    g.setDrawRange(start, count);
    if (o instanceof THREE.InstancedMesh) o.count = n;
    if (g instanceof THREE.InstancedBufferGeometry) g.instanceCount = copies;
  };
}

/** Zeichnet Szene → Tiefenunschärfe → sanftes Glühen → Tonwerte. */
export class Engine {
  readonly gl: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.5, 2500);
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  /** Was gerade gilt, Reihe für Reihe */
  level: Own = gleich('hoch');
  focus = 100;
  /** Stärke der Unschärfe; bei 0 entfällt der Durchgang */
  aperture = 0;
  /** Bereich um den Schärfepunkt, der ganz scharf bleibt: 0,4 heißt 40 % Abweichung in der Tiefe */
  sharp = 0.4;
  /** Größte Unschärfe als Anteil der Bildhöhe */
  blur = 0.006;
  /** Stärke der Umgebungsverdeckung */
  occlusion = 0.8;
  exposure = 1;
  private main!: THREE.WebGLRenderTarget;
  private blurred!: THREE.WebGLRenderTarget;
  private chain: THREE.WebGLRenderTarget[] = [];
  /** Die Tiefe von `main` ist verworfen, und wann zuletzt jemand nach ihr fragte */
  private ohneTiefe = false;
  /** Die Mitte des Bildes für `probe` */
  private readonly mitte = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false });
  private gefragt = -Infinity;
  private quad = new FullScreenQuad();
  private set: Settings = settings(this.level);
  /** Fertig übersetzt und in Betrieb genommen, je Zahl der Proben: Auch an ihr hängt der letzte Teil des Übersetzens. */
  private readonly haben = new Set<ReturnType<typeof stück>>();
  private kette: Promise<void> = Promise.resolve();
  /** Erst nach `prime` zeichnet die Seite, und ein Wechsel darf nichts mehr aufhalten. */
  private läuft = false;
  /** So viele Shader sind bestellt. Mehr heißt: Einer entstand erst im Bild. */
  bekannt = 0;
  /** So viele ms Luft zwischen zwei Schritten von `lade`: etwa ein Bild. `?diagnose` hält die Bilder an und braucht keine. */
  luft = 16;
  /** Tiefenfarben aus `warm`. Sie halten die Schatten-Shader am Leben, die three danach unter demselben Schlüssel wiederfindet. */
  private depths = new Map<string, THREE.MeshDepthMaterial>();
  /** Wo es scharf ist, gemeinsam für `dof` und `final` */
  private readonly schärfe = { uNear: { value: 1 }, uFar: { value: 1 }, uFocus: { value: 1 }, uAp: { value: 0 }, uMax: { value: 8 }, uSharp: { value: 0 } };
  private ao!: THREE.WebGLRenderTarget;
  private aoSoft!: THREE.WebGLRenderTarget;
  /** Umgebungsverdeckung in halber Auflösung, nur aus der Tiefe: Ecken, Traufen, Dinge auf dem Boden */
  private aoPass = mat(
    /* glsl */ `varying vec2 vUv; uniform sampler2D tD; uniform vec2 uPx; uniform vec3 uCam; uniform vec2 uTan; uniform float uReach;
    ${LIN} float lin(float d){ return linear(d, uCam.x, uCam.y); }
    vec3 at(vec2 u){ float z=lin(texture2D(tD,u).r); return vec3((u*2.0-1.0)*uTan*z, -z); }
    void main(){
      vec3 p=at(vUv); if(-p.z>uCam.y*0.9){ gl_FragColor=vec4(1.0); return; }
      vec3 r=at(vUv+vec2(uPx.x,0.0))-p, l=p-at(vUv-vec2(uPx.x,0.0)), t=at(vUv+vec2(0.0,uPx.y))-p, b=p-at(vUv-vec2(0.0,uPx.y));
      vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(t.z)<abs(b.z)?t:b));
      // Reichweite in der Welt, aber nie kleiner als ein paar Bildpunkte: sonst wird es in der Ferne zu Rauschen
      float R=uReach, s=R/(-p.z*uTan.y)*0.5; if(s<uPx.y*3.0){ gl_FragColor=vec4(1.0); return; } s=min(s,0.16);
      ivec2 q=ivec2(gl_FragCoord.xy)&3; float a=float((q.x*4+q.y*9)%16)*0.3927, sum=0.0;
      for(int i=0;i<TAPS;i++){ float k=(float(i)+0.5)/float(TAPS); a+=2.39996; vec2 o=vec2(cos(a)*uTan.y/uTan.x,sin(a))*s*k;
        vec3 v=at(vUv+o)-p; float d=dot(v,v); sum+=max(dot(v,n)-0.02+p.z*0.0006,0.0)/(sqrt(d)+0.01)*max(1.0-d/(R*R),0.0); }
      float f=smoothstep(uPx.y*3.0,uPx.y*7.0,s);
      gl_FragColor=vec4(vec3(1.0-clamp(sum/float(TAPS)*2.1,0.0,1.0)*f),1.0); }`,
    { tD: { value: null }, uPx: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uTan: { value: new THREE.Vector2() }, uReach: { value: 1.6 } },
    { TAPS: 9 },
  );
  /** Das 4x4-Muster der Abtastung wegmitteln, ohne über Tiefensprünge zu wischen */
  private aoBlur = mat(
    /* glsl */ `varying vec2 vUv; uniform sampler2D tA,tD; uniform vec2 uPx; uniform vec3 uCam;
    ${LIN} float lin(float d){ return linear(d, uCam.x, uCam.y); }
    void main(){ float z=lin(texture2D(tD,vUv).r), s=0.0, w=0.0;
      for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 u=vUv+(vec2(float(x),float(y))-1.5)*uPx; float k=max(0.0,1.0-abs(lin(texture2D(tD,u).r)-z)*(18.0/z))+0.001; s+=texture2D(tA,u).r*k; w+=k; }
      gl_FragColor=vec4(vec3(s/w),1.0); }`,
    { tA: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() } },
  );
  /**
   * Unschärfe in halber Auflösung: Unscharfes braucht keine feinen Punkte. Die Deckung sagt, wie viel von einem unscharfen Nachbarn davor herüberreicht.
   * Was selbst scharf ist, nimmt `final` aus dem vollen Bild.
   */
  private dof = mat(
    /* glsl */ `varying vec2 vUv; uniform sampler2D tC,tD; uniform vec2 uPx; ${SCHÄRFE}
    void main(){
      vec3 c=texture2D(tC,vUv).rgb; float z=lin(texture2D(tD,vUv).r), cc=coc(z), tot=1.0, a=0.0, davor=0.0;
      for(int i=0;i<TAPS;i++){ a+=2.39996323; float r=sqrt((float(i)+0.5)/float(TAPS))*uMax; vec2 u=vUv+vec2(cos(a),sin(a))*r*uPx;
        vec3 s=min(texture2D(tC,u).rgb,vec3(9.0)); float sz=lin(texture2D(tD,u).r), sc=coc(sz);
        if(sz>z) sc=min(sc,cc*2.0);
        float m=smoothstep(r-0.8,r+0.8,sc); c+=mix(c/tot,s,m); tot+=1.0; if(sz<z) davor+=m*smoothstep(0.5,2.0,sc); }
      gl_FragColor=vec4(c/tot,davor/float(TAPS)); }`,
    { tC: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, ...this.schärfe },
    { TAPS: 22 },
  );
  private down = mat(
    `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uCut;
    void main(){ vec3 c=texture2D(tC,vUv).rgb*4.0; for(int i=0;i<4;i++){ vec2 o=vec2(float(i%2)*2.0-1.0,float(i/2)*2.0-1.0)*uPx; c+=texture2D(tC,vUv+o).rgb; } c/=8.0;
      if(uCut>0.0){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uCut,uCut*2.2,l); c=min(c,vec3(6.0)); } gl_FragColor=vec4(c,1.0); }`,
    { tC: { value: null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0 } },
  );
  private up = mat(
    `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uWeit;
    vec3 C(float x,float y){ return texture2D(tC,vec2(x,y)).rgb; }
    // Zelt aus 3x3 gefilterten Punkten (1 2 1)/4. Liegen sie genau einen Bildpunkt auseinander, sind das je Achse vier Bildpunkte, und zwei Zugriffe dazwischen treffen deren Gewichte genau: 4 statt 9.
    void main(){ vec3 c=vec3(0.0);
      if(uWeit==1.0){ vec2 p=vUv/uPx-0.5, f=fract(p), m=floor(p)+0.5, a=(3.0-2.0*f)*0.25, u=(m-(1.0-f)/(3.0-2.0*f))*uPx, v=(m+1.0+f/(1.0+2.0*f))*uPx;
        c=mix(mix(C(v.x,v.y),C(u.x,v.y),a.x),mix(C(v.x,u.y),C(u.x,u.y),a.x),a.y); }
      else for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ vec2 q=vUv+vec2(float(x),float(y))*uPx*uWeit; c+=C(q.x,q.y)*(x==0?0.5:0.25)*(y==0?0.5:0.25); }
      gl_FragColor=vec4(c,1.0); }`,
    { tC: { value: null }, uPx: { value: new THREE.Vector2() }, uWeit: { value: 1 } },
  );
  private final = mat(
    /* glsl */ `varying vec2 vUv; uniform sampler2D tC,tB,tA,tD,tU; uniform float uExp,uBloom,uAspect,uAo; ${SCHÄRFE}
    vec3 aces(vec3 x){ x*=0.72; return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec3 c=texture2D(tC,vUv).rgb;
      if(uAp>0.0){ vec4 u=texture2D(tU,vUv); c=mix(c,u.rgb,max(smoothstep(0.3,1.5,coc(lin(texture2D(tD,vUv).r))),min(u.a*3.0,1.0))); }
      // Licht bleibt Licht: Fenster, Lämpchen und hell Beschienenes werden nicht abgedunkelt.
      if(uAo>0.0){ float a=(1.0-texture2D(tA,vUv).r)*uAo*(1.0-smoothstep(0.75,1.5,max(c.r,max(c.g,c.b)))); c*=1.0-a*vec3(0.92,0.96,1.0); }
      c+=texture2D(tB,vUv).rgb*uBloom; vec2 p=(vUv-0.5)*vec2(min(uAspect,1.6)/1.6,1.0); float v=1.0-smoothstep(0.35,0.95,length(p)*1.25)*0.62;
      c=aces(c*uExp*v); c=mix(vec3(dot(c,vec3(0.3,0.59,0.11))),c,1.10); c=pow(clamp(c,0.0,1.0),vec3(1.0/2.2)); c+=(h(gl_FragCoord.xy)-0.5)/255.0; gl_FragColor=vec4(c,1.0); }`,
    { tC: { value: null }, tB: { value: null }, uExp: { value: 1 }, uBloom: { value: 0 }, uAspect: { value: 1 }, tA: { value: null }, uAo: { value: 0 }, tD: { value: null }, tU: { value: null }, ...this.schärfe },
  );

  /** Je Bildpunkt aus der Liste `tAt`: wie weit weg ist, was dort zu sehen ist (siehe `distances`) */
  private depthAt = mat(
    /* glsl */ `varying vec2 vUv; uniform sampler2D tD; uniform highp sampler2D tAt; uniform vec2 uCam;
    ${LIN} void main(){ float z=clamp(linear(texture2D(tD,texture2D(tAt,vUv).xy).r,uCam.x,uCam.y)/uCam.y,0.0,0.999999); vec3 b=fract(z*vec3(1.0,255.0,65025.0)); b.xy-=b.yz/255.0; gl_FragColor=vec4(b,1.0); }`,
    { tD: { value: null }, tAt: { value: null }, uCam: { value: new THREE.Vector2() } },
  );
  private readonly points = new THREE.DataTexture(new Float32Array(POINTS * 4), POINTS, 1, THREE.RGBAFormat, THREE.FloatType);
  private readonly dots = new THREE.WebGLRenderTarget(POINTS, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });

  constructor(canvas: HTMLCanvasElement) {
    this.up.blending = THREE.AdditiveBlending;
    this.up.transparent = true;
    // Wer mitfährt, hat die nahe Ebene dicht vor den Augen. Gewöhnliche Tiefe unterscheidet dann in der Ferne halbe Einheiten nicht mehr, Zimmertür und Dächer
    // zerfallen in Zacken. Umgekehrt und als Fließkommazahl bleibt sie überall genau. Browser ohne EXT_clip_control nehmen von selbst die gewöhnliche.
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance', stencil: false, reversedDepthBuffer: true });
    // `flat`-Werte kommen sonst von der letzten Ecke, das kann Metal nicht: Safari schreibt dafür die Ecken jeder Zeichnung um, in Ständen vor WebKit 7626.1.17 mit Gigabytes
    // an Grafikspeicher in Sekunden. Bei uns ist jeder dieser Werte an allen drei Ecken gleich, also darf es die erste sein.
    const ecke = this.gl.getContext().getExtension('WEBGL_provoking_vertex');
    ecke?.provokingVertexWEBGL(ecke.FIRST_VERTEX_CONVENTION_WEBGL);
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    this.gl.info.autoReset = false;
    this.gl.setClearColor(0x050608, 1);
    this.sun.castShadow = true;
    this.sun.shadow.camera.layers.enable(NUR_SCHATTEN);
    this.scene.matrixAutoUpdate = false;
    this.scene.add(this.sun, this.sun.target, this.hemi);
  }

  /** Breite der fernen Schattenkarte der gewählten Stufe */
  get farShadow(): number {
    return this.set.farShadow;
  }
  /** Feinheit der gewählten Stufe */
  get fein(): Fein {
    return this.set.fein;
  }
  /** Vor dem Zeichnen rufen: Eine neue Auflösung leert die Leinwand. */
  setLevel(o: Own): void {
    this.level = o;
    this.apply(settings(o));
  }
  /** Bildpunkte je CSS-Pixel */
  ratio(o: Own): number {
    return this.pixels(settings(o));
  }
  private pixels({ pixel, mehr }: Settings): number {
    const passen = (n: number): number => Math.sqrt(n / (window.innerWidth * window.innerHeight));
    // Nur, wenn es für `DICHT` reicht: Darunter kämen zu den Bildpunkten noch alle Proben.
    const klein = Math.min(window.devicePixelRatio, mehr, passen(KLEIN));
    return Math.min(window.devicePixelRatio, klein < DICHT ? pixel : klein, passen(pixel === Infinity ? MOST_VOLL : MOST));
  }
  private apply(o: Settings): void {
    this.set = o;
    if (!this.läuft) umstellen(o.leicht ? LEICHT_ZU : VOLL_AN);
    if (this.sun.shadow.mapSize.x !== o.shadow) sunMap(this.gl, this.sun, o.shadow);
    for (const [m, n] of [[this.dof, o.dof], [this.aoPass, o.ao]] as const)
      if (n && m.defines.TAPS !== n) {
        m.defines.TAPS = n;
        m.needsUpdate = true;
      }
    this.resize();
  }
  /** Weicht bis zum nächsten `setLevel` von der Stufe ab, für `?diagnose` */
  abweichend(o: Partial<Settings>): void {
    this.apply({ ...this.set, ...o });
  }
  /** Bereitet im Hintergrund vor, was für die gewählte Stufe noch fehlt. Bis dahin bleibt das alte Bild. */
  private hole(): void {
    const art = this.soll, was = this.set.leicht ? 'leicht' : 'voll';
    this.kette = this.kette.then(() => (this.haben.has(stück(was, art)) ? undefined : this.lade(was, art))).catch((e: unknown) => {
      // Dann eben unvorbereitet: Ein stockendes Bild ist besser als eine Stufe, die nie kommt.
      console.error(e);
      this.haben.add(stück(was, art));
    });
  }
  /** Löst sich, wenn alles Bestellte bereitsteht */
  get geholt(): Promise<void> {
    return this.kette;
  }
  /** So viele Proben je Bildpunkt gelten gerade. Feine Bildpunkte glätten Kanten zum Teil schon selbst, und mit ihnen wächst vor allem der Speicher. */
  private get proben(): number {
    const { width, height } = this.gl.domElement, [grob, fein] = this.set.samples, n = this.gl.getPixelRatio() < DICHT ? grob : fein;
    return width * height > MOST ? Math.min(2, n) : n;
  }
  /** Das schmale Format kann nicht jede Grafikkarte beschreiben. */
  private get soll(): Bauart {
    return { samples: this.proben, schmal: this.set.schmal && this.gl.extensions.has('EXT_color_buffer_float') };
  }
  private get ist(): Bauart {
    return { samples: this.main.samples, schmal: this.main.texture.type === THREE.UnsignedInt101111Type };
  }
  private get bereit(): boolean {
    return !this.läuft || this.haben.has(stück(this.set.leicht ? 'leicht' : 'voll', this.soll));
  }
  /** Andere Shader, andere Kantenglättung oder ein anderes Format stehen noch aus. */
  get wechselt(): boolean {
    return this.set.leicht !== gilt('leicht') || !gleichGebaut(this.soll, this.ist);
  }
  /** Je Bild vor dem Zeichnen: Steht die Kamera im Zimmer? Hier wechselt auch die Fassung, sobald sie fertig ist. */
  sicht(drinnen: boolean): void {
    const { bereit } = this, leicht = bereit ? this.set.leicht : gilt('leicht');
    if (bereit && !gleichGebaut(this.soll, this.ist)) this.resize();
    if (!leicht) return umstellen(VOLL_AN);
    const an = new Set<Schalter>(['leicht']);
    if (drinnen) an.add('drinnen');
    umstellen(an);
  }
  private atme(): Promise<void> {
    return new Promise((r) => setTimeout(r, this.luft));
  }
  private async lade(was: Stück, art: Bauart): Promise<void> {
    const gl = this.gl, c = gl.getContext(), alle = this.sorten();
    const teile = STÜCKE[was].flatMap(([zustand, auf]) => alle.filter((o) => !auf || stoffe(o).some((m) => hört(m, auf))).map((o) => ({ o, zustand })));
    let offen: { isReady(): boolean }[] = [];
    // Höchstens so viele Bestellungen zugleich: Der Browser arbeitet sie der Reihe nach ab, und die Bilder stehen dahinter an.
    const warte = async (höchstens: number): Promise<void> => {
      do {
        await this.atme();
        if (c.isContextLost()) return;
        offen = offen.filter((p) => !p.isReady());
      } while (offen.length > höchstens);
    };
    for (const { o, zustand } of teile) {
      if (c.isContextLost()) return;
      const vorher = this.programs.length;
      vorab(stoffe(o), zustand, () => this.warmAlso(o));
      offen.push(...this.programs.slice(vorher));
      this.bekannt += this.programs.length - vorher;
      await warte(1);
    }
    await warte(0);
    if (c.isContextLost()) return;
    const ziel = this.probeziel(art);
    try {
      for (const { o, zustand } of teile) {
        if (c.isContextLost()) return;
        vorab(stoffe(o), zustand, () => this.probedreieck([o], ziel));
        await this.atme();
      }
    } finally {
      ziel.depthTexture!.dispose();
      ziel.dispose();
    }
    this.haben.add(stück(was, art));
  }
  resize(): void {
    const w = window.innerWidth, h = window.innerHeight, o = this.set;
    this.gl.setPixelRatio(this.pixels(o));
    this.gl.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.final.uniforms.uAspect!.value = w / h;
    // Genau so groß wie die Leinwand, sonst wird beim Übertragen alles ein wenig weich.
    const { width: W, height: H } = this.gl.domElement, { bereit } = this, art = bereit ? this.soll : this.ist, { samples } = art;
    if (!bereit) this.hole();
    if (this.main?.width === W && this.main.height === H && gleichGebaut(art, this.ist)) return;
    for (const t of [this.main, this.blurred, this.ao, this.aoSoft, ...this.chain]) t?.dispose();
    this.main?.depthTexture?.dispose();
    const depth = new THREE.DepthTexture(W, H, this.gl.capabilities.reversedDepthBuffer ? THREE.FloatType : THREE.UnsignedIntType);
    this.ohneTiefe = false;
    this.main = new THREE.WebGLRenderTarget(W, H, { ...format(art.schmal), samples, depthTexture: depth });
    this.blurred = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.HalfFloatType, depthBuffer: false });
    const half = { format: THREE.RedFormat, depthBuffer: false } as const;
    this.ao = new THREE.WebGLRenderTarget(W >> 1, H >> 1, half);
    this.aoSoft = new THREE.WebGLRenderTarget(W >> 1, H >> 1, half);
    // Das kleinste liest `probe` zurück, und three liest nur vier Kanäle.
    this.chain = Array.from({ length: LEVELS }, (_, i) => new THREE.WebGLRenderTarget(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)), { ...format(art.schmal && i < LEVELS - 1), depthBuffer: false }));
  }
  get height(): number {
    return this.main.height;
  }
  /** Bildhöhe, nach der sich die Feinheit richtet. Wer nur die Auflösung erhöht, bekommt dieselben Teile schärfer und nicht mehr davon. */
  get rows(): number {
    return Math.min(this.height, window.innerHeight * this.set.reihen);
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = m;
    this.gl.setRenderTarget(to);
    this.quad.render(this.gl);
  }
  /**
   * Übersetzung aller Shader anstoßen, ohne auf sie zu warten: Szene, Schatten, Nachbearbeitung und die Hilfsbilder aus `extra`. Der Browser übersetzt sie
   * nebeneinander, während die Seite weiterrechnet. Gezeichnet wird erst, wenn `ready` alle meldet: Wer vorher zeichnet, wartet in einem einzigen Aufruf auf
   * alle, und Safari wirft die Grafik nach 15 Sekunden Warten weg. Was hier fehlt, hält später das Bild an; die Entwicklungsfassung warnt dann in der Konsole (`main.ts`).
   */
  warm(extra: readonly (readonly [THREE.Scene, THREE.Camera])[] = []): void {
    // Ohne Normalen wie die Fläche, mit der `pass` später zeichnet. Sonst wären es andere Shader.
    const gl = this.gl, before = gl.getRenderTarget(), pass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).deleteAttribute('normal'));
    gl.setRenderTarget(this.main);
    gl.compile(this.scene, this.camera);
    this.warmShadows();
    if (this.set.leicht) for (const o of this.sorten()) if (stoffe(o).some((m) => hört(m, ['drinnen']))) vorab(stoffe(o), LEICHT_OFFEN, () => this.warmAlso(o));
    for (const [scene, camera] of extra) gl.compile(scene, camera);
    // Für die Shader gilt jedes Ziel gleich, es muss nur eins sein. Die eigenen für Unschärfe und Verdeckung entstünden sonst auch auf Stufen, die beides nicht zeichnen.
    gl.setRenderTarget(this.chain[0]!);
    for (const m of [this.aoPass, this.aoBlur, this.dof, this.down, this.up, this.depthAt, this.final]) {
      pass.material = m;
      if (m === this.final) gl.setRenderTarget(null);
      gl.compile(pass, this.camera);
    }
    pass.geometry.dispose();
    gl.setRenderTarget(before);
  }
  /** Dasselbe für etwas, das erst nach `warm` ins Bild kommt */
  warmAlso(o: THREE.Object3D): void {
    const before = this.gl.getRenderTarget();
    this.gl.setRenderTarget(this.main);
    this.gl.compile(o, this.camera, this.scene);
    this.gl.setRenderTarget(before);
  }
  /** Schattenwerfer mit dem Material, das three ihnen im Schattenbild gibt. Sammelnetze und Exemplare behalten es: Teilten sie sich eins mit den einzelnen, suchte three den Shader in jedem Bild neu. */
  private warmShadows(): void {
    const worn: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.castShadow) return;
      const m = [o.material].flat()[0] as THREE.Material, side = m.shadowSide ?? SHADOW_SIDE[m.side];
      const art = o instanceof THREE.BatchedMesh ? 'sammel' : o instanceof THREE.InstancedMesh ? (o.instanceColor ? 'bunt' : 'exemplar') : '', key = `${side} ${art}`;
      let depth = o.customDepthMaterial ?? this.depths.get(key);
      if (!depth) this.depths.set(key, (depth = new THREE.MeshDepthMaterial()));
      if (art) o.customDepthMaterial = depth;
      depth.side = side;
      worn.push([o, o.material]);
      o.material = depth;
    });
    this.gl.compile(this.scene, this.camera);
    for (const [o, m] of worn) o.material = m;
  }
  private get programs(): readonly { isReady(): boolean; getUniforms(): unknown }[] {
    return this.gl.info.programs as never;
  }
  /** Löst sich, wenn die Grafikkarte alles Bestellte wirklich gezeichnet hat. Nur für `?diagnose`, im Betrieb bremste das Warten. */
  async fertig(): Promise<void> {
    const c = this.gl.getContext() as WebGL2RenderingContext, zaun = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0);
    c.flush();
    while (zaun && !c.isContextLost() && c.getSyncParameter(zaun, c.SYNC_STATUS) !== c.SIGNALED) await new Promise((r) => setTimeout(r));
    c.deleteSync(zaun);
  }
  /** Grafikkarte, Schnittstelle und Treiber, wie der Browser sie nennt */
  get grafik(): string {
    const c = this.gl.getContext(), x = c.getExtension('WEBGL_debug_renderer_info');
    return String(c.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : c.RENDERER));
  }
  /** Anteil der fertig übersetzten Shader. Fragt nur, wartet nie. */
  get ready(): number {
    const all = this.programs;
    return all.length ? all.filter((p) => p.isReady()).length / all.length : 1;
  }
  /**
   * Nimmt nach dem Übersetzen alles in kleinen Schritten in Betrieb. Den letzten Teil eines Shaders baut die Grafikkarte erst, wenn das erste Dreieck damit
   * gezeichnet wird; im ersten Bild und beim ersten Heranfahren stünde Safari dafür sekundenlang. Deshalb zeichnet hier von jeder Sorte das kleinste Netz ein Dreieck.
   */
  async prime(pause: () => Promise<void>): Promise<void> {
    const c = this.gl.getContext(), art = this.ist, ziel = this.probeziel(art);
    for (const p of [...this.programs]) {
      p.getUniforms();
      await pause();
    }
    const list = this.sorten(), offen = this.set.leicht ? list.filter((o) => stoffe(o).some((m) => hört(m, ['drinnen']))) : [];
    for (let i = 0; i < list.length && !c.isContextLost(); i += 3) {
      this.gl.shadowMap.needsUpdate = true;
      this.probedreieck(list.slice(i, i + 3), ziel);
      await pause();
    }
    for (const o of offen) {
      for (const zustand of [LEICHT_ZU, LEICHT_OFFEN]) vorab(stoffe(o), zustand, () => this.probedreieck([o], ziel));
      await pause();
    }
    ziel.depthTexture!.dispose();
    ziel.dispose();
    // Die Proben des Ziels: Ändert sich das Fenster beim Laden, hat das Bild inzwischen andere, und `hole` holt sie nach.
    this.haben.add(stück(this.set.leicht ? 'leicht' : 'voll', art));
    this.bekannt = this.programs.length;
    this.läuft = true;
    this.hole();
  }
  /** Von jeder Sorte das kleinste Netz */
  private sorten(): THREE.Mesh[] {
    const sorts = new Map<string, THREE.Mesh>(), size = (o: THREE.Mesh): number => o.geometry.getAttribute('position')?.count ?? Infinity;
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || (o instanceof THREE.InstancedMesh && !o.instanceMatrix.count)) return;
      const k = sort(o), known = sorts.get(k);
      if (!known || size(o) < size(known)) sorts.set(k, o);
    });
    return [...sorts.values()];
  }
  /** Klein, aber von derselben Sorte wie das Bild: Danach richtet sich der letzte Teil des Übersetzens. In `main` liest beim Wechsel noch jemand die Tiefe. */
  private probeziel({ samples, schmal }: Bauart): THREE.WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(8, 8, { ...format(schmal), samples, depthTexture: new THREE.DepthTexture(8, 8, this.main.depthTexture!.type) });
  }
  private probedreieck(netze: readonly THREE.Mesh[], ziel: THREE.WebGLRenderTarget): void {
    const gl = this.gl, all: Drawn[] = [], before = gl.getRenderTarget();
    this.scene.traverse((o) => void ('geometry' in o && 'material' in o && all.push(o as Drawn)));
    const masks = all.map((o) => o.layers.mask), back = netze.map((o) => alone(o));
    // Nur die Netze dieses Schritts sind zu sehen, die Lichter immer.
    all.forEach((o) => o.layers.disableAll());
    for (const o of netze) o.layers.enable(0);
    try {
      gl.setRenderTarget(ziel);
      gl.render(this.scene, this.camera);
    } finally {
      gl.setRenderTarget(before);
      all.forEach((o, n) => (o.layers.mask = masks[n]!));
      for (const f of back.reverse()) f();
    }
    // Fragt nach und wartet so auf genau diesen Schritt. Sonst sammelte sich alles bis zum ersten Bild an.
    gl.getContext().getError();
  }
  /**
   * Entfernung längs der Blickachse von dem, was das letzte Bild an diesen Bildpunkten zeigt (CSS-Pixel). Infinity: nichts, nur Leere; null: Die Grafik antwortet nicht.
   * Wartet, bis das Bild fertig ist, also nur für einzelne Tipps. Viele Punkte auf einmal kosten nicht mehr als einer.
   */
  distances(at: readonly ImagePoint[]): (number | null)[] {
    const out: (number | null)[] = [];
    for (let i = 0; i < at.length; i += POINTS) {
      const some = at.slice(i, i + POINTS), texels = new Uint8Array(some.length * 4);
      if (this.measure(some)) this.gl.readRenderTargetPixels(this.dots, 0, 0, some.length, 1, texels);
      out.push(...this.decode(texels));
    }
    return out;
  }
  private measure(at: readonly ImagePoint[]): boolean {
    const u = this.depthAt.uniforms, to = this.points.image.data as Float32Array;
    if (this.gl.getContext().isContextLost()) return false;
    this.gefragt = performance.now();
    // Nur für die erste Frage nach einer Weile: Dasselbe Bild noch einmal, ohne Schatten, jetzt mit Tiefe.
    if (this.ohneTiefe) this.zeichne(true);
    at.forEach(({ x, y }, i) => { to[i * 4] = x / window.innerWidth; to[i * 4 + 1] = 1 - y / window.innerHeight; });
    this.points.needsUpdate = true;
    u.tD!.value = this.main.depthTexture;
    u.tAt!.value = this.points;
    (u.uCam!.value as THREE.Vector2).set(this.camera.near, this.camera.far);
    this.pass(this.depthAt, this.dots);
    this.gl.setRenderTarget(null);
    return true;
  }
  private decode(texels: Uint8Array): (number | null)[] {
    return Array.from({ length: texels.length / 4 }, (_, i) => {
      const [r, g, b, a] = texels.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number], z = r / 255 + g / 65025 + b / 16581375;
      return !a ? null : z > 0.99 ? Infinity : z * this.camera.far;
    });
  }
  /** Vor allen Zeichenschritten eines Bildes, damit die Zählung vollständig ist */
  begin(): void {
    this.gl.info.reset();
  }
  /**
   * Stichprobe des letzten Bildes, ohne darauf zu warten. `ungültig`: Eine unmögliche Zahl steckt darin, das Glühen trägt sie über das halbe Bild, und es wird schwarz.
   * `leer`: In der Mitte ist nichts gezeichnet, denn dort liegt sonst immer etwas, und sei es die Zimmerwand.
   */
  async probe(): Promise<'ungültig' | 'leer' | null> {
    const small = this.chain[LEVELS - 1]!, { mitte, main } = this, a = new Uint16Array(small.width * small.height * 4), b = new Uint16Array(8 * 8 * 4);
    // Die Mitte kommt Punkt für Punkt in ein eigenes Ziel mit vier Kanälen, denn three liest `main` nicht in jedem Format.
    mitte.viewport.set(4 - (main.width >> 1), 4 - (main.height >> 1), main.width, main.height);
    this.down.uniforms.tC!.value = main.texture;
    (this.down.uniforms.uPx!.value as THREE.Vector2).set(0, 0);
    this.down.uniforms.uCut!.value = 0;
    this.pass(this.down, mitte);
    this.gl.setRenderTarget(null);
    // Ohne Glühen ist die Kette nicht gezeichnet.
    await Promise.all([...(this.set.bloom ? [this.gl.readRenderTargetPixelsAsync(small, 0, 0, small.width, small.height, a)] : []), this.gl.readRenderTargetPixelsAsync(mitte, 0, 0, 8, 8, b)]);
    const { schmal } = this.ist, broken = (v: number): boolean => (v & 0x7c00) === 0x7c00, clear = this.gl.getClearColor(new THREE.Color()).toArray().map(THREE.DataUtils.toHalfFloat);
    if (a.some(broken) || b.some(broken)) return 'ungültig';
    // Schmal hat Blau fünf statt zehn binäre Stellen, eine davon sind also 32.
    const ungenau = schmal ? 32 : 2;
    return b.every((v, i) => i % 4 === 3 || Math.abs(v - clear[i % 4]!) < ungenau) ? 'leer' : null;
  }
  render(): void {
    const o = this.set, gl = this.gl;
    // In jedem Bild: Eine ältere Karte zeigt Züge und Leute, wo sie waren, und sie werfen dann Schatten auf sich selbst.
    gl.shadowMap.needsUpdate = true;
    // Was dazu neu auf die Grafikkarte muss, richtet sich nach den Lagen in der Welt. three führt sie sonst erst im Zeichnen nach und muss es dann nicht noch einmal.
    this.scene.updateMatrixWorld();
    hochladen(gl, this.scene);
    const ao = o.ao > 0 && this.occlusion > 0, unscharf = o.dof > 0 && this.aperture > 0.01;
    this.zeichne(ao || unscharf || performance.now() - this.gefragt < GEFRAGT);
    if (ao) {
      const c = this.camera, a = this.aoPass.uniforms, b = this.aoBlur.uniforms, t = Math.tan((c.fov * Math.PI) / 360);
      a.tD!.value = b.tD!.value = this.main.depthTexture;
      (a.uPx!.value as THREE.Vector2).set(1 / this.ao.width, 1 / this.ao.height);
      (b.uPx!.value as THREE.Vector2).copy(a.uPx!.value as THREE.Vector2);
      (a.uCam!.value as THREE.Vector3).set(c.near, c.far, 0);
      (b.uCam!.value as THREE.Vector3).set(c.near, c.far, 0);
      (a.uTan!.value as THREE.Vector2).set(t * c.aspect, t);
      b.tA!.value = this.ao.texture;
      this.pass(this.aoPass, this.ao);
      this.pass(this.aoBlur, this.aoSoft);
    }
    this.final.uniforms.tA!.value = this.aoSoft.texture;
    this.final.uniforms.uAo!.value = ao ? this.occlusion : 0;
    const { schärfe } = this;
    schärfe.uAp.value = unscharf ? this.aperture : 0;
    if (unscharf) {
      const u = this.dof.uniforms;
      u.tC!.value = this.main.texture;
      u.tD!.value = this.main.depthTexture;
      (u.uPx!.value as THREE.Vector2).set(1 / this.main.width, 1 / this.main.height);
      schärfe.uNear.value = this.camera.near;
      schärfe.uFar.value = this.camera.far;
      schärfe.uFocus.value = this.focus;
      schärfe.uMax.value = this.main.height * this.blur;
      schärfe.uSharp.value = this.sharp;
      this.pass(this.dof, this.blurred);
    }
    if (o.bloom) this.glühen(this.main);
    this.final.uniforms.tC!.value = this.main.texture;
    // Verworfenes gar nicht erst anbieten: Der Browser leert es sonst vor dem Lesen, auch wenn der Shader es nie liest.
    this.final.uniforms.tD!.value = unscharf ? this.main.depthTexture : null;
    this.final.uniforms.tU!.value = this.blurred.texture;
    this.final.uniforms.tB!.value = this.chain[0]!.texture;
    this.final.uniforms.uBloom!.value = o.bloom ? 0.35 : 0;
    this.final.uniforms.uExp!.value = this.exposure;
    this.pass(this.final, null);
  }
  /**
   * Die Szene nach `main`. Ohne `tiefe` braucht sie danach niemand mehr: Telefone zeichnen in Kacheln und müssten sie sonst für das ganze Bild in den Speicher schreiben.
   * Verworfen wird, solange `main` das Ziel ist, später ist sie schon geschrieben. Mit Kantenglättung ist das Ziel das Bild mit allen Proben. three hat es da schon
   * zusammengerechnet, und die Proben braucht keiner mehr, weder Farbe noch Tiefe. three verwirft sie nur in einem einzigen Browser (`OculusBrowser`) selbst.
   */
  private zeichne(tiefe: boolean): void {
    const { gl, main, scene } = this, c = gl.getContext() as WebGL2RenderingContext;
    main.resolveDepthBuffer = tiefe;
    scene.matrixWorldAutoUpdate = false;
    gl.setRenderTarget(main);
    // Ohne eigenes Löschen: three löscht nach dem Schatten selbst. Davor noch einmal hieße auf Telefonen, ein leeres Bild zu speichern.
    gl.render(scene, this.camera);
    scene.matrixWorldAutoUpdate = true;
    // Mit dieser Erweiterung zeichnet three gleich in das fertige Bild.
    const proben = main.samples > 0 && !gl.extensions.has('WEBGL_multisampled_render_to_texture');
    if (proben || !tiefe) c.invalidateFramebuffer(c.FRAMEBUFFER, proben ? [c.COLOR_ATTACHMENT0, c.DEPTH_ATTACHMENT] : [c.DEPTH_ATTACHMENT]);
    this.ohneTiefe = !tiefe;
  }
  private glühen(src: THREE.WebGLRenderTarget): void {
    const gl = this.gl;
    let from = src;
    this.chain.forEach((t, i) => {
      this.down.uniforms.tC!.value = from.texture;
      (this.down.uniforms.uPx!.value as THREE.Vector2).set(1 / from.width, 1 / from.height);
      this.down.uniforms.uCut!.value = i === 0 ? 1.15 : 0;
      this.pass(this.down, t);
      from = t;
    });
    const auto = gl.autoClear;
    gl.autoClear = false;
    // Feinere Bildpunkte machten den Hof sonst schmaler. Weiter als anderthalbmal zeigt sich das Raster.
    const weit = THREE.MathUtils.clamp(gl.getPixelRatio() / QUALITY.mittel.pixel, 1, 1.5);
    this.up.uniforms.uWeit!.value = weit;
    for (let i = LEVELS - 1; i > 0; i--) {
      const a = this.chain[i]!;
      this.up.uniforms.tC!.value = a.texture;
      (this.up.uniforms.uPx!.value as THREE.Vector2).set(1 / a.width, 1 / a.height);
      this.pass(this.up, this.chain[i - 1]!);
    }
    gl.autoClear = auto;
  }
}
