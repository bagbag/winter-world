import * as THREE from 'three';
import { clamp, lerp, makeRng, smooth } from './core/math.ts';
import { pose } from './core/path.ts';
import { shots } from './regions/all-shots.ts';
import { dolly, orbit, selten, type Shot } from './regions/shots.ts';
import { DAUER } from './sim/feuerwerk.ts';
import { BESUCH } from './regions/klemmenau/katzenwarte/haltungen.ts';
import { Events } from './sim/events.ts';
import { besuchsart } from './sim/stories/katze.ts';
import { LANDUNG } from './sim/weihnachtsmann.ts';
import type { World } from './sim/world.ts';
import type { View } from './view/camera/arc.ts';
import { standOf, viewOf, wrap, type FilmGuard, type Flug } from './view/camera/film-guard.ts';
import { HALF_X } from './world/layout.ts';
import { REGIONS, distanceTo, boundsOf, regionAt, type RegionKey } from './world/table/regions.ts';

const o = pose();

/** Bleibt bei dem Lieferwagen, mit dem sie begann, auch wenn er unterwegs parkt. */
function paket(): Shot {
  let nr = -1, last = 1;
  return {
    id: 'paket', dur: 19, ap: 1.1, want: (w) => (w.traffic.cars.some((c) => c.kind === 'lieferwagen' && !c.parked) ? 1.2 : 0),
    frame: (u, w, p, l) => {
      if (nr < 0 || u < last) nr = Math.max(0, w.traffic.cars.findIndex((q) => q.kind === 'lieferwagen' && !q.parked));
      last = u;
      const van = w.traffic.cars[nr]!;
      const m = w.people.couriers[van.id];
      w.traffic.pose(van, o);
      if (m?.visible) l.set((o.x + m.x) / 2, 1, (o.z + m.z) / 2);
      else l.set(o.x, 1, o.z);
      // Vor ihm her über der Straße: Neben ihr stehen Häuser.
      const vor = 14 - u * 4;
      p.set(o.x + o.dx * vor - o.dz * 3, 5, o.z + o.dz * vor + o.dx * 3);
    },
  };
}
/** Beim Laden steht die Kamera vor dem Schlitten, Päckchenstapel und Hirsche im Bild. Dann hebt sie mit ihm ab und begleitet ihn vom Rand aus, ein wenig über ihm. */
const LADEN = { p: [-46.5, 6.5, 67], /** vom Schlitten oder seinem Landeplatz aus */ l: [-1, 1.6, -2] } as const;
function schlitten(): Shot {
  const lädt = (w: World): { ab: number; an: number } => { const { von, bis } = w.weihnachtsmann.fahrt!.laden; return { ab: von, an: bis }; };
  return {
    id: 'schlitten', dur: 30, about: null, ap: 0.7, free: true, pause: 0, still: false,
    // Solange er lädt, steht er. Nur wer erst zum Abheben ankommt, muss mit ihm Schritt halten.
    flott: (w) => (w.weihnachtsmann.fahrt && w.weihnachtsmann.t < lädt(w).an - 18 ? 0 : 9.8),
    // Vorher steht er noch in der Halle. Wer jetzt losfliegt, kommt zum Laden gerade recht.
    ...selten(60, (w) => { const { fahrt: f, t } = w.weihnachtsmann; return f && t > lädt(w).ab - 18 ? f.dauer - 10 - t : 0; }),
    frame: (_, w, p, l) => {
      const { fahrt: f, lage: g, t } = w.weihnachtsmann, k = f ? smooth(lädt(w).an - 1.5, lädt(w).an + 6, t) : 1;
      l.set(g.x, g.y + 0.9, g.z);
      p.set(g.x + 7, Math.max(9, g.y + 3), Math.max(g.z + 9, 68) + 5);
      if (k === 1) return;
      // Bis zum Ende des Ladens schaut die Kamera auf den Platz, auch wenn er erst noch kommt. Dann geht der Blick sofort mit dem Schlitten, sonst fliegt er hochkant aus dem Bild.
      const [px, py, pz] = LADEN.p, [lx, ly, lz] = LADEN.l, da = k > 0 ? g : LANDUNG;
      l.set(da.x + lerp(lx, 0, k), da.y + lerp(ly, 0.9, k), da.z + lerp(lz, 0, k));
      p.set(lerp(px, p.x, k), lerp(py, p.y, k) + Math.sin(k * Math.PI) * 6, lerp(pz, p.z, k));
    },
  };
}
/** Bei „Weniger Bewegung“ steht die Kamera: Er lädt, hebt ab und fliegt aus dem Bild. */
const schlittenStill = dolly('schlitten-still', 30, [-38, 12, 80], [-38, 12, 80], [-57, 5, 54], [-57, 5, 54], () => 0, {
  about: null, ap: 0.4, free: true, pause: 0, still: true,
  ...selten(60, (w) => { const { fahrt: f, t } = w.weihnachtsmann; return f && t > f.laden.von - 2 ? Math.max(0, f.laden.bis + 4 - t) : 0; }),
});
/** So lange kommt keine Totale ein zweites Mal: Von weitem ist niemand zu erkennen. */
const TOTALE = 300;
/** Waren alle Gegenden dran, steigt die Kamera hinauf: der ganze Tisch im Bastelzimmer. Steht in keiner Gegend. */
export const WELT: Shot = dolly('welt', 8, [-24, 128, 415], [10, 120, 400], [0, -4, -20], [0, -4, -24], () => 0, { auftakt: true, about: null, ap: 0 });
/** Einstellungen über die ganze Stadt; alles Örtliche steht in den Ordnern der Areale und Regionen. */
const wide: readonly Shot[] = [
  orbit('panorama', 8, [0, 2, 2], 158, 62, 54, -0.1, 0.1, () => 1.5, { auftakt: true, about: 'region:stadt', pause: TOTALE }),
  orbit('panorama-tief', 8, [8, 6, -8], 128, 31, 28, 0.34, 0.2, () => 1, { auftakt: true, about: 'region:stadt', pause: TOTALE }),
  {
    id: 'zug', dur: 20, about: 'fahrzeug:zug-0', ap: 0.9, want: (w) => (w.rail.trains[0]!.edge === 'front' && w.rail.trains[0]!.s > 60 && w.rail.trains[0]!.s < 250 && w.rail.trains[0]!.v > 2 ? 2 : 0),
    frame: (u, w, p, l) => {
      w.rail.carPose(w.rail.trains[0]!, 1, o);
      l.set(o.x, 1.4, o.z);
      p.set(o.x + o.dx * (12 - u * 14) - o.dz * 15, 5.5 + u * 3, o.z + o.dz * (12 - u * 14) + o.dx * 15);
    },
  },
  paket(),
  dolly('katze', 24, [HALF_X - 46, 26, 52], [HALF_X - 36, 21, 44], [HALF_X + 8, 13, 20], [HALF_X + 11, 13, 20], selten(1000, (w) => (w.events.t.katze! >= 0 ? BESUCH[besuchsart(w)].fort - w.events.t.katze! : 0)), { about: null }),
  orbit('strom', 26, [-6, 2, 8], 100, 38, 34, -0.2, 0.25, (w) => (w.power.out ? 6 : 0), { free: true, about: 'person:elektrikerin-volta' }),
  dolly('polarlicht', 28, [-22, 13, 96], [16, 17, 98], [-4, 33, -40], [8, 35, -40], selten(30, (w) => (w.events.t.polarlicht! >= 0 ? Events.duration('polarlicht') - 8 - w.events.t.polarlicht! : 0)), { about: null }),
  // Vom Bastelzimmer aus übers Meer, die Stadt dahinter: So sind Raketen, Spiegelung und Zuschauer zusammen im Bild.
  dolly('feuerwerk', DAUER + 2, [-58, 13, 292], [-8, 24, 318], [-20, 24, 110], [-16, 22, 110], selten(40, (w) => (w.events.t.feuerwerk! >= 0 ? DAUER - w.events.t.feuerwerk! : 0)), { about: null, free: true }),
  schlitten(),
  schlittenStill,
];
/** Einstellungen je Gegend, nur eingeschaltete */
export type Reel = Partial<Readonly<Record<RegionKey, readonly Shot[]>>>;
export const makeShots = (): Reel => ({ ...shots, stadt: [...wide, ...shots.stadt!] });

const FADE = 0.9;
/** Schärfentiefe, wo eine Einstellung nichts anderes sagt */
const AP = 0.85;
/** So viele nahe Einstellungen zeigt der Rundgang in einer Gegend nacheinander: in der größeren Stadt und nach „Tour von hier“. Sonst eine, manchmal zwei. */
const STAY_TOWN = 2, STAY_CHOSEN = 5, NOCHMAL = 0.25;
/** So lange dauern Fernbild und nahes Bild, in s */
const WEIT = 7, NAH = 13;
/** So viele andere Gegenden kommen mindestens, ehe eine wiederkehrt, und nach so vielen ist sie überfällig. */
const ANDERE = 4, SPÄT = 10;
/** So lange kommt keine nahe Einstellung ein zweites Mal, und nach dieser Zeit gilt sie wieder als neu, in s */
const PAUSE = 150, NEU = 1500;
/** So viele Einstellungen probiert der Rundgang in einer Gegend, ehe er sich eine andere sucht. */
const VERSUCHE = 4;
/** So lange bleibt die Kamera nach jeder Landung mindestens, auch wenn anderswo etwas ruft, und so viel früher sucht sie schon den nächsten Weg, in s. */
const BLEIBT = 7, VORHER = 1;
/** Steht so lange etwas vor der Kamera, geht sie doch früher weiter, in s. */
const VERSTELLT = 2.5;
/** Seltenes lohnt sich nur, wenn nach der Landung noch so viele Sekunden bleiben. */
const LOHNT = 8;
/** Ein Auftakt hält seinen Weg selbst frei, sonst schwenkt das Fernbild um jeden Giebel vor der Bildmitte. */
const frei = (s: Shot): boolean => !!(s.free || s.auftakt);
type Next = { readonly shot: Shot; readonly region: RegionKey; readonly left: number; /** Die ganze Einstellung statt ihres letzten Stücks */ readonly lang?: boolean };
/** Womit eine Einstellung einsteigt, in s: Ein nahes Bild endet, wo es am nächsten ist. */
const einstieg = ({ shot, lang }: Next): number => (lang || shot.auftakt ? 0 : Math.max(0, shot.dur - NAH));
/** Ein Vorschlag, zu dem gerade ein Weg gesucht wird, und von wo aus */
type Lauf = { readonly next: Next; readonly weg: Generator<void, Flug | null, void> };
type Flight = { readonly flug: Flug; readonly next: Next; /** Schärfentiefe beim Abheben */ readonly ap: number; t: number; /** Beginn der Abblende, wenn „weniger Bewegung“ den Flug abbricht */ fade: number };
/** Von hier hebt der Rundgang ab, wenn ihn jemand mitten in der freien Bewegung startet. */
const hier = (pos: THREE.Vector3, look: THREE.Vector3): Shot => {
  const p = pos.clone(), l = look.clone();
  return { id: 'hier', dur: 0, free: true, about: null, ap: 0, want: () => 0, frame: (_, __, pos, look) => { pos.copy(p); look.copy(l); } };
};

/**
 * Führt ohne Schnitt durch die Welt: heran an etwas, das gerade geschieht, ein Weilchen bleiben, aufsteigen, weiter.
 * Wohin, entscheidet jedes Mal das Los. Es bevorzugt, was lange nicht dran war, was nah ist und wo gerade etwas geschieht.
 * Für Seltenes bricht die Kamera früher auf, wenn sie noch rechtzeitig ankommt.
 * Mit „weniger Bewegung“ fliegt sie nicht. Dann blendet sie über und zeigt jede Gegend erst von weitem.
 */
export class Director {
  shot: Shot;
  /** Wo der Film gerade spielt */
  private region: RegionKey = 'stadt';
  /** So viele Einstellungen folgen hier noch */
  private left = STAY_TOWN;
  private readonly reel: Reel;
  private readonly all: readonly (readonly [RegionKey, Shot])[];
  /** Ankünfte in Gegenden, und die wievielte davon jede zuletzt war */
  private ankunft = 0;
  private readonly besucht = new Map<RegionKey, number>();
  /** Diese Gegenden waren seit dem letzten Blick über den ganzen Tisch dran. */
  private readonly runde = new Set<RegionKey>();
  private next: Next | null = null;
  private flight: Flight | null = null;
  /** Vorschläge für den nächsten Flug. Ihre Wege werden einer nach dem anderen geprüft, siehe `Lauf`. */
  private suche: Generator<Next, void, void> | null = null;
  private lauf: Lauf | null = null;
  /** Hält das Startbild den Rundgang noch fest? Und stieg er gerade erst auf, weil von unten kein Weg wegführte? */
  private hält = false;
  private oben = false;
  private t = 0;
  /** Hier stieg die Einstellung ein, siehe `einstieg` */
  private start = 0;
  /** Hier endet die Einstellung: nach `dur`, oder früher, wenn die Hauptfigur geht oder ein Ereignis ruft */
  private stop = 0;
  /** So lange steht schon etwas vor der Kamera, in s, und wann das zuletzt geprüft wurde */
  private zu = 0;
  private sah = 0;
  /** Seltenes, das schon dran war oder zu dem kein Flug rechtzeitig führt */
  private served = new Set<string>();
  /** Laufzeit des Films in Sekunden und wann eine Einstellung zuletzt kam */
  private clock = 0;
  private readonly last = new Map<string, number>();
  private begun = false;
  private readonly rng: () => number;
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private readonly probe = [new THREE.Vector3(), new THREE.Vector3()] as const;
  private sPos = new THREE.Vector3();
  private sLook = new THREE.Vector3();
  private readonly aim: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 1 };
  private guard: FilmGuard;
  private fresh = true;
  /** Begann diese Einstellung aus dem Dunkel? Nach einem Flug nicht. */
  private dark = true;
  /** Im ersten Bild nach einem Flug führt wieder der Wunschplatz, das Ausweichen kommt erst danach dazu. */
  private landed = false;
  /** 0…1 Abblende */
  veil = 1;
  still = false;

  constructor(reel: Reel, guard: FilmGuard, rng = makeRng(Date.now() & 0xffff)) {
    this.reel = reel;
    this.all = (Object.entries(reel) as [RegionKey, readonly Shot[]][]).flatMap(([k, l]) => l.map((s) => [k, s] as const));
    this.guard = guard;
    this.rng = rng;
    this.shot = reel.stadt![0]!;
    this.stop = this.shot.dur;
  }
  /** Die laufende Einstellung bleibt noch stehen: in diesem Bild kein Ende und kein Aufbruch */
  verweile(): void {
    const mitte = (this.start + this.shot.dur) / 2;
    if (this.t > mitte) this.t = mitte;
    this.stop = this.shot.dur;
    this.hält = true;
  }
  has(region: RegionKey): boolean {
    return !!this.reel[region]?.length;
  }
  /** Gegend, in der der Film gerade oder zuletzt spielt */
  get at(): RegionKey {
    return this.region;
  }
  get flying(): boolean {
    return this.flight !== null;
  }
  /** Wovon das Ortsschild spricht: Im Anflug schon von dem, was kommt. */
  get schild(): Shot {
    const f = this.flight;
    return f && f.t > f.flug.T * 0.6 ? f.next.shot : this.shot;
  }
  /** Aus dem Dunkel beginnen: mit einer bestimmten Einstellung, mit dem Fernbild einer Gegend oder mit jemandem, der nah ist und etwas tut */
  cut(w: World, to: { readonly shot?: string | undefined; readonly region?: RegionKey | undefined } = {}): void {
    this.begun = true;
    const [region, shot] = this.all.find(([, s]) => s.id === to.shot) ?? [];
    if (shot) return this.take({ shot, region: region!, left: 1, lang: true });
    if (to.region) return this.take({ ...this.open(w, to.region), left: STAY_CHOSEN });
    const erste = this.draw(this.reel.stadt!.filter((s) => s.erste).map((s) => [s, this.weight(w, s)]));
    this.take(erste ? { shot: erste, region: 'stadt', left: STAY_TOWN - 1 } : this.open(w, 'stadt'));
  }
  /** Von dort losfliegen, wo die Kamera steht. Mit `region` geht es dorthin, und der Rundgang bleibt länger. */
  heb(cam: THREE.PerspectiveCamera, look: THREE.Vector3, region?: RegionKey): void {
    this.begun = true;
    const da = regionAt(look.x, look.z);
    this.enter({ shot: hier(cam.position, look), region: region ?? (this.has(da) ? da : 'stadt'), left: region ? STAY_CHOSEN : 1 });
    this.sPos.copy(cam.position);
    this.sLook.copy(look);
    this.fresh = this.dark = false;
    this.veil = 0;
    // Ohne Flug wird das Bild erst dunkel.
    if (this.still) this.stop = FADE;
  }
  /** Schnitt aus dem Dunkel */
  private take(n: Next): void {
    this.enter(n);
    this.fresh = this.dark = true;
    this.veil = 1;
  }
  private enter(n: Next): void {
    const { shot, region, left, lang = false } = n;
    if (shot === WELT) this.runde.clear();
    else if (shot.dur) {
      if (region !== this.region || !this.ankunft) this.ankunft++;
      this.besucht.set(region, this.ankunft);
      this.runde.add(region);
    }
    this.last.set(shot.id, this.clock);
    if (shot.auftakt) this.last.set('totale', this.clock);
    if (shot.noch) this.served.add(shot.id);
    this.shot = shot;
    this.region = region;
    this.left = left;
    this.t = this.start = einstieg(n);
    this.stop = lang || !shot.auftakt || shot === WELT ? shot.dur : Math.min(shot.dur, WEIT);
    this.zu = 0;
    this.sah = this.t;
    this.next = this.flight = this.suche = this.lauf = null;
    this.oben = false;
  }
  private draw<T>(list: readonly (readonly [T, number])[]): T | null {
    let r = this.rng() * list.reduce((a, [, k]) => a + k, 0);
    return list.find(([, k]) => k > 0 && (r -= k) <= 0)?.[0] ?? null;
  }
  private seit(id: string): number {
    return this.clock - (this.last.get(id) ?? -Infinity);
  }
  private weight(w: World, s: Shot): number {
    // Seltenes ruft selbst, siehe `ruf`.
    if (s.noch || this.seit(s.auftakt ? 'totale' : s.id) < (s.pause ?? (s.auftakt ? 0 : PAUSE))) return 0;
    return Math.min(3, s.want(w)) * clamp(this.seit(s.id) / NEU, 0.05);
  }
  /** Dasselbe, dazu: Was nah ist und wohin sich der Blick wenig dreht, liegt besser am Weg. */
  private amWeg(w: World, s: Shot): number {
    const k = this.weight(w, s);
    if (!k) return 0;
    const [pos, look] = this.probe, von = viewOf(this.sPos, this.sLook);
    s.frame(einstieg({ shot: s, region: this.region, left: 0 }) / s.dur, w, pos, look);
    return k * Math.exp(-Math.hypot(look.x - von.x, look.z - von.z) / 90 - 1.2 * Math.abs(wrap(viewOf(pos, look).yaw - von.yaw)));
  }
  /** Los für eine Gegend: 0, solange sie erst kurz weg ist; was überfällig ist, geht vor. */
  private los(w: World, k: RegionKey): number {
    if (k === this.region) return 0;
    const her = this.ankunft - (this.besucht.get(k) ?? ANDERE - SPÄT);
    if (her < ANDERE) return 0;
    const was = Math.max(0, ...this.reel[k]!.filter((s) => !s.auftakt).map((s) => this.weight(w, s)));
    return was && (her - ANDERE + 1) ** 2 * (1 + was) * Math.exp(-distanceTo(boundsOf(k), this.sLook.x, this.sLook.z) / 60) * (her >= SPÄT ? 1000 : 1);
  }
  /** Was als Nächstes in Frage kommt, das Beste nicht immer zuerst. Das Los hängt daran, wo die Kamera steht und was gerade geschieht. */
  private *ziele(w: World): Generator<Next, void, void> {
    if (REGIONS.every(({ key }) => !this.has(key) || this.runde.has(key))) {
      yield { shot: WELT, region: this.region, left: 0 };
      this.runde.clear();
    }
    let orte = REGIONS.map((r) => r.key).filter((k) => this.has(k));
    for (let ort = this.left > 0 ? this.region : null; (ort ??= this.draw(orte.map((k) => [k, this.los(w, k)]))); ort = null) {
      const k = ort, left = k === this.region ? this.left - 1 : k === 'stadt' ? STAY_TOWN - 1 : this.rng() < NOCHMAL ? 1 : 0;
      let list = this.reel[k]!.filter((s) => !s.auftakt);
      for (let i = 0, shot; i < VERSUCHE && (shot = this.draw(list.map((s) => [s, this.amWeg(w, s)]))); i++) {
        yield { shot, region: k, left };
        list = list.filter((s) => s !== shot);
      }
      orte = orte.filter((q) => q !== k);
    }
  }
  private open(w: World, region: RegionKey): Next {
    const list = this.reel[region]!.filter((s) => s.auftakt);
    return { shot: this.draw(list.map((s) => [s, this.weight(w, s)])) ?? list[0]!, region, left: region === 'stadt' ? STAY_TOWN : 1 };
  }
  /** Ohne Flug: In eine andere Gegend führt ein Fernbild, sonst wüsste niemand, wo er ist. */
  private choose(w: World, cam: THREE.PerspectiveCamera): Next {
    for (const n of this.ziele(w)) {
      if (n.shot === WELT) return n;
      if (n.region !== this.region || !this.shot.dur) return { ...this.open(w, n.region), ...(this.left > 1 && !this.shot.dur && { left: this.left }) };
      if (this.clear(n, w, cam)) return n;
    }
    return this.open(w, this.region);
  }
  /** Lieber auslassen als über ein Hindernis hinweg von oben schauen */
  private clear(n: Next, w: World, cam: THREE.PerspectiveCamera): boolean {
    if (frei(n.shot)) return true;
    const [pos, look] = this.probe;
    n.shot.frame(einstieg(n) / n.shot.dur, w, pos, look);
    return this.guard.sees(pos, look, cam);
  }
  /** Beginnt, einen ruhigen Weg durch freie Luft dorthin zu suchen. */
  private plane(next: Next, w: World, cam: THREE.PerspectiveCamera): void {
    const pos = new THREE.Vector3(), look = new THREE.Vector3(), { shot } = next;
    shot.frame(einstieg(next) / shot.dur, w, pos, look);
    this.lauf = { next, weg: this.guard.suche(viewOf(cam.position, this.sLook), pos, look, cam, frei(shot), shot.flott?.(w)) };
  }
  /** Ein Häppchen dieser Suche. Hebt ab, sobald ein Weg gefunden ist. */
  private prüfe({ next, weg }: Lauf, w: World, cam: THREE.PerspectiveCamera): void {
    const r = this.guard.weiter(weg), { shot } = next;
    if (!r.done) return;
    this.lauf = null;
    const flug = r.value;
    if (!flug || flug.T > (shot.noch?.(w) ?? Infinity) - LOHNT) {
      if (shot.noch) this.served.add(shot.id);
      return;
    }
    // Die Einstellung ging während der Suche weiter: Der Bogen beginnt, wo die Kamera jetzt steht.
    const { from } = flug.arc, da = viewOf(cam.position, this.sLook);
    Object.assign(from, da, { yaw: from.yaw + wrap(da.yaw - from.yaw) });
    this.guard.übernimm();
    this.sPos.copy(cam.position);
    this.flight = { flug, next, ap: this.shot.ap ?? AP, t: 0, fade: -1 };
    // Länger nicht: Wer gefilmt wird, soll nicht seinen Tag verpassen.
    shot.halte?.(w, flug.T + BLEIBT);
  }
  /** Führt von hier unten kein Weg irgendwohin, dann erst einmal hinauf und zurück, ein wenig zur Seite. */
  private *hinauf(): Generator<Next, void, void> {
    const da = viewOf(this.sPos, this.sLook), pos = new THREE.Vector3(), look = new THREE.Vector3();
    for (const dist of [32, 55]) for (const dreh of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.7]) {
      standOf({ ...da, yaw: da.yaw + dreh, pitch: 0.46, dist: Math.max(dist, da.dist * 1.2) }, pos, look);
      yield { shot: hier(pos, look), region: this.region, left: this.left };
    }
  }
  /** Seltenes, das gerade geschieht. Jedes unterbricht den Rundgang höchstens einmal, solange es dauert. */
  private ruf(w: World): Next | null {
    for (const [, s] of this.all) if (s.noch && s.noch(w) <= 0) this.served.delete(s.id);
    const [region, shot] = this.all.filter(([, s]) => s.noch && (s.still ?? this.still) === this.still && !this.served.has(s.id) && s.noch(w) > LOHNT && this.seit(s.id) >= (s.pause ?? 0)).sort((x, y) => y[1].want(w) - x[1].want(w))[0] ?? [];
    return shot ? { shot, region: region!, left: 0, lang: true } : null;
  }
  update(dt: number, w: World, cam: THREE.PerspectiveCamera): { focus: number; aperture: number; look: THREE.Vector3 } {
    this.clock += dt;
    if (!this.begun) this.cut(w);
    if (this.flight) this.fly(this.flight, dt, w);
    if (!this.flight) this.film(dt, w, cam);
    // Der Flug übernimmt weich aus der Fahrt und hält sich dann genau an den geprüften Bogen.
    const f = this.flight, cut = this.fresh, k = cut || this.landed ? 1 : 1 - Math.exp(-dt * (f ? 2.6 + 9 * f.t * f.t : 2.6));
    this.fresh = this.landed = false;
    this.sPos.lerp(this.pos, k);
    this.sLook.lerp(this.look, k);
    cam.position.copy(this.sPos);
    if (!f) this.guard.apply(cam.position, this.sLook, cam, dt, cut, frei(this.shot), this.still);
    cam.lookAt(this.sLook);
    // Unterwegs ist alles scharf. Beim Abheben und Landen kommt die Schärfe allmählich.
    const u = f ? f.t / f.flug.T : 0, aperture = f ? lerp(f.ap, 0, smooth(0, 0.2, u)) + lerp(0, f.next.shot.ap ?? AP, smooth(0.8, 1, u)) : (this.shot.ap ?? AP);
    return { focus: cam.position.distanceTo(this.sLook), aperture, look: this.sLook };
  }
  private film(dt: number, w: World, cam: THREE.PerspectiveCamera): void {
    this.t += dt;
    // Wer jemandem folgt, gerät hinter Häuser, um die kein Ausweichen herumführt. Dann lieber gleich weiter.
    if (this.t - this.sah > 0.4) {
      this.zu = !frei(this.shot) && this.guard.blind(cam.position, this.sLook, cam) ? this.zu + this.t - this.sah : 0;
      this.sah = this.t;
    }
    const { hält } = this, da = this.t - this.start, genug = !hält && da > BLEIBT;
    this.hält = false;
    const ruf = genug && !this.shot.noch ? this.ruf(w) : null, früh = !hält && ((genug && ((!!this.shot.alive && !this.shot.alive(w)) || this.zu > 0.5)) || (da > 3 && this.zu > VERSTELLT));
    if (this.still) {
      if (früh) this.stop = Math.min(this.stop, this.t + FADE);
      if (this.t >= this.stop - FADE) this.next ??= ruf ?? this.choose(w, cam);
    } else if (!this.next && !hält) {
      if (this.lauf) this.prüfe(this.lauf, w, cam);
      else if (ruf) this.plane(ruf, w, cam);
      else if (früh || this.t >= this.stop - VORHER) {
        const n = (this.suche ??= this.ziele(w)).next();
        if (!n.done) this.plane(n.value, w, cam);
        else if (!this.oben) (this.oben = true), (this.suche = this.hinauf());
        // Von hier führt auch hinauf kein Weg.
        else this.stop = this.t + FADE, this.next = this.choose(w, cam);
      }
      if (this.flight) return this.fly(this.flight, 0, w);
    }
    if (this.next && this.t >= this.stop) this.take(this.next);
    this.veil = Math.max(this.dark ? 1 - smooth(0, FADE, this.t - this.start) : 0, this.next ? smooth(this.stop - FADE, this.stop, this.t) : 0);
    this.shot.frame(this.still ? 0.5 : clamp(this.t / this.shot.dur), w, this.pos, this.look);
  }
  private fly(f: Flight, dt: number, w: World): void {
    f.t += dt;
    if (this.still && f.fade < 0 && f.t < f.flug.T - FADE) f.fade = f.t;
    this.veil = f.fade < 0 ? 0 : smooth(0, FADE, f.t - f.fade);
    if (this.veil >= 1) return this.take(f.next);
    // Wer angeflogen wird, geht unterwegs weiter.
    const { shot } = f.next, { to } = f.flug.arc;
    shot.frame(einstieg(f.next) / shot.dur, w, this.pos, this.look);
    const z = this.guard.ziel(this.pos, this.look, frei(shot));
    Object.assign(to, z, { yaw: to.yaw + wrap(z.yaw - to.yaw) });
    f.flug.at(f.t, this.aim);
    standOf(this.aim, this.pos, this.look);
    if (f.t < f.flug.T) return;
    // Gelandet: Ab hier führt die Einstellung. Ihren Abstand zum freien Platz hält der Wächter schon.
    this.enter(f.next);
    this.dark = false;
    this.landed = true;
  }
}
