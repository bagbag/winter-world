/** Das Wasser der ganzen Welt. Jedes Gewässer ist eine flache Fläche und ein Satz Regler; Wellen, Glanz, Spiegelung und Schaum stehen nur hier. */
import * as THREE from 'three';
import { pose, type Path, type XZ } from '../core/path.ts';
import { fassbar } from './fassung.ts';
import { GLSL_COMMON, U } from './material.ts';

type Farbe = readonly [r: number, g: number, b: number];
export type Wasser = {
  /** Farbe über dem Grund und in der Tiefe, linear */
  readonly flach: Farbe; readonly tief: Farbe;
  /** So tief sieht man noch etwa die Hälfte vom Grund. */
  readonly sicht: number;
  /** Länge der größten Wellen in Einheiten und ihre Steilheit. Zähes hat lange, flache Wellen. */
  readonly welle: number; readonly seegang: number;
  /** Fließt mit so vielen Einheiten je Sekunde, braucht das Netz aus `wasserband`. Ohne Angabe steht es. */
  readonly strom?: number;
  /** Farbe des Grundes, GLSL-Ausdruck mit `p` (Ort) und `tiefe` */
  readonly grund: string;
  /**
   * Eigenes GLSL. Diese drei Funktionen darf es bestimmen:
   * `float nah(vec2 p)` Abstand zu Pfeilern und Kais, `vec3 spiegel(vec2 p, vec3 R, vec3 himmel)` was sich spiegelt,
   * `void eigen(vec2 p, vec3 V, float fern, inout vec3 c, inout vec2 hang, inout float schaum, inout float fest)`: Farbe, Neigung, Schaum und Festes auf dem Wasser (Eis).
   */
  readonly eigenes?: string;
  readonly uniforms?: Readonly<Record<string, THREE.IUniform>>;
};
const v3 = (c: Farbe): string => `vec3(${c.map((n) => n.toFixed(4)).join(',')})`;
const f = (n: number): string => n.toFixed(4);

export function wasserMaterial(w: Wasser): THREE.ShaderMaterial {
  const own = w.eigenes ?? '', has = (name: string): boolean => own.includes(` ${name}(`), fluss = w.strom !== undefined;
  return fassbar(new THREE.ShaderMaterial({
    uniforms: { ...U, ...w.uniforms }, side: THREE.DoubleSide, defines: fluss ? { LAUF: 1 } : {},
    vertexShader: `varying vec3 vWp;
      #ifdef LAUF
      attribute vec4 lauf; varying vec4 vLauf;
      #endif
      void main(){ vec4 w=modelMatrix*vec4(position,1.0); vWp=w.xyz;
      #ifdef LAUF
      vLauf=lauf;
      #endif
      gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${GLSL_COMMON}
      uniform vec3 uSunDir, uSunCol; uniform float uWind, uFein, uWelle;
      uniform sampler2DShadow uFarShadow; uniform mat4 uFarMatrix; uniform vec2 uFarInfo;
      varying vec3 vWp;
      #ifdef LAUF
      varying vec4 vLauf;
      #endif
      #ifdef LEICHT
      // Dasselbe Rauschen, nur nachgeschlagen, und die kleinen Wellen fehlen ganz. Was zu fein wäre, blendet schon \`seen\` aus.
      #define vnoise(q) korn(q, 0.0).r
      #define vnoised(q) korn(q, 0.0).rba
      #define uFein 0.0
      #endif
      ${own}
      ${has('nah') ? '' : 'float nah(vec2 p){ return 1e3; }'}
      ${has('spiegel') ? '' : 'vec3 spiegel(vec2 p, vec3 R, vec3 himmel){ return himmel; }'}
      ${has('eigen') ? '' : 'void eigen(vec2 p, vec3 V, float fern, inout vec3 c, inout vec2 hang, inout float schaum, inout float fest){}'}
      float shadeAt(vec3 wp){
        if (uFarInfo.y <= 0.0) return 1.0;
        vec3 c = (uFarMatrix*vec4(wp,1.0)).xyz; if (any(lessThan(c, vec3(0.0))) || any(greaterThan(c, vec3(1.0)))) return 1.0;
        return mix(1.0, texture(uFarShadow, vec3(c.xy, c.z)), uFarInfo.y);
      }
      /** Eine Wellenschar entlang d: xy Neigung, z Höhe 0 bis 1. Täler breit, Kämme schmal, wie in Harz gegossen. */
      vec3 schar(vec2 q, vec2 d, float lang, float tempo, float ph){
        float a = dot(q,d)*6.283/lang + ph - uWelle*tempo, s = 0.5+0.5*sin(a), s2 = s*s, s4 = s2*s2;
        return vec3(d*1.6*s2*cos(a), s);
      }
      /** Wo eine Schar gerade Wellen hat; sonst reißen ihre Kämme ab. */
      float lose(vec2 q, float lang, float n){ return smoothstep(0.44, 0.80, vnoise(q*vec2(0.62,0.85)/lang + n + uWelle*0.02)); }
      /** Kürzer: für kleine Wellen, die man aus der Nähe einzeln sieht. */
      float kurz(vec2 q, float lang, float n){ return smoothstep(0.40, 0.98, vnoise(q*vec2(1.05,0.9)/lang + n + uWelle*0.02)); }
      /** Lichtkante auf dem Kamm: in der Mitte am dicksten, zu den Enden läuft sie aus. */
      float grat(float s, float m, float dick){ return smoothstep(1.0 - dick*m*m - 0.004, 1.0 - 0.003*m, s)*smoothstep(0.08, 0.45, m); }
      /** Aus der Nähe ein breiter, sanfter Schimmer, von weitem eine schmale Kante. */
      float weich(float s, float m, float fern){ float nah = 1.0 - smoothstep(18.0, 60.0, fern); return mix(grat(s, m, 0.12), smoothstep(1.0 - 0.26*m*m - 0.003, 1.0, s)*smoothstep(0.04, 0.6, m)*0.62, nah); }
      void main(){
        vec2 p = vWp.xz; float fern = distance(cameraPosition, vWp); vec3 V = (cameraPosition - vWp)/fern;
        float tiefe = vWp.y - groundAt(p), rau = 1.0 + 1.2*smoothstep(0.3, 1.0, uWind);
        // Muster liegen im Lauf: q.y läuft mit der Strömung.
        #ifdef LAUF
        vec2 q = vLauf.xy; vec2 t = normalize(vLauf.zw), n = vec2(-t.y, t.x);
        #else
        vec2 q = p;
        #endif
        float strom = ${f(w.strom ?? 0)}*uWelle, W = ${f(w.welle)};
        float breit = vnoise(q*0.5/W + vec2(0.0, uWelle*0.012)), kamm = 0.0;
        vec2 g = vec2(0.0); vec3 k1, k2 = vec3(0.5,0.0,0.0);
        ${fluss ? `
        // Lange Fäden in Fließrichtung, dazwischen glatte Bahnen
        k1 = vnoised(q*vec2(3.4,0.55)*3.4/W + vec2(breit*1.5, -strom*1.87/W)); g += k1.yz*vec2(1.0,0.25);
        float faden = 1.0 - abs(2.0*k1.x-1.0); faden *= faden; faden *= faden; kamm = faden*faden*smoothstep(0.35,0.7,vnoise(q*vec2(1.3,0.5) - vec2(0.0,strom*0.5)))*seen(0.35, fern);`
    : `
        // Lange Dünung, darauf kürzere Wellen, die man auch vom Kai aus einzeln sieht. Verbogen, damit keine Linien entstehen.
        k1 = vnoised(q*1.6/W + vec2(uWelle*0.03, -uWelle*0.02));
        float an = seen(W*0.10, fern), m = lose(q, W, 0.0), k = W*0.19; vec3 a1 = schar(q, vec2(0.26,0.97), W, 0.62, breit*8.0), a2 = schar(q, vec2(-0.48,0.88), W*0.57, 0.85, breit*11.0);
        g += a1.xy*m + a2.xy*(1.0-m)*0.8; kamm = grat(a1.z, m, 0.05)*mix(0.22, 0.8, smoothstep(50.0, 150.0, fern))*an;
        float nahe = seen(k*0.16, fern);
        if (nahe > 0.0) { float w2 = k1.x*13.0 + vnoise(q*0.62/k + 7.0)*5.0, m1 = kurz(q, k, 3.0), m2 = kurz(q, k*1.7, 9.0)*(1.0-m1)*(1.0-m1)*uFein; vec3 b1 = schar(q, vec2(0.14,0.99), k, 1.5, w2), b2 = uFein > 0.5 ? schar(q, vec2(-0.26,0.965), k*0.72, 1.8, w2*1.2) : vec3(0.0);
          g += (b1.xy*m1 + b2.xy*m2*0.7)*nahe; kamm = max(kamm, max(weich(b1.z, m1, fern), weich(b2.z, m2, fern)*0.6)*nahe*mix(0.45, 1.0, seen(k*0.05, fern)));
          // Kleine Rücken, erst aus der Nähe
          float fein = uFein*seen(k*0.035, fern);
          if (fein > 0.0) { float r = k*0.34; vec3 e1 = schar(q, vec2(0.34,0.94), r, 2.3, w2*2.3 + breit*20.0), e2 = schar(q, vec2(-0.30,0.95), r*0.72, 2.9, w2*3.1); float n1 = kurz(q, r*1.5, 5.0)*(1.0-m1)*(1.0-m2), n2 = kurz(q, r*1.4, 13.0)*(1.0-n1)*(1.0-m1)*(1.0-m2);
            g += (e1.xy*n1 + e2.xy*n2)*0.8*fein; kamm = max(kamm, max(weich(e1.z, n1, fern), weich(e2.z, n2, fern)*0.8)*0.8*fein); } }`}
        float s2 = uFein*seen(W*0.05, fern);
        if (s2 > 0.0) { k2 = vnoised(q*vec2(1.0,0.7)*${f(fluss ? 9 : 22)}/W + g*0.25 + vec2(-uWelle*0.12, uWelle*0.09 - strom*6.3/W)); g += k2.yz*0.3*s2; }
        g *= ${f(w.seegang)}*rau;

        float schaum = 0.0, fest = 0.0;
        // Grund und Tiefe: Der Blick fällt schräg hinein, darum verschiebt sich der Grund gegen die Oberfläche.
        vec2 hinein = -V.xz/max(V.y, 0.35);
        vec3 c; { vec2 o = p; p = o + (hinein + g*3.0)*max(tiefe,0.0)*0.7; vec3 boden = ${w.grund}; p = o;
          float dicht = 1.0 - exp(-max(tiefe,0.0)*0.7/${f(w.sicht)});
          c = mix(boden, mix(${v3(w.flach)}, ${v3(w.tief)}, smoothstep(0.35, 1.0, dicht)), dicht); }
        // Schaum: Säume laufen auf Ufer und Pfeiler zu und werden dabei dünner.
        float rand = min(max(tiefe,0.0)*2.2, nah(p)) + (k2.x-0.5)*0.35;
        if (rand < 2.4) {
          float lauf = rand*4.2 + uWelle*0.7 + k1.x*6.0 + breit*4.0, saum = smoothstep(0.55, 0.98, sin(lauf))*(1.0-smoothstep(0.1, 1.7*rau, rand));
          schaum = max(saum*(0.35+0.65*smoothstep(0.3,0.7,k2.x))*smoothstep(0.32,0.58,k1.x)*seen(0.5, fern), (1.0-smoothstep(0.0, 0.30, rand))*0.8);
        }
        ${fluss ? '' : 'schaum = max(schaum, smoothstep(0.5, 1.0, uWind)*smoothstep(0.2, 0.7, kamm)*(0.45+0.55*smoothstep(0.3, 0.62, k2.x))*0.75);'}
        eigen(p, V, fern, c, g, schaum, fest);
        #ifdef LAUF
        g = n*g.x + t*g.y;
        #endif

        vec3 N = normalize(vec3(-g.x*(1.0-fest*0.9), 1.0, -g.y*(1.0-fest*0.9))), R = reflect(-V, N); R.y = max(R.y, 0.03); R = normalize(R);
        // Gebautes spiegelt sich ruhiger als der Himmel, sonst zerfiele es in Flecken.
        vec3 Rb = reflect(-V, normalize(vec3(N.x*0.15, 1.0, N.z*0.15))); Rb.y = max(Rb.y, 0.03);
        float sonne = shadeAt(vWp), klar = 1.0 - 0.75*uMist, nv = clamp(dot(N,V), 0.0, 1.0);
        vec3 nacht = vec3(0.05,0.075,0.14); kamm *= (1.0-fest)*(1.0-schaum);
        // Im Kamm ist das Wasser dünn und leuchtet, im Tal sieht man tief hinein.
        c = mix(c*0.92, c*1.12 + ${v3(w.flach)}*0.22, kamm);
        c = mix(c, vec3(0.86,0.93,0.94), schaum*(0.55+0.3*fest));
        float hell = max(0.0, 1.0 + 2.5*dot(N - vec3(0.0,1.0,0.0), uSunDir));
        vec3 o = c*(vec3(0.60,0.62,0.64)*uDay + nacht + uSunCol*0.13*sonne*hell) + c*lightAt(p)*1.1;
        // Himmel, was am Ufer steht, Sonne und Mond
        float glatt = (1.0-fest)*(1.0-schaum*0.7), fres = 0.04 + 0.66*pow(1.0-nv, 3.6);
        vec3 himmel = mix(vec3(0.50,0.62,0.70), vec3(0.10,0.30,0.44), smoothstep(0.0,0.7,R.y))*uDay*0.8 + vec3(0.018,0.032,0.07);
        himmel = mix(himmel, uMistCol*0.8, uMist*0.7);
        o = mix(o, spiegel(p, Rb, himmel), fres*glatt*(1.0-0.45*uMist));
        // Lichtstraße: schmal zur Seite, lang auf den Betrachter zu. Sie gehört dem Mond.
        vec3 L = normalize(mix(vec3(uSunDir.x, uSunDir.y, -abs(uSunDir.z)), uSunDir, uNight));
        vec2 rz = normalize(R.xz + 1e-4), lz = normalize(L.xz + 1e-4); float hoch = R.y - L.y;
        float zur = max(dot(rz,lz),0.0);
        o += uSunCol*uNight*(pow(zur, 26.0)*exp(-hoch*hoch*9.0)*0.10*(0.4+1.6*kamm) + pow(max(dot(R,L),0.0), 240.0)*0.8)*klar*glatt*mix(0.5, 1.0, sonne);
        // Am Tag trägt nur der Kamm Licht: eine schmale Kante, zur Sonne hin glitzert sie.
        o += uSunCol*(1.0-uNight)*smoothstep(0.30,1.0,kamm)*(0.018 + 0.075*zur*zur*zur*(0.8+0.4*smoothstep(0.35,0.75,k2.x)))*klar*glatt*mix(0.35, 1.0, sonne);
        // Spiegelbild der Lampen, zum Auge hin gezogen und von den Wellen zerrissen
        if (uNight > 0.02) { vec2 rv = -V.xz/max(V.y,0.22); vec3 rl = vec3(0.0); float zit = k1.x - 0.5;
          for (int i=1;i<7;i++) rl += lightAt(p + rv*(float(i)+zit)*${f(fluss ? 0.35 : 2.2)} + g*${f(fluss ? 1 : 7)});
          o += rl*${f(fluss ? 0.03 : 0.1)}*(0.35+fres)*glatt*klar; }
        o += uAurora*vec3(0.03,0.20,0.13)*glatt*(0.3+fres)*(0.6+0.8*k1.x);
        gl_FragColor = vec4(applyMist(o, vWp, cameraPosition), 1.0);
      }`,
  }), 'leicht');
}

/**
 * Ebene auf Höhe `y` innerhalb von `rand` mit einem runden Loch. Im Netz statt mit `discard` im Shader: Der bremste auf vielen Grafikkarten die ganze Fläche.
 * Um das Loch liegt ein Quadrat, sonst liefen lange Splitter von dort bis an den Rand.
 */
export function flaecheMitLoch(rand: readonly XZ[], y: number, { x, z, r }: { readonly x: number; readonly z: number; readonly r: number }): THREE.BufferGeometry {
  const zug = <T extends THREE.Path>(p: T, l: readonly XZ[]): T => p.setFromPoints(l.map(([a, b]) => new THREE.Vector2(a, -b))) as T, k = r * 1.3;
  const eck: readonly XZ[] = [[x - k, z - k], [x + k, z - k], [x + k, z + k], [x - k, z + k]], aussen = zug(new THREE.Shape(), rand), innen = zug(new THREE.Shape(), eck);
  aussen.holes.push(zug(new THREE.Path(), eck));
  innen.holes.push(new THREE.Path().absarc(x, -z, r, 0, Math.PI * 2));
  return new THREE.ShapeGeometry([aussen, innen], 48).rotateX(-Math.PI / 2).translate(0, y, 0);
}

/** Band entlang eines Wegs. Das Merkmal `lauf` trägt Abstand zur Mitte, Weglänge und Richtung für `strom`. */
export function wasserband(weg: Path, breite: number, y: (s: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], lauf: number[] = [], index: number[] = [], o = pose(), n = Math.ceil(weg.len / 0.85);
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * weg.len;
    weg.at(s, o);
    for (const k of [-1, 1]) pos.push(o.x - o.dz * breite * 0.5 * k, y(s), o.z + o.dx * breite * 0.5 * k), lauf.push(k * breite * 0.5, s, o.dx, o.dz);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('lauf', new THREE.Float32BufferAttribute(lauf, 4));
  g.setIndex(index);
  return g;
}

/** Kreise, wo etwas ins Wasser fiel: x, z, Alter 0…1, Stärke. Stärke 0 heißt: Platz ist frei. */
export const ringe = { value: Array.from({ length: 8 }, () => new THREE.Vector4()) };
export const RINGE = /* glsl */ `
  uniform vec4 uRinge[8];
  void kreise(vec2 p, inout vec2 hang, inout float schaum){
    for (int i=0;i<8;i++) {
      vec4 r = uRinge[i]; if (r.w <= 0.0) continue;
      vec2 d = p - r.xy; float l = length(d), R = 0.25 + 5.2*(1.0-(1.0-r.z)*(1.0-r.z)); if (l > R + 0.4) continue;
      float zug = smoothstep(R+0.3, R-0.15, l)*smoothstep(R-2.6, R-0.5, l), aus = r.w*(1.0-r.z)*(1.0-r.z), a = (l-R)*5.6;
      hang += d/max(l,1e-3)*sin(a)*zug*aus*0.30;
      schaum = max(schaum, max(smoothstep(0.35, 1.0, cos(a))*zug*min(1.0, aus*1.5)*0.75, (1.0-smoothstep(0.15, 0.75, l))*(1.0-smoothstep(0.05, 0.22, r.z))*r.w));
    }
  }
`;

/** Eis im Wasser: `karte` ist 1 am Eis und fällt nach außen auf 0, `rahmen` nennt ihre Lage (x, z, Breite, Tiefe). Breite 0: kein Eis. Das Areal, das Eis aufstellt, trägt beides ein. */
export const eis = { karte: { value: null as THREE.Texture | null }, rahmen: { value: new THREE.Vector4() } };
/** GLSL dazu: Unter Wasser schimmert der Fuß, am Rand steht ein schmaler, unruhiger Saum. */
export const EIS = /* glsl */ `
  uniform sampler2D uEis; uniform vec4 uEisRahmen;
  void eisfuss(vec2 p, vec2 hinein, inout vec3 c, inout float schaum){
    vec2 u = (p-uEisRahmen.xy)/uEisRahmen.zw; if (uEisRahmen.z <= 0.0 || u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) return;
    float rand = texture2D(uEis, u).r, tief = max(rand, texture2D(uEis, (p-hinein*0.5-uEisRahmen.xy)/uEisRahmen.zw).r); if (tief <= 0.0) return;
    c = mix(c, vec3(0.16,0.50,0.54), 0.40*smoothstep(0.66,1.0,tief + 0.12*(vnoise(p*1.7)-0.5)));
    float welle = vnoise(p*3.1+vec2(uWelle*0.25,-uWelle*0.2)); schaum = max(schaum, smoothstep(0.92,0.98,rand+0.07*(welle-0.5))*0.5);
  }
`;

/** Der Wal: x, z, Blick (0 nach +x), Stärke des Leuchtens */
export const leuchten = { wo: { value: new THREE.Vector4() }, /** 0…1: Jemand hat geklopft, er antwortet */ antwort: { value: 0 } };
/** Umriss wie beim Wal unter dem Eis in regions/stadt/see/ice.ts */
export const LEUCHTEN = /* glsl */ `
  uniform vec4 uWal; uniform float uWalAntwort;
  float oval(vec2 q, vec2 r){ float k = length(q/r); return (k-1.0)*min(r.x,r.y); }
  void walLicht(vec2 p, inout vec3 c, inout vec2 hang){
    if (uWal.w <= 0.0) return;
    vec2 q = p - uWal.xy; if (dot(q,q) > 260.0) return;
    float ca = cos(uWal.z), sa = sin(uWal.z); q = vec2(q.x*ca+q.y*sa, -q.x*sa+q.y*ca);
    q.y += sin(uWelle*1.1 + q.x*0.35)*0.05*(3.0-q.x);
    float d = oval(q, vec2(6.2, 2.0*mix(1.0, 0.2, smoothstep(0.5,-6.0,q.x))));
    d = min(d, oval(vec2(q.x+6.3, abs(q.y)-0.95)*mat2(0.86,0.5,-0.5,0.86), vec2(0.55,1.15)));
    d = min(d, oval(vec2(q.x-1.6, abs(q.y)-2.0)*mat2(0.8,0.6,-0.6,0.8), vec2(0.5,1.35)));
    float leib = 1.0-smoothstep(-0.5,0.35,d), hof = exp(-max(d,0.0)*0.7)*(1.0-smoothstep(7.0,14.0,length(q))), punkte = smoothstep(0.78,0.93,vnoise(q*2.6))*leib, auge = 1.0-smoothstep(0.12,0.24,length(vec2(q.x-4.3, abs(q.y)-0.95)));
    vec3 l = vec3(0.03,0.26,0.32)*hof*0.45 + vec3(0.06,0.50,0.55)*leib*(0.26+0.34*smoothstep(-2.0,0.0,d)) + vec3(0.55,1.0,0.88)*punkte*(0.9+1.6*uWalAntwort) + vec3(1.0,0.95,0.7)*auge*1.3;
    // Nachts nimmt das Wasser kaum Licht an; geteilt durch dieses Licht leuchtet es von selbst.
    c += l*(1.0+0.7*uWalAntwort)*uWal.w*uNight*vec3(5.6,4.3,3.0); hang *= 1.0-0.4*leib;
  }
`;

/** Was gerade durchs Wasser fährt. `orte`: x, z der Mitte, frei, Tempo. `kurse`: Richtung, Krümmung, halbe Breite. Halbe Breite 0 heißt: Platz ist frei. */
export const kielwasser = { orte: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, kurse: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) } };
/** GLSL dazu: Schatten und Saum am Rumpf, zwei auseinanderlaufende Arme und der quirlige Streifen dahinter */
export const KIELWASSER = /* glsl */ `
  uniform vec4 uKielOrte[4], uKielKurse[4];
  void furchen(vec2 p, inout vec3 c, inout vec2 hang, inout float schaum){
    for (int i=0;i<4;i++) {
      vec4 b = uKielOrte[i], k = uKielKurse[i]; if (k.z <= 0.0) continue;
      vec2 d = p - b.xy, v = vec2(sin(k.x), cos(k.x)), r = vec2(v.y, -v.x);
      float l = -dot(d,v); if (l < -5.0 || l > 46.0) continue;
      float rumpf = length(vec2(dot(d,r)/k.z, l/(k.z*1.75))); c *= 1.0 - 0.5*(1.0-smoothstep(0.75, 1.5, rumpf)); schaum = max(schaum, (1.0-smoothstep(1.0, 1.28, rumpf))*0.45);
      float quer = dot(d,r) - k.y*l*l*0.5, a = abs(quer), lang = max(l+3.6, 0.0), kraft = clamp(b.w/3.5, 0.0, 1.0);
      float arm = 0.25 + 0.34*lang, breit = 0.30 + 0.035*lang, x = (a-arm)/breit, zeig = exp(-x*x)*smoothstep(0.0,1.5,lang)*exp(-lang*0.055)*kraft;
      hang += r*sign(quer)*x*zeig*0.32;
      schaum = max(schaum, zeig*smoothstep(0.25,0.8,vnoise(p*1.7)*0.5+vnoise(p*4.9)*0.5)*exp(-lang*0.05)*0.8);
      if (l > 0.0) { float bahn = (1.0-smoothstep(0.0, k.z*(0.75+l*0.02), a))*exp(-l*0.10)*kraft; schaum = max(schaum, bahn*smoothstep(0.34,0.80,vnoise(p*2.2+uWelle*0.3)*0.5+vnoise(p*5.7-uWelle*0.2)*0.5)*0.85); hang *= 1.0-bahn*0.6; }
    }
  }
`;
