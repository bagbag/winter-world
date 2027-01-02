import * as THREE from 'three';
import { kugel } from './huelle.ts';

/**
 * Was die Grafikkarte einmal hat, liegt sonst ein zweites Mal im Hauptspeicher. Am iPhone ist der knapp, und zu viel davon beendet die Seite.
 * Hier steht, wie es sparsam hinüberkommt und die Kopie danach verschwindet.
 */

/**
 * Schmalere Zahlen für ein gebackenes Netz: 36 statt 52 Byte je Ecke. Farbe und `aMat` haben halbe Genauigkeit, auf ein Zweitausendstel genau, Normalen 16 Bit.
 * Shader lesen beides wie zuvor. Die vierte Zahl der Farbe füllt nur auf, denn Grafikkarten wollen Vielfache von vier Byte.
 */
export function packen<T extends THREE.BufferGeometry>(g: T): T {
  const { normal, color, aMat } = g.attributes;
  if (normal?.array instanceof Float32Array) {
    const a = normal.array, n = normal.count, o = new Int16Array(n * 4);
    for (let i = 0, j = 0; j < o.length; i += 3, j += 4) {
      o[j] = Math.round(a[i]! * 32767);
      o[j + 1] = Math.round(a[i + 1]! * 32767);
      o[j + 2] = Math.round(a[i + 2]! * 32767);
    }
    g.setAttribute('normal', new THREE.BufferAttribute(o, 4, true));
  }
  // Halbe Genauigkeit erkennt three nur an diesem Feld. Ältere Browser haben es nicht und behalten die breiten Zahlen.
  if (typeof Float16Array !== 'undefined')
    for (const [name, a] of [['color', color], ['aMat', aMat]] as const) if (a?.array instanceof Float32Array) {
      const von = a.array, n = a.count, z = a.itemSize, o = new Float16Array(n * 4).fill(1);
      for (let i = 0; i < n; i++) for (let k = 0; k < z; k++) o[i * 4 + k] = von[i * z + k]!;
      // Die Typen von three kennen das Feld noch nicht.
      g.setAttribute(name, new THREE.BufferAttribute(o as unknown as THREE.TypedArray, 4));
    }
  return g;
}

/** Für Netze, deren Ecken niemand mehr liest oder ändert. Ihre Zahl (`count`), Kasten und Kugel bleiben bekannt. */
export function ablegen<T extends THREE.BufferGeometry>(g: T): T {
  // Danach ließe sich beides nicht mehr ausrechnen, und three braucht die Kugel bei jeder Sichtprüfung.
  kugel(g);
  for (const a of [...Object.values(g.attributes), g.index]) if (a instanceof THREE.BufferAttribute && a.usage === THREE.StaticDrawUsage) einmal(a);
  return g;
}
/** Dasselbe für ein einzelnes Feld */
export const einmal = (a: THREE.BufferAttribute): THREE.BufferAttribute => a.onUpload(leeren);
function leeren(this: THREE.BufferAttribute): void {
  this.array = new (this.array.constructor as Float32ArrayConstructor)(0);
}
/** Dasselbe für Werte in einer Textur, die sich nie ändern */
export function abgeben<T extends THREE.DataTexture>(t: T): T {
  t.onUpdate = () => ((t.image as { data: unknown }).data = null);
  return t;
}
/** Legt eine Form ins Sammelnetz, samt Kasten und Kugel: `BatchedMesh` rechnete beides sonst selbst aus der Liste ihrer Ecken. Jede Ecke muss darin vorkommen. */
export function dazu(b: THREE.BatchedMesh, form: THREE.BufferGeometry): number {
  kugel(form);
  return b.addGeometry(form);
}
/** Dasselbe für ein Sammelnetz, dem keine Form mehr folgt */
export function ablegenAlle(b: THREE.BatchedMesh, formen: number): void {
  const box = new THREE.Box3(), s = new THREE.Sphere(), alle = new THREE.Box3();
  for (let i = 0; i < formen; i++) {
    b.getBoundingSphereAt(i, s);
    alle.union(b.getBoundingBoxAt(i, box)!);
  }
  // Wo im Raum die Formen liegen, fragt im Sammelnetz niemand. Beides muss nur da sein, sonst rechnet three es aus allen Ecken.
  b.geometry.boundingBox = alle;
  b.geometry.boundingSphere = alle.getBoundingSphere(new THREE.Sphere());
  ablegen(b.geometry);
}

const ALT = new THREE.Color();
/** Farbe eines Teils im Sammelnetz. Bleibt sie, wird nichts hochgeladen. */
export function färbe(b: THREE.BatchedMesh, i: number, { r, g, b: blau }: THREE.Color): void {
  b.getColorAt(i, ALT);
  if (ALT.r !== Math.fround(r) || ALT.g !== Math.fround(g) || ALT.b !== Math.fround(blau)) b.setColorAt(i, ALT.setRGB(r, g, blau));
}

/**
 * Stift für eine Leinwand, die nur beim Aufbau bemalt wird. Gemalt wird im Hauptspeicher: Sonst malt Chrome mit der Grafikkarte, und viele
 * Striche nacheinander können sie auf Telefonen so lange aufhalten, bis der Browser der Seite die Grafik nimmt (vermutlich am Pixel 7, siehe `see/ice.ts`).
 */
export const stift = (c: HTMLCanvasElement, o?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D => c.getContext('2d', { ...o, willReadFrequently: true })!;
/** Textur einer Leinwand, die fertig bemalt ist und sich nie ändert */
export function abzug(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.onUpdate = () => (c.width = c.height = 0);
  return t;
}
/**
 * Textur von einer bemalten Leinwand, die nur zum Hochladen besteht. `male` malt jedes Mal alles, denn nach einem Wechsel ist die Leinwand wieder leer.
 * Zurück kommt neben der Textur `neu`: noch einmal malen, etwa in der anderen Sprache.
 */
export function bogen(w: number, h: number, male: (g: CanvasRenderingContext2D) => void, o?: CanvasRenderingContext2DSettings): { readonly tex: THREE.CanvasTexture; readonly neu: () => void } {
  const c = document.createElement('canvas'), tex = abzug(c), neu = (): void => {
    c.width = w;
    c.height = h;
    male(stift(c, o));
    tex.needsUpdate = true;
  };
  neu();
  return { tex, neu };
}
