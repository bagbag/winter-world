import * as THREE from 'three';
import type { Draw, Eye, Sight } from '../regions/contract.ts';
import { beimWechsel } from '../sprache/index.ts';
import { Geo } from './geo.ts';
import { matStatic } from './material.ts';
import { visible } from './movers.ts';

type Item = { readonly mesh: THREE.Mesh; readonly draws: Draw[]; /** Hängt an einem bewegten Teil */ readonly an: boolean; readonly q: number; readonly x: number; readonly z: number; readonly sight: Sight | undefined; fresh: boolean; /** Größter Strich, also etwa die Höhe der Buchstaben */ size: number };

/** So lange wird je Bild gebaut, in Millisekunden. Ein angefangenes Schild wird fertig. */
const HAPPEN = 2;

/**
 * Gebaute Schrift (`Site.schrift`). Sie steckt nicht in den Kacheln, damit sie nach einem Sprachwechsel neu entstehen kann.
 * Es entsteht nur, was nah genug ist, und je Bild nur so viel, wie in `HAPPEN` passt: Ein Netz kann aus vielen Schildern bestehen, und die Buchstaben zu formen kostet am meisten. So ruckelt weder der Aufbau noch der Wechsel.
 */
export class Lettering {
  private items: Item[] = [];
  /** Gerade im Bau, `n` Schilder davon stehen schon */
  private bau: { readonly i: Item; readonly g: Geo; n: number } | null = null;
  private readonly finish: (parts: Geo['parts']) => void;
  /** `finish` trägt Teile eines Innenraums dort ein, wie bei `Site.near`. */
  constructor(finish: (parts: Geo['parts']) => void) {
    this.finish = finish;
    beimWechsel(() => {
      this.bau = null;
      for (const i of this.items) i.fresh = false;
    });
  }
  /** Loses mit gleicher Regel teilt sich je Aufruf von `owner` ein Netz, an einem bewegten Teil hängt ein eigenes. */
  private shared = new Map<object, Item[]>();
  add(owner: object, group: THREE.Object3D, q: number, x: number, z: number, draw: Draw, { an, ...sight }: Sight & { readonly an?: THREE.Object3D } = {}): void {
    const rule = sight.until === undefined && !sight.seen ? undefined : sight, mine = this.shared.get(owner) ?? [];
    this.shared.set(owner, mine);
    const old = an ? undefined : mine.find((i) => i.sight === rule);
    if (old) return void old.draws.push(draw);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), matStatic);
    mesh.visible = false;
    mesh.receiveShadow = true;
    const item: Item = { mesh, draws: [draw], an: an !== undefined, q, x, z, sight: rule, fresh: false, size: Infinity };
    this.items.push(item);
    if (an) {
      an.add(mesh);
      // Das Bauwerk hängt sonst nicht im Bild: Seine Teile zeichnet `Movers`.
      let top = an;
      while (top.parent) top = top.parent;
      if (top !== group) group.add(top);
    } else {
      mine.push(item);
      group.add(mesh);
    }
  }
  private build(bis: number): void {
    const { i, g } = this.bau!;
    do i.draws[this.bau!.n++]!(g);
    while (this.bau!.n < i.draws.length && performance.now() < bis);
    if (this.bau!.n < i.draws.length) return;
    this.bau = null;
    this.finish(g.parts);
    i.size = Math.max(0, ...g.parts.map((p) => p.size));
    i.mesh.geometry.dispose();
    i.mesh.geometry = g.form();
    i.mesh.geometry.computeBoundingSphere();
    i.fresh = true;
  }
  /** `pixels`: Bis hierher ist ein Ding der Größe 1 noch groß genug. */
  update(eye: Eye, pixels: number): void {
    const bis = performance.now() + HAPPEN;
    if (this.bau) this.build(bis);
    for (const i of this.items) {
      const m = i.mesh.matrixWorld.elements, ball = i.mesh.geometry.boundingSphere, own = i.an;
      // Ein Netz über das ganze Areal zählt ab seinem Rand.
      const x = own ? m[12]! : (ball?.center.x ?? i.x), z = own ? m[14]! : (ball?.center.z ?? i.z), y = own ? m[13]! : (ball?.center.y ?? 0), reach = Math.hypot(eye.x - x, eye.y - y, eye.z - z) - (ball?.radius ?? 0);
      const near = reach < Math.min(i.size, 3) * pixels && visible(eye, x, y, z, 1, Infinity, i.sight ?? {});
      if (near && !i.fresh && !this.bau && performance.now() < bis) {
        this.bau = { i, g: Object.assign(new Geo(), { q: i.q }), n: 0 };
        this.build(bis);
      }
      i.mesh.visible = near && ball !== null;
    }
  }
}
