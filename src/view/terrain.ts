import * as THREE from 'three';
import { GRID, GX, GZ, HALF_X, HALF_Z, allHeights } from '../world/layout.ts';
import { abgeben } from './kopie.ts';
import { gilt } from './fassung.ts';
import { bild } from './fein.ts';
import { paint } from './material.ts';
import type { SunShadow } from './shadows.ts';
import type { Rechteck } from './table/edges.ts';
import type { View } from './view.ts';

/** Kantenlänge einer Kachel in Rasterschritten (40 Einheiten) */
const CELLS = 80;
const STEPS = [1, 2, 4, 8, 16] as const;
const NX = Math.ceil((GX - 1) / CELLS), NZ = Math.ceil((GZ - 1) / CELLS);
/** Darunter lohnt keine gröbere Stufe: Schienen und Wege liegen nur wenige Hundertstel über dem Boden. */
const WORLD_LIMIT = 0.3;
/** Ab so vielen halben Maschen je Bildpunkt gibt eine Steilkante nach, auf jeder Stufe gleich: Früher schließt sich der Anschnitt der Geschenkefabrik. */
const KANTE = 0.6;
/** Weicht schon die zweite Stufe weiter ab, hat das Gelände dort Kanten: Bücher, Tunnel und Schnittkanten, aus denen der Bodenshader genau eine Masche schneidet. */
const LEDGE = 0.8;
/** So viele Schattenpunkte darf der Schattenwurf abweichen; so weich ist sein Rand ohnehin. */
const SOFT = 3;

/** Höhen und Normalen als Texturen; die Normale steht fest und springt deshalb bei keinem Stufenwechsel. */
function textures(): { height: THREE.DataTexture; normal: THREE.DataTexture } {
  const heights = allHeights();
  const height = new THREE.DataTexture(heights, GX, GZ, THREE.RedFormat, THREE.FloatType);
  const n = new Uint16Array(GX * GZ * 2), h = THREE.DataUtils.toHalfFloat;
  for (let b = 0; b < GZ; b++)
    for (let a = 0; a < GX; a++) {
      const i = b * GX + a;
      const dx = heights[i - (a > 0 ? 1 : 0)]! - heights[i + (a < GX - 1 ? 1 : 0)]!, dz = heights[i - (b > 0 ? GX : 0)]! - heights[i + (b < GZ - 1 ? GX : 0)]!, l = Math.hypot(dx, 2 * GRID, dz);
      n[i * 2] = h(dx / l);
      n[i * 2 + 1] = h(dz / l);
    }
  const normal = abgeben(new THREE.DataTexture(n, GX, GZ, THREE.RGFormat, THREE.HalfFloatType));
  normal.magFilter = THREE.LinearFilter;
  normal.minFilter = THREE.LinearMipmapLinearFilter;
  normal.generateMipmaps = true;
  height.needsUpdate = normal.needsUpdate = true;
  return { height, normal };
}

/** Größte Abweichung der gröberen Stufe von der Höhenkarte, je Kachel */
function errors(step: number): Float32Array {
  const out = new Float32Array(NX * NZ), heights = allHeights();
  if (step === 1) return out;
  for (let tz = 0; tz < NZ; tz++)
    for (let tx = 0; tx < NX; tx++) {
      let worst = 0;
      const a1 = Math.min(GX - 1, (tx + 1) * CELLS), b1 = Math.min(GZ - 1, (tz + 1) * CELLS);
      for (let b = tz * CELLS; b < b1; b += step)
        for (let a = tx * CELLS; a < a1; a += step) {
          // Am Tischrand rücken die Ecken auf die Kante, wie im Netz: Die Tischmaße müssen kein Vielfaches der Kachel sein.
          const w = Math.min(step, GX - 1 - a), d = Math.min(step, GZ - 1 - b);
          const h00 = heights[b * GX + a]!, h10 = heights[b * GX + a + w]!, h01 = heights[(b + d) * GX + a]!, h11 = heights[(b + d) * GX + a + w]!;
          for (let j = 0; j <= d; j++)
            for (let i = 0; i <= w; i++) {
              const u = i / w, v = j / d;
              // dieselbe Teilung in Dreiecke wie im Netz
              const flat = u + v <= 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
              worst = Math.max(worst, Math.abs(flat - heights[(b + j) * GX + a + i]!));
            }
        }
      out[tz * NX + tx] = worst;
    }
  return out;
}

/** Größte Abweichung der gröberen Stufe auf den Kachelgrenzen: `x` auf denen längs z, `z` auf denen längs x. Nur dort können Spalten klaffen. */
function seams(step: number): { x: Float32Array; z: Float32Array } {
  const heights = allHeights();
  const line = (from: number, by: number, n: number): number => {
    let worst = 0;
    for (let a = 0; a < n; a += step) {
      const w = Math.min(step, n - a), h0 = heights[from + a * by]!, h1 = heights[from + (a + w) * by]!;
      for (let i = 1; i < w; i++) worst = Math.max(worst, Math.abs(h0 + ((h1 - h0) * i) / w - heights[from + (a + i) * by]!));
    }
    return worst;
  };
  const x = new Float32Array((NX + 1) * NZ), z = new Float32Array(NX * (NZ + 1)), col = (t: number) => Math.min(GX - 1, t * CELLS), row = (t: number) => Math.min(GZ - 1, t * CELLS);
  for (let b = 0; b < NZ; b++) for (let a = 0; a <= NX; a++) x[b * (NX + 1) + a] = line(row(b) * GX + col(a), GX, row(b + 1) - row(b));
  for (let b = 0; b <= NZ; b++) for (let a = 0; a < NX; a++) z[b * NX + a] = line(row(b) * GX + col(a), 1, col(a + 1) - col(a));
  return { x, z };
}

/** Kachelnetz einer Stufe samt Schürze rundum (y = 1 heißt: hängt nach unten) */
function patch(step: number): { position: THREE.BufferAttribute; index: THREE.BufferAttribute } {
  const n = CELLS / step, pos: number[] = [], idx: number[] = [];
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) pos.push(a * step, 0, b * step);
  const at = (a: number, b: number) => b * (n + 1) + a;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) idx.push(at(a, b), at(a, b + 1), at(a + 1, b), at(a + 1, b), at(a, b + 1), at(a + 1, b + 1));
  const rim: [number, number][] = [];
  for (let i = 0; i < n; i++) rim.push([i, 0]);
  for (let i = 0; i < n; i++) rim.push([n, i]);
  for (let i = n; i > 0; i--) rim.push([i, n]);
  for (let i = n; i > 0; i--) rim.push([0, i]);
  const base = pos.length / 3;
  for (const [a, b] of rim) pos.push(a * step, 1, b * step);
  rim.forEach(([a, b], i) => {
    const j = (i + 1) % rim.length, [c, d] = rim[j]!;
    idx.push(at(a, b), at(c, d), base + i, base + i, at(c, d), base + j);
  });
  return { position: new THREE.Float32BufferAttribute(pos, 3), index: new THREE.Uint16BufferAttribute(idx, 1) };
}

const PLACE_HEAD = `attribute vec3 aTile; uniform sampler2D uGrid; varying float vDrop;
  ivec2 cellOf(vec3 p){ return min(ivec2(aTile.xy + p.xz + 0.5), ivec2(${GX - 1}, ${GZ - 1})); }
  float gridAt(ivec2 c){ return texelFetch(uGrid, clamp(c, ivec2(0), ivec2(${GX - 1}, ${GZ - 1})), 0).r; }`;
const PLACE = `ivec2 cell = cellOf(position); vDrop = position.y*aTile.z;
  // Am Tischrand steht schon die Randwand. Eine Schürze läge genau in ihrer Ebene, und beide flackerten.
  if (cell.x == 0 || cell.y == 0 || cell.x == ${GX - 1} || cell.y == ${GZ - 1}) vDrop = 0.0;
  transformed = vec3(float(cell.x)*${GRID.toFixed(2)}-${HALF_X.toFixed(1)}, gridAt(cell)-vDrop, float(cell.y)*${GRID.toFixed(2)}-${HALF_Z.toFixed(1)});`;

/** Kacheln eines Zeichenaufrufs. Hinaufgeladen wird nur, was sich geändert hat. */
class Schub {
  readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly at = new THREE.InstancedBufferAttribute(new Float32Array(NX * NZ * 3), 3);
  private neu = false;
  n = 0;
  constructor(p: ReturnType<typeof patch>) {
    this.at.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', p.position);
    this.geometry.setAttribute('aTile', this.at);
    this.geometry.setIndex(p.index);
    this.geometry.instanceCount = 0;
  }
  put(x: number, z: number, drop: number): void {
    const a = this.at.array, i = this.n++ * 3, d = Math.fround(drop);
    if (a[i] === x && a[i + 1] === z && a[i + 2] === d) return;
    this.neu = true;
    a[i] = x, a[i + 1] = z, a[i + 2] = d;
  }
  /** Schließt die Auswahl eines Bildes ab und liefert ihre Zahl. */
  fertig(): number {
    if (this.neu) this.at.needsUpdate = true;
    this.neu = false;
    const { n } = this;
    this.n = 0;
    return n;
  }
}
/** `ganz` zeichnet Kacheln ohne Schnitt, solange `LEICHT` gilt. */
type Level = { mesh: THREE.Mesh; seen: Schub; ganz: THREE.Mesh; heil: Schub; cast: Schub };

/**
 * Gelände als fünf Netze (Schrittweiten 1 bis 16), je Bild auf die sichtbaren Kacheln verteilt.
 * Gewählt wird je Kachel die gröbste Stufe, deren Fehler unter einem Bruchteil eines Bildpunkts bleibt.
 */
export class Terrain {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshStandardMaterial;
  private levels: Level[] = [];
  private err = STEPS.map(errors);
  private seam = STEPS.map(seams);
  /** Stufe je Kachel in diesem Bild */
  private level = new Uint8Array(NX * NZ);
  private boxes: THREE.Box3[] = [];
  /** Kacheln, aus denen `cut` etwas schneidet */
  private geschnitten: boolean[] = [];
  private grid: { value: THREE.Texture };

  /** `cut` schneidet Löcher (`discard`) an den Stellen `wo`, `frag` färbt den Boden (setzt `diffuseColor`), `uniforms` gehören dazu */
  constructor({ cut, wo }: { readonly cut: string; readonly wo: readonly Rechteck[] }, frag: string, head: string, uniforms: Record<string, THREE.IUniform>) {
    const { height, normal } = textures();
    this.grid = { value: height };
    const own = { uGrid: this.grid, uGroundNormal: { value: normal }, ...uniforms };
    const anstrich = (heil: boolean): THREE.MeshStandardMaterial => {
      const m = paint({
        snow: false, roughness: 0.92, boden: true, heil, frag: `\n#ifndef HEIL\n${cut}\n#endif\n${frag}`, head: `uniform sampler2D uGroundNormal; varying float vDrop;\n${head}`,
        vertex: {
          head: PLACE_HEAD,
          normal: `{ ivec2 c = cellOf(position); objectNormal = normalize(vec3(gridAt(c-ivec2(1,0))-gridAt(c+ivec2(1,0)), ${(2 * GRID).toFixed(2)}, gridAt(c-ivec2(0,1))-gridAt(c+ivec2(0,1)))); }`,
          place: PLACE,
          // Schürzen färben sich wie die Kante, an der sie hängen
          after: 'vWp.y += vDrop;',
        },
        normal: `groundNormal(vWp.xz)`,
      });
      const base = m.onBeforeCompile;
      m.onBeforeCompile = (s, r) => {
        base.call(m, s, r);
        Object.assign(s.uniforms, own);
        s.fragmentShader = s.fragmentShader.replace('varying float vDrop;', `varying float vDrop;
          vec3 groundNormal(vec2 p){ vec2 n = texture2D(uGroundNormal, ((p+HALF)*${(1 / GRID).toFixed(1)}+0.5)/vec2(${GX}.0,${GZ}.0)).rg; return normalize(vec3(n.x, sqrt(max(1.0-dot(n,n), 0.0001)), n.y)); }`);
      };
      return m;
    };
    this.material = anstrich(false);
    // Ein Shader, der Punkte verwirft, darf Verdecktes erst nach dem Färben aussortieren. Nur wenige Kacheln haben Schnitte, die übrigen kommen ohne aus.
    const heil = anstrich(true);
    const depth = this.depthMaterial();
    for (const step of STEPS) {
      const p = patch(step);
      const seen = new Schub(p), ohne = new Schub(p), cast = new Schub(p);
      const netz = (s: Schub, m: THREE.Material): THREE.Mesh => {
        const mesh = new THREE.Mesh(s.geometry, m);
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        // Nach allem, was darauf steht, und vor dem Zimmer: Was verdeckt ist, wird dann gar nicht erst gefärbt.
        mesh.renderOrder = 0.5;
        return mesh;
      };
      const mesh = netz(seen, this.material), ganz = netz(ohne, heil);
      const caster = new THREE.Mesh(cast.geometry, this.material);
      caster.customDepthMaterial = depth;
      onlyShadow(caster, cast.geometry);
      this.group.add(mesh, ganz, caster);
      this.levels.push({ mesh, seen, ganz, heil: ohne, cast });
    }
    const heights = allHeights();
    for (let z = 0; z < NZ; z++)
      for (let x = 0; x < NX; x++) {
        let lo = Infinity, hi = -Infinity;
        for (let b = z * CELLS; b <= Math.min(GZ - 1, (z + 1) * CELLS); b++)
          for (let a = x * CELLS; a <= Math.min(GX - 1, (x + 1) * CELLS); a++) {
            const h = heights[b * GX + a]!;
            if (h < lo) lo = h;
            if (h > hi) hi = h;
          }
        const kasten = new THREE.Box3(new THREE.Vector3(x * CELLS * GRID - HALF_X, lo - 1, z * CELLS * GRID - HALF_Z), new THREE.Vector3((x + 1) * CELLS * GRID - HALF_X, hi, (z + 1) * CELLS * GRID - HALF_Z));
        this.boxes.push(kasten);
        this.geschnitten.push(wo.some((r) => r.x0 < kasten.max.x && r.x1 > kasten.min.x && r.z0 < kasten.max.z && r.z1 > kasten.min.z));
      }
  }
  /** Tiefe für Schattenkarten mit derselben Verformung */
  depthMaterial(): THREE.MeshDepthMaterial {
    const m = new THREE.MeshDepthMaterial();
    m.onBeforeCompile = (s) => {
      s.uniforms.uGrid = this.grid;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PLACE_HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${PLACE}`);
    };
    m.customProgramCacheKey = () => 'gelände-tiefe';
    return m;
  }
  /** Alle Kacheln, die überhaupt Schatten werfen, für die Fernkarte */
  farCaster(): THREE.Mesh {
    const p = patch(4), g = new THREE.InstancedBufferGeometry(), at: number[] = [];
    this.boxes.forEach((b, i) => {
      if (b.max.y - b.min.y > 4) at.push((i % NX) * CELLS, Math.floor(i / NX) * CELLS, 0.2);
    });
    g.setAttribute('position', p.position);
    g.setAttribute('aTile', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
    g.setIndex(p.index);
    g.instanceCount = at.length / 3;
    const m = new THREE.Mesh(g, this.depthMaterial());
    return m;
  }

  /**
   * So tief hängt die Schürze einer Kachel: gerade genug für die Spalte zur Nachbarin. Gleiche Stufen passen genau aneinander,
   * am Tischrand schließt der feste Rahmen an. Tiefer darf sie nicht reichen, sonst steht sie in den Räumen unter der Schnittkante.
   */
  private drop(i: number): number {
    const a = i % NX, b = Math.floor(i / NX), k = this.level[i]!;
    const gap = (side: 'x' | 'z', at: number, other: number | null): number => {
      const l = other === null ? 0 : this.level[other]!;
      return l === k ? 0 : this.seam[k]![side][at]! + this.seam[l]![side][at]!;
    };
    return 0.15 + Math.max(
      gap('x', b * (NX + 1) + a, a > 0 ? i - 1 : null), gap('x', b * (NX + 1) + a + 1, a < NX - 1 ? i + 1 : null),
      gap('z', b * NX + a, b > 0 ? i - NX : null), gap('z', (b + 1) * NX + a, b < NZ - 1 ? i + NX : null),
    );
  }
  /**
   * `boden` ist der erlaubte Fehler in Bildpunkten, `masche` die kleinste Masche, außer an Kanten: Feineres sieht niemand, und an jeder
   * Dreieckskante färbt die Grafikkarte Punkte mehrfach. Der Schattenrand ist weich, deshalb darf das Gelände dort etwas gröber sein.
   */
  select(v: View, sonne: SunShadow): void {
    const { boden, masche } = bild.fein, { texel } = sonne;
    const coarsest = (i: number, most: number, point: number): number => {
      // Steilkanten halten ihre Kachel sonst immer auf der feinsten Stufe. Ist deren Masche kleiner als ein Punkt, sieht man sie nicht mehr.
      let k = point > GRID / 2 ? 1 : 0;
      while (k < STEPS.length - 1 && this.err[k + 1]![i]! < most) k++;
      return k;
    };
    const allowed = this.boxes.map((box, i) => {
      const foot = box.distanceToPoint(v.pos) * v.px, most = Math.min(WORLD_LIMIT, foot * boden);
      let k = coarsest(i, most, foot * KANTE);
      if (this.err[1]![i]! < LEDGE) while (k < STEPS.length - 1 && STEPS[k]! * GRID < foot * masche) k++;
      this.level[i] = k;
      return most;
    });
    // Von vorn nach hinten: Der nächste Hang verdeckt die dahinter.
    const leicht = gilt('leicht'), weit = this.boxes.map((box) => box.distanceToPoint(v.pos)), folge = [...this.boxes.keys()].sort((a, b) => weit[a]! - weit[b]!);
    for (const i of folge) {
      const box = this.boxes[i]!;
      const inView = v.frustum.intersectsBox(box), casts = box.max.y - box.min.y > 4 && sonne.trifftKasten(box);
      const x = (i % NX) * CELLS, z = Math.floor(i / NX) * CELLS;
      if (inView) {
        const k = this.level[i]!;
        this.levels[k]![!leicht || this.geschnitten[i] ? 'seen' : 'heil'].put(x, z, this.drop(i));
      }
      if (!casts) continue;
      const k = coarsest(i, Math.max(allowed[i]!, texel * SOFT), texel * 1.5);
      this.levels[k]!.cast.put(x, z, 0.2);
    }
    for (const l of this.levels) {
      l.mesh.visible = (l.seen.geometry.instanceCount = l.seen.fertig()) > 0;
      l.ganz.visible = (l.heil.geometry.instanceCount = l.heil.fertig()) > 0;
      l.cast.geometry.userData.count = l.cast.fertig();
    }
  }
}

/** Netz, das nur in die Schattenkarte zeichnet. Eigene Auswahl, weil auch Unsichtbares ins Bild schatten kann. */
export function onlyShadow(m: THREE.Mesh, g: THREE.InstancedBufferGeometry): void {
  m.castShadow = true;
  m.frustumCulled = false;
  m.onBeforeRender = () => (g.instanceCount = 0);
  m.onBeforeShadow = () => (g.instanceCount = (g.userData.count as number) ?? 0);
}
