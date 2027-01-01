import * as THREE from 'three';
import { DOORS } from './advent.ts';
import type { BoardEntry, BoardPicture, FilmEpisode, Insets, Mode, OnScreen, Order, PersonId, Place, PlaceId, Prefs, Ref, Seat, Spot, Target, ThingId, VehicleId, ViewEvent, ViewPort, ZoomStage } from './contract.ts';
import { TAU, clamp, damp, short, smooth } from './core/math.ts';
import { WELT, type Director } from './film.ts';
import { raw } from './regions/map.ts';
import { vorführung } from './regions/vorfuehren.ts';
import type { Shown } from './shown.ts';
import type { SimPort } from './sim/port.ts';
import type { World } from './sim/world.ts';
import { listen } from './view/camera/gestures.ts';
import type { CameraRig } from './view/camera/rig.ts';
import { bodyKey, car, elf, balloon, gift, person, ringTrain, train, type Subject } from './view/camera/subjects.ts';
import { Erzähler, stumm, winkel } from './folge/erzaehler.ts';
import { FOLGEN } from './folge/alle.ts';
import type { FolgeTon } from './folge/typen.ts';
import { Hints } from './view/hints.ts';
import { showPeep } from './view/camera/peep.ts';
import { Picker, type Hit, type Tiefe } from './view/picking.ts';
import type { Tree } from './view/forest.ts';
import { places } from './view/cabin/places.ts';
import type { View as RigView } from './view/camera/arc.ts';
import { GENUG, ankunft, aussicht, fasst, schönste, sichtbar, wendet, zeigt, type Abstand, type Motiv, type Richtung } from './view/camera/rahmen.ts';
import { angebot, tafel, zumTun } from './view/mittendrin/index.ts';
import { ausguck } from './view/mittendrin/gleis.ts';
import { beben } from './regions/klemmenau/katzenwarte/tischgang.ts';
import { eigene } from './sim/feuerwerk.ts';
import { gang } from './sim/katzengang.ts';
import { brände, spitze } from './sim/streichholz.ts';
import { LISTE, wann, überraschungen, type Überraschung } from './view/mittendrin/ueberraschungen.ts';
import { MOTIVE } from './view/mittendrin/motive.ts';
import type { Eye, Sight, Source, Strahl } from './view/cabin/types.ts';
import { regionAt, regionId, type RegionId, type RegionKey } from './world/table/regions.ts';
import { hölzer } from './world/wald.ts';

/** Bild je Rahmen für die Engine */
export type Frame = { readonly focus: number; readonly aperture: number; readonly photo: boolean; readonly look: THREE.Vector3; readonly veil: number; readonly film: boolean;
  /** Nach einem Sprung in Ort oder Zeit: Alles Weiche steht sofort, wo es hingehört. */
  readonly cut: boolean };
const IDLE = 75;
/** Nach einem Tipp in die Welt wartet der Rundgang so lange, gezählt ab dem Ende der Antwort, in s. Eine kurze Antwort dauert `KURZ`: Tür, Winken, Hupen, Schneeball. */
const RAST = 20, KURZ = 5;
/** Brennt es dann immer noch oder geschieht etwas Besonderes im Bild, bleibt er länger, aber höchstens so lange nach dem letzten Tipp, in s. */
const GESEHEN = 150;
/** Ab hier ist etwas so besonders, dass man es zu Ende sehen will (`Happening.weight`). Darunter liegt, was den halben Tag dauert. */
const BESONDERS = 6;
/** Weiter weg sind Flamme und Schlitten nur noch ein Punkt, für den bleibt niemand stehen, in Welteinheiten. */
const WEIT = 200;
/** So lange bleibt der Kopf, wohin man ihn gedreht hat, ehe er wieder von selbst über den Gang schaut, in s */
const HEAD = 8;
/** So viele Sekunden ohne Tipp, dann steht wieder da, was man hier tun kann. */
const WIEDER = 25;
/** So hoch ist der Ausschnitt höchstens, wenn man ein Ding ohne eigenen `blick` besucht. */
const NAH = 13;
/** So lange dauert der Flug von einem Motiv zum nächsten mindestens, in Sekunden. */
const HINÜBER = 2.8;
/** Dreht sich der Blick von einem Bild zum nächsten um mehr als das (in rad), ist es ein anderer. */
const REISST = 0.25;
/** So lange findet sie sich damit ab, dass man nirgends alles sieht, und so lange darf jemand davor vorbeilaufen. */
const SUCHT = 3, VORBEI = 1.5;
/** So oft wird nachgesehen, ob der Finger noch etwas trifft, in Sekunden. */
const ZIELT = 0.3;
/** Aus größerer Bildhöhe stünden die Namensschilder der Gegend im Bild (`STAGES` in rig.ts). */
const SCHILDFREI = 59;
/** Hochkant braucht es für dieselbe Breite mehr Abstand. Ganz bis zur Breite von quer geht es nicht: Zu breites zeigt man lieber groß als ganz. */
const hochkant = (aspect: number): number => Math.max(1, 0.8 / aspect);
/** Wie nah und wie weit weg die Kamera bei der Ankunft an einem Ort dieser Bildhöhe steht */
function abstand(height: number, aspect: number): Abstand {
  const k = 0.5 / Math.tan((winkel(aspect) * Math.PI) / 360), mehr = hochkant(aspect);
  return [height * k, Math.max(height, mehr > 1 ? Math.min(SCHILDFREI, height * mehr) : SCHILDFREI) * k];
}
/** Bildwinkel: mitten unter Leuten, wo man nah steht und trotzdem bis hinauf sehen soll, Führerstand, Fensterplatz quer und hochkant */
const MITTEN = 56, RIDE = 62, SEATED = { wide: 60, tall: 80 } as const;

/** Betriebsart, Auswahl und Reisen. Setzt Bitten der Oberfläche und Gesten in Kamera und Film um. */
/** Augenpunkte im Zug: am Fenster (ersatzweise vorn), im Führerstand, und ob es beides gibt */
export type Seats = {
  readonly seat: (train: string, out: Eye, view: Sight) => Eye | null;
  readonly front: (train: string, out: Eye) => Eye | null;
  readonly both: (train: string) => boolean;
};
export class Session implements ViewPort {
  readonly hints = new Hints();
  readonly picker: Picker;
  private readonly el: HTMLCanvasElement;
  private readonly shown: Shown;
  /** Die Welt des letzten Bildes */
  private seen: World;
  private readonly port: SimPort;
  private readonly rig: CameraRig;
  private readonly film: Director;
  private readonly erzähler: Erzähler;
  /** Hinter dem Startbild steht die eigene Welt in einem ruhigen Bild ohne Schnitte, bis jemand etwas will. */
  private wartet = true;
  /** Von der Oberfläche verdeckter Rand; im Film rückt das Bild entsprechend, siehe `rahme`. */
  private rand: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  private readonly listeners = new Set<(e: ViewEvent) => void>();
  private m: Mode = { kind: 'film' };
  private before: Mode = { kind: 'frei' };
  private sel: Ref | null = null;
  private lit: Target | null = null;
  private prefs: Pick<Prefs, 'autoFilm' | 'blur'> = { autoFilm: true, blur: 'dezent' };
  private calm = false;
  private held = false;
  private idle = 0;
  /** Der Rundgang wartet, weil jemand etwas angetippt hat: seit wie vielen Sekunden, und wann die Antwort darauf vorbei ist. null: Er wartet nicht. Jeder Wechsel der Betriebsart beendet es. */
  private rast: { t: number; ab: number } | null = null;
  private scan = 0;
  private looked = 0;
  private veil = 1;
  private tunnel = 0;
  private focal = 0;
  private yaw = 0;
  private nod = 0;
  /** Sekunden, seit man den Kopf zuletzt selbst gedreht hat */
  private still = Infinity;
  /** Der Platz an einem Ort, auf dem man gerade sitzt */
  private source: Source | null = null;
  /** Woher die freie Kamera ohne Schleier auf den Platz kam: Aus diesem Blick schwenkt sie auf den des Platzes. */
  private von: { readonly p: THREE.Vector3; readonly q: THREE.Quaternion; readonly t: number } | null = null;
  /** Anflug auf einen Platz: Gespielt wird schon, gesessen erst nach der Landung. `zu`: So weit ist das Bild dafür schon zugegangen, 0 bis 1. */
  private anflug: { readonly on: VehicleId | PlaceId; zu: number } | null = null;
  /** Halt, dessen Ansage gerade gilt */
  private called: string | null = null;
  private told = '';
  private shot: { ok: (b: Blob) => void; no: (e: Error) => void } | null = null;
  private off: (() => void) | null = null;
  private readonly look = new THREE.Vector3();
  private readonly cab: Eye = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
  /** Führerstand eines Zuges, aus der Bühne */
  /** Zeigt im nächsten Bild den Wagen, in dem Herr Eilig sitzt, von innen. */
  private readonly drinnen: () => void;
  private readonly eye: Seats;
  /** Orte, vor denen der Hintergrund scharf bleibt */
  private readonly scharf: SimPort['atlas']['places'];

  constructor(el: HTMLCanvasElement, shown: Shown, port: SimPort, rig: CameraRig, film: Director, trees: readonly Tree[], eye: Seats, ton: FolgeTon = stumm, drinnen = (): void => {}, tiefe?: Tiefe) {
    this.el = el;
    this.drinnen = drinnen;
    this.shown = shown;
    this.seen = shown.world;
    this.port = port;
    this.scharf = port.atlas.places.filter((p) => p.scharf);
    this.rig = rig;
    this.film = film;
    this.eye = eye;
    this.erzähler = new Erzähler(FOLGEN, shown, {
      art: (chapter, state) => this.set({ kind: 'folge', chapter, state }),
      kapitel: (chapter, lead) => this.emit({ kind: 'kapitel', chapter, lead }),
      text: (text) => this.emit({ kind: 'vorlesen', text }),
      gesehen: (chapter) => this.emit({ kind: 'kapitel-gesehen', chapter }),
      ende: (bleibt) => this.heim(bleibt),
    }, ton);
    this.picker = new Picker(shown, rig, port, trees, tiefe);
    rig.onInput = () => this.touched();
    rig.onStage = (stage) => this.emit({ kind: 'stufe', stage });
    this.resize();
    this.gestures(true);
    this.steer();
  }

  private get w(): World {
    return this.shown.world;
  }
  /** Auswahl und Begleitung hängen an Figuren und Zügen der alten Welt. */
  private arrived(): void {
    if (this.seen === this.w) return;
    this.seen = this.w;
    this.rig.forget();
    this.lit = null;
    this.select(null);
    if (this.follows()) this.set({ kind: 'frei' });
  }

  /* ------------------------------------------------------------ Meldungen */
  on(l: (e: ViewEvent) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  private emit(e: ViewEvent): void {
    for (const l of [...this.listeners]) l(e);
  }
  /** Welches Motiv als Nächstes dran ist, und der Blick, bevor eines gezeigt wurde */
  private motiv = 0;
  private vorher: RigView | null = null;
  private set(m: Mode): void {
    const ride = this.führt();
    this.m = m;
    if (!this.cabin()) this.anflug = null;
    this.scan = 0;
    this.idle = 0;
    this.rast = null;
    if (ride !== this.führt()) {
      this.yaw = this.nod = 0;
      this.still = Infinity;
      this.gestures(ride);
    }
    // Der Mitfahrblick kennt keine verdeckten Ränder.
    if (this.cabin()) this.rig.cam.clearViewOffset();
    this.emit({ kind: 'art', mode: m });
  }
  /** Wo man gerade sitzt; auch beim Fotografieren während der Fahrt */
  private cabin(): VehicleId | PlaceId | null {
    const m = this.m.kind === 'foto' ? this.before : this.m;
    return m.kind === 'mitfahren' ? m.on : null;
  }
  /** Führt gerade jemand anders die Kamera: Lokführer oder Erzähler? Dann drehen Zeiger nur den Kopf. */
  private führt(): boolean {
    return this.m.kind === 'folge' || !!this.cabin();
  }
  /**
   * Zurück aus der Filmwelt. In der Fabrik und hoch über dem Tisch bleibt der Blick, wie er war.
   * Sonst steht man vor dem Ort, an dem der Film gerade war, so wie man ihn auch auf Reisen sieht. Figuren und Licht des Films gibt es hier nicht: So dicht am Boden oder an einer Hauswand sähe man oft nur eine leere Fläche.
   */
  private heim(bleibt: boolean): void {
    this.veil = 1;
    this.arrived();
    const c = this.rig.cam.position.clone(), l = this.look.clone(), überblick = c.y > 20 && c.distanceTo(l) > 60, ort = this.amNächsten(l);
    if (bleibt && ort && !überblick && !this.rig.drinnen(l)) this.stehe(ort);
    else if (bleibt) this.rig.adopt(c, l);
    this.set({ kind: 'frei' });
  }
  private select(ref: Ref | null): void {
    if (this.sel === ref) return;
    this.sel = ref;
    this.looked = 0;
    this.emit({ kind: 'gewählt', ref, also: ref ? this.beside(ref) : [] });
  }
  /** Wer im Bild so dicht daneben steht, dass man ihn gemeint haben könnte */
  private beside(ref: Ref): Ref[] {
    const at = this.onScreen(ref);
    if (!at || at.edge) return [];
    return this.port.people().filter((id) => {
      const p = id !== ref && this.port.body(id)!.it.visible ? this.onScreen(id) : null;
      return p && !p.edge && Math.hypot(p.x - at.x, p.y - at.y) < 44;
    }).slice(0, 3);
  }

  /* -------------------------------------------------------------- Eingabe */
  private gestures(on: boolean): void {
    this.off?.();
    this.off = on ? listen(this.el, this.rig, (x, y) => this.tap(x, y)) : null;
  }
  /** Beim Mitfahren drehen Zeiger und Pfeiltasten nur den Kopf. */
  private steer(): void {
    const turn = (by: number, tilt = 0) => {
      if (this.unterwegs()) return;
      const { side, up, down } = this.cab.look ?? { side: 2, up: 0, down: 0 };
      this.still = 0;
      this.yaw = Math.max(-side, Math.min(side, this.yaw + by));
      this.nod = Math.max(-down, Math.min(up, this.nod + tilt));
    };
    // Ein kurzes, verwackeltes Tippen eines Kindes ist kein Ziehen. Bis dahin steht der Kopf still.
    let x: number | null = null, from = 0, y = 0, fromY = 0, weit = 0, seit = 0;
    this.el.addEventListener('pointerdown', (e) => {
      if (!this.führt()) return;
      from = x = e.clientX;
      fromY = y = e.clientY;
      weit = 0;
      seit = e.timeStamp;
      this.el.setPointerCapture(e.pointerId);
    });
    this.el.addEventListener('pointermove', (e) => {
      if (!this.führt() || x === null || !e.buttons) return;
      weit = Math.max(weit, Math.hypot(e.clientX - from, e.clientY - fromY));
      if (this.cab.tipp && this.m.kind === 'mitfahren' && weit < (e.pointerType === 'mouse' ? 6 : 18)) return void ([x, y] = [e.clientX, e.clientY]);
      if (this.m.kind === 'folge') this.erzähler.umsehen((e.clientX - x) * 0.002, (e.clientY - y) * 0.002);
      else turn((x - e.clientX) * 0.004, (y - e.clientY) * 0.003);
      x = e.clientX;
      y = e.clientY;
    });
    this.el.addEventListener('pointerup', (e) => {
      if (this.cabin() && this.m.kind === 'foto' && x !== null && Math.abs(e.clientX - from) < 7) this.focusAt(e.clientX, e.clientY);
      if (this.m.kind === 'mitfahren' && x !== null && (weit < (e.pointerType === 'mouse' ? 6 : 18) || (weit < 40 && e.timeStamp - seit < 300))) this.tippe(from, fromY);
      if (this.m.kind === 'folge' && x !== null && Math.hypot(e.clientX - from, e.clientY - fromY) < 9) this.grüße(e.clientX, e.clientY);
      x = null;
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.repeat && this.m.kind === 'mitfahren' && (this.cab.tipp || this.anflug) && (e.target === document.body || e.target === this.el)) return this.touch();
      const k = ({ ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] } as Record<string, [number, number]>)[e.key];
      if (k === undefined || this.m.kind !== 'mitfahren' || (e.target as Element).matches?.('input, textarea, select')) return;
      e.preventDefault();
      turn(...k);
    });
  }
  /** Fliegt die Kamera gerade erst hin, oder fährt der Platz von selbst in die freie Kamera über? */
  private unterwegs(): boolean {
    return !!this.anflug || (!!this.cab.frei && !this.cab.tipp);
  }
  private strahl(x: number, y: number): Strahl {
    const { cam } = this.rig, von = cam.position, hin = new THREE.Vector3((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(cam).sub(von).normalize();
    return { von: von.toArray(), hin: hin.toArray() };
  }
  /** Auf einem Platz entscheidet der Platz, was ein Tipp bewirkt. */
  private tippe(x: number, y: number): void {
    // Wer nicht warten mag, ist mit einem Tipp da.
    if (this.anflug) return this.einsteigen();
    const answer = this.cab.tipp?.(this.strahl(x, y));
    if (!answer) return;
    if (answer.ok) [this.getan, this.pause] = [this.cab.rat ?? null, 0];
    this.emit({ kind: 'antwort', thing: null, answer });
  }
  /** Das Ding, zu dem jemand von der Tafel kam und auf das der Rat zeigt, bis es geantwortet hat */
  private besuch: ThingId | null = null;
  /** Die Stelle, auf die der Finger dabei zeigt, wie lange sie noch gilt, und ob das Ding nach der Landung von selbst antwortet */
  private finger: Spot | null = null;
  private gilt = 0;
  private gleich = false;
  /** Zuletzt befolgter Rat dieses Platzes, und wie lange das her ist */
  private getan: string | null = null;
  private pause = 0;
  private zeigt(): { x: number; y: number } | null {
    const { ziel } = this.cab;
    if (!ziel) return null;
    const v = new THREE.Vector3(ziel.x, ziel.y, ziel.z).project(this.rig.cam);
    return v.z < 1 && Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.96 ? { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight } : null;
  }
  /** Bildpunkt, an dem ein Tipp das besuchte Ding trifft. Unter Leisten und Karten zeigt der Finger auf nichts. */
  private zielt(): { x: number; y: number } | null {
    if (this.gilt <= 0 && this.besuch) {
      this.gilt = ZIELT;
      this.finger = this.picker.treffer(this.besuch, matchMedia('(pointer: coarse)').matches);
    }
    const p = this.finger && this.picker.punkt(this.finger), { top, right, bottom, left } = this.rand;
    return p && !p.edge && p.x > left && p.x < innerWidth - right && p.y > top && p.y < innerHeight - bottom ? { x: p.x, y: p.y } : null;
  }
  hint(): ReturnType<ViewPort['hint']> {
    if (this.besuch) {
      const was = this.port.atlas.things.find((q) => q.id === this.besuch);
      return was && this.m.kind === 'frei' && !this.rig.flying && !this.gleich && !this.port.fort(was.id) ? { text: was.verb, due: true, at: this.zielt() } : null;
    }
    const { tipp, rat } = this.cab;
    if (this.m.kind !== 'mitfahren' || !tipp || !rat || this.tunnel > 0.4) return null;
    if (this.cab.taste) return { text: rat, due: true, at: null, taste: true };
    return { text: rat, due: this.getan !== rat || this.pause > WIEDER, at: this.zeigt() };
  }
  touch(): void {
    if (this.besuch && this.m.kind === 'frei') {
      const was = this.besuch, da = this.blick(was), { x, z, dist } = this.rig.shown;
      if (!da || (this.zielt() && dist < da.dist * 1.5 && Math.hypot(x - da.x, z - da.z) < this.rig.height / 3)) return this.activate(was);
      this.besuche(was);
      this.gleich = true;
      return;
    }
    if (this.m.kind !== 'mitfahren') return;
    if (this.cab.taste) return this.emit({ kind: 'antwort', thing: null, answer: this.cab.taste() });
    // Wer den Kopf dreht, meint die Mitte seines Blicks.
    const p = (Math.abs(this.yaw) + Math.abs(this.nod) < 0.12 && this.zeigt()) || { x: innerWidth / 2, y: innerHeight / 2 };
    this.tippe(p.x, p.y);
  }
  /** In der Folge heißt ein Tipp auf jemanden nur: Er winkt zurück. Auswahl, Kamera und Ablauf bleiben. Im Halt steht auch er. */
  private grüße(x: number, y: number): void {
    if (this.erzähler.steht) return;
    const { target } = this.picker.pick(x, y, matchMedia('(pointer: coarse)').matches, true), b = target.startsWith('person:') ? this.port.body(target as PersonId) : null;
    if (b?.kind === 'mensch') this.w.people.winkt(b.it);
  }
  private touched(): void {
    this.schau = null;
    this.gleich = false;
    this.idle = 0;
    this.rast = null;
    if (this.m.kind === 'film') this.free();
  }
  /** Jemand tippt in die Welt. Das hält den Rundgang nur auf: Er wartet, bis es wieder ruhig ist, und jeder weitere Tipp verlängert das. Wo er nicht von selbst weiterflöge, wartet er nicht, er ist aus. */
  private tippt(): void {
    this.idle = 0;
    const war = this.m.kind === 'film';
    if (war) this.free();
    if (this.rast || (war && this.vonSelbst)) this.rast = { t: 0, ab: KURZ };
  }
  /** Darf der Rundgang gerade ohne Zutun losfliegen? */
  private get vonSelbst(): boolean {
    return !this.held && this.prefs.autoFilm && !this.calm;
  }
  /** Den Tisch in die Hand nehmen: Die Kamera bleibt, wo Film oder Lokführer sie gelassen haben. */
  private free(): void {
    this.adopt();
    if (this.m.kind !== 'frei') this.set({ kind: 'frei' });
  }
  /** Im Flug bleibt sie nach einem Tipp dort stehen, wo sie gerade ist: Da zieht das Bild vorbei, und niemand zielt auf etwas Kleines. */
  private adopt(): void {
    if (this.m.kind !== 'film') return;
    const c = this.rig.cam.position;
    this.rig.adopt(c.clone(), c.clone().addScaledVector(this.look.clone().sub(c).normalize(), Math.min(200, c.distanceTo(this.look))), !this.film.flying);
  }
  private tap(x: number, y: number): void {
    if (this.m.kind === 'foto') return this.focusAt(x, y);
    this.tippt();
    if (this.m.kind === 'frei' && this.hinein(x, y)) return;
    const hit = this.picker.pick(x, y, matchMedia('(pointer: coarse)').matches);
    // Während des Feuerwerks zündet ein Tipp ins Leere eine eigene Rakete.
    if (hit.target === 'boden' && eigene(this.w, this.strahl(x, y))) return;
    this.act(hit);
  }
  /** Schwebt die freie Kamera schon über einem winzigen Ort, gilt ein Tipp darauf gleich als Tipp von dessen Platz aus. Von hier geht es ohne Schleier weiter. */
  private hinein(x: number, y: number): boolean {
    const { cam, shown } = this.rig, ort = this.port.atlas.places.find((p) => p.scharf && Math.hypot(p.at.x - shown.x, p.at.z - shown.z) < 3 && cam.position.y < p.at.y + 12), source = ort && places[ort.id]?.();
    if (!source) return false;
    const eye = {} as Eye, von = { p: cam.position.clone(), q: cam.quaternion.clone(), t: this.w.time };
    source(this.w, eye);
    const answer = eye.tipp?.(this.strahl(x, y));
    if (!answer?.ok) return false;
    this.mitfahren({ kind: 'mitfahren', on: ort.id, who: null }, false);
    Object.assign(this, { source, von, veil: 0 });
    this.emit({ kind: 'antwort', thing: null, answer });
    return true;
  }
  activate(t: Target): void {
    this.tippt();
    const mid = (): Spot | null => this.rig.pick(innerWidth / 2, innerHeight / 2);
    this.act({ target: t, at: t === 'boden' ? mid() : t === 'baum' ? this.picker.middleTree() : t.startsWith('ort:') ? this.picker.front(t as PlaceId) : this.picker.mark(t) });
  }
  private act({ target: t, at }: Hit): void {
    if (t === 'boden' || t === 'baum') {
      // Aus der Ferne heißt ein Tipp daneben: weglegen. Aus der Nähe fliegt ein Schneeball.
      if (this.far() || !at) this.follows() || this.select(null);
      else this.emit({ kind: 'antwort', thing: null, answer: this.port.ask(t === 'baum' ? { kind: 'baum', at } : { kind: 'werfen', at, on: this.picker.ball(at) }) });
    } else if (t.startsWith('ding:')) {
      const answer = this.port.ask({ kind: 'berühren', thing: t as ThingId, ...(at && { at }) });
      if (answer.ok && t === this.besuch) this.besuche(null);
      if (this.rast) this.rast.ab = Math.max(KURZ, vorführung(this.w, t as ThingId).dauer);
      this.emit({ kind: 'antwort', thing: t, answer });
    }
    else if (t.startsWith('region:')) this.order({ kind: 'reisen', to: t });
    else if (t.startsWith('ort:')) {
      this.select(t);
      // Was keine eigene Antwort hat, bekommt wenigstens den Schneeball ab.
      if (this.port.atlas.places.some((p) => p.id === t && p.door)) this.emit({ kind: 'antwort', thing: t, answer: this.port.ask({ kind: 'klopfen', place: t as PlaceId, ...(at && { at }) }) });
      else if (at && !this.far()) this.emit({ kind: 'antwort', thing: null, answer: this.port.ask({ kind: 'werfen', at, on: this.picker.ball(at) }) });
    } else {
      this.select(t);
      if (t.startsWith('person:') || t.startsWith('fahrzeug:')) this.emit({ kind: 'antwort', thing: t, answer: this.port.ask({ kind: 'grüßen', who: t as PersonId | VehicleId }) });
    }
  }
  /** Aus der Ferne wird nichts geworfen. */
  private far(): boolean {
    return this.stage() === 'tisch' || this.stage() === 'region';
  }
  private follows(): boolean {
    return this.m.kind === 'begleiten' || this.m.kind === 'mitfahren';
  }

  /* -------------------------------------------------------------- Bitten */
  mode(): Mode {
    return this.m;
  }
  get tour(): boolean {
    return this.m.kind === 'film' || this.rast !== null;
  }
  stage(): ZoomStage {
    return this.m.kind === 'film' ? 'region' : this.rig.stage();
  }
  previous(): string | null {
    return this.rig.previous();
  }
  where(): ReturnType<ViewPort['where']> {
    const film = this.m.kind === 'film', { x, z } = film ? this.look : this.rig.shown, c = this.rig.cam.position;
    return { at: [x, z], from: [c.x, c.z], region: !film && this.stage() === 'tisch' ? null : regionId(regionAt(x, z)) };
  }
  films(region: `region:${string}`): boolean {
    return this.film.has(region.slice(7) as RegionKey);
  }
  episodes(): readonly FilmEpisode[] {
    return this.erzähler.auswahl;
  }
  order(o: Order): void {
    this.wartet = false;
    if (o.kind === 'folge') {
      this.port.stopWarp();
      if (!this.erzähler.läuft) {
        this.adopt();
        this.rig.release();
        this.select(null);
      }
      return this.erzähler.springe(o.chapter);
    }
    if (o.kind === 'folge-halt') return this.erzähler.halt(o.on);
    if (o.kind === 'folge-ende') return this.erzähler.beende(o.stay);
    // Wer irgendwohin will oder den Rundgang abstellt, übernimmt. Die Karte weglegen heißt das nicht, am Handy geht sie von selbst.
    if (o.kind !== 'abwählen') this.rast = null;
    const schaute = this.schau;
    this.schau = null;
    this.besuche(null);
    // Im Film gilt sonst nichts: Erst geht es zurück in die eigene Welt.
    if (this.erzähler.läuft) return;
    switch (o.kind) {
      case 'film':
        this.port.stopWarp();
        const voraus = this.rig.voraus;
        this.rig.release();
        // Hinter dem Startbild stand er schon. Von dort geht er einfach weiter.
        if (this.m.kind !== 'film' || o.region) this.roll(o.region?.slice(7) as RegionKey | undefined, voraus);
        return;
      case 'weiter':
        if (this.m.kind === 'frei' || this.m.kind === 'begleiten') {
          const blende = this.rig.voraus;
          this.order({ kind: 'film' });
          // Hinter einer Blende ist schon der nächste Ort.
          if (blende) return;
        }
        if (this.m.kind === 'film') this.film.weiter(this.w);
        return;
      case 'frei':
        this.rig.release();
        if (this.cabin()) return this.leave(true);
        this.free();
        return;
      case 'abwählen':
        if (this.follows()) {
          this.rig.release();
          if (this.cabin()) this.leave(true);
          else this.set({ kind: 'frei' });
        }
        this.select(null);
        return;
      case 'fotoende':
        if (this.m.kind !== 'foto') return;
        this.focal = 0;
        // Wer sich das Motiv zeigen ließ, steht danach wieder da, wo er vorher war.
        if (this.vorher) {
          this.veil = 1;
          this.rig.jump(this.vorher, true);
          this.vorher = null;
        }
        // Wer beim Begleiten fotografierte und dabei die Kamera losriss, bleibt frei.
        this.set(this.before.kind === 'begleiten' && !this.rig.following ? { kind: 'frei' } : this.before);
        return;
      case 'foto':
        if (this.anflug) this.einsteigen();
        if (this.m.kind !== 'foto') {
          this.before = this.m.kind === 'film' ? { kind: 'frei' } : this.m;
          this.adopt();
          this.focal = 0;
          this.vorher = null;
          if (o.motiv && this.before.kind === 'frei') {
            this.vorher = { ...this.rig.shown };
            this.veil = 1;
            this.rig.jump(MOTIVE[this.motiv++ % MOTIVE.length]!, true);
          }
        }
        this.set({ kind: 'foto', frozen: o.frozen, aperture: o.aperture });
        return;
      case 'begleiten':
        // „Aussteigen“ am Halt: Man steht auf dem Bahnsteig, der Zug darf ohne einen weiterfahren.
        if (this.m.kind === 'mitfahren' && this.cab.after && (o.who === this.m.who || o.who === this.m.on)) {
          this.rig.release();
          return this.leave(true);
        }
        return this.follow(o.who);
      case 'mitfahren':
        return this.mitfahren(o, !this.calm);
      case 'reisen':
        return this.travel(o.to);
      case 'besuchen':
        return this.besuche(o.was);
      case 'tür':
        return this.door(o.n);
      case 'überraschung':
        return this.zeige(o.was, schaute);
      case 'zurück':
        if (this.cabin()?.startsWith('ort:')) return this.leave(true);
        this.adopt();
        if (this.rig.back(this.calm)) this.arrive();
        return;
    }
  }
  /** Setzt auf einen Platz. Mit `flug` fliegt die Kamera erst sichtbar hin, wie über die Karte: So weiß man, wo auf dem Tisch man spielt. */
  private mitfahren(o: Extract<Order, { kind: 'mitfahren' }>, flug: boolean): void {
    const saß = this.cabin(), { rig } = this, ort = o.on.startsWith('ort:');
    if (ort ? !places[o.on as PlaceId] : !this.port.vehicle(o.on as VehicleId)?.rideable) return;
    this.adopt();
    this.besuche(null);
    this.leere();
    delete this.cab.after;
    this.source = null;
    if (ort) {
      rig.release();
      flug &&= this.fliegeZu(o);
    } else {
      const s = this.subject(o.on as VehicleId)!, da = rig.following?.key === s.key;
      // Die Kamera bleibt derweil am Zug, dann steht man beim Aussteigen daneben.
      if (!da) rig.follow(s, 30, this.name(o.on), this.calm);
      flug &&= !da || (!!this.anflug && rig.flying);
    }
    this.select(o.who ?? o.train ?? o.on);
    this.getan = this.von = null;
    this.anflug = flug ? { on: o.on, zu: 0 } : null;
    // Von einem Platz zum nächsten beginnt der Flug dort, wo die freie Kamera wartet: Dieser Schnitt liegt hinter dem Schleier.
    if (saß) this.veil = 1;
    this.set({ ...o });
    if (!flug) this.einsteigen();
  }
  /** Schickt die freie Kamera dorthin, wo das Spiel stattfindet. false: Sie ist schon da, oder das Spiel sucht sich seinen Ort erst selbst. */
  private fliegeZu({ on, train }: Extract<Order, { kind: 'mitfahren' }>): boolean {
    const { rig } = this, orte = this.port.atlas.places, ort = orte.find((p) => p.id === on) ?? orte.find((p) => p.id === train);
    const zaun = on.startsWith('ort:gleis-') ? ausguck(this.w, Number(on.slice(10))) : null;
    const to = ort ? this.ansicht(ort) : zaun && { ...zaun, pitch: 0.42, dist: rig.distFor(22) };
    if (to) {
      const { x, z, dist } = rig.shown;
      if (Math.hypot(to.x - x, to.z - z) < 5 && dist < to.dist * 1.4) return false;
      if (ort) this.hin(ort, false);
      else rig.travel(to, this.name(train ?? on), false);
      return true;
    }
    const s = train?.startsWith('fahrzeug:') ? this.subject(train as VehicleId) : null;
    if (s) rig.follow(s, 30, this.name(train!), false);
    return !!s;
  }
  /** Jetzt sitzt man. Erst hier beginnt der Platz zu laufen, vorher verginge seine Zeit ungesehen. */
  private einsteigen(): void {
    const on = this.cabin();
    if (this.anflug) this.rig.lande();
    this.anflug = null;
    if (on?.startsWith('ort:')) {
      this.rig.release();
      this.source = places[on as PlaceId]!();
    }
    this.veil = 1;
    this.yaw = this.nod = this.pause = 0;
  }
  /** Von selbst übernimmt der Film nur, wo es etwas zu filmen gibt. Sonst risse er den Blick in eine andere Gegend. */
  private filmable(): boolean {
    return this.stage() === 'tisch' || this.film.has(regionAt(this.rig.shown.x, this.rig.shown.z));
  }
  /** Die Kamera hebt dort ab, wo sie gerade steht. Von einem Platz im Zug oder im Haus aus und auf dem Gleis vor einem Zug (`voraus`) geht das nicht, dann beginnt der Rundgang aus dem Dunkel. */
  private roll(region?: RegionKey, voraus = false): void {
    this.besuche(null);
    // Der Rundgang führt fort von dem, was ausgewählt war.
    this.select(null);
    if (this.cabin() || voraus) this.film.cut(this.w, { region });
    else this.film.heb(this.rig.cam, this.look, region);
    this.filmt();
  }
  private filmt(): void {
    this.told = '';
    this.set({ kind: 'film' });
  }
  /** Nach einem Rücksprung: Wem folgt die Kamera jetzt? */
  private arrive(): void {
    const s = this.rig.following, who = s && this.owner(s.key);
    this.select(who);
    this.set(who ? { kind: 'begleiten', who } : { kind: 'frei' });
  }
  private name(r: Ref): string {
    return this.port.person(r as PersonId)?.name ?? this.port.vehicle(r as VehicleId)?.name ?? [...this.port.atlas.places, ...this.port.atlas.things, ...this.port.atlas.regions].find((q) => q.id === r)?.name ?? 'voriger Blick';
  }
  private owner(key: string): PersonId | VehicleId | null {
    const [kind, n] = key.split(':') as [string, string];
    if (kind === 'zug' || kind === 'auto') return `fahrzeug:${kind}-${n}`;
    if (kind === 'geschenk' || kind === 'ballon') return `fahrzeug:${kind}`;
    if (kind === 'ring') return this.w.ring.trains[Number(n)]!.v.id as VehicleId;
    return this.port.people().find((id) => { const b = this.port.body(id)!; return (b.kind === 'mensch' ? 'figur' : 'wichtel') === kind && b.it.id === Number(n); }) ?? null;
  }
  private subject(who: PersonId | VehicleId): Subject | null {
    if (who.startsWith('fahrzeug:')) {
      const [kind, n] = bodyKey(this.w, who).split(':') as ['zug' | 'ring' | 'auto' | 'geschenk' | 'ballon', string];
      return this.port.vehicle(who as VehicleId) ? { zug: train, ring: ringTrain, auto: car, geschenk: gift, ballon: balloon }[kind](this.w, Number(n)) : null;
    }
    const b = this.port.body(who as PersonId);
    if (!b) return null;
    if (b.kind === 'wichtel') return elf(b.it);
    const p = b.it, own = person(p);
    // Wer einsteigt oder heimgeht, ist nicht weg: Die Kamera bleibt am Zug oder vor der Tür.
    return { ...own, at: (t, out) => {
      if (p.visible) return own.at(t, out);
      const c = this.port.carrier(p), s = c ? this.subject(c) : null;
      if (s) return s.at(t, out);
      const at = this.port.spot(who);
      if (at) Object.assign(out, at);
      return !!at;
    }, gleis: () => {
      const c = p.visible ? null : this.port.carrier(p);
      return (c && this.subject(c)?.gleis?.()) ?? null;
    } };
  }
  private follow(who: PersonId | VehicleId): void {
    const s = this.subject(who);
    if (!s) return;
    this.adopt();
    this.select(who);
    this.rig.follow(s, s.key.startsWith('wichtel') ? 9 : s.key.startsWith('zug') || s.key.startsWith('ring') ? 30 : s.key.startsWith('auto') ? 20 : 15, this.name(who), this.calm);
    this.set({ kind: 'begleiten', who });
  }
  private travel(to: Ref | 'tisch'): void {
    const b = to.startsWith('person:') ? this.port.body(to as PersonId) : null, ride = to.startsWith('fahrzeug:') ? to : b?.kind === 'mensch' ? this.port.carrier(b.it) : null;
    // Was fährt, wäre bei der Ankunft schon weg. Wer selbst in diesem Zug sitzt, bleibt sitzen.
    if (ride && ride === this.cabin()) return this.select(to as Ref);
    if (ride) return this.follow(to as PersonId | VehicleId);
    const region = this.port.atlas.regions.find((r) => r.id === (to.startsWith('ort:') ? this.port.atlas.places.find((p) => p.id === to)?.region : to)), [hx, hz] = this.rig.set.sight.terrain.half;
    // So weit das Gelände der Kamera reicht, so weit reist man; das wächst mit dem Tisch von selbst mit.
    if (region && (Math.abs(region.at.x) > hx || Math.abs(region.at.z) > hz)) {
      const bare = raw.has(region.id as RegionId);
      this.emit({ kind: 'antwort', thing: null, answer: { ok: false, text: bare ? `${region.name}: Hier liegt noch die rohe Platte. Gebaut wird später.` : `${region.name}: Die Gleise dorthin sind noch nicht angeschlossen.` } });
      return;
    }
    const place = this.port.atlas.places.find((p) => p.id === to), at = to === 'tisch' ? { x: 0, y: 2, z: 4 } : this.port.spot(to);
    if (!at) return;
    this.adopt();
    const heim = this.port.geschenkDaheim();
    if (heim?.place === to) return this.vorDieTür(heim);
    const f = to.startsWith('region:') ? region?.framing : undefined, dist = to === 'tisch' ? Infinity : this.rig.distFor(f?.height ?? 14);
    if (place) this.hin(place);
    else this.rig.travel({ x: at.x, z: at.z, ...(f || to === 'tisch' ? {} : { y: at.y }), ...(f ? { yaw: f.yaw, pitch: f.pitch } : to === 'tisch' ? { yaw: 0, pitch: 0.6 } : {}), dist }, to === 'tisch' ? 'Der ganze Tisch' : this.name(to), this.calm);
    this.set({ kind: 'frei' });
    if (to !== 'tisch' && !to.startsWith('region:')) this.select(to);
  }
  /** Der Blick auf ein Ding kommt von dem Ort, zu dem es gehört. Hochkant aus so viel Abstand, dass seine ganze Breite hineinpasst. */
  private blick(was: ThingId) {
    const { places, things } = this.port.atlas, ding = things.find((q) => q.id === was), f = places.find((p) => p.id === ding?.place)?.framing;
    if (!ding || !f) return null;
    const { at, height, width, pitch } = { width: 0, pitch: f.pitch, at: ding.at, height: Math.min(f.height, NAH), ...ding.blick };
    return { ...at, yaw: f.yaw, pitch, dist: this.rig.distFor(Math.max(height, width / this.rig.cam.aspect)) };
  }
  /** Ausgewählt wird nichts: Eine Fahrkarte läge vor dem, worauf der Rat zeigt. null: Der Besuch ist vorbei. */
  private besuche(was: ThingId | null): void {
    this.besuch = this.finger = null;
    this.gilt = 0;
    this.gleich = false;
    const to = was && this.blick(was);
    if (!to) return;
    this.adopt();
    // Ein eigener Blick meint auch seine Höhe, sonst läge die Bildmitte am Boden.
    this.rig.travel(to, this.name(was), this.calm, this.port.atlas.things.some((q) => q.id === was && q.blick));
    this.set({ kind: 'frei' });
    this.select(null);
    this.besuch = was;
  }
  /** Der nächste Ort auf dem Tisch; was daneben liegt, zeigt nachts nur den Zimmerboden. Ein gewöhnliches Haus zählt nur, wenn man davorsteht, eine Nahaufnahme wie der Modellbauklub unterm Dach gar nicht. */
  private amNächsten(l: THREE.Vector3): Place | null {
    const [hx, hz] = this.rig.set.sight.terrain.half;
    let ort: Place | null = null, nah = Infinity;
    for (const p of this.port.atlas.places) {
      const d = Math.hypot(p.at.x - l.x, p.at.z - l.z);
      if (d < nah && (p.rank < 3 || d < 9) && p.framing.height > 10 && Math.abs(p.at.x) < hx && Math.abs(p.at.z) < hz) [ort, nah] = [p, d];
    }
    return ort;
  }
  /** Der Blick auf einen Ort: seine Hauptsache ganz im freien Bild. Wo der Ort sie nicht nennt, zielt die Kamera auf ihn selbst, hochkant aus mehr Abstand. */
  private ansicht({ at, framing: f, umriss: u }: Pick<Place, 'at' | 'framing' | 'umriss'>): RigView {
    const { rig } = this, { cam, set } = rig, fov = winkel(cam.aspect);
    if (!u) return { ...at, yaw: f.yaw, pitch: f.pitch, dist: rig.distFor(f.height * hochkant(cam.aspect)) };
    // Züge und Autos sind gleich vorbei.
    set.sight.movers(set.movers(0).filter((s) => !s.of));
    return ankunft(set.sight, u, f, abstand(f.height, rig.cam.aspect), rig.linse(fov));
  }
  /** Fliegt vor einen Ort. */
  private hin(ort: Pick<Place, 'id' | 'at' | 'framing' | 'umriss'>, calm = this.calm): void {
    const { rig } = this, v = this.ansicht(ort), { umriss: u, framing: f } = ort;
    if (!u) return rig.travel(v, this.name(ort.id), calm);
    const fov = winkel(rig.cam.aspect);
    rig.fliege(v, this.name(ort.id), calm, 0, () => zeigt(u, v, abstand(f.height, rig.cam.aspect), rig.linse(fov)));
  }
  /** Ohne Flug dort stehen. Wer das ruft, hat das Bild gerade verdeckt. */
  private stehe(ort: Place): void {
    this.hin(ort, true);
    this.rig.lande();
  }
  /** Nah an die Haustür, vor der das eigene Geschenk steht */
  private vorDieTür({ place, at, framing }: NonNullable<ReturnType<SimPort['geschenkDaheim']>>): void {
    this.hin({ id: place, at, framing, umriss: { x: at.x, z: at.z, ry: framing.yaw, w: 1.6, d: 0.4, y0: at.y - 1.3, y1: at.y + 0.7 } });
    this.set({ kind: 'frei' });
    this.select(place);
  }
  /** Welche Überraschung die Kamera gerade zeigt, bis sie vorbei ist oder jemand selbst schaut */
  private schau: { readonly ü: Überraschung; t: number; v: RigView; /** Freie Richtung, zu der sich die Kamera dreht, und wann sie zuletzt gesucht wurde */ soll?: number; gesucht?: number; /** Bei wem sie gerade ist */ bei?: { readonly wer: object; ist: Richtung; soll: Richtung; gesucht: number; /** Wie viel die letzte Suche fand, und wann sie war */ fand: number; fandUm: number; /** Wann zuletzt genug zu sehen war */ sah: number; /** Wann sie zuletzt den Platz wechselte */ seit: number } } | null = null;
  /** Deren Schlusssatz in diesem Lauf schon zu hören war */
  private readonly beschlossen = new Set<BoardPicture>();
  /** Startet sie oder, wenn sie schon läuft, zeigt sie nur. `schaute`: was die Kamera bis eben zeigte */
  private zeige(was: BoardPicture, schaute: Session['schau']): void {
    const { w, rig } = this, ü = LISTE.find((q) => q.bild === was);
    if (!ü) return;
    const neu = !ü.läuft(w), h = neu ? wann(w, ü, this.port.uhr) : this.port.uhr;
    if (typeof h !== 'number') {
      // Dorthin, wo man sieht, woran es liegt. Danach der Grund, damit er stehen bleibt.
      if (h.hin.kind === 'überraschung') this.zeige(h.hin.was, schaute);
      else this.order(h.hin);
      return this.sagt(false, h.why);
    }
    this.adopt();
    if (this.cabin()) this.leave(true);
    if (neu) {
      if (h !== this.port.uhr) this.stelle(h);
      if (!ü.los(w)) return this.sagt(false, 'Das geht gerade nicht. Probier es gleich noch einmal.');
      w.events.takt?.selbstGestartet(ü.läuft);
      this.beschlossen.delete(was);
    }
    this.select(null);
    if (this.m.kind !== 'frei') this.set({ kind: 'frei' });
    if (schaute?.ü === ü) {
      this.schau = schaute;
      ü.weiter?.los(w, rig.cam.aspect < 0.8, this.sicht);
      return;
    }
    const hoch = rig.cam.aspect < 0.8, v = (this.calm && ü.ruhig?.(w, hoch)) || ü.blick(w, 0, hoch);
    this.schau = { ü, t: 0, v };
    // Von einer zur nächsten: „Zurück“ führt weiter dorthin, wo man vor der ersten war.
    const flug = rig.fliege(v, schaute ? null : ü.name, this.calm);
    if (neu) ü.wartet?.(w, flug);
    this.sagt(true, ü.satz);
  }
  private sagt(ok: boolean, text: string): void {
    this.emit({ kind: 'antwort', thing: null, answer: ok ? { ok, when: 'sofort', text } : { ok, text } });
  }
  /** Vom Tag in den Abend sieht man es dunkel werden, während die Kamera fliegt. Sonst springt die Uhr: Kein ganzer Tag soll vorbeirauschen. */
  private stelle(hour: number): void {
    if (!this.calm && this.w.hour > 7 && hour > 15 && hour > this.w.hour) this.port.warpTo(hour, () => {});
    else this.port.ask({ kind: 'stunde', hour });
  }
  /** Geht mit. Springt der Blick, fliegt die Kamera hinüber. In ruhiger Darstellung steht sie still und wechselt nur hinter dem Schleier den Platz. */
  private schauZu(dt: number): void {
    const s = this.schau, { rig } = this;
    if (!s) return;
    s.t += dt;
    if (this.m.kind !== 'frei' || !s.ü.läuft(this.w)) return void (this.schau = null);
    this.idle = 0;
    if (!rig.flying && !this.beschlossen.has(s.ü.bild) && s.ü.schluss?.wann(this.w)) {
      this.beschlossen.add(s.ü.bild);
      this.sagt(true, s.ü.schluss.satz);
    }
    const hoch = rig.cam.aspect < 0.8, b: ReturnType<Überraschung['blick']> = (this.calm && s.ü.ruhig?.(this.w, hoch)) || s.ü.blick(this.w, s.t, hoch, this.sicht), wer = s.bei?.wer;
    if (!b.motiv) s.bei = undefined;
    const v = b.motiv ? this.rahmt(s, b.motiv, dt) : this.freier(s, b, dt), dreh = Math.abs(v.pitch - s.v.pitch) + Math.abs(Math.sin((v.yaw - s.v.yaw) / 2)) * 2;
    const weit = Math.hypot(v.x - s.v.x, v.z - s.v.z) + Math.abs(v.dist - s.v.dist) + dreh * v.dist * 0.5;
    // Auch wer sich auf der Stelle umsieht, fliegt im Bogen: Gleitet der Blick, dreht er sich je Bild viel weniger.
    if (s.bei?.wer !== wer || weit > (this.calm ? v.dist * 0.45 : 12) || (!this.calm && dreh > REISST)) {
      rig.fliege(v, null, this.calm, b.motiv && HINÜBER);
      if (s.bei) s.bei.seit = s.t;
    }
    // Auch wer stehen bleibt, hält die Höhe: Sonst sänke der Blick zum Boden, und der Himmel wäre aus dem Bild.
    else if (this.calm) return rig.flying ? undefined : rig.bleibe(s.v, s.v, dt);
    else if (rig.flying) rig.lenke(v);
    else rig.bleibe(v, s.v, dt);
    s.v = v;
  }
  /** Dreht den Blick dorthin, wo nichts vor dem Ziel steht, auch nicht dort, wo es gleich sein wird. Bleibt, solange es so gut geht. */
  private freier(s: NonNullable<Session['schau']>, v: RigView, dt: number): RigView {
    if (!s.ü.sucht) return v;
    const { sight } = this.rig.set, { yaw } = s.v, jetzt = s.soll ?? yaw;
    if (s.gesucht === undefined || s.t - s.gesucht > 0.4) {
      const k = s.gesucht === undefined ? 0 : 2.5 / Math.max(0.1, s.t - s.gesucht), l = this.suchte, voraus = l && k ? { x: clamp((v.x - l.x) * k, -4, 4), z: clamp((v.z - l.z) * k, -4, 4) } : { x: 0, z: 0 };
      this.suchte = { x: v.x, z: v.z };
      s.gesucht = s.t;
      const frei = (y: number): number => {
        let n = 0;
        for (const w of [0, 0.5, 1]) for (const u of [-0.7, 0, 0.7]) {
          const x = v.x + voraus.x * w, z = v.z + voraus.z * w, r = Math.cos(v.pitch) * v.dist;
          if (sight.first(x + Math.sin(y) * r, v.y + Math.sin(v.pitch) * v.dist, z + Math.cos(y) * r, x + Math.cos(y) * u, v.y, z - Math.sin(y) * u) >= 1) n++;
        }
        return n / 9;
      };
      if (frei(jetzt) < 0.75) {
        // Ein weiter Schwenk muss sich lohnen.
        let best = -Infinity;
        for (let i = 0; i < 16; i++) {
          const y = jetzt + (i * TAU) / 16, d = Math.abs(short(y - yaw)), n = frei(y) - d * 0.16;
          if (n > best) (best = n), (s.soll = y);
        }
      }
    }
    const rest = short((s.soll ?? yaw) - yaw);
    return { ...v, yaw: yaw + (this.calm ? rest : clamp(rest * 1.3, -0.75, 0.75) * dt) };
  }
  /** Bildwinkel unterwegs zu `offen` oder zurück, sonst 0 */
  private weite = 0;
  /** Wer die Kamera losreißt, behält sein Bild: Sie rückt im selben Maß zurück, wie der Winkel enger wird. */
  private weitet(base: number, dt: number): void {
    const bei = !!this.schau?.bei && !this.calm, alt = this.weite || base;
    if (this.calm || !(bei || this.weite)) return void (this.weite = 0);
    const neu = damp(alt, this.offen, 3, dt);
    this.weite = !bei && Math.abs(neu - base) < 0.1 ? 0 : neu;
    if (this.m.kind === 'frei' && !this.schau && !this.rig.flying && !this.cabin()) this.rig.rückt(Math.tan((alt * Math.PI) / 360) / Math.tan((neu * Math.PI) / 360));
  }
  /** Bildwinkel der freien Kamera: weiter, solange sie bei jemandem ist. In ruhiger Darstellung bleibt er, denn auch das wäre Bewegung. */
  private get offen(): number {
    return this.schau?.bei && !this.calm ? MITTEN : winkel(innerWidth / innerHeight);
  }
  /** Wie gut die Kamera das zeigen könnte, bevor sie hinfliegt */
  private readonly sicht = (m: Motiv): number => {
    const { set } = this.rig;
    set.sight.movers([...set.movers(0), ...m.davor()]);
    return aussicht(set.sight, m, this.rig.linse(this.calm ? this.offen : MITTEN));
  };
  /** Nimmt das ganze Motiv ins Bild und geht dorthin, wo man es frei sieht. Zu jemand Neuem kommt sie gleich von der schönsten Seite. */
  private rahmt(s: NonNullable<Session['schau']>, m: Motiv, dt: number): RigView {
    // Beim ersten Mal ist der Bildwinkel noch der alte, gesucht wird schon für den, mit dem sie ankommt.
    const { set, cam } = this.rig, linse = this.rig.linse(this.calm ? this.offen : MITTEN), neu = s.bei?.wer !== m.wer;
    if (neu || s.t - s.bei!.gesucht > 0.4) {
      set.sight.movers([...set.movers(0), ...m.davor(neu ? cam.position : undefined)]);
      if (neu) {
        const ist = schönste(set.sight, m, linse, null);
        s.bei = { wer: m.wer, ist, soll: ist, gesucht: s.t, fand: 1, fandUm: s.t, sah: s.t, seit: s.t };
      } else {
        const b = s.bei!, frei = (r: Richtung): number => sichtbar(set.sight, m, fasst(m.bald, r, linse), linse);
        // Was gerade nirgends besser geht, sucht sie nicht gleich wieder: Das kostet viel, und das Bild käme nicht zur Ruhe.
        // Wer nur eben vorbeiläuft, vertreibt sie nicht.
        if (frei(b.soll) >= (s.t - b.fandUm > SUCHT ? GENUG : Math.min(GENUG, b.fand - 0.1))) b.sah = s.t;
        else if (s.t - b.sah > VORBEI) {
          b.soll = schönste(set.sight, m, linse, b.ist);
          // Führt kein Schwenk hin, etwa weil ein Haus im Weg steht, fliegt sie hinüber.
          if (frei(b.soll) < 0.6 && s.t - b.seit > 6) {
            const r = schönste(set.sight, m, linse, null);
            if (frei(r) >= GENUG) b.ist = b.soll = r;
          }
          b.fand = frei(b.soll);
          b.fandUm = s.t;
        }
      }
      s.bei!.gesucht = s.t;
    }
    const b = s.bei!;
    if (!this.calm) b.ist = wendet(b.ist, b.soll, dt);
    // Ruhig läuft sie nicht mit. Wer aus dem Bild rennt, bekommt höchstens alle paar Sekunden ein neues.
    else if (!neu && s.t - b.seit < 6) return s.v;
    else b.ist = b.soll;
    return fasst(this.calm ? m.bald : m.rand, b.ist, linse);
  }
  private suchte: { readonly x: number; readonly z: number } | null = null;
  private door(n: number): void {
    const d = DOORS[n - 1];
    if (!d) return;
    this.adopt();
    this.rig.release();
    this.select(null);
    if (this.m.kind !== 'frei') this.set({ kind: 'frei' });
    const view = (min = 0) => {
      const [x, z, yaw, pitch, dist] = d.view!;
      this.rig.travel({ x, z, yaw, pitch, dist: Math.max(dist, min) }, d.title, this.calm);
    };
    const go = () => {
      if (d.weather) {
        this.w.weather.set(d.weather, 100);
        if (d.weather === 'klar') this.w.weather.cloud = Math.min(this.w.weather.cloud, 0.2);
        this.w.weather.auto = true;
      }
      if (d.grace) this.w.people.grace = true;
      if (d.event) this.w.events.trigger(d.event);
      if (d.shot) {
        this.besuche(null);
        this.film.cut(this.w, { shot: d.shot });
        this.filmt();
      }
      else if (d.view) view();
      else if (d.person) {
        const p = this.w.people.list.find((q) => q.name === d.person);
        if (p) this.follow(this.port.idOf(p));
      }
      this.idle = -40;
    };
    if (d.hour === undefined || Math.abs(d.hour - this.w.hour) < 0.3) return go();
    this.port.warpTo(d.hour, go);
    if (d.view) view(60);
  }

  /* -------------------------------------------------------------- Zeigen */
  highlight(t: Target | null): void {
    this.lit = t;
  }
  revealThings(sec: number): void {
    const found = this.picker.handles();
    this.hints.reveal(found, sec);
    if (!found.length) this.emit({ kind: 'antwort', thing: null, answer: { ok: false, text: 'Hier ist gerade kein Griff im Bild.' } });
  }
  seat(ref: Ref): Seat | null {
    return angebot(this.w, ref);
  }
  get zeigtVor(): BoardPicture | null {
    return this.schau?.ü.bild ?? (this.besuch && tafel(this.w).find(({ order: o }) => o.kind === 'besuchen' && o.was === this.besuch)?.picture) ?? null;
  }
  get zeigtWeiter(): boolean {
    return this.schau?.ü.weiter?.gibt(this.w) ?? false;
  }
  board(): readonly BoardEntry[] {
    return [...tafel(this.w), ...zumTun(this.w), ...überraschungen(this.w, this.port.uhr)];
  }
  inSight(max: number, grob?: boolean): readonly { readonly target: Target; readonly label: string }[] {
    return this.picker.inSight(max, grob);
  }
  onScreen(ref: Ref): OnScreen | null {
    return this.picker.onScreen(ref);
  }
  focusAt(x: number, y: number): void {
    const { target, at } = this.picker.pick(x, y, false);
    // Figuren stehen vor dem Boden, auf den der Zeiger trifft; Orte sind dafür zu ungenau.
    const s = target.startsWith('person:') || target.startsWith('fahrzeug:') ? at : this.rig.fleck(x, y);
    if (s) this.focal = this.rig.cam.position.distanceTo(new THREE.Vector3(s.x, s.y, s.z));
    this.emit({ kind: 'scharf', x, y });
  }
  insets(i: Insets): void {
    this.rand = i;
    this.rig.insets(i);
  }
  busy(on: boolean): void {
    this.held = on;
    this.idle = Math.min(this.idle, 0);
    this.rast = on || !this.rast ? null : { t: 0, ab: Math.max(0, this.rast.ab - this.rast.t) };
  }
  shoot(): Promise<Blob> {
    return new Promise((ok, no) => (this.shot = { ok, no }));
  }
  /** Direkt nach dem Zeichnen, solange das Bild noch auf der Leinwand liegt */
  drawn(): void {
    const s = this.shot;
    if (!s) return;
    this.shot = null;
    this.emit({ kind: 'ausgelöst' });
    this.el.toBlob((b) => (b ? s.ok(b) : s.no(new Error('kein Bild'))), 'image/png');
  }

  /* ------------------------------------------------------------- Ablauf */
  setup(p: Pick<Prefs, 'autoFilm' | 'blur'>, calm: boolean): void {
    this.prefs = p;
    this.calm = this.film.still = this.erzähler.still = calm;
    // Fliegt er nicht mehr von selbst weiter, wartet er auch nicht.
    if (!this.vonSelbst) this.rast = null;
  }
  resize(): void {
    this.rig.cam.clearViewOffset();
    this.rig.resize(innerWidth, innerHeight);
  }
  /** Die gezeigte Welt hält beim Fotografieren still und wenn der Erzähler es will. */
  get frozen(): boolean {
    return this.erzähler.läuft ? this.erzähler.steht : this.m.kind === 'foto' && this.m.frozen;
  }
  private lens(fov: number, near?: number): void {
    const c = this.rig.cam;
    if (Math.abs(c.fov - fov) < 0.1 && (near === undefined || Math.abs(c.near - near) < near * 0.04)) return;
    c.fov = fov;
    if (near !== undefined) c.near = near;
    c.updateProjectionMatrix();
  }
  /** Mitte des Films in die freie Fläche rücken. Der Streifen steht fest, deshalb ohne Gleiten. */
  private rahme(): void {
    const cam = this.rig.cam, { top, right, bottom, left } = this.rand, x = (right - left) / 2, y = (bottom - top) / 2, v = cam.view;
    if (v?.enabled && v.offsetX === x && v.offsetY === y && v.fullWidth === innerWidth && v.fullHeight === innerHeight) return;
    cam.setViewOffset(innerWidth, innerHeight, x, y, innerWidth, innerHeight);
  }
  /** Der Rundgang füllt das ganze Bild. Was die Leiste verdeckte, gleitet dabei zurück, sonst spränge das Bild beim Losfliegen. */
  private füllt(dt: number): void {
    const cam = this.rig.cam, v = cam.view;
    if (!v?.enabled) return;
    const x = damp(v.offsetX, 0, 1.5, dt), y = damp(v.offsetY, 0, 1.5, dt);
    if (Math.abs(x) + Math.abs(y) < 0.3) cam.clearViewOffset();
    else cam.setViewOffset(innerWidth, innerHeight, x, y, innerWidth, innerHeight);
  }
  update(dt: number): Frame {
    this.arrived();
    const { rig, look, w } = this, cam = rig.cam, base = winkel(innerWidth / innerHeight);
    this.schauZu(dt);
    this.weitet(base, dt);
    if (this.m.kind !== 'folge') this.lens(this.weite || base);
    let focus: number, aperture: number, tunnel = 0, cut = false;
    // Hinter dem Startbild wartet auch der Schlitten, sonst flöge er ab, bevor jemand zuschaut.
    if (this.wartet && this.m.kind === 'film') this.film.verweile(), this.w.weihnachtsmann.bleib();
    if (this.m.kind === 'folge') {
      const f = this.erzähler.update(dt, cam);
      this.arrived();
      ({ focus, cut } = f);
      look.copy(f.look);
      aperture = f.aperture;
      this.veil = Math.max(this.erzähler.läuft ? 0 : this.veil, f.veil);
      if (f.innen) this.drinnen();
      this.lens(f.fov, Math.max(0.12, Math.min(6, focus * 0.06)));
      this.rahme();
    } else if (this.m.kind === 'film') {
      const f = this.film.update(dt, w, cam);
      this.füllt(dt);
      focus = f.focus;
      look.copy(f.look);
      // In der Weite ist alles scharf, erst aus der Nähe tritt der Hintergrund zurück.
      aperture = f.aperture * smooth(110, 30, focus);
      this.veil = this.film.veil;
      this.lens(base, Math.max(0.3, Math.min(6, focus * 0.06)));
      // Der Film darf mitten im Bild die Welt wechseln.
      this.arrived();
      this.caption();
    } else {
      this.veil = damp(this.veil, 0, 5, dt);
      rig.sitzt = !!this.cabin() && !this.anflug;
      rig.update(dt, this.calm);
      // Geht die Katze über den Tisch, bebt der Boden, je näher man ist, desto mehr. In ruhiger Darstellung nicht.
      const schritt = this.calm || this.cabin() ? -1 : gang(w);
      if (schritt >= 0) cam.position.y += 0.32 * beben(schritt) * smooth(230, 40, cam.position.distanceTo(look.set(230, 0, 140)));
      // Ist das eigene Geschenk angekommen, geht es weiter vor die Haustür.
      const heim = this.m.kind === 'begleiten' && this.m.who === 'fahrzeug:geschenk' ? this.port.geschenkDaheim() : null;
      if (heim) {
        this.vorDieTür(heim);
      }
      // Wer mitten im Hinflug eingreift, löst die Begleitung; die Betriebsart zieht nach.
      if (this.follows() && !rig.following && !this.cabin()?.startsWith('ort:')) this.set({ kind: 'frei' });
      look.set(rig.shown.x, rig.shown.y, rig.shown.z);
      focus = rig.schärfe;
      aperture = 0.5 * smooth(70, 20, focus) * smooth(3, 7, Math.min(...this.scharf.map((p) => Math.hypot(p.at.x - look.x, p.at.z - look.z))));
      const cabin = this.cabin(), { anflug } = this;
      if (anflug && !rig.flying) {
        this.veil = Math.max(this.veil, (anflug.zu += dt * 5));
        if (anflug.zu >= 1) this.einsteigen();
      }
      if (cabin && !this.anflug) {
        const veil = this.ride(cabin);
        if (veil === null) {
          // Wer frei in der Welt ankommt, ist nicht am Ende.
          if (!this.cab.frei) this.emit({ kind: 'angekommen' });
          this.leave();
        } else tunnel = veil;
        // Während einer Fahrt in die freie Kamera wendet sich der Kopf nach vorn, sonst risse der Blick am Ende herum.
        if (this.unterwegs()) for (const k of ['yaw', 'nod'] as const) this[k] = this.calm ? 0 : damp(this[k], 0, 3, dt);
        focus = 16;
        aperture = 0;
      }
      this.still += dt;
      this.pause += dt;
      this.gilt -= dt;
      if (this.gleich && this.besuch && !rig.flying) this.activate(this.besuch);
      // Solange ein Finger aufliegt, ist niemand fort.
      if (!rig.gehalten) {
        if (this.rast) this.raste(this.rast, dt);
        else if (this.m.kind === 'frei' && !this.held) this.idle += dt;
      }
      if (this.idle > IDLE && this.vonSelbst && this.filmable()) this.roll();
    }
    const photo = this.m.kind === 'foto';
    if (this.m.kind === 'foto') {
      aperture = this.m.aperture;
      if (this.focal) focus = this.focal;
    } else if (this.prefs.blur === 'aus') aperture = 0;
    this.tunnel = damp(this.tunnel, tunnel, 7, dt);
    cam.updateMatrixWorld();
    showPeep(rig.peep, this.m.kind !== 'film' && !this.führt());
    this.watch(dt);
    // Verdeckung zu prüfen kostet, und Messing läuft nicht weg.
    if ((this.scan -= dt) <= 0) {
      this.scan = 0.4;
      this.hints.lure(this.m.kind === 'frei' || this.m.kind === 'begleiten' ? this.picker.brass() : []);
    }
    this.hints.update(dt, cam, photo ? null : this.marked(), (r) => this.picker.mark(r), this.calm);
    return { focus, aperture, photo, look, veil: Math.max(this.veil, this.tunnel, this.m.kind === 'film' || this.m.kind === 'folge' ? 0 : rig.veil), film: this.m.kind === 'film' || this.m.kind === 'folge', cut };
  }
  /** Der Rundgang wartet auf das Ende der Antwort, danach noch etwas, und fliegt dann weiter. */
  private raste(r: { t: number; ab: number }, dt: number): void {
    r.t += dt;
    if (r.t > r.ab + RAST && this.vonSelbst) this.roll();
    else if (r.t > r.ab && r.t < GESEHEN - RAST && this.fesselt()) r.ab = r.t;
  }
  /** Ist hier gerade etwas zu sehen, von dem niemand fortwill: eine Flamme, etwas Besonderes, der Weihnachtsmann oder das Seltene, vor dem der Rundgang gerade stand? */
  private fesselt(): boolean {
    const { w, picker, rig: { cam } } = this, { fahrt, lage } = w.weihnachtsmann, da = (s: Spot): boolean => !picker.punkt(s).edge && cam.position.distanceTo(new THREE.Vector3(s.x, s.y, s.z)) < WEIT;
    if ((this.film.shot.noch?.(w) ?? 0) > 0 || (fahrt && da(lage))) return true;
    for (const [i, l] of brände(w)) if ((l.stufe || l.funke) && (da(spitze(w, i)) || da(hölzer()[i]!))) return true;
    return this.port.happenings().some((q) => q.weight >= BESONDERS && this.onScreen(q.at)?.edge === false);
  }
  private marked(): Ref | null {
    if (this.lit && this.lit !== 'boden' && this.lit !== 'baum') return this.lit;
    return this.m.kind === 'frei' && this.sel?.startsWith('person:') ? this.sel : null;
  }
  /** Name, unter dem das Bild den Zug kennt */
  private train(on: VehicleId | PlaceId): string {
    return on.startsWith('fahrzeug:zug-') ? this.w.rail.trains[Number(on.slice(13))]!.name : on;
  }
  change(): Order | null {
    const { m } = this;
    if (m.kind !== 'mitfahren' || m.on.startsWith('ort:') || this.cab.abschied || !this.eye.both(this.train(m.on))) return null;
    const { seat, ...rest } = m;
    // Reihum: gutes Fenster, Fenster gegenüber, vorn
    return seat === 'vorn' ? rest : { ...rest, seat: seat ? 'vorn' : 'drüben' };
  }
  /**
   * Für alle Plätze der eine Ausgang. Wer von einem Ort selbst zurückgeht, steht dort, wohin die freie Kamera geflogen war: über dem Ort. Im Anflug bleibt sie, wo sie gerade ist.
   * Endet ein Platz von selbst oder steigt man aus einem Fahrzeug, steht sie, wo er es zuletzt sagte.
   */
  private leave(selbst = false): void {
    const zurück = selbst && !!this.cabin()?.startsWith('ort:'), { after, frei } = this.cab;
    if (this.anflug) this.rig.release();
    else if (zurück) this.veil = 1;
    else if (after) {
      const ort = this.port.atlas.places.find((p) => p.id === this.cabin());
      if (frei && ort) {
        // Wer von weit her kam, findet mit „Zurück“ trotzdem an diesen Platz.
        if (Math.hypot(ort.at.x - this.rig.shown.x, ort.at.z - this.rig.shown.z) > 3) this.stehe(ort);
        this.rig.setze(after, this.name(frei.ort ?? ort.id));
        this.look.set(after.x, after.y, after.z);
      } else {
        this.veil = 1;
        this.rig.jump(after, true);
        if (after.still) this.select(null);
      }
    }
    this.set({ kind: 'frei' });
    if (!zurück && frei?.ort) this.select(frei.ort);
  }
  /** Was ein Platz über sich sagt, gilt nur für dieses Bild. */
  private leere(): void {
    const { cab } = this;
    for (const k of ['look', 'tipp', 'rat', 'ziel', 'frei', 'knöpfe', 'taste', 'abschied', 'wer', 'veil', 'way', 'stop'] as const) delete cab[k];
  }
  /** Der Satz zum Ende dieser Fahrt ist gesagt. */
  private verabschiedet = false;
  /** Blick vom Platz. Rückgabe: wie dunkel der Schleier davor ist, null: Der Platz ist zu Ende. */
  private ride(on: VehicleId | PlaceId): number | null {
    const { cab } = this, cam = this.rig.cam, tall = innerWidth / innerHeight < 0.8;
    cab.seated = false;
    this.leere();
    const m = this.m.kind === 'foto' ? this.before : this.m, seat = m.kind === 'mitfahren' ? m.seat : undefined, train = this.train(on);
    const e = on.startsWith('ort:') ? this.source?.(this.w, cab) ?? null : seat === 'vorn' ? this.eye.front(train, cab) : this.eye.seat(train, cab, { tall, calm: this.calm, turned: this.still < HEAD || Math.abs(this.yaw) > 0.3, across: seat === 'drüben' });
    if (!e) return null;
    if (e.wer && this.m.kind === 'mitfahren' && this.m.who !== e.wer) {
      this.emit({ kind: 'art', mode: (this.m = { ...this.m, who: e.wer }) });
      this.select(e.wer);
    }
    const call = e.stop?.near ? e.stop.name : null;
    if (call && call !== this.called) this.emit({ kind: 'ansage', stop: call });
    this.called = call;
    if (!e.abschied) this.verabschiedet = false;
    else if (!this.verabschiedet && !e.veil) {
      this.verabschiedet = true;
      this.emit({ kind: 'abschied' });
    }
    const a = e.heading + this.yaw, far = e.seated ? 10 : 12, dx = Math.sin(a) * far, dz = Math.cos(a) * far;
    // Der Wagen wiegt sich mit dem gefahrenen Weg, im Stand hält er still.
    const s = this.calm ? 0 : e.way ?? 0;
    // Was es an einem Ort zu sehen gibt, soll nicht hinter der Fahrkarte liegen, hochkant deckt sie das halbe Bild.
    if (on.startsWith('ort:')) this.rahme();
    else cam.clearViewOffset();
    cam.position.set(e.x, e.y + Math.sin(s * 1.9) * 0.0035 + Math.sin(s * 0.83) * 0.003, e.z);
    cam.lookAt(e.x + dx, cam.position.y + (e.seated ? -0.35 : -0.7) + Math.tan(e.pitch) * far * Math.cos(this.yaw) + Math.tan(this.nod) * far, e.z + dz);
    cam.rotateZ(Math.sin(s * 0.61) * 0.005 + Math.sin(s * 1.37) * 0.0025);
    if (e.frei) {
      if (this.von) {
        const { p, q, t } = this.von, k = this.calm ? 0 : smooth(0, 1.2, this.w.time - t);
        cam.position.lerpVectors(p, cam.position, k);
        cam.quaternion.slerpQuaternions(q, cam.quaternion.clone(), k);
        if (this.calm || k === 1) this.von = null;
      }
      this.look.set(e.frei.x, e.frei.y, e.frei.z);
      this.lens(winkel(innerWidth / innerHeight), Math.max(0.03, Math.min(8, cam.position.distanceTo(this.look) * 0.02)));
      return e.veil ?? 0;
    }
    this.lens(e.seated ? (tall ? SEATED.tall : SEATED.wide) : RIDE, e.seated ? 0.05 : 0.08);
    // Vom Fensterplatz liegt der Blick draußen in der Landschaft: Danach richten sich Dunst, Schatten und Feinheit.
    if (e.seated) this.look.set(e.x + dx * 1.5, e.y - 1.5, e.z + dz * 1.5);
    else this.look.set(e.x, e.y - 1, e.z);
    return e.veil ?? 0;
  }
  /** „gesehen“ nach anderthalb Sekunden ruhigem Hinschauen */
  private watch(dt: number): void {
    if (!this.sel || this.looked < 0) return;
    const p = this.rig.flying ? null : this.onScreen(this.sel);
    this.looked = p && !p.edge ? this.looked + dt : 0;
    if (this.looked < 1.5) return;
    this.looked = -1;
    this.emit({ kind: 'gesehen', ref: this.sel });
  }
  private caption(): void {
    const shot = this.film.schild, { id, about: named } = shot;
    if (id === this.told) return;
    this.told = id;
    const l = this.look, about = named === undefined ? this.port.near(l.x, l.z, 18) : named;
    this.emit({ kind: 'einstellung', about: about && this.port.spot(about) ? about : null, text: shot === WELT ? 'Der ganze Tisch' : null });
  }
}
