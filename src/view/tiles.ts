import * as THREE from 'three';
import { bewerte, bild, Gewählt, reihe, type Keyed } from './fein.ts';
import { cornersOf, type Geo, type Part } from './geo.ts';
import { kastenBei } from './huelle.ts';
import { ablegen } from './kopie.ts';
import { Ruhegruppe } from './ruhe.ts';
import { Strecken, Streckennetz, Streckenzug, streckenTiefe } from './strecken.ts';
import type { View } from './view.ts';
import { nimmGroße, wähleZellen, zellennetz, type Zelle } from './zellen.ts';

const SIZE = 80;
/** Dreiecke, ab denen eine Kachel in Viertel zerfällt: Kleinere Netze kommen meist mit 16 Bit je Nummer aus, das spart die Hälfte ihrer Liste. */
const DENSE = 80000;
/** Was abseits seiner Kachel liegt, weil es in Tischkoordinaten gebaut ist, kommt in große Felder. Es ist wenig, und jedes Netz kostet einen Aufruf. */
const WIDE = 400;
/** Ein Häppchen beim Nachreichen: so viele Teile, und das Achtfache an Ecken, bis wieder auf die Uhr gesehen wird. Auf langsamen Geräten etwa eine Millisekunde. */
const BISSEN = 256;
/** Sekunden, in denen nachgereichte Teile vom größten zum kleinsten erscheinen */
const ARRIVE = 1.2;

/** So viele nachgereichte Bauteile bilden höchstens ein Netz: mehr zu sortieren ruckelt. */
const CROWD = 12000;

/** Eigene Regel eines Orts, gefragt mit der Mitte seines Netzes */
type Seen = (at: THREE.Vector3) => boolean;
/**
 * Ein Netz aus Zellen. Eine Kachel hat eines oder einige aus dem Start und wenige aus den nachgereichten Orten.
 * `whole` umfasst alle Netze, die aus derselben Kachel entstanden: Danach misst die Auswahl, solange `ganz` aus ist.
 */
type Tile = {
  readonly mesh: Streckennetz; readonly zelle: Zelle; readonly box: THREE.Box3; readonly whole: THREE.Box3; readonly at: THREE.Vector3; /** 0 gerade angekommen … 1 ganz da */ here: number; readonly seen: Seen | undefined;
  /** Nachgereicht, ohne Schatten */ readonly nah: boolean; /** Größtes Teil */ readonly top: number; /** Ist etwas davon im Bild? Sonst wirft es nur Schatten hinein. */ imBild: boolean; /** Ganz angekommen: Die Auswahl gilt, bis Blick, Sonne oder `da` sich ändern. */ ruht: boolean; /** Was `seen` zuletzt sagte */ da: boolean; readonly bild: Strecken; readonly schatten: Strecken;
};
/** Arbeit, die nach jedem Häppchen innehält; `true`, wenn gerade ein Netz fertig wurde */
type Gang = Generator<boolean, void>;
type Place = { x: number; z: number; build: () => Geo; seen: Seen | undefined };
const cell = (x: number, z: number, size = SIZE): string => `${Math.floor(x / size)}/${Math.floor(z / size)}`;
const BOX = new THREE.Box3(), MID = new THREE.Vector3();
/** Wie `l.sort(reihe)`, in Häppchen: kurze Stücke sortieren, dann paarweise zusammenlegen */
function* sortiere(l: Keyed[]): Generator<boolean, Keyed[]> {
  let laeufe: Keyed[][] = [];
  for (let i = 0; i < l.length; i += BISSEN) {
    laeufe.push(l.slice(i, i + BISSEN).sort(reihe));
    yield false;
  }
  while (laeufe.length > 1) {
    const neu: Keyed[][] = [];
    for (let i = 0; i < laeufe.length; i += 2) {
      const a = laeufe[i]!, b = laeufe[i + 1] ?? [], out: Keyed[] = [];
      for (let x = 0, y = 0; x < a.length || y < b.length; ) {
        out.push(y >= b.length || (x < a.length && reihe(a[x]!, b[y]!) <= 0) ? a[x++]! : b[y++]!);
        if (out.length % (BISSEN * 8) === 0) yield false;
      }
      neu.push(out);
    }
    laeufe = neu;
  }
  return laeufe[0] ?? [];
}

/**
 * Alles Unbewegte. Je Kachel ein Netz, Bauteile in Zellen und darin nach Größe sortiert (`Folge`): Zellen außerhalb des Bildes und Kleines am Ende jeder Zelle fallen weg.
 */
export class Tiles {
  readonly group = new Ruhegruppe();
  readonly list: Tile[] = [];
  triangles = 0;
  bytes = 0;
  private material: THREE.Material;
  private readonly tiefe = streckenTiefe();
  private places: Place[] = [];
  /** Was gerade zu Netzen wird */
  private gang: Gang | null = null;
  /** Orte einer Kachel, die gerade zu einem gemeinsamen Netz zusammenkommen */
  private open: { cell: string; parts: Keyed[] } | null = null;
  private seed = 0;
  private readonly gewählt = new Gewählt();
  /** Zeichnet alle Netze, die schon einmal im Bild waren. Nur neue hängen noch selbst in `group`. */
  private zug: Streckenzug | null = null;

  constructor(sources: readonly Geo[], material: THREE.Material) {
    this.material = material;
    for (const l of this.sort(sources)) for (const _ of this.split(l, 1));
  }
  /** Dasselbe wie `new`, aber `atem` läuft nach jedem Häppchen und darf warten. */
  static async gemach(sources: readonly Geo[], material: THREE.Material, atem: () => Promise<void>): Promise<Tiles> {
    const t = new Tiles([], material);
    for (const l of t.sort(sources)) for (const _ of t.split(l, 1)) await atem();
    return t;
  }
  /** Teile benoten; jedes bekommt dabei seine Nummer */
  private note(parts: readonly Part[]): Keyed[] {
    return bewerte(parts, (this.seed += parts.length) - parts.length);
  }
  /** Teile auf Kacheln verteilen */
  private sort(sources: readonly Geo[]): Keyed[][] {
    const by = new Map<string, Keyed[]>();
    for (const g of sources)
      for (const q of this.note(g.parts)) {
        const e = q.p.at.elements, k = cell(e[12]!, e[14]!);
        let l = by.get(k);
        if (!l) by.set(k, (l = []));
        l.push(q);
      }
    return [...by.values()];
  }
  /** Schwere und weit verstreute Kacheln nach dem wirklichen Ort ihrer Teile zerlegen */
  private *split(l: readonly Keyed[], here: number): Gang {
    const whole = new THREE.Box3(), by = new Map<string, Keyed[]>(), dense = l.reduce((n, { p }) => n + p.shape.getAttribute('position').count, 0) > DENSE * 3;
    for (let i = 0; i < l.length; i++) {
      const q = l[i]!, e = q.p.at.elements;
      const m = kastenBei(q.p.shape, q.p.at, BOX).getCenter(MID), away = Math.hypot(m.x - e[12]!, m.z - e[14]!) > SIZE / 2, k = away ? `weit ${cell(m.x, m.z, WIDE)}` : dense ? cell(m.x, m.z, SIZE / 2) : '';
      by.get(k)?.push(q) ?? by.set(k, [q]);
      if (i % BISSEN === BISSEN - 1) yield false;
    }
    for (const q of by.values()) yield* this.netz(q, whole, here);
  }
  /** Nach Größe ordnen und ein Netz daraus machen */
  private *netz(l: Keyed[], whole: THREE.Box3, here: number, seen?: Seen): Gang {
    const sorted = yield* sortiere(l);
    // Sonst sucht `Baker` die gemeinsamen Ecken aller eigenen Formen auf einen Schlag.
    let n = 0;
    for (const { p } of sorted) if ((n += cornersOf(p.shape).index.length) > BISSEN * 8) {
      n = 0;
      yield false;
    }
    const { form, zelle } = yield* zellennetz(sorted, true, BISSEN), { count, array: { BYTES_PER_ELEMENT: bytes } } = form.index!;
    for (const a of [...Object.values(form.attributes), form.index!]) this.bytes += a.array.byteLength;
    whole.union(form.boundingBox!);
    // Mit der Kachel wächst der Abstand, nach dem auch ihre übrigen Netze wählen.
    for (const t of this.list) if (t.whole === whole) t.ruht = false;
    const mesh = new Streckennetz(ablegen(form), this.material);
    mesh.customDepthMaterial = this.tiefe;
    // Nahdetails werfen keinen Schatten: Sie sind klein, und jedes Netz kostete einen zweiten Aufruf.
    mesh.castShadow = here === 1;
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.triangles += count / 3;
    const t: Tile = { mesh, zelle, box: form.boundingBox!.clone(), whole, at: form.boundingSphere!.center.clone(), here, seen, nah: here < 1, ruht: false, da: true, top: sorted.reduce((n, q) => Math.max(n, q.key), 0), imBild: true, bild: new Strecken(bytes), schatten: new Strecken(bytes) };
    mesh.teile(t.bild, t.schatten);
    // three nähme die Kugel, und die ragt oft ins Bild, wenn nur der Schatten hineinfällt. Beides hat `select` schon geprüft.
    mesh.intersectsFrustum = (k) => !bild.view || (bild.sonne?.istLicht(k) ? mesh.castShadow : t.imBild);
    this.list.push(t);
    this.group.add(mesh);
    yield true;
  }

  /**
   * Einen Ort für später anmelden. `build` läuft erst, wenn der Ort an der Reihe ist, und liefert seine Nahdetails.
   * Ein Ort sollte in wenigen Millisekunden zusammengestellt sein; größere bitte in mehrere teilen.
   * Orte einer Kachel teilen sich ein Netz. Nur ein Ort mit eigener Regel `seen` bekommt ein eigenes.
   */
  later(x: number, z: number, build: () => Geo, seen?: Seen): void {
    this.places.push({ x, z, build, seen });
  }
  /** Zahl der angemeldeten Orte, die noch fehlen */
  get pending(): number {
    return this.places.length + (this.gang ? 1 : 0) + (this.open ? 1 : 0);
  }
  /** Je Bild rufen: arbeitet höchstens rund `ms` Millisekunden, nächste Orte zuerst. Länger wird es nur, wenn ein einzelnes `build` länger braucht. Liefert die Zahl offener Orte. */
  work(v: View, ms = 4): number {
    const start = performance.now();
    while (performance.now() - start < ms) {
      if (this.gang) {
        const { done, value } = this.gang.next();
        if (done) this.gang = null;
        // Höchstens ein neues Netz je Bild: Auch das Hochladen kostet.
        if (value) break;
        continue;
      }
      const k = this.next(v), { open } = this;
      if (open && (k < 0 || open.parts.length > CROWD)) {
        this.open = null;
        this.gang = this.split(open.parts, 0);
        continue;
      }
      if (k < 0) break;
      const p = this.places.splice(k, 1)[0]!, parts = this.note(p.build().parts);
      if (p.seen) {
        if (parts.length) this.gang = this.netz(parts, new THREE.Box3(), 0, p.seen);
      } else {
        this.open ??= { cell: cell(p.x, p.z), parts: [] };
        for (const q of parts) this.open.parts.push(q);
      }
    }
    return this.pending;
  }
  /** Der nächste Ort am Blickpunkt; ist eine Kachel angefangen, nur aus ihr. −1, wenn keiner mehr passt. */
  private next(v: View): number {
    let k = -1, best = Infinity;
    this.places.forEach((p, i) => {
      if (this.open && (p.seen || cell(p.x, p.z) !== this.open.cell)) return;
      const d = Math.hypot(p.x - v.look.x, p.z - v.look.z);
      if (d < best) [best, k] = [d, i];
    });
    return k;
  }
  /** Dieselben Ecken als Schattenwerfer der Fernkarte, nur Teile ab `size` */
  farCasters(size: number): THREE.Mesh[] {
    const m = streckenTiefe();
    return this.list.map((t) => {
      // Nur was ein Schatten braucht: An der ganzen Form lüde die Karte beim Start auch Farben und Normalen hoch.
      const ganz = t.mesh.geometry, form = new THREE.BufferGeometry().setAttribute('position', ganz.getAttribute('position')).setIndex(ganz.index);
      form.boundingSphere = ganz.boundingSphere;
      const mesh = new Streckennetz(form, m), s = new Strecken(ganz.index!.array.BYTES_PER_ELEMENT);
      nimmGroße(t.zelle, size, s);
      mesh.zeige(s);
      return mesh;
    });
  }
  select(dt: number): void {
    const v = bild.view!, { ganz, teile } = bild.fein, neuer = this.gewählt.veraltet(bild.sonne);
    let anders = neuer;
    for (const t of this.list) {
      const da = t.seen?.(t.at) ?? true;
      if (t.ruht && t.da === da && !neuer) continue;
      t.da = da;
      if (t.here < 1) t.here = Math.min(1, t.here + dt / ARRIVE);
      // Neues erscheint wie beim Heranfahren: erst die großen Teile, dann immer kleinere.
      const neu = t.here < 1 ? t.top * (1 - t.here) ** 3 : 0;
      // Ein Ort mit eigener Regel steht für sich.
      const d = (ganz || t.seen ? t.box : t.whole).distanceToPoint(v.pos);
      t.imBild = da && v.seiten.kasten(t.box) && wähleZellen(t.zelle, false, t.bild, d, teile, neu);
      t.mesh.castShadow = da && !t.nah && (bild.sonne?.trifftKasten(t.box) ?? true) && wähleZellen(t.zelle, true, t.schatten, d, teile, neu);
      t.mesh.visible = t.imBild || t.mesh.castShadow;
      t.ruht = t.here === 1;
      anders = true;
    }
    if (this.nachschub()) anders = true;
    if (anders && this.zug) this.reihe(this.zug, v);
  }
  /** Was schon einmal gezeichnet wurde, fährt ab jetzt im Zug mit: über der Stadt zwei Netze für three statt 149. Kam etwas dazu? */
  private nachschub(): boolean {
    const neu = this.group.children.filter((o): o is Streckennetz => o instanceof Streckennetz && o.oben);
    if (!neu.length) return false;
    this.group.remove(...neu);
    if (!this.zug) {
      const z = (this.zug = new Streckenzug(neu[0]!.geometry, this.material));
      z.customDepthMaterial = this.tiefe;
      z.intersectsFrustum = (k) => (bild.sonne?.istLicht(k) ? z.imSchatten : z.imBild).length > 0;
      this.group.add(z);
    }
    return true;
  }
  /** Von vorn nach hinten wie three: Verdecktes kostet die Grafikkarte dann weniger. Im Schatten ordnet auch three nicht. */
  private reihe(z: Streckenzug, v: View): void {
    const da = this.list.filter((t) => t.mesh.oben);
    z.imBild = da.filter((t) => t.imBild).sort((a, b) => v.tiefe(a.at) - v.tiefe(b.at));
    z.imSchatten = da.filter((t) => t.mesh.castShadow);
    z.castShadow = z.imSchatten.length > 0;
  }
}
