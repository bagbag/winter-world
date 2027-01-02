import * as THREE from 'three';
import { NUR_SCHATTEN, QUALITY } from './engine.ts';
import type { Bund, Part } from './geo.ts';
import { Zeilen, vorJedemBild } from './hochladen.ts';
import { kasten } from './huelle.ts';
import type { SunShadow } from './shadows.ts';
import type { View } from './view.ts';

/**
 * Wie fein eine Qualitätsstufe zeichnet; die Werte stehen in `QUALITY`. Alles gilt je Bild und darf jederzeit wechseln.
 * `ganz` ist auf 0 aus: Dann bleibt jedes Teil, das nicht ohnehin nach `teile` geht.
 * Schatten wirft davon nur, was dafür dick genug ist (`kleinsterWerfer`).
 */
export type Fein = {
  /** Kleinstes Teil in Bildpunkten: Unbewegtes und Kleinkram. In der Entfernung `weit` ist es doppelt so groß, näher kaum größer: Aus der Totale zählt ein Balken am Haus nicht, über der Stadt schon. Den Abstand misst die ganze Kachel, sonst fehlte dem halben Haus, was die andere Hälfte noch zeigt. */
  readonly teile: number;
  readonly weit: number;
  /** Kleinste Leine in Bildpunkten, ohne `weit`. An Seilen hängt etwas, Lücken darin sähe man: 0 zeichnet jede. */
  readonly leinen: number;
  /** Dasselbe für Teile, die sonst immer vollständig bleiben: Bewegtes und große feste Netze. */
  readonly ganz: number;
  /** Ab so vielen Ecken zerfällt eine Zelle in den Listen der mittleren Entfernung (`masken.ts`). Kleinere zeichnen weniger neben dem Bild, sind aber mehr einzelne Stücke. */
  readonly zelle: number;
  /** Gelände: erlaubter Fehler und kleinste Masche in Bildpunkten */
  readonly boden: number;
  readonly masche: number;
};
/** Das laufende Bild. `Stage` stellt es ein, gelesen wird es erst beim Zeichnen. Ohne Bühne (Tests, Aufwärmen) bleibt alles ganz. `Scenery` fragt schon vorher danach: `view` gilt dann bereits, `sonne` noch vom letzten Bild. */
export const bild: { view: View | null; sonne: SunShadow | null; fein: Fein } = { view: null, sonne: null, fein: QUALITY.mittel.fein };

/** So weit weicht der Schatten des letzten Bildes höchstens ab. */
const SPIEL = 5;
/** Kann von dem, was hier steht, in diesem Bild etwas zu sehen sein, es selbst oder sein Schatten? Sonst braucht es niemand aufzustellen. */
export const dabei = (x: number, y: number, z: number, r: number): boolean => {
  const { view, sonne } = bild;
  return !view || !sonne || view.cut || view.sieht(x, y, z, r + SPIEL) || sonne.trifft(x, y, z, r + SPIEL);
};

/** Merkt sich, wofür eine Auswahl entstand. Wer selbst noch etwas wechselt, wählt trotzdem neu. */
export class Gewählt {
  private alt: readonly unknown[] = [];
  /** Muss die Auswahl neu entstehen? `zudem`: was für sie außer Blick, Sonne und Stufe zählt */
  veraltet(sonne: SunShadow | null, zudem?: unknown): boolean {
    const { alt } = this;
    if (sonne && alt[0] === sonne && alt[1] === sonne.stand && alt[2] === bild.fein && alt[3] === zudem) return false;
    this.alt = [sonne, sonne?.stand, bild.fein, zudem];
    return true;
  }
}

/**
 * Teile einer Form: Größe und letzte Ecke im Netz. Vorn stehen die `leinen` Leinen von der dünnsten zur dicksten, dahinter alles andere vom größten zum kleinsten.
 * So bleibt, was zu zeichnen ist, ein Stück am Stück (`anfang` bis `ecken`), obwohl für Leinen eine eigene Grenze gilt.
 */
export type Folge = { readonly keys: Float32Array; readonly ends: Uint32Array; readonly leinen: number; /** Hier beginnt die Liste. */ readonly ab: number };
export type Keyed = { readonly p: Part; readonly key: number; readonly leine: boolean; /** Nummer, nach der gestreut wurde */ readonly nr: number };

/** Fester, bei jedem Start gleicher Streuwert je Bauteil */
const scatter = (i: number): number => {
  const h = Math.imul(i ^ (i >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
};
/**
 * Größe eines Teils, um ±25 % gestreut: Aus einem Zaun verschwindet eine Latte nach der anderen, nie der ganze Zaun. Leinen streuen nicht, sonst fehlten mitten im Seil Stücke. Leuchtendes bleibt länger, es strahlt über seinen Bildpunkt hinaus.
 * Ein Bund zählt als Ganzes, und zwar etwas mehr als sein größtes Teil: Vom Fachwerk sieht man das Muster noch, wenn einzelne Balken kaum einen Bildpunkt breit sind.
 * `nummer`: danach wird gestreut, ohne zählt die Stelle in `parts`.
 */
export const bewerte = (parts: readonly Part[], nummer: (i: number) => number = (i) => i): Keyed[] => {
  const leinen = findeLeinen(parts), bunde = new Map<Bund, { size: number; streu: number }>();
  parts.forEach(({ bund, size }, i) => {
    if (!bund) return;
    const b = bunde.get(bund);
    if (b) b.size = Math.max(b.size, size);
    else bunde.set(bund, { size: Math.max(size, bund.weite ?? 0), streu: 1.1 + 0.4 * scatter(nummer(i) + 1) });
  });
  return parts.map((p, i) => {
    const b = p.bund && bunde.get(p.bund), leine = !b && leinen.has(p), nr = nummer(i);
    return { p, key: b ? b.size * b.streu : p.size * (1 + Math.abs(p.glow) * 0.8) * (leine ? 1 : 0.75 + 0.5 * scatter(nr + 1)), leine, nr };
  });
};
export const reihe = (a: Pick<Keyed, 'key' | 'leine'>, b: Pick<Keyed, 'key' | 'leine'>): number => (a.leine !== b.leine ? (a.leine ? -1 : 1) : a.leine ? a.key - b.key : b.key - a.key);

/** Dicker ist kein Seil mehr, kürzer sind es Haken, Bügel und Ringe. Ab `LANG` mal so lang wie dick gilt auch ein einzelnes Stück als Leine. */
const DICK = 0.8, KURZ = 3, LANG = 40;
/** Seile, Leinen und Girlanden: dünn und rund, sehr lang oder aus gleichen Stücken, die Ende an Ende ohne scharfen Knick weiterlaufen; sie dürfen sich um gut ihre halbe Dicke überlappen. */
function findeLeinen(parts: readonly Part[]): Set<Part> {
  const out = new Set<Part>(), lang = new Map<Part, number>(), nach = new Map<Part, Part[]>(), enden = new Map<string, { p: Part; at: THREE.Vector3; d: THREE.Vector3 }[]>();
  for (const p of parts) {
    if (p.size > DICK) continue;
    const b = kasten(p.shape), e = p.at.elements, l = [0, 1, 2].map((k) => (b.max.getComponent(k) - b.min.getComponent(k)) * Math.hypot(e[k * 4]!, e[k * 4 + 1]!, e[k * 4 + 2]!));
    const long = Math.max(...l), k = l.indexOf(long);
    if (long < p.size * 1.05 || Math.min(...l) < p.size * 0.6) continue;
    if (long > p.size * LANG) out.add(p);
    lang.set(p, long);
    nach.set(p, []);
    const mid = b.getCenter(new THREE.Vector3()).applyMatrix4(p.at), d = new THREE.Vector3(e[k * 4]!, e[k * 4 + 1]!, e[k * 4 + 2]!).normalize();
    for (const s of [-1, 1]) {
      const at = mid.clone().addScaledVector(d, (s * long) / 2), own = { p, at, d: d.clone().multiplyScalar(s) }, nah = p.size * 0.6;
      // Zellen der Weite 1: Was in Reichweite liegt, steckt in höchstens acht davon.
      for (let x = Math.floor(at.x - nah); x <= Math.floor(at.x + nah); x++)
        for (let y = Math.floor(at.y - nah); y <= Math.floor(at.y + nah); y++)
          for (let z = Math.floor(at.z - nah); z <= Math.floor(at.z + nah); z++)
            for (const o of enden.get(`${x}/${y}/${z}`) ?? [])
              if (o.d.dot(own.d) < -0.5 && o.at.distanceTo(at) <= nah && Math.abs(o.p.size - p.size) < p.size * 0.1 && o.p.r === p.r && o.p.g === p.g && o.p.b === p.b) nach.get(p)!.push(o.p), nach.get(o.p)!.push(p);
      const k = `${Math.floor(at.x)}/${Math.floor(at.y)}/${Math.floor(at.z)}`;
      enden.get(k)?.push(own) ?? enden.set(k, [own]);
    }
  }
  // Jede Kette einmal ablaufen und messen
  const da = new Set<Part>();
  for (const p of nach.keys()) {
    if (da.has(p) || !nach.get(p)!.length) continue;
    const kette = [p];
    da.add(p);
    for (const q of kette) for (const o of nach.get(q)!) if (!da.has(o)) da.add(o), kette.push(o);
    if (kette.reduce((n, q) => n + lang.get(q)!, 0) >= KURZ) for (const q of kette) out.add(q);
  }
  return out;
}
export const folge = (sorted: readonly Keyed[], ab = 0): Folge => {
  const ends = new Uint32Array(sorted.length);
  let n = ab;
  sorted.forEach((q, k) => (ends[k] = n += q.p.shape.getAttribute('position').count));
  return { keys: Float32Array.from(sorted, (q) => q.key), ends, leinen: sorted.filter((q) => q.leine).length, ab };
};
/** Bauteile einer einzelnen Form ordnen */
export function ordnen(parts: readonly Part[]): { readonly parts: Part[]; readonly folge: Folge } {
  const sorted = bewerte(parts).sort(reihe);
  return { parts: sorted.map((q) => q.p), folge: folge(sorted) };
}
/** Hier beginnen die Leinen, die dicker als `size` sind. */
export function anfang({ keys, ends, leinen, ab }: Folge, size: number): number {
  let i = 0;
  while (i < leinen && keys[i]! <= size) i++;
  return i ? ends[i - 1]! : ab;
}
/** Hier enden die übrigen Teile, die größer als `size` sind. */
export function ecken({ keys, ends, leinen, ab }: Folge, size: number): number {
  let lo = leinen, hi = keys.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (keys[m]! > size) lo = m + 1;
    else hi = m;
  }
  return lo ? ends[lo - 1]! : ab;
}
/** Kleinste Größe in Welteinheiten, die in diesem Abstand noch gezeichnet wird, und dasselbe für Leinen */
export const imBild = (d: number, punkte: number): number => d * (bild.view?.px ?? 0) * punkte * (1 + (d / bild.fein.weit) ** 2);
export const leineImBild = (d: number): number => d * (bild.view?.px ?? 0) * bild.fein.leinen;

/** So viele Schattenpunkte dick muss ein Schattenwerfer mindestens sein. Dünneres trifft die Schattenkarte zu selten. */
const SCHATTEN = 0.5;
/** So viele Bildpunkte neben dem Gebauten darf eine Fassung aus `masken.ts` liegen. Sie lässt nur weg, was man nicht sieht. */
const VERSATZ = 0.5;
/** Was davon in diesem Abstand in Welteinheiten bleibt */
export const genau = (d: number): number => d * bild.view!.px * VERSATZ;
/** Dasselbe für die Schattenkarte, mit ihrem wirklichen Punkt */
export const genauImSchatten = (): number => (bild.sonne?.texel ?? 0) * SCHATTEN;
/** Die Grenze wächst stetig mit dem Abstand zum Blickpunkt: Beim Zoomen geht ein Schatten nach dem anderen, beim Schwenken keiner. */
export const kleinsterWerfer = (): number => (bild.sonne?.punkt ?? 0) * SCHATTEN;

/** Netz, das nur in die Schattenkarte zeichnet, mit eigener Auswahl: Auch Unsichtbares kann ins Bild schatten. */
export function nurSchatten(m: THREE.Mesh): void {
  m.castShadow = true;
  m.layers.set(NUR_SCHATTEN);
}

/** Womit `BatchedMesh` zeichnet. three gibt es nicht nach außen. */
type Innen = {
  _multiDrawCount: number; _multiDrawBytesPerElement: number; _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _indirectTexture: THREE.DataTexture; _matricesTexture: THREE.DataTexture; _colorsTexture: THREE.DataTexture | null;
  readonly _instanceInfo: readonly { readonly visible: boolean; readonly active: boolean; readonly geometryIndex: number }[]; readonly _geometryInfo: readonly { readonly start: number; readonly count: number }[];
};
/** Von welcher bis zu welcher Ecke ein Teil gezeichnet wird */
export type Strecke = { ab: number; bis: number };
export const GANZ: Strecke = { ab: 0, bis: Infinity }, NICHTS: Strecke = { ab: 0, bis: 0 };
const STRECKE: Strecke = { ab: 0, bis: 0 };
/**
 * Weitere `je` Kommazahlen je Teil aus `daten`, eine Zeile je Teil. Im Shader gilt für die Zeile dieselbe Nummer wie für die Lage.
 * `stand` ist je Teil eine andere Zahl, sobald sich seine Werte ändern: So viele Werte in jedem Bild zu vergleichen, kostete mehr als alles andere hier.
 * `gruppe` (0 bis unter `gruppen`) legt zusammen, was im selben Bild neu wird. So geht es in wenigen Streifen hinüber und das übrige bleibt.
 */
export type Beilage = { readonly je: number; readonly daten: () => Float32Array; readonly textur: { value: THREE.DataTexture }; readonly stand: (i: number) => number; readonly gruppen: number; readonly gruppe: (i: number) => number };
/** Bildpunkte je Zeile. Die Shader fragen die Textur nach ihrer Breite. */
const BREITE = 64;
/** Was ein Durchgang zeichnet: Strecken im Netz, in der Reihenfolge der Teile, und wo deren Lagen stehen */
class Durchgang {
  starts = new Int32Array(0);
  counts = new Int32Array(0);
  n = 0;
  readonly plätze = new Zeilen('ganz', BREITE);
  private teile = new Int32Array(0);
  leere(zahl: number): void {
    if (this.starts.length < zahl) [this.starts, this.counts, this.teile] = [new Int32Array(zahl), new Int32Array(zahl), new Int32Array(zahl)];
    this.n = 0;
  }
  /** Nimmt auf, was von Teil `i` zu zeichnen ist. false: nichts */
  nimmt(i: number, { ab, bis }: Strecke, { start, count }: { readonly start: number; readonly count: number }, bytes: number): boolean {
    const c = Math.min(count, bis) - ab;
    if (c <= 0) return false;
    this.starts[this.n] = (start + ab) * bytes;
    this.counts[this.n] = c;
    this.teile[this.n++] = i;
    return true;
  }
  verweist(platz: Int32Array): void {
    this.plätze.platz(this.n);
    for (let k = 0; k < this.n; k++) this.plätze.setze(k, platz, this.teile[k]!, 1);
  }
}
/**
 * Stellt vor jedem Bild zusammen, welche Ecken jedes Teil eines Sammelnetzes wirklich braucht, im Bild und im Schatten getrennt. `form` ist die Kennung seiner Form, `vorher` läuft einmal davor.
 * Ersetzt Liste und Sichtprüfung von three, die im Schatten nur den Lichtkasten kennt. Braucht ein Durchgang kein Teil, entfällt der Aufruf.
 *
 * Zur Grafikkarte gehen nur Lagen, Farben und Beilage der Teile, die einer der beiden Durchgänge zeigt, lückenlos hintereinander. Die vollen Texturen von three bleiben hier im Speicher,
 * dort liest und schreibt sie jeder wie gewohnt; nur während ein Durchgang das Netz zeichnet, stehen die dichten an ihrer Stelle. Die Liste von three braucht niemand.
 */
export function sieben(b: THREE.BatchedMesh, braucht: (i: number, schatten: boolean, form: number) => Strecke, vorher?: () => void, beilage?: Beilage): void {
  const l = b as unknown as Innen;
  if (!(l._multiDrawCounts instanceof Int32Array && l._multiDrawStarts instanceof Int32Array && l._indirectTexture && l._matricesTexture && '_colorsTexture' in l && Array.isArray(l._instanceInfo) && Array.isArray(l._geometryInfo))) throw new Error('BatchedMesh von three hat sich geändert, siehe fein.ts');
  const imBild = new Durchgang(), imSchatten = new Durchgang(), lagen = new Zeilen('komma', BREITE), farben = l._colorsTexture && new Zeilen('komma', BREITE), mit = beilage && new Zeilen('komma', beilage.je / 4);
  /** Was einer der beiden zeigt, und je Teil sein Platz in den dichten Texturen */
  let gezeigt = new Int32Array(0), platz = gezeigt;
  /** Wessen Beilage an einem Platz liegt und in welchem Stand */
  const liegt: number[] = [], stand: number[] = [];
  let bereit = false, bytes = 1, echte: Pick<Innen, '_matricesTexture' | '_colorsTexture'> | null = null;
  const stelle = (gl: THREE.WebGLRenderer): void => {
    vorher?.();
    const { _instanceInfo: teile, _geometryInfo: formen } = l, ganz = !bild.view, zahl = b.maxInstanceCount;
    if (platz.length < zahl) [gezeigt, platz] = [new Int32Array(zahl), new Int32Array(zahl)];
    bytes = b.geometry.index?.array.BYTES_PER_ELEMENT ?? 1;
    imBild.leere(zahl);
    imSchatten.leere(zahl);
    let n = 0;
    for (let i = 0; i < teile.length; i++) {
      const t = teile[i]!;
      if (!t.visible || !t.active) continue;
      // Nacheinander, denn eine Antwort gilt nur bis zur nächsten Frage.
      const id = t.geometryIndex, form = formen[id]!, zu = imBild.nimmt(i, ganz ? GANZ : braucht(i, false, id), form, bytes);
      if ((b.castShadow && imSchatten.nimmt(i, ganz ? GANZ : braucht(i, true, id), form, bytes)) || zu) gezeigt[n++] = i;
    }
    lege(n);
    imBild.verweist(platz);
    imSchatten.verweist(platz);
    for (const z of [imBild.plätze, imSchatten.plätze, lagen, farben, mit]) z?.lade(gl);
    if (mit) beilage!.textur.value = mit.textur;
    // Bleibt auch zwischen den Bildern stehen: `Engine` zeichnet dort Probedreiecke, und die leere Liste von three kennt die Grafikkarte nicht.
    l._indirectTexture = imBild.plätze.textur;
    bereit = true;
  };
  const lege = (n: number): void => {
    const m = l._matricesTexture.image.data as Float32Array, bunt = l._colorsTexture?.image.data as Float32Array, je = beilage?.je ?? 0, dazu = beilage?.daten();
    lagen.platz(n * 16);
    farben?.platz(n * 4);
    mit?.platz(n * je);
    for (let g = 0, p = 0; g < (beilage?.gruppen ?? 1); g++) for (let k = 0; k < n; k++) {
      const i = gezeigt[k]!;
      if (beilage && beilage.gruppe(i) !== g) continue;
      lagen.setze(p * 16, m, i * 16, 16);
      farben?.setze(p * 4, bunt, i * 4, 4);
      if (mit && (liegt[p] !== i || stand[p] !== beilage!.stand(i))) {
        mit.setze(p * je, dazu!, i * je, je);
        liegt[p] = i;
        stand[p] = beilage!.stand(i);
      }
      platz[i] = p++;
    }
  };
  const nimm = (gl: THREE.WebGLRenderer, d: Durchgang): void => {
    // Ohne Bühne, oder es zeichnet jemand an `Engine` vorbei
    if (!bereit || !bild.view) stelle(gl);
    echte ??= { _matricesTexture: l._matricesTexture, _colorsTexture: l._colorsTexture };
    l._indirectTexture = d.plätze.textur;
    l._matricesTexture = lagen.textur;
    if (farben) l._colorsTexture = farben.textur;
    l._multiDrawStarts = d.starts;
    l._multiDrawCounts = d.counts;
    l._multiDrawCount = d.n;
    l._multiDrawBytesPerElement = bytes;
  };
  const zurück = (): void => {
    if (echte) Object.assign(l, echte);
    echte = null;
  };
  b.perObjectFrustumCulled = b.sortObjects = false;
  b.frustumCulled = true;
  b.intersectsFrustum = (f) => !bereit || !bild.view || (bild.sonne?.istLicht(f) ? imSchatten : imBild).n > 0;
  b.onBeforeRender = (gl) => nimm(gl, imBild);
  b.onBeforeShadow = (gl) => nimm(gl, imSchatten);
  b.onAfterRender = b.onAfterShadow = zurück;
  l._indirectTexture = imBild.plätze.textur;
  const { dispose } = b;
  b.dispose = () => {
    for (const z of [imBild.plätze, imSchatten.plätze, lagen, farben, mit]) z?.textur.dispose();
    return dispose.call(b);
  };
  vorJedemBild(b, stelle);
}
const KUGEL = new THREE.Sphere(), EINS = new THREE.Matrix4();
/** Einzelnes Netz, das three selbst prüft: In die Schattenkarte kommt es nur, wenn sein Schatten ins Bild fallen kann. three fragt dort allein nach dem Kasten des Lichts. */
export function schattetInsBild(m: THREE.Mesh): void {
  m.intersectsFrustum = (f) => {
    if (!f.intersectsObject(m)) return false;
    const { view, sonne } = bild;
    if (!view || !sonne?.istLicht(f)) return true;
    // Beide Kugeln kennt three spätestens seit der Frage davor.
    const { center: { x, y, z }, radius } = KUGEL.copy((m instanceof THREE.InstancedMesh ? m : m.geometry).boundingSphere!).applyMatrix4(m.matrixWorld);
    return sonne.trifft(x, y, z, radius);
  };
}
/** Sammelnetz, dessen Teile an ihrer Lage stehen: Was weder zu sehen ist noch ins Bild schattet, entfällt. Mit `formen` (je Form, nach Kennung) entfällt im Schatten, was dafür zu dünn ist, und nach `ganz` auch sonst zu Kleines, außer mit `alles`. */
export function sammelnetz(b: THREE.BatchedMesh, formen?: readonly Folge[], alles = false): void {
  const l = b as unknown as Innen, welt = b.matrixWorld.clone();
  // Je Teil: Mitte und Halbmesser in der Welt, Maßstab, Form. Bild und Schatten fragen dasselbe, und was ruht, auch im nächsten Bild noch. 0 in `gilt`: neu zu messen.
  let kugeln = new Float32Array(b.maxInstanceCount * 6), gilt = new Uint8Array(b.maxInstanceCount), schief = true;
  // Je Teil und Durchgang die letzte Antwort und zu welcher Auswahl sie gehört. Was ruht, wird bei ruhendem Blick nicht noch einmal gefragt.
  let antwort = new Float64Array(b.maxInstanceCount * 4), wann = new Uint32Array(b.maxInstanceCount * 2), jetzt = 0;
  const gewählt = new Gewählt();
  const { setMatrixAt } = b;
  // Die meisten Teile stehen, wo sie standen. Dann ist nichts neu zu messen.
  b.setMatrixAt = (i, m) => {
    const alt = l._matricesTexture.image.data as Float32Array, neu = m.elements;
    for (let k = 0, o = i * 16; k < 16; k++) if (alt[o + k] !== Math.fround(neu[k]!)) {
      gilt[i] = 0;
      return setMatrixAt.call(b, i, m);
    }
    return b;
  };
  const miss = (i: number, id: number): void => {
    b.getBoundingSphereAt(id, KUGEL);
    const e = l._matricesTexture.image.data as Float32Array, a = i * 16, o = i * 6, { x, y, z } = KUGEL.center;
    const k = Math.sqrt(Math.max(e[a]! ** 2 + e[a + 1]! ** 2 + e[a + 2]! ** 2, e[a + 4]! ** 2 + e[a + 5]! ** 2 + e[a + 6]! ** 2, e[a + 8]! ** 2 + e[a + 9]! ** 2 + e[a + 10]! ** 2));
    KUGEL.center.set(e[a]! * x + e[a + 4]! * y + e[a + 8]! * z + e[a + 12]!, e[a + 1]! * x + e[a + 5]! * y + e[a + 9]! * z + e[a + 13]!, e[a + 2]! * x + e[a + 6]! * y + e[a + 10]! * z + e[a + 14]!);
    KUGEL.radius *= k;
    if (schief) KUGEL.applyMatrix4(welt);
    kugeln[o] = KUGEL.center.x;
    kugeln[o + 1] = KUGEL.center.y;
    kugeln[o + 2] = KUGEL.center.z;
    kugeln[o + 3] = KUGEL.radius;
    kugeln[o + 4] = k;
    kugeln[o + 5] = id;
    gilt[i] = 1;
  };
  const frage = (i: number, schatten: boolean, id: number): Strecke => {
    const { view, sonne, fein } = bild, o = i * 6;
    const x = kugeln[o]!, y = kugeln[o + 1]!, z = kugeln[o + 2]!, r = kugeln[o + 3]!;
    if (schatten ? sonne && !sonne.trifft(x, y, z, r) : !view!.sieht(x, y, z, r)) return NICHTS;
    const f = formen?.[id];
    if (!f) return GANZ;
    const { pos } = view!, d = Math.max(0, Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2 + (z - pos.z) ** 2) - r), k = kugeln[o + 4]!, klein = fein.ganz && !alles, wirft = schatten ? kleinsterWerfer() : 0;
    STRECKE.ab = anfang(f, Math.max(wirft, klein ? leineImBild(d) : 0) / k);
    STRECKE.bis = ecken(f, Math.max(wirft, klein ? imBild(d, fein.ganz) : 0) / k);
    return STRECKE;
  };
  sieben(b, (i, schatten, id) => {
    const w = i * 2 + (schatten ? 1 : 0);
    if (!gilt[i] || kugeln[i * 6 + 5] !== id) {
      miss(i, id);
      wann[i * 2] = wann[i * 2 + 1] = 0;
    }
    if (wann[w] !== jetzt) {
      const { ab, bis } = frage(i, schatten, id);
      antwort[w * 2] = ab;
      antwort[w * 2 + 1] = bis;
      wann[w] = jetzt;
    }
    STRECKE.ab = antwort[w * 2]!;
    STRECKE.bis = antwort[w * 2 + 1]!;
    return STRECKE;
  }, () => {
    if (gewählt.veraltet(bild.sonne)) jetzt++;
    if (!welt.equals(b.matrixWorld)) {
      welt.copy(b.matrixWorld);
      gilt.fill(0);
    }
    schief = !welt.equals(EINS);
    if (gilt.length < b.maxInstanceCount) [kugeln, gilt, antwort, wann] = [new Float32Array(b.maxInstanceCount * 6), new Uint8Array(b.maxInstanceCount), new Float64Array(b.maxInstanceCount * 4), new Uint32Array(b.maxInstanceCount * 2)];
  });
}
