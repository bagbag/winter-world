import * as THREE from 'three';
import { QUARTERS, GX, GZ, HALF_X, HALF_Z, heights } from '../world/layout.ts';

const half = new Uint16Array(GX * GZ);
for (let i = 0; i < heights.length; i++) half[i] = THREE.DataUtils.toHalfFloat(heights[i]!);
const heightTex = new THREE.DataTexture(half, GX, GZ, THREE.RedFormat, THREE.HalfFloatType);
heightTex.minFilter = heightTex.magFilter = THREE.LinearFilter;
heightTex.needsUpdate = true;

/** Gemeinsame Werte aller Oberflächen der Anlage. */
export const U = {
  uTime: { value: 0 },
  uLight: { value: null as THREE.Texture | null },
  uHeight: { value: heightTex as THREE.Texture },
  uRoadSnow: { value: null as THREE.Texture | null },
  uPower: { value: QUARTERS.map(() => 1) },
  /** 0 Tag … 1 Lampen an */
  uNight: { value: 0 },
  uDay: { value: 1 },
  uCover: { value: 0.5 },
  uMist: { value: 0 },
  uMistCol: { value: new THREE.Color(0.5, 0.55, 0.65) },
  uAurora: { value: 0 },
  uTwinkle: { value: 1 },
};

export const GLSL_COMMON = /* glsl */ `
uniform float uTime, uNight, uDay, uCover, uMist, uAurora, uTwinkle;
uniform vec3 uMistCol;
uniform sampler2D uLight, uHeight;
uniform float uPower[${QUARTERS.length}];
const vec2 HALF = vec2(${HALF_X.toFixed(1)}, ${HALF_Z.toFixed(1)});
vec2 mapUv(vec2 p){ return p / (2.0*HALF) + 0.5; }
float h21(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
vec3 lampLight(vec3 wp, vec3 n){
  vec2 uv = mapUv(wp.xz + n.xz*1.3);
  if (uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) return vec3(0.0);
  float h = wp.y - texture2D(uHeight, mapUv(wp.xz)).r;
  // Unter der Erde liegt nur die Werkstatt; dort brennen eigene Lampen.
  if (h < -0.6) return wp.z > 61.0 ? vec3(1.0,0.74,0.46)*(0.55+0.35*max(n.z,0.0)+0.2*max(n.y,0.0)) : vec3(0.0);
  float k = exp(-max(h-1.6,0.0)*0.42);
  return texture2D(uLight, uv).rgb * k * (0.55 + 0.45*max(n.y,0.0) + 0.3*(1.0-abs(n.y)));
}
vec3 applyMist(vec3 c, vec3 wp, vec3 cam){
  float d = distance(wp, cam);
  float low = exp(-max(wp.y-0.4,0.0)*0.17);
  float n = 0.65 + 0.7*vnoise(wp.xz*0.05 + vec2(uTime*0.05, uTime*0.02));
  float f = clamp(uMist * low * n * (0.32 + 0.45*(1.0-exp(-d*0.012))), 0.0, 0.86);
  vec3 glow = texture2D(uLight, mapUv(wp.xz)).rgb * 0.35;
  return mix(c, uMistCol + glow, f);
}
`;

export type PaintOpts = { snow?: boolean; roughness?: number; metalness?: number; side?: THREE.Side; map?: THREE.Texture; interior?: number; frag?: string; head?: string; mist?: boolean; lamp?: number };

/** Lackierter Modellbau-Look: Schneeauflage, Lampenlicht aus der Lichtkarte, Nebel in Bodennähe. */
export function paint(o: PaintOpts = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: !o.map, roughness: o.roughness ?? 0.72, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide, map: o.map ?? null });
  const aux = !o.map;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${aux ? 'attribute vec3 aMat;\nvarying vec3 vAux;' : ''}\nvarying vec3 vWp; varying vec3 vWn;`)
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
        ${aux ? 'vAux = aMat;' : ''}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_COMMON}\n${aux ? 'varying vec3 vAux;' : ''}\nvarying vec3 vWp; varying vec3 vWn;\n${o.head ?? ''}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 wn = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0);
        ${o.frag ?? ''}
        ${
          o.snow === false || !aux
            ? ''
            : `{ float up = wn.y + (vnoise(vWp.xz*1.7)-0.5)*0.35;
            float a = smoothstep(0.86-uCover*0.62, 1.02-uCover*0.5, up) * vAux.x;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80,0.86,0.95), a*0.95); }`
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * ${o.interior ? `vec3(1.0,0.74,0.46)*${o.interior.toFixed(2)}` : `lampLight(vWp, wn)*${(o.lamp ?? 1).toFixed(2)}`};
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.05,0.30,0.20) * uAurora * max(wn.y,0.0);
        ${
          aux
            ? `{ float g = vAux.y; int qi = int(vAux.z+0.5);
          float on = g < 0.0 ? 1.0 : uPower[qi] * smoothstep(0.0,1.0,uNight*1.5 - h21(floor(vWp.xz*0.7))*0.5);
          totalEmissiveRadiance += diffuseColor.rgb * abs(g) * on; }`
            : ''
        }`,
      )
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${o.mist === false ? '' : 'gl_FragColor.rgb = applyMist(gl_FragColor.rgb, vWp, cameraPosition);'}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([o.snow, o.interior, o.frag, o.head, o.mist, aux, o.lamp]);
  return m;
}

export const matStatic = paint();
export const matMoving = paint({ snow: false, roughness: 0.5 });
export const matDouble = paint({ side: THREE.DoubleSide });
export const matInterior = paint({ snow: false, interior: 0.62, mist: false });

export type SignOpts = { bg?: string; fg?: string; font?: string; border?: string; px?: number; lamp?: number };
/** Malt eine Tafel in das Rechteck (x, y, w, h) der Leinwand. */
export function letter(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, text: string, o: SignOpts = {}): void {
  g.fillStyle = o.bg ?? '#2b4a3a';
  g.fillRect(x, y, w, h);
  if (o.border !== '') {
    g.strokeStyle = o.border ?? o.fg ?? '#f3e6c4';
    g.lineWidth = h * 0.045;
    g.strokeRect(x + h * 0.07, y + h * 0.07, w - h * 0.14, h * 0.86);
  }
  g.fillStyle = o.fg ?? '#f3e6c4';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = text.split('\n');
  let size = (h * 0.66) / lines.length;
  const font = (s: number) => `${s}px ${o.font ?? '"Barlow Semi Condensed", sans-serif'}`;
  g.font = font(size);
  size *= Math.min(1, (w * 0.9) / Math.max(...lines.map((l) => g.measureText(l).width)));
  g.font = font(size);
  lines.forEach((l, i) => g.fillText(l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.04));
}
/** Beschriftete Tafel, deren Text sich mit `write` ändern lässt. */
export function sign(text: string, w: number, h: number, o: SignOpts = {}): THREE.Mesh & { write: (t: string) => void } {
  const px = o.px ?? 96;
  const c = document.createElement('canvas');
  c.width = Math.round(w * px);
  c.height = Math.round(h * px);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const write = (t: string) => {
    letter(c.getContext('2d')!, 0, 0, c.width, c.height, t, o);
    tex.needsUpdate = true;
  };
  write(text);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint({ map: tex, roughness: 0.6, lamp: o.lamp ?? 1.3 }));
  document.fonts?.ready.then(() => write(current));
  let current = text;
  return Object.assign(m, {
    write: (t: string) => {
      current = t;
      write(t);
    },
  });
}
