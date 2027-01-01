import * as THREE from 'three';
import { anfang, bewerte, bild, ecken, folge, gestuft, imBild, leineImBild, ordnen, reihe, type Folge, type Keyed } from './fein.ts';
import { Baker, bake, cornersOf, type Geo, type Part } from './geo.ts';
import { ablegen, packen } from './kopie.ts';
import { Ruhegruppe } from './ruhe.ts';
import type { View } from './view.ts';

const SIZE = 80;
/** Dreiecke, ab denen eine Kachel in Viertel zerfällt: Sonst zeichnet jede Nahaufnahme die halbe Stadt mit. */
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
 * Ein sortiertes Netz. Eine Kachel hat eines oder einige aus dem Start und wenige aus den nachgereichten Orten.
 * `whole` umfasst alle Netze, die aus derselben Kachel entstanden: Danach misst die Auswahl, solange `ganz` aus ist.
 */
type Tile = Folge & { mesh: THREE.Mesh; box: THREE.Box3; whole: THREE.Box3; at: THREE.Vector3; /** 0 gerade angekommen … 1 ganz da */ here: number; seen: Seen | undefined; /** Nachgereicht, ohne Schatten */ nah: boolean; /** Größtes Teil */ top: number; /** Ragt sein Kasten ins Bild? Sonst wirft es nur Schatten hinein. */ imBild: boolean };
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
 * Alles Unbewegte. Je Kachel ein Netz, Bauteile nach Größe sortiert (`Folge`), Kleines am Ende der Liste fällt weg.
 */
export class Tiles {
  readonly group = new Ruhegruppe();
  readonly list: Tile[] = [];
  triangles = 0;
  bytes = 0;
  private material: THREE.Material;
  private places: Place[] = [];
  /** Was gerade zu Netzen wird */
  private gang: Gang | null = null;
  /** Orte einer Kachel, die gerade zu einem gemeinsamen Netz zusammenkommen */
  private open: { cell: string; parts: Keyed[] } | null = null;
  private seed = 0;

  constructor(sources: readonly Geo[], material: THREE.Material) {
    this.material = material;
    for (const l of this.sort(sources)) for (const _ of this.split(l, 1));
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
      if (!q.p.shape.boundingBox) q.p.shape.computeBoundingBox();
      const m = BOX.copy(q.p.shape.boundingBox!).applyMatrix4(q.p.at).getCenter(MID), away = Math.hypot(m.x - e[12]!, m.z - e[14]!) > SIZE / 2, k = away ? `weit ${cell(m.x, m.z, WIDE)}` : dense ? cell(m.x, m.z, SIZE / 2) : '';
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
    const baker = new Baker(sorted.map((q) => q.p), true);
    yield false;
    while (!baker.step(BISSEN * 8)) yield false;
    yield false;
    const geometry = baker.geometry(), f = folge(sorted), pos = geometry.getAttribute('position').array, box = (geometry.boundingBox = new THREE.Box3());
    for (let i = 0; i < pos.length; i += 3) {
      box.expandByPoint(MID.set(pos[i]!, pos[i + 1]!, pos[i + 2]!));
      if (i % (BISSEN * 96) === BISSEN * 96 - 3) yield false;
    }
    whole.union(geometry.boundingBox!);
    // Aus dem Kasten statt aus allen Ecken: spart beim Nachreichen den zweiten Durchlauf.
    geometry.boundingSphere = geometry.boundingBox!.getBoundingSphere(new THREE.Sphere());
    for (const a of [...Object.values(geometry.attributes), geometry.index!]) this.bytes += a.array.byteLength;
    ablegen(geometry);
    const mesh = new THREE.Mesh(geometry, this.material);
    // Nahdetails werfen keinen Schatten: Sie sind klein, und jedes Netz kostete einen zweiten Aufruf.
    mesh.castShadow = here === 1;
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.triangles += f.ends[f.ends.length - 1]! / 3;
    const t: Tile = { ...f, mesh, box: geometry.boundingBox!.clone(), whole, at: geometry.boundingSphere!.center.clone(), here, seen, nah: here < 1, top: Math.max(f.keys[f.leinen] ?? 0, f.leinen ? f.keys[f.leinen - 1]! : 0), imBild: true };
    // three nähme die Kugel, und die ragt oft ins Bild, wenn nur der Schatten hineinfällt. Beides hat `select` schon geprüft.
    mesh.intersectsFrustum = (k) => !bild.view || t.imBild || (bild.sonne?.istLicht(k) ?? false);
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
    const m = new THREE.MeshDepthMaterial();
    return this.list.map((t) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', t.mesh.geometry.getAttribute('position'));
      g.setIndex(t.mesh.geometry.index);
      const from = anfang(t, size);
      g.setDrawRange(from, ecken(t, size) - from);
      // Die Lagen werden nach dem Hochladen freigegeben; ohne eigene Hülle rechnet three sie neu aus leeren Daten.
      g.boundingSphere = t.mesh.geometry.boundingSphere;
      return new THREE.Mesh(g, m);
    });
  }
  select(v: View, dt: number): void {
    const { sonne, fein: { teile, ganz } } = bild;
    for (const t of this.list) {
      if (t.here < 1) t.here = Math.min(1, t.here + dt / ARRIVE);
      const seen = (t.imBild = v.seiten.kasten(t.box)), schattet = !t.nah && (sonne?.trifftKasten(t.box) ?? true);
      t.mesh.visible = seen || schattet;
      if (!t.mesh.visible) continue;
      // Ein Ort mit eigener Regel steht für sich.
      const d = (ganz || t.seen ? t.box : t.whole).distanceToPoint(v.pos), near = imBild(d, teile), leine = leineImBild(d);
      // Neues erscheint wie beim Heranfahren: erst die großen Teile, dann immer kleinere.
      const neu = t.here < 1 ? t.top * (1 - t.here) ** 3 : 0;
      const from = anfang(t, Math.max(leine, neu)), n = ecken(t, Math.max(near, neu)) - from;
      t.mesh.geometry.setDrawRange(from, n);
      t.mesh.visible = n > 0 && (t.seen?.(t.at) ?? true);
      if (t.nah) continue;
      t.mesh.castShadow = t.mesh.visible && schattet;
    }
  }
}
/**
 * Kleinkram eines Areals mit eigenem Netz nach derselben Regel: größte Teile zuerst, gezeichnet wird nur, was groß genug ist.
 * Ohne Schatten, dafür ist er zu fein. `immer`: Größeres, das auf den höheren Stufen vollständig bleibt; es darf Schatten werfen.
 */
export function graded(g: Geo, material: THREE.Material, receive = true, immer = false): THREE.Mesh {
  const { parts, folge: f } = ordnen(g.parts), mesh = new THREE.Mesh(ablegen(packen(bake(parts, false, true))), material);
  mesh.receiveShadow = receive;
  mesh.castShadow = immer;
  gestuft(mesh, f, immer);
  return mesh;
}
