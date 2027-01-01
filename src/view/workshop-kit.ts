import * as THREE from 'three';
import { SHADE_GLSL, SHADE_U, type ShadeRoom } from '../regions/stadt/werkstatt/schatten.ts';
import { FLOOR } from '../sim/workshop.ts';
import { ordnen, sammelnetz } from './fein.ts';
import { Geo, bake } from './geo.ts';
import { ablegenAlle, dazu, färbe, packen } from './kopie.ts';
import { paint } from './material.ts';
import type { Stuff } from './surface.ts';

/* ------------------------------------------------------------------ Räume */

export type Room = {
  id: string; floor: number; x0: number; x1: number; wall: number; trim: number; ground: number;
  /** Lampenlicht und Grundton der Schatten */
  light: number; shade: number; power: number;
  lamps: readonly [readonly [number, number, number], readonly [number, number, number]];
  /** Werkstoffe von Wand und Boden */
  stuff: readonly [wall: Stuff, ground: Stuff];
  /** Dritte sichtbare Quelle neben den Hängelampen. `dims` heißt: Sie geht nachts mit den Lampen aus. */
  own?: { at: readonly [number, number, number]; color: number; power: number; dims?: true; fire?: true };
};
const TOP = [-0.25, 4.75, 9.75, 14.6];
/** Jeder Raum hat eigene Wandfarbe und eigenes Licht. Reihenfolge = Nummer im Shader. */
export const ROOMS: Room[] = [
  { id: 'kessel', floor: 0, x0: -114, x1: -101, wall: 0x8a4a3a, trim: 0x5c3027, ground: 0x6a5a52, light: 0xffb27a, shade: 0x70483c, power: 0.9, lamps: [[-103.6, 3.9, 70.6], [-111, 3.9, 70]], stuff: ['mauer', 'stein'], own: { at: [-105.9, 1.2, 70.7], color: 0xff8a3c, power: 1.5, fire: true } },
  { id: 'schacht0', floor: 0, x0: -101, x1: -98, wall: 0x4d5a6b, trim: 0x39434f, ground: 0x59636e, light: 0xffe2b0, shade: 0x55657c, power: 0.8, lamps: [[-99.5, 4.2, 70.5], [-99.5, 1.5, 72]], stuff: ['mauer', 'stein'] },
  { id: 'schleife', floor: 0, x0: -98, x1: -86.6, wall: 0x9a4668, trim: 0x742f4c, ground: 0x8a5a4a, light: 0xffd9c8, shade: 0x80566f, power: 1.12, lamps: [[-94.5, 4, 70.4], [-89.4, 4, 70.4]], stuff: ['putz', 'bretter'] },
  { id: 'packen', floor: 0, x0: -86.6, x1: -79.2, wall: 0x3f6fa3, trim: 0x2c5078, ground: 0x7a6450, light: 0xfff0d2, shade: 0x4a6690, power: 1, lamps: [[-85.2, 4, 71], [-80.8, 4, 71]], stuff: ['putz', 'bretter'] },
  { id: 'test', floor: 0, x0: -79.2, x1: -64, wall: 0xe0b64a, trim: 0xb07f2a, ground: 0x6f9a6a, light: 0xfff2d0, shade: 0x8a7a4a, power: 1, lamps: [[-75.4, 4, 71.4], [-69.8, 4, 71.4]], stuff: ['putz', 'bretter'] },
  { id: 'getriebe', floor: 1, x0: -114, x1: -101, wall: 0x4a827c, trim: 0x2f5a57, ground: 0x5f5a4e, light: 0xffdca0, shade: 0x4a7478, power: 1.1, lamps: [[-111, 4, 70.4], [-104.6, 4, 70.4]], stuff: ['latten', 'bretter'], own: { at: [-101.8, 1.1, 72.9], color: 0xffb765, power: 0.45 } },
  { id: 'schacht1', floor: 1, x0: -101, x1: -98, wall: 0x4d5a6b, trim: 0x39434f, ground: 0x59636e, light: 0xffe2b0, shade: 0x55657c, power: 0.8, lamps: [[-99.5, 4.2, 70.5], [-99.5, 1.5, 72]], stuff: ['mauer', 'stein'] },
  { id: 'schlaf', floor: 1, x0: -98, x1: -84.6, wall: 0x43548c, trim: 0x2f3b68, ground: 0x6b5a5e, light: 0xffd6a0, shade: 0x51629c, power: 0.8, lamps: [[-95.2, 3.9, 70.2], [-88.6, 3.9, 70.2]], stuff: ['putz', 'bretter'], own: { at: [-90.6, 3.6, 70.3], color: 0xbfd0ff, power: 0.48 } },
  { id: 'kakao', floor: 1, x0: -84.6, x1: -76.2, wall: 0xc9764a, trim: 0x8f4a2c, ground: 0x9a6a48, light: 0xffc98c, shade: 0x8a5640, power: 1.05, lamps: [[-82, 3.6, 71.4], [-78, 2.4, 69.6]], stuff: ['putz', 'bretter'], own: { at: [-78.4, 0.55, 68.1], color: 0xff8a3c, power: 0.85, fire: true } },
  { id: 'murmel', floor: 1, x0: -76.2, x1: -64, wall: 0x7a5fa6, trim: 0x574180, ground: 0x7a6a7a, light: 0xffe9f2, shade: 0x6f5e9a, power: 1.1, lamps: [[-73.4, 4, 70.6], [-68.6, 4, 71]], stuff: ['putz', 'bretter'] },
  { id: 'holz', floor: 2, x0: -114, x1: -98, wall: 0xc99a56, trim: 0x8f6632, ground: 0x94703f, light: 0xffe0a6, shade: 0x7d6440, power: 1.1, lamps: [[-110, 4.1, 70.2], [-102.2, 4.1, 70.2]], stuff: ['latten', 'bretter'] },
  { id: 'nähen', floor: 2, x0: -98, x1: -83.5, wall: 0xdc93a4, trim: 0xa85c72, ground: 0x9a7468, light: 0xffe6de, shade: 0x94687a, power: 1, lamps: [[-94.2, 4, 70.6], [-87.4, 4, 70.6]], stuff: ['putz', 'bretter'], own: { at: [-93.5, 1.95, 70.9], color: 0xffe2b0, power: 0.4, dims: true } },
  { id: 'malen', floor: 2, x0: -83.5, x1: -64, wall: 0xb9dcd6, trim: 0x6fa39c, ground: 0xa9a496, light: 0xf6fbff, shade: 0x6f959a, power: 1, lamps: [[-79.2, 4.1, 71], [-71.4, 4.1, 71]], stuff: ['putz', 'bretter'] },
  { id: 'lager', floor: 3, x0: -98, x1: -86.6, wall: 0x6f8f56, trim: 0x4c683a, ground: 0x94704c, light: 0xfff0d2, shade: 0x64784e, power: 1.12, lamps: [[-95, 3.9, 70.4], [-89.6, 3.9, 70.4]], stuff: ['latten', 'bretter'] },
  { id: 'plan', floor: 3, x0: -86.6, x1: -76, wall: 0x57799a, trim: 0x3b566f, ground: 0x84705a, light: 0xffeccb, shade: 0x56759a, power: 1.12, lamps: [[-83.4, 3.9, 71], [-78.6, 3.9, 71]], stuff: ['putz', 'bretter'], own: { at: [-79.1, 1.75, 73], color: 0xffdf9e, power: 0.5, dims: true } },
  { id: 'post', floor: 3, x0: -76, x1: -64, wall: 0xc2473e, trim: 0x8c2d29, ground: 0x8a6244, light: 0xffe6b8, shade: 0x8a4a40, power: 1, lamps: [[-73.2, 3.9, 71.2], [-68.4, 3.9, 71.2]], stuff: ['putz', 'bretter'], own: { at: [-75, 1.75, 73.1], color: 0xffcf88, power: 0.7 } },
];
export const roomTop = (r: Room): number => (r.id === 'holz' ? 10 : TOP[r.floor]!);
export const roomNo = (id: string): number => ROOMS.findIndex((r) => r.id === id);

const N = ROOMS.length;
const v4 = (f: (r: Room) => [number, number, number, number]) => ROOMS.map((r) => new THREE.Vector4(...f(r)));
/** Helligkeit je Raum, 0…1; nachts wird es im Schlafsaal dunkel. */
export const roomLevel = { value: ROOMS.map(() => 1) };
const F = {
  fBox: { value: v4((r) => [r.x0, r.x1, FLOOR[r.floor]!, roomTop(r)]) },
  fLa: { value: v4((r) => [r.lamps[0][0], r.lamps[0][1] + FLOOR[r.floor]!, r.lamps[0][2], r.power]) },
  fLb: { value: v4((r) => [r.lamps[1][0], r.lamps[1][1] + FLOOR[r.floor]!, r.lamps[1][2], r.power]) },
  fCol: { value: ROOMS.map((r) => new THREE.Color(r.light)) },
  fAmb: { value: ROOMS.map((r) => new THREE.Color(r.shade)) },
  /** Dritte Quelle: Ort und Stärke, die `roomOwn` je Bild nachführt */
  fLo: { value: v4((r) => (r.own ? [r.own.at[0], r.own.at[1] + FLOOR[r.floor]!, r.own.at[2], r.own.power] : [0, 0, 0, 0])) },
  fCo: { value: ROOMS.map((r) => new THREE.Color(r.own?.color ?? 0)) },
  fLevel: roomLevel,
  ...SHADE_U,
};
/** Dritte Quellen nach `roomLevel` und Weltzeit: Lampen folgen dem Raum, Feuer flackert. */
export function roomOwn(time: number): void {
  ROOMS.forEach(({ own }, i) => {
    if (own) F.fLo.value[i]!.w = own.power * (own.dims ? roomLevel.value[i]! : own.fire ? 1 + 0.09 * Math.sin(time * 7.3 + i) * Math.sin(time * 3.1) + 0.05 * Math.sin(time * 12.7 + i) : 1);
  });
}
/** Räume und Quellen für das Schattenfeld */
export const shadeRooms = (): ShadeRoom[] => ROOMS.map((r) => {
  const y = FLOOR[r.floor]!, up = (p: readonly [number, number, number]) => [p[0], p[1] + y, p[2]] as const;
  return { x0: r.x0, x1: r.x1, y0: y, y1: roomTop(r), lights: [up(r.lamps[0]), up(r.lamps[1]), r.own ? up(r.own.at) : null] };
});

/** Tauscht eine Stelle im Shader und meldet, wenn es sie nicht mehr gibt. */
function swap(glsl: string, from: string, to: string): string {
  if (!glsl.includes(from)) throw new Error(`matFactory: „${from}“ fehlt im Shader, siehe paint in material.ts`);
  return glsl.replace(from, to);
}
/** Wie matStatic/matMoving, aber in der Fabrik leuchten die Lampen des jeweiligen Raums. aMat.x ist drinnen Glanz, aMat.z = 7 heißt Glühlampe. */
const factory = (): THREE.MeshStandardMaterial => {
  const m = paint({
    snow: false, roughness: 0.6,
    head: /* glsl */ `
      uniform vec4 fBox[${N}], fLa[${N}], fLb[${N}], fLo[${N}]; uniform vec3 fCol[${N}], fAmb[${N}], fCo[${N}]; uniform float fLevel[${N}];
      ${SHADE_GLSL}
      int facRoom(vec3 p){
        if (p.z < 64.7 || p.z > 75.3) return -1;
        for (int i=0;i<${N};i++) if (p.x>=fBox[i].x && p.x<fBox[i].y && p.y>fBox[i].z-0.36 && p.y<fBox[i].w+0.42) return i;
        return -1;
      }
      vec3 facOne(vec4 l, vec3 col, vec3 p, vec3 n){
        vec3 d = l.xyz - p; float k = dot(d,d); d /= sqrt(k);
        return col * l.w * (0.24 + 0.76*max(dot(n,d),0.0)) * 5.6 / (4.2 + k);
      }
      vec3 facLight(vec3 wp, vec3 n){
        vec3 p = wp + n*0.14; int i = facRoom(p);
        if (i < 0) return lampLight(wp, n);
        vec4 b = fBox[i]; float lv = fLevel[i];
        float ao = (1.0-0.42*exp(-max(p.y-b.z,0.0)*1.7)*(1.0-max(n.y,0.0)*0.55)) * (1.0-0.38*exp(-max(b.w-p.y,0.0)*1.1)) * (1.0-0.30*exp(-max(p.z-65.0,0.0)*0.9)) * (1.0-0.26*exp(-min(p.x-b.x,b.y-p.x)*1.5));
        vec3 amb = fAmb[i] * (0.52 + 0.20*n.y + 0.18*n.z) * mix(0.62,1.0,lv);
        // Das Feld kennt die Möbel, die Formel nur den leeren Raum: Sie trägt danach noch den großen Verlauf.
        vec4 f = shadeAt(p, n); vec3 s = mix(vec3(0.14), vec3(1.0), f.rgb);
        ao = mix(ao, sqrt(ao)*f.a*1.06, fReady);
        // Von draußen kommt am Tag viel Licht ins Auge; die unteren Etagen halten sonst nicht mit.
        float day = 0.22 + 0.34*(1.0-smoothstep(0.5, 6.0, b.z));
        return (amb + (facOne(fLa[i],fCol[i],p,n)*s.r + facOne(fLb[i],fCol[i],p,n)*s.g) * lv + facOne(fLo[i],fCo[i],p,n)*s.b) * ao * (1.0 + day*uDay) * 1.16;
      }
      vec3 facMist(vec3 c, vec3 wp, vec3 cam){ return facRoom(wp) < 0 ? applyMist(c, wp, cam) : c; }
      #define applyMist facMist
    `,
    frag: /* glsl */ `if (vAux.z > 6.5) { int ri = facRoom(vWp); if (ri >= 0) diffuseColor.rgb *= mix(0.05, 1.0, fLevel[ri]); }`,
  });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    Object.assign(s.uniforms, F);
    // Der Grundbaustein kennt nur InstancedMesh; hier kommt die Lage aus BatchedMesh dazu.
    s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      #ifdef USE_BATCHING
        vWp = (modelMatrix * batchingMatrix * vec4(transformed,1.0)).xyz;
      #endif`);
    // Mit der Normale samt Relief, sonst blieben Maserung und Fugen im Lampenlicht flach
    s.fragmentShader = swap(s.fragmentShader, 'lampLight(vWp, wn)', 'facLight(vWp, inverseTransformDirection(normal, viewMatrix))');
    s.fragmentShader = swap(s.fragmentShader, '#include <lights_fragment_end>', `#include <lights_fragment_end>
      { int ri = facRoom(vWp); if (ri >= 0) {
        // Sonne und Himmel reichen nicht in den Berg
        reflectedLight.directDiffuse *= 0.10; reflectedLight.indirectDiffuse *= 0.22; reflectedLight.directSpecular *= 0.1; reflectedLight.indirectSpecular *= 0.2;
        vec3 v = normalize(cameraPosition - vWp); vec3 rn = inverseTransformDirection(normal, viewMatrix), f = shadeAt(vWp, rn).rgb; float shine = max(vAux.x, gloss), e = mix(14.0, 60.0, shine);
        vec3 ha = normalize(normalize(fLa[ri].xyz - vWp) + v), hb = normalize(normalize(fLb[ri].xyz - vWp) + v), ho = normalize(normalize(fLo[ri].xyz - vWp) + v);
        totalEmissiveRadiance += shine * 0.55 * (fCol[ri] * fLevel[ri] * (f.r*pow(max(dot(rn,ha),0.0),e) + f.g*pow(max(dot(rn,hb),0.0),e)) + fCo[ri] * fLo[ri].w * f.b * pow(max(dot(rn,ho),0.0),e));
      } }`);
  };
  const key = m.customProgramCacheKey;
  m.customProgramCacheKey = () => `fabrik${key.call(m)}`;
  return m;
};
/** Festes und die Puppen, je Art von Netz ein Material wie `matMoving` */
export const matFactory = factory(), matPuppen = factory();

/* ---------------------------------------------------------- Bewegte Teile */

export type Shape = (g: Geo) => void;
/**
 * Puppenbühne: Alle beweglichen Teile liegen in einem einzigen BatchedMesh. Jedes Bild stellt sie mit `put` neu auf,
 * so kostet der ganze Fuhrpark einen Zeichenaufruf.
 */
export class Puppets {
  readonly mesh: THREE.BatchedMesh;
  private ids = new Map<string, number>();
  private n = 0;
  private shown = 0;
  private readonly white = new THREE.Color(1, 1, 1);

  constructor(shapes: Record<string, Shape>, max: number, shadow: boolean) {
    const geos = Object.entries(shapes).map(([k, fn]) => {
      const g = new Geo();
      g.snow = 0.25;
      fn(g);
      const { parts, folge } = ordnen(g.parts);
      return [k, packen(bake(parts)), folge] as const;
    });
    this.mesh = new THREE.BatchedMesh(max, geos.reduce((n, [, g]) => n + g.getAttribute('position').count, 0), 0, matPuppen);
    for (const [k, g] of geos) this.ids.set(k, dazu(this.mesh, g));
    ablegenAlle(this.mesh, geos.length);
    const first = this.ids.values().next().value!;
    for (let i = 0; i < max; i++) {
      this.mesh.addInstance(first);
      this.mesh.setVisibleAt(i, false);
      this.mesh.setColorAt(i, this.white);
    }
    sammelnetz(this.mesh, geos.map(([, , f]) => f));
    this.mesh.castShadow = shadow;
  }
  begin(): void {
    this.n = 0;
  }
  put(name: string, m: THREE.Matrix4, color?: THREE.Color): void {
    const id = this.ids.get(name);
    if (id === undefined) throw new Error(`Teil fehlt: ${name}`);
    const i = this.n;
    if (i >= this.mesh.maxInstanceCount) return;
    this.n++;
    this.mesh.setGeometryIdAt(i, id);
    this.mesh.setMatrixAt(i, m);
    färbe(this.mesh, i, color ?? this.white);
    if (i >= this.shown) this.mesh.setVisibleAt(i, true);
  }
  end(): void {
    for (let i = this.n; i < this.shown; i++) this.mesh.setVisibleAt(i, false);
    this.shown = this.n;
  }
  get used(): number {
    return this.n;
  }
}

const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
/** Lage aus Ort, Drehung und Größe; der Rückgabewert gilt bis zum nächsten Aufruf mit demselben Ziel. */
export function mat(out: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return out.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
}

/** Profil entlang eines Wegs ziehen, z. B. Rutschen. Profilpunkte: (quer, hoch). */
export function sweep(pts: readonly (readonly number[])[], profile: readonly (readonly [number, number])[], closed = true): THREE.BufferGeometry {
  const ring = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
    let dx = b[0]! - a[0]!, dz = b[2]! - a[2]!;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    return profile.map(([u, v]) => [p[0]! - dz * u, p[1]! + v, p[2]! + dx * u]);
  });
  const pos: number[] = [], m = profile.length;
  for (let i = 0; i < ring.length - 1; i++)
    for (let k = 0; k < (closed ? m : m - 1); k++) {
      const a = ring[i]![k]!, b = ring[i]![(k + 1) % m]!, c = ring[i + 1]![(k + 1) % m]!, d = ring[i + 1]![k]!;
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  // Längs weich, quer kantig: Normalen benachbarter Abschnitte derselben Profilkante mitteln
  const n = g.getAttribute('normal') as THREE.BufferAttribute, e = closed ? m : m - 1, N = [0, 1, 2].map(() => 0);
  const face = (i: number, k: number) => [n.getX((i * e + k) * 6), n.getY((i * e + k) * 6), n.getZ((i * e + k) * 6)];
  const soft: number[][][] = ring.map((_, i) => Array.from({ length: e }, (_, k) => {
    const a = i > 0 ? face(i - 1, k) : N, b = i < ring.length - 1 ? face(i, k) : N, s = a.map((v, j) => v + b[j]!), l = Math.hypot(...s) || 1;
    return s.map((v) => v / l);
  }));
  for (let i = 0; i < ring.length - 1; i++)
    for (let k = 0; k < e; k++) for (const [j, o] of [0, 0, 1, 0, 1, 1].entries()) {
      const q = soft[i + o]![k]!;
      n.setXYZ((i * e + k) * 6 + j, q[0]!, q[1]!, q[2]!);
    }
  return g;
}

/** Zahnrad in der Bildebene. Gleiches Modul → Teilkreis = Zähne · Modul / 2, damit greifen Räder wirklich ineinander. */
export const MODULE = 0.155;
export const pitch = (teeth: number): number => (teeth * MODULE) / 2;
export function gear(g: Geo, teeth: number, color: number, hub: number, depth = 0.24): void {
  const r = pitch(teeth), root = r - MODULE * 0.62, tip = r + MODULE * 0.5;
  const s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, w = Math.PI / teeth;
    for (const [q, rr] of [[-0.62, root], [-0.3, tip], [0.3, tip], [0.62, root]] as const) {
      const x = Math.cos(a + q * w) * rr, y = Math.sin(a + q * w) * rr;
      if (i === 0 && q < -0.5) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
  }
  s.closePath();
  const n = teeth > 20 ? 6 : 5, inner = root - 0.16, hr = Math.max(0.13, r * 0.2);
  if (r > 0.6)
    for (let i = 0; i < n; i++) {
      const h = new THREE.Path(), a0 = (i / n) * Math.PI * 2 + 0.16, a1 = ((i + 1) / n) * Math.PI * 2 - 0.16;
      h.absarc(0, 0, inner, a0, a1, false);
      h.absarc(0, 0, hr + 0.12, a1 - 0.12, a0 + 0.12, true);
      h.closePath();
      s.holes.push(h);
    }
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
  g.add(geo, 0, 0, -depth / 2, 1, 1, 1, color, { snow: 0.6, stuff: 'metall' });
  g.cyl(hr, hr, depth + 0.16, 0, -(depth + 0.16) / 2, 0, hub, { rx: Math.PI / 2, snow: 0.9 }, 14);
}
