import * as THREE from 'three';
import { clamp, damp, lerp, short } from '../../core/math.ts';
import type { ZoomStage } from '../../contract.ts';
import { Arc, type View } from './arc.ts';
import { Evader, covered, hidden, type Aim, type Frame, type Limits } from './evade.ts';
import type { Sight, Solid } from './sight.ts';
import type { Linse } from './rahmen.ts';
import type { Point, Subject } from './subjects.ts';
import { Tunnelfahrt, blickAus, stand } from './tunnelfahrt.ts';
import { facing, offWall, onWall, type ViewWall } from './walls.ts';

export type Room = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };
export type Setting = {
  readonly sight: Sight;
  readonly walls: readonly ViewWall[];
  /** Züge und Autos in `ahead` Sekunden */
  readonly movers: (ahead: number) => readonly Solid[];
  /** Zimmerwände; die Kamera bleibt 20 Einheiten davor */
  readonly room: Room;
  /** Grenzen der sichtbaren Bildhöhe, wie `Atlas.view` */
  readonly view: { readonly min: number; readonly max: number };
  /** Höhe des Tischrands; darunter taucht die Kamera nicht */
  readonly rim: number;
};
/** Durchblick als letztes Mittel, siehe peep.ts. amount 0 … 1 */
export type Peep = { readonly from: THREE.Vector3; readonly to: THREE.Vector3; radius: number; amount: number };
type Past = { readonly view: View; readonly name: string; readonly subject: Subject | null; readonly hoch: boolean };

export const FAR = 2500;
const PITCH: readonly [number, number] = [0.05, 1.42];
/** In einen Schauraum darf man auch leicht von unten hineinsehen. */
const INSIDE = -0.12;
/** So viel steiler schaut sie auf halbem Weg nach unten und steigt damit über Häuser */
const STEIGT = [0, 0.2, 0.4, 0.6, 0.8, 1] as const;
/** So viel höher fliegt sie im Wald, wenn der flache Weg zwischen den Bäumen verstellt ist */
const HEBT = [5, 9, 13, 17] as const;
/** Was näher vor der Kamera steht, verstellt im Flug das Bild. */
const NAH = 5;
/** So weit schaut sie von unten hinauf, wenn sie zu etwas geführt wird (`hoch`), nie von Hand. */
const AUFWÄRTS = -0.5;
/** Ab dieser Bildhöhe steht das Blickziel nicht mehr auf dem Boden, sondern der ganze Tisch im Bild. */
const WIDE: readonly [number, number] = [35, 90];
const STAGES: readonly [ZoomStage, number][] = [['nah', 16], ['straße', 64], ['region', 240], ['tisch', Infinity]];
/** So lange gilt nach eigenem Drehen allein der Winkel des Nutzers, wenn die Kamera etwas begleitet */
const RESPECT = 8;
/** Bis zum so vielfachen Abstand findet das Ausweichen selbst hinaus (`NEAR` in evade.ts). */
const REICHT = 1.5;
/** So weit neben dem Tisch darf liegen, wohin sie geführt wird. */
const DANEBEN = 40;
/** Reicht ein Bau vom Blickziel aus weiter, ist es kein Bau mehr, sondern Umgebung. */
const WEIT_IM_BAU = 40;

type Flight = { t: number; T: number; from: View; to: View; subject: Subject | null; arc: Arc; calm: boolean; /** Tempo beim Abflug */ schwung: View; passend?: () => View };

/** Eine Stelle auf dem Tisch, von oben gesehen */
export type Fleck = { x: number; z: number };

/**
 * Die Kamera ohne Bedienung: Lage, Reisen, Begleiten, Grenzen. Zeigergesten und Tasten übersetzt gestures.ts.
 *
 * Ein Bild entsteht aus drei Schichten: Wunsch des Nutzers (`goal`, weich nachgezogen in `now`), Ausweichen (`evade`)
 * und feste Grenzen (Boden, Zimmer). Nur die erste gehört dem Nutzer, und nur er ändert sie.
 * Folgt sie einem Zug durch den Berg, legt sich `fahrt` über das fertige Bild; darunter läuft alles weiter.
 */
export class CameraRig {
  readonly goal: View = { x: 0, y: 2, z: 6, yaw: 0, pitch: 0.55, dist: 190 };
  readonly now: View = { ...this.goal };
  /** Das fertige Bild samt Ausweichen */
  readonly shown: View = { ...this.goal };
  readonly peep: Peep = { from: new THREE.Vector3(), to: new THREE.Vector3(), radius: 1, amount: 0 };
  /** Abblende beim Versetzen in ruhiger Darstellung */
  private schleier = 0;
  /** Jemand sitzt selbst im Zug: Dann führt von außen niemand die Kamera durch den Tunnel. */
  sitzt = false;
  private readonly fahrt: Tunnelfahrt;
  /** Der Blick, den es ohne `fahrt` gäbe */
  private readonly frei: View = { ...this.goal };
  onStage: (s: ZoomStage) => void = () => {};
  /** Der Nutzer hat eingegriffen */
  onInput: () => void = () => {};
  readonly cam: THREE.PerspectiveCamera;
  readonly set: Setting;
  readonly evade: Evader;
  /** Größe der Leinwand und verdeckte Ränder in CSS-Pixeln */
  private size = { w: 1440, h: 810 };
  private inset = { top: 0, right: 0, bottom: 0, left: 0 };
  private shiftX = 0;
  private shiftY = 0;
  private zoomStage: ZoomStage = 'region';
  private subject: Subject | null = null;
  /** Ankerpunkt an einer Schauebene; dann ist goal.y frei */
  private wall: ViewWall | null = null;
  /** Der Blick hält die Höhe, die `jump` oder `travel` nannte, bis jemand selbst schaut oder die Reise weitergeht */
  private hoch = false;
  /** So flach darf der Blick sein. Wer einen flacheren übernimmt, behält ihn, bis er selbst weiter hinunterschaut. */
  private flach = PITCH[0];
  /** Hier wurde die Kamera übernommen: So nah dabei steht sie frei genug, auch dicht an einer Bude. */
  private geerbt: THREE.Vector3 | null = null;
  /** Verschiebung der Bildmitte nach der Übernahme. Sie bleibt so, auch wenn eine Fahrkarte aufgeht, bis die Kamera woandershin reist. */
  private mitte: { readonly x: number; readonly y: number } | null = null;
  /** So weit wurde schon über ihren Rand hinausgezogen */
  private over = 0;
  private flight: Flight | null = null;
  /** Wie schnell sich `now` gerade ändert, je Sekunde; der Abstand im Logarithmus */
  private tempo: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 0 };
  private past: Past[] = [];
  private place = 'voriger Blick';
  private slide = { x: 0, y: 0 };
  private dragging = false;
  /** Zeit seit der letzten eigenen Verschiebung und seit dem letzten eigenen Drehen */
  private still = 9;
  private turned = 1e9;
  private own = false;
  /** So lange darf die freie Kamera noch aus einem Körper heraussteigen, in den jemand sie gefahren hat */
  private out = 0;
  private seen: Point = { x: 0, y: 0, z: 0 };
  private speed: Point = { x: 0, y: 0, z: 0 };
  private blocked = 0;
  private check = 0;
  private hold = 0;
  private lift = 0;
  private rise = 0;
  private last = { x: 0, z: 0 };
  /** Anteil des Wegs zum Blickziel, nach dem schon etwas im Weg steht; 1 heißt freie Sicht */
  private davor = 1;
  /** Drehpunkt der gehaltenen Taste */
  private nabe: Fleck | null | undefined;

  constructor(cam: THREE.PerspectiveCamera, set: Setting) {
    this.cam = cam;
    this.set = set;
    this.evade = new Evader(set.sight);
    this.fahrt = new Tunnelfahrt(set.sight.terrain.roehren ?? []);
  }
  /** Abblende beim Versetzen, 0 … 1 */
  get veil(): number {
    return Math.max(this.schleier, this.fahrt.veil);
  }

  /* --------------------------------------------------------------- Maße */
  resize(w: number, h: number): void {
    this.size = { w, h };
  }
  insets(i: { top: number; right: number; bottom: number; left: number }): void {
    this.inset = { ...i };
    const neu = this.flight?.passend?.();
    if (neu) this.lenke(neu);
  }
  /** Was die Bedienung bei diesem Bildwinkel vom Bild frei lässt. Quer liegt die Leiste nur unter einem Teil des Bilds, daneben ist es bis unten frei. */
  linse(fov: number): Linse {
    const { w, h } = this.size, i = this.inset, eng = w < h, k = (2 * Math.tan((fov * Math.PI) / 360)) / h, quer = (k * (w - i.left - i.right)) / 2, hoch = (k * (h - i.top - i.bottom)) / 2;
    return { links: quer, rechts: quer, oben: hoch, unten: hoch + (eng ? 0 : k * i.bottom), leiste: hoch, eng };
  }
  private get half(): number {
    return Math.tan((this.cam.fov * Math.PI) / 360);
  }
  /** Sichtbare Bildhöhe in Einheiten am Blickziel */
  get height(): number {
    return 2 * this.now.dist * this.half;
  }
  distFor(height: number): number {
    return clamp(height, this.set.view.min, this.set.view.max) / (2 * this.half);
  }
  private near(d: number): number {
    return clamp(d, this.distFor(0), this.distFor(Infinity));
  }
  stage(): ZoomStage {
    return this.zoomStage;
  }
  get following(): Subject | null {
    return this.subject;
  }
  get locked(): boolean {
    return this.subject !== null;
  }
  get flying(): boolean {
    return this.flight !== null;
  }

  /* ------------------------------------------------------------ Eingaben */
  /** Finger oder Maus liegt auf */
  get gehalten(): boolean {
    return this.dragging;
  }
  grab(on: boolean): void {
    this.dragging = on;
    if (on) this.slide.x = this.slide.y = 0;
  }
  /** Loslassen in Bewegung: Der Tisch rollt noch etwas nach. Bildpunkte je Sekunde. */
  fling(vx: number, vy: number): void {
    if (this.subject || Math.hypot(vx, vy) < 60) return;
    const k = Math.min(1, 2600 / Math.hypot(vx, vy));
    this.slide.x = vx * k;
    this.slide.y = vy * k;
  }
  private touch(): void {
    if (this.flight) this.land();
    this.aufBoden();
    this.goal.pitch = this.tilt(this.goal.pitch);
    this.onInput();
  }
  /** Gibt die gehaltene Höhe auf, ohne dass sich das Bild ändert: Das Blickziel rutscht auf dem Sehstrahl bis zum Boden. Trifft er auf dem Tisch keinen, behält es die Höhe, etwa vor einem Gipfel. Nur wer nach oben schaut, sinkt wie sonst auch. */
  private aufBoden(): void {
    // Wer einen Blick nach oben übernommen hat, soll beim Schieben nicht hinuntersinken.
    if (!this.hoch || (this.flach < PITCH[0] && this.goal.pitch < PITCH[0])) return;
    const [hx, hz] = this.set.sight.terrain.half, unten: View[] = [];
    for (const v of this.goal.pitch < PITCH[0] ? [] : [this.goal, this.now]) {
      const cp = Math.cos(v.pitch), x = Math.sin(v.yaw) * cp, y = Math.sin(v.pitch), z = Math.cos(v.yaw) * cp, über = (k: number): number => v.y - y * k - this.ruhe(v.x - x * k, v.z - z * k, v.dist + k), hin = über(0) > 0 ? 1 : -1;
      let a = 0, b = 0;
      while (b < v.dist * (hin > 0 ? 4 : 0.7) && über(b * hin) * hin > 0) (a = b), (b += 0.5);
      if (über(b * hin) * hin > 0) return;
      for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (über(m * hin) * hin > 0) a = m; else b = m; }
      const k = b * hin;
      if (Math.abs(v.x - x * k) > hx || Math.abs(v.z - z * k) > hz || (this.geerbt && this.near(v.dist + k) !== v.dist + k)) return;
      unten.push({ ...v, x: v.x - x * k, y: v.y - y * k, z: v.z - z * k, dist: this.near(v.dist + k) });
    }
    this.hoch = false;
    if (unten[0]) Object.assign(this.goal, unten[0]);
    if (unten[1]) Object.assign(this.now, unten[1]);
  }
  /** Drehen und kippen. Mit `um` dreht sich die Anlage um diese Stelle statt um die Bildmitte. */
  turn(yaw: number, pitch: number, um: Fleck | null = null): void {
    if (this.fahrt.führt) {
      // Vor der Lok bleibt das Auge auf dem Gleis, und der Kopf folgt dem Finger.
      this.fahrt.dreht(-yaw, -pitch);
      return this.onInput();
    }
    this.touch();
    this.keep();
    const g = this.goal;
    g.yaw += yaw;
    if (um && !this.subject && !this.wall) {
      const x = g.x - um.x, z = g.z - um.z, s = Math.sin(yaw), c = Math.cos(yaw);
      g.x = um.x + x * c + z * s;
      g.z = um.z + z * c - x * s;
    }
    g.pitch = this.tilt(g.pitch + pitch);
    this.flach = clamp(g.pitch, this.flach, PITCH[0]);
    // Vor einer Schauseite endet das Drehen kurz bevor man an ihr entlang schaut.
    if (this.wall && g.dist < this.distFor(WIDE[1])) g.yaw = this.wall.ry + clamp(short(g.yaw - this.wall.ry), -1.2, 1.2);
    this.turned = 0;
    this.own = true;
  }
  /** Was dort zu sehen ist, Haus oder Boden: die Stelle, um die sich beim Drehen alles dreht. Ohne Zeiger die Bildmitte.
   *  Das Blickziel taugt dafür nicht, es kann hinter einem Berg liegen. */
  achse(px?: number, py?: number): Fleck | null {
    if (this.subject || this.wall) return null;
    const c = this.cam.position, v = this.shown;
    if (px === undefined || py === undefined) {
      const m = new THREE.Vector3(v.x, v.y, v.z).project(this.cam);
      return this.fleck(((m.x + 1) / 2) * this.size.w, ((1 - m.y) / 2) * this.size.h);
    }
    const at = this.fleck(px, py);
    // Weit hinten am Horizont wäre der Schwung riesig, dort gilt die Bildmitte.
    return at && Math.hypot(at.x - c.x, at.z - c.z) < v.dist * 2 ? at : this.achse();
  }
  /** Das Vorderste unter dem Zeiger: Haus, Baum, Fahrzeug oder Boden */
  fleck(px: number, py: number): Point | null {
    const hit = this.pick(px, py), c = this.cam.position;
    if (!hit) return null;
    this.prepare(0);
    const t = Math.min(1, this.set.sight.first(c.x, c.y, c.z, hit.x, hit.y, hit.z));
    return { x: c.x + (hit.x - c.x) * t, y: c.y + (hit.y - c.y) * t, z: c.z + (hit.z - c.z) * t };
  }
  /** Entfernung dessen, was die Bildmitte wirklich zeigt. Ein Turm davor zählt, ein Laternenmast oder ein vorbeifahrender Zug nicht. */
  get schärfe(): number {
    return this.shown.dist * (this.subject || this.flight || this.wall ? 1 : this.davor);
  }
  private miss(): void {
    const S = this.set.sight, c = this.cam.position, v = this.shown, e = this.cam.matrixWorld.elements, k = v.dist * this.half * 0.24;
    S.movers([]);
    // Schräg verteilt trifft ein Mast oder eine Lichterkette höchstens zwei der fünf, und die mittlere zählt.
    const t = [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => Math.min(1, S.first(c.x, c.y, c.z, v.x + (e[0]! * a! + e[4]! * b!) * k, v.y + (e[1]! * a! + e[5]! * b!) * k, v.z + (e[2]! * a! + e[6]! * b!) * k)));
    this.davor = Math.max(0.02, t.sort((a, b) => a - b)[2]!);
  }
  /** Was zu sehen ist, wird zum Wunsch. Danach weicht die Kamera von genau diesem Bild aus ab. */
  private tilt(p: number): number {
    return clamp(p, Math.min(this.flach, this.limits(this.goal).pitch[0] < 0 ? INSIDE : PITCH[0]), PITCH[1]);
  }
  private keep(): void {
    const e = this.evade;
    if (e.resting) return;
    const { yaw, pitch, near } = e;
    for (const v of [this.goal, this.now]) {
      v.yaw += yaw;
      v.pitch = this.tilt(v.pitch + pitch);
      v.dist = this.near(v.dist * Math.exp(near));
    }
    e.shift(yaw, pitch, near);
    e.hold();
  }
  /** Stünde die Kamera im Abstand `d` in einem Bau? Der Boden zählt nicht, über ihn hebt `compose`. */
  private steckt(v: View, d = v.dist): boolean {
    const e = this.evade, yaw = v.yaw + e.yaw, pitch = this.tilt(v.pitch + e.pitch), r = d * Math.exp(e.near), c = Math.cos(pitch) * r, x = v.x + Math.sin(yaw) * c, z = v.z + Math.cos(yaw) * c;
    return this.set.sight.crowded(x, Math.max(v.y + Math.sin(pitch) * r, (this.ground(x, z) ?? -Infinity) + 0.8), z, 0.05, -Infinity);
  }
  /** Liegt das Blickziel in einem Bau, darf die Kamera nur bis kurz vor dessen Wand. An einem Baum oder Haus auf dem Weg kommt man vorbei, dahinter ist es wieder frei. */
  private davorBis(v: View): number {
    let d = 0.5;
    while (d < WEIT_IM_BAU && this.steckt(v, d)) d += 0.5;
    // Ein großer Bau braucht mehr Abstand, damit man ihn noch erkennt.
    return d > 0.5 && d < WEIT_IM_BAU ? d * 1.25 : 0;
  }
  /** Zoomen; mit Zeiger bleibt der Punkt darunter liegen. Vor einem großen Bau ist Schluss, statt in ihn hineinzufahren. */
  zoom(k: number, px?: number, py?: number): void {
    if (this.fahrt.führt) {
      this.fahrt.zoomt(k);
      return this.onInput();
    }
    const vor = { ...this.goal };
    this.heran(k, px, py);
    if (k >= 1 || this.subject || this.wall || this.limits(this.goal).pitch[0] < 0) return;
    this.set.sight.movers([]);
    for (let i = 0; i < 6 && this.goal.dist < this.davorBis(this.goal); i++) {
      Object.assign(this.goal, vor);
      if (i < 5) this.heran(k ** (0.5 ** (i + 1)), px, py);
    }
    this.prepare(0);
  }
  private heran(k: number, px?: number, py?: number): void {
    this.touch();
    const g = this.goal, before = g.dist;
    g.dist = this.near(g.dist * k);
    this.still = 0;
    this.own = false;
    if (this.subject || px === undefined || py === undefined) return;
    const hit = this.pick(px, py);
    if (!hit) return;
    const f = 1 - g.dist / before;
    if (hit.wall && !this.wall && f > 0 && g.dist < this.distFor(WIDE[1])) this.attach(hit.wall, onWall(hit.wall, g.x, g.z).u, g.y);
    g.x += (hit.x - g.x) * f;
    g.z += (hit.z - g.z) * f;
    if (this.wall) {
      const { u } = onWall(this.wall, g.x, g.z);
      this.attach(this.wall, u, g.y + (hit.y - g.y) * f);
    }
  }
  /** Verschieben in Bildpunkten: Der Boden folgt dem Finger. */
  pan(dx: number, dy: number): void {
    this.touch();
    this.move(-dx, -dy);
  }
  private move(dx: number, dy: number): void {
    if (this.subject) return;
    // Der Nutzer verschiebt das Bild, das er sieht.
    const g = this.goal, yaw = g.yaw + this.evade.yaw, pitch = this.tilt(g.pitch + this.evade.pitch), k = (2 * g.dist * this.half) / this.size.h;
    this.still = 0;
    this.own = false;
    if (this.wall && g.dist > this.distFor(WIDE[1])) this.detach(this.wall, 0);
    if (this.wall) {
      const w = this.wall, face = Math.max(0.3, facing(w, yaw)), at = onWall(w, g.x, g.z), u = at.u + dx * k * face, y = g.y - (dy * k) / Math.max(0.4, Math.cos(pitch)), top = w.high(u);
      if (Math.abs(u) > w.w / 2) return this.detach(w, 0, u);
      // Am Rand hält die Ebene kurz fest; erst wer weiterzieht, kommt aufs Gelände darüber oder davor.
      const past = y > top ? y - top : Math.min(0, y - w.low);
      this.over = past ? this.over + past : 0;
      if (this.over > 0.8 || (this.over < -0.8 && this.ground(...offWall(w, u, 1.5)) !== null)) return this.detach(w, -this.over, u);
      return this.attach(w, u, y);
    }
    const s = Math.sin(yaw), c = Math.cos(yaw), f = (dy * k) / Math.max(0.35, Math.sin(pitch)), x = g.x + dx * k * c + f * s, z = g.z - dx * k * s + f * c;
    if (g.dist < this.distFor(WIDE[0]) * 1.4)
      for (const w of this.set.walls) {
        const a = onWall(w, g.x, g.z), b = onWall(w, x, z);
        if (Math.abs(b.u) > w.w / 2 || facing(w, yaw) < 0.35) continue;
        if (a.n < 0.01 && b.n >= -0.01 && b.n > a.n - 1e-9 && dy > 0) return this.attach(w, b.u, w.high(b.u));
        if (a.n > 0 && b.n <= 0) return this.attach(w, b.u, w.low);
      }
    g.x = x;
    g.z = z;
  }
  private attach(w: ViewWall, u: number, y: number): void {
    const g = this.goal;
    this.wall = w;
    [g.x, g.z] = offWall(w, clamp(u, -w.w / 2, w.w / 2), -w.depth);
    g.y = clamp(y, w.low, w.high(u));
  }
  private detach(w: ViewWall, n: number, u = onWall(w, this.goal.x, this.goal.z).u): void {
    this.wall = null;
    this.over = 0;
    [this.goal.x, this.goal.z] = offWall(w, u, n > 0 ? n : Math.min(n, -0.3));
  }
  private ground(x: number, z: number): number | null {
    const { half, height } = this.set.sight.terrain;
    return Math.abs(x) <= half[0] && Math.abs(z) <= half[1] ? height(x, z) : null;
  }
  /** Blickhöhe über dem, worauf dort jemand steht: am Kai der Steg, nicht der Meeresgrund */
  private eyes(x: number, z: number): number {
    const { half, height, floor = height } = this.set.sight.terrain;
    return (Math.abs(x) <= half[0] && Math.abs(z) <= half[1] ? floor(x, z) : 0) + 0.9;
  }
  /** Blick, der schon in einem Schauraum liegt, dort festhalten */
  private anchor(v: View): void {
    this.wall = null;
    for (const w of this.set.walls) {
      const { u, n } = onWall(w, v.x, v.z);
      if (Math.abs(u) < w.w / 2 && n < 1 && n > -w.room && v.y > w.low - 3 && v.y < w.high(u) + 2.2 && v.dist < this.distFor(WIDE[1])) return this.attach(w, u, v.y);
    }
  }

  /* -------------------------------------------------------------- Zielen */
  private ray = new THREE.Raycaster();
  /** Punkt der Anlage unter dem Zeiger: Schauseite, sonst Gelände */
  pick(px: number, py: number): { x: number; y: number; z: number; wall: ViewWall | null } | null {
    if (this.set.sight.rohr) return null;
    this.ray.setFromCamera(new THREE.Vector2((px / this.size.w) * 2 - 1, 1 - (py / this.size.h) * 2), this.cam);
    const { origin: o, direction: d } = this.ray.ray, S = this.set.sight, low = -8;
    let best = Infinity, wall: ViewWall | null = null;
    for (const w of this.set.walls) {
      const a = onWall(w, o.x, o.z), b = onWall(w, o.x + d.x, o.z + d.z), dn = b.n - a.n;
      if (a.n <= 0 || dn >= 0) continue;
      const t = -a.n / dn, u = a.u + (b.u - a.u) * t, y = o.y + d.y * t;
      if (Math.abs(u) < w.w / 2 && y > w.low - 2.2 && y < w.high(u) + 2.2 && t < best) {
        best = t;
        wall = w;
      }
    }
    const under = (t: number): boolean => {
      const h = this.ground(o.x + d.x * t, o.z + d.z * t);
      return h !== null && o.y + d.y * t < h && !S.inHollow(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
    };
    for (let t = 0.5, last = 0; t < Math.min(FAR, best); last = t, t = t * 1.012 + 0.25) {
      if (o.y + d.y * t < low) break;
      if (!under(t)) continue;
      let a = last, b = t;
      for (let i = 0; i < 12; i++) {
        const m = (a + b) / 2;
        if (under(m)) b = m;
        else a = m;
      }
      best = b;
      wall = null;
      break;
    }
    return best < FAR ? { x: o.x + d.x * best, y: o.y + d.y * best, z: o.z + d.z * best, wall } : null;
  }

  /* -------------------------------------------------------------- Reisen */
  /** Blick setzen. Ohne `instant` gleitet die Kamera hin; der Winkel gilt als vom Nutzer gewählt. */
  /** `hoch`: `v.y` gilt wirklich. Sonst liegt der Blick am Boden, je nach Abstand. */
  jump(v: Partial<View>, instant = false, hoch = false): void {
    this.flight = null;
    this.verlasse(() => void Object.assign(this.now, this.goal));
    if (instant) this.fahrt.weg();
    this.subject = null;
    this.hoch = hoch;
    this.flach = PITCH[0];
    this.geerbt = null;
    this.mitte = null;
    this.keep();
    Object.assign(this.goal, v);
    this.goal.yaw = this.now.yaw + short(this.goal.yaw - this.now.yaw);
    this.goal.dist = this.near(this.goal.dist);
    if (v.x !== undefined || v.z !== undefined || v.y !== undefined) {
      if (v.y === undefined) this.goal.y = this.eyes(this.goal.x, this.goal.z);
      if (hoch) this.wall = null;
      else this.anchor(this.goal);
    }
    this.settle(this.goal, 1);
    this.own = true;
    this.slide.x = this.slide.y = 0;
    if (instant) {
      Object.assign(this.now, this.goal);
      Object.assign(this.shown, this.goal);
      this.evade.reset();
      this.lift = this.rise = 0;
    }
  }
  /**
   * Die Kamera dort übernehmen, wo gerade eine andere steht, etwa die des Films. Das Bild bleibt genau so stehen, auch hoch über dem Boden oder mit Blick nach oben,
   * bis jemand es selbst bewegt: Was ein Kind beim Berühren sah, soll es danach noch sehen. `steht`: Auch die Stufe gilt sofort, damit schon dieser Tipp trifft, was nur aus der Nähe geht.
   */
  adopt(pos: THREE.Vector3, target: THREE.Vector3, steht = false): void {
    this.anderswo();
    const d = pos.clone().sub(target), l = d.length() || 1, [hx, hz] = this.set.sight.terrain.half, v = this.cam.view;
    d.divideScalar(l);
    let dist = this.near(l), wand = false;
    // Vor einem Schauraum hält ihn die Schauebene, dort, wo der Blick sie trifft.
    for (const w of this.set.walls) {
      const a = onWall(w, pos.x, pos.z), b = onWall(w, pos.x - d.x, pos.z - d.z), t = (a.n + w.depth) / (a.n - b.n), u = a.u + (b.u - a.u) * t, y = pos.y - d.y * t;
      if (a.n > 0 && t > this.distFor(0) && t < Math.min(l * 1.6, this.distFor(WIDE[1])) && Math.abs(u) < w.w / 2 && y > w.low && y < w.high(u)) [dist, wand] = [t, true];
    }
    // Weiter draußen als hier darf kein Blickziel liegen.
    const draußen = (t: number): boolean => Math.abs(pos.x - d.x * t) > hx + DANEBEN || Math.abs(pos.z - d.z * t) > hz + DANEBEN;
    while (draußen(dist) && dist > this.distFor(0) + 1) dist -= 1;
    const pitch = Math.asin(d.y);
    this.jump({ x: pos.x - d.x * dist, y: pos.y - d.y * dist, z: pos.z - d.z * dist, dist, yaw: Math.atan2(d.x, d.z), pitch }, true, !wand);
    this.flach = Math.min(PITCH[0], pitch);
    this.geerbt = pos.clone();
    this.still = 0;
    // Auch die Bildmitte, sonst rückte das Bild auf einmal zur Seite.
    this.shiftX = v?.enabled ? v.offsetX : 0;
    this.shiftY = v?.enabled ? v.offsetY : 0;
    this.mitte = { x: this.shiftX, y: this.shiftY };
    if (steht) this.stuft(this.shown.dist);
  }
  private stuft(dist: number): void {
    const tall = 2 * dist * this.half, stage = STAGES.find(([k, up]) => tall < up * (k === this.zoomStage ? 1.06 : 0.94))![0];
    if (stage !== this.zoomStage) this.onStage((this.zoomStage = stage));
  }
  /** Im Bogen hinfliegen: heraus, hinüber, heran. Die Ankunft sucht sich einen freien Winkel. `hoch` wie bei `jump` */
  travel(to: Partial<View> & { x: number; z: number }, name: string, calm: boolean, hoch = false): void {
    this.remember();
    this.place = name;
    this.depart(this.complete(to), null, calm);
    this.hoch = hoch;
  }
  /** Im selben Bogen zu einem von Hand gewählten Blick, der sich unterwegs bewegen darf (`lenke`). Mit `name` führt „Zurück“ wieder hierher. `gemächlich`: Auch ein kurzer Weg dauert so lange, in ruhiger Darstellung nicht. `passend`: derselbe Blick, wenn die Bedienung unterwegs anderes verdeckt, etwa weil die Fahrkarte aufgeht. Rückgabe: Sekunden bis zur Landung */
  fliege(to: View, name: string | null, calm: boolean, gemächlich = 0, passend?: () => View): number {
    if (name !== null) {
      this.remember();
      this.place = name;
    }
    this.depart({ ...to, dist: this.near(to.dist) }, null, calm, true);
    this.hoch = true;
    const f = this.flight!;
    f.passend = passend;
    if (!calm) {
      f.T = Math.max(f.T, gemächlich);
      f.arc = this.freierBogen(f.from, f.to, gemächlich > 0);
      // Hinauf und hinunter kostet Zeit, sonst wäre es dazwischen zu schnell.
      if (f.arc.hub) f.T *= 1.35;
    }
    return f.T;
  }
  /** Der flachste Bogen, der an keinem Bau hängen bleibt. Gibt es keinen, dann der, auf dem am wenigsten im Weg ist. `wald`: Auch Bäume und Hölzer dürfen das Bild nicht verstellen. */
  private freierBogen(from: View, to: View, wald: boolean): Arc {
    const { sight, view } = this.set, v = { ...from }, N = 40;
    let best = Infinity, aus: Arc | null = null;
    for (const [tilt, hub] of [...STEIGT.map((k) => [k, 0] as const), ...(wald ? HEBT.flatMap((k) => [[0.3, k], [0.7, k]] as const) : [])]) {
      const arc = new Arc(from, to, this.half, view.max, tilt, hub);
      let zu = 0;
      for (let i = 1; i < N && zu < best; i++) {
        arc.at(i / N, v);
        const c = Math.cos(v.pitch), x = Math.sin(v.yaw) * c, y = Math.sin(v.pitch), z = Math.cos(v.yaw) * c, px = v.x + x * v.dist, py = v.y + y * v.dist, pz = v.z + z * v.dist;
        // Auch was gleich vor der Kamera steht, füllt das Bild.
        if (v.pitch > 1.4 || [0, 2, 4].some((k) => sight.amBau(px - x * k, py - y * k, pz - z * k, 1.5))) zu++;
        else if (wald) zu += this.verstellt(v, px, py, pz);
      }
      if (zu < best) (best = zu), (aus = arc);
      if (!zu) break;
    }
    return aus!;
  }
  /** Welcher Teil des Bilds gleich vor der Kamera zugestellt ist, von wenig bis alles: 0 bis 1 */
  private verstellt(v: View, x: number, y: number, z: number): number {
    const { sight } = this.set, cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), hoch = this.half * NAH, quer = hoch * this.cam.aspect;
    if (sight.crowded(x, y, z, 0.4)) return 1;
    let n = 0;
    for (const u of [-0.75, 0, 0.75]) for (const o of [-0.7, 0, 0.7]) {
      const a = u * quer, b = o * hoch;
      if (!sight.clear(x, y, z, x - sy * cp * NAH + a * cy - b * sp * sy, y - sp * NAH + b * cp, z - cy * cp * NAH - a * sy - b * sp * cy)) n++;
    }
    return n > 2 ? n / 9 : 0;
  }
  /** Das Ziel des laufenden Flugs ist inzwischen hier. */
  lenke(to: View): void {
    const f = this.flight;
    if (f) Object.assign(f.to, to, { yaw: f.to.yaw + short(to.yaw - f.to.yaw), dist: this.near(to.dist) });
  }
  /** Bleibt bei einem Blick, der eben noch `vorher` war. Seine Bewegung macht die Kamera ohne Nachlauf mit, nur was springt, holt sie weich ein. */
  bleibe(v: View, vorher: View, dt: number): void {
    const n = this.now, mit = (a: number, tempo: number): number => clamp(a, -tempo * dt, tempo * dt);
    for (const k of ['x', 'y', 'z', 'dist'] as const) n[k] += mit(v[k] - vorher[k], 30);
    n.yaw += mit(short(v.yaw - vorher.yaw), 1.5);
    n.pitch += mit(v.pitch - vorher.pitch, 1.5);
    this.jump(v, false, true);
  }
  /** Im selben Bild so vielmal so weit weg */
  rückt(k: number): void {
    for (const v of [this.now, this.goal, this.shown]) v.dist = this.near(v.dist * k);
  }
  /** Den Rest des Flugs überspringen. Auch das gehört hinter ein verdecktes Bild. */
  lande(): void {
    if (!this.flight) return;
    this.flight.t = this.flight.T;
    this.fly(0);
    Object.assign(this.shown, this.now);
  }
  /** Dort weitermachen, wo ein Platz die Kamera ohne Schleier hingeführt hat: genau dieser Blick, schon in diesem Bild. */
  setze(to: Partial<View>, name: string): void {
    this.remember();
    this.place = name;
    this.jump(to, true);
    this.update(0, true);
  }
  /** Liegt der Punkt in einem der offenen Räume? Dort findet die Kamera nach dem Film denselben Blick wieder. */
  drinnen({ x, y, z }: THREE.Vector3): boolean {
    return this.limits({ ...this.goal, x, y, z }).pitch[0] < 0;
  }
  /** Begleiten: hinfliegen und dranbleiben. */
  follow(s: Subject, dist: number, name: string, calm: boolean): void {
    this.remember();
    this.place = name;
    const p = { x: 0, y: 0, z: 0 };
    s.at(0, p);
    this.depart(this.complete({ ...p, dist, pitch: clamp(this.gewählt.pitch, 0.35, 0.8) }), s, calm);
  }
  /** Loslassen: Der Blick bleibt, wo er ist. */
  release(): void {
    if (!this.subject && !this.flight) return;
    this.flight = null;
    // `own`: Dort wird noch einmal geprüft, ob sie in etwas steckt.
    this.verlasse(() => { this.settle(this.goal, 1); Object.assign(this.now, this.goal); this.own = false; });
    this.subject = null;
    this.keep();
    Object.assign(this.goal, this.now);
    this.anchor(this.goal);
    this.own = true;
  }
  /** Der Blick des Nutzers, auch während die Kamera gerade durch einen Tunnel fährt */
  private get gewählt(): View {
    return this.fahrt.an ? this.frei : this.shown;
  }
  /** Fährt sie gerade vor einem Zug her? Von dort darf auch der Rundgang nicht abheben. */
  get voraus(): boolean {
    return this.fahrt.gebunden;
  }
  /** Beendet die Fahrt durch den Tunnel. Ganz am Anfang und Ende des Schwenks geht es genau von hier weiter. Sonst stünde die Kamera auf dem Gleis vor dem Zug oder im Berg, dann führt eine Blende hinaus. Rückgabe: Es wird geblendet. */
  private verlasse(hinaus: () => void): boolean {
    const { fahrt } = this, { sight } = this.set;
    sight.rohr = null;
    if (!fahrt.an) return fahrt.bleibt(), false;
    if (fahrt.gebunden) return fahrt.verlässt(hinaus), true;
    fahrt.weg();
    this.evade.reset();
    this.lift = this.rise = 0;
    Object.assign(this.now, this.shown);
    return false;
  }
  /** Das Bild kommt inzwischen von woanders: Die Tunnelfahrt endet ohne Blende, darunter gilt der Blick des Nutzers. */
  private anderswo(): void {
    if (this.fahrt.an) {
      this.settle(this.goal, 1);
      Object.assign(this.now, this.goal);
    }
    this.fahrt.weg();
    this.set.sight.rohr = null;
  }
  /** Lässt los und vergisst, wem sie folgte: Alle gehörten zu einer anderen Welt. */
  forget(): void {
    this.anderswo();
    this.release();
    this.past.length = 0;
  }
  previous(): string | null {
    return this.past.at(-1)?.name ?? null;
  }
  back(calm: boolean): boolean {
    const p = this.past.pop();
    if (!p) return false;
    this.place = p.name;
    this.depart({ ...p.view }, p.subject, calm, true);
    this.hoch = p.hoch;
    return true;
  }
  private remember(): void {
    this.past.push({ view: { ...this.gewählt }, name: this.place, subject: this.subject, hoch: this.hoch });
    if (this.past.length > 10) this.past.shift();
  }
  private complete(v: Partial<View>): View {
    const o: View = { ...this.gewählt, ...v };
    if (v.y === undefined) o.y = this.eyes(o.x, o.z);
    o.dist = this.near(o.dist);
    return o;
  }
  private depart(to: View, subject: Subject | null, calm: boolean, exact = false): void {
    const chosen = { ...this.gewählt }, from = this.verlasse(() => {}) ? chosen : { ...this.shown };
    this.keep();
    this.wall = null;
    this.hoch = false;
    this.flach = PITCH[0];
    this.geerbt = null;
    this.mitte = null;
    this.speed = { x: 0, y: 0, z: 0 };
    this.seen = { x: to.x, y: to.y, z: to.z };
    this.subject = subject;
    this.slide.x = this.slide.y = 0;
    const s = Math.hypot(to.x - from.x, to.z - from.z), T = clamp(0.8 + 0.6 * Math.log(1 + s / 20), 1, 3.2);
    if (!exact) {
      // Freier Platz bei der Ankunft, möglichst nahe am bisherigen Winkel
      const lim = this.limits(to);
      const aim = subject ? this.aimAt(subject, to, calm ? 0.2 : T) : (_: number, o: Aim) => void Object.assign(o, to);
      this.evade.choose(aim, this.frame(to.dist), lim, this.prepare);
      to.yaw += this.evade.yaw;
      to.pitch = this.tilt(to.pitch + this.evade.pitch);
      to.dist = this.near(to.dist * Math.exp(this.evade.near));
    }
    this.evade.reset();
    to.yaw = from.yaw + short(to.yaw - from.yaw);
    this.flight = { t: 0, T: calm ? 0.36 : Math.max(T, (1.9 * Math.abs(to.yaw - from.yaw)) / 1.5), from, to, subject, arc: new Arc(from, to, this.half, this.set.view.max), calm, schwung: { ...this.tempo } };
    this.own = false;
    this.still = 0;
    this.turned = 1e9;
  }
  /** Flug abbrechen: Die Kamera gehört am jetzigen Punkt dem Nutzer. */
  private land(): void {
    const f = this.flight!;
    this.flight = null;
    this.schleier = 0;
    Object.assign(this.goal, this.now);
    if (!f.subject || f.t < f.T * 0.7) {
      this.subject = null;
      this.anchor(this.goal);
    }
  }
  private fly(dt: number): void {
    const f = this.flight!, n = this.now;
    f.t += dt;
    if (f.subject) this.track(f.subject, dt, f.to);
    if (f.calm) {
      this.schleier = clamp(1 - Math.abs(f.t - f.T / 2) / (f.T / 2));
      Object.assign(n, f.t < f.T / 2 ? f.from : f.to);
    } else {
      f.arc.at(f.t / f.T, n);
      // Wer mitten in einer Bewegung abbiegt, läuft erst noch etwas in die alte Richtung aus.
      const k = f.t * (1 - clamp(f.t / f.T)) ** 3, s = f.schwung;
      for (const a of ['x', 'y', 'z', 'yaw', 'pitch'] as const) n[a] += s[a] * k;
      n.dist *= Math.exp(s.dist * k);
    }
    Object.assign(this.goal, n);
    if (f.t < f.T) return;
    this.flight = null;
    this.schleier = 0;
    Object.assign(this.goal, f.to);
    Object.assign(n, f.to);
    if (!f.subject) this.anchor(this.goal);
    // An einer Schauwand hält sie selbst die Höhe.
    if (this.wall) this.hoch = false;
  }

  /* ----------------------------------------------------------- Begleiten */
  /** Lage des Ziels jetzt; merkt sich Tempo für die Vorausschau. */
  private track(s: Subject, dt: number, out: Point): void {
    // Bei bekannter Strecke gleicht ein kleiner Vorgriff den Nachlauf der Glättung aus.
    if (!s.at(s.known && !this.flight ? 0.15 : 0, out)) Object.assign(out, this.seen);
    const h = this.ground(out.x, out.z);
    // Folgt sie nicht hinein, schaut sie auf den Berg über dem Tunnel.
    if (!this.fahrt.an && h !== null && out.y < h - 1.5 && !this.set.sight.inHollow(out.x, out.y, out.z)) out.y = h + 0.5;
    if (dt > 0) {
      const v = this.speed, k = 1 - Math.exp(-3 * dt), far = Math.hypot(out.x - this.seen.x, out.z - this.seen.z) > 5;
      for (const a of ['x', 'y', 'z'] as const) v[a] = far ? 0 : v[a] + ((out[a] - this.seen[a]) / dt - v[a]) * k;
    }
    this.seen.x = out.x;
    this.seen.y = out.y;
    this.seen.z = out.z;
  }
  private aimAt(s: Subject, v: View, lead = 0): (t: number, o: Aim) => void {
    return (t, o) => {
      t += lead;
      if (s.known) {
        s.at(t, o);
        const h = this.ground(o.x, o.z);
        if (!this.fahrt.an && h !== null && o.y < h - 1.5 && !this.set.sight.inHollow(o.x, o.y, o.z)) o.y = h + 0.5;
      } else {
        // Wer zu Fuß geht, biegt bald ab: Weit voraus zählt die Schätzung immer weniger.
        const k = 1.6 * (1 - Math.exp(-t / 1.6));
        o.x = this.seen.x + this.speed.x * k;
        o.y = this.seen.y;
        o.z = this.seen.z + this.speed.z * k;
      }
      o.yaw = v.yaw;
      o.pitch = v.pitch;
      o.dist = v.dist;
    };
  }
  private prepare = (t: number): void => this.set.sight.movers(this.set.movers(Math.max(0, t)));
  private züge = (t: number): readonly Solid[] => this.set.movers(t).filter((q) => /^(zug|ring):/.test(q.of ?? ''));
  private frame(dist: number): Frame {
    const s = this.subject, small = dist * this.half * 0.12;
    return { wide: s?.wide ?? small, tall: s?.tall ?? Math.min(small, 0.8), half: this.half, aspect: this.size.w / this.size.h, not: s?.key };
  }
  private limits(v: View): Limits {
    const inside = this.set.walls.some((w) => {
      const { u, n } = onWall(w, v.x, v.z);
      return Math.abs(u) < w.w / 2 && n < 1 && n > -w.room && v.y < w.high(u) + 2.5;
    });
    return { pitch: [inside ? INSIDE : 0.1, 1.3], yaw: this.subject || inside ? Math.PI : 0.8 };
  }

  /* ------------------------------------------------------------ je Bild */
  /** Dauertasten, je −1 … 1 */
  readonly drive = { x: 0, y: 0, yaw: 0, pitch: 0, zoom: 0 };
  private push = { x: 0, y: 0, yaw: 0, pitch: 0, zoom: 0 };

  update(dt: number, calm: boolean): void {
    const d = this.drive, p = this.push, vor = { ...this.now };
    this.still += dt;
    this.turned += dt;
    for (const k of ['x', 'y', 'yaw', 'pitch', 'zoom'] as const) {
      p[k] = calm ? d[k] : damp(p[k], d[k], 12, dt);
      if (!d[k] && Math.abs(p[k]) < 0.02) p[k] = 0;
    }
    if (p.x || p.y) {
      if (this.flight) this.land();
      this.aufBoden();
      this.move(p.x * dt * 520, p.y * dt * 520);
    }
    // Solange die Taste liegt, bleibt es dieselbe Stelle.
    if (!p.yaw || p.x || p.y || p.zoom) this.nabe = undefined;
    else if (this.nabe === undefined) this.nabe = this.achse();
    if (p.yaw || p.pitch) this.turn(p.yaw * dt * 1.1, p.pitch * dt * 0.7, this.nabe);
    if (p.zoom) this.zoom(Math.exp(p.zoom * dt * 1.2));
    if (!this.dragging && (this.slide.x || this.slide.y)) {
      this.move(-this.slide.x * dt, -this.slide.y * dt);
      const k = calm ? 0 : Math.exp(-4.2 * dt);
      this.slide.x *= k;
      this.slide.y *= k;
      if (Math.hypot(this.slide.x, this.slide.y) < 8) this.slide.x = this.slide.y = 0;
    }
    if (this.flight) this.fly(dt);
    else this.ease(dt, calm);
    this.untertage(dt, calm);
    if (dt > 0) {
      const n = this.now, weit = 1.5 * n.dist;
      for (const a of ['x', 'y', 'z'] as const) this.tempo[a] = clamp((n[a] - vor[a]) / dt, -weit, weit);
      for (const a of ['yaw', 'pitch'] as const) this.tempo[a] = clamp((n[a] - vor[a]) / dt, -1.5, 1.5);
      this.tempo.dist = clamp(Math.log(n.dist / vor.dist) / dt, -2, 2);
    }
    this.dodge(dt, calm);
    this.compose(dt);
  }
  private untertage(dt: number, calm: boolean): void {
    const { fahrt } = this, s = this.flight || this.sitzt ? null : this.subject;
    if (this.sitzt) return this.set.sight.rohr = null, fahrt.weg();
    const vorher = fahrt.an;
    fahrt.schritt(dt, s, this.frei, { sight: this.set.sight, prepare: this.prepare, züge: this.züge, aspect: this.size.w / this.size.h, half: this.half, nah: this.goal.dist < this.distFor(64) && !this.dragging, calm }, () => {
      // Ab hier liegt das Ziel im Berg und nicht mehr darauf. Das Bild ist gerade dunkel.
      if (!this.subject) return;
      this.track(this.subject, 0, this.goal);
      for (const k of ['x', 'y', 'z'] as const) this.now[k] = this.goal[k];
    });
    // Der Schwenk ist von hier aus gerechnet: Solange bleibt auch das Ausweichen, wo es ist.
    if (fahrt.an && !vorher) this.evade.hold();
  }
  /** Blickhöhe und Grenzen des Wunsches */
  private settle(v: View, k: number): void {
    const [hx, hz] = this.set.sight.terrain.half;
    if (this.wall) {
      v.y = clamp(v.y, this.wall.low, this.wall.high(onWall(this.wall, v.x, v.z).u));
      return;
    }
    // Schaltpult und Farbdöschen liegen auf dem Rahmen neben dem Tisch.
    const neben = this.hoch ? DANEBEN : 0;
    v.x = clamp(v.x, -hx - neben, hx + neben);
    v.z = clamp(v.z, -hz - neben, hz + neben);
    if (this.hoch) return;
    v.y = lerp(v.y, this.ruhe(v.x, v.z, v.dist), k);
  }
  /** Höhe, in der das Blickziel dort liegt: über dem Boden, von weit weg in der Mitte des Tischs */
  private ruhe(x: number, z: number, dist: number): number {
    return lerp(this.eyes(x, z), 2, clamp((dist - this.distFor(WIDE[0])) / (this.distFor(WIDE[1]) - this.distFor(WIDE[0]))));
  }
  private ease(dt: number, calm: boolean): void {
    const g = this.goal, n = this.now, s = this.subject;
    const r = calm ? 40 : this.dragging ? 22 : 10;
    if (s) {
      const was = { ...this.seen };
      this.track(s, dt, g);
      // Eingestiegen, umgezogen: nicht hinterherreißen, sondern hinreisen.
      if (Math.hypot(g.x - was.x, g.y - was.y, g.z - was.z) > 5) return this.depart({ ...n, x: g.x, y: g.y, z: g.z }, s, calm);
    } else this.settle(g, 1);
    const q = s ? 10 : r;
    n.x = damp(n.x, g.x, q, dt);
    n.z = damp(n.z, g.z, q, dt);
    n.y = damp(n.y, g.y, s ? 6 : this.wall ? r : 5, dt);
    n.yaw = damp(n.yaw, g.yaw, r, dt);
    n.pitch = damp(n.pitch, g.pitch, r, dt);
    n.dist = damp(n.dist, g.dist, calm ? 40 : 10, dt);
  }
  /** Abstand, in dem die Kamera wieder vor dem Bau steht, in den jemand sie geschoben hat. Null, wenn er so klein ist, dass Ausweichen genügt. */
  private heraus(): number | null {
    const g = this.goal;
    this.set.sight.movers([]);
    const d = this.davorBis(g);
    this.prepare(0);
    return d > g.dist * REICHT ? this.near(d) : null;
  }
  /** Ausweichen, solange der Nutzer nicht selbst dreht oder schiebt */
  private dodge(dt: number, calm: boolean): void {
    if (this.flight) return;
    const g = this.goal, s = this.subject, close = g.dist < this.distFor(64);
    // Frei gehört der Blick dem Nutzer: Nach dem Loslassen wird einmal geprüft, ob die Kamera in etwas steckt. Vorbeifahrende bewegen sie nie.
    if (s || this.still <= 0.45) this.out = 0;
    else if (!this.own && !this.dragging) {
      const { x, y, z } = this.cam.position;
      this.prepare(0);
      this.own = true;
      if (close && !(this.geerbt && this.geerbt.distanceTo(this.cam.position) < 3) && this.set.sight.crowded(x, y, z, 0.45, 1)) {
        const weit = this.heraus();
        if (weit) g.dist = weit;
        else this.out = 2.5;
      }
    }
    const may = !calm && close && !this.dragging && !this.fahrt.an && (s ? this.turned > RESPECT : this.out > 0);
    this.out -= dt;
    const aim = s ? this.aimAt(s, g) : (_: number, o: Aim) => void Object.assign(o, g);
    // Wer weit wegzoomt, hat freie Sicht; das Ausweichen klingt dann aus.
    this.evade.update(dt, aim, this.frame(g.dist), this.limits(g), this.prepare, may);
    this.see(dt, close);
  }
  /** Durchblick erst, wenn etwas eine Weile wirklich im Weg ist, und dann nicht unter einer Dreiviertelsekunde */
  private see(dt: number, close: boolean): void {
    this.check -= dt;
    if (this.check <= 0) {
      this.check = 0.1;
      const v = this.shown;
      this.miss();
      this.prepare(0);
      // Frei schaut man auch auf Dächer; nur beim Begleiten steht fest, was zu sehen sein soll.
      const ask = (f: typeof hidden) => f(this.set.sight, v.x, v.y, v.z, v.yaw, v.pitch, v.dist, this.frame(v.dist));
      // Zwei verdeckte Ecken sind schon die halbe Figur, auch wenn ihre Mitte frei ist: So stehen die Verkäufer in den Buden.
      const bad = this.subject && !this.fahrt.an && close && !this.dragging && (ask(covered) > 0.29 || ask(hidden) >= 0.4);
      this.blocked = bad ? this.blocked + 0.1 : 0;
    }
    if (this.blocked > 0.25) this.hold = 0.75;
    this.hold -= dt;
    this.peep.amount = damp(this.peep.amount, this.hold > 0 ? 1 : 0, this.hold > 0 ? 6 : 3, dt);
    if (this.peep.amount < 0.004) this.peep.amount = 0;
  }
  private compose(dt: number): void {
    const n = this.now, e = this.evade, v = this.shown, { room, rim } = this.set;
    v.x = n.x;
    v.y = n.y;
    v.z = n.z;
    v.yaw = n.yaw + e.yaw;
    // Wer sie von unten herauf losreißt, sieht sie weich auf ihre gewöhnliche Neigung kommen.
    v.pitch = this.hoch || n.pitch < PITCH[0] ? clamp(n.pitch + e.pitch, AUFWÄRTS, PITCH[1]) : this.tilt(n.pitch + e.pitch);
    v.dist = n.dist * Math.exp(e.near);
    const c = Math.cos(v.pitch) * v.dist, pos = this.cam.position;
    pos.set(v.x + Math.sin(v.yaw) * c, v.y + Math.sin(v.pitch) * v.dist, v.z + Math.cos(v.yaw) * c);
    pos.x = clamp(pos.x, room.x0 + 20, room.x1 - 20);
    pos.z = clamp(pos.z, room.z0 + 20, room.z1 - 20);
    // Über dem Boden bleiben: weich ab knapp einer Einheit, hart erst kurz davor
    const S = this.set.sight, inside = S.inHollow(v.x, v.y, v.z), k = 1 - Math.exp(-9 * dt);
    // In einem Hohlraum steht die Kamera nur, wenn auch ihr Ziel darin liegt. Sonst gleitet sie durch die Decke hinaus.
    const floor = (x: number, z: number): number => (inside && S.inHollow(x, pos.y, z) ? rim : (this.ground(x, z) ?? rim));
    const h = S.inHollow(pos.x, pos.y, pos.z) ? null : this.ground(pos.x, pos.z);
    // Am Hang beginnt das Heben schon für die Stellen, an denen die Kamera gleich sein wird.
    const sx = pos.x - this.last.x, sz = pos.z - this.last.z, step = dt > 0 && Math.hypot(sx, sz) < 3 ? 1 / dt : 0;
    let need = rim;
    for (const t of [0, 0.2, 0.45, 0.75]) {
      const f = floor(pos.x + sx * step * t, pos.z + sz * step * t);
      if (f > rim) need = Math.max(need, f + 0.8);
    }
    this.last.x = pos.x;
    this.last.z = pos.z;
    this.rise += (Math.max(0, need - pos.y) - this.rise) * k;
    this.lift += (this.rise - this.lift) * k;
    this.lift = Math.max(this.lift, (h === null ? rim - 0.5 : h + 0.3) - pos.y);
    pos.y += this.lift;
    const { dist } = v, { fahrt } = this;
    blickAus(pos, v, this.frei);
    if (fahrt.an) {
      Object.assign(v, this.frei);
      fahrt.blick(v);
      stand(v, pos);
      S.rohr = this.subject && fahrt.imRohr(pos.x, pos.y, pos.z) ? fahrt.imRohr : null;
    } else S.rohr = null;
    this.cam.lookAt(v.x, v.y, v.z);
    this.peep.from.copy(pos);
    this.peep.to.set(v.x, v.y, v.z);
    this.peep.radius = this.subject ? Math.max(this.subject.wide, this.subject.tall) * 1.9 : v.dist * this.half * 0.3;
    this.lens(v.dist, fahrt.an ? 0 : pos.y - (h ?? rim - 1), dt);
    // Die Stufe bleibt die des gewählten Blicks, sonst wechselte an jedem Portal die Bedienung.
    this.stuft(dist);
  }
  /** Nah- und Fernebene, Bildmitte im freien Teil der Leinwand */
  private lens(dist: number, above: number, dt: number): void {
    const cam = this.cam, { w, h } = this.size, i = this.inset, near = clamp(Math.min(dist * 0.02, above / 2), 0.3, 8);
    this.shiftX = damp(this.shiftX, this.mitte?.x ?? (i.right - i.left) / 2, 5, dt);
    this.shiftY = damp(this.shiftY, this.mitte?.y ?? (i.bottom - i.top) / 2, 5, dt);
    const move = Math.abs(this.shiftX) + Math.abs(this.shiftY) > 0.5, x = move ? this.shiftX : 0, y = move ? this.shiftY : 0;
    const was = cam.view;
    if (Math.abs(cam.near - near) < near * 0.04 && cam.far === FAR && (move ? was?.offsetX === x && was.offsetY === y && was.fullWidth === w : !was?.enabled)) return;
    if (Math.abs(cam.near - near) >= near * 0.04) cam.near = near;
    cam.far = FAR;
    if (move) cam.setViewOffset(w, h, x, y, w, h);
    else if (was?.enabled) cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
}
