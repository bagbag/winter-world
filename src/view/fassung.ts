import * as THREE from 'three';
import { felsKachel, HELL, KANTE, STEIL } from './fels.ts';

/**
 * Fassungen einer Oberfläche: Jeder Schalter steht groß geschrieben als `#define` im Shader, dreis Schlüssel zählt ihn mit.
 * `LEICHT` rechnet Boden, Wasser und Licht je Bildpunkt einfacher, die Werkstoffe (surface.ts) bleiben. `DRINNEN` gilt nur dazu: Die Kamera steht im Zimmer. Dann verwirft die Zimmerhülle keinen Punkt
 * mehr, und Grafikkarten wie Adreno könnten Verdecktes aussortieren, bevor sie es färben (nicht belegt).
 * `HEIL` steht immer an Gelände ohne Schnitte. `STADT` steht an dem ohne Gegenden mit eigenem Boden (`GEGENDEN` in floors.ts) und folgt `LEICHT`: So braucht es
 * bloß in der einfachen Fassung einen eigenen Shader.
 */
export type Schalter = 'leicht' | 'drinnen' | 'heil' | 'stadt';
const name = (s: Schalter): string => s.toUpperCase();
const kennt = new Map<THREE.Material, readonly Schalter[]>();
let an: ReadonlySet<Schalter> = new Set();

function stelle(m: THREE.Material, zustand: ReadonlySet<Schalter>): void {
  const d = (m.defines ??= {}), alle = kennt.get(m)!, soll = alle.filter((s) => s === 'heil' || zustand.has(s === 'stadt' ? 'leicht' : s));
  if (alle.every((s) => soll.includes(s) === name(s) in d)) return;
  // dreis Schlüssel zählt die Reihenfolge mit: Derselbe Zustand muss sie immer gleich legen, sonst entsteht der Shader im Bild noch einmal.
  for (const s of alle) delete d[name(s)];
  for (const s of soll) d[name(s)] = 1;
  m.needsUpdate = true;
}
/** Meldet ein Material mit den Schaltern an, die sein Shader kennt. Es steht sofort richtig. */
export function fassbar<T extends THREE.Material>(m: T, ...schalter: readonly Schalter[]): T {
  kennt.set(m, schalter);
  m.addEventListener('dispose', () => kennt.delete(m));
  stelle(m, an);
  return m;
}
/** Auf welche Schalter `m` hört */
export const schalter = (m: THREE.Material): readonly Schalter[] => kennt.get(m) ?? [];
/** Welche Fassung gilt gerade? */
export const gilt = (s: Schalter): boolean => an.has(s);
/** Stellt alle um. Danach muss jeder Shader fertig sein, sonst wartet das nächste Bild auf ihn (`Engine`). */
export function umstellen(zustand: ReadonlySet<Schalter>): void {
  if (zustand.size === an.size && [...zustand].every((s) => an.has(s))) return;
  an = zustand;
  for (const m of kennt.keys()) stelle(m, an);
}
/** Stellt für die Dauer von `tu` nur die Materialien aus `alle` um. */
export function vorab(alle: Iterable<THREE.Material>, zustand: ReadonlySet<Schalter>, tu: () => void): void {
  const l = [...alle].filter((m) => kennt.has(m));
  for (const m of l) stelle(m, zustand);
  try {
    tu();
  } finally {
    for (const m of l) stelle(m, an);
  }
}
/** Hängt an `m` einer dieser Schalter? */
export const hört = (m: THREE.Material, auf: readonly Schalter[]): boolean => schalter(m).some((s) => auf.includes(s));

const SEITE = 128, FEIN = 4;
let bild: THREE.DataArrayTexture | null = null;
/**
 * Rauschen als Kachel von 128 Zellen: r ist dasselbe wie `vnoise`, g dasselbe 19 Zellen weiter, b und a sind seine Ableitungen. Nahe der Tischmitte liegen
 * Flecken und Verwehungen deshalb in beiden Fassungen an derselben Stelle. Darunter in derselben Textur der Fels, denn dem Gelände bleibt nur ein Platz frei.
 */
export function korn(): THREE.DataArrayTexture {
  if (bild) return bild;
  const n = SEITE * FEIN, data = new Uint8Array(n * n * 8), bruch = (v: number): number => v - Math.floor(v), f = Math.fround;
  // Wie h21 im Shader, mit denselben Rundungen
  const h21 = (x: number, y: number): number => { let a = bruch(f(x * f(123.34))), b = bruch(f(y * f(345.45))); const d = f(f(a * f(a + 34.345)) + f(b * f(b + 34.345))); a = f(a + d), b = f(b + d); return bruch(f(a * b)); };
  const ecke = Float32Array.from({ length: SEITE * SEITE }, (_, i) => h21(((i % SEITE) + SEITE / 2) % SEITE - SEITE / 2, ((Math.floor(i / SEITE) + SEITE / 2) % SEITE) - SEITE / 2));
  const at = (x: number, y: number): number => ecke[(y & (SEITE - 1)) * SEITE + (x & (SEITE - 1))]!;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const wert = (von: number): [number, number, number] => {
      const x = (i + 0.5) / FEIN + von, y = (j + 0.5) / FEIN + von, a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b, u = p * p * (3 - 2 * p), v = q * q * (3 - 2 * q);
      const A = at(a, b), B = at(a + 1, b), C = at(a, b + 1), k = A - B - C + at(a + 1, b + 1);
      return [A + (B - A) * u + (C - A) * v + k * u * v, 6 * p * (1 - p) * (B - A + k * v), 6 * q * (1 - q) * (C - A + k * u)];
    };
    const [r, dx, dy] = wert(0), [g] = wert(19);
    data.set([r * 255 + 0.5, g * 255 + 0.5, (dx / 4 + 0.5) * 255 + 0.5, (dy / 4 + 0.5) * 255 + 0.5], (j * n + i) * 4);
  }
  data.set(felsKachel(n), n * n * 4);
  bild = new THREE.DataArrayTexture(data, n, n, 2);
  bild.format = THREE.RGBAFormat;
  bild.wrapS = bild.wrapT = THREE.RepeatWrapping;
  bild.magFilter = THREE.LinearFilter;
  bild.minFilter = THREE.LinearMipmapLinearFilter;
  bild.generateMipmaps = true;
  bild.needsUpdate = true;
  return bild;
}
/** `w`: Zellen je Bildpunkt. Was feiner wäre, mitteln die Verkleinerungsstufen von selbst weg. */
export const KORN = /* glsl */ `
#ifdef LEICHT
uniform mediump sampler2DArray uKorn;
vec4 korn(vec2 p, float w){ vec4 k = textureLod(uKorn, vec3(p*${(1 / SEITE).toFixed(7)}, 0.0), log2(max(w*${FEIN}.0, 1e-4))); k.ba = k.ba*4.0 - 2.0; return k; }
/** Fels von der Seite, von der man ihn am wenigsten verzerrt sieht: höchstens zwei der drei Richtungen. x kahler, y Helligkeit, \`hang\` Neigung im Raum. \`w\` wie die Schrittweite je Bildpunkt */
vec2 felsAt(vec3 p, vec3 n, float w, out vec3 hang){
  vec3 g = n*n; g *= g; g -= min(g.x, min(g.y, g.z)); g /= max(g.x+g.y+g.z, 1e-4); float lod = log2(max(w*${((SEITE * FEIN) / KANTE).toFixed(1)}, 1e-4)); vec2 s = vec2(0.0); hang = vec3(0.0);
  if (g.x > 0.04) { vec4 k = textureLod(uKorn, vec3(p.zy*${(1 / KANTE).toFixed(6)}, 1.0), lod); s += k.xy*g.x; hang.zy += (k.zw-0.5)*g.x; }
  if (g.y > 0.04) { vec4 k = textureLod(uKorn, vec3(p.xz*${(1 / KANTE).toFixed(6)}+0.37, 1.0), lod); s += k.xy*g.y; hang.xz += (k.zw-0.5)*g.y; }
  if (g.z > 0.04) { vec4 k = textureLod(uKorn, vec3(p.xy*${(1 / KANTE).toFixed(6)}+0.71, 1.0), lod); s += k.xy*g.z; hang.xy += (k.zw-0.5)*g.z; }
  hang *= ${(STEIL * 2).toFixed(1)}; hang -= n*dot(hang, n); return vec2(s.x-0.5, s.y*${HELL.toFixed(1)});
}
#endif
`;
