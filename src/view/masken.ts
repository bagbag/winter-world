import * as THREE from 'three';
import { bild, reihe } from './fein.ts';
import type { Ecken, Part } from './geo.ts';
import { einmal } from './kopie.ts';
import { Strecken, Streckennetz } from './strecken.ts';
import type { Zelle } from './zellen.ts';

/**
 * Was man von den Kacheln nie sieht, steht in Masken, die beim Veröffentlichen entstehen (`tools/masken.mjs`): je Kachel ein Paket, darin je Bauteil und Stufe, welche Dreiecke bleiben.
 * Das Gerät baut die Welt wie immer und lädt die Pakete erst nach dem ersten Bild. Fehlt eines oder passt es nicht, zeichnet die Kachel wie gebaut: mehr Dreiecke, dasselbe Bild.
 * Nur Lagen, aus denen wirklich jemand schaut, sind gerechnet: fürs Bild rundum von oben, für den Schatten die Bahn der Sonne und der Stand des Mondes.
 */

/** So genau ist jede Stufe, in Welteinheiten. `tools/masken.mjs` rechnet für dieselben. */
export const BILD = [0.021, 0.043, 0.1, 0.2] as const, SCHATTEN = [0.0125, 0.1, 0.2, 0.4] as const;
/** Vormittag, Nachmittag, Mond */
export const LICHTER = 3;
/** So viele Listen hat ein Paket: erst die Bildstufen, dann je Schattenstufe ihre Lichter */
export const LISTEN = BILD.length + SCHATTEN.length * LICHTER;

/** Worauf sich die Masken einer Kachel beziehen: wie viele Dreiecke jedes Bauteil hat, in der Reihenfolge des Aufbaus, und eine Summe über alle Lagen (`lagewert`). */
export type Stand = { readonly dreiecke: ArrayLike<number>; readonly lage: number };
/**
 * Ändert sich, sobald ein Teil woanders steht oder mit einem anderen tauscht: Ein verschobenes Haus hat so viele Dreiecke wie vorher.
 * Maße zählen nicht, denn manche Tafel ist so breit wie ihre Schrift, und die misst jeder Browser ein wenig anders. In der letzten Stelle rechnen sie auch sonst verschieden, darum vergleicht `lies` mit etwas Luft.
 */
export const lagewert = (teile: readonly Part[]): number => teile.reduce((n, { at: { elements: e } }, i) => n + (e[12]! + 2 * e[13]! + 3 * e[14]!) * (1 + (i % 97)), 0);
/** So weit dürfen zwei Summen auseinanderliegen. Ein verschobenes Haus ändert sie um das Tausendfache. */
const LUFT = 1e-3;
function kennzahl(dreiecke: ArrayLike<number>): number {
  let h = 0x811c9dc5;
  for (const e of [...BILD, ...SCHATTEN]) h = Math.imul(h ^ Math.round(e * 1e4), 0x01000193);
  for (let i = 0; i < dreiecke.length; i++) h = Math.imul(h ^ dreiecke[i]!, 0x01000193);
  return h >>> 0;
}
/** Vor den Längen: Kennzahl, Zahl der Teile, Summe der Lagen */
const KOPF = 16;
const FEHLT = 0, GANZ = 1, TEILS = 2;

/** Paket einer Kachel. Kopf: `KOPF`, dann die Länge jeder Maskenfolge. Dann je Liste zwei Bit je Teil und dahinter die Masken, jede ab einem vollen Byte. */
export class Maske {
  private readonly zustand: Uint8Array[] = [];
  private readonly bits: Uint8Array[] = [];
  private readonly dreiecke: ArrayLike<number>;
  private constructor(b: Uint8Array, dreiecke: ArrayLike<number>) {
    this.dreiecke = dreiecke;
    const n = dreiecke.length, v = new DataView(b.buffer, b.byteOffset, b.byteLength), breit = Math.ceil(n / 4);
    let o = KOPF + LISTEN * 4;
    for (let l = 0; l < LISTEN; l++) {
      this.zustand.push(b.subarray(o, (o += breit)));
      this.bits.push(b.subarray(o, (o += v.getUint32(KOPF + l * 4, true))));
    }
    if (o !== b.byteLength) throw new Error('Paket hat die falsche Länge');
  }
  /** `null`, wenn das Paket nicht zu dieser Kachel gehört */
  static lies(b: Uint8Array, { dreiecke, lage }: Stand): Maske | null {
    if (b.byteLength < KOPF + LISTEN * 4) return null;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (v.getUint32(0, true) !== kennzahl(dreiecke) || v.getUint32(4, true) !== dreiecke.length || !(Math.abs(v.getFloat64(8, true) - lage) < LUFT)) return null;
    try {
      return new Maske(b, dreiecke);
    } catch {
      return null;
    }
  }
  /** Gegenstück zu `lies`, für das Werkzeug. `bleibt(liste, teil)`: je Dreieck 1 oder 0 */
  static schreib({ dreiecke, lage }: Stand, bleibt: (liste: number, teil: number) => ArrayLike<number> | null): Uint8Array {
    const n = dreiecke.length, teile: Uint8Array[] = [], kopf = new DataView(new ArrayBuffer(KOPF + LISTEN * 4));
    kopf.setUint32(0, kennzahl(dreiecke), true);
    kopf.setUint32(4, n, true);
    kopf.setFloat64(8, lage, true);
    for (let l = 0; l < LISTEN; l++) {
      const z = new Uint8Array(Math.ceil(n / 4)), bits: number[] = [];
      for (let t = 0; t < n; t++) {
        const m = bleibt(l, t);
        let da = 0;
        if (m) for (let i = 0; i < dreiecke[t]!; i++) da += m[i]!;
        const art = !da ? FEHLT : da === dreiecke[t] ? GANZ : TEILS;
        z[t >> 2]! |= art << ((t & 3) * 2);
        if (art === TEILS) for (let i = 0; i < dreiecke[t]!; i += 8) {
          let byte = 0;
          for (let k = 0; k < 8 && i + k < dreiecke[t]!; k++) byte |= m![i + k]! << k;
          bits.push(byte);
        }
      }
      kopf.setUint32(KOPF + l * 4, bits.length, true);
      teile.push(z, Uint8Array.from(bits));
    }
    const out = new Uint8Array(teile.reduce((s, q) => s + q.length, kopf.byteLength));
    out.set(new Uint8Array(kopf.buffer));
    teile.reduce((o, q) => (out.set(q, o), o + q.length), kopf.byteLength);
    return out;
  }
  private art(liste: number, teil: number): number {
    return (this.zustand[liste]![teil >> 2]! >> ((teil & 3) * 2)) & 3;
  }
  /** Wo in der Liste die Maske jedes Teils beginnt */
  anfänge(liste: number): Uint32Array {
    const n = this.dreiecke.length, out = new Uint32Array(n);
    for (let t = 0, o = 0; t < n; t++) {
      out[t] = o;
      if (this.art(liste, t) === TEILS) o += (this.dreiecke[t]! + 7) >> 3;
    }
    return out;
  }
  /** Zahl der bleibenden Dreiecke eines Teils */
  zahl(liste: number, teil: number, anfang: number): number {
    const art = this.art(liste, teil), d = this.dreiecke[teil]!;
    if (art !== TEILS) return art === GANZ ? d : 0;
    let n = 0;
    for (let i = 0, { [liste]: b } = this.bits; i < (d + 7) >> 3; i++) for (let v = b![anfang + i]!; v; v &= v - 1) n++;
    return n;
  }
  /** Schreibt die bleibenden Dreiecke eines Teils nach `out` ab `o`. `ecken`: seine eigene Liste, die im Netz bei `erste` beginnt. Zurück kommt das neue Ende. */
  nimm(liste: number, teil: number, anfang: number, ecken: Ecken, erste: number, out: Uint16Array | Uint32Array, o: number): number {
    const art = this.art(liste, teil);
    if (art === FEHLT) return o;
    const b = this.bits[liste]!;
    for (let i = 0; i < this.dreiecke[teil]!; i++) if (art === GANZ || (b[anfang + (i >> 3)]! >> (i & 7)) & 1) {
      out[o++] = erste + ecken[i * 3]!;
      out[o++] = erste + ecken[i * 3 + 1]!;
      out[o++] = erste + ecken[i * 3 + 2]!;
    }
    return o;
  }
}

/**
 * Woraus Fassungen entstehen: das gebaute Netz, seine Zellen und je Teil, in der Ordnung der Liste, die Nummer in der Kachel, seine eigenen Ecken und wo sie im Netz beginnen.
 * Die ganze Liste hier zu behalten, brauchte achtmal so viel Speicher.
 */
export type Bau = { readonly form: THREE.BufferGeometry; readonly breit: boolean; readonly zelle: Zelle; readonly nummern: Uint16Array | Uint32Array; readonly ecken: readonly Ecken[]; readonly erste: Uint16Array | Uint32Array; /** Kasten jedes Teils, nach außen gerundet: sechs Zahlen in 255steln des Netzes */ readonly kästen: Uint8Array };
/** Ein Teil in der gebauten Liste: Größe und Stelle */
type Stelle = { readonly key: number; readonly leine: boolean; readonly k: number; readonly ecken: number };
/**
 * Ab so vielen Ecken zerfällt eine Zelle in Viertel, und mit weniger werden vier wieder eine.
 * Aus der Mitte ragt am meisten über den Rand. Von weit her und im Schatten ist fast alles zu sehen, aus der Nähe sind es wenige Netze: Dort lohnen nur große.
 */
const voll = (liste: number): number => (liste > 0 && liste < BILD.length - 1 ? bild.fein.zelle : 18000), ENG = 16;
/** Zweites Netz auf den Ecken einer Kachel, das nur die Dreiecke einer Liste zeichnet. Ändern sich Abstand oder Tageszeit, entsteht ein neues. */
export class Fassung {
  readonly mesh: Streckennetz;
  readonly bild: Strecken;
  readonly schatten: Strecken;
  readonly at: THREE.Vector3;
  /** Nummer der Liste im Paket */
  readonly liste: number;
  /** Wie im Gebauten. Geteilt wird aber nach dem, was bleibt. */
  readonly zelle: Zelle;
  /** Zeichnet sie gerade statt des Gebauten? */
  an = false;
  /** So viele Bilder lang wurde sie nicht gebraucht. */
  müßig = 0;
  private constructor({ form }: Bau, index: Uint16Array | Uint32Array, liste: number, zelle: Zelle, material: THREE.Material, at: THREE.Vector3) {
    this.liste = liste;
    this.zelle = zelle;
    this.at = at;
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(form.attributes)) g.setAttribute(name, a);
    g.setIndex(einmal(new THREE.BufferAttribute(index, 1)));
    g.boundingBox = form.boundingBox;
    g.boundingSphere = form.boundingSphere;
    this.mesh = new Streckennetz(g, material);
    this.mesh.visible = false;
    this.bild = new Strecken(index.BYTES_PER_ELEMENT);
    this.schatten = new Strecken(index.BYTES_PER_ELEMENT);
    this.mesh.teile(this.bild, this.schatten);
  }
  /** Was ihre Liste auf der Grafikkarte belegt */
  get bytes(): number {
    return this.mesh.geometry.index!.count * this.bild.bytes;
  }
  /** Gibt die Liste auf der Grafikkarte frei. Die Ecken gehören dem Gebauten und bleiben. */
  fort(): void {
    const g = this.mesh.geometry;
    this.mesh.removeFromParent();
    for (const name of Object.keys(g.attributes)) g.deleteAttribute(name);
    g.dispose();
  }
  /** Stellt die Dreiecke zusammen, in Häppchen von `bissen` Teilen. */
  static *falte(bau: Bau, maske: Maske, liste: number, material: THREE.Material, at: THREE.Vector3, bissen: number): Generator<boolean, Fassung> {
    const { nummern } = bau, wo = maske.anfänge(liste), grenze = voll(liste);
    let o = 0, k = 0, getan = 0;
    // Was von jeder kleinsten Zelle bleibt, in der Ordnung der Liste
    const reste = new Map<Zelle, { readonly teile: Stelle[]; readonly ecken: number }>();
    const zähle = function* (z: Zelle): Generator<boolean, number> {
      let ecken = 0;
      const teile: Stelle[] = [];
      if (z.folge) for (let i = 0, { keys, leinen } = z.folge; i < keys.length; i++, k++) {
        const nr = nummern[k]!, n = maske.zahl(liste, nr, wo[nr]!) * 3;
        if (n) teile.push({ key: keys[i]!, leine: i < leinen, k, ecken: n });
        ecken += n;
        if (++getan % bissen === 0) yield false;
      }
      for (const q of z.kinder) ecken += yield* zähle(q);
      reste.set(z, { teile, ecken });
      return ecken;
    };
    const out = new (bau.breit ? Uint32Array : Uint16Array)(yield* zähle(bau.zelle)), unter = (z: Zelle): Stelle[] => (z.folge ? reste.get(z)!.teile : z.kinder.flatMap(unter));
    const box = bau.form.boundingBox!, maß = box.getSize(new THREE.Vector3()).divideScalar(255), { kästen } = bau;
    const schreib = function* (z: Zelle, eins: boolean): Generator<boolean, Zelle> {
      if (!z.folge && !(eins && reste.get(z)!.ecken <= grenze)) {
        const kinder: Zelle[] = [];
        // Großes und Kleines bleiben getrennt: Aus der Ferne ist nur das Große zu sehen.
        for (const q of z.kinder) kinder.push(yield* schreib(q, true));
        return { box: z.box, folge: null, kinder };
      }
      const teile = unter(z);
      if (!z.folge) teile.sort(reihe);
      return yield* viertle(teile, z.box);
    };
    const viertle = function* (teile: Stelle[], kasten: THREE.Box3): Generator<boolean, Zelle> {
      const { min, max } = kasten, breit = Math.max(max.x - min.x, max.z - min.z);
      if (breit >= ENG * 2 && teile.reduce((n, t) => n + t.ecken, 0) > grenze) {
        const viertel: { readonly teile: Stelle[]; readonly lo: number[]; readonly hi: number[] }[] = [0, 1, 2, 3].map(() => ({ teile: [], lo: [255, 255, 255], hi: [0, 0, 0] })), mx = ((min.x + max.x) / 2 - box.min.x) / maß.x, mz = ((min.z + max.z) / 2 - box.min.z) / maß.z;
        for (const t of teile) {
          const b = t.k * 6, v = viertel[((kästen[b]! + kästen[b + 3]!) / 2 > mx ? 1 : 0) + ((kästen[b + 2]! + kästen[b + 5]!) / 2 > mz ? 2 : 0)]!;
          v.teile.push(t);
          for (let i = 0; i < 3; i++) {
            v.lo[i] = Math.min(v.lo[i]!, kästen[b + i]!);
            v.hi[i] = Math.max(v.hi[i]!, kästen[b + 3 + i]!);
          }
        }
        if (viertel.filter((v) => v.teile.length).length > 1) {
          yield false;
          const kinder: Zelle[] = [];
          for (const { teile, lo, hi } of viertel) if (teile.length) kinder.push(yield* viertle(teile, new THREE.Box3(new THREE.Vector3(...lo).multiply(maß).add(box.min), new THREE.Vector3(...hi).multiply(maß).add(box.min))));
          return { box: kasten, folge: null, kinder };
        }
      }
      const ab = o, ends = new Uint32Array(teile.length);
      for (const [i, t] of teile.entries()) {
        const nr = nummern[t.k]!;
        ends[i] = o = maske.nimm(liste, nr, wo[nr]!, bau.ecken[t.k]!, bau.erste[t.k]!, out, o);
        if (++getan % bissen === 0) yield false;
      }
      return { box: kasten, folge: { keys: Float32Array.from(teile, (t) => t.key), ends, leinen: teile.filter((t) => t.leine).length, ab }, kinder: [] };
    };
    return new Fassung(bau, out, liste, yield* schreib(bau.zelle, false), material, at);
  }
}
