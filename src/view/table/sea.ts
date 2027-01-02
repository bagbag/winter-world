/** Das Harzmeer: zähes, klares Gießharz auf Meereshöhe. Farben und Untiefen kommen aus der Bodenkarte, alles Bewegte aus `wasser.ts`. */
import * as THREE from 'three';
import { boundsOf } from '../../world/table/index.ts';
import { plans } from '../../regions/all-plans.ts';
import { BUBBLE, SEA } from '../../world/table/shapes.ts';
import { EIS, KIELWASSER, LEUCHTEN, RINGE, eis, flaecheMitLoch, kielwasser, leuchten, ringe, wasserMaterial } from '../wasser.ts';

/** Zollstockbrücke, Kai und Imbissfloß in groben Kästen. Die Maße stehen in regions/harzmeer/{masse,bridge}.ts und hafen/masse.ts. */
const UFER = /* glsl */ `
  float kasten(vec2 p, vec2 m, vec2 h){ vec2 q = abs(p-m)-h; return length(max(q,0.0)) + min(max(q.x,q.y),0.0); }
  float nah(vec2 p){
    vec2 b = vec2(abs(mod(p.x,20.0)-10.0), p.y-150.0);
    float d = p.x > -120.0 && p.x < 180.0 ? kasten(b, vec2(3.3,0.0), vec2(0.85,3.2)) : 1e3;
    return min(d, min(kasten(p, vec2(0.0,80.5), vec2(20.0,5.5)), kasten(p, vec2(26.9,88.5), vec2(6.5,4.5))));
  }
  vec3 spiegel(vec2 p, vec3 R, vec3 himmel){
    vec3 c = himmel, licht = vec3(0.75)*uDay + vec3(0.05,0.07,0.12);
    // Hinten die Wand unter der Stadt, darauf Schnee und Häuser
    if (R.z < -0.02) { float t = (75.0-p.y)/R.z, y = -6.0 + R.y*t; vec2 w = vec2(p.x+R.x*t, 73.0);
      if (t > 0.0 && w.x > -130.0 && w.x < 190.0) { vec3 wand = mix(vec3(0.26,0.17,0.11), vec3(0.62,0.68,0.76), smoothstep(-0.5,0.3,y));
        c = mix(himmel, mix(wand*licht + lightAt(w)*0.7*smoothstep(-6.0,0.0,y), c, smoothstep(2.0,9.0,y)), exp(-t*0.05)); } }
    // Die Brücke: gelbes Glied und schräge Beine
    float ufer = p.y > 153.0 ? 151.7 : p.y < 147.0 ? 148.3 : 1e4, t = (ufer-p.y)/R.z;
    if (ufer < 1e3 && t > 0.0) { float x = p.x+R.x*t, y = -6.0+R.y*t, b = abs(mod(x,20.0)-10.0), weich = 0.06+t*0.012;
      if (x > -130.0 && x < 190.0) {
        float glied = smoothstep(-1.45-weich,-1.45+weich,y)*(1.0-smoothstep(0.1-weich,0.1+weich,y)), bein = (1.0-smoothstep(0.5-weich,0.5+weich,abs(b-3.0*clamp(-0.4-y,0.0,5.0)/5.0)))*(1.0-smoothstep(-0.6,0.0,y));
        c = mix(c, vec3(0.80,0.56,0.06)*licht, max(glied,bein)*0.95*exp(-t*0.035)); } }
    return c;
  }
`;

/** `tint` ist die Bodenfarbe des ganzen Tisches, vorab mit ihrer Deckung malgenommen */
export function buildSea(tint: THREE.IUniform): THREE.Mesh {
  const b = boundsOf('harzmeer'), z0 = b.z0 + 0.5;
  // In der Luftblase steht ein Schreibtisch.
  const g = plans.harzmeer ? flaecheMitLoch([[b.x0, z0], [b.x1, z0], [b.x1, b.z1], [b.x0, b.z1]], SEA.level, { ...BUBBLE, r: 2 })
    : new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - z0).rotateX(-Math.PI / 2).translate((b.x0 + b.x1) / 2, SEA.level, (z0 + b.z1) / 2);
  const m = new THREE.Mesh(g, wasserMaterial({
    flach: [0.11, 0.50, 0.47], tief: [0.006, 0.075, 0.115], sicht: 0.55, welle: 15, seegang: 0.085,
    grund: 'grundfarbe(p, tiefe)',
    uniforms: { uSea: tint, uKielOrte: kielwasser.orte, uKielKurse: kielwasser.kurse, uRinge: ringe, uWal: leuchten.wo, uWalAntwort: leuchten.antwort, uEis: eis.karte, uEisRahmen: eis.rahmen },
    eigenes: `uniform sampler2D uSea; ${KIELWASSER} ${RINGE} ${LEUCHTEN} ${EIS} ${plans.harzmeer ? UFER : ''}
      vec3 grundfarbe(vec2 p, float tiefe){ vec4 t = texture2D(uSea, mapUv(p)); return mix(vec3(0.62,0.45,0.23), t.rgb/max(t.a,0.01), smoothstep(0.02,0.5,tiefe)); }
      void eigen(vec2 p, vec3 V, float fern, inout vec3 c, inout vec2 hang, inout float schaum, inout float fest){
        vec2 hinein = -V.xz/max(V.y,0.3);
        // Weite: hellere und dunklere Becken, tief unten; die Bodenkarte gibt sie vor.
        vec4 t = texture2D(uSea, mapUv(p + hinein*0.8 + hang*6.0)); c = mix(c, t.rgb/max(t.a,0.01), 0.5);
        c *= 0.64 + 0.60*vnoise(p*0.05 + hinein*0.12 + 20.0);
        // Im Harz eingeschlossene Luftbläschen
        if (uFein > 0.5 && seen(0.16, fern) > 0.0) { vec2 q = (p + hinein*0.55)*0.8; q += 0.8*vec2(vnoise(q*0.7), vnoise(q*0.7+9.0)); vec2 z = floor(q); float r = h21(z+0.7);
          if (r > 0.97 - 0.30*smoothstep(0.45,0.75,vnoise(p*0.16))) { float R = 0.02+0.05*fract(r*37.0), d = length(fract(q)-0.12-0.76*vec2(h21(z+1.3),h21(z+4.1))); c += vec3(0.30,0.55,0.52)*((1.0-smoothstep(R*0.8,R,d))*(0.15+0.7*smoothstep(R*0.5,R,d)))*seen(0.16,fern)*(uDay*0.6+0.1); } }
        ${plans.harzmeer ? `vec2 k = p - vec2(${BUBBLE.x}.0, ${BUBBLE.z}.0);
        // Unter Wasser wölbt sich die Blase als Glaskugel: heller Rand und ein Glanzbogen
        { vec2 u = k + hinein*0.9; float s = length(u)/5.2; if (s < 1.0) { float kante = pow(s, 7.0)*(1.0-smoothstep(0.94,1.0,s)); c = mix(c, vec3(0.12,0.46,0.45), 0.22 + 0.3*s*s) + vec3(0.30,0.48,0.45)*kante*(uDay*0.9+0.25);
            float bogen = (1.0-smoothstep(0.0,0.10,abs(s-0.80)))*smoothstep(0.75,0.97,dot(normalize(u), vec2(-0.6,-0.8))); c += vec3(0.5,0.65,0.62)*bogen*(uDay*0.7+0.12); hang *= 0.6; } }` : ''}
        // Wo der Bach der Stadt ins Meer fällt, quirlt es, und Ringe laufen hinaus.
        { vec2 d = (p - vec2(78.4, 79.6))*vec2(0.6, 1.0); float r = length(d); if (r < 7.0) { float nah = 1.0-smoothstep(1.0, 6.8, r);
            hang += normalize(d+1e-4)*sin(r*3.4 - uWelle*3.0)*0.12*nah*seen(0.5, fern); float blasen = vnoise(p*4.5 - vec2(0.0, uWelle*1.4))*0.6 + vnoise(p*11.0 + uWelle*0.9)*0.4; schaum = max(schaum, (1.0-smoothstep(0.5, 3.4, r))*smoothstep(0.30, 0.75, blasen + 0.35*(1.0-smoothstep(0.4, 1.8, r)))*0.9); } }
        walLicht(p + hinein*0.9 + hang*2.0, c, hang);
        eisfuss(p, hinein, c, schaum);
        furchen(p, c, hang, schaum); kreise(p, hang, schaum);
      }`,
  }));
  m.name = 'harzmeer';
  return m;
}
