import * as THREE from 'three';
import { ohneLagen } from './strecken.ts';
import { INTERIOR_GLSL, INTERIOR_U } from './interior.ts';
import { KORN, fassbar, korn } from './fassung.ts';
import { abgeben, bogen } from './kopie.ts';
import { PEEP, peepUniforms } from './camera/peep.ts';
import { nimm } from './table/boden.ts';
import { TUNNEL_GLSL, zugLicht } from './table/roehren.ts';
import { FRAG_STUFF, NORMAL_STUFF, STUFF } from './surface.ts';
import { GRID, GX, GZ, HALF_X, HALF_Z, QUARTERS } from '../world/layout.ts';
import { beimWechsel, t } from '../sprache/index.ts';
import { malNach } from './schriften.ts';

let heightTex: THREE.Texture | null = null;
/** Entsteht erst beim Zeichnen: Das ganze Gelände zu rechnen dauert, und wer nur baut und zählt, braucht es nicht. */
function heightMap(): THREE.Texture {
  if (heightTex) return heightTex;
  // Halbe Genauigkeit: Lineares Filtern voller Fließkommazahlen fehlt auf vielen Handys.
  const made = abgeben(new THREE.DataTexture(nimm('halb'), GX, GZ, THREE.RedFormat, THREE.HalfFloatType));
  made.minFilter = made.magFilter = THREE.LinearFilter;
  made.needsUpdate = true;
  return (heightTex = made);
}

/** Gemeinsame Werte aller Oberflächen der Anlage. */
export const U = {
  uTime: { value: 0 },
  /** Bemalung (Abstandsfelder), eigene Farben, Licht: je einmal ganzer Tisch und einmal scharf um den Blick */
  uInk: { value: null as THREE.Texture | null },
  uInkNear: { value: null as THREE.Texture | null },
  uTint: { value: null as THREE.Texture | null },
  uTintNear: { value: null as THREE.Texture | null },
  uLight: { value: null as THREE.Texture | null },
  uLightNear: { value: null as THREE.Texture | null },
  /** 1, solange hoch oben ein Feuer brennt: Erst dann gilt die zweite Ebene von `uLight`. */
  uBrennt: { value: 0 },
  /** Nahausschnitt: Mitte, Deckung, Kehrwert der halben Kante */
  uWin: { value: new THREE.Vector4(0, 1e6, 1, 1) },
  uShade: { value: null as THREE.Texture | null },
  uHeight: { get value(): THREE.Texture { return heightMap(); } },
  uKorn: { get value(): THREE.Texture { return korn(); } },
  uRoadSnow: { value: null as THREE.Texture | null },
  /** Ferne Schatten, siehe shadows.ts */
  uFarShadow: { value: null as THREE.Texture | null },
  uFarMatrix: { value: new THREE.Matrix4() },
  /** Einheiten je Punkt der Fernkarte, Stärke */
  uFarInfo: { value: new THREE.Vector2(0.2, 0) },
  uPower: { value: QUARTERS.map(() => 1) },
  /** Bühne hoch über dem Gelände: x, z, Halbmesser (0: keine), Höhe ihres Bodens. Dort zählt das Lampenlicht ab diesem Boden. */
  uBuehne: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** 0 Tag … 1 Lampen an */
  uNight: { value: 0 },
  uDay: { value: 1 },
  uCover: { value: 0.5 },
  uMist: { value: 0 },
  uMistCol: { value: new THREE.Color(0.5, 0.55, 0.65) },
  /** Dunst der Tiefe: Beginn, Zunahme je Einheit, größte Stärke */
  uHaze: { value: new THREE.Vector3(1e6, 0, 0) },
  uHazeCol: { value: new THREE.Color(0.5, 0.55, 0.65) },
  uAurora: { value: 0 },
  /** Zur Sonne oder zum Mond, Farbe mal Stärke; Wind 0 bis 1; 0 auf der niedrigen Detailstufe. Für das Wasser. */
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  uWind: { value: 0 },
  uFein: { value: 1 },
  /** Zeit des Wassers, läuft bei wenig Bewegung langsamer */
  uWelle: { value: 0 },
  uTwinkle: { value: 1 },
  /** Größe eines Bildpunkts in Entfernung 1; Muster unterhalb davon blenden aus */
  uPx: { value: 0.0005 },
  /** Werkstoffe und Verschattung am Wandfuß: 0 aus, 1 an */
  uRich: { value: 1 },
  /** Züge in den Tunneln, siehe table/roehren.ts */
  uZug: zugLicht,
  ...peepUniforms,
};

export const GLSL_COMMON = /* glsl */ `
uniform float uTime, uNight, uDay, uCover, uMist, uAurora, uTwinkle, uPx, uRich, uBrennt;
uniform vec3 uMistCol, uHaze, uHazeCol;
uniform vec4 uWin, uBuehne;
uniform highp sampler2DArray uLight;
uniform sampler2D uLightNear, uHeight;
uniform float uPower[${QUARTERS.length}];
const vec2 HALF = vec2(${HALF_X.toFixed(1)}, ${HALF_Z.toFixed(1)});
vec2 mapUv(vec2 p){ return p / (2.0*HALF) + 0.5; }
float h21(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
/** Wert und Ableitung */
vec3 vnoised(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.0-2.0*f), du=6.0*f*(1.0-f);
  float a=h21(i), b=h21(i+vec2(1,0)), c=h21(i+vec2(0,1)), d=h21(i+vec2(1,1)), k=a-b-c+d;
  return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y, du*vec2((b-a)+k*u.y, (c-a)+k*u.x)); }
${KORN}
/** Anteil des Nahausschnitts an dieser Stelle: innen 1, auf den äußeren 12 % der Kante weich auf 0 */
float nearShare(vec2 p){ vec2 q = abs(p-uWin.xy)*uWin.w; return uWin.z*(1.0 - smoothstep(0.76, 0.98, max(q.x,q.y))); }
vec2 nearUv(vec2 p){ return (p-uWin.xy)*uWin.w*0.5 + 0.5; }
/** Lampenlicht am Boden. Einziger Zugang zu den Lichtkarten. */
vec3 lightAt(vec2 p){
  float k = nearShare(p); vec3 c = k < 1.0 ? textureLod(uLight, vec3(mapUv(p), 0.0), 0.0).rgb : vec3(0.0);
  return k > 0.0 ? mix(c, textureLod(uLightNear, nearUv(p), 0.0).rgb, k) : c;
}
/** Viele Feuer zusammen glühen, statt zu blenden. Schwach ist ihr Licht golden, sonst machte es blauen Schnee rosa; stark ist es orange. */
vec3 feuerFarbe(float s){ s *= 1.35/(1.0 + 1.5*s); return s*mix(vec3(1.0,0.38,0.03), vec3(1.0,0.34,0.05), smoothstep(0.1, 0.6, s)); }
/** Was die Feuer hoch oben von einer Fläche der Farbe a zurückwerfen: Neben ihnen ist ihr Licht eng und kräftig, am Boden weit. Was sich ihnen zuwendet, bekommt mehr. */
vec3 feuerAuf(vec3 a, vec3 wp, vec3 n, float nadel){
  if (uBrennt < 0.5) return vec3(0.0);
  vec3 f = textureLod(uLight, vec3(mapUv(wp.xz + n.xz*2.6), 1.0), 0.0).rgb;
  if (f.r < 0.0005) return vec3(0.0);
  float hinten = textureLod(uLight, vec3(mapUv(wp.xz - n.xz*2.6), 1.0), 0.0).b, zu = smoothstep(0.4, 0.85, f.b/(f.b + hinten + 0.0001));
  float unter = f.g/f.r - wp.y, hinauf = max(-unter - 1.0, 0.0);
  float s = (1.5*f.r + 2.0*f.b/(1.0 + 0.05*unter*unter)) / (1.0 + 0.04*hinauf*hinauf);
  s *= mix(1.0, 0.15 + 1.35*zu, length(n.xz))*(0.55 + 0.45*n.y*clamp(unter*0.25, -1.0, 1.0) + 0.3*(1.0-abs(n.y)));
  // Fast reines Orange löscht jedes Grün aus, und auf Reif hebt es sich mit dem Blau der Nacht zu Beige auf. Darum behält Grün seine Farbe, und Nadeln werden nur an der Kante zum Feuer golden.
  float laub = smoothstep(0.08, 0.45, (a.g - max(a.r, a.b))/(a.g + 0.0001)); vec3 l = feuerFarbe(s);
  return a*(nadel > 0.5 ? l.r*mix(vec3(0.36,0.36,0.03), vec3(1.5,0.57,0.02), zu*zu) : mix(l, l.r*vec3(1.6,0.95,0.2), laub));
}
/** Höhentextur auf Rasterpunkte ausgerichtet, damit sie mit heightAt übereinstimmt */
float groundAt(vec2 p){ return textureLod(uHeight, ((p+HALF)*${(1 / GRID).toFixed(1)}+0.5)/vec2(${GX}.0,${GZ}.0), 0.0).r; }
vec3 lampLight(vec3 wp, vec3 n, float h){
  if (any(greaterThan(abs(wp.xz + n.xz*1.3), HALF))) return vec3(0.0);
  // Die Karte kennt auch die Lampen unten am Boden, darum zählt sie oben nur gedämpft.
  float stark = 1.0;
  if (wp.y > uBuehne.w - 0.4 && distance(wp.xz, uBuehne.xy) < uBuehne.z) { h = wp.y - uBuehne.w; stark = 0.38; }
  // Unter der Erde liegt nur die Werkstatt; dort brennen eigene Lampen.
  if (h < -0.6) return wp.z > 61.0 && wp.z < 75.5 && wp.x < -60.0 ? vec3(1.0,0.74,0.46)*(0.55+0.35*max(n.z,0.0)+0.2*max(n.y,0.0)) : vec3(0.0);
  float k = exp(-max(h-1.6,0.0)*0.42);
  return lightAt(wp.xz + n.xz*1.3) * k * stark * (0.55 + 0.45*max(n.y,0.0) + 0.3*(1.0-abs(n.y)));
}
/** Höhe des Bildpunkts über dem Gelände; von paint gesetzt, damit niemand die Karte zweimal liest */
float gAbove = -1e9;
/** Feste Schnittstelle: Die Fabrik ersetzt genau diese Fassung per #define durch ihr Raumlicht. */
vec3 lampLight(vec3 wp, vec3 n){ return lampLight(wp, n, gAbove > -1e8 ? gAbove : wp.y - groundAt(wp.xz)); }
vec3 applyMist(vec3 c, vec3 wp, vec3 cam){
  float d = distance(wp, cam);
  // Dunst staffelt die Tiefe hinter dem Blickpunkt, der Blickpunkt selbst bleibt klar.
  c = mix(c, uHazeCol, uHaze.z*(1.0-exp(-max(d-uHaze.x,0.0)*uHaze.y))*exp(-max(wp.y,0.0)*0.012));
  // Nebel gibt es nur über dem Tisch: Zur Kante hin läuft er aus, Schnittflächen, Rahmen und Zimmer bleiben klar.
  vec2 rand = HALF - abs(wp.xz); float innen = smoothstep(0.1, 7.0, min(rand.x, rand.y));
  if (uMist*innen < 0.004) return c;
  // Nebel liegt als Schicht im Tal, nach oben wird er schnell dünner. Es zählt der Weg des Blicks durch die Schicht: Von oben sieht man hindurch, flach hinein nicht.
  float y = max(wp.y, 0.0), top = max(cam.y, 0.0), up = top - y, a = exp(-y*0.24);
  float way = abs(up) > 0.05 ? (a - exp(-top*0.24))/(0.24*up) : a;
  // Bänke in zwei Größen, die zweite gedreht: So zeigt sich kein Raster. Über dem Wasser liegen sie dichter.
  vec2 q = wp.xz*0.016 + vec2(uTime*0.012, uTime*0.005);
#ifdef LEICHT
  float n = korn(q, 0.0).r*0.62 + korn(mat2(0.8,0.6,-0.6,0.8)*q*2.7 + 7.0, 0.0).r*0.38;
#else
  float n = vnoise(q)*0.62 + vnoise(mat2(0.8,0.6,-0.6,0.8)*q*2.7 + 7.0)*0.38;
#endif
  float bank = 0.1 + 1.5*smoothstep(0.34, 0.72, n) + 0.12*smoothstep(-0.3, -1.0, wp.y);
  // Flach über den ganzen Tisch gesehen wächst der Weg nicht endlos, sonst wäre schon leichter Dunst eine Wand.
  float f = innen*0.9*(1.0 - exp(-uMist*bank*2.6*(1.0 - exp(-way*d*0.05))));
  // Von nah gäbe jede Bank einen weißen Schleier vor dem Blickpunkt. Darum bleibt es bis kurz hinter ihm klar, weich nach Tiefe und nach Blickabstand: Ab etwa 130 Einheiten ist der Nebel voll da.
  float nah = 1.0 - smoothstep(30.0, 160.0, uHaze.x);
  f *= 1.0 - 0.86*nah*(1.0 - smoothstep(uHaze.x*0.9, uHaze.x*3.2, d));
  return mix(c, uMistCol + lightAt(wp.xz)*0.5 + (uBrennt > 0.5 ? feuerFarbe(textureLod(uLight, vec3(mapUv(wp.xz), 1.0), 0.0).r)*0.3 : vec3(0.0)), f);
}
/** 1, solange ein Muster dieser Größe mehrere Bildpunkte bedeckt, sonst weich 0 */
float seen(float size, float dist){ return 1.0 - smoothstep(0.22*size, 0.55*size, dist*uPx); }
/** Funkelnde Kristalle: wenige Zellen blitzen auf, wenn sich Blick oder Zeit ändern */
float sparkle(vec2 p, vec3 cam, float dist){
  // Eigene Streuung: h21 wiederholt sich auf ganzen Zahlen, die Kristalle lägen in Reihen.
  vec2 c = floor(p*13.0); vec3 q = fract(c.xyx*0.1031); q += dot(q, q.yzx + 33.33); if (fract((q.x+q.y)*q.z) < 0.985) return 0.0;
  // Rund und kleiner als die Zelle, sonst sähe man aus der Nähe Quadrate
  float spot = 1.0 - smoothstep(0.16, 0.36, length(p*13.0 - c - 0.5)); if (spot <= 0.0) return 0.0;
  float w = 0.5+0.5*sin(uTime*1.1*uTwinkle + h21(c+3.0)*40.0 + dot(cam.xz, vec2(0.9,0.7)));
  return spot*w*w*w*w*seen(0.077*3.0, dist);
}
`;

/** Statt der Schattenabfrage von three: am Rand der nahen Karte weich in die Fernkarte übergehen. */
const SHADE_HEAD = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
#ifdef USE_REVERSED_DEPTH_BUFFER
#define ZUM_LICHT 1.0
#else
#define ZUM_LICHT -1.0
#endif
uniform sampler2DShadow uFarShadow; uniform mat4 uFarMatrix; uniform vec2 uFarInfo;
/**
 * Auf groben Rundungen zeigt die weiche Normale noch zur Sonne, während die Facette schon abgewandt ist. Sie liegt dann genau auf ihrem eigenen
 * Schatten und bekommt Streifen. Nur dort rückt der Punkt ein bis zweieinhalb Einheiten zum Licht; die Karte ist 800 tief, siehe shadows.ts.
 * Wer seine Normale im Bildpunkt rechnet (Gelände), hat dieses Auseinanderlaufen nicht.
 */
vec4 offFacet(vec4 sc, vec3 light){
#ifndef NORMAL_IM_PUNKT
  vec3 sun = inverseTransformDirection(light, viewMatrix);
  float facet = dot(normalize(cross(dFdx(vWp), dFdy(vWp))), sun), smoothed = dot(normalize(vWn), sun);
  // Je flacher das Licht die Facette streift, desto tiefer reicht sie in ihren eigenen Schatten.
  sc.z += ZUM_LICHT*mix(0.003, 0.0012, smoothstep(0.0, 0.2, abs(facet)))*(1.0 - smoothstep(0.1, 0.35, facet))*smoothstep(0.01, 0.07, smoothed - facet);
#endif
  return sc;
}
float sunShade(float near, vec4 sc){
  vec2 q = abs(sc.xy*2.0-1.0); float k = smoothstep(0.80, 0.97, max(q.x,q.y));
  if (k <= 0.0) return near;
  float far = 1.0;
  if (uFarInfo.y > 0.0) {
    vec3 c = (uFarMatrix * vec4(vWp + normalize(vWn)*uFarInfo.x*1.2, 1.0)).xyz; vec2 px = 1.0/vec2(textureSize(uFarShadow, 0));
    if (all(greaterThan(c, vec3(0.0))) && all(lessThan(c, vec3(1.0)))) {
#ifdef LEICHT
      far = texture(uFarShadow, c);
#else
      far = 0.0; float phi = interleavedGradientNoise(gl_FragCoord.xy)*PI2;
      for (int i=0;i<5;i++) far += texture(uFarShadow, vec3(c.xy + vogelDiskSample(i,5,phi)*px*1.3, c.z))*0.2;
#endif
      far = mix(1.0, far, uFarInfo.y);
    }
  }
  return mix(near, far, k);
}
#endif
`;
const NEAR_CALL = /getShadow\( directionalShadowMap\[ i \],[^?:]*?vDirectionalShadowCoord\[ i \] \)/;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(NEAR_CALL, (s) => `sunShade( ${s.replace('vDirectionalShadowCoord[ i ]', 'offFacet( vDirectionalShadowCoord[ i ], directLight.direction )')}, vDirectionalShadowCoord[ i ] )`);
if (LIGHTS === THREE.ShaderChunk.lights_fragment_begin) throw new Error('Schattenabfrage von three hat sich geändert, siehe SHADE_HEAD in material.ts');

/** Dasselbe Licht für `LEICHT`: matt statt GGX, ein schlichter Glanz, die Schattenkarte dreimal gefragt statt fünfmal und ohne Winkelrechnung. Einmal reicht nicht: Drähte würfen gestrichelte Schatten. */
const LEICHTES_LICHT = /* glsl */ `
  // Damit überspringt \`lights_fragment_end\` den Rest des vollen Lichts.
  #undef RE_IndirectDiffuse
  #undef RE_IndirectSpecular
  { vec3 zumLicht = directionalLights[0].direction, matt = diffuseColor.rgb*(1.0-metalnessFactor)*RECIPROCAL_PI*0.955; float hell = max(dot(normal, zumLicht), 0.0);
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow karte = directionalLightShadows[0]; vec4 sc = offFacet(vDirectionalShadowCoord[0], zumLicht); vec2 rand = abs(sc.xy-0.5), weit = min(karte.shadowRadius, 2.0)/karte.shadowMapSize; sc.z -= ZUM_LICHT*karte.shadowBias;
    float near = max(rand.x, rand.y) > 0.5 || sc.z > 1.0 ? 1.0 : (texture(directionalShadowMap[0], vec3(sc.xy + weit*vec2(0.0,0.7), sc.z)) + texture(directionalShadowMap[0], vec3(sc.xy + weit*vec2(0.61,-0.35), sc.z)) + texture(directionalShadowMap[0], vec3(sc.xy + weit*vec2(-0.61,-0.35), sc.z)))/3.0;
    hell *= receiveShadow ? sunShade(near, vDirectionalShadowCoord[0]) : 1.0;
  #endif
    vec3 sonne = directionalLights[0].color*hell; float rau = max(roughnessFactor, 0.2), eng = 2.0/(rau*rau*rau*rau);
    reflectedLight.directDiffuse += sonne*matt;
    reflectedLight.directSpecular += sonne*mix(vec3(0.04), diffuseColor.rgb, metalnessFactor)*0.04*eng*pow(max(dot(normal, normalize(zumLicht + normalize(vViewPosition))), 0.0), eng);
    reflectedLight.indirectDiffuse += getHemisphereLightIrradiance(hemisphereLights[0], normal)*matt; }
`;

export type PaintOpts = {
  snow?: boolean; roughness?: number; metalness?: number; side?: THREE.Side; map?: THREE.Texture; frag?: string; head?: string; mist?: boolean; lamp?: number;
  /** Kachel: Netz aus `bake(…, true)`, Farben als Wurzel in Bytes, `aMat` in Bytes, gezeichnet als `Streckennetz` */
  packed?: boolean;
  /** GLSL im Eckenshader: Deklarationen, nach der Normale, nach der Lage, nach `vWp` */
  vertex?: { head: string; normal?: string; place?: string; after?: string };
  /** GLSL-Ausdruck für die Weltnormale im Bildpunkt statt der interpolierten */
  normal?: string;
  /** Wandfuß verschatten; nur für Dinge, die auf dem Gelände stehen */
  foot?: boolean;
  /** Trägt keine Raumnummer und nimmt das Raumlicht dort an, wo es gerade ist */
  roam?: boolean;
  /** Steht und fährt nie in einem Raum oder Tunnel. Der Shader kommt dann ohne deren Licht aus. */
  draussen?: boolean;
  /** Das Gelände selbst: liegt überall auf Höhe null über dem Boden. Mit Schnitten, ohne (`heil`) oder auch ohne eigene Böden (`stadt`), siehe `Schalter` in fassung.ts */
  boden?: 'geschnitten' | 'heil' | 'stadt';
};

/** Lackierter Modellbau-Look: Schneeauflage, Lampenlicht aus der Lichtkarte, Nebel in Bodennähe. */
export function paint(o: PaintOpts = {}): THREE.MeshStandardMaterial {
  const m = fassbar( new THREE.MeshStandardMaterial({ vertexColors: !o.map && !o.vertex, roughness: o.roughness ?? 0.72, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide, map: o.map ?? null }), 'leicht', ...(o.boden === 'stadt' ? (['heil', 'stadt'] as const) : [o.boden === 'heil' ? 'heil' : 'ganz'] as const));
  const aux = !o.map && !o.vertex, room = (aux && !o.draussen) || !!o.roam;
  // Lage und Normale im Netz, für die Muster. Kacheln (`packed`) stehen unverschoben, beides ist dasselbe wie in der Welt und geht darum nicht zweimal von der Ecke zum Bildpunkt: Telefone legen jeden Wert je Ecke im Speicher ab.
  const netz = o.packed ? '\n#define vSp vWp\n#define vSn vWn\n' : ' varying vec3 vSp; centroid varying vec3 vSn;';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, room ? INTERIOR_U : null, { uLampe: { value: o.lamp ?? 1 } });
    s.vertexShader = (o.packed ? ohneLagen(s.vertexShader) : s.vertexShader)
      .replace('#include <common>', `#include <common>\n${aux ? `attribute vec4 aMat;\nflat varying vec4 vAux;${netz}` : ''}\nvarying vec3 vWp; centroid varying vec3 vWn;\n${o.vertex?.head ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vertex?.normal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertex?.place ?? ''}`)
      .replace('#include <color_vertex>', o.packed ? 'vColor = vec4(color.rgb*color.rgb, 1.0);' : '#include <color_vertex>')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 wp4 = vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        #ifdef USE_BATCHING
          wp4 = batchingMatrix * wp4;
        #endif
        vWp = (modelMatrix * wp4).xyz;
        vWn = inverseTransformDirection(transformedNormal, viewMatrix);
        ${o.vertex?.after ?? ''}
        ${aux ? (o.packed ? 'vAux = aMat*vec4(0.01, 0.03125, 1.0, 1.0);' : 'vAux = aMat; vSp = transformed; vSn = objectNormal;') : ''}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_COMMON}\n${room ? INTERIOR_GLSL + TUNNEL_GLSL : aux ? 'const float roomIn = 0.0, roomLamp = 0.0, roomBulb = 0.0;' : ''}${aux ? `flat varying vec4 vAux;${netz}` : ''}\nvarying vec3 vWp; centroid varying vec3 vWn;\nuniform float uLampe;\n${PEEP}\n${o.head ?? ''}`)
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${o.normal ? '#define NORMAL_IM_PUNKT\n' : ''}${SHADE_HEAD}`)
      .replace('#include <lights_physical_fragment>', '#ifndef LEICHT\n#include <lights_physical_fragment>\n#endif')
      .replace('#include <lights_fragment_begin>', `#ifdef LEICHT\n${LEICHTES_LICHT}\n#else\n${LIGHTS}\n#endif`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 wn = ${o.normal ? o.normal : 'normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0)'};
        ${o.boden ? '\n#ifdef LEICHT\nfloat vDist = distance(vWp, cameraPosition), vAbove = 0.0; gAbove = 0.0;\n#else\n' : ''}float vDist = distance(vWp, cameraPosition), vAbove = vWp.y - groundAt(vWp.xz); gAbove = vAbove;${o.boden ? '\n#endif' : ''}
        ${room ? `enterRoom(${o.roam ? 'roomCode(vWp.xz)' : 'vAux.z'}, vWp, wn);` : ''}
        ${room ? 'float berg = tunnelTief(vWp, vAbove);' : ''}
        // Das Gelände selbst bleibt ganz, sonst schaute man durch den Tisch.
        #if !defined( GANZ ) && !defined( HEIL )
        if (abs(vAbove) > 0.15) peep(vWp);
        #endif
        ${o.frag ?? ''}
        ${aux ? FRAG_STUFF : ''}
        ${
          o.snow === false || !aux
            ? ''
            : `{
            #ifdef LEICHT
            float up = wn.y + (korn(vWp.xz*1.7, vDist*uPx*1.7).r-0.5)*0.35; vec3 weiss = vec3(0.80,0.86,0.95);
            #else
            float up = wn.y + (vnoise(vWp.xz*1.7)-0.5)*0.35; vec3 weiss = vec3(0.80,0.86,0.95) + uRich*sparkle(vWp.xz, cameraPosition, vDist)*1.4*step(0.9,wn.y);
            #endif
            float a = smoothstep(0.86-uCover*0.62, 1.02-uCover*0.5, up) * vAux.x * (1.0-roomIn);
            diffuseColor.rgb = mix(diffuseColor.rgb, weiss, a*0.95); gloss *= 1.0-a; relief *= 1.0-a; }`
        }
        ${o.foot ? `
        // Höher reicht der Schnee am Wandfuß nie.
        if (uRich > 0.5 && roomIn < 0.5 && abs(wn.y) < 0.5 && vAbove < 0.6) {
          #ifdef LEICHT
          float fuss = korn(vSp.xz*2.1, vDist*uPx*2.1).r;
          #else
          float fuss = vnoise(vSp.xz*2.1);
          #endif
          float k = smoothstep(0.10+0.30*uCover, 0.0, vAbove + (fuss-0.4)*0.30)*step(-0.3,vAbove)*(1.0-min(abs(vAux.y),1.0))*min(vAux.x*4.0,1.0)${room ? '*(1.0-berg)' : ''}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78,0.84,0.94), k*0.9); relief *= 1.0-k; }` : ''}
        ${o.foot ? 'diffuseColor.rgb *= mix(1.0, mix(0.60, 1.0, smoothstep(-0.1, 1.5, vAbove)), uRich*(1.0-roomIn)*(1.0-abs(wn.y))*step(-0.3,vAbove)*(1.0-min(abs(vAux.y),1.0)));' : ''}`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${aux ? 'roughnessFactor = clamp(roughnessFactor - gloss, 0.2, 1.0);' : ''}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${o.normal ? 'normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);' : ''}${aux ? NORMAL_STUFF : ''}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        ${room ? `if (roomIn > 0.0) {
          // Mit der Normale samt Relief: Erst das Streiflicht der Kerzen macht Fugen und Maserung sichtbar.
          vec3 lit = roomLight(inverseTransformDirection(normal, viewMatrix), ${aux ? 'gloss + 0.12' : '0.12'}); totalEmissiveRadiance += (diffuseColor.rgb*lit + roomGleam)*roomIn;
          ${aux ? '\n#ifndef LEICHT\nif (spark.w > 0.0) { vec3 through, flash = roomSpark(wn, spark.xyz, through); totalEmissiveRadiance += (flash*spark.w + diffuseColor.rgb*diffuseColor.rgb*through*0.55)*roomIn; }\n#endif\n' : ''} }
        if (roomIn < 1.0)` : ''}
        totalEmissiveRadiance += ${room ? '(1.0-roomIn) * ' : ''}(diffuseColor.rgb * lampLight(vWp, wn)*uLampe + feuerAuf(diffuseColor.rgb, vWp, wn, ${aux ? `step(${STUFF.nadel}.0 - 0.5, vAux.w)` : '0.0'})*uLampe);
        ${room ? 'if (berg > 0.0) totalEmissiveRadiance += (1.0-roomIn) * berg * diffuseColor.rgb * tunnelLicht(vWp, wn);' : ''}
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.012,0.05,0.036) * uAurora * max(wn.y,0.0)${room ? '*(1.0-roomIn)' : ''};
        ${
          aux
            ? `{ float g = vAux.y; int qi = int(vAux.z+0.5);
          float on = g < 0.0 ? 1.0 : roomIn > 0.5 ? (vAux.w > ${STUFF.birne}.0 - 0.5 ? roomBulb : roomLamp) : (vAux.z < -0.5 ? 1.0 : uPower[qi < ${QUARTERS.length} ? qi : 0]) * smoothstep(0.0,1.0,uNight*1.5 - h21(floor(vWp.xz*0.7))*0.5);
          totalEmissiveRadiance += diffuseColor.rgb * abs(g) * on; }`
            : ''
        }`,
      )
      // Vom Himmel kommt drinnen nur an, was die Fenster hereinlassen; die Sonne selbst regelt ihr Schatten. In den Tunneln kommt von beidem nichts an.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${room ? 'reflectedLight.directDiffuse *= 1.0-berg; reflectedLight.directSpecular *= 1.0-berg; reflectedLight.indirectDiffuse *= (1.0-roomIn)*(1.0-0.96*berg); reflectedLight.indirectSpecular *= (1.0-roomIn)*(1.0-0.96*berg);' : ''}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${o.mist === false ? '' : `gl_FragColor.rgb = ${room ? 'mix(applyMist(gl_FragColor.rgb, vWp, cameraPosition), gl_FragColor.rgb, roomIn > 0.0 && uMist > 0.0 ? roomIn*roomClear() : 0.0)' : 'applyMist(gl_FragColor.rgb, vWp, cameraPosition)'};`}`);
  };
  const key = JSON.stringify([o.snow, o.frag, o.head, o.mist, aux, o.packed, o.vertex, o.normal, o.foot, o.roam, o.draussen, !!o.boden]);
  m.customProgramCacheKey = () => key;
  return m;
}

/** Unbewegtes in Kacheln */
export const matTiles = paint({ packed: true, foot: true });
export const matStatic = paint();
/** Bewegtes. Ein Material zeichnet nur eine Art von Netz: Wechselt es zwischen einzelnen, Sammelnetz und Exemplaren, sucht three seinen Shader in jedem Bild neu. */
const moving = (): THREE.MeshStandardMaterial => paint({ snow: false, roughness: 0.5 });
export const matMoving = moving(), matMovingBatch = moving(), matMovingInstanced = moving();
export const matDouble = paint({ side: THREE.DoubleSide });

export type SignOpts = { bg?: string; fg?: string; font?: string; border?: string; px?: number; lamp?: number };
/** Deutscher Text, der beim Malen übersetzt wird, oder eine Funktion, die schon fertigen Text liefert (Gruß eines Besuchers) */
export type Aufschrift = string | (() => string);
export const lesbar = (a: Aufschrift): string => (typeof a === 'string' ? t(a) : a());
/** Malt eine Tafel in das Rechteck (x, y, w, h) der Leinwand. So weit wie `rand` läuft ihr Grund darüber hinaus. */
export function letter(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, text: Aufschrift, o: SignOpts = {}, rand = 0): void {
  g.fillStyle = o.bg ?? '#2b4a3a';
  g.fillRect(x - rand, y - rand, w + rand * 2, h + rand * 2);
  if (o.border !== '') {
    g.strokeStyle = o.border ?? o.fg ?? '#f3e6c4';
    g.lineWidth = h * 0.045;
    g.strokeRect(x + h * 0.07, y + h * 0.07, w - h * 0.14, h * 0.86);
  }
  g.fillStyle = o.fg ?? '#f3e6c4';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = lesbar(text).split('\n');
  let size = (h * 0.66) / lines.length;
  const font = (s: number) => `${s}px ${o.font ?? '"Barlow Semi Condensed", sans-serif'}`;
  g.font = font(size);
  size *= Math.min(1, (w * 0.9) / Math.max(...lines.map((l) => g.measureText(l).width)));
  g.font = font(size);
  lines.forEach((l, i) => g.fillText(l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.04));
}
/** Beschriftete Tafel mit eigenem Netz und Bild, deren Text sich mit `write` ändern lässt. Kostet einen Zeichenaufruf; was nur an der Wand hängt, gehört auf einen Bogen (`Signs`). */
export function sign(text: Aufschrift, w: number, h: number, o: SignOpts = {}): THREE.Mesh & { write: (t: Aufschrift) => void } {
  const px = o.px ?? 96;
  const W = Math.round(w * px), H = Math.round(h * px);
  let current = text;
  const { tex, neu } = bogen(W, H, (g) => letter(g, 0, 0, W, H, current, o));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint({ map: tex, roughness: 0.6, lamp: o.lamp ?? 1.3 }));
  malNach(neu);
  beimWechsel(neu);
  return Object.assign(m, {
    write: (t: Aufschrift) => {
      current = t;
      neu();
    },
  });
}
