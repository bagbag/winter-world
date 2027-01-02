import * as THREE from 'three';
import { GRID, GX, GZ, HALF_X, HALF_Z, allHeights } from '../world/layout.ts';
import { abgeben } from './kopie.ts';
import { gilt } from './fassung.ts';
import { bild, Gewählt, nurSchatten } from './fein.ts';
import { paint, type PaintOpts } from './material.ts';
import { Ruhegruppe } from './ruhe.ts';
import type { SunShadow } from './shadows.ts';
import { nimm } from './table/boden.ts';
import type { Rechteck } from './table/edges.ts';
import type { View } from './view.ts';

/** Kantenlängen in Rasterschritten (32 und 8 Einheiten). Wo eine Kachel nur stellenweise fein sein muss, zerfällt sie in Blöcke. */
const KACHEL = 64, BLOCK = 16, TEILUNG = KACHEL / BLOCK;
const STEPS = [1, 2, 4, 8, 16] as const;
/**
 * Maschen je Kante der vier Netze. Kachel und Block teilen sie sich: 16 Maschen sind ein Block in feinster Stufe oder eine Kachel mit Schritt 4.
 * Deshalb kostet die Teilung kaum Zeichenaufrufe. Ein Block endet bei Schritt 8, für eine einzige Masche lohnt kein eigener Aufruf.
 */
const MASCHEN = [16, 8, 4, 2] as const;
/** Abstände rasten in Stufen von gut 4 % auf die nähere ein. Dazwischen bleibt die Wahl einer Kachel, wie sie ist. */
const RASTE = 16;
/** So weit darf die Sonne wandern (Bogenmaß), bis neu gefragt wird, welche Blöcke ihr ganz zugewandt sind, und so deutlich müssen sie es sein. Zusammen reicht das bis zu den Schnittkanten. */
const WANDERT = 0.002, ZUGEWANDT = 0.05;
/** Kante der Felder (40 Einheiten), in denen gemeinsam gilt, ob das Gelände Schatten wirft und ob es Kanten hat. Je Block gefragt, verlöre ein sanfter Hügel seinen Schatten. */
const FELD = 80;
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
  const height = new THREE.DataTexture(allHeights(), GX, GZ, THREE.RedFormat, THREE.FloatType);
  const normal = abgeben(new THREE.DataTexture(nimm('normalen'), GX, GZ, THREE.RGFormat, THREE.HalfFloatType));
  normal.magFilter = THREE.LinearFilter;
  normal.minFilter = THREE.LinearMipmapLinearFilter;
  normal.generateMipmaps = true;
  height.needsUpdate = normal.needsUpdate = true;
  return { height, normal };
}

/** Werte je Teil eines Rasters, zeilenweise */
class Raster {
  readonly nx: number;
  readonly nz: number;
  /** Je Stufe: So weit weicht sie höchstens von der Höhenkarte ab, auch in den angepassten Rändern feinerer Nachbarn (`saum`). */
  readonly fehler: readonly Float32Array[];
  /** Steigung nach Osten und nach Süden, je kleinste und größte */
  readonly neigung: Float32Array;
  readonly tief: Float32Array;
  readonly hoch: Float32Array;
  /** Hat das Gelände ringsum Kanten? */
  readonly kantig: Uint8Array;
  /** Schneidet `cut` etwas heraus? */
  readonly geschnitten: Uint8Array;
  /** Reicht eine Gegend mit eigenem Boden herein? */
  readonly eigen: Uint8Array;
  private readonly box = new THREE.Box3();
  readonly size: number;
  constructor(size: number) {
    this.size = size;
    const n = (this.nx = Math.ceil((GX - 1) / size)) * (this.nz = Math.ceil((GZ - 1) / size));
    this.fehler = STEPS.map(() => new Float32Array(n));
    this.neigung = Float32Array.from({ length: n * 4 }, (_, i) => (i % 2 ? -Infinity : Infinity));
    this.tief = new Float32Array(n).fill(Infinity);
    this.hoch = new Float32Array(n).fill(-Infinity);
    this.kantig = new Uint8Array(n);
    this.geschnitten = new Uint8Array(n);
    this.eigen = new Uint8Array(n);
  }
  get length(): number {
    return this.tief.length;
  }
  /** Hülle eines Teils; gilt nur bis zum nächsten Aufruf */
  kasten(i: number): THREE.Box3 {
    const { box, size } = this, x = (i % this.nx) * size, z = Math.floor(i / this.nx) * size;
    box.min.set(x * GRID - HALF_X, this.tief[i]!, z * GRID - HALF_Z);
    box.max.set(Math.min(GX - 1, x + size) * GRID - HALF_X, this.hoch[i]!, Math.min(GZ - 1, z + size) * GRID - HALF_Z);
    return box;
  }
  steigung(i: number, ost: number, sued: number): void {
    const { neigung: n } = this, o = i * 4;
    if (ost < n[o]!) n[o] = ost;
    if (ost > n[o + 1]!) n[o + 1] = ost;
    if (sued < n[o + 2]!) n[o + 2] = sued;
    if (sued > n[o + 3]!) n[o + 3] = sued;
  }
  /**
   * Liegt jedes Dreieck dieses Teils zur Sonne hin? In die Schattenkarte kommen nur abgewandte Flächen (so zeichnet three sie gegen Schatten auf sich selbst),
   * also nichts davon. Das gilt auf jeder Stufe, denn gröbere Dreiecke steigen im Mittel der feinen.
   */
  sonnig(i: number, { x, y, z }: THREE.Vector3): boolean {
    const { neigung: n } = this, o = i * 4;
    return y - Math.max(n[o]! * x, n[o + 1]! * x) - Math.max(n[o + 2]! * z, n[o + 3]! * z) > ZUGEWANDT;
  }
}

/** Größte Abweichung eines Blocks von der Höhenkarte */
function abweichung(heights: Float32Array, von: number, step: number): number {
  let worst = 0;
  for (let b = 0; b < BLOCK; b += step)
    for (let a = 0; a < BLOCK; a += step) {
      const o = von + b * GX + a, h00 = heights[o]!, h10 = heights[o + step]!, h01 = heights[o + step * GX]!, h11 = heights[o + step * GX + step]!;
      for (let j = 0; j <= step; j++)
        for (let i = 0; i <= step; i++) {
          const u = i / step, v = j / step;
          // dieselbe Teilung in Dreiecke wie im Netz
          const flat = u + v <= 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
          worst = Math.max(worst, Math.abs(flat - heights[o + j * GX + i]!));
        }
    }
  return worst;
}
/**
 * Was eine grobe Kante bei einem feineren Nachbarn anrichtet: Dessen Randecken rücken auf ihre Ecken, und die Dreiecke seiner ersten Reihe ziehen sich schräg.
 * Obere Schranke über alle feineren Stufen. `von` ist der Anfang der Kante, `quer` der Schritt hinüber.
 */
function saum(heights: Float32Array, von: number, laengs: number, quer: number, step: number): number {
  let worst = 0;
  for (let fein = 1; fein < step; fein *= 2)
    for (let r = 0; r < BLOCK; r += step) {
      const o = von + r * laengs, h0 = heights[o]!, h1 = heights[o + step * laengs]!;
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i <= step; i++) {
        const d = heights[o + i * laengs + fein * quer]! - h0 - ((h1 - h0) * i) / step;
        if (d < lo) lo = d;
        if (d > hi) hi = d;
      }
      worst = Math.max(worst, hi - lo);
    }
  return worst;
}
/** Misst das Gelände einmal beim Start. Die Tischmaße sind Vielfache der Blockkante, nur die Kacheln stehen im Osten über. */
function messen(wo: readonly Rechteck[], gegenden: readonly Rechteck[]): { bloecke: Raster; kacheln: Raster; wirft: Uint8Array } {
  if ((GX - 1) % BLOCK || (GZ - 1) % BLOCK) throw new Error('Die Tischmaße müssen Vielfache der Blockkante sein');
  const heights = allHeights(), q = new Raster(BLOCK), k = new Raster(KACHEL), f = new Raster(FELD), wirft = new Uint8Array(k.length);
  const jeBlock = (fn: (i: number, a: number, b: number, feld: number, kachel: number) => void): void => {
    for (let b = 0, i = 0; b < q.nz; b++) for (let a = 0; a < q.nx; a++, i++) fn(i, a, b, Math.floor((b * BLOCK) / FELD) * f.nx + Math.floor((a * BLOCK) / FELD), Math.floor(b / TEILUNG) * k.nx + Math.floor(a / TEILUNG));
  };
  jeBlock((i, a, b, feld, kachel) => {
    const o = (b * GX + a) * BLOCK;
    for (let z = 0; z <= BLOCK; z++) for (let x = 0; x <= BLOCK; x++) {
      const h = heights[o + z * GX + x]!;
      if (h < q.tief[i]!) q.tief[i] = h;
      if (h > q.hoch[i]!) q.hoch[i] = h;
      // An der fernen Kante zählt nur, was im Block liegt.
      const ost = (heights[o + z * GX + Math.min(x, BLOCK - 1) + 1]! - heights[o + z * GX + Math.min(x, BLOCK - 1)]!) / GRID, sued = (heights[o + (Math.min(z, BLOCK - 1) + 1) * GX + x]! - heights[o + Math.min(z, BLOCK - 1) * GX + x]!) / GRID;
      q.steigung(i, ost, sued);
      k.steigung(kachel, ost, sued);
    }
    for (const r of [k, f]) {
      const n = r === k ? kachel : feld;
      r.tief[n] = Math.min(r.tief[n]!, q.tief[i]!);
      r.hoch[n] = Math.max(r.hoch[n]!, q.hoch[i]!);
    }
    STEPS.forEach((step, s) => {
      if (!s) return;
      const e = abweichung(heights, o, step);
      if (s === 1 && e >= LEDGE) f.kantig[feld] = 1;
      const merke = (r: Raster, n: number, fehler: number): void => void (r.fehler[s]![n] = Math.max(r.fehler[s]![n]!, fehler));
      merke(q, i, e);
      merke(k, kachel, e);
      // Innerhalb einer Kachel gilt überall dieselbe Stufe, dort zählt nur ihr eigener Rand.
      const rand = (da: boolean, aussen: boolean, von: number, laengs: number, quer: number): void => {
        if (!da) return;
        const w = saum(heights, von, laengs, quer, step);
        merke(q, i, w);
        if (aussen) merke(k, kachel, w);
      };
      rand(a > 0, a % TEILUNG === 0, o, GX, -1);
      rand(a < q.nx - 1, a % TEILUNG === TEILUNG - 1, o + BLOCK, GX, 1);
      rand(b > 0, b % TEILUNG === 0, o, 1, -GX);
      rand(b < q.nz - 1, b % TEILUNG === TEILUNG - 1, o + BLOCK * GX, 1, GX);
    });
    const { min, max } = q.kasten(i), trifft = (r: Rechteck): boolean => r.x0 < max.x && r.x1 > min.x && r.z0 < max.z && r.z1 > min.z;
    if (wo.some(trifft)) q.geschnitten[i] = k.geschnitten[kachel] = 1;
    if (gegenden.some(trifft)) q.eigen[i] = k.eigen[kachel] = 1;
  });
  jeBlock((i, _a, _b, feld, kachel) => {
    if (f.kantig[feld]) q.kantig[i] = k.kantig[kachel] = 1;
    if (f.hoch[feld]! - f.tief[feld]! > 3) wirft[kachel] = 1;
  });
  return { bloecke: q, kacheln: k, wirft };
}

/** Netz mit `n` Maschen je Kante. y nennt die Seite, an der eine Ecke liegt: 1 Westen, 2 Osten, 3 Norden, 4 Süden; die vier äußersten Ecken stehen fest. */
function patch(n: number): { position: THREE.BufferAttribute; index: THREE.BufferAttribute } {
  const pos: number[] = [], idx: number[] = [], at = (a: number, b: number) => b * (n + 1) + a;
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
    const x = a === 0 ? 1 : a === n ? 2 : 0, z = b === 0 ? 3 : b === n ? 4 : 0;
    pos.push(a, x && z ? 0 : x || z, b);
  }
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) idx.push(at(a, b), at(a, b + 1), at(a + 1, b), at(a + 1, b), at(a, b + 1), at(a + 1, b + 1));
  return { position: new THREE.Float32BufferAttribute(pos, 3), index: new THREE.Uint16BufferAttribute(idx, 1) };
}

/**
 * `aTile`: Block in der Nordwestecke, Schrittweite, Nachbarn im Westen und Osten, im Norden und Süden. Je Nachbarblock drei Bit: seine Stufe, wenn sie gröber ist, sonst 0.
 * Am Rand zu ihm rücken die Ecken auf seine Ecken, im Norden und Westen zurück, im Süden und Osten vor: Anders klappte das Dreieck in der Ecke zweier solcher Ränder um. So passen alle Stufen ohne Spalt und ohne Schürzen aneinander, die in die Räume unter den Schnittkanten ragten.
 * `invariant`, weil Nachbarn aus verschiedenen Shadern kommen können (`Art`).
 */
const PLACE_HEAD = `invariant gl_Position; attribute vec4 aTile; uniform sampler2D uGrid;
  ivec2 cellOf(vec3 p){
    int block = int(aTile.x), seite = int(p.y);
    ivec2 c = ivec2(p.xz + 0.5)*int(aTile.y);
    if (seite > 0) {
      bool fern = seite == 2 || seite == 4;
      int l = seite < 3 ? c.y : c.x, stufe = (int(seite < 3 ? aTile.z : aTile.w) >> (l/${BLOCK}*3 + (fern ? ${TEILUNG * 3} : 0))) & 7;
      if (fern) l += (1 << stufe) - 1;
      l = (l >> stufe) << stufe;
      if (seite < 3) c.y = l; else c.x = l;
    }
    return min(ivec2(block % ${(GX - 1) / BLOCK}, block / ${(GX - 1) / BLOCK})*${BLOCK} + c, ivec2(${GX - 1}, ${GZ - 1}));
  }
  float gridAt(ivec2 c){ return texelFetch(uGrid, clamp(c, ivec2(0), ivec2(${GX - 1}, ${GZ - 1})), 0).r; }`;
const PLACE = `ivec2 cell = cellOf(position);
  transformed = vec3(float(cell.x)*${GRID.toFixed(2)}-${HALF_X.toFixed(1)}, gridAt(cell), float(cell.y)*${GRID.toFixed(2)}-${HALF_Z.toFixed(1)});`;

/** Kacheln und Blöcke eines Zeichenaufrufs. Hinaufgeladen wird nur, was sich geändert hat. */
class Schub {
  readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly at: THREE.InstancedBufferAttribute;
  private neu = false;
  n = 0;
  constructor(p: ReturnType<typeof patch>, most: number) {
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.at.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', p.position);
    this.geometry.setAttribute('aTile', this.at);
    this.geometry.setIndex(p.index);
    this.geometry.instanceCount = 0;
  }
  put(block: number, step: number, x: number, z: number): void {
    const a = this.at.array, i = this.n++ * 4;
    if (a[i] === block && a[i + 1] === step && a[i + 2] === x && a[i + 3] === z) return;
    this.neu = true;
    a[i] = block, a[i + 1] = step, a[i + 2] = x, a[i + 3] = z;
  }
  /** Schließt die Auswahl eines Bildes ab und liefert ihre Zahl. */
  fertig(): number {
    const { n, at } = this;
    if (this.neu) {
      // three leert die Liste beim Hochladen. Was bis dahin dazukommt, gehört in dieselbe Strecke.
      const offen = at.updateRanges[0];
      if (offen) offen.count = Math.max(offen.count, n * 4);
      else at.addUpdateRange(0, n * 4);
      at.needsUpdate = true;
    }
    this.neu = false;
    this.n = 0;
    return (this.geometry.instanceCount = n);
  }
}
/** Liegt der Kasten außerhalb (0), teilweise (1) oder ganz (2) im Sichtkegel? */
function lage(e: Float64Array, { min, max }: THREE.Box3): 0 | 1 | 2 {
  let ganz: 1 | 2 = 2;
  for (let i = 0; i < 24; i += 4) {
    const a = e[i]!, b = e[i + 1]!, c = e[i + 2]!, d = e[i + 3]!;
    if (a * (a > 0 ? max.x : min.x) + b * (b > 0 ? max.y : min.y) + c * (c > 0 ? max.z : min.z) + d < 0) return 0;
    if (a * (a > 0 ? min.x : max.x) + b * (b > 0 ? min.y : max.y) + c * (c > 0 ? min.z : max.z) + d < 0) ganz = 1;
  }
  return ganz;
}
/** Was Bild oder Schatten zuletzt gewählt haben. Neu gerechnet werden nur Kacheln, an denen sich etwas ändert: Das Rechnen bremst Telefone. */
class Wahl {
  /** Je Kachel: welche Blöcke zu zeichnen sind, als Bits; 0, wenn nichts von ihr */
  readonly maske: Uint16Array;
  /** Je Kachel: eingerasteter Abstand, zu dem ihre Stufen gehören; NaN, wenn sie keine hat */
  readonly raste: Float64Array;
  /** Je Kachel: am Stück gezeichnet? */
  readonly ganz: Uint8Array;
  readonly anders: Uint8Array;
  /** Je Block seine Stufe; 0 auch, wo nichts gezeichnet wird */
  readonly stufe: Uint8Array;
  /** Je Block die Nachbarn wie in `aTile`; eine ganze Kachel führt sie an ihrem ersten */
  readonly naht: Float32Array;
  /** Wovon die Stufen außer vom Abstand abhängen */
  gilt: readonly unknown[] = [];
  constructor(kacheln: number, bloecke: number) {
    this.maske = new Uint16Array(kacheln);
    this.raste = new Float64Array(kacheln).fill(NaN);
    this.ganz = new Uint8Array(kacheln);
    this.anders = new Uint8Array(kacheln);
    this.stufe = new Uint8Array(bloecke);
    this.naht = new Float32Array(bloecke * 2);
  }
}
/** Die vier Netze nach `MASCHEN`: `seen` mit Schnitt, solange `LEICHT` gilt `heil` ohne und `stadt` auch ohne eigene Böden, `cast` für den Schatten */
type Art = 'seen' | 'heil' | 'stadt' | 'cast';
const BILD = ['seen', 'heil', 'stadt'] as const, SCHATTEN = ['cast'] as const;
type Level = Readonly<Record<Art, { readonly mesh: THREE.Mesh; readonly schub: Schub }>>;

/**
 * Gelände als vier Netze (`MASCHEN`), je Bild auf die sichtbaren Kacheln und Blöcke verteilt.
 * Gewählt wird je Teil die gröbste Stufe, deren Fehler unter einem Bruchteil eines Bildpunkts bleibt.
 */
export class Terrain {
  readonly group = new Ruhegruppe();
  readonly material: THREE.MeshStandardMaterial;
  private readonly levels: Level[];
  private readonly bloecke: Raster;
  private readonly kacheln: Raster;
  /** Kacheln, die Schatten werfen */
  private readonly wirft: Uint8Array;
  private readonly imBild: Wahl;
  private readonly imSchatten: Wahl;
  /** Je Kachel: Blöcke, die der Sonne nicht ganz zugewandt sind; gilt für `sonne` */
  private readonly abgewandt: Uint16Array;
  private readonly gewählt = new Gewählt();
  private readonly sonne = new THREE.Vector3();
  /** Je Kachel: Abstand zur Kamera */
  private readonly weit: Float32Array;
  private grid: { value: THREE.Texture };

  /** `cut` schneidet Löcher (`discard`) an den Stellen `wo`, in `gegenden` liegen eigene Böden (`GEGENDEN` in floors.ts), `frag` färbt den Boden (setzt `diffuseColor`), `uniforms` gehören dazu */
  constructor({ cut, wo, gegenden }: { readonly cut: string; readonly wo: readonly Rechteck[]; readonly gegenden: readonly Rechteck[] }, frag: string, head: string, uniforms: Record<string, THREE.IUniform>) {
    ({ bloecke: this.bloecke, kacheln: this.kacheln, wirft: this.wirft } = messen(wo, gegenden));
    this.imBild = new Wahl(this.kacheln.length, this.bloecke.length);
    this.imSchatten = new Wahl(this.kacheln.length, this.bloecke.length);
    this.abgewandt = new Uint16Array(this.kacheln.length);
    this.weit = new Float32Array(this.kacheln.length);
    const { height, normal } = textures();
    this.grid = { value: height };
    const own = { uGrid: this.grid, uGroundNormal: { value: normal }, ...uniforms };
    const anstrich = (boden: NonNullable<PaintOpts['boden']>): THREE.MeshStandardMaterial => {
      const m = paint({
        snow: false, roughness: 0.92, boden, frag: `\n#ifndef HEIL\n${cut}\n#endif\n${frag}`, head: `uniform sampler2D uGroundNormal; \n${head}`,
        vertex: {
          head: PLACE_HEAD,
          normal: `{ ivec2 c = cellOf(position); objectNormal = normalize(vec3(gridAt(c-ivec2(1,0))-gridAt(c+ivec2(1,0)), ${(2 * GRID).toFixed(2)}, gridAt(c-ivec2(0,1))-gridAt(c+ivec2(0,1)))); }`,
          place: PLACE,
        },
        normal: `groundNormal(vWp.xz)`,
      });
      const base = m.onBeforeCompile;
      m.onBeforeCompile = (s, r) => {
        base.call(m, s, r);
        Object.assign(s.uniforms, own);
        s.fragmentShader = s.fragmentShader.replace('uniform sampler2D uGroundNormal;', `uniform sampler2D uGroundNormal;
          vec3 groundNormal(vec2 p){ vec2 n = texture2D(uGroundNormal, ((p+HALF)*${(1 / GRID).toFixed(1)}+0.5)/vec2(${GX}.0,${GZ}.0)).rg; return normalize(vec3(n.x, sqrt(max(1.0-dot(n,n), 0.0001)), n.y)); }`);
      };
      return m;
    };
    this.material = anstrich('geschnitten');
    // Ein Shader, der Punkte verwirft, darf Verdecktes erst nach dem Färben aussortieren. Nur wenige Kacheln haben Schnitte, die übrigen kommen ohne aus.
    const heil = anstrich('heil'), stadt = anstrich('stadt');
    const depth = this.depthMaterial();
    this.levels = MASCHEN.map((n) => {
      const p = patch(n), netz = (m: THREE.Material): { mesh: THREE.Mesh; schub: Schub } => {
        const schub = new Schub(p, this.bloecke.length), mesh = new THREE.Mesh(schub.geometry, m);
        mesh.frustumCulled = false;
        this.group.add(mesh);
        return { mesh, schub };
      };
      const l = { seen: netz(this.material), heil: netz(heil), stadt: netz(stadt), cast: netz(this.material) };
      for (const { mesh } of [l.seen, l.heil, l.stadt]) {
        mesh.receiveShadow = true;
        // Nach allem, was darauf steht, und vor dem Zimmer: Was verdeckt ist, wird dann gar nicht erst gefärbt.
        mesh.renderOrder = 0.5;
      }
      l.cast.mesh.customDepthMaterial = depth;
      nurSchatten(l.cast.mesh);
      return l;
    });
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
    const p = patch(KACHEL / 4), g = new THREE.InstancedBufferGeometry(), at: number[] = [];
    this.wirft.forEach((w, i) => {
      if (w) at.push(this.ersterBlock(i), 4, 0, 0);
    });
    g.setAttribute('position', p.position);
    g.setAttribute('aTile', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
    g.setIndex(p.index);
    g.instanceCount = at.length / 4;
    const m = new THREE.Mesh(g, this.depthMaterial());
    return m;
  }

  /** Nordwestlicher Block einer Kachel */
  private ersterBlock(kachel: number): number {
    return Math.floor(kachel / this.kacheln.nx) * TEILUNG * this.bloecke.nx + (kachel % this.kacheln.nx) * TEILUNG;
  }
  /** Blöcke einer Kachel, für die `fn` gilt, als Bits. Im Osten hat eine Kachel weniger als 16. */
  private bits(kachel: number, fn: (block: number) => boolean): number {
    const { nx } = this.bloecke, o = this.ersterBlock(kachel), breit = Math.min(TEILUNG, nx - (o % nx));
    let m = 0;
    for (let b = 0; b < TEILUNG; b++) for (let a = 0; a < breit; a++) if (fn(o + b * nx + a)) m |= 1 << (b * TEILUNG + a);
    return m;
  }
  /** Bringt eine Wahl auf den Stand dieses Bildes. `maske` nennt je Kachel die Blöcke, `stufe` die gröbste erlaubte Stufe eines Teils bei `foot`, der Größe eines Bildpunkts dort. */
  private waehle(w: Wahl, v: View, gilt: readonly unknown[], maske: (kachel: number) => number, stufe: (r: Raster, i: number, foot: number) => number, art: (r: Raster, i: number) => Art): void {
    const { bloecke: q, kacheln, weit, levels } = this, { nx, nz } = q;
    let neu = false;
    if (gilt.some((g, i) => g !== w.gilt[i])) {
      w.gilt = gilt;
      // Auch die Stufen: Eine Kachel, die zugleich aus dem Bild fällt, richtete sonst weiter die Ränder ihrer Nachbarn aus.
      w.raste.fill(NaN);
      w.stufe.fill(0);
      w.anders.fill(1);
      neu = true;
    }
    for (let t = 0; t < kacheln.length; t++) {
      const m = maske(t);
      if (m !== w.maske[t]) {
        w.maske[t] = m;
        neu = true;
      }
      const alt = w.raste[t]!, raste = m ? Math.floor(Math.log2((weit[t] = kacheln.kasten(t).distanceToPoint(v.pos)) * v.px) * RASTE) : NaN;
      if (raste === alt || (!m && alt !== alt)) continue;
      w.raste[t] = raste;
      w.anders[t] = 1;
      neu = true;
      const o = this.ersterBlock(t), foot = 2 ** (raste / RASTE), k = m ? stufe(kacheln, t, foot) : 0;
      // Ab Schritt 8 ist die ganze Kachel nie teurer als ihre Blöcke.
      let maschen = 0;
      this.bits(t, (i) => {
        w.stufe[i] = m && k < 3 ? Math.min(3, stufe(q, i, foot)) : k;
        maschen += (BLOCK / STEPS[w.stufe[i]!]!) ** 2;
        return true;
      });
      w.ganz[t] = k >= 2 && (k > 2 || (KACHEL / STEPS[k]!) ** 2 <= maschen) ? 1 : 0;
      if (w.ganz[t]) for (let b = 0; b < TEILUNG; b++) w.stufe.fill(k, o + b * nx, o + b * nx + Math.min(TEILUNG, nx - (o % nx)));
    }
    if (!neu) return;
    // Von vorn nach hinten: Der nächste Hang verdeckt die dahinter.
    const folge: number[] = [], put = (r: Raster, i: number, block: number): void => {
      // Ein Block in Stufe 0 hat so viele Maschen wie eine Kachel in Stufe 2.
      const k = w.stufe[block]!;
      levels[r === q ? k : k - 2]![art(r, i)].schub.put(block, STEPS[k]!, w.naht[block * 2]!, w.naht[block * 2 + 1]!);
    };
    for (let t = 0; t < kacheln.length; t++) if (w.maske[t]) folge.push(t);
    for (const t of folge.sort((a, b) => weit[a]! - weit[b]!)) {
      const ganz = w.ganz[t]!, o = this.ersterBlock(t), kx = t % kacheln.nx;
      if (w.anders[t] || (kx && w.anders[t - 1]) || (kx < kacheln.nx - 1 && w.anders[t + 1]) || w.anders[t - kacheln.nx] || w.anders[t + kacheln.nx]) {
        const breit = ganz ? TEILUNG : 1;
        this.bits(t, (i) => {
          if (ganz && i !== o) return false;
          const a = i % nx, b = Math.floor(i / nx), k = w.stufe[i]!;
          let x = 0, z = 0;
          for (let n = 0; n < breit; n++) {
            const hier = a + n < nx, west = a ? w.stufe[i + n * nx - 1]! : 0, ost = a + breit < nx ? w.stufe[i + n * nx + breit]! : 0, nord = b && hier ? w.stufe[i + n - nx]! : 0, sued = b + breit < nz && hier ? w.stufe[i + n + breit * nx]! : 0;
            if (west > k) x |= west << (n * 3);
            if (ost > k) x |= ost << ((n + TEILUNG) * 3);
            if (nord > k) z |= nord << (n * 3);
            if (sued > k) z |= sued << ((n + TEILUNG) * 3);
          }
          w.naht[i * 2] = x;
          w.naht[i * 2 + 1] = z;
          return true;
        });
      }
      if (ganz) put(kacheln, t, o);
      else for (let b = 0, m = w.maske[t]!; m; b++, m >>= 1) if (m & 1) {
        const i = o + Math.floor(b / TEILUNG) * nx + (b % TEILUNG);
        put(q, i, i);
      }
    }
    w.anders.fill(0);
    for (const l of levels) for (const a of w === this.imSchatten ? SCHATTEN : BILD) l[a].mesh.visible = l[a].schub.fertig() > 0;
  }
  /**
   * `boden` ist der erlaubte Fehler in Bildpunkten, `masche` die kleinste Masche, außer an Kanten: Feineres sieht niemand, und an jeder
   * Dreieckskante färbt die Grafikkarte Punkte mehrfach. Der Schattenrand ist weich, deshalb darf das Gelände dort etwas gröber sein.
   */
  select(v: View, sonne: SunShadow): void {
    const leicht = gilt('leicht');
    if (!this.gewählt.veraltet(sonne, leicht)) return;
    const { boden, masche } = bild.fein, { texel } = sonne, { bloecke, kacheln, wirft, abgewandt } = this, { e } = v.seiten;
    const coarsest = (r: Raster, i: number, most: number, point: number): number => {
      // Steilkanten hielten ihren Block sonst immer auf der feinsten Stufe. Ist deren Masche kleiner als ein Punkt, sieht man sie nicht mehr.
      let k = point > GRID / 2 ? 1 : 0;
      while (k < STEPS.length - 1 && r.fehler[k + 1]![i]! < most) k++;
      return k;
    };
    const erlaubt = (foot: number): number => Math.min(WORLD_LIMIT, foot * boden);
    this.waehle(this.imBild, v, [boden, masche, leicht], (t) => {
      const l = lage(e, kacheln.kasten(t));
      return l && this.bits(t, l === 2 ? () => true : (i) => v.seiten.kasten(bloecke.kasten(i)));
    }, (r, i, foot) => {
      let k = coarsest(r, i, erlaubt(foot), foot * KANTE);
      if (!r.kantig[i]) while (k < STEPS.length - 1 && STEPS[k]! * GRID < foot * masche) k++;
      return k;
    }, (r, i) => (!leicht || r.geschnitten[i] ? 'seen' : r.eigen[i] ? 'heil' : 'stadt'));
    if (this.sonne.distanceToSquared(sonne.dir) > WANDERT ** 2) {
      this.sonne.copy(sonne.dir);
      wirft.forEach((w, t) => (abgewandt[t] = w ? this.bits(t, (i) => !bloecke.sonnig(i, sonne.dir)) : 0));
    }
    this.waehle(this.imSchatten, v, [boden, texel], (t) => (abgewandt[t] && sonne.trifftKasten(kacheln.kasten(t)) ? abgewandt[t]! : 0), (r, i, foot) => coarsest(r, i, Math.max(erlaubt(foot), texel * SOFT), texel * 1.5), () => 'cast');
  }
}
