import type { XZ } from '../../core/path.ts';
import { walk, doorNode } from '../../world/layout.ts';
import { SPECIES, type Growth } from '../flora/spread.ts';
import type { Trail } from './trails.ts';

/**
 * Was der Bodenshader über den Schnee wissen muss, als Formen statt Bildpunkten.
 * `tritt` festgetretener oder befahrener Schnee, `streu` Nadeln und Reisig unter Kronen.
 */
export type SnowInk = 'tritt' | 'streu';
export type SnowMask = {
  bands: { line: readonly XZ[]; width: number; ink: SnowInk; k: number }[];
  spots: { x: number; z: number; r: number; ink: SnowInk; k: number }[];
};

const WIDTH: Record<Trail['who'], readonly [number, number]> = { mensch: [0.75, 0.55], kind: [0.8, 0.6], fuchs: [0.3, 0.3], hase: [0.35, 0.2], reh: [0.4, 0.3], schlitten: [0.85, 0.8] };

/** Fährten, Hauswege und Baumteller für die Bodenkarte */
export function snowMask(w: Growth, trails: readonly Trail[]): SnowMask {
  const m: SnowMask = { bands: [], spots: [] };
  for (const t of trails) m.bands.push({ line: t.line, width: WIDTH[t.who][0], ink: 'tritt', k: WIDTH[t.who][1] });
  for (const n of doorNode) if (n !== undefined) for (const l of walk[n]!.links) m.bands.push({ line: l.pts, width: 1.5, ink: 'tritt', k: 0.6 });
  for (const t of w.trees) {
    const leafy = ['linde', 'birke', 'obstbaum', 'kopfweide'].includes(SPECIES[t.kind]!);
    m.spots.push({ x: t.x, z: t.z, r: (leafy ? 1 : 1.55) * t.s, ink: 'streu', k: leafy ? 0.3 : 0.75 });
  }
  for (const b of w.bushes) m.spots.push({ x: b.x, z: b.z, r: b.s, ink: 'streu', k: 0.45 });
  return m;
}

/** Maske in ein Bild malen (R Tritt, G Streu), Ursprung oben links bei (−halfX, −halfZ) */
export function paintSnowMask(g: CanvasRenderingContext2D, m: SnowMask, halfX: number, halfZ: number, px: number): void {
  const tone = (ink: SnowInk, k: number) => (ink === 'tritt' ? `rgba(255,0,0,${k})` : `rgba(0,255,0,${k})`);
  g.fillStyle = '#000';
  g.fillRect(0, 0, halfX * 2 * px, halfZ * 2 * px);
  g.save();
  g.scale(px, px);
  g.translate(halfX, halfZ);
  g.globalCompositeOperation = 'lighter';
  for (const s of m.spots) {
    const r = g.createRadialGradient(s.x, s.z, 0, s.x, s.z, s.r);
    r.addColorStop(0, tone(s.ink, s.k));
    r.addColorStop(0.45, tone(s.ink, s.k * 0.6));
    r.addColorStop(1, tone(s.ink, 0));
    g.fillStyle = r;
    g.fillRect(s.x - s.r, s.z - s.r, s.r * 2, s.r * 2);
  }
  g.lineCap = g.lineJoin = 'round';
  // zweimal, breit und schmal: So läuft der Rand weich aus
  for (const b of m.bands)
    for (const f of [1.35, 0.8]) {
      g.strokeStyle = tone(b.ink, b.k * 0.5);
      g.lineWidth = b.width * f;
      g.beginPath();
      b.line.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
      g.stroke();
    }
  g.restore();
}

/**
 * Erprobte Vorgabe für `FRAG_GROUND`. Erwartet `vnoise`, `vWp`, `dist`, `steep`, `uCover` und `uSnow` (die Maske).
 * `lay` kommt nach der Schneefarbe, `bump` ersetzt hinter `normal_fragment_maps` die Normale:
 * Erst die geneigte Fläche nimmt das Tageslicht unterschiedlich an und macht aus Weiß eine Landschaft.
 */
export const SNOW_GLSL = {
  head: /* glsl */ `
    uniform sampler2D uSnow; vec3 gSnowN; float gSnowK;
    // Höhe der Schneedecke: lange Wellen quer zum Wind, feine Riffel, zertretene Stellen
    float snowRise(vec2 p, float tritt, float fine){
      vec2 w = vec2(dot(p, vec2(0.8,0.6)), dot(p, vec2(-0.6,0.8)));
      float wide = vnoise(w*vec2(0.34,0.15) + 3.0)*0.62 + vnoise(w*vec2(0.95,0.42))*0.17;
      float rip = vnoise(w*vec2(3.4,0.9) + vnoise(p*0.6)*2.0)*0.035;
      float lumps = (vnoise(p*5.2)*0.075 + vnoise(p*11.0)*0.03)*fine;
      return wide*(1.0-tritt*0.6) + rip*fine*(1.0-tritt) + lumps*tritt - tritt*0.10;
    }`,
  /** nach `vec3 snowC = …` und `steep`, vor den Belägen; ändert `snowC` */
  lay: /* glsl */ `
    vec4 sm = texture2D(uSnow, muv);
    float tritt = smoothstep(0.08,0.75,sm.r + (vnoise(vWp.xz*4.0)-0.5)*0.22*step(0.03,sm.r))*(1.0-smoothstep(0.75,1.0,uCover)*0.6);
    float sFine = 1.0 - smoothstep(26.0,70.0,dist), sFar = 1.0 - smoothstep(170.0,330.0,dist);
    { float e = mix(0.09, 0.5, smoothstep(14.0,90.0,dist)); vec2 p = vWp.xz;
      float h0 = snowRise(p,tritt,sFine), hx = snowRise(p+vec2(e,0.0),tritt,sFine), hz = snowRise(p+vec2(0.0,e),tritt,sFine);
      vec2 mg = vec2(texture2D(uSnow, muv+vec2(0.12,0.0)/(2.0*HALF)).r, texture2D(uSnow, muv+vec2(0.0,0.12)/(2.0*HALF)).r) - sm.r;
      gSnowN = vec3(-(hx-h0)/e + mg.x*0.55*sFine, 0.0, -(hz-h0)/e + mg.y*0.55*sFine)*1.25*sFar; }
    snowC *= 0.93;
    snowC = mix(snowC, vec3(0.64,0.71,0.83), tritt*0.5);
    // Mulden sind blauer als Kuppen
    snowC *= 1.0 - 0.10*smoothstep(0.05,0.6,length(gSnowN.xz));
    float needles = sm.g*smoothstep(0.42,0.72, vnoise(vWp.xz*7.0)*0.6 + vnoise(vWp.xz*17.0)*0.4*sFine + sm.g*0.25);
    snowC = mix(snowC, vec3(0.20,0.17,0.11), needles*0.62*(1.0-uCover*0.45));`,
  /**
   * ersetzt die Zeile `base = mix(base, rock, steep);`: Gipsfels mit weichen Schichten. Die Klüfte sind Stücke der
   * Höhenlinien eines einzigen Rauschfelds. Solche Linien kreuzen sich nie, also kann kein Fugennetz entstehen.
   */
  rock: /* glsl */ `
    { float rf = 1.0 - smoothstep(70.0,220.0,dist), nf = 1.0 - smoothstep(18.0,60.0,dist);
      vec2 rp = vWp.xz; float bend = (vnoise(rp*0.16)-0.5)*3.2 + (vnoise(rp*0.55+7.0)-0.5)*0.7;
      float t = vWp.y*0.85 + dot(rp, vec2(0.10,0.06)) + bend;
      float bed = vnoise(vec2(t*0.9, bend*0.4+3.0))*0.62 + vnoise(vec2(t*2.6, bend*0.7+19.0))*0.38;
      // Dieselben Schichten ein Stück höher: Der Unterschied gibt jeder Bank eine helle Ober- und eine schattige Unterseite
      float lip = bed - vnoise(vec2((t+0.22)*0.9, bend*0.4+3.0))*0.62 - vnoise(vec2((t+0.22)*2.6, bend*0.7+19.0))*0.38;
      // Seitlich entlang der Wand messen: je nach Blickrichtung der Fläche über x oder z
      float face = smoothstep(0.38,0.62, wn.x*wn.x/(wn.x*wn.x + wn.z*wn.z + 1e-4));
      float along = mix(rp.x, rp.y, face);
      float cf = vnoise(vec2(along*0.42 + (vnoise(rp*0.7+vWp.y*0.5)-0.5)*0.9, vWp.y*0.13 + 5.0)) - 0.5;
      float cleft = (1.0 - smoothstep(0.0,0.075,abs(cf))) * smoothstep(0.52,0.78, vnoise(rp*0.23 + vWp.y*0.17 + 31.0));
      // Mulden sammeln Schnee, Rippen wehen frei
      float hollow = vnoise(rp*0.33 + vWp.y*0.12)*0.52 + vnoise(rp*0.95 + 13.0)*0.30 + vnoise(rp*2.7 + vWp.y*0.6)*0.18*rf + 0.09*(1.0-rf);
      float bald = (0.55 - wn.y) + (0.5-hollow)*0.62 - lip*0.30 - cleft*0.10 - uCover*0.05;
      float edge = smoothstep(-0.02,0.075,bald);
      // Der Saum ist angeweht: Körner von Fels scheinen durch
      edge = clamp(edge + (vnoise(rp*7.0 + vWp.y*3.0)-0.5)*0.5*nf*edge*(1.0-edge)*2.0, 0.0, 1.0);
      vec3 gyps = mix(vec3(0.27,0.25,0.25), vec3(0.54,0.515,0.49), smoothstep(0.25,0.75,bed));
      gyps = mix(gyps, vec3(0.52,0.43,0.36), smoothstep(0.55,0.85,vnoise(vec2(t*0.45+40.0, bend*0.3)))*0.35);
      gyps *= 0.93 + 0.14*vnoise(rp*2.2 + vWp.y*1.7) + 0.08*(vnoise(rp*8.0 + vWp.y*6.0)-0.5)*nf;
      gyps *= clamp(1.0 + lip*1.3*rf, 0.6, 1.35)*(1.0 - cleft*0.42*rf);
      base = mix(base*(1.0 - 0.07*smoothstep(0.0,0.5,edge)), gyps, edge);
      steep = edge; }`,
  /** nach den Belägen: Straße, Pflaster und Fels behalten ihre eigene Normale */
  mask: 'gSnowK = (1.0-road)*(1.0-stone)*(1.0-steep)*(1.0-gravel*0.7);',
  /** hinter `#include <normal_fragment_maps>` */
  bump: 'normal = normalize(normal + (viewMatrix*vec4(gSnowN*gSnowK,0.0)).xyz);',
} as const;
