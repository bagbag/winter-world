import * as THREE from 'three';
import type { OnScreen, PlaceId, Ref, Spot, Target, Thing, ThingId } from '../contract.ts';
import type { SimPort } from '../sim/port.ts';
import { brände, holzBei } from '../sim/streichholz.ts';
import { HALF_X, HALF_Z, TOWN_Z, floorAt, heightAt, houses, type House } from '../world/layout.ts';
import { SEA } from '../world/table/shapes.ts';
import { plans } from '../regions/all-plans.ts';
import { KOPF, hölzer } from '../world/wald.ts';
import type { Shown } from '../shown.ts';
import type { CameraRig } from './camera/rig.ts';
import { bodyKey } from './camera/subjects.ts';
import { TALL, type Tree } from './forest.ts';

type Seen = { x: number; y: number; depth: number; ahead: boolean };
/** `at`: die getroffene Stelle, bei Orten und Häusern die Oberfläche und nicht ihre Mitte */
export type Hit = { readonly target: Target; readonly at: Spot | null };
/** Entfernung längs der Blickachse von dem, was an einem Bildpunkt zu sehen ist, siehe `Engine.distance` */
export type Tiefe = (x: number, y: number) => number | null;
/** Weiter schaut ein Tipp nicht. */
const REACH = 900;
/** So viel näher muss etwas sein, damit es eine Sache verdeckt und nicht zu ihr gehört. */
const DAVOR = 3;
/** Dasselbe für alles, was in einem Klotz steckt: Die Theke davor gehört dazu, die Rückwand des Hauses nicht. */
const DAVOR_DRIN = 1.3;
/** Ab dieser Höhe über dem Boden gilt etwas als Sache und nicht mehr als Schnee. */
const ÜBER_BODEN = 0.2;
/** Anteil der Bildhöhe eines Orts, in dem etwas noch zu ihm gehört: bei Gebautem vom Rand bis zum Ort, sonst von der Stelle aus. Lieber kein Name als ein falscher, die Tribüne ist nicht das Rathaus. */
const ORT = { gebaut: 0.2, sonst: 0.3 } as const;
/** So weit reicht jemand zur Seite. Wer weiter daneben tippt und dort etwas mit Namen sieht, meint das. */
const ARMLANG = 1.2;
const bauten = Object.values(plans).flatMap((r) => [r, ...Object.values(r.districts)]).filter((c) => c.places.length).flatMap(({ blocks = [], decks = [], places }) => [...blocks, ...decks.map((d) => d.area)].map((area) => ({ area, places })));

/** Höhe über dem Boden, auf dem man hier steht. An einer Turmwand ist das nicht die Plattform oben. */
function über({ x, y, z }: Spot): number {
  const f = floorAt(x, z);
  return y < f - 0.4 ? y - heightAt(x, z) : y - f;
}
/** Abstand einer Stelle von einer gedrehten Grundfläche, innen negativ */
function beside(r: { readonly x: number; readonly z: number; readonly ry: number; readonly w: number; readonly d: number }, x: number, z: number): number {
  const c = Math.cos(r.ry), s = Math.sin(r.ry), dx = x - r.x, dz = z - r.z;
  return Math.max(Math.abs(dx * c - dz * s) - r.w / 2, Math.abs(dx * s + dz * c) - r.d / 2);
}

/** Was unter einem Bildpunkt liegt, wo etwas im Bild ist und ob man es von hier aus sieht. */
export class Picker {
  private readonly cam: THREE.PerspectiveCamera;
  private readonly rig: CameraRig;
  private readonly port: SimPort;
  private readonly shown: Shown;
  private readonly trees: readonly Tree[];
  private readonly tiefe: Tiefe;
  private readonly v = new THREE.Vector3();

  constructor(shown: Shown, rig: CameraRig, port: SimPort, trees: readonly Tree[], tiefe: Tiefe = () => null) {
    this.tiefe = tiefe;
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
  /**
   * Freie Sicht; `own` ist der Körper des Ziels selbst. Ein Klotz, in dem das Ziel steckt, verdeckt es nicht: Er hält die Kamera fern und ist gröber als der Bau,
   * sonst wären Wirte hinter der Theke und Pinguine auf dem Eis nicht antippbar. Ob dort wirklich etwas davor ist, sagt das Bild (`hidden`).
   */
  private clear(s: Spot, own?: string): boolean {
    const c = this.cam.position;
    return this.rig.set.sight.clear(c.x, c.y, c.z, s.x, s.y, s.z, own, 0.985, true);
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
    // Kleines und Bewegtes geht vor, solange man es sieht. Alles andere entscheidet, was unter dem Finger wirklich zu sehen ist.
    const depth = this.tiefe(px, py);
    const at = this.surface(px, py, depth);
    if (hit && !this.hidden((hit as { ref: Ref }).ref, (hit as { at: Spot }).at, depth)) {
      const { ref, at: da } = hit as { ref: Ref; at: Spot }, neben = depth !== null && at && ref.startsWith('person:') && Math.hypot(at.x - da.x, at.z - da.z) > ARMLANG ? this.owner(at) : null;
      // Ein großer Griff reicht weit um seine Mitte. Liegt darunter in Wahrheit ein Streichholz, ist das gemeint.
      const holz = near && depth !== null && at && this.port.atlas.things.some((t) => t.id === ref && t.kind === 'griff') && Math.hypot(at.x - da.x, at.y - da.y, at.z - da.z) > ARMLANG ? this.holz(px, py, depth) : null;
      if (holz?.genau) return { target: 'baum', at: holz.at };
      return neben ?? { target: ref, at: da };
    }
    hit = null;
    // Ohne Bild unter dem Finger, und wo er knapp neben einer Krone den Himmel trifft, sucht der Blick selbst nach einem Baum.
    const tree = Number.isFinite(depth ?? Infinity) ? null : this.tree(px, py, coarse);
    if (tree) return { target: 'baum', at: tree };
    // Ein Streichholz ist dünner als ein Finger: Wer es knapp verfehlt und dahinter nichts mit Namen trifft, meint es trotzdem.
    const holz = near ? this.holz(px, py, depth) : null, owner = holz?.genau ? null : at && this.owner(at);
    if (owner) return owner;
    if (holz && (holz.genau || holz.daneben < (coarse ? 20 : 8))) return { target: 'baum', at: holz.at };
    // Aus der Ferne sind Orte nur Punkte.
    if (!near) for (const p of this.port.atlas.places) test(p.id, p.at, p.rank === 3 ? 4.5 : 3.4, false);
    if (hit) return { target: (hit as { ref: Ref }).ref, at: (hit as { at: Spot }).at };
    return { target: 'boden', at };
  }
  /** Steht etwas davor, unter dem Finger und auch in der Mitte der Sache? Eine Lichterkette davor verdeckt niemanden. */
  private hidden(ref: Ref, at: Spot, depth: number | null): boolean {
    const drin = !ref.startsWith('fahrzeug:') && this.rig.set.sight.crowded(at.x, at.y, at.z, 0, -Infinity);
    const e = this.cam.matrixWorld.elements, o = this.cam.position, far = (o.x - at.x) * e[8]! + (o.y - at.y) * e[9]! + (o.z - at.z) * e[10]! - (drin ? DAVOR_DRIN : DAVOR);
    if ((depth ?? Infinity) >= far) return false;
    const p = this.project(at);
    return p.x < 0 || p.x > innerWidth || p.y < 0 || p.y > innerHeight || (this.tiefe(p.x, p.y) ?? Infinity) < far;
  }
  /** Die Stelle, die man an diesem Bildpunkt sieht. Wo nur Himmel oder Zimmer ist, der Boden darunter; null: gar keine Anlage. */
  surface(px: number, py: number, depth = this.tiefe(px, py)): Spot | null {
    const o = this.cam.position, d = this.v.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(this.cam).sub(o).normalize().clone();
    const on = (t: number): Spot => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });
    const ground = this.rig.pick(px, py), e = this.cam.matrixWorld.elements;
    // Himmel oder keine Antwort der Grafik: Dann gelten die groben Körper, an denen auch die Kamera nicht vorbeikommt.
    let t = depth === null ? Infinity : depth / -(d.x * e[8]! + d.y * e[9]! + d.z * e[10]!);
    if (!(t < REACH)) {
      const { sight, movers } = this.rig.set;
      sight.movers(movers(0));
      t = Math.min(sight.first(o.x, o.y, o.z, o.x + d.x * REACH, o.y + d.y * REACH, o.z + d.z * REACH) * REACH, ground ? Math.hypot(ground.x - o.x, ground.y - o.y, ground.z - o.z) : Infinity);
    }
    const p = on(t);
    if (t < REACH && Math.abs(p.x) < HALF_X && Math.abs(p.z) < HALF_Z) {
      // Schnee und Wasser liegen dicht über dem Gelände. Dort gilt das Gelände selbst, daran hängen Ringe, Fische und Schneemann.
      const sea = p.y < SEA.level + ÜBER_BODEN && floorAt(p.x, p.z) < SEA.level;
      return ground && (sea || Math.abs(über(p)) < 0.12) ? { x: ground.x, y: ground.y, z: ground.z } : p;
    }
    if (!this.near()) return null;
    const far = on(this.cam.position.distanceTo(this.v.set(this.rig.shown.x, this.rig.shown.y, this.rig.shown.z)) * 1.15);
    return Math.abs(far.x) < HALF_X && Math.abs(far.z) < HALF_Z ? { x: far.x, y: heightAt(far.x, far.z), z: far.z } : null;
  }
  /** Wem gehört diese Stelle? null: niemandem, oder es ist Boden. */
  private owner(at: Spot): Hit | null {
    const { x, y, z } = at, thing = über(at) > ÜBER_BODEN;
    for (const s of thing ? this.rig.set.movers(0) : []) {
      if (s.of === undefined || s.kind !== 'quader' || y < s.y0 - 0.5 || y > s.y1 + 1.2) continue;
      if (beside(s, x, z) > 0.4) continue;
      const id = this.port.vehicles().find((v) => bodyKey(this.shown.world, v) === s.of);
      if (id) return { target: id, at };
    }
    const tree = thing && this.krone(at);
    if (tree) return { target: 'baum', at: tree };
    let home: House | null = null, gap = thing ? 0.8 : 0.1;
    for (const h of houses) {
      const d = beside(h, x, z);
      if (d < gap && y > h.y - 0.3 && y < h.y + h.floors * 2 + 6) [home, gap] = [h, d];
    }
    if (home) return { target: this.port.houseAt(home), at };
    // Steht dort etwas aus dem Plan eines Areals, gehört es dessen nächstem Ort, auch wenn der ein Stück entfernt ist.
    const built = bauten.find((q) => beside(q.area, x, z) < 0.6);
    if (!thing && !built) return null;
    let place: PlaceId | null = null, near = Infinity;
    for (const p of built?.places ?? this.port.atlas.places) {
      const d = Math.hypot(p.at.x - x, p.at.z - z);
      if (p.rank < 3 && d < near && (built ? beside(built.area, p.at.x, p.at.z) < p.framing.height * ORT.gebaut : d < p.framing.height * ORT.sonst)) [place, near] = [p.id, d];
    }
    return place && { target: place, at };
  }
  /** Der Baum, zu dessen Krone oder Stamm diese Stelle gehört */
  private krone({ x, y, z }: Spot): Spot | null {
    let best: Tree | null = null, near = 1.35;
    for (const t of this.trees) {
      const r = Math.hypot(t.x - x, t.z - z) / t.s;
      if (r < near && y < heightAt(t.x, t.z) + 5.8 * t.s) [near, best] = [r, t];
    }
    return best && { x: best.x, y: heightAt(best.x, best.z), z: best.z };
  }
  /** Das Streichholz, dessen Stamm, Kopf oder Flamme dem Zeiger am nächsten ist. `daneben`: Bildpunkte bis zu seinem Rand */
  private holz(px: number, py: number, depth: number | null): { at: Spot; genau: boolean; daneben: number } | null {
    let best: { at: Spot; genau: boolean; daneben: number } | null = null, wert = Infinity;
    const lagen = new Map(brände(this.shown.world));
    for (const [i, h] of hölzer().entries()) {
      // Abgebrannt ist es kürzer. Eine Flamme sitzt obendrauf und ist dicker als der Kopf.
      const l = lagen.get(i), brennt = l && (l.stufe === 3 || l.funke) ? l.kraft : 0, hoch = KOPF * (l?.rest ?? 1) * h.hoch + (0.7 + (brennt && 0.4 + brennt)) * h.s;
      const fuß = this.project(h), oben = this.project({ x: h.x, y: h.y + hoch, z: h.z });
      if (!fuß.ahead || !oben.ahead || oben.depth > REACH) continue;
      const dx = oben.x - fuß.x, dy = oben.y - fuß.y, u = Math.min(1, Math.max(0, ((px - fuß.x) * dx + (py - fuß.y) * dy) / (dx * dx + dy * dy || 1)));
      const weit = fuß.depth + (oben.depth - fuß.depth) * u, maß = Math.hypot(dx, dy) / hoch;
      // Steht etwas davor, ist es nicht gemeint.
      if (depth !== null && depth < weit - 1.6) continue;
      const daneben = Math.max(0, Math.hypot(px - fuß.x - dx * u, py - fuß.y - dy * u) - (u * hoch > hoch - (brennt ? 2.2 : 1.1) * h.s ? 0.5 + brennt * 0.45 : 0.28) * h.s * maß), v = daneben + weit * 0.01;
      if (v < wert) [wert, best] = [v, { at: { x: h.x, y: h.y, z: h.z }, daneben, genau: daneben < 2 && (depth === null || depth < weit + 1.6) }];
    }
    return best;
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
  /** Wo ein Tipp dieses Ding jetzt wirklich trifft; null: außer Sicht, verdeckt oder zu weit weg. Liest das Bild, also nicht in jedem fragen. */
  treffer(id: ThingId, coarse: boolean): Spot | null {
    const t = this.port.atlas.things.find((q) => q.id === id);
    return (t && [t.at, ...(t.also ?? [])].find((at) => {
      const p = this.inFrame(at);
      return !p.edge && this.clear(at) && this.pick(p.x, p.y, coarse).target === id;
    })) ?? null;
  }
  /** Wo diese Stelle im Bild liegt */
  punkt(at: Spot): OnScreen {
    return this.inFrame(at);
  }
  /** Wo ein Hinweis auf `ref` hingehört */
  mark(ref: Ref): Spot | null {
    const t = this.port.atlas.things.find((q) => q.id === ref);
    return (t?.also && this.shows(t)) ?? this.port.spot(ref);
  }
  /** Die sichtbare Seite eines Orts, für Tastatur und Liste; null, wenn er nicht im Bild ist */
  front(ref: PlaceId): Spot | null {
    const s = this.onScreen(ref);
    return s && !s.edge ? this.surface(s.x, s.y) : null;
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
      const baum = g && this.middleTree();
      if (baum) out.push({ target: 'baum', label: holzBei(baum) < 0 ? 'Baum schütteln' : 'Streichholz antippen' });
    }
    return out.slice(0, max);
  }
  /** Baum, der der Bildmitte am nächsten steht. Für die Liste und die Tastatur. */
  middleTree(): Spot | null {
    let best: Spot | null = null, d = Math.min(innerWidth, innerHeight) * 0.3;
    for (const t of [...this.trees, ...hölzer()]) {
      const at = { x: t.x, y: this.rig.set.sight.terrain.height(t.x, t.z), z: t.z }, p = this.project(at), r = Math.hypot(p.x - innerWidth / 2, p.y - innerHeight / 2);
      if (p.ahead && r < d) [d, best] = [r, at];
    }
    return best;
  }
}
