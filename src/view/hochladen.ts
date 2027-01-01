import * as THREE from 'three';

/**
 * Was je Bild neu zur Grafikkarte muss, geht hinüber, bevor der erste Durchgang beginnt, und nur, was sich geändert hat.
 * Grafikkarten in Telefonen zeichnen in Kacheln: Kommt mitten im Bild etwas Neues, müssen sie unterbrechen oder alles doppelt halten.
 */
type Laden = (gl: THREE.WebGLRenderer) => void;
/** Nur schwach gehalten: Mit ihrer Welt dürfen auch ihre Netze verschwinden. */
const netze = new Set<WeakRef<THREE.Object3D>>(), laden = new WeakMap<THREE.Object3D, Laden>(), texturen = new Map<THREE.Texture, number>();

/** `f` stellt für `o` alles bereit und läuft vor jedem Bild, in dem es gezeigt wird. Die Lagen in der Welt stimmen dann schon. */
export function vorJedemBild(o: THREE.Object3D, f: Laden): void {
  netze.add(new WeakRef(o));
  laden.set(o, f);
}
/** Für Texturen, die so lange leben wie die Seite und sich oft ändern */
export const vorab = (...t: readonly THREE.Texture[]): void => t.forEach((q) => texturen.set(q, 0));

const gezeigt = (o: THREE.Object3D | null, szene: THREE.Scene): boolean => {
  for (; o?.visible; o = o.parent) if (o === szene) return true;
  return false;
};
/** Einmal je Bild, vor allen Durchgängen */
export function hochladen(gl: THREE.WebGLRenderer, szene: THREE.Scene): void {
  for (const w of netze) {
    const o = w.deref();
    if (!o) netze.delete(w);
    else if (gezeigt(o, szene)) laden.get(o)!(gl);
  }
  for (const [t, stand] of texturen) if (t.version !== stand) {
    texturen.set(t, t.version);
    gl.initTexture(t);
  }
}

const AUS = new THREE.Box2();
/** So viele unveränderte Byte gehen lieber mit, als dass es dafür einen weiteren Aufruf gäbe. */
const LÜCKE = 16384;
/**
 * Zahlen in einer Textur, von der nur geänderte Zeilen hinübergehen: Kommazahlen zu viert je Bildpunkt oder ganze Zahlen einzeln.
 * Sie wächst nach unten, alles bleibt dabei an seinem Platz. three kann solche Streifen nur zeilenweise, mit einem Aufruf für jede.
 */
export class Zeilen {
  textur!: THREE.DataTexture;
  private daten: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;
  /** Dieselben Zahlen noch einmal als Herkunft. Sie darf die Grafikkarte nie gesehen haben, sonst kopiert three dort statt von hier. */
  private quelle!: THREE.DataTexture;
  private readonly breite: number;
  /** Zahlen je Zeile */
  private readonly zeile: number;
  /** Geänderte Streifen: erste Zeile, Zeile danach, … */
  private readonly streifen: number[] = [];
  private neu = true;

  constructor(art: 'komma' | 'ganz', breite: number) {
    this.breite = breite;
    this.zeile = art === 'komma' ? breite * 4 : breite;
    this.daten = art === 'komma' ? new Float32Array(this.zeile) : new Uint32Array(this.zeile);
    this.lege();
  }
  private lege(): void {
    const { daten: d, breite } = this, h = d.length / this.zeile, komma = d instanceof Float32Array;
    const t = (): THREE.DataTexture => new THREE.DataTexture(d, breite, h, komma ? THREE.RGBAFormat : THREE.RedIntegerFormat, komma ? THREE.FloatType : THREE.UnsignedIntType);
    this.textur = t();
    this.quelle = t();
    this.textur.needsUpdate = this.neu = true;
  }
  /** Platz für so viele Zahlen. Wer wächst, bekommt eine neue `textur`. */
  platz(zahlen: number): void {
    const { daten: alt } = this;
    if (zahlen <= alt.length) return;
    let n = alt.length;
    while (n < zahlen) n *= 2;
    this.daten = alt instanceof Float32Array ? new Float32Array(n) : new Uint32Array(n);
    this.daten.set(alt);
    this.textur.dispose();
    this.lege();
  }
  /** Die `n` Zahlen ab `von` in `aus` kommen an Stelle `nach`, alle in dieselbe Zeile. */
  setze(nach: number, aus: ArrayLike<number>, von: number, n: number): void {
    const d = this.daten;
    for (let k = 0; k < n; k++) if (d[nach + k] !== aus[von + k]) {
      for (; k < n; k++) d[nach + k] = aus[von + k]!;
      this.ändert(Math.floor(nach / this.zeile));
    }
  }
  private ändert(z: number): void {
    const { streifen: s } = this, n = s.length, lücke = LÜCKE / (this.zeile * 4);
    if (n && z >= s[n - 2]! && z <= s[n - 1]! + lücke) s[n - 1] = Math.max(s[n - 1]!, z + 1);
    else s.push(z, z + 1);
  }
  lade(gl: THREE.WebGLRenderer): void {
    const { streifen: s } = this;
    if (this.neu) {
      // Beim Aufwärmen kann sie schon leer hinübergegangen sein, dann hielte three sie für aktuell.
      this.textur.needsUpdate = true;
      gl.initTexture(this.textur);
    } else for (let k = 0; k < s.length; k += 2) {
      AUS.min.set(0, s[k]!);
      AUS.max.set(this.breite, s[k + 1]!);
      gl.copyTextureToTexture(this.quelle, this.textur, AUS, AUS.min);
    }
    this.neu = false;
    s.length = 0;
  }
}
