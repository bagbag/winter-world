import * as THREE from 'three';
import type { Draw, Eye, Sight, Step } from '../regions/contract.ts';
import { ordnen, sammelnetz, type Folge } from './fein.ts';
import { Geo, bake } from './geo.ts';
import { kugel } from './huelle.ts';
import { ablegenAlle, dazu, packen } from './kopie.ts';

/** Ist etwas der Größe `size` an dieser Stelle groß genug im Bild und nach seiner eigenen Regel zu sehen? */
export const visible = (eye: Eye, x: number, y: number, z: number, size: number, pixels: number, s: Sight): boolean => {
  const d = Math.sqrt((eye.x - x) ** 2 + (eye.y - y) ** 2 + (eye.z - z) ** 2);
  return d < size * pixels && d < (s.until ?? Infinity) && (s.seen?.(eye) ?? true);
};
/** `weit`: So weit reicht die Form höchstens von ihrem Nullpunkt. */
type Shape = { readonly id: number; readonly size: number; readonly weit: number };
type Item = { readonly o: THREE.Object3D; readonly areal: number; readonly steps: readonly { readonly shape: Shape; readonly until: number }[]; readonly sight: Sight; id: number; shape: Shape; /** Größter eigener Maßstab bisher */ groß: number };
const NOTHING: Shape = { id: -1, size: 0, weit: 0 };

/**
 * Alle bewegten Teile der Areale in einem Zeichenaufruf. Jedes Teil ist nach außen ein gewöhnliches Object3D,
 * das man verschiebt, dreht, verschachtelt und ausblendet. Hier wird nur seine Lage abgeschrieben.
 */
/** Teile eines Areals unter einer Wurzel. `frei`: So viel näher durfte ihr zuletzt alles kommen, ohne dass etwas zu sehen wäre; `weg` und `at` sind Augenweg und Lage dabei. `aus`: Die Wurzel ist verborgen und alles darunter schon abgemeldet. */
type Group = { readonly root: THREE.Object3D; readonly items: Item[]; frei: number; weg: number; readonly at: THREE.Vector3; aus: boolean; /** Hängt nicht in der Szene, niemand sonst führt sie nach */ readonly lose: boolean };
/** So weit bewegt sich ein Teil gegen seine Wurzel, bis es wieder an der Reihe ist. */
const REGUNG = 5, ORT = new THREE.Vector3();
export class Movers {
  private forms: THREE.BufferGeometry[] = [];
  private folgen: Folge[] = [];
  private known = new Map<Draw, Map<number, Shape>>();
  private items: Item[] = [];
  /** Je Areal */
  private groups: Group[][] = [];
  /** Wo das Auge zuletzt war und wie weit es bisher insgesamt gewandert ist */
  private readonly auge = new THREE.Vector3();
  private weg = 0;
  private frame = 0;
  private alle = false;
  private batch: THREE.BatchedMesh | null = null;

  /** Gleiches `draw` im selben Stromviertel teilt sich die Form. `areal`: Mit dessen `update` kommt auch dieses Teil an die Reihe. */
  add(draw: Draw | readonly Step[], q: number, sight: Sight = {}, areal = 0): THREE.Object3D {
    if (this.batch) throw new Error('Bewegte Teile müssen beim Aufbau angemeldet werden');
    const o = new THREE.Group(), steps = (typeof draw === 'function' ? [{ draw, until: Infinity }] : draw).map((s) => ({ shape: this.shape(s.draw, q), until: s.until }));
    const first = steps.find((s) => s.shape !== NOTHING);
    if (first) this.items.push({ o, areal, steps, sight, id: -1, shape: first.shape, groß: 1 });
    return o;
  }
  private shape(draw: Draw, q: number): Shape {
    const by = this.known.get(draw) ?? new Map<number, Shape>(), old = by.get(q);
    if (old) return old;
    const g = new Geo();
    g.q = q;
    draw(g);
    let s = NOTHING;
    if (!g.empty) {
      const { parts, folge } = ordnen(g.parts), form = packen(bake(parts, false, true));
      this.folgen.push(folge);
      const { center, radius } = kugel(form);
      s = { id: this.forms.push(form) - 1, size: radius * 2, weit: center.length() + radius };
    }
    this.known.set(draw, by.set(q, s));
    return s;
  }
  /** Nach dem Aufbau aller Areale einmal rufen. `szene` ist die Gruppe, in der sie alle hängen. `ganz`: Auch auf „niedrig“ bleibt aus der Ferne jedes Bauteil. */
  finish(material: THREE.Material, szene: THREE.Object3D, ganz = false): THREE.BatchedMesh | null {
    if (!this.items.length) return null;
    const b = (this.batch = new THREE.BatchedMesh(this.items.length, this.forms.reduce((n, s) => n + s.getAttribute('position').count, 0), this.forms.reduce((n, s) => n + s.index!.count, 0), material));
    // Kennungen vergibt BatchedMesh fortlaufend ab 0, also gleich unseren.
    const n = this.forms.length;
    // Jede Form geht, sobald sie im gemeinsamen Netz liegt, sonst stünden am Ende beide ganz da.
    for (let f; (f = this.forms.shift()); ) dazu(b, f);
    ablegenAlle(b, n);
    const roots = new Map<THREE.Object3D, Group>();
    for (const i of this.items) {
      i.id = b.addInstance(i.shape.id);
      let r = i.o;
      while (r.parent && r.parent !== szene) r = r.parent;
      let g = roots.get(r);
      if (!g) {
        roots.set(r, (g = { root: r, items: [], frei: 0, weg: 0, at: new THREE.Vector3(), aus: false, lose: !r.parent }));
        (this.groups[i.areal] ??= []).push(g);
      }
      g.items.push(i);
    }
    this.known.clear();
    b.castShadow = b.receiveShadow = true;
    sammelnetz(b, this.folgen, ganz);
    return b;
  }
  /** Einmal je Bild, vor den Arealen. `alle`: auch, was sonst warten darf */
  begin(eye: Eye, alle: boolean): void {
    this.alle = alle;
    this.frame++;
    this.weg += this.auge.distanceTo(eye);
    this.auge.set(eye.x, eye.y, eye.z);
  }
  /**
   * Schreibt ab, wohin das Areal seine Teile gestellt hat. `pixels`: Bis hierher ist ein Ding der Größe 1 noch groß genug. `stets`: Das Areal ist in jedem Bild an der Reihe, zu Kleines darf dann aussetzen.
   * `raum` wächst um jede Stelle, an der etwas zu sehen ist.
   */
  update(areal: number, eye: Eye, pixels: number, stets: boolean, raum: THREE.Box3): void {
    const { batch: b, alle } = this, groups = this.groups[areal];
    if (!b || !groups) return;
    groups.forEach((g, k) => {
      // Was jenseits seiner Sichtweite liegt, wartet, solange weder das Auge noch das Ding selbst ihr nahe gekommen ist, auch nicht mit einem Sprung.
      if (stets && (this.frame + k) % 4 && !alle && g.frei > REGUNG + this.weg - g.weg + g.at.distanceTo(g.root.position) && g.items.every((i) => Math.abs(i.o.scale.x) <= i.groß)) return;
      if (!g.root.visible && !alle) {
        if (!g.aus) for (const i of g.items) b.setVisibleAt(i.id, false);
        g.aus = true;
        return;
      }
      g.aus = false;
      // Was in der Szene hängt, hat `Scenery` schon nachgeführt.
      if (g.lose) g.root.updateMatrixWorld();
      g.frei = Infinity;
      g.weg = this.weg;
      g.at.copy(g.root.position);
      for (const i of g.items) this.lay(b, i, g, eye, pixels, raum);
    });
  }
  /** Gilt `frage` für eines der gezeigten Teile dieses Areals, da, wo sie zuletzt standen? */
  einer(areal: number, frage: (x: number, y: number, z: number, r: number) => boolean): boolean {
    const { batch: b } = this;
    return !!b && !!this.groups[areal]?.some((g) => g.items.some((i) => {
      const m = i.o.matrixWorld.elements;
      return b.getVisibleAt(i.id) && frage(m[12]!, m[13]!, m[14]!, i.shape.weit * Math.sqrt(m[0]! ** 2 + m[1]! ** 2 + m[2]! ** 2));
    }));
  }
  private lay(b: THREE.BatchedMesh, i: Item, g: Group, eye: Eye, pixels: number, raum: THREE.Box3): void {
    const m = i.o.matrixWorld.elements, x = m[12]!, y = m[13]!, z = m[14]!, d = Math.sqrt((eye.x - x) ** 2 + (eye.y - y) ** 2 + (eye.z - z) ** 2);
    const shape = i.steps.length > 1 ? (i.steps.find((s) => d < s.until)?.shape ?? NOTHING) : i.shape, size = shape.size * Math.sqrt(m[0]! ** 2 + m[1]! ** 2 + m[2]! ** 2);
    // Nur nach der Größe: Eigene Regeln und Ausgeblendetes können sich mit einem Schlag ändern. Es zählt die größte, die das Teil je hatte, mindestens die gezeichnete, denn es wächst vielleicht gerade.
    const eigen = Math.abs(i.o.scale.x);
    i.groß = Math.max(i.groß, eigen);
    g.frei = Math.min(g.frei, size && d - Math.max(shape.size, size, (size / eigen) * i.groß) * pixels);
    let show = shape !== NOTHING && visible(eye, x, y, z, size, pixels, i.sight);
    for (let o: THREE.Object3D | null = i.o; o && show; o = o.parent) show = o.visible;
    b.setVisibleAt(i.id, show);
    if (!show) return;
    const weit = (shape.weit / shape.size) * size;
    raum.expandByPoint(ORT.set(x - weit, y - weit, z - weit)).expandByPoint(ORT.set(x + weit, y + weit, z + weit));
    if (shape !== i.shape) b.setGeometryIdAt(i.id, (i.shape = shape).id);
    b.setMatrixAt(i.id, i.o.matrixWorld);
  }
}
