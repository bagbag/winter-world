import * as THREE from 'three';
import type { OnScreen, PersonId, PlaceId, Ref, Spot, Target, Thing, ThingId } from '../contract.ts';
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
/** Entfernung längs der Blickachse von dem, was an diesen Bildpunkten zu sehen ist, siehe `Engine.distances`. Wartet auf das Bild, also nur nach einer Eingabe fragen. */
export type Tiefe = { jetzt(at: readonly Probe[]): readonly (number | null)[] };
/** Eine Stelle an einer Sache: wo sie im Bild liegt und wie weit sie selbst weg ist */
type Probe = { readonly x: number; readonly y: number; readonly depth: number };
/** `size`: Fang in der Welt. `wer`: Maß eines Lebendigen, dessen Körper das Bild zeigen muss; ohne ihn genügt die Mitte. */
type Ziel = { readonly ref: Ref; readonly at: Spot; readonly size: number; readonly own?: string; readonly wer?: number };
/** Weiter schaut ein Tipp nicht. */
const REACH = 900;
/**
 * So viel näher muss etwas sein, damit es eine Sache verdeckt und nicht zu ihr gehört. `drin`: Sie steckt in einem Klotz; die Theke davor gehört dazu, die Rückwand nicht.
 * `eng`: Auch die groben Körper der Kamera stehen dazwischen. Dann muss das Bild genau diese Stelle zeigen.
 */
const DAVOR = { frei: 3, drin: 1.3, eng: 0.5 } as const;
/** Raster über einem Körper der Größe 1, vom Knie bis zum Hut, und wie weit seine Oberfläche vor und hinter der Mitte liegt. Von 3500 nachgemessenen Bildpunkten lagen 95 % darin. */
const KÖRPER = { hoch: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2], quer: [-0.2, -0.1, 0, 0.1, 0.2], vorn: 0.45, hinten: 0.15 } as const;
/** So viele Stellen müssen ihn zeigen. Eine allein kann ein Ast sein, der zufällig ebenso weit weg ist. */
const GESEHEN = 2;
/** Liegt unter dem Finger etwas, das vor jemandem steht, zählt nur knapp daneben: so weit in der Welt oder eine Fingerkuppe. */
const KNAPP = 0.25;
/** Mehr Leute auf einem Fleck trennt kein Finger. */
const DICHT = 18;
/** Ab dieser Höhe über dem Boden gilt etwas als Sache und nicht mehr als Schnee. */
const ÜBER_BODEN = 0.2;
/** Anteil der Bildhöhe eines Orts, in dem etwas noch zu ihm gehört: bei Gebautem vom Rand bis zum Ort, sonst von der Stelle aus. Lieber kein Name als ein falscher, die Tribüne ist nicht das Rathaus. */
const ORT = { gebaut: 0.2, sonst: 0.3 } as const;
/** So weit reicht jemand zur Seite. Wer weiter daneben tippt und dahinter etwas mit Namen sieht, meint das. */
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

/** Kante eines Felds, in dem Bäume zusammen geprüft werden */
const FELD = 20;
type Feld = { readonly füße: readonly Spot[]; readonly ball: THREE.Sphere };
const MITTE = new THREE.Matrix4(), RAND = new THREE.Matrix4(), BLICK = new THREE.Frustum();

/** Was unter einem Bildpunkt liegt, wo etwas im Bild ist und ob man es von hier aus sieht. */
export class Picker {
  private readonly cam: THREE.PerspectiveCamera;
  private readonly rig: CameraRig;
  private readonly port: SimPort;
  private readonly shown: Shown;
  private readonly trees: readonly Tree[];
  private readonly tiefe: Tiefe | undefined;
  private readonly v = new THREE.Vector3();
  private felder: readonly Feld[] | null = null;

  constructor(shown: Shown, rig: CameraRig, port: SimPort, trees: readonly Tree[], tiefe?: Tiefe) {
    this.tiefe = tiefe;
    this.shown = shown;
    this.cam = rig.cam;
    this.rig = rig;
    this.port = port;
    this.trees = trees;
  }
  /** Die Größe des Fensters zu lesen kostet, deshalb fragt jede Sache nur einmal danach. */
  private project(s: Spot, breit = innerWidth, hoch = innerHeight): Seen {
    const v = this.v.set(s.x, s.y, s.z).applyMatrix4(this.cam.matrixWorldInverse), depth = -v.z;
    v.applyMatrix4(this.cam.projectionMatrix);
    return { x: ((v.x + 1) / 2) * breit, y: ((1 - v.y) / 2) * hoch, depth, ahead: depth > this.cam.near };
  }
  onScreen(ref: Ref): OnScreen | null {
    const s = this.mark(ref);
    return s && this.inFrame(s);
  }
  private inFrame(s: Spot): OnScreen {
    const breit = innerWidth, hoch = innerHeight, p = this.project(s, breit, hoch), inside = p.ahead && p.x >= 0 && p.y >= 0 && p.x <= breit && p.y <= hoch;
    if (inside) return { x: p.x, y: p.y, edge: false };
    // Was hinter der Kamera liegt, erscheint gespiegelt; der Rand zeigt in die wahre Richtung.
    const cx = breit / 2, cy = hoch / 2, k = p.ahead ? 1 : -1, dx = (p.x - cx) * k, dy = (p.y - cy) * k, f = Math.min(cx / (Math.abs(dx) || 1e-6), cy / (Math.abs(dy) || 1e-6));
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
  private *living(): Generator<Ziel> {
    const { port } = this;
    for (const id of port.people()) {
      const b = port.body(id)!;
      if (!b.it.visible || (b.kind === 'wichtel' && this.cam.position.z < TOWN_Z)) continue;
      yield { ref: id, at: port.spot(id)!, size: b.kind === 'wichtel' ? 1 : 1.3, wer: b.it.size };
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
  /** Die Stellen, an denen sich zeigt, ob man eine Sache sieht: bei Leuten ein Raster über dem ganzen Körper, soweit es im Bild liegt, sonst die Mitte oder der Bildrand vor ihr. */
  private proben({ at, wer }: Ziel): Probe[] {
    const e = this.cam.matrixWorld.elements, { x, y, z } = at;
    if (wer === undefined) {
      const p = this.project(at);
      return [{ x: Math.min(innerWidth, Math.max(0, p.x)), y: Math.min(innerHeight, Math.max(0, p.y)), depth: p.depth }];
    }
    // `at` liegt bei Leuten 0,6 über den Füßen, siehe `SimPort.spot`.
    return KÖRPER.hoch.flatMap((h) => KÖRPER.quer.map((q) => this.project({ x: x + e[0]! * q * wer, y: y - 0.6 + (h + e[1]! * q) * wer, z: z + e[2]! * q * wer })))
      .filter((p) => p.ahead && p.x >= 0 && p.x <= innerWidth && p.y >= 0 && p.y <= innerHeight);
  }
  /**
   * Die Proben, an denen das Bild wirklich diese Sache zeigt; leer: Man sieht sie nicht. `finger`: was unter dem Finger liegt.
   * Leute misst das Bild allein. Die groben Körper der Kamera gelten für sie nur, wenn die Grafik nicht antwortet: Sie kennen weder Fenster noch Rückwände.
   */
  private gesehen(z: Ziel, proben: readonly Probe[], tiefen: readonly (number | null)[], finger: number | null = null): readonly Probe[] {
    if (tiefen.includes(null)) return this.clear(z.at, z.own) ? proben : [];
    if (z.wer === undefined) return this.hidden(z, proben[0]!.depth, tiefen[0]!, finger) ? [] : proben;
    const da = proben.filter((p, i) => tiefen[i]! > p.depth - KÖRPER.vorn * z.wer! && tiefen[i]! < p.depth + KÖRPER.hinten * z.wer!);
    return da.length < GESEHEN ? [] : da;
  }
  /** Fängt jemand den Tipp? null: nein. Sonst, ob der Finger genau auf ihm liegt. */
  private trifft(z: Ziel, da: readonly Probe[], px: number, py: number, finger: number | null, coarse: boolean): 'genau' | 'daneben' | null {
    if (!da.length) return null;
    if (z.wer === undefined || finger === null) return 'daneben';
    const weg = (p: Probe): number => Math.hypot(p.x - px, p.y - py), p = da.reduce((a, b) => (weg(b) < weg(a) ? b : a)), maß = this.maß(p.depth);
    if (finger < p.depth - KÖRPER.vorn * z.wer) return weg(p) < Math.max(coarse ? 26 : 16, KNAPP * maß) ? 'daneben' : null;
    return finger < p.depth + KÖRPER.hinten * z.wer && weg(p) < 0.1 * z.wer * maß ? 'genau' : 'daneben';
  }
  /** Bildpunkte je Einheit in dieser Entfernung */
  private maß(depth: number): number {
    return (this.cam.projectionMatrix.elements[5]! * innerHeight) / 2 / depth;
  }
  /** `leute`: nur wer lebt. Ein Haus oder Baum daneben fängt den Tipp dann nicht ab. */
  pick(px: number, py: number, coarse: boolean, leute = false): Hit {
    const nah: { z: Ziel; wert: number; depth: number }[] = [];
    const test = (z: Ziel): void => {
      const p = this.project(z.at);
      if (!p.ahead) return;
      const d = Math.hypot(p.x - px, p.y - py), reach = Math.max(coarse ? 26 : 16, (z.size * innerHeight) / p.depth);
      if (d < reach) nah.push({ z, wert: d / reach + p.depth * 0.0004, depth: p.depth });
    };
    for (const z of this.living()) if (!leute || z.wer !== undefined) test(z);
    // Vom ganzen Tisch aus läutet niemand aus Versehen eine Glocke.
    const near = this.near();
    // Der Fang eines Pulthebels reicht von der Kugel oben bis zur Kugel unten. Wer etwas zum Anfassen trifft, meint nicht den Ort, dessen Mitte dahinter liegt.
    if (!leute) for (const t of this.port.atlas.things) if (t.kind !== 'griff' || near) for (const at of this.port.stellen(t)) test({ ref: t.id, at, size: t.reach ?? (t.kind === 'hebel' ? 2 : 1.4) });
    const wahl = nah.sort((a, b) => a.wert - b.wert).slice(0, DICHT).map((k) => ({ ...k, proben: this.proben(k.z) })), tiefen = this.messen([{ x: px, y: py, depth: 0 }, ...wahl.flatMap((k) => k.proben)]);
    const depth = tiefen[0] ?? null;
    // Kleines und Bewegtes geht vor, solange man es sieht. Wer genau unter dem Finger ist, ist gemeint, auch wenn die Mitte von etwas anderem näher liegt.
    let best = Infinity, hit: Ziel | null = null, i = 1;
    for (const { z, wert, depth: weit, proben } of wahl) {
      const da = this.gesehen(z, proben, tiefen.slice(i, (i += proben.length)), depth), wie = this.trifft(z, da, px, py, depth, coarse), w = wie === 'genau' ? weit * 0.0004 : wert;
      if (wie && w < best) [best, hit] = [w, z];
    }
    if (leute) return { target: hit?.ref ?? 'boden', at: null };
    // Alles andere entscheidet, was unter dem Finger wirklich zu sehen ist.
    const at = this.surface(px, py, depth);
    if (hit) {
      const { ref, at: da, wer } = hit, neben = depth !== null && at && wer !== undefined && depth > this.project(da).depth && Math.hypot(at.x - da.x, at.z - da.z) > ARMLANG ? this.owner(at) : null;
      // Ein großer Griff reicht weit um seine Mitte. Liegt darunter in Wahrheit ein Streichholz, ist das gemeint.
      const holz = near && depth !== null && at && this.port.atlas.things.some((t) => t.id === ref && t.kind === 'griff') && Math.hypot(at.x - da.x, at.y - da.y, at.z - da.z) > ARMLANG ? this.holz(px, py, depth) : null;
      if (holz?.genau) return { target: 'baum', at: holz.at };
      return neben ?? { target: ref, at: da };
    }
    // Ohne Bild unter dem Finger, und wo er knapp neben einer Krone den Himmel trifft, sucht der Blick selbst nach einem Baum.
    const tree = Number.isFinite(depth ?? Infinity) ? null : this.tree(px, py, coarse);
    if (tree) return { target: 'baum', at: tree };
    // Ein Streichholz ist dünner als ein Finger: Wer es knapp verfehlt und dahinter nichts mit Namen trifft, meint es trotzdem.
    const holz = near ? this.holz(px, py, depth) : null, owner = holz?.genau ? null : at && this.owner(at);
    if (owner) return owner;
    if (holz && (holz.genau || holz.daneben < (coarse ? 20 : 8))) return { target: 'baum', at: holz.at };
    // Aus der Ferne sind Orte nur Punkte.
    if (!near) {
      nah.length = 0;
      for (const p of this.port.atlas.places) test({ ref: p.id, at: p.at, size: p.rank === 3 ? 4.5 : 3.4 });
      const ort = nah.sort((a, b) => a.wert - b.wert)[0]?.z;
      if (ort) return { target: ort.ref, at: ort.at };
    }
    return { target: 'boden', at };
  }
  /** Wen ein Schneeball auf diese Stelle trifft: nur wen man sieht, und keinen durch die Wand, an der er platzt. */
  ball(at: Spot): PersonId | null {
    const id = this.port.target(at), z = id && [...this.living()].find((q) => q.ref === id);
    if (!z) return null;
    const proben = this.proben(z), davor = über(at) > ÜBER_BODEN && this.project(at).depth < this.project(z.at).depth - KÖRPER.vorn * z.wer!;
    return !davor && this.gesehen(z, proben, this.messen(proben)).length ? id : null;
  }
  private messen(at: readonly Probe[]): readonly (number | null)[] {
    return this.tiefe?.jetzt(at) ?? at.map(() => null);
  }
  /** Steht etwas vor einer Sache, in ihrer Mitte und auch unter dem Finger? Eine Lichterkette davor verdeckt sie nicht. */
  private hidden({ ref, at, own }: Ziel, weit: number, mitte: number, finger: number | null): boolean {
    // Zeigt das Bild gar nichts, wo ein Klotz steht, gilt der Klotz. Und wer auf eine Hauswand weit davor tippt, meint das Haus, auch wenn die Sache daneben hervorschaut.
    if (!this.clear(at, own)) return !Number.isFinite(mitte) || mitte < weit - DAVOR.eng || (finger ?? mitte) < weit - DAVOR.frei;
    const far = weit - (!ref.startsWith('fahrzeug:') && this.rig.set.sight.crowded(at.x, at.y, at.z, 0, -Infinity) ? DAVOR.drin : DAVOR.frei);
    return mitte < far && (finger ?? mitte) < far;
  }
  /** Die Stelle, die man an diesem Bildpunkt sieht. Wo nur Himmel oder Zimmer ist, der Boden darunter; null: gar keine Anlage. */
  surface(px: number, py: number, depth = this.messen([{ x: px, y: py, depth: 0 }])[0] ?? null): Spot | null {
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
    return this.near() ? this.port.atlas.things.filter((t) => t.kind === 'griff' && t.brass && this.shows(t)).map((t) => t.id) : [];
  }
  /** Alles zum Anfassen, das man von hier aus sieht */
  handles(): ThingId[] {
    return this.port.atlas.things.filter((t) => (t.brass || t.kind === 'hebel' || t.kind === 'griff') && this.shows(t)).map((t) => t.id);
  }
  /** Die Stelle eines Dings, die man von hier aus sieht. Eine Glocke läutet oben wie unten am Seil. */
  private shows(t: Thing): Spot | undefined {
    return this.port.stellen(t).find((at) => !this.inFrame(at).edge && this.clear(at));
  }
  /** Wo ein Tipp dieses Ding jetzt wirklich trifft; null: außer Sicht, verdeckt oder zu weit weg. Liest das Bild, also nicht in jedem fragen. */
  treffer(id: ThingId, coarse: boolean): Spot | null {
    const t = this.port.atlas.things.find((q) => q.id === id);
    return (t && this.port.stellen(t).find((at) => {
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
    const t = ref.startsWith('ding:') ? this.port.atlas.things.find((q) => q.id === ref) : undefined;
    return (t?.also && this.shows(t)) ?? this.port.spot(ref);
  }
  /** Die sichtbare Seite eines Orts, für Tastatur und Liste; null, wenn er nicht im Bild ist */
  front(ref: PlaceId): Spot | null {
    const s = this.onScreen(ref);
    return s && !s.edge ? this.surface(s.x, s.y) : null;
  }
  /** Was sich im Bild antippen lässt, für Tastatur und Vorleser. `grob`: Statt des Bildes, auf das man warten müsste, entscheiden die groben Körper der Kamera; etwa jedes achte Ding oder Lebewesen darin ist in Wahrheit verdeckt. */
  inSight(max: number, grob = false): { target: Target; label: string }[] {
    const { port } = this, close = this.near(), off = (s: Spot): number => { const p = this.inFrame(s); return p.edge ? Infinity : Math.hypot(p.x - innerWidth / 2, p.y - innerHeight / 2); };
    const first = <T extends { at: Spot }>(l: T[], n: number): T[] => l.map((q) => [off(q.at), q] as const).filter(([d]) => d < Infinity).sort((a, b) => a[0] - b[0]).slice(0, n).map((q) => q[1]);
    const dinge = first(port.atlas.things.filter((t) => t.kind !== 'schild' && (t.kind !== 'griff' || close)).flatMap((t) => port.stellen(t).map((at): Ziel => ({ ref: t.id, at, size: 0 }))), DICHT);
    // Aus der Ferne sind Leute Punkte; dort führt die Liste nur Orte.
    const alle = [...dinge, ...(close ? first([...this.living()], DICHT) : [])].map((z) => ({ z, proben: this.proben(z) }));
    const orte = first(port.atlas.places.filter((p) => p.rank < 3 || close).map((p) => ({ target: p.id, label: p.name, at: p.at })), close ? 3 : 6).map(({ target, label }) => ({ target, label }));
    const g = close && this.rig.pick(innerWidth / 2, innerHeight / 2), baum = g && this.middleTree();
    const proben = alle.flatMap((k) => k.proben), tiefen = grob ? proben.map(() => null) : this.messen(proben);
    let i = 0;
    const refs = [...new Set(alle.filter((k) => this.gesehen(k.z, k.proben, tiefen.slice(i, (i += k.proben.length))).length).map((k) => k.z.ref))];
    const out: { target: Target; label: string }[] = refs.filter((r) => r.startsWith('ding:')).slice(0, 5).map((r) => ({ target: r, label: port.atlas.things.find((t) => t.id === r)!.verb }));
    for (const r of refs.filter((r) => !r.startsWith('ding:')).slice(0, 4)) {
      const v = r.startsWith('person:') ? port.person(r as `person:${string}`) : port.vehicle(r as `fahrzeug:${string}`);
      if (v) out.push({ target: r, label: `${v.name}, ${v.now}` });
    }
    out.push(...orte);
    if (close) out.splice(max - 2);
    if (g) out.push({ target: 'boden', label: 'Schneeball werfen' });
    if (baum) out.push({ target: 'baum', label: holzBei(baum) < 0 ? 'Baum schütteln' : 'Streichholz antippen' });
    return out.slice(0, max);
  }
  /** Baum, der der Bildmitte am nächsten steht. Für die Liste und die Tastatur. */
  middleTree(): Spot | null {
    const breit = innerWidth, hoch = innerHeight, { cam } = this;
    let best: Spot | null = null, d = Math.min(breit, hoch) * 0.3;
    // Nur Felder, die in das Quadrat um die Bildmitte ragen: Alle Bäume zu fragen hielte ein Telefon jedes Mal für Millisekunden auf.
    MITTE.multiplyMatrices(RAND.makeScale(breit / (2 * d), hoch / (2 * d), 1), cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    BLICK.setFromProjectionMatrix(MITTE, cam.coordinateSystem, cam.reversedDepth);
    for (const { ball, füße } of (this.felder ??= this.pflanzung())) if (BLICK.intersectsSphere(ball)) for (const at of füße) {
      const p = this.project(at, breit, hoch), r = Math.hypot(p.x - breit / 2, p.y - hoch / 2);
      if (p.ahead && r < d) [d, best] = [r, at];
    }
    return best;
  }
  /** Die Füße aller Bäume nach Feldern. Die Höhe des Bodens zu suchen kostet, und kein Baum wandert. */
  private pflanzung(): readonly Feld[] {
    const felder = new Map<string, Spot[]>();
    for (const { x, z } of [...this.trees, ...hölzer()]) {
      const k = `${Math.floor(x / FELD)}/${Math.floor(z / FELD)}`, at = { x, y: this.rig.set.sight.terrain.height(x, z), z };
      felder.get(k)?.push(at) ?? felder.set(k, [at]);
    }
    return [...felder.values()].map((füße) => ({ füße, ball: new THREE.Box3().setFromPoints(füße.map(({ x, y, z }) => new THREE.Vector3(x, y, z))).expandByScalar(0.1).getBoundingSphere(new THREE.Sphere()) }));
  }
}
