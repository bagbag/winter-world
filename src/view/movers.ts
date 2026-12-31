import * as THREE from 'three';
import type { Draw, Eye, Sight, Step } from '../regions/contract.ts';
import { ordnen, sammelnetz, type Folge } from './fein.ts';
import { Geo, bake } from './geo.ts';
import { ablegenAlle, packen } from './kopie.ts';

/** Ist etwas der Größe `size` an dieser Stelle groß genug im Bild und nach seiner eigenen Regel zu sehen? */
export const visible = (eye: Eye, x: number, y: number, z: number, size: number, pixels: number, s: Sight): boolean => {
  const d = Math.hypot(eye.x - x, eye.y - y, eye.z - z);
  return d < size * pixels && d < (s.until ?? Infinity) && (s.seen?.(eye) ?? true);
};
type Shape = { readonly id: number; readonly size: number };
type Item = { readonly o: THREE.Object3D; readonly steps: readonly { readonly shape: Shape; readonly until: number }[]; readonly sight: Sight; id: number; shape: Shape; /** Größter eigener Maßstab bisher */ groß: number };
const NOTHING: Shape = { id: -1, size: 0 };

/**
 * Alle bewegten Teile der Areale in einem Zeichenaufruf. Jedes Teil ist nach außen ein gewöhnliches Object3D,
 * das man verschiebt, dreht, verschachtelt und ausblendet. Hier wird nur seine Lage abgeschrieben.
 */
/** Teile unter einer Wurzel. `frei`: So viel näher durfte ihr zuletzt alles kommen, ohne dass etwas zu sehen wäre; `weg` und `at` sind Augenweg und Lage dabei. */
type Group = { readonly root: THREE.Object3D; readonly items: Item[]; frei: number; weg: number; readonly at: THREE.Vector3 };
/** So weit bewegt sich ein Teil gegen seine Wurzel, bis es wieder an der Reihe ist. */
const REGUNG = 5;
export class Movers {
  private forms: THREE.BufferGeometry[] = [];
  private folgen: Folge[] = [];
  private known = new Map<Draw, Map<number, Shape>>();
  private items: Item[] = [];
  private groups: Group[] = [];
  /** Wo das Auge zuletzt war und wie weit es bisher insgesamt gewandert ist */
  private readonly auge = new THREE.Vector3();
  private weg = 0;
  private frame = 0;
  private batch: THREE.BatchedMesh | null = null;

  /** Gleiches `draw` im selben Stromviertel teilt sich die Form. */
  add(draw: Draw | readonly Step[], q: number, sight: Sight = {}): THREE.Object3D {
    if (this.batch) throw new Error('Bewegte Teile müssen beim Aufbau angemeldet werden');
    const o = new THREE.Group(), steps = (typeof draw === 'function' ? [{ draw, until: Infinity }] : draw).map((s) => ({ shape: this.shape(s.draw, q), until: s.until }));
    const first = steps.find((s) => s.shape !== NOTHING);
    if (first) this.items.push({ o, steps, sight, id: -1, shape: first.shape, groß: 1 });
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
      const { parts, folge } = ordnen(g.parts), form = bake(parts, false, true);
      this.folgen.push(folge);
      form.computeBoundingSphere();
      s = { id: this.forms.push(form) - 1, size: form.boundingSphere!.radius * 2 };
    }
    this.known.set(draw, by.set(q, s));
    return s;
  }
  /** Nach dem Aufbau aller Areale einmal rufen */
  finish(material: THREE.Material): THREE.BatchedMesh | null {
    if (!this.items.length) return null;
    const b = (this.batch = new THREE.BatchedMesh(this.items.length, this.forms.reduce((n, s) => n + s.getAttribute('position').count, 0), this.forms.reduce((n, s) => n + s.index!.count, 0), material));
    // Kennungen vergibt BatchedMesh fortlaufend ab 0, also gleich unseren.
    for (const f of this.forms) b.addGeometry(packen(f));
    ablegenAlle(b, this.forms.length);
    const roots = new Map<THREE.Object3D, Item[]>();
    for (const i of this.items) {
      i.id = b.addInstance(i.shape.id);
      let r = i.o;
      while (r.parent) r = r.parent;
      roots.get(r)?.push(i) ?? roots.set(r, [i]);
    }
    this.groups = [...roots].map(([root, items]) => ({ root, items, frei: 0, weg: 0, at: new THREE.Vector3() }));
    this.forms = [];
    this.known.clear();
    b.castShadow = b.receiveShadow = true;
    sammelnetz(b, this.folgen);
    // Geprüft wird je Teil, nicht für alle zusammen.
    b.frustumCulled = false;
    return b;
  }
  /** `pixels`: Bis hierher ist ein Ding der Größe 1 noch groß genug. `alle`: auch, was sonst warten darf */
  update(eye: Eye, pixels: number, alle = false): void {
    const b = this.batch;
    if (!b) return;
    this.frame++;
    this.weg += this.auge.distanceTo(eye);
    this.auge.set(eye.x, eye.y, eye.z);
    this.groups.forEach((g, k) => {
      // Was jenseits seiner Sichtweite liegt, wartet, solange weder das Auge noch das Ding selbst ihr nahe gekommen ist, auch nicht mit einem Sprung.
      if ((this.frame + k) % 4 && !alle && g.frei > REGUNG + this.weg - g.weg + g.at.distanceTo(g.root.position) && g.items.every((i) => Math.abs(i.o.scale.x) <= i.groß)) return;
      if (!g.root.visible && !alle) {
        for (const i of g.items) b.setVisibleAt(i.id, false);
        return;
      }
      g.root.updateMatrixWorld();
      g.frei = Infinity;
      g.weg = this.weg;
      g.at.copy(g.root.position);
      for (const i of g.items) this.lay(b, i, g, eye, pixels);
    });
  }
  private lay(b: THREE.BatchedMesh, i: Item, g: Group, eye: Eye, pixels: number): void {
    const m = i.o.matrixWorld.elements, x = m[12]!, y = m[13]!, z = m[14]!, d = Math.hypot(eye.x - x, eye.y - y, eye.z - z);
    const shape = i.steps.length > 1 ? (i.steps.find((s) => d < s.until)?.shape ?? NOTHING) : i.shape, size = shape.size * Math.hypot(m[0]!, m[1]!, m[2]!);
    // Nur nach der Größe: Eigene Regeln und Ausgeblendetes können sich mit einem Schlag ändern. Es zählt die größte, die das Teil je hatte, mindestens die gezeichnete, denn es wächst vielleicht gerade.
    const eigen = Math.abs(i.o.scale.x);
    i.groß = Math.max(i.groß, eigen);
    g.frei = Math.min(g.frei, size && d - Math.max(shape.size, size, (size / eigen) * i.groß) * pixels);
    let show = shape !== NOTHING && visible(eye, x, y, z, size, pixels, i.sight);
    for (let o: THREE.Object3D | null = i.o; o && show; o = o.parent) show = o.visible;
    b.setVisibleAt(i.id, show);
    if (!show) return;
    if (shape !== i.shape) b.setGeometryIdAt(i.id, (i.shape = shape).id);
    b.setMatrixAt(i.id, i.o.matrixWorld);
  }
}
