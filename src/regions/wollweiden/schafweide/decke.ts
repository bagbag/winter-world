import * as THREE from 'three';
import type { XZ } from '../../../core/path.ts';
import { paint } from '../../../view/material.ts';

/*
 * Vorgabe für die gestrickte Hügeldecke. Der GLSL-Teil ist die Referenz für den Bodenshader (Muster „maschen“),
 * `knitGround` zeigt sie lauffähig. Bahnen, Naht und Relief rechnen hier und dort mit denselben Zahlen (DECKE).
 */
export const DECKE = {
  /** Eine Bahn in Einheiten, Nahtlinien verlaufen leicht gewellt */
  bahn: [23, 18], welleX: [1.3, 0.11], welleZ: [1.1, 0.09],
  /** Eine Masche: breit, hoch */
  masche: [0.62, 0.5],
  farben: [0x7b8f6c, 0x63785c, 0x9b9c7c, 0x837d94, 0x6c8685, 0xb0a485], naht: 0xe9dfc8,
} as const;

const [BX, BZ] = DECKE.bahn, [WX, FX] = DECKE.welleX, [WZ, FZ] = DECKE.welleZ;
/** Nahtlinie längs (z läuft) oder quer (x läuft), Nummer k */
export function seamLine(axis: 'längs' | 'quer', k: number, from: number, to: number, step = 1): XZ[] {
  const n = Math.max(1, Math.ceil((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => { const t = from + ((to - from) * i) / n; return axis === 'längs' ? [k * BX + WX * Math.sin(t * FX), t] : [t, k * BZ + WZ * Math.sin(t * FZ)]; });
}
/** Polster zwischen den Nähten, 0 an der Naht bis 0,55 in der Mitte. Als Zuschlag zum Gelände der Region gedacht. */
export function relief(x: number, z: number): number {
  const edge = (v: number, b: number) => { const f = v / b - Math.floor(v / b), d = Math.min(f, 1 - f) * b; return 1 - Math.exp(-d * 0.55); };
  return 0.55 * edge(x - WX * Math.sin(z * FX), BX) * edge(z - WZ * Math.sin(x * FZ), BZ);
}

const v3 = (c: number) => { const q = new THREE.Color(c); return `vec3(${q.r.toFixed(3)},${q.g.toFixed(3)},${q.b.toFixed(3)})`; };
const f = (n: number) => (Number.isInteger(n) ? n + '.0' : String(n));
/**
 * `vec3 strick(vec2 p, float cover, out float h)` liefert die Farbe samt Schnee, h die Höhe des Garns 0…1 für die Normale.
 * Braucht h21 und vnoise aus GLSL_COMMON. Alles unter zwei Bildpunkten geht in den Mittelwert über, nichts flimmert.
 */
export const KNIT_GLSL = /* glsl */ `
vec3 strickFarbe(float k){ ${DECKE.farben.slice(0, -1).map((c, i) => `if (k < ${i + 1}.0) return ${v3(c)};`).join(' ')} return ${v3(DECKE.farben.at(-1)!)}; }
vec3 strick(vec2 p, float cover, out float h){
  vec2 w = vec2(p.x - ${f(WX)}*sin(p.y*${f(FX)}), p.y - ${f(WZ)}*sin(p.x*${f(FZ)})) / vec2(${f(BX)}, ${f(BZ)});
  vec2 bahn = floor(w), e = min(w-bahn, 1.0-(w-bahn))*vec2(${f(BX)}, ${f(BZ)});
  float r = h21(bahn+7.3), art = floor(h21(bahn+2.1)*5.0), rand = min(e.x, e.y);
  // Nachbarbahnen bekommen verschiedene Garne
  float ton = mod(bahn.x*2.0 + bahn.y*3.0 + floor(r*1.99), ${f(DECKE.farben.length)});
  vec3 garn = strickFarbe(ton), zweit = mix(garn, vec3(0.84,0.78,0.64), 0.72);
  vec2 q = p / vec2(${f(DECKE.masche[0])}, ${f(DECKE.masche[1])});
  if (mod(bahn.x+bahn.y, 2.0) > 0.5) q = vec2(p.y, -p.x) / vec2(${f(DECKE.masche[0])}, ${f(DECKE.masche[1])});
  float col = floor(q.x), x = abs(fract(q.x)-0.5)*2.0;
  float zopf = 1.0;
  if (art > 2.5 && art < 3.5) { // Zopf: alle zwölf Maschen kreuzen zwei Stränge, zwischen ihnen liegt die Fläche tiefer
    float z = mod(q.x, 12.0) - 6.0, ph = q.y*0.32, a = z - 2.0*cos(ph), b = z + 2.0*cos(ph);
    float d = sin(ph) > 0.0 ? (abs(a) < 1.7 ? a : b) : (abs(b) < 1.7 ? b : a);
    if (abs(d) < 1.7) { x = abs(fract(d/1.7)-0.5)*2.0; col = floor(q.x/12.0)*4.0 + floor(d/1.7); zopf = 0.45 + 0.75*sqrt(1.0-d*d/2.9); }
    else if (abs(z) < 4.4) zopf = 0.42; }
  float t = q.y - 0.62*x, reihe = floor(t), ft = fract(t);
  // Zwei Schenkel je Masche, jeder ein runder Faden, der sich über die nächste Reihe legt
  float quer = 1.0 - pow(abs(x-0.5)*2.0, 2.4), lang = pow(sin(3.14159*clamp(ft*0.94+0.03,0.0,1.0)), 0.55);
  float g = quer*(0.30+0.70*lang)*zopf;
  if (art > 3.5) g *= 0.72 + 0.28*step(0.5, fract(reihe*0.5)); // kraus rechts: jede zweite Reihe liegt tiefer
  vec2 fp = fwidth(p); float px = min(max(fp.x, fp.y)*2.0, 1.0);
  float nah = 1.0 - smoothstep(0.10, 0.28, px), mittel = 1.0 - smoothstep(0.45, 0.9, px);
  // Muster aus ganzen Maschen
  float m = 0.0;
  if (art > 0.5 && art < 1.5) m = step(9.0, mod(reihe, 13.0));
  if (art > 1.5 && art < 2.5) { vec2 n = vec2(abs(mod(col, 10.0)-5.0), mod(reihe, 18.0)); m = step(abs(abs(n.y-6.0)+n.x-4.0), 0.6) + step(abs(n.y-13.0), 0.5)*step(0.5, mod(col, 2.0)) + step(abs(n.y-6.0)+n.x, 0.5); m = mix(0.28, clamp(m,0.0,1.0), mittel); }
  vec3 c = mix(garn, zweit, m);
  c *= 0.90 + 0.20*mix(0.5, h21(vec2(col, reihe)), nah);          // jede Masche etwas anders gefärbt
  c *= mix(0.90, 0.90+0.18*vnoise(vec2(x*3.0+col*7.0, t*9.0)), nah); // Fasern
  h = mix(0.62, g, nah);
  // Naht: Wulst mit dunkler Fuge und hellen Stichen (nah liegt dort echte Geometrie)
  float fuge = 1.0 - smoothstep(0.10, 0.45, rand), wulst = smoothstep(1.5, 0.5, rand);
  float stich = smoothstep(0.40, 0.18, abs(fract((e.x<e.y ? p.y : p.x)*0.6)-0.5)) * (1.0 - smoothstep(0.45, 0.6, rand));
  c = mix(c, c*0.45, fuge*0.8); c = mix(c, ${v3(DECKE.naht)}, stich*0.75*(1.0-nah));
  c *= mix(0.50, 1.10, h) * (1.0 + 0.10*wulst);
  // Schnee sinkt zuerst in die Rillen, Kuppen der Maschen bleiben lange sichtbar
  float n = vnoise(p*0.16)*0.6 + vnoise(p*0.7+9.0)*0.4;
  float s = smoothstep(0.98-cover*0.85, 1.22-cover*0.70, n + (0.62-h)*0.42*nah + fuge*0.12);
  c = mix(c, vec3(0.80,0.86,0.95), s*mix(0.86, 0.94-0.30*h, nah));
  h = mix(h, 0.62, s*0.45);
  return c;
}`;
/** Neigt die Normale nach der Garnhöhe, einzusetzen nach `normal_fragment_maps`. */
export const KNIT_NORMAL_GLSL = /* glsl */ `
{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(strickH), dFdy(strickH))*0.14;
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
  vec3 zug = dh.x*r1 + dh.y*r2; zug *= min(1.0, 0.8*abs(det)/max(length(zug), 1e-9)); // steile Kanten nicht umklappen lassen
  normal = normalize(abs(det)*normal - sign(det)*zug); }`;

/** Lauffähiges Muster der Vorgabe: Lampenlicht, Nebel und Schnee wie überall, dazu Strick. `shift` verschiebt es für eine Ansicht abseits seines Platzes. */
export function knitGround(shift: XZ = [0, 0]): THREE.MeshStandardMaterial {
  const m = paint({ snow: false, roughness: 0.96, head: KNIT_GLSL, frag: `float strickH; diffuseColor.rgb = strick(vWp.xz + vec2(${f(shift[0])}, ${f(shift[1])}), uCover, strickH);` }), before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${KNIT_NORMAL_GLSL}`);
  };
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + 'relief';
  return m;
}
