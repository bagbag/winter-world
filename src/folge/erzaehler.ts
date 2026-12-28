import * as THREE from 'three';
import type { FilmEpisode, FolgeState } from '../contract.ts';
import { clamp, damp } from '../core/math.ts';
import type { Blick } from '../regions/shots.ts';
import type { Shown } from '../shown.ts';
import type { World } from '../sim/world.ts';
import { Vorlauf } from '../vorlauf.ts';
import { Ablauf, type Bild } from './ablauf.ts';
import type { Folge, FolgeTon, Kapitel } from './typen.ts';

/** So lange steht das Kapitelbild mindestens: mit Satz zum Vorlesen, ohne, und wenn der Film durchläuft */
const EINSTIEG = 3.5, BILD = 1.4, WEITER = 0.3;
/** Abblende, wenn jemand springt oder geht. Sie zählt in echter Zeit, die Filmwelt steht dabei. */
const WEG = 0.35;
/** Rechenzeit je Bild in ms: solange nichts zu sehen ist, und nebenher für das nächste Kapitel */
const EILE = 22, NEBENHER = 2.5;
/** Öffnungswinkel in Grad: der des Blicks, sonst der übliche. `seite`: Breite durch Höhe des Bildes */
export function winkel(seite: number, blick?: Blick): number {
  return (blick?.fov ?? [32, 46])[seite < 0.8 ? 1 : 0]!;
}
/** So lange bleibt der Blick nach dem Umsehen liegen, bevor er zurückkehrt */
const UMSEHEN = 3;

/** Standort und Blickziel. Hochkant ist das Bild schmal: Dann rückt die Hauptfigur in die Mitte. */
export function richte(b: Bild, u: number, w: World, hochkant: boolean, pos: THREE.Vector3, look: THREE.Vector3): void {
  if (hochkant && b.blick.hochkant) return b.blick.hochkant(u, w, pos, look);
  b.blick.frame(u, w, pos, look);
  const f = hochkant ? b.e.figur?.(w) : null;
  if (f) look.lerp(new THREE.Vector3(f.x, f.y + f.hoch * 0.6, f.z), 0.8);
}
/** Alle Kennungen samt Folge: „eilig/1“ */
export type FolgeHörer = {
  readonly art: (kapitel: string, state: FolgeState) => void;
  readonly kapitel: (id: string, einstieg: string | null) => void;
  readonly text: (text: string | null) => void;
  readonly gesehen: (id: string) => void;
  /** Die eigene Welt ist wieder da. `bleibt`: Der Zuschauer will stehen bleiben, wo die Kamera steht. */
  readonly ende: (bleibt: boolean) => void;
};
/** Kennung nach außen */
const name = (f: Folge, id: string): string => `${f.id}/${id}`;
type Lauf = {
  readonly f: Folge;
  readonly k: Kapitel;
  /** vor: das Kapitel wird vorbereitet. film: Es läuft. schluss: Die Folge ist aus. */
  phase: 'vor' | 'film' | 'schluss';
  readonly sprung: boolean;
  t: number;
  readonly mindestens: number;
};

/** Spielt Folgen ab: hält die Filmwelt, rechnet Kapitel vor, führt die Kamera und meldet Oberfläche und Ton, was gerade gilt. */
export class Erzähler {
  /** Weniger Bewegung: Die Kamera fährt nicht, Schnitte werden kurze Blenden. */
  still = false;
  private readonly folgen: readonly Folge[];
  private readonly shown: Shown;
  private readonly hörer: FolgeHörer;
  private readonly ton: FolgeTon;
  private lauf: Lauf | null = null;
  private ablauf: Ablauf | null = null;
  private vorlauf: { readonly k: Kapitel; readonly v: Vorlauf } | null = null;
  private hält = false;
  private geht: 'bleibt' | 'zurück' | null = null;
  /** Dunkel, weil jemand springt oder geht, 0…1 */
  private weg = 0;
  private eilt = false;
  private schnitt = true;
  private gemeldet = '';
  private readonly pos = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly sPos = new THREE.Vector3();
  private readonly sLook = new THREE.Vector3();
  private readonly dreh = { yaw: 0, pitch: 0, seit: 0 };

  constructor(folgen: readonly Folge[], shown: Shown, hörer: FolgeHörer, ton: FolgeTon) {
    this.folgen = folgen;
    this.shown = shown;
    this.hörer = hörer;
    this.ton = ton;
  }
  get auswahl(): readonly FilmEpisode[] {
    return this.folgen.map((f) => ({ id: f.id, picture: f.bild, title: f.titel, chapters: f.kapitel.map((k) => ({ id: name(f, k.id), picture: k.bild, title: k.titel })) }));
  }
  get läuft(): boolean {
    return this.lauf !== null;
  }
  /** Bleibt die gezeigte Welt gerade stehen? Unter der Blende rechnet der Erzähler sie selbst weiter, und das Schlussbild bleibt, wie es ist. */
  get steht(): boolean {
    return this.hält || this.eilt || this.geht !== null || this.lauf?.phase === 'vor' || this.lauf?.phase === 'schluss';
  }

  /* -------------------------------------------------------------- Bitten */
  springe(id: string): void {
    for (const f of this.folgen) for (const k of f.kapitel) if (name(f, k.id) === id) return this.beginne(f, k, true);
  }
  halt(an: boolean): void {
    if (!this.lauf || this.hält === an || this.lauf.phase === 'schluss') return;
    this.hält = an;
    this.ton.halt(an);
    this.melde();
  }
  beende(bleibt: boolean): void {
    if (!this.lauf || this.geht) return;
    this.weiter();
    this.geht = bleibt ? 'bleibt' : 'zurück';
    this.ton.ende();
  }
  /** Kopf drehen, in rad */
  umsehen(yaw: number, pitch: number): void {
    this.dreh.yaw = clamp(this.dreh.yaw + yaw, -0.7, 0.7);
    this.dreh.pitch = clamp(this.dreh.pitch + pitch, -0.3, 0.3);
    this.dreh.seit = 0;
  }

  /* -------------------------------------------------------------- Ablauf */
  private weiter(): void {
    if (this.hält) this.ton.halt(false);
    this.hält = false;
  }
  private beginne(f: Folge, k: Kapitel, sprung: boolean): void {
    this.weiter();
    this.eile(false);
    if (sprung && this.lauf) this.ton.ende();
    // Was schon dunkel ist, bleibt dunkel: Zwischen zwei Kapiteln blitzt nichts auf.
    if (this.lauf?.phase === 'film') this.weg = Math.max(this.weg, this.ablauf!.schleier);
    this.geht = null;
    this.lauf = { f, k, phase: 'vor', sprung, t: 0, mindestens: sprung ? (k.einstieg ? EINSTIEG : BILD) : WEITER };
    this.bereite(k);
    this.melde();
    this.hörer.kapitel(name(f, k.id), sprung ? k.einstieg : null);
    this.hörer.text(null);
  }
  private bereite(k: Kapitel): void {
    if (this.vorlauf?.k !== k) this.vorlauf = { k, v: new Vorlauf(k.lage, k.vorlauf) };
  }
  private melde(): void {
    const l = this.lauf;
    if (!l) return;
    const state: FolgeState = this.hält ? 'hält' : l.phase === 'vor' ? (l.sprung ? 'einstieg' : 'lädt') : l.phase === 'film' ? 'läuft' : 'schluss';
    const id = name(l.f, l.k.id);
    if (this.gemeldet === id + state) return;
    this.gemeldet = id + state;
    this.hörer.art(id, state);
  }
  private nach({ f, k }: Lauf): Kapitel | undefined {
    return f.kapitel[f.kapitel.indexOf(k) + 1];
  }
  private eile(an: boolean): void {
    if (this.eilt === an) return;
    this.eilt = an;
    this.ton.blende(an);
  }
  /** Der vorbereitete Film geht auf. */
  private öffne(l: Lauf): void {
    const w = this.vorlauf!.v.finish(), a: Ablauf = new Ablauf(l.k, w, this.still, !this.nach(l), {
      bild: (b) => {
        this.schnitt = true;
        this.eile(false);
        this.ton.einstellung(name(l.f, b.e.id), this.shown.world, b.ersatz);
      },
      text: this.hörer.text,
    });
    this.vorlauf = null;
    this.ablauf = a;
    this.weg = 0;
    l.phase = 'film';
    this.shown.show(w, (q) => a.schritt(q));
    this.melde();
    a.schritt(w);
  }
  private filme(l: Lauf, a: Ablauf): void {
    a.sanft = this.still;
    const w = this.shown.world;
    if (a.dunkel) {
      this.eile(true);
      for (const end = performance.now() + EILE; a.dunkel && performance.now() < end; ) {
        w.step(1 / 30);
        a.schritt(w);
      }
      if (!a.dunkel) this.eile(false);
    }
    const next = this.nach(l);
    if (!a.fertig) {
      if (next && !a.dunkel) {
        this.bereite(next);
        this.vorlauf!.v.work(NEBENHER);
      }
      return;
    }
    this.eile(false);
    this.hörer.gesehen(name(l.f, l.k.id));
    if (next) return this.beginne(l.f, next, false);
    l.phase = 'schluss';
    this.ton.ende();
    this.melde();
  }

  /** Je Bild nach dem Fortschritt der Welt. Setzt die Kamera, solange die Folge läuft. */
  update(dt: number, cam: THREE.PerspectiveCamera): { focus: number; aperture: number; look: THREE.Vector3; veil: number; cut: boolean; fov: number; /** Den Wagen von innen zeigen */ innen: boolean } {
    const l = this.lauf!;
    if (!this.hält && (l.phase === 'vor' || this.geht)) this.weg = Math.min(1, this.weg + dt / WEG);
    if (this.geht && this.weg >= 1) return this.schließe(cam);
    if (l.phase === 'vor' && !this.hält) {
      l.t += dt;
      if (this.weg >= 1 && this.vorlauf!.v.work(EILE) && l.t >= l.mindestens) this.öffne(l);
    } else if (l.phase === 'film' && !this.hält && !this.geht) this.filme(l, this.ablauf!);
    const cut = this.schnitt;
    this.führe(cut, this.steht ? 0 : dt, dt, cam);
    return this.blick(cam, cut);
  }
  /** Der Blick, an dem die Kamera steht: im Dunkeln schon der erste des neuen Kapitels */
  private get jetzt(): Blick | undefined {
    const l = this.lauf;
    return l?.phase === 'vor' && this.weg >= 1 && !this.geht ? l.k.einstellungen[0]!.blick : this.ablauf?.bild?.blick;
  }
  private blick(cam: THREE.PerspectiveCamera, cut: boolean) {
    const a = this.ablauf, b = this.jetzt;
    return { focus: cam.position.distanceTo(this.sLook), aperture: a?.bild?.blick.ap ?? 0, look: this.sLook, veil: Math.max(this.weg, a && this.lauf?.phase !== 'vor' ? a.schleier : 0), cut, fov: winkel(cam.aspect, b), innen: !!b?.innen };
  }
  private schließe(cam: THREE.PerspectiveCamera) {
    const bleibt = this.geht === 'bleibt' && this.ablauf !== null, out = { ...this.blick(cam, true), veil: 1 };
    this.shown.show(this.shown.own);
    this.lauf = this.ablauf = this.vorlauf = this.geht = null;
    this.gemeldet = '';
    this.weg = 0;
    this.hörer.ende(bleibt);
    return out;
  }
  private führe(cut: boolean, dt: number, echt: number, cam: THREE.PerspectiveCamera): void {
    const b = this.ablauf?.bild;
    // Im Dunkeln steht die Kamera schon am ersten Ort: Seine Nahdetails sollen fertig sein, wenn das Bild aufgeht.
    if (this.lauf!.phase === 'vor' && this.weg >= 1 && !this.geht) {
      const { blick } = this.lauf!.k.einstellungen[0]!;
      (cam.aspect < 1 && blick.hochkant ? blick.hochkant : blick.frame)(0, this.shown.world, cam.position, this.sLook);
      return cam.lookAt(this.sLook);
    }
    // Vor dem ersten Kapitel bleibt das Bild, wo es war, und wird dunkel.
    if (!b) return void this.sLook.copy(cam.position).add(cam.getWorldDirection(this.look).multiplyScalar(20));
    const w: World = this.shown.world;
    if (this.lauf!.phase !== 'vor') {
      richte(b, this.still ? b.e.ruhig ?? 0.5 : this.ablauf!.anteil(w), w, cam.aspect < 1, this.pos, this.look);
      // Der Blick bleibt dichter dran als der Standort, sonst rutscht ein Rennender hochkant aus dem Bild.
      // Im Wagen sitzt die Kamera fest, sonst bliebe sie beim Anfahren hinter dem Zug zurück.
      const fest = cut || !!b.blick.innen;
      this.sPos.lerp(this.pos, fest ? 1 : 1 - Math.exp(-dt * 5));
      this.sLook.lerp(this.look, fest ? 1 : 1 - Math.exp(-dt * 11));
      this.schnitt = false;
    }
    const d = this.dreh;
    if (cut) Object.assign(d, { yaw: 0, pitch: 0 });
    d.seit += echt;
    if (d.seit > UMSEHEN) {
      d.yaw = damp(d.yaw, 0, 2.2, echt);
      d.pitch = damp(d.pitch, 0, 2.2, echt);
    }
    cam.position.copy(this.sPos);
    cam.lookAt(this.sLook);
    if (Math.abs(d.yaw) + Math.abs(d.pitch) > 1e-4) {
      // Durchs Fernrohr dreht sich der Kopf entsprechend weniger.
      const eng = Math.min(1, winkel(cam.aspect, this.jetzt) / winkel(cam.aspect));
      cam.rotateOnWorldAxis(cam.up, d.yaw * eng);
      cam.rotateX(d.pitch * eng);
    }
  }
}
/** Solange kein Ton da ist oder er aus ist */
export const stumm: FolgeTon = { einstellung: () => {}, blende: () => {}, halt: () => {}, ende: () => {} };
