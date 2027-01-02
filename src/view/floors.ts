/** Böden der Regionen als GLSL: was dort liegt, nah, mittel und fern. Eingesetzt werden sie von ground.ts. */
import * as THREE from 'three';
import { BOARD_TONES, GOLD } from '../world/table/ground.ts';
import { BOW, CABLE, COLS, LEAN, ROWS, STITCH, YARNS, stitch } from '../world/table/knit.ts';
import type { XZ } from '../core/path.ts';
import { BOGEN, BUCHSAUM, GLUTSAUM, WOLLSAUM } from '../world/table/naehte.ts';
import { boundsOf, type RegionKey } from '../world/table/regions.ts';
import { BOARD, BOARD_RIM, FUGE, FURNACE, GLUE, HALF_HILL, HEFTRAND, OPEN_BOOK, WIRE_WINDOW } from '../world/table/shapes.ts';

const f = (v: number): string => v.toFixed(4);
const vec = (h: number): string => { const c = new THREE.Color(h); return `vec3(${f(c.r)},${f(c.g)},${f(c.b)})`; };
/** Bedingung: Bildpunkt liegt in dieser Region */
export const boxed = (k: Exclude<RegionKey, 'stadt'>): string => { const b = boundsOf(k); return `(vWp.x > ${f(b.x0)} && vWp.x < ${f(b.x1)} && vWp.z > ${f(b.z0)} && vWp.z < ${f(b.z1)})`; };

/** Gegenden mit eigenem Boden, mit ihrem Namen im Shader */
export const GEGENDEN = { wool: 'wollweiden', board: 'klemmenau', book: 'buecherkuppen', plan: 'vorlaeufig', ember: 'glutwinkel', gips: 'gipsgebirge', wood: 'streichholzwald' } as const;
/** In welcher davon liegt der Bildpunkt? Mit `STADT` steht fest, dass in keiner, und alles für sie fällt beim Übersetzen weg. */
export const GEGEND = `
#ifdef STADT
  const bool ${Object.keys(GEGENDEN).map((n) => `${n} = false`).join(', ')};
#else
  bool ${Object.entries(GEGENDEN).map(([n, k]) => `${n} = ${boxed(k)}`).join(', ')};
#endif
`;

/** Ungefähre Lage der Kanten aus world/table/naehte.ts, ohne ihre Wellen: Hier zählt nur, was nah am Rand liegt. */
export const EDGE = (() => {
  const line = (l: readonly XZ[], axis: 0 | 1, on: (p: XZ) => boolean) => { const v = l.filter(on).map((p) => p[axis]); return v.reduce((a, b) => a + b, 0) / v.length; };
  return {
    wool: { z0: line(WOLLSAUM, 1, ([x]) => x < -170), x1: line(WOLLSAUM, 0, ([, z]) => z > 130), corner: line(WOLLSAUM.map(([x, z]): XZ => [x - z, z]), 0, ([, z]) => z > 90 && z < 100) },
    ember: { x0: line(GLUTSAUM, 0, ([, z]) => z < -90), z1: line(GLUTSAUM, 1, ([x]) => x > 215) },
    book: { x1: line(BUCHSAUM, 0, ([, z]) => z < -90), z1: line(BUCHSAUM, 1, ([x]) => x < -130) },
  };
})();

/** Papierbögen in Vorläufig: gleich große Bögen, die Fugen aus `BOGEN` und eine weitere rechts davon */
const SHEET = { w: BOGEN.x[1] - BOGEN.x[0], d: BOGEN.z[1] - BOGEN.z[0] };
export const floorUniforms = (): Record<string, THREE.IUniform> => ({ uKnit: { value: knitting() } });
/** Strickschrift als Bild, eine Zelle je Masche. Deckung 0 heißt Zopf. */
function knitting(): THREE.DataTexture {
  const data = new Uint8Array(COLS * ROWS * 4);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const { yarn, cable } = stitch(c, r), h = YARNS[yarn];
    data.set([h >> 16, (h >> 8) & 255, h & 255, cable ? 0 : 255], (r * COLS + c) * 4);
  }
  const t = new THREE.DataTexture(data, COLS, ROWS);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Linien, Zellen und Kanten, für beide Fassungen des Bodens */
export const HELFER = /* glsl */ `
  uniform sampler2D uKnit;
  /** Scharf an der Zellgrenze und trotzdem ohne Treppe: Zellmitte, nur am Rand über einen Bildpunkt gemischt */
  float snap(float v, float w){ float s = floor(v+0.5); return s + clamp((v-s)/max(w,1e-4), -0.5, 0.5); }
  /** Wie boardInset in world/table/shapes.ts. Aus dem groben Raster wäre die Kante wellig. */
  float boardInset(vec2 p){ return ${f(BOARD_RIM.r)} - length(max(abs(p-vec2(${f(BOARD.x)},${f(BOARD.z)}))-vec2(${f(BOARD_RIM.w)},${f(BOARD_RIM.d)}), 0.0)); }
  /** Linie halber Breite w: Wird sie schmaler als ein Bildpunkt, wird sie blasser statt zu flimmern. d ist der Abstand zur Mitte. */
  float line(float d, float w, float px){ float k = max(w, px*0.7); return clamp((k-abs(d))/max(px,1e-4)+0.5, 0.0, 1.0)*w/k; }
  /** Abstand zur nächsten von vielen Linien im Abstand step */
  float every(float v, float step){ return (fract(v/step+0.5)-0.5)*step; }
  float crisp(float cover, float px){ return clamp((cover-0.5)/max(px*0.25, 0.015)+0.5, 0.0, 1.0); }
`;

/**
 * Böden der Regionen. Jeder setzt `tone`, dazu `lean` (Steigung in x und z für die Normale) und `lies` (Schnee darauf).
 * `far` ist die Entfernung samt schrägem Blick, `foot3` die Kante eines Bildpunkts am Boden.
 */
export const HEAD_LAND = /* glsl */ `
  struct Floor { vec3 tone; vec2 lean; float low; float inside; vec3 glow; };
  /** Schnee auf einem Belag: Deckung, Schatten an seinem Fuß, Steigung seiner Kante */
  struct Snow { float k; float foot; vec2 lean; };
  /**
   * Bleibt in Senken und an Nordhängen liegen, in wenigen großen Flecken mit runder Kante. low (0…1) hält ihn zuerst in den
   * Vertiefungen des Belags. Farbe und Verwehungen kommen vom gemeinsamen Schnee.
   */
  Snow settled(vec2 p, float low, float less, float dist){
    vec2 q = vec2(p.x*0.80+p.y*0.60, p.y*0.80-p.x*0.60);
    vec3 a = vnoised(q*0.030+3.0), b = vnoised(vec2(q.y,-q.x)*0.085+11.0), here = groundNormal(p);
    Snow o; o.k = o.foot = 0.0; o.lean = vec2(0.0);
    float d = a.x*0.55 + b.x*0.30 + 0.015 - here.z*0.30 + (low-0.5)*0.12 - (less - uCover*0.36);
    // Mehr als das kommt nicht mehr dazu
    if (d < -0.28) return o;
    // Zeigen die Hänge ringsum aufeinander zu, liegt der Punkt in einer Senke.
    vec3 n1 = groundNormal(p+3.5), n2 = groundNormal(p-3.5);
    float hollow = clamp((n2.x+n2.z-n1.x-n1.z)*0.35, -0.10, 0.10);
    d += vnoise(q*0.42)*0.12 + hollow;
    float far = seen(1.2, dist); if (far > 0.0) d += (vnoise(q*2.1)-0.5)*0.028*far;
    vec2 g = a.yz*0.55*0.030 + vec2(-b.z, b.y)*0.30*0.085; g = vec2(g.x*0.80-g.y*0.60, g.x*0.60+g.y*0.80);
    o.k = smoothstep(0.0, 0.045, d); o.foot = smoothstep(-0.020, 0.0, d)*(1.0-o.k);
    o.lean = g*14.0*o.k*(1.0-smoothstep(0.02, 0.10, d));
    return o;
  }

  Floor knitted(vec2 p, vec2 gx, vec2 gy, float far, float px, float cover){
    const vec2 W = vec2(${f(STITCH.w)}, ${f(STITCH.h)}), SIZE = vec2(${f(COLS)}, ${f(ROWS)}), LEAN = vec2(${f(LEAN.x)}, ${f(LEAN.z)});
    float s = seen(0.60, far), yarn = seen(0.15, far);
    vec2 k = vec2(p.x, dot(p, LEAN) + 23.0${BOW.map(([a, u, v, q]) => ` + ${f(a)}*sin(dot(p, vec2(${f(u)},${f(v)})) + ${f(q)})`).join('')})/W;
    vec2 kx = vec2(gx.x, dot(gx, LEAN))/W, ky = vec2(gy.x, dot(gy, LEAN))/W;
    float fx = fract(k.x)-0.5, row = k.y + abs(fx)*0.85*s;
    vec4 c = textureGrad(uKnit, vec2(snap(k.x, px/W.x), snap(row, px/W.y))/SIZE, kx/SIZE, ky/SIZE);
    Floor o; o.lean = vec2(0.0); o.glow = vec3(0.0); float low = 0.5, lift = 0.0, rim = 1.0;
    if (s > 0.0) {
      float arm = 1.0/W.x, big = 0.0; vec2 bigLean = vec2(0.0);
      float cx = mod(k.x, SIZE.x) - ${f(CABLE.at)};
      if (abs(cx) < ${f(CABLE.half)} && textureLod(uKnit, vec2(floor(k.x)+0.5, floor(k.y)+0.5)/SIZE, 0.0).a < 0.5) {
        // Zopf: drei Stränge wandern hin und her, der oberste verdeckt die anderen.
        float u = cx/${f(CABLE.half)}, t = k.y*${f((Math.PI * 2) / CABLE.turn)}; big = -0.55;
        for (int i=0;i<3;i++) {
          float a = t + float(i)*2.0944, d = (u - 0.52*sin(a))/0.40, h = (1.0-d*d)*0.75 + 0.42*sin(2.0*a);
          if (abs(d) < 1.0 && h > big) { big = h; bigLean = vec2(-1.5*d/(0.40*${f(CABLE.half * STITCH.w)}), 0.0); fx = fract(d*1.5+0.5)-0.5; row = k.y + abs(fx)*0.85; arm = 1.5/(0.40*${f(CABLE.half * STITCH.w)}); }
        }
        big = big*0.5+0.1;
      }
      float a = abs(fx)*4.0-1.0, b = fract(row)*2.0-1.0, b3 = b*b*b, sx = sign(fx);
      float across = 1.0-a*a, along = 1.0-0.75*b3*b; lift = across*along;
      // Zwirn: schräge Fäden laufen um jedes Maschenbein
      float ply = yarn > 0.0 ? sin((row*2.0 + a*0.9)*12.566) : 0.0;
      vec2 up = vec2(-2.0*a*along*4.0*sx*arm - 3.0*b3*across*(1.7*sx*arm + 2.0*LEAN.x/W.y), -3.0*b3*across*2.0*LEAN.y/W.y);
      o.lean = (up*0.11 + bigLean*0.55)*s;
      low = 1.0 - lift*0.8 - big*0.5;
      c.rgb *= 1.0 + ((lift-0.42)*0.95 + big*0.45 + ply*0.10*yarn*across)*s;
      rim = smoothstep(0.02, 0.20, lift);
    }
    // Am Rand zählt die ganze Masche: gestrickte Stufen statt einer glatten Linie
    float w = max(px*0.25, 0.02), soft = clamp((cover-0.5)/w+0.5, 0.0, 1.0);
    if (s > 0.0 && cover > 0.12 && cover < 0.88) {
      vec2 off = vec2(-fx*W.x, 0.0); off.y = (-(fract(row)-0.5 - abs(fx)*0.85)*W.y - off.x*LEAN.x)/LEAN.y;
      vec2 q = p + off; vec4 at = mix(textureLod(uTint, mapUv(q), 0.0), textureLod(uTintNear, nearUv(q), 0.0), nearShare(p));
      float whole = step(0.5, at.a)*rim;
      soft = mix(soft, whole, s);
    }
    o.tone = c.rgb; o.inside = soft; o.low = mix(0.5, low, seen(0.35, far));
    return o;
  }

  Floor circuit(vec2 p, vec4 own, vec4 ink, vec4 on, float far, float px, float cover){
    Floor o; o.lean = vec2(0.0); o.glow = vec3(0.0); float s = seen(1.5, far), fine = seen(0.12, far), low = 0.5;
    o.tone = own.rgb/max(own.a, 0.01);
    float w = max(px*0.25, 0.012); o.inside = clamp((cover-0.5)/w+0.5, 0.0, 1.0);
    if (s > 0.0) {
      const vec3 GOLD = ${vec(GOLD)}, DARK = ${vec(BOARD_TONES[0])}, LIGHT = ${vec(BOARD_TONES[1])};
      float cu = on.g, hole = on.a*smoothstep(0.80, 0.90, ink.g), print = on.a*(1.0-smoothstep(0.02, 0.2, ink.g));
      vec3 lack = mix(DARK, LIGHT, 0.10 + 0.40*vnoise(p*0.09+5.0));
      // Glasgewebe schimmert durch den Lack
      if (fine > 0.0) { vec2 g = sin(p*41.0); lack *= 1.0 + 0.05*g.x*g.y*fine; }
      // Rings um das Kupfer steht der Lack zurück: erst ein dunkler Spalt, dann ein heller Wulst
      float gap = smoothstep(0.28, 0.44, ink.g)*(1.0-cu);
      lack *= 1.0 - 0.45*gap; lack += LIGHT*0.35*smoothstep(0.10,0.22,ink.g)*(1.0-smoothstep(0.22,0.34,ink.g));
      vec3 metal = GOLD*(0.90 + (cu > 0.0 ? 0.16*vnoise(p*vec2(0.7,2.9)) : 0.0) + (fine > 0.0 && cu > 0.0 ? 0.10*(vnoise(p*17.0)-0.5)*fine : 0.0));
      metal *= mix(0.72, 1.0, smoothstep(0.5, 0.66, ink.g));
      vec3 t = mix(lack, metal, cu); t = mix(t, vec3(0.78,0.80,0.74), print*0.88); t = mix(t, vec3(0.012,0.016,0.014), hole);
      // Kante: helles Trägermaterial, wo der Lack aufhört
      t = mix(t, vec3(0.52,0.46,0.25), 1.0-smoothstep(0.55, 0.55+w, cover));
      o.tone = mix(o.tone, t, s); low = 0.62 - 0.35*cu*s;
      // Fase der Bahnen aus der Neigung des Kantenabstands
      float e = max(0.05, px), rise = seen(0.35, far);
      if (rise > 0.0 && ink.g > 0.15 && ink.g < 0.75) {
        vec2 a = nearUv(p), d = vec2(e*uWin.w*0.5, 0.0);
        o.lean = vec2(textureLod(uInkNear, a+d.xy, 0.0).g, textureLod(uInkNear, a+d.yx, 0.0).g) - textureLod(uInkNear, a, 0.0).g;
        o.lean *= 0.55/e*rise*nearShare(p)*smoothstep(0.30,0.45,ink.g)*(1.0-smoothstep(0.58,0.72,ink.g));
      }
    }
    // Lack spiegelt flach gesehen den Himmel
    vec3 V = normalize(cameraPosition-vWp); float sheen = 1.0-V.y; sheen *= sheen*sheen;
    o.tone += vec3(0.16,0.23,0.27)*(sheen*0.9+0.05)*0.95;
    o.low = low;
    return o;
  }

  /** Tischdecke aus Leinen: Fäden über und unter Fäden, dicke Stellen im Garn, Bügelfalten, zwei gewebte Streifen am Saum. */
  Floor linen(vec2 p, vec2 gx, vec2 gy, float far, float px, float cover){
    Floor o; o.lean = vec2(0.0); o.glow = vec3(0.0); o.low = 0.5; o.inside = crisp(cover, px);
    vec2 r = vec2(vnoise(vec2(p.y*2.1, p.x*0.16)), vnoise(vec2(p.x*2.1+40.0, p.y*0.16)))-0.5;
    vec3 c = ${vec(0xd8c6a2)}*(1.0 + (r.x+r.y)*0.17*seen(1.1, far));
    float in0 = min(${f(boundsOf('buecherkuppen').x1)}-p.x, ${f(boundsOf('buecherkuppen').z1)}-p.y);
    c = mix(c, ${vec(0x4a6f9e)}, (line(in0-11.0, 0.42, px) + line(in0-12.3, 0.12, px) + line(in0-9.7, 0.12, px))*0.85);
    // Eingewebtes Karo aus breiten, blassen Streifen: Daran erkennt man das Tuch auch vom anderen Ende des Tischs.
    vec2 wide = vec2(every(p.x+233.0, 19.0), every(p.y+142.5, 15.5));
    c *= mix(vec3(1.0), vec3(0.74,0.83,0.93), (line(wide.x, 2.1, px)+line(wide.y, 2.1, px))*0.55);
    float s = seen(0.11, far), lift = 0.5;
    // Ausgefranst: Einzelne Fäden stehen über den Rand hinaus.
    if (cover > 0.2 && cover < 0.7) { float t = in0 == ${f(boundsOf('buecherkuppen').z1)}-p.y ? p.x : p.y, k = t*7.5; o.inside = max(o.inside, crisp(cover+0.24*h21(vec2(floor(k),2.0)), px)*(1.0-smoothstep(0.22, 0.30, abs(fract(k)-0.5)))*seen(0.13, far)); }
    if (s > 0.0) {
      vec2 q = p*15.0, k = fract(q)-0.5; float up = mod(floor(q.x)+floor(q.y), 2.0), a = up > 0.5 ? k.x : k.y, b = up > 0.5 ? k.y : k.x;
      float id = h21(up > 0.5 ? vec2(floor(q.x), 3.0) : vec2(floor(q.y), 9.0));
      lift = (1.0-3.6*a*a)*(1.0-1.5*b*b); c *= 1.0 + ((lift-0.62)*0.30 + (id-0.5)*0.20)*s;
      vec2 g = vec2(-7.2*a*(1.0-1.5*b*b), -3.0*b*(1.0-3.6*a*a))*0.10; o.lean = (up > 0.5 ? g : g.yx)*s;
    }
    // Bügelfalten: Die Decke lag zusammengelegt im Schrank.
    float w = seen(1.2, far); if (w > 0.0) {
      vec2 fold = vec2(every(p.x+252.0, 38.0), every(p.y+158.0, 31.0)), e = exp(-fold*fold*3.0);
      o.lean += fold*e*vec2(1.15,-1.0)*w; c *= 1.0 - 0.07*(e.x+e.y)*w;
    }
    o.tone = c; return o;
  }
  /** Offenes Buch: Büttenpapier. Die Seiten selbst baut buecherkuppen/aufklappbuch, dies hier sieht man an der Ecke, die dort umgeknickt ist. at läuft über beide Seiten von -1 bis 1. */
  void page(inout Floor o, vec2 p, vec2 at, float far, float px){
    const vec2 HALF_PAGE = vec2(${f(OPEN_BOOK.w / 2)}, ${f(OPEN_BOOK.d / 2)});
    float d = min((1.0-abs(at.x))*HALF_PAGE.x, (1.0-abs(at.y))*HALF_PAGE.y), in1 = clamp(d/max(px,0.02)+0.5, 0.0, 1.0); if (in1 <= 0.0) return;
    vec3 c = ${vec(0xf2e4c2)}*(0.95 + 0.06*vnoise(p*0.35)); float fibre = seen(0.12, far);
    if (fibre > 0.0) { float n = vnoise(vec2(p.x*3.0+p.y*2.0, p.y*17.0)), m = vnoise(vec2(p.x*19.0, p.y*4.0-p.x*3.0)); c *= 1.0 + (n+m-1.0)*0.10*fibre; }
    float seam = abs(at.x)*HALF_PAGE.x; c *= 1.0 - 0.42*exp(-seam*0.9) - 0.35*line(seam, 0.07, px);
    c *= 1.0 - 0.10*(1.0-smoothstep(0.0,1.2,d));
    o.tone = mix(o.tone, c, in1); o.lean *= 1.0-in1; o.low = mix(o.low, -0.7, in1);
  }
  /** Weide: ein Blatt aus dem Schulheft, liniert, mit rotem Rand. Das Gras ist mit Buntstift hineingemalt. */
  void pasture(inout Floor o, vec2 p, float far, float px){
    float d = ${HEFTRAND.map(([a, b, c]) => `(dot(p, vec2(${f(a)},${f(b)}))+(${f(c)}))`).reduce((a, b) => `min(${a}, ${b})`)}, k = clamp(d/max(px,0.02)+0.5, 0.0, 1.0);
    o.tone *= 1.0 - 0.30*smoothstep(-0.7, 0.0, d)*(1.0-k); if (k <= 0.0) return;
    vec3 c = ${vec(0xe9efd2)}*(0.95+0.07*vnoise(p*0.4)); float fibre = seen(0.12, far), row = every(p.y+0.3, 1.5);
    if (fibre > 0.0) c *= 1.0 + (vnoise(vec2(p.x*7.0, p.y*15.0-p.x*3.0))-0.5)*0.12*fibre;
    c = mix(c, ${vec(0x6f9fc4)}, line(row, 0.035, px)*0.75);
    c = mix(c, ${vec(0xc8493c)}, line(p.x+203.6, 0.05, px)*0.8);
    // Schraffur: grüne Flächen aus schrägen Strichen, darin einzelne Büschel auf den Zeilen
    float green = smoothstep(0.38, 0.62, vnoise(p*0.22+4.0)*0.7+vnoise(p*0.8)*0.3), hatch = line(every(p.x*0.85+p.y*0.5+(vnoise(p*0.7)-0.5)*0.5, 0.30), 0.055, px);
    c = mix(c, ${vec(0x5f9a46)}, green*mix(0.30, 0.25+hatch*0.6, seen(0.30, far)));
    float s = seen(0.25, far); if (s > 0.0) {
      vec2 q = vec2(p.x*1.6, (p.y+0.3)/1.5+0.5); float id = h21(floor(q)+3.0); vec2 u = vec2((fract(q.x)-0.5)/1.6, 0.75-fract(q.y)*1.5);
      if (id > 0.45 && u.y > 0.0 && u.y < 0.5) { float g = 0.0; for (int i=-1;i<=1;i++) g = max(g, line(u.x-float(i)*(0.03+u.y*u.y*0.9), 0.022*(1.0-u.y*1.6), px)*step(u.y, 0.42-0.1*abs(float(i)))); c = mix(c, ${vec(0x35702f)}, g*0.9*s); }
    }
    c *= 1.0 - 0.08*(1.0-smoothstep(0.0, 0.6, d));
    o.tone = mix(o.tone, c, k); o.lean *= 1.0-k; o.low = mix(o.low, 0.1, k);
  }
  /** Lesebändchen: Satin mit feinen Rippen und gewebter Kante */
  void ribbon(inout Floor o, vec2 p, float mask, float inkv, float far){
    // Der Stoff liegt lose auf: neben ihm ein weicher Schatten.
    o.tone *= 1.0 - 0.42*smoothstep(0.02, 0.50, inkv)*(1.0-mask);
    if (mask <= 0.0) return; float s = seen(0.16, far);
    vec3 c = ${vec(0x2458a6)}*(0.85 + 0.45*vnoise(vec2(p.x*0.5, p.y*0.35)));
    c *= 1.0 + 0.16*sin(p.y*36.0)*s; c = mix(c, c*1.7+0.02, 1.0-smoothstep(0.60, 0.72, inkv));
    o.tone = mix(o.tone, c, mask); o.lean *= 1.0-mask; o.low = mix(o.low, 0.4, mask);
  }

  vec3 plywood(vec2 p, float far){
    float wave = vnoise(p*vec2(0.05,0.12))*3.0, a = vnoise(vec2(p.x*0.12, p.y*1.6+wave)), b = seen(0.22, far) > 0.0 ? vnoise(vec2(p.x*0.7, p.y*11.0+wave*5.0)) : 0.5;
    return mix(${vec(0xb0813f)}, ${vec(0xdcb87c)}, a*0.7+b*0.3)*(1.0-0.35*smoothstep(0.80,0.95,b));
  }
  /** Bauplan: Bögen Millimeterpapier, mit Klebeband auf der Holzplatte. Dazu der halbfertige Hügel und die Leimpfütze. */
  Floor draft(vec2 p, float far, float px, float cover){
    Floor o; o.lean = vec2(0.0); o.glow = vec3(0.0); o.low = 0.5; o.inside = crisp(cover, px);
    vec2 h = (p-vec2(${f(HALF_HILL.x)},${f(HALF_HILL.z)}))/${f(HALF_HILL.r)}; float hd = length(h);
    if (hd < 1.035) {
      float z = h.x + (vnoise(p*0.30)-0.5)*0.30 + (vnoise(p*1.7)-0.5)*0.06, w = max(px/${f(HALF_HILL.r)}, 0.004);
      // Draht auf Leisten, darüber Zeitung, darüber Gips
      vec2 q = vec2(p.x+p.y, p.x-p.y)*0.7071; float s = seen(0.9, far); vec2 e = vec2(every(q.x, 1.5), every(q.y, 1.5));
      float wire = max(line(e.x + sin(q.y*4.19)*0.05, 0.06, px), line(e.y + sin(q.x*4.19)*0.05, 0.06, px));
      vec3 c = mix(${vec(0x4a3520)}*(0.7+0.5*vnoise(p*0.4)), vec3(0.62,0.63,0.62), wire); o.lean = vec2(0.0);
      float news = clamp((0.30-z)/w+0.5, 0.0, 1.0);
      if (news > 0.0) {
        // Zeitungsstreifen, kreuz und quer geklebt
        vec2 k = vec2(p.x*0.93+p.y*0.36, p.y*0.93-p.x*0.36)/vec2(4.2,2.3); k.x += h21(vec2(floor(k.y), 2.0)); vec2 id = floor(k), u = (fract(k)-0.5)*vec2(4.2,2.3); float r = h21(id);
        if (r > 0.6) u = u.yx; vec3 t = vec3(0.60,0.585,0.53)*(0.86+0.26*r); vec2 b = vec2(2.1,1.15)-abs(r > 0.6 ? u.yx : u);
        t *= 1.0 - 0.30*(1.0-smoothstep(0.0, 0.10+px, min(b.x,b.y)));
        float ls = seen(0.24, far), row = every(u.y, 0.24), word = step(0.30, vnoise(vec2(u.x*5.0+r*90.0, floor(u.y/0.24+0.5)*7.0))), type = seen(0.06, far);
        if (type > 0.0) word *= mix(1.0, step(0.36, vnoise(vec2(u.x*26.0+r*70.0, u.y*22.0))), type); 
        float big = step(0.75, fract(r*7.0))*step(abs(u.y-0.55), 0.24)*step(0.35, vnoise(vec2(u.x*2.4+r*50.0, 4.0)));
        t *= 1.0 - 0.62*max(big*seen(0.5, far), clamp((0.055-abs(row))/max(px,0.02)+0.5,0.0,1.0)*word*ls*step(u.y,0.2)); t *= 1.0-0.10*(1.0-ls);
        t *= 1.0 - 0.25*smoothstep(0.22,0.30,z);
        c = mix(c, t, news); o.lean *= 1.0-news;
      }
      float plast = clamp((-0.18-z)/w+0.5, 0.0, 1.0);
      if (plast > 0.0) { vec3 n = vnoised(vec2(p.x*0.8+p.y*1.3, p.y*0.5-p.x*0.3)); c = mix(c, vec3(0.86,0.86,0.84)*(0.90+0.14*n.x), plast); o.lean = mix(o.lean, n.yz*vec2(0.30,0.22)*seen(1.0, far), plast); }
      else c *= 1.0 - 0.35*smoothstep(-0.12, -0.18, z);
      o.tone = c; o.low = 0.6*plast; return o;
    }
    vec2 l = (p-vec2(${f(GLUE.x)},${f(GLUE.z)}))/vec2(${f(GLUE.rx)},${f(GLUE.rz)}); float gd = length(l) + (vnoise(p*0.16)-0.5)*0.30;
    const vec2 STEP = vec2(${f(SHEET.w)},${f(SHEET.d)}), FROM = vec2(${f(BOGEN.x[0])},${f(BOGEN.z[0])})-STEP, SIZE = STEP-${f(FUGE)}, MID = SIZE*0.5;
    // Die ersten Bögen reichen bis an die Kante der Region.
    vec2 cell = max(floor((p-FROM)/STEP), 0.0), at = p-FROM-cell*STEP-${f(FUGE / 2)};
    vec2 in2 = min(mix(vec2(9.0), at, step(0.5, cell)), SIZE-at); float d = min(in2.x, in2.y), paper = clamp(d/max(px,0.02)+0.5, 0.0, 1.0), id = h21(cell+7.0);
    vec3 wood = paper < 1.0 ? plywood(p, far)*(1.0-0.35*smoothstep(-0.5,0.0,d)) : vec3(0.0), c = ${vec(0xcbdfe7)}*(0.95+0.07*id);
    vec3 crease = vnoised(p*0.10+id*40.0); o.lean = crease.yz*0.045*paper;
    float fibre = seen(0.13, far); if (fibre > 0.0) c *= 1.0 + (vnoise(vec2(p.x*7.0+p.y*3.0, p.y*15.0-p.x*4.0))-0.5)*0.12*fibre;
    // Millimeterpapier: feine, mittlere und kräftige Linien
    float thin = max(line(every(at.x,1.0),0.018,px), line(every(at.y,1.0),0.018,px)), mid = max(line(every(at.x,5.0),0.045,px), line(every(at.y,5.0),0.045,px)), fat = max(line(every(at.x,20.0),0.13,px), line(every(at.y,20.0),0.13,px));
    c = mix(c, ${vec(0x4d8fb2)}, max(max(thin*0.55, mid*0.65), fat*0.85)*step(0.6, d)); 
    c *= 1.0 - 0.06*(1.0-smoothstep(0.0,0.5,d));
    c = mix(wood, c, paper);
    // Klebeband über den Fugen
    vec2 off = abs(at-MID); vec2 t1 = vec2(abs(off.x-MID.x), abs(off.y-12.0)), t2 = vec2(abs(off.y-MID.y), abs(off.x-15.0));
    float tape = max(clamp((2.3-t1.x)/max(px,0.02)+0.5,0.0,1.0)*clamp((0.85-t1.y)/max(px,0.02)+0.5,0.0,1.0), clamp((2.3-t2.x)/max(px,0.02)+0.5,0.0,1.0)*clamp((0.85-t2.y)/max(px,0.02)+0.5,0.0,1.0));
    if (tape > 0.0) c = mix(c, ${vec(0xe6cf8f)}*(0.90+0.16*vnoise(p*vec2(5.0,2.0))), tape*0.88);
    if (gd < 1.12) {
      float w = px/12.0+0.003, g = clamp((1.0-gd)/w+0.5, 0.0, 1.0); c *= 1.0-0.25*smoothstep(1.06,1.0,gd)*(1.0-g);
      vec3 V = normalize(cameraPosition-vWp); float sheen = 1.0-V.y; sheen *= sheen*sheen;
      c = mix(c, vec3(0.88,0.83,0.62)*(0.86+0.16*smoothstep(1.0,0.75,gd)) + sheen*0.3, g); o.lean = mix(o.lean, normalize(l+1e-4)*0.8*smoothstep(0.86,1.0,gd), g); o.low = mix(o.low, 0.2, g);
    }
    o.tone = c; return o;
  }

  /** Schlacke in Schollen: dazwischen glimmt es, je näher am Ofen, desto heller. Rund um den Ofen ist der Boden getaut. */
  Floor slag(vec2 p, float far, float px, float cover){
    Floor o; o.lean = vec2(0.0); o.glow = vec3(0.0);
    o.inside = crisp(cover, px); float wet = smoothstep(0.90, 0.68, cover);
    float d0 = distance(p, vec2(${f(FURNACE.x)},${f(FURNACE.z)}));
    float thaw = d0 > 41.0 ? 0.0 : d0 < 17.0 ? 1.0 : smoothstep(0.0, 0.10, (29.0-d0)*0.05 + (vnoise(p*0.13)-0.5)*0.9 + (vnoise(p*0.9)-0.5)*0.25), heat = smoothstep(82.0, 26.0, d0)*(1.0-thaw);
    if (thaw < 1.0) {
      vec2 warp = vec2(vnoise(p*0.35), vnoise(p*0.35+19.0)), q = p*0.23 + (warp-0.5)*0.7, ip = floor(q), fp = q-ip, near = vec2(0.0), next = vec2(0.0), who = ip; float d1 = 9.0, d2 = 9.0;
      for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) { vec2 g = vec2(float(i),float(j)), k = ip+g; float h = h21(k); vec2 v = g + 0.5 + 0.8*(vec2(h, fract(h*57.31))-0.5) - fp; float d = dot(v,v); if (d < d1) { d2 = d1; next = near; d1 = d; near = v; who = k; } else if (d < d2) { d2 = d; next = v; } }
      // Abstand zur Fuge zwischen zwei Schollen, in Einheiten
      float gap = dot(0.5*(near+next), normalize(next-near+1e-5))/0.23, id = h21(who+3.3), w = 0.04 + 0.17*warp.x*(0.5+warp.y);
      float clay = step(0.62, vnoise(who*0.33+5.0)+(id-0.5)*0.12);
      vec3 c = mix(mix(${vec(0x2b2729)}, ${vec(0x5a4a47)}, id*0.8), ${vec(0x7a4634)}, clay*0.6);
      // Jede Scholle dreht ihr Korn, sonst liegen alle Kästchen des Rauschens im selben Raster. Die Poren haben einen Rand, sonst wirkt der Stein von nah unscharf.
      float turn = id*6.283; mat2 dreh = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)); vec2 s = dreh*p;
      float grit = seen(0.35, far), pores = grit > 0.0 ? vnoise(s*5.5) : 0.5, pit = smoothstep(0.70, 0.84, pores)*grit;
      c *= 1.0 + (pores-0.5)*0.22*grit - 0.42*pit + (vnoise(s*1.3)-0.5)*0.40*seen(1.5, far) + (seen(0.10, far) > 0.0 ? (vnoise(s*17.0)-0.5)*0.34*seen(0.10, far) : 0.0);
      if (grit > 0.0) { vec3 b = vnoised(s*3.2); o.lean = (b.yz*dreh)*0.16*grit; }
      float bev = smoothstep(0.75, 0.10, gap); o.lean -= normalize(next-near+1e-5)*-0.55*bev*seen(1.2, far); c *= 1.0-0.45*bev;
      // Graue Asche liegt in den Mulden
      float ash = smoothstep(0.50,0.62, vnoise(p*0.11+31.0)*0.6 + warp.y*0.3 + (1.0-pores)*0.05); c = mix(c, ${vec(0x8d8781)}*(0.97-0.30*pit), ash*0.62*(1.0-bev)); o.lean *= 1.0-0.6*ash;
      float slit = line(gap, w, px), hot = heat <= 0.0 || gap > 2.2 ? 0.0 : heat*smoothstep(0.42,0.68, vnoise(p*0.11+50.0)*0.8+warp.x*0.2+heat*0.14);
      c = mix(c, vec3(0.012,0.010,0.010), slit*(1.0-hot));
      if (hot > 0.0) {
      vec3 fire = mix(vec3(0.75,0.06,0.005), vec3(1.0,0.42,0.06), smoothstep(w, w*0.15, gap));
      float breath = 0.86 + 0.14*sin(uTime*0.55 + id*40.0);
      c = mix(c, fire, slit*hot); o.glow = (fire*slit*(0.26+0.62*uNight) + vec3(0.30,0.035,0.004)*exp(-max(gap-w,0.0)*2.3)*(0.12+0.38*uNight))*hot*breath;
      }
      o.tone = c; o.low = 0.4 - 2.4*heat;
    } else o.tone = vec3(0.0);
    // Schmelzwasser am Rand
    if (wet > 0.0) { o.tone *= 1.0-0.62*wet; o.lean *= 1.0-0.6*wet; o.glow *= 1.0-wet; }
    if (thaw > 0.0) {
      // Feuchte Erde mit Moospolstern
      float m = vnoise(p*0.21+11.0)*0.7 + vnoise(p*1.1)*0.3, fine = seen(0.25, far), moss = smoothstep(0.44, 0.52, m); vec3 t = vnoised(p*(moss > 0.5 ? 7.0 : 4.0));
      vec3 e = mix(${vec(0x43352a)}*(0.75+0.5*vnoise(p*0.8)), ${vec(0x5d6b38)}*(0.75+0.6*smoothstep(0.44,0.75,m)), moss)*(1.0+(t.x-0.5)*0.9*fine);
      o.tone = mix(o.tone, e, thaw); o.lean = mix(o.lean, t.yz*0.22*fine, thaw); o.glow *= 1.0-thaw; o.low = mix(o.low, -1.5, thaw);
    }
    return o;
  }

  /** Gips: Spachtelzüge, Haarrisse, rosa Salz. Am Drahtfenster fehlt der Gips. own trägt Salz und Wege als Farbe. */
  /** flach: 1 auf ebenem Boden, 0 an der Steilwand. Dort zöge sich das von oben aufgetragene Muster zu senkrechten Schlieren, also bleibt die Wand glatt gestrichen. */
  Floor plaster(vec2 p, vec4 own, float far, float px, float flach){
    Floor o; o.lean = vec2(0.0); o.glow = vec3(0.0); o.low = 0.5; vec3 c = own.rgb/max(own.a,0.01); o.inside = own.a;
    float salt = smoothstep(0.06, 0.24, c.r-c.g), s = seen(1.4, far)*flach;
    // Jeder Zug der Kelle hat seine Richtung und endet in einem Grat.
    vec2 k = p*0.17 + (vec2(vnoise(p*0.12), vnoise(p*0.12+9.0))-0.5)*1.5, id = floor(k); float r = h21(id), a = r*6.283; vec2 u = vec2(cos(a),sin(a)), v = vec2(-u.y,u.x); float t = dot(p,v);
    vec3 big = vnoised(p*0.33+3.0), str = s > 0.0 ? vnoised(vec2(t*2.4, dot(p,u)*0.35)+r*50.0) : vec3(0.5,0.0,0.0); vec2 e = 0.5-abs(fract(k)-0.5); float edge = smoothstep(0.0,0.12,min(e.x,e.y));
    o.lean = big.yz*0.20*seen(3.0, far)*flach + (v*str.y*0.26 + u*str.z*0.03)*s*edge;
    c = mix(${vec(0xf3efe7)}, c, salt)*(0.95+0.07*big.x+0.05*(str.x-0.5)*s);
    // Haarrisse sind kurz und stehen nur, wo der Gips zu schnell getrocknet ist.
    float fine = seen(0.5, far)*flach, dry = fine > 0.0 ? smoothstep(0.58, 0.70, vnoise(p*0.21+80.0)) : 0.0;
    if (dry > 0.0) c *= 1.0 - 0.45*line((vnoise(p*0.45+3.0)+0.30*vnoise(p*1.7)-0.65)*1.8, 0.022, px)*fine*dry*(1.0-salt);
    if (salt > 0.0) { float g = seen(0.09, far); vec2 q = p*15.0+vec2(vnoise(p*9.0),vnoise(p*9.0+7.0))*1.2; vec2 cell = floor(q); float h = h21(cell); c *= 1.0+((h-0.5)*0.36*g + (seen(0.5, far) > 0.0 ? (vnoise(p*3.7)-0.5)*0.22*seen(0.5, far) : 0.0))*salt; o.lean += (vec2(h, fract(h*31.7))-0.5)*0.55*g*salt; }
    // Drahtfenster
    float win = length((p-vec2(${f(WIRE_WINDOW.x)},${f(WIRE_WINDOW.z)}))/vec2(${f(WIRE_WINDOW.rx)},${f(WIRE_WINDOW.rz)})) + (vnoise(p*0.11+2.0)-0.5)*0.45 + (vnoise(p*0.7)-0.5)*0.10;
    if (win < 1.12) {
      float d = (win-1.0)*12.0, hole = clamp(-d/max(px,0.03)+0.5, 0.0, 1.0); vec2 q = vec2(p.x+p.y, p.x-p.y)*0.7071;
      float w1 = every(q.x + sin(q.y*2.9)*0.05, 2.2), w2 = every(q.y + sin(q.x*2.9)*0.05, 2.2), wire = max(line(w1,0.075,px), line(w2,0.075,px));
      vec3 in3 = vec3(0.045,0.043,0.047)*(0.7+0.6*vnoise(p*0.5)); in3 *= 1.0-0.5*smoothstep(-0.9,0.0,d); in3 = mix(in3, vec3(0.50,0.51,0.51), wire);
      c *= 1.0-0.28*smoothstep(0.55,0.0,d)*(1.0-hole); c = mix(c, in3, hole); o.lean *= 1.0-hole; o.inside = max(o.inside, hole);
    }
    o.tone = c; return o;
  }

  /** Ein kurzer Strich je Zelle, zufällig gedreht: Nadeln, Späne, Halme. Liefert Deckung und eine Zahl je Strich. */
  vec2 strew(vec2 p, float cell, float len, float w, float share, float px){
    vec2 k = p/cell, id = floor(k); float h = h21(id), g = fract(h*91.7); if (h > share) return vec2(0.0);
    vec2 q = (fract(k)-0.5 - (vec2(g, fract(g*57.3))-0.5)*0.35)*cell; float a = g*6.283; q = vec2(q.x*cos(a)+q.y*sin(a), q.y*cos(a)-q.x*sin(a)); q.y += q.x*q.x*(g-0.5)*1.5;
    return vec2(line(q.y, w, px)*step(abs(q.x), len*0.5), g);
  }
  /** Waldboden: Nadeln oder Sägespäne im Schnee, je nach Farbe der Karte */
  Floor litter(vec2 p, vec4 own, float far, float px){
    Floor o; o.lean = vec2(0.0); o.glow = vec3(0.0); o.low = 0.5; vec3 c = own.rgb/max(own.a,0.01); float chips = smoothstep(0.10, 0.22, c.r-c.b), s = seen(0.7, far);
    float n = vnoise(p*0.9)*0.55 + vnoise(p*2.7)*0.30 + (s > 0.0 ? vnoise(p*8.0) : 0.5)*0.15;
    o.inside = smoothstep(-0.10, 0.16, own.a - 0.10 - n*0.85); c *= 0.80 + 0.42*n;
    float f1 = seen(0.12, far);
    if (f1 > 0.0 && own.a > 0.03) {
      vec2 a = strew(p, 0.26, mix(0.24,0.12,chips), mix(0.010,0.020,chips), 0.7, px), b = strew(p+7.7, 0.17, mix(0.16,0.08,chips), mix(0.009,0.018,chips), 0.7, px), d = strew(p*1.03+3.1, 0.37, mix(0.33,0.17,chips), mix(0.011,0.024,chips), 0.55, px);
      vec3 dark = mix(vec3(0.045,0.040,0.025), c*0.62, chips), pale = mix(vec3(0.20,0.13,0.06), vec3(0.80,0.60,0.34), chips);
      c = mix(c, mix(dark, pale, a.y), a.x*f1); c = mix(c, mix(pale, dark, b.y), b.x*f1); c = mix(c, mix(dark, pale, d.y*0.8+0.2), d.x*f1);
      // Einzelne liegen auch draußen auf dem Schnee
      o.inside = max(o.inside, max(a.x*step(a.y,own.a*1.5), d.x*step(d.y,own.a*1.2))*f1);
    }
    o.tone = c; return o;
  }

  /** Fußweg: festgetreten, mit unruhigem Rand. ink ist der Kantenabstand des Bands, tone seine Farbe. */
  void footway(inout Floor o, vec2 p, float ink, vec3 tone, float far, float px){
    if (ink < 0.2) return; float near = seen(0.3, far), n = vnoise(p*1.6)*0.6 + vnoise(p*4.3)*0.4, e = ink + (n-0.5)*0.20*smoothstep(0.55,0.95,groundNormal(p).y), w = max(px*0.8, 0.03), k = clamp((e-0.5)/w+0.5, 0.0, 1.0);
    vec3 c = tone*(0.84+0.30*n); if (near > 0.0) { vec2 a = strew(p, 0.15, 0.08, 0.018, 0.7, px); c = mix(c, tone*(0.55+0.8*a.y), a.x*0.6*near); c *= 1.0+(vnoise(p*13.0)-0.5)*0.22*near; }
    // Rand: innen etwas dunkler getreten, außen ein kleiner Wall
    c *= 1.0-0.22*(1.0-smoothstep(0.5,0.68,e));
    o.tone = mix(o.tone*(1.0-0.22*smoothstep(0.32,0.5,e)), c, k); o.lean *= 1.0-k; o.inside = max(o.inside, max(k, 0.0)); o.glow *= 1.0-smoothstep(0.2,0.5,e); o.low = mix(o.low, 0.45, k);
  }

  /** Offener Schnee von nahem: Hasenspuren und trockene Halme. x: dunkler, yz: Steigung, w: Halm */
  vec4 meadow(vec2 p, float far, float px){
    vec4 o = vec4(0.0); float s = seen(0.22, far); if (s <= 0.0) return o;
    vec2 c = floor(p/13.0), q = p-(c+0.5)*13.0; float h = h21(c+0.7);
    if (h > 0.62) {
      float a = fract(h*47.0)*6.283; q = vec2(q.x*cos(a)+q.y*sin(a), q.y*cos(a)-q.x*sin(a)); q.y += sin(q.x*0.7+h*20.0)*0.45;
      if (abs(q.x) < 5.2 && abs(q.y) < 0.4) {
        float t = fract(q.x/1.15)*1.15; vec2 hind = vec2((t-0.86)/0.17, (abs(q.y)-0.13)/0.07), fore = vec2((t-(q.y > 0.0 ? 0.22 : 0.42))/0.09, (abs(q.y)-0.04)/0.05);
        float d = min(dot(hind,hind), dot(fore,fore)); o.x = smoothstep(1.25, 0.6, d)*s; vec2 g = (dot(hind,hind) < dot(fore,fore) ? hind : fore)*vec2(1.0, sign(q.y))*smoothstep(1.9,1.0,d)*smoothstep(0.2,0.8,d)*-0.55*s;
        o.yz = vec2(g.x*cos(a)-g.y*sin(a), g.x*sin(a)+g.y*cos(a));
      }
    }
    // Halme stehen in Büscheln
    float tuft = vnoise(p*0.23+60.0); if (tuft > 0.66) for (int i=0;i<2;i++) { vec2 a = strew(p+float(i)*5.3, 0.42, 0.36, 0.011, (tuft-0.66)*2.6, px); o.w = max(o.w, a.x*s); }
    return o;
  }
`;
