import * as THREE from 'three';
import type { OnScreen, Ref, Spot, Target, Thing, ThingId } from '../contract.ts';
import type { SimPort } from '../sim/port.ts';
import { TOWN_Z } from '../world/layout.ts';
import type { Shown } from '../shown.ts';
import type { CameraRig } from './camera/rig.ts';
import { bodyKey } from './camera/subjects.ts';
import { TALL, type Tree } from './forest.ts';

type Seen = { x: number; y: number; depth: number; ahead: boolean };
export type Hit = { readonly target: Target; readonly at: Spot | null };

/** Was unter einem Bildpunkt liegt, wo etwas im Bild ist und ob man es von hier aus sieht. */
export class Picker {
  private readonly cam: THREE.PerspectiveCamera;
  private readonly rig: CameraRig;
  private readonly port: SimPort;
  private readonly shown: Shown;
  private readonly trees: readonly Tree[];
  private readonly v = new THREE.Vector3();

  constructor(shown: Shown, rig: CameraRig, port: SimPort, trees: readonly Tree[]) {
    this.shown = shown;
    this.cam = rig.cam;
    this.rig = rig;
    this.port = port;
    this.trees = trees;
  }
  private project(s: Spot): Seen {
    const v = this.v.set(s.x, s.y, s.z).applyMatrix4(this.cam.matrixWorldInverse), depth = -v.z;
    v.applyMatrix4(this.cam.projectionMatrix);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, depth, ahead: depth > this.cam.near };
  }
  onScreen(ref: Ref): OnScreen | null {
    const s = this.mark(ref);
    return s && this.inFrame(s);
  }
  private inFrame(s: Spot): OnScreen {
    const p = this.project(s), inside = p.ahead && p.x >= 0 && p.y >= 0 && p.x <= innerWidth && p.y <= innerHeight;
    if (inside) return { x: p.x, y: p.y, edge: false };
    // Was hinter der Kamera liegt, erscheint gespiegelt; der Rand zeigt in die wahre Richtung.
    const cx = innerWidth / 2, cy = innerHeight / 2, k = p.ahead ? 1 : -1, dx = (p.x - cx) * k, dy = (p.y - cy) * k, f = Math.min(cx / (Math.abs(dx) || 1e-6), cy / (Math.abs(dy) || 1e-6));
    return { x: cx + dx * f, y: cy + dy * f, edge: true };
  }
  /** Freie Sicht; `own` ist der Körper des Ziels selbst */
  private clear(s: Spot, own?: string): boolean {
    const c = this.cam.position;
    return this.rig.set.sight.clear(c.x, c.y, c.z, s.x, s.y, s.z, own, 0.985);
  }
  /** Leute, Wichtel und Fahrzeuge, die gerade draußen zu sehen sind, mit ihrer Größe zum Antippen */
  private *living(): Generator<{ ref: Ref; at: Spot; size: number; own?: string }> {
    const { port } = this;
    for (const id of port.people()) {
      const b = port.body(id)!;
      if (!b.it.visible || (b.kind === 'wichtel' && this.cam.position.z < TOWN_Z)) continue;
      yield { ref: id, at: port.spot(id)!, size: b.kind === 'wichtel' ? 1 : 1.3 };
    }
    for (const id of port.vehicles()) {
      const cars = port.cars(id), own = bodyKey(this.shown.world, id);
      yield { ref: id, at: port.spot(id)!, size: cars.length ? 3 : 2.2, own };
      for (const at of cars) yield { ref: id, at, size: 3, own };
      // Die Hülle ist groß und hängt hoch über dem Korb; getippt wird auf beides.
      if (id === 'fahrzeug:ballon') {
        const { x, y, z } = port.spot(id)!;
        yield { ref: id, at: { x, y: y + 2.9, z }, size: 5.2, own };
        yield { ref: id, at: { x, y: y - 3, z }, size: 2.2, own };
      }
    }
  }
  /** `leute`: nur wer lebt. Ein Haus oder Baum daneben fängt den Tipp dann nicht ab. */
  pick(px: number, py: number, coarse: boolean, leute = false): Hit {
    let best = Infinity, hit: { ref: Ref; at: Spot; own?: string } | null = null;
    const test = (ref: Ref, at: Spot, size: number, check: boolean, own?: string) => {
      const p = this.project(at);
      if (!p.ahead) return;
      const d = Math.hypot(p.x - px, p.y - py), reach = Math.max(coarse ? 26 : 16, (size * innerHeight) / p.depth), score = d / reach + p.depth * 0.0004;
      if (d < reach && score < best && (!check || this.clear(at, own))) {
        best = score;
        hit = { ref, at, own };
      }
    };
    for (const q of this.living()) if (!leute || q.ref.startsWith('person:')) test(q.ref, q.at, q.size, true, q.own);
    if (leute) return { target: (hit as { ref: Ref } | null)?.ref ?? 'boden', at: null };
    // Vom ganzen Tisch aus läutet niemand aus Versehen eine Glocke.
    const near = this.near();
    // Der Fang eines Pulthebels reicht von der Kugel oben bis zur Kugel unten. Wer etwas zum Anfassen trifft, meint nicht den Ort, dessen Mitte dahinter liegt.
    for (const t of this.port.atlas.things) if (t.kind !== 'griff' || near) for (const at of [t.at, ...(t.also ?? [])]) test(t.id, at, t.reach ?? (t.kind === 'hebel' ? 2 : 1.4), true);
    const home = this.port.atlas.things.find((t) => t.id === hit?.ref)?.place;
    for (const p of this.port.atlas.places) if (p.id !== home) test(p.id, p.at, p.rank === 3 ? 4.5 : 3.4, false);
    const ground = this.rig.pick(px, py), tree = this.tree(px, py, coarse);
    // Ein Haus fängt viel Umgebung ein; wer wirklich auf einen Baum tippt, meint ihn.
    if (tree && (!hit || (hit as { ref: Ref }).ref.startsWith('ort:')) && best > 0.35) return { target: 'baum', at: tree };
    if (hit) return { target: (hit as { ref: Ref }).ref, at: (hit as { at: Spot }).at };
    return { target: 'boden', at: ground };
  }
  /** Der vorderste Baum unter dem Zeiger, vom Fuß bis zur Spitze. Hinter Häusern und Hügeln gilt er nicht. */
  private tree(px: number, py: number, coarse: boolean): Spot | null {
    const c = this.cam.position, d = this.v.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(this.cam).sub(c).normalize(), flat = d.x * d.x + d.z * d.z;
    let best: Spot | null = null, near = Infinity;
    if (flat < 1e-4) return null;
    for (const t of this.trees) {
      // Wo der Blick der Achse des Baums am nächsten kommt
      const way = ((t.x - c.x) * d.x + (t.z - c.z) * d.z) / flat;
      if (way <= 0 || way >= near) continue;
      const aside = Math.hypot(c.x + d.x * way - t.x, c.z + d.z * way - t.z);
      if (aside > 1.7 * t.s) continue;
      const y = this.rig.set.sight.terrain.height(t.x, t.z), up = (c.y + d.y * way - y) / (TALL * t.s);
      if (up < -0.03 || up > 1.03 || aside > (1.35 * (1 - 0.8 * up) + (coarse ? 0.25 : 0.1)) * t.s) continue;
      const free = Math.max(0, 1 - (1.5 * t.s) / way);
      if (this.rig.set.sight.clear(c.x, c.y, c.z, c.x + d.x * way, c.y + d.y * way, c.z + d.z * way, undefined, free)) [near, best] = [way, { x: t.x, y, z: t.z }];
    }
    return best;
  }
  /** Nah genug, um etwas anzufassen */
  private near(): boolean {
    return this.rig.stage() === 'nah' || this.rig.stage() === 'straße';
  }
  /** Messing, das von hier aus lockt */
  brass(): ThingId[] {
    return this.near() ? this.port.atlas.things.filter((t) => t.kind === 'griff' && t.brass && this.seen(t.id, t.at)).map((t) => t.id) : [];
  }
  /** Alles zum Anfassen, das man von hier aus sieht */
  handles(): ThingId[] {
    return this.port.atlas.things.filter((t) => (t.brass || t.kind === 'hebel' || t.kind === 'griff') && this.shows(t)).map((t) => t.id);
  }
  /** Die Stelle eines Dings, die man von hier aus sieht. Eine Glocke läutet oben wie unten am Seil. */
  private shows(t: Thing): Spot | undefined {
    return [t.at, ...(t.also ?? [])].find((at) => !this.inFrame(at).edge && this.clear(at));
  }
  /** Wo ein Hinweis auf `ref` hingehört */
  mark(ref: Ref): Spot | null {
    const t = this.port.atlas.things.find((q) => q.id === ref);
    return (t?.also && this.shows(t)) ?? this.port.spot(ref);
  }
  private seen(ref: Ref, at: Spot, own?: string): boolean {
    const s = this.onScreen(ref);
    return !!s && !s.edge && this.clear(at, own);
  }
  inSight(max: number): { target: Target; label: string }[] {
    const { port } = this, off = (r: Ref) => { const s = this.onScreen(r)!; return Math.hypot(s.x - innerWidth / 2, s.y - innerHeight / 2); }, close = this.near();
    const first = <T extends { ref: Ref }>(l: T[], n: number): T[] => l.map((q) => [off(q.ref), q] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map((q) => q[1]);
    const out: { target: Target; label: string }[] = first(port.atlas.things.filter((t) => t.kind !== 'schild' && (t.kind !== 'griff' || close) && this.shows(t)).map((t) => ({ ref: t.id as Ref, verb: t.verb })), 5).map((t) => ({ target: t.ref, label: t.verb }));
    // Aus der Ferne sind Leute Punkte; dort führt die Liste nur Orte.
    const seen = new Set<Ref>(), living = close ? [...this.living()].filter((q) => !seen.has(q.ref) && seen.add(q.ref) && this.seen(q.ref, q.at, q.own)) : [];
    for (const q of first(living, 4)) {
      const v = q.ref.startsWith('person:') ? port.person(q.ref as `person:${string}`) : port.vehicle(q.ref as `fahrzeug:${string}`);
      if (v) out.push({ target: q.ref, label: `${v.name}, ${v.now}` });
    }
    out.push(...first(port.atlas.places.filter((p) => p.rank < 3 || close).map((p) => ({ ref: p.id as Ref, name: p.name })).filter((p) => !this.onScreen(p.ref)!.edge), close ? 3 : 6).map((p) => ({ target: p.ref, label: p.name })));
    if (close) {
      const g = this.rig.pick(innerWidth / 2, innerHeight / 2);
      out.splice(max - 2);
      if (g) out.push({ target: 'boden', label: 'Schneeball werfen' });
      if (g && this.middleTree()) out.push({ target: 'baum', label: 'Baum schütteln' });
    }
    return out.slice(0, max);
  }
  /** Baum, der der Bildmitte am nächsten steht. Für die Liste und die Tastatur. */
  middleTree(): Spot | null {
    let best: Spot | null = null, d = Math.min(innerWidth, innerHeight) * 0.3;
    for (const t of this.trees) {
      const at = { x: t.x, y: this.rig.set.sight.terrain.height(t.x, t.z), z: t.z }, p = this.project(at), r = Math.hypot(p.x - innerWidth / 2, p.y - innerHeight / 2);
      if (p.ahead && r < d) [d, best] = [r, at];
    }
    return best;
  }
}
