import * as THREE from 'three';
import { bewerte, bild, genau, genauImSchatten, Gewählt, kleinsterWerfer, reihe, type Keyed } from './fein.ts';
import { cornersOf, eckenListe, type Ecken, type Festes, type Geo, type Part } from './geo.ts';
import { kastenBei } from './huelle.ts';
import { ablegen, packen } from './kopie.ts';
import { BILD, Fassung, LICHTER, lagewert, Maske, SCHATTEN, type Bau, type Stand } from './masken.ts';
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
 * `whole` umfasst alle Netze derselben Kachel: Von dort misst die Auswahl, sonst fehlte dem halben Haus, was die andere Hälfte noch zeigt.
 */
type Tile = {
  readonly mesh: Streckennetz; readonly zelle: Zelle; readonly box: THREE.Box3; readonly whole: THREE.Box3; readonly at: THREE.Vector3; /** 0 gerade angekommen … 1 ganz da */ here: number; readonly seen: Seen | undefined;
  /** Nachgereicht, ohne Schatten */ readonly nah: boolean; /** Wirft und bekommt es Schatten? Bei eigenem Werkstoff sagt das `Festes`. */ readonly schattig: boolean; /** Größtes Teil */ readonly top: number; /** Ist etwas davon im Bild? Sonst wirft es nur Schatten hinein. */ imBild: boolean; /** Ganz angekommen: Die Auswahl gilt, bis Blick, Sonne oder `da` sich ändern. */ ruht: boolean; /** Was `seen` zuletzt sagte */ da: boolean; readonly bild: Strecken; readonly schatten: Strecken;
  /** Damit entstehen die Fassungen aus `masken.ts`. Orte mit eigener Regel bekommen keine. Nach dem Paket zählen die Nummern für die ganze Kachel. */ bau: (Bau & { readonly kachel: string; readonly gruppe: string }) | null; maske: Maske | null; fern: Fassung | null; wurf: Fassung | null;
};
/** Läuft das Licht aus dieser Richtung, gilt die Maske mit dieser Nummer; −1: keine. */
export type Licht = (dir: THREE.Vector3) => number;
const stufe = (stufen: readonly number[], e: number): number => {
  let i = stufen.length - 1;
  while (i >= 0 && !(stufen[i]! <= e)) i--;
  return i;
};
/** So viel dürfen alle Listen zusammen auf der Grafikkarte belegen. Darüber weicht, was am längsten nicht zu sehen war. Am Telefon braucht ein Blick höchstens 7 MB. */
const MEIST = 8e6;
/** So viele Pakete dürfen zugleich unterwegs sein. */
const ZUGLEICH = 4;
/** Arbeit, die nach jedem Häppchen innehält; `true`, wenn gerade ein Netz fertig wurde */
type Gang = Generator<boolean, void>;
type Place = { x: number; z: number; build: () => Geo; seen: Seen | undefined; /** Der wievielte seiner Kachel, ohne die mit eigener Regel */ nr: number };
/** Nachgereichte Teile heißen nach Ort und Stelle darin: In welcher Reihenfolge die Orte kommen, hängt vom Blick ab. */
const ORT = 65536;
const zahl = (p: Part): number => p.shape.getAttribute('position').count / 3;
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
  private eigene = 0;
  private readonly kacheln = new Map<string, THREE.Box3>();
  /** Je Kachel, wie viele Dreiecke jedes Teil hat: was von Anfang an steht, und je Ort */
  private readonly fest = new Map<string, number[]>();
  private readonly orte = new Map<string, number[][]>();
  /** Dazu je Kachel die Summe der Lagen, siehe `lagewert` */
  private readonly lagen = new Map<string, number>();
  /** Kacheln mit eigenem Werkstoff, siehe `Festes` */
  private readonly stoffe = new Map<string, NonNullable<Festes['eigen']>>();
  private holen: ((kachel: string) => Promise<Uint8Array | null>) | null = null;
  private licht: Licht = () => -1;
  /** Kacheln, deren Paket noch fehlt */
  private offen: string[] = [];
  /** Davon bestellt, höchstens `ZUGLEICH`: Nacheinander wartete eine langsame Verbindung vor allem auf Antworten. */
  private readonly unterwegs = new Set<string>();
  /** So viele Pakete passten, von so vielen Kacheln */
  passend = 0;
  kachelzahl = 0;
  /** Liste, die gerade entsteht */
  private falte: { readonly gang: Generator<boolean, Fassung>; readonly t: Tile; readonly art: 'fern' | 'wurf' } | null = null;
  private readonly gewählt = new Gewählt();
  /** Fehlt vielleicht noch eine Liste? Nur wenn sich die Auswahl geändert hat oder ein Paket kam, lohnt es, alle Kacheln danach zu fragen. */
  private sucht = true;
  /** Zeichnet alle Netze, die schon einmal im Bild waren. Nur neue hängen noch selbst in `group`. */
  private zug: Streckenzug | null = null;

  constructor(sources: readonly Festes[], material: THREE.Material) {
    this.material = material;
    for (const [k, l] of this.sort(sources)) for (const _ of this.split(l, 1, k));
  }
  /** Dasselbe wie `new`, aber `atem` läuft nach jedem Häppchen und darf warten. */
  static async gemach(sources: readonly Festes[], material: THREE.Material, atem: () => Promise<void>): Promise<Tiles> {
    const t = new Tiles([], material);
    for (const [k, l] of t.sort(sources)) for (const _ of t.split(l, 1, k)) await atem();
    return t;
  }
  /** Teile auf Kacheln verteilen. Jedes bekommt seine Nummer in der Kachel: Ändert sich ein Haus, bleibt in allen anderen Kacheln alles, wie es war. */
  private sort(sources: readonly Festes[]): Map<string, Keyed[]> {
    const by = new Map<string, Keyed[]>();
    for (const { parts, eigen } of sources) {
      if (eigen) this.stoffe.set(eigen.name, eigen);
      const bunde = new Map<object, string>(), wo = parts.map(({ at: { elements: e }, bund }) => {
        const k = eigen?.name ?? (bund && bunde.get(bund)) ?? cell(e[12]!, e[14]!);
        if (bund) bunde.set(bund, k);
        return k;
      }), nummern = wo.map((k, i) => {
        let d = this.fest.get(k);
        if (!d) this.fest.set(k, (d = []));
        return d.push(zahl(parts[i]!)) - 1;
      });
      for (const k of new Set(wo)) this.lage(k, lagewert(parts.filter((_, i) => wo[i] === k)));
      bewerte(parts, (i) => nummern[i]!).forEach((q, i) => by.get(wo[i]!)?.push(q) ?? by.set(wo[i]!, [q]));
    }
    return by;
  }
  /** Schwere und weit verstreute Kacheln nach dem wirklichen Ort ihrer Teile zerlegen */
  private *split(l: readonly Keyed[], here: number, kachel: string): Gang {
    // Nachgereichtes misst wie seit jeher für sich.
    const nah = new THREE.Box3(), by = new Map<string, Keyed[]>(), dense = l.reduce((n, { p }) => n + p.shape.getAttribute('position').count, 0) > DENSE * 3;
    for (let i = 0; i < l.length; i++) {
      const q = l[i]!, e = q.p.at.elements;
      const m = kastenBei(q.p.shape, q.p.at, BOX).getCenter(MID), away = !this.stoffe.has(kachel) && Math.hypot(m.x - e[12]!, m.z - e[14]!) > SIZE / 2, k = away ? `weit ${cell(m.x, m.z, WIDE)}` : dense ? cell(m.x, m.z, SIZE / 2) : '';
      by.get(k)?.push(q) ?? by.set(k, [q]);
      if (i % BISSEN === BISSEN - 1) yield false;
    }
    for (const [k, q] of by) {
      // Was weit abseits liegt, gehört zu keinem Haus dieser Kachel.
      const gruppe = k.startsWith('weit') ? `${kachel} ${k}` : kachel;
      let whole = here < 1 ? nah : this.kacheln.get(gruppe);
      if (!whole) this.kacheln.set(gruppe, (whole = new THREE.Box3()));
      yield* this.netz(q, whole, here, undefined, { kachel, gruppe });
    }
  }
  /** Nach Größe ordnen und ein Netz daraus machen */
  private *netz(l: Keyed[], whole: THREE.Box3, here: number, seen?: Seen, wo?: { kachel: string; gruppe: string }): Gang {
    const sorted = yield* sortiere(l);
    // Sonst sucht `Baker` die gemeinsamen Ecken aller eigenen Formen auf einen Schlag.
    let n = 0;
    for (const { p } of sorted) if ((n += cornersOf(p.shape).index.length) > BISSEN * 8) {
      n = 0;
      yield false;
    }
    // Dicht gepackte Ecken liest nur der Werkstoff der Kacheln.
    const eigen = wo && this.stoffe.get(wo.kachel), schattig = eigen?.schatten ?? true, { form, zelle, teile, erste } = yield* zellennetz(sorted, !eigen, BISSEN), { count, array: { BYTES_PER_ELEMENT: bytes } } = form.index!;
    if (eigen) packen(form);
    for (const a of [...Object.values(form.attributes), form.index!]) this.bytes += a.array.byteLength;
    whole.union(form.boundingBox!);
    // Mit der Kachel wächst der Abstand, nach dem auch ihre übrigen Netze wählen.
    for (const t of this.list) if (t.whole === whole) t.ruht = false;
    let bau: Tile['bau'] = null;
    if (wo) {
      const ecken: Ecken[] = [];
      const { min, max } = form.boundingBox!, kästen = new Uint8Array(teile.length * 6), in255 = (v: number, a: number, b: number): number => (b > a ? ((v - a) / (b - a)) * 255 : 0);
      for (const [i, { p }] of teile.entries()) {
        const b = kastenBei(p.shape, p.at, BOX);
        // Ein Feld schneidet ab und begrenzt nicht, darum selbst.
        kästen.set([in255(b.min.x, min.x, max.x), in255(b.min.y, min.y, max.y), in255(b.min.z, min.z, max.z)].map((v) => Math.max(0, Math.floor(v))), i * 6);
        kästen.set([in255(b.max.x, min.x, max.x), in255(b.max.y, min.y, max.y), in255(b.max.z, min.z, max.z)].map((v) => Math.min(255, Math.ceil(v))), i * 6 + 3);
        if (ecken.push(eckenListe(p.shape)) % BISSEN === 0) yield false;
      }
      bau = { ...wo, form, breit: bytes === 4, zelle, nummern: Uint32Array.from(teile, (q) => q.nr), ecken, erste: bytes === 4 ? erste : Uint16Array.from(erste), kästen };
    }
    const mesh = new Streckennetz(ablegen(form), eigen?.material ?? this.material);
    mesh.customDepthMaterial = this.tiefe;
    // Nahdetails werfen keinen Schatten: Sie sind klein, und jedes Netz kostete einen zweiten Aufruf.
    mesh.castShadow = here === 1 && schattig;
    mesh.receiveShadow = schattig;
    mesh.visible = false;
    this.triangles += count / 3;
    const t: Tile = { mesh, zelle, box: form.boundingBox!.clone(), whole, at: form.boundingSphere!.center.clone(), here, seen, nah: here < 1, schattig, ruht: false, da: true, top: sorted.reduce((n, q) => Math.max(n, q.key), 0), imBild: true, bild: new Strecken(bytes), schatten: new Strecken(bytes), bau, maske: null, fern: null, wurf: null };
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
    let nr = 0;
    if (!seen) {
      const k = cell(x, z), da = this.orte.get(k);
      if (da) nr = da.push([]) - 1;
      else this.orte.set(k, [[]]);
    }
    this.places.push({ x, z, build, seen, nr });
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
        this.gang = this.split(open.parts, 0, open.cell);
        continue;
      }
      if (k < 0) {
        if (this.masken(v)) break;
        continue;
      }
      const p = this.places.splice(k, 1)[0]!, teile = p.build().parts, ab = (p.seen ? --this.eigene : p.nr) * ORT, parts = bewerte(teile, (i) => ab + i);
      if (p.seen) {
        if (parts.length) this.gang = this.netz(parts, new THREE.Box3(), 0, p.seen);
      } else {
        this.open ??= { cell: cell(p.x, p.z), parts: [] };
        this.orte.get(this.open.cell)![p.nr] = teile.map(zahl);
        this.lage(this.open.cell, lagewert(teile) * (p.nr + 2));
        for (const q of parts) this.open.parts.push(q);
      }
    }
    return this.pending;
  }
  /** Alle Kacheln, auch die, in denen nur Orte liegen */
  get namen(): string[] {
    return [...new Set([...this.fest.keys(), ...this.orte.keys()])];
  }
  private lage(kachel: string, v: number): void {
    this.lagen.set(kachel, (this.lagen.get(kachel) ?? 0) + v);
  }
  /** Worauf sich die Masken einer Kachel beziehen. Gilt erst, wenn alle Orte da sind. */
  stand(kachel: string): Stand {
    return { dreiecke: [...(this.fest.get(kachel) ?? []), ...(this.orte.get(kachel) ?? []).flat()], lage: this.lagen.get(kachel) ?? 0 };
  }
  /** Stelle jedes Teils eines Netzes darin */
  stellen({ kachel, nummern }: NonNullable<Tile['bau']>, nah: boolean): Uint16Array {
    if (!nah) return Uint16Array.from(nummern);
    let n = this.fest.get(kachel)?.length ?? 0;
    const ab = this.orte.get(kachel)!.map((l) => (n += l.length) - l.length);
    // Eine Kachel hat weit weniger als 65.536 Teile, nur die Nummern davor zählen nach Orten.
    return Uint16Array.from(nummern, (v) => ab[Math.floor(v / ORT)]! + (v % ORT));
  }
  /** Stehen noch Pakete aus? */
  get lückenhaft(): boolean {
    return this.offen.length > 0;
  }
  /** Ab jetzt dürfen Pakete kommen. `holen` liefert das einer Kachel oder `null`. */
  lade(holen: (kachel: string) => Promise<Uint8Array | null>, licht: Licht): void {
    this.holen = holen;
    this.licht = licht;
    this.offen = this.namen;
    this.kachelzahl = this.offen.length;
  }
  /** Ein Häppchen an den Fassungen. true: Für dieses Bild ist es genug. */
  private masken(v: View): boolean {
    if (this.falte) {
      const { gang, t, art } = this.falte, { done, value } = gang.next();
      if (!done) return false;
      this.falte = null;
      // Die alte galt, bis die neue fertig ist, solange sie fein genug war.
      t[art]?.fort();
      t[art] = this.fertig(value, t, art);
      t.ruht = false;
      return true;
    }
    if (this.unterwegs.size < Math.min(ZUGLEICH, this.offen.length)) void this.paket(v);
    // Das Nächste zuerst, und was zu sehen ist, vor dem, was nur Schatten wirft.
    if (!this.passend || !this.sucht) return true;
    const wurf = this.wurfliste();
    let best = Infinity, was: { readonly t: Tile; readonly art: 'fern' | 'wurf'; readonly liste: number } | null = null, bytes = 0, längste = 0, weg: { readonly t: Tile; readonly art: 'fern' | 'wurf' } | null = null;
    for (const t of this.list) if (t.maske) {
      const d = t.whole.distanceToPoint(v.pos);
      for (const art of ['fern', 'wurf'] as const) {
        const f = t[art];
        if (f) {
          bytes += f.bytes;
          f.müßig = f.an ? 0 : f.müßig + 1;
          if (f.müßig > längste) [längste, weg] = [f.müßig, { t, art }];
        }
        const rang = d + (art === 'wurf' ? 20 : 0), liste = art === 'wurf' ? wurf : this.bildstufe(t);
        if (rang < best && liste >= 0 && liste !== f?.liste && (f?.an || (art === 'wurf' ? t.mesh.castShadow : t.imBild))) [best, was] = [rang, { t, art, liste }];
      }
    }
    if (weg && bytes > MEIST) {
      const { t, art } = weg;
      t[art]!.fort();
      t[art] = null;
    }
    if (!was) {
      this.sucht = bytes > MEIST;
      return true;
    }
    const { t, art, liste } = was;
    this.falte = { gang: Fassung.falte(t.bau!, t.maske!, liste, t.mesh.material as THREE.Material, t.at, BISSEN), t, art };
    return false;
  }
  private fertig(f: Fassung, t: Tile, art: 'fern' | 'wurf'): Fassung {
    f.mesh.receiveShadow = art === 'fern' && t.schattig;
    if (art === 'wurf') f.mesh.customDepthMaterial = this.tiefe;
    f.mesh.intersectsFrustum = (k) => (bild.sonne?.istLicht(k) ?? false) === (art === 'wurf') && f.an;
    // Bleibt nichts, kommt das Netz nie dran. Im Baum zeichnete `Engine.probedreieck` trotzdem ein Dreieck aus seiner leeren Liste.
    if (f.bytes) this.group.add(f.mesh);
    return f;
  }
  private async paket(v: View): Promise<void> {
    const weg = (k: string): number => this.kacheln.get(k)?.distanceToPoint(v.look) ?? Infinity, k = this.offen.filter((n) => !this.unterwegs.has(n)).reduce((a, b) => (weg(b) < weg(a) ? b : a));
    this.unterwegs.add(k);
    const b = await this.holen!(k).catch(() => null), m = b && Maske.lies(b, this.stand(k));
    this.offen.splice(this.offen.indexOf(k), 1);
    this.unterwegs.delete(k);
    if (m) this.passend++;
    this.sucht = true;
    for (const t of this.list) if (t.bau?.kachel === k) {
      t.maske = m;
      t.bau = m && { ...t.bau, nummern: this.stellen(t.bau, t.nah) };
    }
  }
  /** Die gröbste Bildstufe, die für dieses Netz noch genau genug ist; −1: keine */
  private bildstufe(t: Tile): number {
    return stufe(BILD, genau(t.box.distanceToPoint(bild.view!.pos)));
  }
  /** Liste für die Schattenkarte; −1: keine */
  private wurfliste(): number {
    const s = stufe(SCHATTEN, genauImSchatten()), l = bild.sonne ? this.licht(bild.sonne.dir) : -1;
    return s < 0 || l < 0 ? -1 : BILD.length + s * LICHTER + l;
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
    return this.list.filter((t) => t.schattig).map((t) => {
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
    const v = bild.view!, { teile } = bild.fein, wurf = this.wurfliste(), neuer = this.gewählt.veraltet(bild.sonne, wurf);
    let anders = neuer;
    for (const t of this.list) {
      const da = t.seen?.(t.at) ?? true;
      if (t.ruht && t.da === da && !neuer) continue;
      t.da = da;
      if (t.here < 1) t.here = Math.min(1, t.here + dt / ARRIVE);
      // Neues erscheint wie beim Heranfahren: erst die großen Teile, dann immer kleinere.
      const neu = t.here < 1 ? t.top * (1 - t.here) ** 3 : 0;
      const d = t.whole.distanceToPoint(v.pos), imBild = da && v.seiten.kasten(t.box), wirft = da && !t.nah && t.schattig && (bild.sonne?.trifftKasten(t.box) ?? true);
      // Eine Fassung gilt, solange sie mindestens so fein ist wie nötig.
      const fern = t.fern && t.fern.liste <= this.bildstufe(t) ? t.fern : null, kurz = t.wurf && wurf >= t.wurf.liste && (wurf - t.wurf.liste) % LICHTER === 0 ? t.wurf : null;
      if (t.fern) t.fern.mesh.visible = t.fern.an = !!fern && imBild && wähleZellen(fern.zelle, false, fern.bild, d, teile, neu);
      // Die Masken wissen, was Schatten wirft. Ohne Paket zählt die Dicke, und dann fehlt auch Gitterwerk aus vielen dünnen Stäben. Mit Paket gilt sie auch nicht, solange eine Liste erst entsteht: Zäune verlören sonst bei jedem Wechsel kurz ihren Schatten.
      if (t.wurf) t.wurf.mesh.visible = t.wurf.mesh.castShadow = t.wurf.an = !!kurz && wirft && wähleZellen(kurz.zelle, true, kurz.schatten, d, teile, neu);
      t.imBild = !fern && imBild && wähleZellen(t.zelle, false, t.bild, d, teile, neu);
      t.mesh.castShadow = !kurz && wirft && wähleZellen(t.zelle, true, t.schatten, d, teile, t.maske ? neu : Math.max(neu, kleinsterWerfer()));
      t.mesh.visible = t.imBild || t.mesh.castShadow;
      t.ruht = t.here === 1;
      anders = true;
    }
    if (this.nachschub()) anders = true;
    this.sucht ||= anders;
    if (anders && this.zug) this.reihe(this.zug, v);
  }
  /** Darf es im Zug mitfahren? */
  private fährt({ oben, material }: Streckennetz): boolean {
    return oben && material === this.material;
  }
  /** Was schon einmal gezeichnet wurde, fährt ab jetzt im Zug mit: über der Stadt zwei Netze für three statt 149. Kam etwas dazu? */
  private nachschub(): boolean {
    const neu = this.group.children.filter((o): o is Streckennetz => o instanceof Streckennetz && this.fährt(o));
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
    const im: (Tile | Fassung)[] = [], wirft: (Tile | Fassung)[] = [];
    for (const t of this.list) {
      if (t.fern?.an) im.push(t.fern);
      else if (t.imBild) im.push(t);
      if (t.wurf?.an) wirft.push(t.wurf);
      else if (t.mesh.castShadow) wirft.push(t);
    }
    z.imBild = im.filter((t) => this.fährt(t.mesh)).sort((a, b) => v.tiefe(a.at) - v.tiefe(b.at));
    z.imSchatten = wirft.filter((t) => this.fährt(t.mesh));
    z.castShadow = z.imSchatten.length > 0;
  }
}
