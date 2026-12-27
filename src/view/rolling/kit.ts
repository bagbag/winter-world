import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Geo, type Opt } from '../geo.ts';
import { paint } from '../material.ts';

/*
 * Bausteine für alles, was fährt. Fahrzeuge stehen in ihrem Ursprung: Mitte des Wagens, Boden bei y = 0, Bug nach +z, rechts ist −x.
 */
export type Draw = (g: Geo) => void;
/** Schienenoberkante und halbe Spurweite */
export const RAIL = 0.27;
export const GAUGE = 0.55;
export const WHEEL = 0.25;

/* ------------------------------------------------------------- Material */

/** Eigenes Licht: bei Tag ein Schimmer, nachts voll. Hängt nicht am Stadtnetz. */
export const lit = (k: number, o: Opt = {}): Opt => ({ ...o, snow: k });
/** Glanz: 0 matt, 0.35 Lack, 1 blankes Metall */
export const shiny = (k: number, o: Opt = {}): Opt => ({ ...o, q: k });
/** Brennt Tag und Nacht gleich hell */
export const bulb = (k: number, o: Opt = {}): Opt => ({ ...o, glow: -k });

/**
 * Lack und Metall für Fahrzeuge. Schnee legt der Fuhrpark als eigene Haube auf, deshalb trägt aMat hier anderes:
 * x = eigenes Licht (siehe `lit`), y = Leuchten, z = Glanz (siehe `shiny`).
 */
export const matRolling = ((): THREE.MeshStandardMaterial => {
  const m = paint({
    snow: false, roughness: 0.55,
    frag: /* glsl */ `
      totalEmissiveRadiance += diffuseColor.rgb * vAux.x * mix(0.34, 1.0, uNight);
      if (vAux.z > 0.02) {
        // Spiegelt ein gedachtes Zimmer: hell oben, dunkler Tisch unten, ein Fensterstreifen
        vec3 e = normalize(vWp - cameraPosition), r = reflect(e, wn);
        float f = pow(1.0 - max(dot(-e, wn), 0.0), 3.0), sky = smoothstep(-0.05, 0.75, r.y) * 0.5 + smoothstep(0.32, 0.42, r.y) * (1.0 - smoothstep(0.55, 0.66, r.y)) * 0.8;
        vec3 tone = mix(vec3(1.0), diffuseColor.rgb * 1.7, smoothstep(0.5, 0.9, vAux.z));
        totalEmissiveRadiance += tone * sky * vAux.z * mix(0.10 + f * 0.5, 0.5, smoothstep(0.5, 0.9, vAux.z)) * (0.09 + 0.75 * uDay);
      }`,
  });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    // `paint` kennt nur InstancedMesh; hier kommt die Lage aus BatchedMesh dazu.
    s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      #ifdef USE_BATCHING
        vWp = (modelMatrix * batchingMatrix * vec4(transformed,1.0)).xyz;
      #endif`);
  };
  const key = m.customProgramCacheKey;
  m.customProgramCacheKey = () => `rollend${key.call(m)}`;
  return m;
})();

/* --------------------------------------------------------------- Fuhrpark */

/** Alle Teile aller Fahrzeuge in einem einzigen Netz. Jedes Bild stellt sie mit `put` neu auf. */
export class Depot {
  readonly mesh: THREE.BatchedMesh;
  readonly triangles = new Map<string, number>();
  /** Dreiecke, die im laufenden Bild aufgestellt wurden */
  drawn = 0;
  private readonly ids = new Map<string, number>();
  private readonly white = new THREE.Color(1, 1, 1);
  private n = 0;
  private shown = 0;

  constructor(parts: Readonly<Record<string, Draw>>, max: number) {
    const geos = Object.entries(parts).map(([k, fn]) => {
      const g = new Geo();
      g.snow = g.q = 0;
      fn(g);
      const b = mergeVertices(g.build(), 1e-4);
      this.triangles.set(k, b.index!.count / 3);
      return [k, b] as const;
    });
    const sum = (f: (b: THREE.BufferGeometry) => number) => geos.reduce((n, [, b]) => n + f(b), 0);
    this.mesh = new THREE.BatchedMesh(max, sum((b) => b.getAttribute('position').count), sum((b) => b.index!.count), matRolling);
    for (const [k, b] of geos) this.ids.set(k, this.mesh.addGeometry(b));
    const first = this.ids.values().next().value!;
    for (let i = 0; i < max; i++) {
      this.mesh.addInstance(first);
      this.mesh.setVisibleAt(i, false);
      this.mesh.setColorAt(i, this.white);
    }
    this.mesh.sortObjects = false;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  begin(): void {
    this.n = this.drawn = 0;
  }
  put(name: string, m: THREE.Matrix4, color: THREE.Color = this.white): void {
    const id = this.ids.get(name);
    if (id === undefined) throw new Error(`Teil fehlt: ${name}`);
    const i = this.n;
    if (i >= this.mesh.maxInstanceCount) return;
    this.n++;
    this.drawn += this.triangles.get(name)!;
    this.mesh.setGeometryIdAt(i, id);
    this.mesh.setMatrixAt(i, m);
    this.mesh.setColorAt(i, color);
    if (i >= this.shown) this.mesh.setVisibleAt(i, true);
  }
  end(): void {
    for (let i = this.n; i < this.shown; i++) this.mesh.setVisibleAt(i, false);
    this.shown = this.n;
  }
}

const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
export function mat(out: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return out.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
}

/* ----------------------------------------------------------------- Körper */

const cache = new Map<string, THREE.BufferGeometry>();
export const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let q = cache.get(key);
  if (!q) {
    q = make();
    if (q.index) q = q.toNonIndexed();
    cache.set(key, q);
  }
  return q;
};
/** Quader mit gebrochenen Kanten; y ist die Unterkante. */
export function soft(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: Opt = {}, r = 0.05): void {
  g.add(once(`soft${w}/${h}/${d}/${r}`, () => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01))), x, y + h / 2, z, 1, 1, 1, color, o);
}
/** Drehteil: Punkte (Radius, Höhe) um die y-Achse */
export function lathe(g: Geo, pts: readonly (readonly [number, number])[], x: number, y: number, z: number, color: number, o: Opt = {}, seg = 14, crease = 0.6): void {
  g.add(once(`lathe${seg}/${pts.join()}`, () => toCreasedNormals(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(Math.max(r, 1e-4), h)), seg), crease)), x, y, z, 1, 1, 1, color, o);
}
/** Seitenriss (z, y) quer durchgezogen, Kanten gebrochen; Mitte bei x = 0. */
export function profile(g: Geo, pts: readonly (readonly [number, number])[], w: number, color: number, o: Opt = {}, bevel = 0.05, x = 0): void {
  g.add(once(`prof${w}/${bevel}/${pts.join()}`, () => {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const b = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1 });
    return toCreasedNormals(b.translate(0, 0, bevel - w / 2).rotateY(-Math.PI / 2), 0.7);
  }), x, 0, 0, 1, 1, 1, color, o);
}
const outline = (w: number, l: number, rf: number, rb: number): THREE.Vector2[] => {
  const p: THREE.Vector2[] = [];
  for (const [sx, sz, r, a] of [[1, 1, rf, 0], [-1, 1, rf, 1], [-1, -1, rb, 2], [1, -1, rb, 3]] as const)
    for (let i = 0, n = r > 0.12 ? 5 : 1; i <= n; i++) {
      const t = ((a + i / n) * Math.PI) / 2;
      p.push(new THREE.Vector2(sx * (w / 2 - r) + Math.cos(t) * r, sz * (l / 2 - r) + Math.sin(t) * r));
    }
  return p;
};
/** Umlaufende Wand oder (t = 0) massive Platte mit verrundeten Ecken: `rf` vorn, `rb` hinten. y ist die Unterkante. */
export function plan(g: Geo, w: number, l: number, h: number, y: number, color: number, o: Opt = {}, rf = 0.06, rb = rf, t = 0.05, bevel = 0, z = 0): void {
  g.add(once(`plan${w}/${l}/${h}/${rf}/${rb}/${t}/${bevel}`, () => {
    const s = new THREE.Shape(outline(w, l, rf, rb));
    if (t) s.holes.push(new THREE.Path(outline(w - t * 2, l - t * 2, Math.max(0.01, rf - t), Math.max(0.01, rb - t))));
    const b = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2 });
    // Die Ebene liegt auf (x, z), gezogen wird nach oben: Spiegeln an der Diagonale kehrt den Umlaufsinn um.
    b.translate(0, 0, bevel);
    const p = b.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getZ(i), p.getY(i));
    for (let i = 0; i < p.count; i += 3) {
      const x = p.getX(i), yy = p.getY(i), zz = p.getZ(i);
      p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
      p.setXYZ(i + 1, x, yy, zz);
    }
    return toCreasedNormals(b, 0.75);
  }), 0, y, z, 1, 1, 1, color, o);
}
/** Gewölbtes Dach: Breite, Stich, Länge und Dicke am Rand */
export function vault(g: Geo, w: number, rise: number, l: number, edge: number, y: number, z: number, color: number, o: Opt = {}): void {
  const n = 8, pts: [number, number][] = [[w / 2, 0]];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    pts.push([(Math.cos(a) * w) / 2, edge + Math.sin(a) ** 0.8 * rise]);
  }
  pts.push([-w / 2, 0]);
  g.add(once(`vault${w}/${rise}/${l}/${edge}`, () => toCreasedNormals(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: l, bevelEnabled: false }).translate(0, 0, -l / 2), 0.7)), 0, y, z, 1, 1, 1, color, o);
}
export type Section = { readonly z: number; readonly w: number; readonly y0: number; readonly y1: number; /** Rundung der Schultern 0…1 */ readonly r: number };
/** Körper aus Querschnitten von vorn nach hinten, oben gerundet, unten offen; die Enden sind geschlossen. */
export function loft(g: Geo, secs: readonly Section[], color: number, o: Opt = {}): void {
  g.add(once('loft' + JSON.stringify(secs), () => {
    const n = 5, ring = secs.map((s) => {
      const r = Math.min(s.w / 2, s.y1 - s.y0) * s.r, out: number[][] = [[s.w / 2, s.y0, s.z]];
      for (const k of [1, -1])
        for (let i = 0; i <= n; i++) {
          const a = ((k > 0 ? i : n - i) / n) * (Math.PI / 2);
          out.push([k * (s.w / 2 - r + Math.cos(a) * r), s.y1 - r + Math.sin(a) * r, s.z]);
        }
      out.push([-s.w / 2, s.y0, s.z]);
      return out;
    });
    const pos: number[] = [];
    for (let i = 0; i + 1 < ring.length; i++)
      for (let k = 0; k + 1 < ring[i]!.length; k++) {
        const a = ring[i]![k]!, b = ring[i]![k + 1]!, c = ring[i + 1]![k + 1]!, d = ring[i + 1]![k]!;
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    for (const [e, flip] of [[ring[0]!, true], [ring[ring.length - 1]!, false]] as const)
      for (let k = 1; k + 1 < e.length; k++) pos.push(...e[0]!, ...(flip ? e[k + 1]! : e[k]!), ...(flip ? e[k]! : e[k + 1]!));
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // Von vorn nach hinten laufend zeigen die Flächen nach innen, daher umdrehen
    const p = b.getAttribute('position');
    const v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      v.fromBufferAttribute(p, i);
      q.fromBufferAttribute(p, i + 1);
      p.setXYZ(i, q.x, q.y, q.z);
      p.setXYZ(i + 1, v.x, v.y, v.z);
    }
    return toCreasedNormals(b, 0.8);
  }), 0, 0, 0, 1, 1, 1, color, o);
}

/* ---------------------------------------------------------------- Schrift */

/** Fünf Spalten je Zeichen, unterstes Bit oben */
const FONT: Readonly<Record<string, readonly number[]>> = Object.fromEntries(
  `A7E1111117E B7F49494936 C3E41414122 D7F4141221C E7F49494941 F7F09090901 G3E4149497A H7F0808087F I00417F4100 K7F08142241 L7F40404040 M7F020C027F N7F0408107F O3E4141413E P7F09090906 R7F09192946 S4649494931 T01017F0101 U3F4040403F V1F2040201F W3F4038403F X6314081463 Z6151494543 Ä7D1212127D Ü3D4040403D Ö3D4242423D 03E5149453E 100427F4000 24261514946 32141454B31 41814127F10 52745454539 63C4A494930 70171090503 83649494936 9064949291E -0808080808 .0060600000`
    .split(' ').map((s) => [s[0]!, [0, 1, 2, 3, 4].map((i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16))]),
);
/** Erhabene Buchstaben, `h` hoch, mittig um (x, y); ry = ±90° für die Wagenseiten. */
export function text(g: Geo, s: string, x: number, y: number, z: number, h: number, ry: number, color: number, o: Opt = {}, space = 1): void {
  const u = h / 7, adv = u * (5 + space), w = s.length * adv - u * space, face = once('blatt', () => new THREE.PlaneGeometry(1, 1));
  g.at(x, y, z, ry, () => {
    [...s].forEach((c, i) => {
      const f = FONT[c];
      f?.forEach((bits, k) => {
        for (let a = 0; a < 7; a++) {
          if (!(bits & (1 << a))) continue;
          const from = a;
          while (a < 6 && bits & (1 << (a + 1))) a++;
          g.add(face, -w / 2 + i * adv + (k + 0.5) * u, h / 2 - ((from + a + 1) / 2) * u, 0, u * 1.04, (a - from + 1) * u, 1, color, o);
        }
      });
    });
  });
}

/* -------------------------------------------------------------- Mitfahrer */

const SKIN = 0xe9b48e;
/** Kopf mit Kopfbedeckung; y ist das Kinn. */
export function head(g: Geo, x: number, y: number, z: number, hat: number, style: 'mütze' | 'schirm' | 'haar' | 'hut' = 'mütze', ry = 0): void {
  g.at(x, y, z, ry, () => {
    g.ball(0.16, 0, 0.15, 0, SKIN, {}, 9);
    g.ball(0.034, 0, 0.13, 0.16, 0xd99474, {}, 5);
    for (const s of [-1, 1]) g.box(0.03, 0.045, 0.02, s * 0.062, 0.165, 0.14, 0x221812);
    if (style === 'mütze') {
      g.ball(0.175, 0, 0.21, -0.012, hat, { sy: 0.8 }, 9);
      g.cyl(0.178, 0.178, 0.06, 0, 0.18, -0.01, 0xf4efe6, {}, 9);
      g.ball(0.06, 0, 0.38, -0.01, 0xfafafa, {}, 5);
    } else if (style === 'schirm') {
      g.cyl(0.19, 0.17, 0.1, 0, 0.22, -0.01, hat, {}, 10);
      g.box(0.24, 0.025, 0.13, 0, 0.22, 0.17, 0x17181b, { rx: 0.25 });
    } else if (style === 'hut') {
      g.cyl(0.25, 0.25, 0.025, 0, 0.22, 0, hat, {}, 10);
      g.cyl(0.14, 0.17, 0.14, 0, 0.24, 0, hat, {}, 10);
    } else {
      g.ball(0.175, 0, 0.18, -0.03, hat, { sz: 0.95 }, 8);
      g.ball(0.08, 0, 0.35, -0.06, hat, {}, 6);
    }
  });
}
/** Sitzende Figur bis zur Hüfte; y ist die Sitzfläche. */
export function sitter(g: Geo, x: number, y: number, z: number, coat: number, hat: number, style: Parameters<typeof head>[5] = 'mütze', ry = 0): void {
  g.at(x, y, z, ry, () => {
    g.cyl(0.13, 0.2, 0.42, 0, 0, 0, coat, {}, 9);
    g.ball(0.135, 0, 0.42, 0, coat, { sy: 0.6 }, 7);
    for (const s of [-1, 1]) g.beam([s * 0.16, 0.38, 0], [s * 0.15, 0.17, 0.2], 0.05, coat);
    head(g, 0, 0.45, 0, hat, style);
  });
}
/** Stehende Figur; y ist die Sohle. Arme reichen nach vorn. */
export function stander(g: Geo, x: number, y: number, z: number, coat: number, hat: number, style: Parameters<typeof head>[5] = 'schirm', ry = 0, reach = 0.24): void {
  g.at(x, y, z, ry, () => {
    for (const s of [-1, 1]) g.cyl(0.06, 0.065, 0.3, s * 0.08, 0, 0, 0x2a2b30, {}, 6);
    sitter(g, 0, 0.27, 0, coat, hat, style);
    for (const s of [-1, 1]) g.beam([s * 0.16, 0.66, 0], [s * 0.14, 0.52, reach], 0.045, coat);
  });
}

/* ----------------------------------------------------------------- Fahrwerk */

/** Radsatz mit Spurkranz, Mitte in der Achse. Farbtupfer auf der Scheibe machen das Rollen sichtbar. */
export const wheelset = (r = WHEEL, seg = 14, disc = 0x4a2a26): Draw => (g) => {
  g.cyl(0.045, 0.045, 1.24, 0, -0.62, 0, 0x5a5d63, { rz: Math.PI / 2 }, 6);
  for (const s of [-1, 1]) {
    lathe(g, [[0, 0.075], [0.075, 0.07], [0.09, 0.02], [r - 0.06, 0.02], [r - 0.045, 0.055], [r, 0.055], [r, -0.055], [r + 0.03, -0.06], [r + 0.03, -0.085], [0, -0.085]], s * 0.555, 0, 0, 0x8b9096, shiny(0.8, { rz: (-s * Math.PI) / 2 }), seg);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      g.cyl(r * 0.2, r * 0.2, 0.03, s * 0.585 - 0.015 * 0, Math.cos(a) * r * 0.52 - 0.015, Math.sin(a) * r * 0.52, disc, { rz: Math.PI / 2 }, 6);
    }
  }
};
/** Drehgestellrahmen zwischen zwei Achsen bei z = ±`base`; Ursprung auf Gleismitte, Boden. */
export const bogie = (base = 0.42, color = 0x34373d): Draw => (g) => {
  const y = RAIL + WHEEL;
  for (const s of [-1, 1]) {
    profile(g, [[-base - 0.24, y - 0.02], [-base + 0.14, y - 0.06], [-0.18, y - 0.13], [0.18, y - 0.13], [base - 0.14, y - 0.06], [base + 0.24, y - 0.02], [base + 0.2, y + 0.12], [-base - 0.2, y + 0.12]], 0.07, color, {}, 0.012, s * 0.7);
    for (const z of [-base, base]) {
      soft(g, 0.1, 0.17, 0.17, s * 0.745, y - 0.08, z, 0x4a4e55, {}, 0.02);
      g.cyl(0.05, 0.05, 0.03, s * 0.8, y - 0.015, z, 0xc79a45, shiny(1, { rz: Math.PI / 2 }), 8);
    }
    for (let i = 0; i < 4; i++) g.box(0.1, 0.022, 0.42 - i * 0.09, s * 0.75, y - 0.1 + i * 0.034, 0, 0x6a6e75);
  }
  g.box(1.34, 0.1, 0.24, 0, y + 0.04, 0, color);
};
/** Zug- und Stoßvorrichtung an beiden Enden, `half` = halbe Wagenlänge mit Kasten */
export function buffers(g: Geo, len: number, color = 0x2b2d31, ends: readonly (1 | -1)[] = [1, -1]): void {
  for (const e of ends) {
    const z = e * (len / 2 - 0.1);
    for (const s of [-1, 1]) {
      g.cyl(0.055, 0.075, 0.13, s * 0.46, 0.6, z + e * 0.055, color, { rx: (e * Math.PI) / 2 }, 8);
      g.cyl(0.115, 0.115, 0.035, s * 0.46, 0.65, z + e * 0.14, 0x8d9298, shiny(0.7, { rx: Math.PI / 2 }), 10);
    }
    g.beam([0, 0.66, z], [0, 0.6, z + e * 0.36], 0.035, 0x55595f);
    g.torus(0.06, 0.018, 0, 0.6, z + e * 0.35, 0x6b7076, { ry: Math.PI / 2 });
    g.beam([0.2, 0.62, z], [0.2, 0.42, z + e * 0.2], 0.022, 0x1b1c1f);
  }
}
export const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
