/** Tunnel als Daten: Verlauf, Münder, Lichtraum. Daraus entstehen der Schnitt ins Gelände, das Licht im Berg und (in tunnel.ts) die Röhren selbst. Ohne three, damit Kamera und Prüfungen sie lesen können. */
import { pose, type Path } from '../../core/path.ts';
import { heightAt, portals, railMain, tunnels } from '../../world/layout.ts';
import { inSpan, regionAt, ring, ringSpans } from '../../world/table/index.ts';
import { built } from '../../world/terrain.ts';

/** Ein Ende der Röhre; dx/dz zeigt aus dem Berg heraus, y ist die Höhe des Gleises. */
export type Mund = { readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dz: number };
/** Lampe an der Tunnelwand, abwechselnd links und rechts; ry folgt dem Gleis */
export type Lampe = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number };
export type Roehre = { readonly art: 'stadt' | 'gips' | 'stollen'; readonly path: Path; readonly von: number; readonly bis: number; /** liegt unter dem Gelände; der am Salzstollen steckt in einem Modell */ readonly unten: boolean; readonly mund: readonly [Mund, Mund]; readonly lampen: readonly Lampe[] };

/** Querschnitt innen: halbe Breite, Kämpfer, Scheitel. Die Öffnung im Portal ist überall etwas enger und verdeckt den Schnitt. */
export const WEIT = 1.8, KAEMPFER = 2.1, SCHEITEL = 3.9;
/** Höhe des Gewölbes `u` neben der Gleismitte */
const gewoelbe = (u: number): number => KAEMPFER + (SCHEITEL - KAEMPFER) * Math.sqrt(Math.max(0, 1 - (u / WEIT) ** 2));
/** So weit reicht der Schnitt vom Mund in den Berg und davor; dazwischen springt das Höhenraster vom Gleis auf den Fels. */
const HINEIN = 1.3, DAVOR = 0.95, SOHLE = 0.05;

/** Läuft der Ring hier unter der Erde? Den Tunnel am Salzstollen bringt dessen Areal mit, dort liegt kein Berg im Gelände. */
export const buried = (x: number, z: number): boolean => {
  const s = inSpan(x, z), mid = s && (s.x0 + s.x1) / 2;
  return s?.kind === 'tunnel' && heightAt(mid!, s.z) > ring.at(ring.nearest(mid!, s.z).s, pose()).y + 4;
};
const mund = (path: Path, s: number, aus: 1 | -1): Mund => { const o = path.at(s, pose()); return { x: o.x, y: o.y, z: o.z, dx: o.dx * aus, dz: o.dz * aus }; };
const ABSTAND = 9;
const lampen = (path: Path, von: number, bis: number): Lampe[] => {
  const n = Math.max(1, Math.round((bis - von) / ABSTAND) - 1);
  return Array.from({ length: n }, (_, i) => { const quer = (i % 2 ? 1 : -1) * (WEIT - 0.12), o = path.at(von + ((bis - von) * (i + 1)) / (n + 1), pose()); return { x: o.x - o.dz * quer, y: o.y + 2.5, z: o.z + o.dx * quer, ry: Math.atan2(o.dx, o.dz) }; });
};
/** Die vier Lampen, die der Salzstollen in seinem Tunnel aufhängt; alle an der Rückwand. */
const stollenLampen = (x: number, z: number, y: number): Lampe[] => [-9, -3, 3, 9].map((d) => ({ x: x + d, y: y + 3.1, z: z - 1.4, ry: Math.PI / 2 }));
const ringRoehren = ringSpans.filter((s) => s.kind === 'tunnel' && built.has(regionAt((s.x0 + s.x1) / 2, s.z))).map((s): Roehre => {
  const [von, bis] = [ring.nearest(s.x0, s.z).s, ring.nearest(s.x1, s.z).s].sort((a, b) => a - b) as [number, number], unten = buried((s.x0 + s.x1) / 2, s.z);
  return { art: unten ? 'gips' : 'stollen', path: ring, von, bis, unten, lampen: unten ? lampen(ring, von, bis) : stollenLampen((s.x0 + s.x1) / 2, s.z, ring.at((von + bis) / 2, pose()).y), mund: [mund(ring, von, -1), mund(ring, bis, 1)] };
});
export const roehren: readonly Roehre[] = [
  ...tunnels.map(([von, bis]): Roehre => ({ art: 'stadt', path: railMain, von, bis, unten: true, lampen: lampen(railMain, von, bis), mund: [mund(railMain, von, -1), mund(railMain, bis, 1)] })),
  ...ringRoehren,
];
if (portals.length !== 2 * tunnels.length) throw new Error('Jeder Stadttunnel braucht zwei Portale');

const schnitte = roehren.filter((r) => r.unten).flatMap((r) => r.mund);
/** Ist das Gelände hier weggeschnitten? Dieselbe Bedingung wie in `tunnelCut`. */
export const ausgespart = (x: number, y: number, z: number): boolean => schnitte.some((m) => {
  const v = (x - m.x) * m.dx + (z - m.z) * m.dz, u = Math.abs((x - m.x) * m.dz - (z - m.z) * m.dx);
  return v > -HINEIN && v < DAVOR && u < WEIT && y > m.y + SOHLE && y < m.y + gewoelbe(u);
});
const f = (v: number): string => v.toFixed(3);
/** Bedingung im Bodenshader, wie `edgeCut`: öffnet den Berg im Bogen der Portale. */
export const tunnelCut = (): string => schnitte.map((m) => `{ vec2 q = vWp.xz-vec2(${f(m.x)},${f(m.z)}); float v = dot(q,vec2(${f(m.dx)},${f(m.dz)})), u = dot(q,vec2(${f(m.dz)},${f(-m.dx)}))/${f(WEIT)}, h = vWp.y-${f(m.y)};
  if (v>${f(-HINEIN)}&&v<${f(DAVOR)}&&abs(u)<1.0&&h>${f(SOHLE)}&&h<${f(KAEMPFER)}+${f(SCHEITEL - KAEMPFER)}*sqrt(1.0-u*u)) discard; }`).join('\n');

/* --------------------------------------------------------------- Licht im Berg */
const ZUEGE = 3;
/** Je Zug zwei Punkte zu vier Zahlen: Spitze (x, y, z, Stärke) und Schluss (x, y, z, 0) */
export const zugLicht = { value: new Float32Array(ZUEGE * 8) };
const kasten = roehren.map((r) => {
  const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity }, o = pose();
  for (let s = r.von; s <= r.bis; s += 1) {
    r.path.at(s, o);
    b.x0 = Math.min(b.x0, o.x), b.x1 = Math.max(b.x1, o.x), b.z0 = Math.min(b.z0, o.z), b.z1 = Math.max(b.z1, o.z), b.y0 = Math.min(b.y0, o.y), b.y1 = Math.max(b.y1, o.y);
  }
  return { r, b };
});
const alleLampen = roehren.flatMap((r) => r.lampen);
/** `tunnelTief`: 0 im Freien, 1 tief im Berg. `tunnelLicht`: was Lampen und Züge dort auf Wand, Gleis und Wagen werfen. Am Salzstollen endet der Berg an der Trennwand zur Kammer. */
export const TUNNEL_GLSL = /* glsl */ `
uniform vec4 uZug[${ZUEGE * 2}];
const vec3 LAMPE[${alleLampen.length}] = vec3[${alleLampen.length}](${alleLampen.map((l) => `vec3(${f(l.x)},${f(l.y)},${f(l.z)})`).join(',')});
float tunnelTief(vec3 p, float above){
  ${kasten.map(({ r, b }) => `if (p.x>${f(b.x0 - 2)}&&p.x<${f(b.x1 + 2)}&&p.z>${f(b.z0 - 2)}&&p.z<${f(b.z1 + (r.unten ? 2 : 1.25))}&&p.y>${f(b.y0 - 0.3)}&&p.y<${f(b.y1 + SCHEITEL + 0.3)}${r.unten ? '&&above<-1.5' : ''})
    return smoothstep(0.0, ${r.unten ? '9.0' : '11.0'}, min(${r.mund.map((m) => `-dot(p.xz-vec2(${f(m.x)},${f(m.z)}),vec2(${f(m.dx)},${f(m.dz)}))`).join(', ')}));`).join('\n  ')}
  return 0.0;
}
vec3 tunnelLicht(vec3 p, vec3 n){
  vec3 sum = vec3(0.0);
  for (int i=0;i<${alleLampen.length};i++) { vec3 d = LAMPE[i]-p; float r2 = dot(d,d); if (r2 < 49.0) sum += vec3(1.0,0.70,0.40)*1.1*exp(-r2*0.10)*(0.45+0.55*max(dot(n,d)/sqrt(r2+0.05),0.0)); }
  for (int i=0;i<${ZUEGE};i++) {
    vec4 a = uZug[i*2]; if (a.w <= 0.0) continue;
    vec3 b = uZug[i*2+1].xyz, e = b-a.xyz, q = p-a.xyz; float l = length(e), t = dot(q,e)/(l*l);
    // Fensterreihe entlang der Wagen; der Zug selbst bekommt davon nichts ab
    vec3 d = a.xyz+e*clamp(t,0.0,1.0)-p; float r = length(d);
    sum += vec3(1.0,0.72,0.42)*0.75*smoothstep(0.9,1.5,r)*exp(-max(r-0.9,0.0)*0.85)*(0.35+0.65*max(dot(n,d/max(r,0.01)),0.0))*a.w;
    // Scheinwerfer vor der Spitze
    float vor = -t*l; if (vor > 0.0) { float quer = length(q+e/l*vor); sum += vec3(1.0,0.90,0.70)*1.5*smoothstep(0.0,1.5,vor)*exp(-vor*0.11)*smoothstep(1.4+vor*0.32, 0.3, quer)*(0.55+0.45*max(dot(n,e/l),0.0))*a.w; }
  }
  return sum;
}`;
const spitze = { ...pose(), dy: 0 }, schluss = { ...pose(), dy: 0 };
let belegt = 0;
export function zuegeLeer(): void {
  belegt = 0;
  zugLicht.value.fill(0);
}
/** Meldet einen Zug an, der in einer Röhre steckt. `at` gibt die Lage auf dem Gleis, gemessen von der Spitze nach hinten. */
export function zugImBerg(len: number, at: (d: number, out: typeof spitze) => void): void {
  if (belegt === ZUEGE) return;
  at(0, spitze), at(len, schluss);
  const nah = kasten.some(({ b }) => [spitze, schluss].some((o) => o.x > b.x0 - 8 && o.x < b.x1 + 8 && o.z > b.z0 - 8 && o.z < b.z1 + 8));
  if (!nah) return;
  zugLicht.value.set([spitze.x, spitze.y + 1.5, spitze.z, 1, schluss.x, schluss.y + 1.5, schluss.z, 0], belegt * 8);
  belegt++;
}
