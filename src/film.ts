import * as THREE from 'three';
import { clamp, lerp, makeRng, smooth } from './core/math.ts';
import { pose } from './core/path.ts';
import { shots } from './regions/all-shots.ts';
import { dolly, orbit, selten, type Shot } from './regions/shots.ts';
import { DAUER } from './sim/feuerwerk.ts';
import { führVor, vorführung } from './regions/vorfuehren.ts';
import { BESUCH } from './regions/klemmenau/katzenwarte/haltungen.ts';
import { Events } from './sim/events.ts';
import { besuchsart } from './sim/stories/katze.ts';
import type { World } from './sim/world.ts';
import type { View } from './view/camera/arc.ts';
import { standOf, viewOf, wrap, type FilmGuard, type Flug } from './view/camera/film-guard.ts';
import { HALF_X } from './world/layout.ts';
import { REGIONS, regionAt, type RegionKey } from './world/table/regions.ts';

const o = pose();

/** Bleibt bei dem Lieferwagen, mit dem sie begann, auch wenn er unterwegs parkt. */
function paket(): Shot {
  let nr = -1, seen = -Infinity;
  return {
    id: 'paket', dur: 19, about: null, ap: 1.1, want: (w) => (w.traffic.cars.some((c) => c.kind === 'lieferwagen' && !c.parked) ? 1.2 : 0),
    frame: (u, w, p, l) => {
      // Eine Sekunde ohne Bild heißt: neu begonnen.
      if (nr < 0 || Math.abs(w.time - seen) > 1) nr = Math.max(0, w.traffic.cars.findIndex((q) => q.kind === 'lieferwagen' && !q.parked));
      seen = w.time;
      const van = w.traffic.cars[nr]!;
      const m = w.people.couriers[van.id];
      w.traffic.pose(van, o);
      if (m?.visible) l.set((o.x + m.x) / 2, 1, (o.z + m.z) / 2);
      else l.set(o.x, 1, o.z);
      // Hinter ihm her auf dem Weg, den er gerade gefahren ist: Dort steht kein Haus, auch nicht an der Ecke.
      w.traffic.point(van, van.body + 9 - u * 2.5, o);
      p.set(o.x, 4.4, o.z);
    },
  };
}
/** So lange nach dem Abheben schaut die Kamera ihm noch nach, in s */
const NACHSCHAUEN = 6;
/** So lange vor dem Abheben landet sie bei ihm, in s. Länger ändert sich beim Laden wenig. */
const ZUSCHAUEN = 8;
/** So weit vor den Schlitten zielt der Blick im Flug, damit die Hirsche nicht aus dem Bild ragen */
const VORAUS = 1.6;
/** Beim Laden steht die Kamera schräg über dem Schlitten: Weihnachtsmann, Hirsche und Päckchenstapel sind im Bild, auch hochkant. Weiter außen schöbe sich der Fels davor, weiter links eine Laterne. Hebt er ab, tritt sie zurück und schaut ihm nach, wie er über die Dächer zieht. */
const LADEN = { p: [-49, 7.6, 64], l: [-60.6, 1.7, 56], /** Von hier schaut sie ihm nach */ nach: [-46, 10, 69] } as const;
function schlitten(): Shot {
  const laden = (w: World): { von: number; bis: number } => w.weihnachtsmann.fahrt!.laden, belädt = (w: World): boolean => { const { fahrt: f, t } = w.weihnachtsmann; return !!f && t > laden(w).von - 18 && t < laden(w).bis + NACHSCHAUEN; };
  return {
    id: 'schlitten', dur: 60, about: null, ap: 0.7, free: true, pause: 0, still: false,
    // Es lohnt sich nur, wer nach der Landung noch ein paar Päckchen fliegen sieht. In der Luft ruft er niemanden mehr. Vorher steht er noch in der Halle: Wer jetzt losfliegt, kommt zum Laden gerade recht.
    ...selten(60, (w) => (belädt(w) ? laden(w).bis + 2 - w.weihnachtsmann.t : 0)), alive: belädt, bald: (w) => laden(w).bis - ZUSCHAUEN - w.weihnachtsmann.t,
    // Er wartet in der Halle auf die Kamera, nicht sie auf ihn. Eine Bitte gilt eine Sekunde, darum lässt sie ihn so viel früher los.
    warte: (w, an, spät) => {
      if (w.weihnachtsmann.jetzt?.art !== 'halle') return false;
      const { fahrt: f, gast, gerufen, t } = w.weihnachtsmann, da = f ? laden(w).bis - ZUSCHAUEN - t + 1 : 0;
      if (f && !gast && !gerufen && (an > da || spät < da)) w.weihnachtsmann.bleib();
      return true;
    },
    frame: (_, w, p, l) => {
      const { fahrt: f, lage: g, t } = w.weihnachtsmann, ab = f ? t - laden(w).bis : NACHSCHAUEN, k = smooth(-0.5, 5, ab), mit = smooth(-1, 2, ab);
      // Bis zum Ende des Ladens gilt der Blick dem Platz, auch wenn er erst noch kommt. Dann geht er sofort mit dem Schlitten.
      const [px, py, pz] = LADEN.p, [lx, ly, lz] = LADEN.l, [nx, ny, nz] = LADEN.nach;
      l.set(lerp(lx, g.x + Math.sin(g.kurs) * VORAUS, mit), lerp(ly, g.y + 1.2, mit), lerp(lz, g.z + Math.cos(g.kurs) * VORAUS, mit));
      p.set(lerp(px, nx, k), lerp(py, ny, k), lerp(pz, nz, k));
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
  // Ist die Kamera da, fährt er frei am Bahnübergang vorbei. Danach stehen erst die Umladehalle und dann die Fabrik davor.
  {
    id: 'zug', dur: 20, about: 'fahrzeug:zug-0', ap: 0.9, want: (w) => (w.rail.trains[0]!.edge === 'front' && w.rail.trains[0]!.s > 20 && w.rail.trains[0]!.s < 60 ? 2 : 0), alive: (w) => w.rail.trains[0]!.edge === 'front' && w.rail.trains[0]!.s < 178,
    frame: (u, w, p, l) => {
      w.rail.carPose(w.rail.trains[0]!, 1, o);
      l.set(o.x, 1.4, o.z);
      p.set(o.x + o.dx * (12 - u * 14) - o.dz * 15, 5.5 + u * 3, o.z + o.dz * (12 - u * 14) + o.dx * 15);
    },
  },
  paket(),
  dolly('katze', 14, [HALF_X - 42, 24, 49], [HALF_X - 36, 21, 44], [HALF_X + 9, 13, 20], [HALF_X + 11, 13, 20], selten(1000, (w) => (w.events.t.katze! >= 0 ? BESUCH[besuchsart(w)].fort - w.events.t.katze! : 0)), { about: null }),
  orbit('strom', 26, [-6, 2, 8], 100, 38, 34, -0.2, 0.25, { want: (w) => (w.power.out ? 6 : 0), alive: (w) => w.power.out }, { free: true, about: 'person:elektrikerin-volta' }),
  dolly('polarlicht', 13, [-12, 14, 96], [6, 16, 97], [-1, 33, -40], [5, 34, -40], selten(30, (w) => (w.events.t.polarlicht! >= 0 ? Events.duration('polarlicht') - 8 - w.events.t.polarlicht! : 0)), { about: null }),
  // Vom Bastelzimmer aus übers Meer, die Stadt dahinter: So sind Raketen, Spiegelung und Zuschauer zusammen im Bild.
  dolly('feuerwerk', 30, [-46, 16, 298], [-25, 20, 309], [-19, 24, 110], [-17, 23, 110], selten(40, (w) => (w.events.t.feuerwerk! >= 0 ? DAUER - w.events.t.feuerwerk! : 0)), { about: null, free: true }),
  schlitten(),
  schlittenStill,
];
/** Einstellungen je Gegend, nur eingeschaltete */
export type Reel = Partial<Readonly<Record<RegionKey, readonly Shot[]>>>;
export const makeShots = (): Reel => ({ ...shots, stadt: [...wide, ...shots.stadt!] });

const FADE = 0.9;
/** Schärfentiefe, wo eine Einstellung nichts anderes sagt */
const AP = 0.85;
/** So viele nahe Einstellungen zeigt der Rundgang in einer Gegend nacheinander: drei, bei Tag manchmal vier, damit er mehr schaut als reist. Nach „Tour von hier“ mehr. */
const STAY = 3, STAY_CHOSEN = 5, NOCHMAL = 0.3;
/** So lange dauern Fernbild und nahes Bild, in s */
const WEIT = 7, NAH = 17;
/** So viele andere Gegenden kommen mindestens, ehe eine wiederkehrt. Wer noch gar nicht dran war, wiegt wie nach so vielen. */
const ANDERE = 3, NEULING = 7;
/** So lange kommt keine Stelle ein zweites Mal, und nach dieser Zeit gilt eine Einstellung wieder als neu, in s. */
const PAUSE = 720, NEU = 1500;
/** So viel Zeit, in s, und so viele andere Halte liegen mindestens dazwischen, ehe eine Stelle wiederkehrt. Wer oft „Weiter“ tippt, hat in Minuten viel gesehen, darum zählt beides. */
type Ruhe = { readonly zeit: number; readonly halte: number };
const EGAL: Ruhe = { zeit: 0, halte: 0 };
/** Die strengste zuerst. Erst wenn sonst nichts mehr übrig ist, genügt die nächste. */
const RUHEN: readonly Ruhe[] = [{ zeit: PAUSE, halte: 24 }, { zeit: 150, halte: 12 }, { zeit: 0, halte: 12 }, { zeit: 150, halte: 0 }, { zeit: 0, halte: 4 }];
/** Wen ein Tipp auf „Weiter“ schon im Anflug übersprang, den hat niemand richtig gesehen: Er darf um so viel früher wiederkommen. */
const VERPASST: Ruhe = { zeit: PAUSE / 2, halte: 6 };
/** Brach sie den Flug schon in der ersten Hälfte ab, war vom Ziel noch nichts zu sehen: Es ist nicht verbraucht, kommt nur nicht in den nächsten zwei Minuten. */
const UNGESEHEN: Ruhe = { zeit: PAUSE - 120, halte: RUHEN[0]!.halte };
/** „Weiter“ bricht einen Flug erst so lange nach dem Abheben ab, und nur, wenn der Tipp davor schon so lange her ist, in s. Kinder hämmern: Sonst käme sie nie in Fahrt. */
const JUNG = 0.6, HÄMMERT = 0.6;
/** So lange läuft ein Flug aus, den „Weiter“ abbricht, in s. */
const AUSLAUF = 1.8;
/** Was näher beisammen liegt, ist dieselbe Stelle, auch in einer anderen Einstellung. */
const STELLE = 6;
/** Ein Flug, der so viel länger dauert als ein anderer, kommt nur ein Drittel so oft vor, in s. */
const EILE = 1.17;
/** Erste Antwort so lange nach der Landung, jede weitere so viel später, in s (`Shot.zeigt`). Hinter dem Startbild braucht es länger, bis der Blick frei ist. */
const ERSTE = 1.4, NOCH_EINE = 2.4, STARTBILD = 1.6;
/** So viele Einstellungen probiert der Rundgang in einer Gegend, ehe er sich eine andere sucht. */
const VERSUCHE = 4;
/** Steckt die Kamera selbst fest, blendet sie nach so vielen Suchen lieber aus. */
const FEST = 2;
/** So lange bleibt die Kamera nach jeder Landung mindestens, auch wenn anderswo etwas ruft, und so viel früher sucht sie schon den nächsten Weg, in s. */
const BLEIBT = 7, VORHER = 1;
/** Wen sie anfliegt, den bittet sie, nach der Landung so lange zu bleiben, in s: fast das ganze Bild lang. */
const VERWEILT = 14;
/** Nach dem Startbild so lange, in s: Die Einstellung lief dahinter schon. */
const ANFANG = 3;
/** Ist die Hauptfigur fort, bleibt sie nur noch so lange, in s. Ein stiller Ort, dessen Antwort vorbei ist, wird so lange gezeigt. */
const FORT = 3, STILL = 9;
/** So hoch ist jemand im ersten Bild mindestens, als Anteil der Bildhöhe, und so weit vom Rand entfernt, unten über den Knöpfen des Startbilds. Kleiner fällt er vor Buden und Bergen nicht auf. */
const NAH_GENUG = 0.12, INNEN = 0.85, UNTEN = -0.6;
/** Ist hinter dem Startbild so lange niemand mehr im Bild, sucht sie sich ein anderes, in s. */
const VERLASSEN = 3;
/** Steht so lange etwas vor der Kamera, geht sie doch früher weiter, in s. */
const VERSTELLT = 2.5;
/** So viel länger als nötig darf ein Flug zu etwas dauern, das erst noch beginnt, wenn das Bild davor schon zu Ende ist; vorher nur halb so viel. */
const GEMÄCHLICH = 1.2;
/** So viel vor dem Ende eines Bildes will sie zu dem aufbrechen, das auf sie wartet, und so lange danach gibt sie es auf, in s. Dazwischen gleicht sie aus, was die Schätzung danebenlag. */
const PUFFER = 3, ÜBERZOGEN = 1;
/** Seltenes lohnt sich nur, wenn nach der Landung noch so viele Sekunden bleiben. */
const LOHNT = 8;
/** So viele Bilder vor derselben Kulisse zeigt er je Besuch (`Shot.kulisse`). */
const KULISSE = 2;
/** Schmaler ist das Bild hochkant. */
const HOCHKANT = 0.8;
/** Ein Auftakt hält seinen Weg selbst frei, sonst schwenkt das Fernbild um jeden Giebel vor der Bildmitte. */
const frei = (s: Shot): boolean => !!(s.free || s.auftakt);
type Next = { readonly shot: Shot; readonly region: RegionKey; readonly left: number; /** Die ganze Einstellung statt ihres letzten Stücks */ readonly lang?: boolean; /** Kein Aufbruch: Wie lange dauerte der Flug, wenn dieses Bild zu Ende geht? */ readonly probe?: true };
/** Womit eine Einstellung einsteigt, in s: Ein nahes Bild endet, wo es am nächsten ist. */
const einstieg = ({ shot, lang }: Next): number => (lang || shot.auftakt ? 0 : Math.max(0, shot.dur - NAH));
/** Ein Vorschlag, zu dem gerade ein Weg gesucht wird, und von wo aus */
type Lauf = { readonly next: Next; readonly weg: Generator<void, Flug | null, void>; /** Gefunden, aber das Auslaufen des vorigen Flugs käme dabei irgendwo zu nah heran */ readonly flug?: Flug };
type Flight = { readonly flug: Flug; readonly next: Next; /** Schärfentiefe beim Abheben */ readonly ap: number; /** Der abgebrochene Flug davor, in den dieser hineinläuft */ readonly aus: Auslauf | null; t: number; /** Beginn der Abblende, wenn „weniger Bewegung“ den Flug abbricht */ fade: number };
/** Der Rest eines abgebrochenen Flugs: Auf seinem geprüften Bogen wird die Kamera sanft langsamer. Bis dahin legt sich der neue Flug schon darüber, so biegt sie ab, ohne anzuhalten. */
type Auslauf = { /** Wo sie nach so vielen Sekunden wäre */ readonly at: (t: number, pos: THREE.Vector3, look: THREE.Vector3) => void; readonly pos: THREE.Vector3; readonly look: THREE.Vector3; /** So lange war sie davor schon in der Luft */ readonly flog: number; /** und so lange läuft er schon aus */ t: number };
/** So lange fliegt sie ungefähr von einem Blick zum anderen, in s: gemessen an hundert Flügen, auf etwa drei Sekunden genau */
const dauert = (a: View, b: View): number => 5.4 + 0.63 * Math.sqrt(Math.hypot(b.x - a.x, b.z - a.z)) + 2.9 * Math.abs(wrap(b.yaw - a.yaw));
/** Von hier hebt der Rundgang ab, wenn ihn jemand mitten in der freien Bewegung startet. */
const hier = (pos: THREE.Vector3, look: THREE.Vector3): Shot => {
  const p = pos.clone(), l = look.clone();
  return { id: 'hier', dur: 0, free: true, about: null, ap: 0, want: () => 0, frame: (_, __, pos, look) => { pos.copy(p); look.copy(l); } };
};

/**
 * Führt ohne Schnitt durch die Welt: heran an etwas, das gerade geschieht, ein Weilchen bleiben, aufsteigen, weiter.
 * Wohin, entscheidet jedes Mal das Los. Es bevorzugt, was lange nicht dran war, wohin es nicht weit ist und wo gerade etwas geschieht. Was gerade nichts hermacht, kommt nicht vor (`want` 0), auch wenn dann eine Gegend ausfällt.
 * Für Seltenes bricht die Kamera früher auf, wenn sie noch rechtzeitig ankommt.
 * Mit „weniger Bewegung“ fliegt sie nicht. Dann blendet sie über und zeigt jede Gegend erst von weitem.
 */
export class Director {
  shot: Shot;
  /** Wo der Film gerade spielt */
  private region: RegionKey = 'stadt';
  /** So viele Einstellungen folgen hier noch */
  private left = STAY;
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
  /** So lange fliegt sie von hier zu dem, was ruft oder auf sie wartet, sobald ein Weg dorthin gefunden ist. null: noch nicht gesucht */
  private anflug: number | null = null;
  /** Hält das Startbild den Rundgang noch fest? Und stieg er gerade erst auf, weil von unten kein Weg wegführte? */
  private hält = false;
  private oben = false;
  /** Jemand tippte „Weiter“: Sie bricht auf, sobald sie einen Weg hat. */
  private drängt = false;
  /** Der letzte Tipp darauf, in s der Laufzeit */
  private getippt = -Infinity;
  /** Sie flog gerade noch, siehe `Auslauf`. */
  private aus: Auslauf | null = null;
  private blende = 0;
  /** So viele Suchen scheiterten daran, dass die Kamera feststeckt */
  private fest = 0;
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
  /** Laufzeit des Films in Sekunden, Zahl der Halte, und wann und als wievielter eine Einstellung zuletzt kam */
  private clock = 0;
  private nr = 0;
  private readonly last = new Map<string, { readonly zeit: number; readonly nr: number }>();
  /** Kulissen der Bilder dieses Besuchs */
  private kulissen: readonly string[] = [];
  /** Ist das Bild gerade hochkant? */
  private hoch = false;
  /** Wohin nahe Einstellungen zuletzt schauten, und wann */
  private stellen: { readonly x: number; readonly z: number; readonly zeit: number; readonly nr: number }[] = [];
  /** Steht der Blick nach der Landung schon in `stellen`? */
  private gemerkt = false;
  /** So viele Antworten hat der Ort in dieser Einstellung schon gezeigt */
  private gezeigt = 0;
  /** So lange schaut jemand dieser Einstellung schon zu, in s: Hinter dem Startbild zählt es nicht. */
  private gesehen = 0;
  /** Seit wann es wieder ruht, in `t` */
  private ruhtSeit = 0;
  /** War bei der Landung niemand mehr da? Dann geht es gleich weiter. */
  private leer = false;
  /** So lange ist hinter dem Startbild schon niemand mehr im Bild, in s */
  private allein = 0;
  /** Die Linse, durch die gerade geschaut wird, zum Probeblicken */
  private readonly auge = new THREE.PerspectiveCamera(32, 16 / 9);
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
    this.hält = true;
    // Es wechselt gerade zu einem Bild, in dem wieder jemand ist.
    if (this.next) return;
    // Danach bleibt noch Zeit für das meiste der Fahrt, und der Weihnachtsmann kann schon als Nächster dran sein.
    this.t = Math.min(this.t, this.start + (this.shot.dur - this.start) / 4);
    this.stop = this.shot.dur;
  }
  /** Wo die Einstellung die Kamera haben will, nach dem Anteil `u` ihrer Dauer */
  private bild(s: Shot, u: number, w: World, pos: THREE.Vector3, look: THREE.Vector3): void {
    ((this.hoch && s.hochkant) || s.frame)(u, w, pos, look);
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
    this.take(this.erste(w) ?? this.open(w, 'stadt'));
  }
  /** Der erste Blick (`Shot.erste`): jemand ist nah im Bild und tut etwas, gleich und auch noch, wenn die Kamera hinter dem Startbild wartet. */
  private erste(w: World): Next | null {
    const [pos, look] = this.probe, belebt = (s: Shot): boolean => s.erste === 3 || [0, 1 / 4].every((k) => {
      const an = einstieg({ shot: s, region: this.region, left: 0 }) / s.dur;
      this.bild(s, this.still ? 0.5 : lerp(an, 1, k), w, pos, look);
      return this.jemand(w, pos, look, true);
    });
    const offen = this.all.filter(([, s]) => s.erste && s !== this.shot && s.want(w) > 0 && belebt(s)), rang = Math.min(...offen.map(([, s]) => s.erste!));
    const wahl = this.draw(offen.filter(([, s]) => s.erste === rang).map((e) => [e, this.weight(w, e[1], EGAL)]));
    return wahl && { shot: wahl[1], region: wahl[0], left: STAY - 1 };
  }
  /** Ist von hier aus jemand nah und frei zu sehen, der wach ist? `bleibt`: Wer geht, zählt nicht, er ist gleich fort. */
  private jemand(w: World, pos: THREE.Vector3, look: THREE.Vector3, bleibt = false): boolean {
    const { auge } = this, q = new THREE.Vector3(), hoch = Math.tan((auge.fov * Math.PI) / 360) * 2;
    auge.position.copy(pos);
    auge.lookAt(look);
    auge.updateMatrixWorld();
    auge.updateProjectionMatrix();
    const da = (x: number, y: number, z: number): boolean => {
      if (1.25 / (q.set(x, y + 0.8, z).distanceTo(pos) * hoch) < NAH_GENUG) return false;
      q.project(auge);
      return q.z < 1 && Math.max(Math.abs(q.x), q.y) < INNEN && q.y > UNTEN && this.guard.sieht(pos, { x, y: y + 0.8, z });
    };
    return w.people.list.some((p) => p.visible && !(bleibt && p.pose === 'geh') && da(p.x, p.y, p.z)) || w.workshop.elves.some((e) => e.visible && !e.asleep && da(e.x, e.y, e.z));
  }
  /** Hinter dem Startbild vergehen in einer Minute zwei Stunden. Sind alle heimgegangen, blendet sie zu jemand anderem über. */
  private wacht(dt: number, w: World): void {
    const { shot } = this;
    if (!shot.erste || this.next) return;
    this.allein = (shot.erste === 3 ? shot.want(w) > 0 : (shot.alive?.(w) ?? true) && this.jemand(w, this.sPos, this.sLook)) ? 0 : this.allein + dt;
    if (this.allein < VERLASSEN) return;
    this.allein = 0;
    this.next = this.erste(w);
    if (this.next) this.stop = this.t + FADE;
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
  /** Sofort weiter zum nächsten Ort, auch mitten im Flug. Sucht sie schon den Weg dorthin, hebt sie gerade erst ab oder hämmert jemand, ändert ein weiterer Tipp nichts. */
  weiter(w: World): void {
    const f = this.flight, hämmert = this.clock - this.getippt < HÄMMERT;
    this.getippt = this.clock;
    if (this.next || this.drängt || (f && (this.still || hämmert || f.t < JUNG))) return;
    if (f) this.brichAb(f, w);
    this.drängt = true;
    if (this.still) this.stop = Math.min(this.stop, this.t + FADE);
  }
  private brichAb(f: Flight, w: World): void {
    const { shot, region, left } = f.next, gesehen = f.t > f.flug.T / 2, erlass = gesehen ? VERPASST : UNGESEHEN, ab = f.t, flog = f.aus ? f.aus.flog + f.aus.t : ab, [pos, look] = this.probe;
    this.bild(shot, einstieg(f.next) / (shot.dur || 1), w, pos, look);
    if (shot.noch || gesehen) this.vermerke(shot, region, shot.noch ? EGAL : erlass);
    else if (shot.dur) this.last.set(shot.id, this.wann(erlass));
    if (shot.dur && !shot.auftakt) this.stellen.push({ x: look.x, z: look.z, ...this.wann(erlass) });
    const alt: Flight = { ...f, aus: f.aus && { ...f.aus } }, war = alt.aus?.t ?? 0, at = (t: number, p: THREE.Vector3, l: THREE.Vector3): void => {
      const x = clamp(t / AUSLAUF), dt = AUSLAUF * (x - x ** 3 + x ** 4 / 2);
      if (alt.aus) alt.aus.t = war + dt;
      alt.t = ab + dt;
      this.fliegt(alt, p, l);
    };
    const aus: Auslauf = { at, pos: new THREE.Vector3(), look: new THREE.Vector3(), flog, t: 0 };
    at(AUSLAUF, aus.pos, aus.look);
    this.enter({ shot: { id: 'hier', dur: 0, free: true, about: null, ap: this.blende, want: () => 0, frame: (_, __, p, l) => at(aus.t, p, l) }, ...(gesehen ? { region, left } : { region: this.region, left: 0 }) });
    this.aus = aus;
    this.fresh = this.dark = false;
  }
  /** Wo die Kamera auf diesem Flug gerade ist, samt dem Rest des vorigen */
  private fliegt({ flug, t, aus }: Flight, pos: THREE.Vector3, look: THREE.Vector3): void {
    flug.at(t, this.aim);
    standOf(this.aim, pos, look);
    if (!aus || aus.t >= AUSLAUF) return;
    const p = new THREE.Vector3(), l = new THREE.Vector3();
    aus.at(aus.t, p, l);
    pos.add(p).sub(aus.pos);
    look.add(l).sub(aus.look);
  }
  /** Ist auch dort Luft, wo sich der neue Flug und das Auslaufen des alten überlagern? */
  private passt(flug: Flug, aus: Auslauf, f: Omit<Flight, 'flug' | 'aus' | 't'>): boolean {
    const pos = new THREE.Vector3(), look = new THREE.Vector3(), weg: THREE.Vector3[] = [];
    for (let t = 0; aus.t + t < AUSLAUF; t += 0.05) this.fliegt({ ...f, flug, t, aus: { ...aus, t: aus.t + t } }, pos, look), weg.push(pos.clone());
    return this.guard.luft(weg);
  }
  /** Schnitt aus dem Dunkel */
  private take(n: Next): void {
    this.merke();
    this.enter(n);
    this.fresh = this.dark = true;
    this.veil = 1;
  }
  /** Wohin sie nach der Landung und beim Verlassen schaut: Dorthin kommt sie so bald nicht wieder. */
  private merke(): void {
    if (this.shot.dur && !this.shot.auftakt) this.stellen = [...this.stellen.filter((q) => this.ruht(q, RUHEN[0]!)), { x: this.sLook.x, z: this.sLook.z, zeit: this.clock, nr: this.nr }];
  }
  private enter(n: Next): void {
    const { shot, region, left, lang = false } = n;
    this.vermerke(shot, region);
    this.kulissen = [...(region === this.region ? this.kulissen : []), ...(shot.kulisse ? [shot.kulisse] : [])];
    this.shot = shot;
    this.region = region;
    this.left = left;
    this.t = this.start = einstieg(n);
    this.stop = lang || !shot.auftakt || shot === WELT ? shot.dur : Math.min(shot.dur, WEIT);
    this.zu = this.gezeigt = this.gesehen = this.allein = 0;
    this.gemerkt = this.leer = false;
    this.sah = this.ruhtSeit = this.t;
    this.next = this.flight = this.suche = this.lauf = null;
    this.anflug = null;
    this.oben = this.drängt = false;
    this.aus = null;
    this.fest = 0;
  }
  /** Diese Einstellung war dran, oder so gut wie, wenn sie jemand übersprang. */
  private vermerke(shot: Shot, region: RegionKey, erlass = EGAL): void {
    if (shot === WELT) this.runde.clear();
    else if (shot.dur) {
      if (region !== this.region || !this.ankunft) this.ankunft++;
      this.besucht.set(region, this.ankunft);
      this.runde.add(region);
    }
    if (shot.dur) this.nr++;
    const wann = this.wann(erlass);
    this.last.set(shot.id, wann);
    if (shot.auftakt) this.last.set('totale', wann);
    if (shot.noch) this.served.add(shot.id);
  }
  private wann(erlass: Ruhe): { readonly zeit: number; readonly nr: number } {
    return { zeit: this.clock - erlass.zeit, nr: this.nr - erlass.halte };
  }
  private draw<T>(list: readonly (readonly [T, number])[]): T | null {
    let r = this.rng() * list.reduce((a, [, k]) => a + k, 0);
    return list.find(([, k]) => k > 0 && (r -= k) <= 0)?.[0] ?? null;
  }
  private seit(id: string): number {
    return this.clock - (this.last.get(id)?.zeit ?? -Infinity);
  }
  /** Ist das noch nicht lange genug her? */
  private ruht(q: { readonly zeit: number; readonly nr: number }, { zeit, halte }: Ruhe): boolean {
    return this.clock - q.zeit < zeit || this.nr - q.nr < halte;
  }
  private weight(w: World, s: Shot, ruhe = RUHEN[0]!): number {
    // Seltenes ruft selbst, siehe `ruf`.
    const war = this.last.get(s.auftakt ? 'totale' : s.id);
    if (s.noch || (war && this.ruht(war, { zeit: s.pause ?? (s.auftakt ? 0 : ruhe.zeit), halte: s.auftakt ? 0 : ruhe.halte }))) return 0;
    return Math.min(3, s.want(w)) * clamp(this.seit(s.id) / NEU, 0.05);
  }
  /** Dasselbe, dazu: Was nah ist und wohin sich der Blick wenig dreht, liegt besser am Weg. Wo sie eben erst war, schaut sie nicht noch einmal hin. */
  private amWeg(w: World, s: Shot, ruhe: Ruhe): number {
    const k = this.weight(w, s, ruhe);
    if (!k) return 0;
    const [pos, look] = this.probe;
    this.bild(s, einstieg({ shot: s, region: this.region, left: 0 }) / s.dur, w, pos, look);
    const hier = { x: this.sLook.x, z: this.sLook.z, zeit: this.clock, nr: this.nr };
    if ((this.shot.dur ? [hier, ...this.stellen] : this.stellen).some((q) => this.ruht(q, ruhe) && Math.hypot(q.x - look.x, q.z - look.z) < STELLE)) return 0;
    return k * Math.exp(-dauert(viewOf(this.sPos, this.sLook), viewOf(pos, look)) / EILE);
  }
  private nahe(k: RegionKey): readonly Shot[] {
    return this.reel[k]!.filter((s) => !s.auftakt);
  }
  /** Los für eine Gegend: 0, solange sie erst kurz weg ist oder nichts zu zeigen hat. */
  private los(w: World, k: RegionKey, ruhe: Ruhe): number {
    const her = this.ankunft - (this.besucht.get(k) ?? this.ankunft - NEULING);
    if (k === this.region || (ruhe === RUHEN[0] && her < ANDERE)) return 0;
    return Math.max(1, her - ANDERE + 1) * Math.max(0, ...this.nahe(k).map((s) => this.amWeg(w, s, ruhe)));
  }
  /** Was als Nächstes in Frage kommt, das Beste nicht immer zuerst. Das Los hängt daran, wo die Kamera steht und was gerade geschieht. */
  private *ziele(w: World): Generator<Next, void, void> {
    // Wo gerade nichts los ist, darauf wartet der Blick über den ganzen Tisch nicht.
    if (REGIONS.every(({ key: k }) => !this.has(k) || this.runde.has(k) || !this.nahe(k).some((s) => this.weight(w, s, EGAL)))) {
      yield { shot: WELT, region: this.region, left: 0 };
      this.runde.clear();
    }
    for (const ruhe of RUHEN) {
      let orte = REGIONS.map((r) => r.key).filter((k) => this.has(k));
      for (let ort = this.left > 0 ? this.region : null; (ort ??= this.draw(orte.map((k) => [k, this.los(w, k, ruhe)]))); ort = null) {
        const k = ort, left = k === this.region ? this.left - 1 : STAY - 1 + (w.daylight > 0.4 && this.rng() < NOCHMAL ? 1 : 0);
        const voll = (s: Shot): boolean => k === this.region && !!s.kulisse && this.kulissen.filter((q) => q === s.kulisse).length >= KULISSE;
        let list = this.nahe(k).filter((s) => !voll(s));
        for (let i = 0, shot; i < VERSUCHE && (shot = this.draw(list.map((s) => [s, this.amWeg(w, s, ruhe)]))); i++) {
          yield { shot, region: k, left };
          list = list.filter((s) => s !== shot);
        }
        orte = orte.filter((q) => q !== k);
      }
    }
  }
  private open(w: World, region: RegionKey): Next {
    const list = this.reel[region]!.filter((s) => s.auftakt);
    return { shot: this.draw(list.map((s) => [s, this.weight(w, s)])) ?? list[0]!, region, left: STAY };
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
    this.bild(n.shot, einstieg(n) / n.shot.dur, w, pos, look);
    return this.guard.sees(pos, look, cam);
  }
  /** Beginnt, einen ruhigen Weg durch freie Luft dorthin zu suchen. */
  private plane(next: Next, w: World, cam: THREE.PerspectiveCamera): void {
    const pos = new THREE.Vector3(), look = new THREE.Vector3(), { shot } = next;
    let von = this.aus ? viewOf(this.aus.pos, this.aus.look) : viewOf(cam.position, this.sLook);
    const halt = this.flight?.next.shot ?? this.shot;
    if (next.probe && halt.dur) this.bild(halt, clamp(1 - PUFFER / halt.dur), w, pos, look), (von = viewOf(pos, look));
    this.bild(shot, einstieg(next) / shot.dur, w, pos, look);
    this.lauf = { next, weg: this.guard.suche(von, pos, look, cam, frei(shot)) };
  }
  /** Ein Häppchen dieser Suche. Hebt ab, sobald ein Weg gefunden ist. */
  private prüfe(lauf: Lauf, w: World, cam: THREE.PerspectiveCamera): void {
    const { next, weg } = lauf, r = lauf.flug ? { done: true as const, value: lauf.flug } : this.guard.weiter(weg), { shot } = next, { aus } = this;
    if (!r.done) return;
    this.lauf = null;
    const flug = r.value;
    if (next.probe) return void (this.anflug = flug?.T ?? Infinity);
    if (!flug && this.guard.fest) this.fest++;
    // Von hier führt gerade kein Weg dorthin: Bis das Bild zu Ende ist, versucht sie es noch von weiter vorn.
    if (!flug && shot.bald && this.drängt) return void (this.anflug = Infinity);
    if (!flug && shot.bald && this.t < this.ende) return;
    if (flug && this.drängt && !lauf.flug) flug.flink(!!aus);
    if (!flug || flug.T > (shot.noch?.(w) ?? Infinity) - LOHNT) {
      if (shot.noch) this.served.add(shot.id);
      return;
    }
    // Zu früh da: Sie fliegt gemächlicher. Wäre das zu langsam, bleibt sie noch, wo sie ist, und fragt wieder, wenn es so weit ist.
    const bald = shot.bald?.(w) ?? 0;
    if (bald > flug.T * this.tempo) return void (this.anflug = flug.T);
    flug.T = Math.max(flug.T, bald);
    const f = { next, ap: this.shot.ap ?? AP, fade: -1 };
    if (aus && !this.passt(flug, aus, f)) return void (this.lauf = { ...lauf, flug });
    // Die Einstellung ging während der Suche weiter: Der Bogen beginnt, wo die Kamera jetzt steht.
    const { from } = flug.arc, da = viewOf(cam.position, this.sLook);
    if (!aus) Object.assign(from, da, { yaw: from.yaw + wrap(da.yaw - from.yaw) });
    this.guard.übernimm();
    this.sPos.copy(cam.position);
    this.merke();
    this.anflug = null;
    this.flight = { ...f, flug, aus, t: 0 };
    this.drängt = false;
    // Länger nicht: Wer gefilmt wird, soll nicht seinen Tag verpassen.
    shot.halte?.(w, flug.T + VERWEILT);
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
  /** Bittet Seltenes, das warten kann, bis zu dem Augenblick, in dem sie nach diesem Bild oder nach dem nächsten bei ihm wäre. */
  private bitte(w: World, cam: THREE.PerspectiveCamera): void {
    const f = this.flight, von = f?.next ?? { shot: this.shot, region: this.region, left: 0 };
    if (this.still) return;
    for (const [region, s] of this.all) {
      // Wer ihn weggetippt hat, auf den wartet er nicht.
      if (!s.warte || this.served.has(s.id)) continue;
      // Seltenes ruft sie nicht von anderem Seltenen weg. Danach kommt erst noch ein Halt.
      if (von.shot.noch) {
        s.warte(w, Infinity, Infinity);
        continue;
      }
      // Geschätzt läge manches um sieben Sekunden daneben, darum zählt der wirkliche Weg, auf dem Flug schon der vom nächsten Halt.
      const rest = f ? f.flug.T - f.t + von.shot.dur - einstieg(von) : this.ende - this.t, T = this.anflug ?? Infinity;
      if (s.warte(w, Math.max(0, rest - PUFFER) + T, rest + T * GEMÄCHLICH - ÜBERZOGEN) && this.anflug === null && !this.lauf && !this.next && !this.drängt) this.plane({ shot: s, region, left: 0, lang: true, probe: true }, w, cam);
    }
  }
  /** Bis hierher läuft die Bahn der Kamera, auch wenn der Halt schon früher enden darf */
  private get ende(): number {
    return this.shot.auftakt ? this.stop : this.shot.dur;
  }
  /** So viel länger als nötig darf der Flug zu dem dauern, was erst beginnt */
  private get tempo(): number {
    return this.t < this.ende ? (1 + GEMÄCHLICH) / 2 : GEMÄCHLICH;
  }
  update(dt: number, w: World, cam: THREE.PerspectiveCamera): { focus: number; aperture: number; look: THREE.Vector3 } {
    this.clock += dt;
    this.hoch = cam.aspect < HOCHKANT;
    this.auge.aspect = cam.aspect;
    this.auge.fov = cam.fov;
    if (!this.begun) this.cut(w);
    if (this.flight && this.lauf) this.prüfe(this.lauf, w, cam);
    if (this.flight) this.fly(this.flight, dt, w);
    if (!this.flight) this.film(dt, w, cam);
    this.bitte(w, cam);
    // Der Flug übernimmt weich aus der Fahrt und hält sich dann genau an den geprüften Bogen.
    const f = this.flight, aus = f ? f.aus : this.aus, luft = aus ? aus.flog + aus.t : (f?.t ?? 0), cut = this.fresh, k = cut || this.landed ? 1 : 1 - Math.exp(-dt * (2.6 + 9 * luft * luft));
    this.fresh = this.landed = false;
    this.sPos.lerp(this.pos, k);
    this.sLook.lerp(this.look, k);
    cam.position.copy(this.sPos);
    if (!f) this.guard.apply(cam.position, this.sLook, cam, dt, cut, frei(this.shot), this.still);
    cam.lookAt(this.sLook);
    // Unterwegs ist alles scharf. Beim Abheben und Landen kommt die Schärfe allmählich.
    const u = f ? f.t / f.flug.T : 0, aperture = f ? lerp(f.ap, 0, smooth(0, 0.2, u)) + lerp(0, f.next.shot.ap ?? AP, smooth(0.8, 1, u)) : (this.shot.ap ?? AP);
    this.blende = aperture;
    return { focus: cam.position.distanceTo(this.sLook), aperture, look: this.sLook };
  }
  /**
   * Ein paar Augenblicke nach der Landung antwortet der Ort von selbst, wie auf einen Tipp, und wenn die Zeit reicht, später noch einmal. Danach geht es weiter, wenn sonst nichts geschieht.
   * Hinter dem Startbild und bei „Weniger Bewegung“ nicht.
   */
  private zeig(w: World): void {
    const { zeigt, alive } = this.shot, [ding, mal = 1] = zeigt ?? [];
    if (!ding || this.still) return;
    if (this.gezeigt < mal) {
      if (this.gesehen >= ERSTE + this.gezeigt * NOCH_EINE) this.gezeigt = führVor(w, ding, this.gezeigt + 1) ? this.gezeigt + 1 : Infinity;
      return;
    }
    const { ruht, dauer } = vorführung(w, ding);
    if (!ruht) this.ruhtSeit = this.t;
    else if (this.t - this.ruhtSeit < 1) return;
    else if (this.stop - this.t > dauer) (this.gezeigt = 0), (this.gesehen = ERSTE);
    else if (!alive) this.stop = Math.min(this.stop, Math.max(this.t, this.start + STILL));
  }
  private film(dt: number, w: World, cam: THREE.PerspectiveCamera): void {
    this.t += dt;
    if (this.aus) this.aus.t += dt;
    if (!this.gemerkt && this.t - this.start > 1) (this.gemerkt = true), this.merke();
    // Wer jemandem folgt, gerät hinter Häuser, um die kein Ausweichen herumführt. Dann lieber gleich weiter.
    if (this.t - this.sah > 0.4) {
      this.zu = !frei(this.shot) && this.guard.blind(cam.position, this.sLook, cam) ? this.zu + this.t - this.sah : 0;
      this.sah = this.t;
    }
    this.gesehen = this.hält ? -STARTBILD : this.gesehen + dt;
    if (this.hält) this.wacht(dt, w);
    else this.zeig(w);
    const { hält } = this, da = this.t - this.start, genug = !hält && (this.drängt || (da > BLEIBT && this.gesehen > ANFANG)), fort = !!this.shot.alive && !this.shot.alive(w);
    this.hält = false;
    const ruf = genug && !this.shot.noch ? this.ruf(w) : null, früh = !hält && (this.drängt || this.leer || (fort && da > FORT) || (genug && this.zu > 0.5) || (da > 3 && this.zu > VERSTELLT));
    // Bis sie zu dem, was erst beginnt, aufbrechen kann, bleibt sie höchstens so lange, wie ihre Bahn reicht.
    const zuFrüh = (ruf?.shot.bald?.(w) ?? 0) > (this.anflug ?? Infinity) * this.tempo, wartet = zuFrüh && !früh && this.t < this.ende + ÜBERZOGEN;
    if (this.still) {
      if (früh) this.stop = Math.min(this.stop, this.t + FADE);
      if (this.t >= this.stop - FADE) this.next ??= ruf ?? this.choose(w, cam);
    } else if (!this.next && !hält) {
      if (this.lauf) this.prüfe(this.lauf, w, cam);
      else if (this.fest >= FEST) (this.stop = this.t + FADE), (this.next = this.choose(w, cam));
      else if (ruf && !zuFrüh && !(this.drängt && this.anflug === Infinity)) this.plane(ruf, w, cam);
      else if (!wartet && (früh || this.t >= this.stop - VORHER)) {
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
    this.bild(this.shot, this.still ? 0.5 : clamp(this.t / this.shot.dur), w, this.pos, this.look);
  }
  private fly(f: Flight, dt: number, w: World): void {
    f.t += dt;
    if (f.aus) f.aus.t += dt;
    if (this.still && f.fade < 0 && f.t < f.flug.T - FADE) f.fade = f.t;
    this.veil = f.fade < 0 ? 0 : smooth(0, FADE, f.t - f.fade);
    if (this.veil >= 1) return this.take(f.next);
    // Wer angeflogen wird, geht unterwegs weiter.
    const { shot } = f.next, { to } = f.flug.arc;
    this.bild(shot, einstieg(f.next) / shot.dur, w, this.pos, this.look);
    const z = this.guard.ziel(this.pos, this.look, frei(shot));
    Object.assign(to, z, { yaw: to.yaw + wrap(z.yaw - to.yaw) });
    this.fliegt(f, this.pos, this.look);
    if (f.t < f.flug.T) return;
    // Gelandet: Ab hier führt die Einstellung. Ihren Abstand zum freien Platz hält der Wächter schon.
    const { anflug } = this;
    this.enter(f.next);
    this.anflug = anflug;
    this.leer = !!shot.alive && !shot.alive(w);
    this.dark = false;
    this.landed = true;
  }
}
