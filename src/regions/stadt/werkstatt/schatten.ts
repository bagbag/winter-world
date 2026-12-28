/**
 * Schatten der Geschenkefabrik: ein grobes 3D-Feld über alle Räume zugleich.
 *
 * Das gemeinsame Raumlicht (`view/interior.ts`) hält nur für sechs Räume ein Feld vor. Vor dem aufgeschnittenen Berg sieht
 * man aber sechzehn auf einmal, die übrigen blieben flach und wechselten beim Schwenken. Deshalb hat die Fabrik ihr eigenes.
 * Je Zelle: Sicht auf erste und zweite Lampe, Sicht auf die eigene Glut oder Leuchte des Raums, Offenheit (1 frei … 0 eng).
 */
import * as THREE from 'three';
import type { Part } from '../../../view/geo.ts';

type V3 = readonly [number, number, number];
/** Quellen in fester Reihenfolge; null, wenn der Raum keine dritte hat */
export type ShadeRoom = { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number; readonly lights: readonly (V3 | null)[] };

const NX = 200, NY = 84, NZ = 44, CELLS = NX * NY * NZ;
const MIN = [-114.2, -5.6, 64.9] as const, SIZE = [50.4, 20.8, 10.3] as const;
const DX = SIZE[0] / NX, DY = SIZE[1] / NY, DZ = SIZE[2] / NZ;
const field = new Uint8Array(CELLS * 4).fill(255);
const tex = new THREE.Data3DTexture(field, NX, NY, NZ);
tex.minFilter = tex.magFilter = THREE.LinearFilter;
tex.unpackAlignment = 1;
tex.needsUpdate = true;

/** `fReady` blendet das Feld ein, sobald es gerechnet ist. */
export const SHADE_U = { fShade: { value: tex as THREE.Texture }, fReady: { value: 0 } };
export const SHADE_GLSL = /* glsl */ `
uniform highp sampler3D fShade; uniform float fReady;
/** n zeigt von der Fläche weg, damit sie sich nicht selbst verdunkelt. */
vec4 shadeAt(vec3 p, vec3 n){
  vec3 q = (p + n*0.36 - vec3(${MIN.map((v) => v.toFixed(2)).join(',')}))/vec3(${SIZE.map((v) => v.toFixed(2)).join(',')});
  return mix(vec4(1.0), texture(fShade, q), fReady);
}
`;

/** Rechnet das Feld nebenher: höchstens rund `ms` Millisekunden je Bild. */
export class Shade {
  private run: Generator<void> | null;
  constructor(parts: readonly Part[], rooms: readonly ShadeRoom[]) {
    SHADE_U.fReady.value = 0;
    this.run = bake(parts, rooms);
  }
  update(dt: number, ms = 1.5): void {
    if (!this.run) {
      if (SHADE_U.fReady.value < 1) SHADE_U.fReady.value = Math.min(1, SHADE_U.fReady.value + dt / 0.8);
      return;
    }
    const end = performance.now() + ms;
    while (performance.now() < end) if (this.run.next().done) {
      this.run = null;
      return;
    }
  }
}

function* bake(parts: readonly Part[], rooms: readonly ShadeRoom[]): Generator<void> {
  const solid = new Uint8Array(CELLS);
  for (let i = 0; i < parts.length; i++) {
    stamp(parts[i]!, solid);
    if (i % 40 === 39) yield;
  }
  yield* openness(solid);
  yield* sight(solid, rooms);
  tex.needsUpdate = true;
}

/** Trägt die Oberfläche eines Bauteils in die Zellen ein. Leuchtendes und Dünnes wirft keinen Schatten. */
function stamp(p: Part, solid: Uint8Array): void {
  if (Math.abs(p.glow) > 1 || p.size < 0.05) return;
  const a = p.shape.getAttribute('position').array, e = p.at.elements, v = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < a.length; i += 9) {
    for (let c = 0; c < 9; c += 3) {
      const x = a[i + c]!, y = a[i + c + 1]!, z = a[i + c + 2]!;
      v[c] = (e[0]! * x + e[4]! * y + e[8]! * z + e[12]! - MIN[0]) / DX;
      v[c + 1] = (e[1]! * x + e[5]! * y + e[9]! * z + e[13]! - MIN[1]) / DY;
      v[c + 2] = (e[2]! * x + e[6]! * y + e[10]! * z + e[14]! - MIN[2]) / DZ;
    }
    const far = (j: number, k: number) => Math.max(Math.abs(v[j]! - v[k]!), Math.abs(v[j + 1]! - v[k + 1]!), Math.abs(v[j + 2]! - v[k + 2]!));
    const n = Math.max(1, Math.ceil(Math.max(far(0, 3), far(3, 6), far(0, 6)) / 0.8));
    for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) {
      const f = s / n, g = t / n, h = 1 - f - g;
      const x = Math.floor(v[0]! * h + v[3]! * f + v[6]! * g), y = Math.floor(v[1]! * h + v[4]! * f + v[7]! * g), z = Math.floor(v[2]! * h + v[5]! * f + v[8]! * g);
      if (x >= 0 && y >= 0 && z >= 0 && x < NX && y < NY && z < NZ) solid[(z * NY + y) * NX + x] = 1;
    }
  }
}

/** Belegung im Umkreis von zwei Zellen. Außerhalb gilt als Wand, nur vorn ist der Berg offen. */
function* openness(solid: Uint8Array): Generator<void> {
  let from: ArrayLike<number> = solid;
  const K = 2, W = 2 * K + 1;
  for (const [step, n, front] of [[1, NX, 1], [NX, NY, 1], [NX * NY, NZ, 0]] as const) {
    const src = from, to = new Float32Array(CELLS);
    for (let l = 0; l < CELLS / n; l++) {
      const o = step === 1 ? l * NX : step === NX ? Math.floor(l / NX) * NX * NY + (l % NX) : l;
      const at = (i: number) => (i < 0 ? 1 : i >= n ? front : src[o + i * step]!);
      let s = 0;
      for (let i = -K; i <= K; i++) s += at(i);
      for (let i = 0; i < n; i++) {
        to[o + i * step] = s / W;
        s += at(i + K + 1) - at(i - K);
      }
      if (l % 256 === 255) yield;
    }
    from = to;
  }
  // Vor einer glatten Wand liegt der Wert um 0,3, in einer Kante um 0,5.
  for (let i = 0; i < CELLS; i++) {
    const t = Math.max(0, Math.min(1, (from[i]! - 0.2) / 0.5));
    field[i * 4 + 3] = 255 * (1 - 0.8 * t * t * (3 - 2 * t));
    if (i % 60000 === 0) yield;
  }
}

/** Strahlen zu den Quellen, in halber Auflösung über der Grundfläche, danach weich verteilt */
function* sight(solid: Uint8Array, rooms: readonly ShadeRoom[]): Generator<void> {
  const HX = NX / 2, HZ = NZ / 2, seen = new Float32Array(HX * NY * HZ * 3).fill(1);
  for (const r of rooms) {
    // Zellen auf der Grenze gehören beiden Räumen, der spätere gewinnt: Dort steht ohnehin die Wand.
    const lo = (v: number, m: number, d: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((v - m) / d)));
    const x0 = lo(r.x0, MIN[0], DX * 2, HX), x1 = lo(r.x1, MIN[0], DX * 2, HX), y0 = lo(r.y0 - 0.2, MIN[1], DY, NY), y1 = lo(r.y1 + 0.2, MIN[1], DY, NY);
    for (const [c, l] of r.lights.entries()) if (l) {
      const lx = (l[0] - MIN[0]) / DX, ly = (l[1] - MIN[1]) / DY, lz = (l[2] - MIN[2]) / DZ;
      for (let z = 0; z < HZ; z++) {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x * 2 + 1, py = y + 0.5, pz = z * 2 + 1, dx = lx - px, dy = ly - py, dz = lz - pz, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)));
          let t = 1;
          // Die ersten und letzten Zellen zählen nicht: Dort sitzen die Fläche selbst und der Schirm der Lampe.
          for (let i = 2; i < n - 2 && t > 0.1; i++) {
            const f = i / n, cx = Math.floor(px + dx * f), cy = Math.floor(py + dy * f), cz = Math.floor(pz + dz * f);
            if (cx >= 0 && cy >= 0 && cz >= 0 && cx < NX && cy < NY && cz < NZ && solid[(cz * NY + cy) * NX + cx]) t *= 0.35;
          }
          seen[((z * NY + y) * HX + x) * 3 + c] = t;
        }
        yield;
      }
    }
  }
  for (let z = 0; z < NZ; z++) {
    const fz = Math.max(0, Math.min(HZ - 1, z / 2 - 0.25)), z0 = Math.floor(fz), z1 = Math.min(HZ - 1, z0 + 1), tz = fz - z0;
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const fx = Math.max(0, Math.min(HX - 1, x / 2 - 0.25)), x0 = Math.floor(fx), x1 = Math.min(HX - 1, x0 + 1), tx = fx - x0, o = ((z * NY + y) * NX + x) * 4;
      const a = (z0 * NY + y) * HX, b = (z1 * NY + y) * HX;
      for (let c = 0; c < 3; c++) field[o + c] = 255 * ((seen[(a + x0) * 3 + c]! * (1 - tx) + seen[(a + x1) * 3 + c]! * tx) * (1 - tz) + (seen[(b + x0) * 3 + c]! * (1 - tx) + seen[(b + x1) * 3 + c]! * tx) * tz);
    }
    yield;
  }
}
