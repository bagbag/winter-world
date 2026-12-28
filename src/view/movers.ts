import * as THREE from 'three';
import type { Draw, Eye, Sight, Step } from '../regions/contract.ts';
import { Geo, bake } from './geo.ts';
import { ablegenAlle, packen } from './kopie.ts';

/** Ist etwas der Größe `size` an dieser Stelle groß genug im Bild und nach seiner eigenen Regel zu sehen? */
export const visible = (eye: Eye, x: number, y: number, z: number, size: number, pixels: number, s: Sight): boolean => {
  const d = Math.hypot(eye.x - x, eye.y - y, eye.z - z);
  return d < size * pixels && d < (s.until ?? Infinity) && (s.seen?.(eye) ?? true);
};
type Shape = { readonly id: number; readonly size: number };
type Item = { readonly o: THREE.Object3D; readonly steps: readonly { readonly shape: Shape; readonly until: number }[]; readonly sight: Sight; id: number; shape: Shape };
const NOTHING: Shape = { id: -1, size: 0 };

/**
 * Alle bewegten Teile der Areale in einem Zeichenaufruf. Jedes Teil ist nach außen ein gewöhnliches Object3D,
 * das man verschiebt, dreht, verschachtelt und ausblendet. Hier wird nur seine Lage abgeschrieben.
 */
export class Movers {
  private forms: THREE.BufferGeometry[] = [];
  private known = new Map<Draw, Map<number, Shape>>();
  private items: Item[] = [];
  private roots: THREE.Object3D[] = [];
  private batch: THREE.BatchedMesh | null = null;

  /** Gleiches `draw` im selben Stromviertel teilt sich die Form. */
  add(draw: Draw | readonly Step[], q: number, sight: Sight = {}): THREE.Object3D {
    if (this.batch) throw new Error('Bewegte Teile müssen beim Aufbau angemeldet werden');
    const o = new THREE.Group(), steps = (typeof draw === 'function' ? [{ draw, until: Infinity }] : draw).map((s) => ({ shape: this.shape(s.draw, q), until: s.until }));
    const first = steps.find((s) => s.shape !== NOTHING);
    if (first) this.items.push({ o, steps, sight, id: -1, shape: first.shape });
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
      const form = bake(g.parts, false, true);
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
    const roots = new Set<THREE.Object3D>();
    for (const i of this.items) {
      i.id = b.addInstance(i.shape.id);
      let r = i.o;
      while (r.parent) r = r.parent;
      roots.add(r);
    }
    this.roots = [...roots];
    this.forms = [];
    this.known.clear();
    b.castShadow = b.receiveShadow = true;
    b.sortObjects = false;
    // Geprüft wird je Teil, nicht für alle zusammen.
    b.frustumCulled = false;
    return b;
  }
  /** `pixels`: Bis hierher ist ein Ding der Größe 1 noch groß genug. */
  update(eye: Eye, pixels: number): void {
    const b = this.batch;
    if (!b) return;
    for (const r of this.roots) r.updateMatrixWorld();
    for (const i of this.items) {
      const m = i.o.matrixWorld.elements, x = m[12]!, y = m[13]!, z = m[14]!;
      let shape = i.shape;
      if (i.steps.length > 1) {
        const d = Math.hypot(eye.x - x, eye.y - y, eye.z - z);
        shape = i.steps.find((s) => d < s.until)?.shape ?? NOTHING;
      }
      let show = shape !== NOTHING && visible(eye, x, y, z, shape.size * Math.hypot(m[0]!, m[1]!, m[2]!), pixels, i.sight);
      for (let o: THREE.Object3D | null = i.o; o && show; o = o.parent) show = o.visible;
      b.setVisibleAt(i.id, show);
      if (!show) continue;
      if (shape !== i.shape) b.setGeometryIdAt(i.id, (i.shape = shape).id);
      b.setMatrixAt(i.id, i.o.matrixWorld);
    }
  }
}
