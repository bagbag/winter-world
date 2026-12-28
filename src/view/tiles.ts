import * as THREE from 'three';
import { Baker, bake, type Geo, type Part } from './geo.ts';
import { U } from './material.ts';
import type { View } from './view.ts';

const SIZE = 80;
/** Ecken je Millisekunde beim Nachreichen, vorsichtig geschätzt; wird im Betrieb nachgeführt */
const RATE = 6000;
/** Sekunden, in denen nachgereichte Teile vom größten zum kleinsten erscheinen */
const ARRIVE = 1.2;

/** So viele nachgereichte Bauteile bilden höchstens ein Netz: mehr zu sortieren ruckelt. */
const CROWD = 12000;

/** Eigene Regel eines Orts, gefragt mit der Mitte seines Netzes */
type Seen = (at: THREE.Vector3) => boolean;
/** Ein sortiertes Netz. Eine Kachel hat eines aus dem Start und wenige aus den nachgereichten Orten. */
type Tile = { mesh: THREE.Mesh; box: THREE.Box3; at: THREE.Vector3; keys: Float32Array; ends: Uint32Array; /** 0 gerade angekommen … 1 ganz da */ here: number; seen: Seen | undefined };
type Batch = { sorted: { p: Part; key: number }[]; baker: Baker; seen?: Seen };
type Place = { x: number; z: number; build: () => Geo; seen: Seen | undefined };
const cell = (x: number, z: number): string => `${Math.floor(x / SIZE)}/${Math.floor(z / SIZE)}`;

/** Fester, bei jedem Start gleicher Streuwert je Bauteil */
const scatter = (i: number): number => {
  const h = Math.imul(i ^ (i >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
};
/** Leuchtendes bleibt länger: Ein Lämpchen mit Glühen strahlt über seinen Bildpunkt hinaus. */
const weight = (p: Part): number => p.size * (1 + Math.abs(p.glow) * 0.8);

/**
 * Alles Unbewegte. Je Kachel ein Netz, Bauteile nach Größe sortiert, gezeichnet wird nur der Anfang der Liste.
 * Die Sortierung ist je Teil um ±25 % gestreut: Aus einem Zaun verschwindet eine Latte nach der anderen,
 * nie der ganze Zaun auf einmal.
 */
export class Tiles {
  readonly group = new THREE.Group();
  readonly list: Tile[] = [];
  triangles = 0;
  bytes = 0;
  /** Kleinste gezeichnete Größe in Bildpunkten; 0 zeichnet alles */
  limit = 0.6;
  private small: { mesh: THREE.Object3D; at: THREE.Vector3; size: number }[] = [];

  private material: THREE.Material;
  private places: Place[] = [];
  private batches: Batch[] = [];
  /** Orte einer Kachel, die gerade zu einem gemeinsamen Netz zusammenkommen */
  private open: { cell: string; parts: Part[] } | null = null;
  private seed = 0;
  private rate = RATE;

  constructor(sources: readonly Geo[], material: THREE.Material) {
    this.material = material;
    for (const b of this.sort(sources)) {
      b.baker.step();
      this.finish(b, 1);
    }
  }
  /** Teile auf Kacheln verteilen und je Kachel nach Größe ordnen */
  private sort(sources: readonly Geo[]): Batch[] {
    const by = new Map<string, Batch['sorted']>();
    for (const g of sources)
      for (const p of g.parts) {
        const e = p.at.elements, k = cell(e[12]!, e[14]!);
        let l = by.get(k);
        if (!l) by.set(k, (l = []));
        l.push(this.keyed(p));
      }
    return [...by.values()].map((l) => this.batch(l));
  }
  private keyed(p: Part): { p: Part; key: number } {
    return { p, key: weight(p) * (0.75 + 0.5 * scatter(++this.seed)) };
  }
  private batch(sorted: Batch['sorted']): Batch {
    sorted.sort((a, b) => b.key - a.key);
    return { sorted, baker: new Baker(sorted.map((q) => q.p), true) };
  }
  private finish({ sorted, baker, seen }: Batch, here: number): void {
    const geometry = baker.geometry(), ends = new Uint32Array(sorted.length);
    let n = 0;
    sorted.forEach((q, k) => (ends[k] = n += q.p.shape.getAttribute('position').count));
    geometry.computeBoundingBox();
    // Aus dem Kasten statt aus allen Ecken: spart beim Nachreichen den zweiten Durchlauf.
    geometry.boundingSphere = geometry.boundingBox!.getBoundingSphere(new THREE.Sphere());
    for (const a of [...Object.values(geometry.attributes), geometry.index!]) {
      this.bytes += a.array.byteLength;
      // Die Kopie im Hauptspeicher wird nach dem Hochladen nicht mehr gebraucht.
      (a as THREE.BufferAttribute).onUpload(free);
    }
    const mesh = new THREE.Mesh(geometry, this.material);
    // Nahdetails werfen keinen Schatten: Sie sind klein, und jedes Netz kostete einen zweiten Aufruf.
    mesh.castShadow = here === 1;
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.triangles += n / 3;
    this.list.push({ mesh, box: geometry.boundingBox!.clone(), at: geometry.boundingSphere!.center.clone(), keys: Float32Array.from(sorted, (q) => q.key), ends, here, seen });
    this.group.add(mesh);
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
    return this.places.length + this.batches.length + (this.open ? 1 : 0);
  }
  /** Je Bild rufen: arbeitet höchstens rund `ms` Millisekunden, nächste Orte zuerst. Liefert die Zahl offener Orte. */
  work(v: View, ms = 2): number {
    const start = performance.now(), left = () => ms - (performance.now() - start);
    while (left() > 0.2) {
      const b = this.batches[0];
      if (b) {
        const t = performance.now(), n = Math.max(500, left() * this.rate);
        const done = b.baker.step(n), took = performance.now() - t;
        if (!done && took > 0.1) this.rate += (n / took - this.rate) * 0.3;
        if (!done) continue;
        this.batches.shift();
        this.finish(b, 0);
        // Höchstens ein neues Netz je Bild: Auch das Hochladen kostet.
        break;
      }
      const k = this.next(v), open = this.open;
      if (open && (k < 0 || open.parts.length > CROWD)) {
        this.open = null;
        if (open.parts.length) this.batches.push(this.batch(open.parts.map((p) => this.keyed(p))));
        continue;
      }
      if (k < 0) break;
      const p = this.places.splice(k, 1)[0]!, { parts } = p.build();
      if (p.seen) {
        if (parts.length) this.batches.push({ ...this.batch(parts.map((q) => this.keyed(q))), seen: p.seen });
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
  /** Eigenständige kleine Netze (Schilder, Zeiger) nach derselben Regel ausblenden */
  watch(mesh: THREE.Object3D): void {
    mesh.updateWorldMatrix(true, true);
    const s = new THREE.Box3().setFromObject(mesh).getBoundingSphere(new THREE.Sphere());
    this.small.push({ mesh, at: s.center, size: s.radius });
  }
  /** Dieselben Ecken als Schattenwerfer der Fernkarte, nur Teile ab `size` */
  farCasters(size: number): THREE.Mesh[] {
    const m = new THREE.MeshDepthMaterial();
    return this.list.map((t) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', t.mesh.geometry.getAttribute('position'));
      g.setIndex(t.mesh.geometry.index);
      g.setDrawRange(0, Tiles.count(t, size));
      // Die Lagen werden nach dem Hochladen freigegeben; ohne eigene Hülle rechnet three sie neu aus leeren Daten.
      g.boundingSphere = t.mesh.geometry.boundingSphere;
      return new THREE.Mesh(g, m);
    });
  }
  /** Ecken einer Kachel, deren Teile ab `size` groß sind */
  static count(t: Pick<Tile, 'keys' | 'ends'>, size: number): number {
    let lo = 0, hi = t.keys.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (t.keys[m]! > size) lo = m + 1;
      else hi = m;
    }
    return lo ? t.ends[lo - 1]! : 0;
  }
  select(v: View, dt: number): void {
    for (const t of this.list) {
      if (t.here < 1) t.here = Math.min(1, t.here + dt / ARRIVE);
      const near = t.box.distanceToPoint(v.pos) * v.px * this.limit;
      // Neues erscheint wie beim Heranfahren: erst die großen Teile, dann immer kleinere.
      const n = Tiles.count(t, t.here < 1 ? Math.max(near, t.keys[0]! * (1 - t.here) ** 3) : near);
      t.mesh.geometry.setDrawRange(0, n);
      t.mesh.visible = n > 0 && (t.seen?.(t.at) ?? true);
    }
    for (const s of this.small) s.mesh.visible = s.size > s.at.distanceTo(v.pos) * v.px * 1.5 * Math.min(1, this.limit);
  }
}
/**
 * Kleinkram eines Areals mit eigenem Netz nach derselben Regel: größte Teile zuerst, gezeichnet wird nur, was mindestens
 * `limit` Bildpunkte groß ist. Ohne Schatten, dafür ist er zu fein.
 */
export function graded(g: Geo, material: THREE.Material, receive = true, limit = 0.6): THREE.Mesh {
  const sorted = g.parts.map((p, i) => ({ p, key: weight(p) * (0.75 + 0.5 * scatter(i + 1)) })).sort((a, b) => b.key - a.key);
  const geometry = bake(sorted.map((q) => q.p), false, true), mesh = new THREE.Mesh(geometry, material), ends = new Uint32Array(sorted.length), keys = Float32Array.from(sorted, (q) => q.key);
  let n = 0;
  sorted.forEach((q, k) => (ends[k] = n += q.p.shape.getAttribute('position').count));
  geometry.computeBoundingBox();
  mesh.receiveShadow = receive;
  mesh.onBeforeRender = (_, __, camera) => {
    AT.setFromMatrixPosition(camera.matrixWorld);
    BOX.copy(geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
    geometry.setDrawRange(0, Tiles.count({ keys, ends }, BOX.distanceToPoint(AT) * U.uPx.value * limit));
  };
  return mesh;
}
const AT = new THREE.Vector3(), BOX = new THREE.Box3();
function free(this: THREE.BufferAttribute): void {
  this.array = new (this.array.constructor as Float32ArrayConstructor)(0);
}
