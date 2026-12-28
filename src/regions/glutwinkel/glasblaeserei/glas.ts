import * as THREE from 'three';
import { paint } from '../../../view/material.ts';
import { PARLOR_WINDOW as F } from '../../../view/parlor.ts';

/**
 * Glas ohne Spiegelbild: Jeder Bildpunkt fragt, was der gespiegelte Blick träfe, und bekommt eine gerechnete Antwort.
 * Unten den Boden samt Lampen aus der Lichtkarte, am Horizont Tannen und Häuser, oben Himmel und das Fenster des Bastelzimmers.
 * Kein zusätzlicher Bilddurchgang, zwei Texturzugriffe, ein Zeichenaufruf für beliebig viele Kugeln.
 *
 * `aMat` bedeutet hier: Schnee = 1 steht draußen (Himmel, Schneehaube), 0 steht drinnen (warmes Gewölbe). Leuchten = Kerze in der Kugel, brennt nachts auch ohne Strom.
 */
/** Mitte des Zimmerfensters und seine halbe Größe */
export const zimmerfenster = { mitte: { value: new THREE.Vector3(F.x, F.y, F.z) }, halb: { value: new THREE.Vector2(F.w, F.h) } };

/** Glutloch der Bläserei in Tischkoordinaten. Es spiegelt sich in allem Glas, das dort im Raum steht. */
export const glutloch = { value: new THREE.Vector3() };

const RAUM = /* glsl */ `
uniform vec3 uFenster, uGlut; uniform vec2 uFensterHalb;
vec3 glasRaum(vec3 p, vec3 r, float aussen){
  // Im Raum zählt nur der Ofen: Die Lichtkarte kennt bloß Lampen der Straße.
  vec3 zurGlut = uGlut - p; float weg2 = dot(zurGlut, zurGlut);
  vec3 schein = vec3(1.0,0.40,0.12) * 2.2 / (weg2 + 3.0), nah = mix(lightAt(p.xz), schein, roomIn);
  float weich = fwidth(r.y) + 0.015, fein = 1.0 - smoothstep(0.10, 0.35, length(fwidth(r)));
  vec3 himmel = mix(vec3(0.016,0.024,0.055), mix(vec3(0.74,0.82,0.94), vec3(0.24,0.40,0.70), smoothstep(0.0,0.85,r.y)), uDay);
  himmel += nah * 0.30 * exp(-max(r.y,0.0)*3.5) + vec3(0.05,0.40,0.26) * uAurora * max(r.y,0.0);
  // Vierundzwanzig Nachbarn am Horizont, je nach Standort etwas verschoben
  float az = atan(r.x, r.z) * 3.8197186 + dot(p.xz, vec2(0.31,0.17));
  float id = mod(floor(az), 24.0), f = abs(fract(az) - 0.5), k = h21(vec2(id, 7.0));
  float haus = step(0.62, k);
  float dach = mix((0.16 + 0.42*k) * (1.0 - 2.0*f), 0.17 + 0.22*max(0.0, 0.42 - f), haus);
  vec3 wand = mix(vec3(0.045,0.085,0.07), vec3(0.24,0.12,0.075), haus) * (0.25 + uDay) + nah * 0.05;
  float licht = haus * step(abs(f - 0.17), 0.075) * step(abs(r.y - 0.10), 0.035) * uNight;
  wand += vec3(1.5,0.85,0.35) * licht;
  vec3 oben = mix(himmel, wand, smoothstep(0.0, weich, dach - r.y) * mix(0.55, 1.0, fein));
  vec3 gewoelbe = vec3(0.16,0.085,0.05) * (0.35 + 0.5*uDay) + nah * vec3(0.50,0.38,0.29) * (0.30 + 0.70*exp(-abs(r.y)*2.2));
  // Drinnen steht der Betrachter immer vor der offenen Front, also spiegelt sie sich in seiner Richtung.
  vec2 zu = normalize(cameraPosition.xz - p.xz), rh = normalize(r.xz + 1e-4);
  float bogen = length(vec2(acos(clamp(dot(zu, rh), -1.0, 1.0)) * 1.25, max(r.y - 0.02, 0.0) * 1.5));
  gewoelbe += (himmel*0.9 + 0.10*vec3(0.55,0.68,1.0)) * (1.0 - smoothstep(0.62, 0.62 + 2.0*weich, bogen)) * smoothstep(-0.02, 0.03, r.y);
  oben = mix(gewoelbe, oben, aussen);
  // Boden: wo der Blick auftrifft, liegt das Licht der Lampen
  float h = clamp(p.y - groundAt(p.xz), 0.3, 12.0);
  vec2 hin = p.xz + r.xz * min(h / max(-r.y, 0.03), 26.0);
  vec3 boden = mix(vec3(0.22,0.11,0.07), vec3(0.70,0.77,0.88), aussen) * (vec3(0.018,0.025,0.05) + 0.62*uDay*mix(0.35,1.0,aussen) + 1.15*mix(lightAt(hin), vec3(1.0,0.40,0.12) * 2.6 / (dot(hin-uGlut.xz, hin-uGlut.xz) + 1.6), roomIn));
  // Genau darunter liegt der eigene Schatten.
  boden *= mix(0.38, 1.0, smoothstep(0.0, 0.55, 1.0 + r.y));
  vec3 c = mix(oben, boden, smoothstep(0.0, mix(0.22, weich, aussen), -r.y));
  // Das Glutloch selbst, ein kleiner heller Kreis mit rotem Hof
  float naehe = dot(r, zurGlut * inversesqrt(weg2 + 1e-3)), kreis = 1.0 - 0.16/(weg2 + 0.4);
  c += roomIn * (vec3(2.6,1.25,0.40) * smoothstep(kreis - weich*0.25, kreis + 0.012, naehe) + vec3(0.55,0.13,0.02) * pow(max(naehe, 0.0), 14.0));
  // Das Fenster, durch das der Winter ins Bastelzimmer schaut
  vec2 q = (p.xy + r.xy * ((uFenster.z - p.z) / min(r.z, -0.02)) - uFenster.xy) / uFensterHalb;
  vec2 a = abs(q);
  float scheibe = step(r.z, -0.05) * step(max(a.x,a.y), 1.0) * step(0.09, min(a.x,a.y));
  return c + scheibe * mix(0.35, 1.0, aussen) * vec3(0.62,0.80,1.15) * (0.55 + 0.5*uDay);
}`;
const BLICK = /* glsl */ `
  vec3 gv = normalize(vWp - cameraPosition), gr = reflect(gv, wn);
  float rand = pow(clamp(1.0 + dot(gv, wn), 0.0, 1.0), 3.0);
  vec3 bild = glasRaum(vWp, gr, clamp(vAux.x, 0.0, 1.0));`;

function mitWerten(m: THREE.MeshStandardMaterial, u: Record<string, THREE.IUniform>): THREE.MeshStandardMaterial {
  const vorher = m.onBeforeCompile;
  m.onBeforeCompile = (s, gl) => {
    vorher.call(m, s, gl);
    Object.assign(s.uniforms, { uFenster: zimmerfenster.mitte, uFensterHalb: zimmerfenster.halb, uGlut: glutloch }, u);
  };
  return m;
}

/** Versilberte Kugel: undurchsichtig, farbiger Spiegel. Eine Fassung für die ganze Welt. */
export const glasSilber = mitWerten(
  paint({
    snow: false, roughness: 0.16, head: RAUM,
    frag: /* glsl */ `{${BLICK}
    float haube = smoothstep(0.80, 0.90, wn.y + 0.10*(vnoise(vWp.xz*7.0)-0.5)) * step(0.5, vAux.x) * smoothstep(0.15, 0.4, uCover);
    vec3 ton = diffuseColor.rgb;
    totalEmissiveRadiance += bild * mix(ton*1.35, vec3(1.0), 0.03 + 0.45*rand) * (1.0 - haube);
    totalEmissiveRadiance += (ton + vec3(0.10,0.05,0.015)) * vAux.y * uNight * mix(0.35, 1.0, smoothstep(0.6, -0.8, wn.y)) * (1.0 - 0.6*rand);
    diffuseColor.rgb = mix(ton * 0.20, vec3(0.80,0.86,0.95), haube); }`,
  }),
  {},
);

/** Klares Glas. `hitze` 1 frisch aus dem Ofen (gelb), 0,5 rot, 0 kalt und durchsichtig. */
export function glasKlar(hitze: THREE.IUniform<number> = { value: 0 }): THREE.MeshStandardMaterial {
  const m = paint({
    snow: false, roughness: 0.1,
    head: `${RAUM}\nuniform float uHitze;`,
    frag: /* glsl */ `{${BLICK}
    // Die Wand kühlt am Rand und unten zuerst.
    float e = clamp(uHitze * (0.80 + 0.28*(1.0 - rand) + 0.16*wn.y) - 0.04, 0.0, 1.0);
    vec3 glut = mix(mix(vec3(0.55,0.02,0.004), vec3(1.0,0.20,0.03), smoothstep(0.1,0.55,e)), vec3(1.0,0.66,0.22), smoothstep(0.6,1.0,e));
    float warm = smoothstep(0.02, 0.4, e);
    totalEmissiveRadiance += bild * mix(diffuseColor.rgb, vec3(1.0), 0.45) * (1.0 - 0.8*warm) * 1.25 + glut * e * (2.0 - 0.8*rand);
    diffuseColor.rgb = mix(diffuseColor.rgb * 0.5, vec3(0.1,0.02,0.01), warm);
    diffuseColor.a = mix(clamp(0.13 + 0.75*rand + 0.35*smoothstep(0.35, 0.9, max(bild.r, bild.b)), 0.0, 0.92), 0.97, warm); }`,
  });
  m.transparent = true;
  return mitWerten(m, { uHitze: hitze });
}
