import { SITZ, aufSitz } from './sitz.ts';
import { shortest, type Search } from '../core/graph.ts';
import { angleDamp, clamp, damp, makeRng } from '../core/math.ts';
import { pose, type XZ } from '../core/path.ts';
import { doorNode, floorAt, houseOf, houses, inRect, liftPath, MARKET, marketLane, marketSolids, poi, skiPath, stalls, walk, zebras, type House } from '../world/layout.ts';
import { lives } from '../regions/all-lives.ts';
import { plans } from '../regions/all-plans.ts';
import { Cableway, STOPS, type Stop } from './cableway.ts';
import { publikum, weichtAus, zuschauer } from './katzenpublikum.ts';
import { amWerk, holzleute, tauscher, tauschtMit, trägtHolz } from './holztausch.ts';
import { gang } from './katzengang.ts';
import { NAME as LÖSCHKE } from '../regions/streichholzwald/feuerwache/life.ts';
import { einsatz, löschende, löschtMit } from './loeschke.ts';
import { addLife } from './lives.ts';
import { Loaders } from './loaders.ts';
import { Meetings, built, type Scene } from './meet.ts';
import type { Train } from './rail.ts';
import { astronomer, refuge } from './summit.ts';
import { dayTrips, settle, wirtin } from './town.ts';
import { querungen } from './traffic.ts';
import { Travel } from './travel.ts';
import { inOrder, HOUR, Visits, type Call, type Circle, type OfferId, type PlanStep } from './visit.ts';
import { Wild } from './wild.ts';
import { richtung } from './griffe.ts';
import type { Spot } from '../contract.ts';
import type { World } from './world.ts';
import { townHouses } from './homes.ts';

export type Pose = 'steh' | 'geh' | 'wink' | 'sitz' | 'arbeit' | 'ski' | 'eis' | 'schau' | 'reit' | 'singt' | 'bläst' | 'dirigiert' | 'klatscht'
  // bindet kniend den Schuh, schaut erschrocken auf und springt hoch, winkt etwas Verlorenem nach, seufzt
  | 'schuh' | 'schreck' | 'nachwink' | 'seufz'
  // hört im Stehen etwas, das ihm eilt: fährt hoch und dreht sich hin
  | 'horcht'
  // hält im Sturm den Hut fest, die andere Hand am Ruder
  | 'festhalten'
  // klatscht mit weiten Armen und hopst dabei
  | 'applaudiert'
  // zieht am Trafohäuschen den großen Hebel herunter und stemmt dann die Hände in die Hüften
  | 'hebel'
  // zeigt mit dem Daumen hinter sich; steckt mit Kopf und Schultern in etwas und sucht
  | 'daumen' | 'steckt'
  // kniet neben einem Tier und krault es hinter dem Ohr
  | 'krault'
  // beugt sich über etwas und schaut hinein; lehnt sich rücklings an etwas, das atmet; hebt langsam den Kopf, immer höher; zuckt mit den Schultern
  | 'beugt' | 'angelehnt' | 'hochschau' | 'zuckt'
  // streckt die Arme nach etwas aus, das von oben kommt; sieht an, was er im Arm hält; verneigt sich
  | 'fängt' | 'beschaut' | 'verneigt'
  // weist mit beiden Armen ein; gibt die linke oder die rechte Hand, die andere bleibt frei
  | 'einwink' | 'handlinks' | 'handrechts'
  // zielt mit geschlossenen Augen, die linke Hand am Hebel; lehnt mit beiden Armen auf einem Sims
  | 'zielt' | 'lehnt'
  // schaut hinunter, hoch und wieder hinunter; hält ein Blatt vor sich; drückt es an die Jacke; zieht höflich die Mütze (`hutab`); deckt eine Laterne dreimal zu
  | 'findet' | 'blatt' | 'drückt' | 'grüßt' | 'blinkt'
  // zeigt mit ausgestrecktem Arm auf etwas vor sich; reißt Mund und Augen auf und hebt dann ratlos die Hände
  | 'zeigt' | 'verdutzt'
  // hält zu zweit den Feuerwehrschlauch und stemmt sich dagegen; hüpft vor Freude
  | 'schlauch' | 'jubel'
  // sägt zu zweit an einer langen Säge, der andere im Gegentakt; dreht eine Kurbel; stampft Schnee fest; legt den Kopf schief
  | 'sägt' | 'sägtmit' | 'kurbelt' | 'stampft' | 'schief'
  // An der Wippe: hängt mit gestreckten Armen an der Stange und strampelt, drückt sie unten fest, hält etwas über dem Kopf
  | 'zappelt' | 'hältunten' | 'stemmt'
  // stellt einen großen Krug vor sich hin; holt Luft und pustet mit dicken Backen in einen Strohhalm; hält einen langen Strohhalm mit beiden Händen
  | 'stellt' | 'holtluft' | 'pustet' | 'halm'
  // springt aus der Hocke hoch und landet mit beiden Füßen; schüttelt sich Schnee ab; hält vor sich etwas in Brusthöhe; drückt es herunter
  | 'springt' | 'schüttelt' | 'greift' | 'drücktrunter'
  // bis zum Hals im Schnee, die Arme ragen steif schräg nach oben heraus
  | 'eingeschneit'
  | 'plauder' | 'lach' | 'wirf' | 'hinfall' | 'zieh' | 'schieb'
  // im Sitzen: schläft, reckt sich beim Aufwachen, strickt, isst mit dem Löffel, arbeitet am Tisch
  | 'schlaf' | 'gähn' | 'strick' | 'speist' | 'werkelt'
  // auf dem Rücken: Die Füße sind bei `x`, `z`, der Kopf liegt hinter ihnen, `lift` ist die Höhe der Matratze.
  | 'liegt';
const SITS: ReadonlySet<Pose> = new Set(['sitz', 'schlaf', 'gähn', 'strick', 'speist', 'werkelt']);
export const seated = (pose: Pose): boolean => SITS.has(pose);
export type Mood = 'ruhig' | 'froh' | 'lacht' | 'staunt' | 'müde' | 'grantig' | 'traurig';
export type Hold = '' | 'laterne' | 'becher' | 'koffer' | 'wunschbrief' | 'schirm' | 'stuhl' | 'wurst' | 'fähnchen' | 'besen'
  | 'mandeln' | 'kerze' | 'bratwurst' | 'teddy' | 'lebkuchen' | 'stern' | 'baum' | 'brief' | 'schaufel' | 'taktstock' | 'trompete' | 'posaune' | 'tuba' | 'noten' | 'heu' | 'tüte' | 'schneeball' | 'eimer' | 'glaspfeife' | 'fernrohr' | 'glas' | 'decke' | 'buch' | 'zeitung' | 'hörer' | 'brot' | 'strickzeug' | 'taschentuch'
  // Kühls größter Krug, vor dem Bauch in beiden Armen. Gezeichnet wird er in `view/loeschen/eistee.ts`.
  | 'krug'
  // der Tritt für die Eimerkette, gezeichnet in `view/loeschen/eimerkette.ts`
  | 'tritt'
  // das Seil von Haspels Schlitten, gezeichnet in `view/loeschen/schneeladung.ts`
  | 'zugseil'
  // ein kleines Tier auf beiden Armen. Es lebt und wird dort gezeichnet, wo es wohnt.
  | 'lamm';
export type Kind = 'mensch' | 'kind' | 'fuchs' | 'elf';
export type Person = {
  id: number; kind: Kind; name: string; x: number; y: number; z: number; heading: number; goal: number;
  phase: number; speed: number; pace: number; visible: boolean; pose: Pose; hold: Hold; carry: boolean;
  coat: number; hat: number; size: number; circle: Circle; home: House | null; node: number; inside: boolean; awake: boolean;
  note: string; script: Script | null; /** Dieser Ablauf wartet bis `till`. Ein neuer beginnt sofort. */ doze: { script: Script | null; till: number }; /** Der Teil von `script`, der gerade läuft (`Visits.direkt`) */ innen: { readonly script: Script | null; readonly lauf: Script; /** Kommt nach jedem Schritt davon */ readonly danach?: () => void } | null; /** Boden an der Stelle, an der zuletzt gefragt wurde */ ground: { x: number; z: number; y: number }; follow: Person | null; greet: number; calm: number; greetable: boolean;
  /** Rennt statt zu gehen (`pose` bleibt 'geh') */
  rush: boolean;
  /** Anteil der Strecke dieses Bilds, der noch nicht gegangen ist */
  left: number;
  /** Steht oder schwebt über dem Gelände (`float`), bis `lift` wieder 0 ist. */
  aloft: boolean;
  pet: { /** 1 oder -1: auf welcher Seite er hinter seinem Menschen geht */ side: number; x: number; y: number; z: number; heading: number; phase: number } | null; alpha: number;
  /** Ein- und Ausblendungen je Sekunde */
  fade: number;
  /** Höhe über dem Boden: Karussellpferd, Podium */
  lift: number;
  mood: Mood;
  /** Rote Schnürsenkel: der linke offen oder beide gebunden. null: keine */
  senkel: 'offen' | 'zu' | null;
  /** In dieser Weltzeit ist seine Nase rot: Er war zu nah am Farbtopf. */
  farbnase?: { von: number; bis: number };
  /** Trägt links ein Windlicht, das ihm ins Gesicht leuchtet. Rechts bleibt `hold`. */
  licht: boolean;
  /** Winkt mit dem Hut nach und hält ihn, bis er geseufzt hat ('nachwink', 'seufz'). Sonst sitzt er auf dem Kopf. */
  hutab: boolean;
  /** Zu Besuch hinter dieser Tür (Visits.doors) oder in diesem Fahrzeug, sonst leer. Daheim ist `inside`. */
  within: string; aboard: string;
  /** Wohin er gerade unterwegs ist oder wo er zu Besuch ist, und wo er zuletzt war */
  aim: OfferId | null; last: string;
  day: Day | null;
  /** Geht neben ihm her */
  mate: Person | null;
  scene: Scene | null;
  /** Letzter Augenblick, in dem man ihn ansprechen durfte, und ab wann er wieder Lust auf Gesellschaft hat */
  ready: number; social: number;
  /** So viele Sekunden winkt er noch nebenbei (`winkt`). Nur die Ansicht liest das. */
  gruss: number;
  /** Und hüpft dabei vor Freude */
  hüpft: boolean;
  /** Dreht sich kurz danach um, siehe griffe.ts */
  blick: { x: number; z: number; von: number; bis: number } | null;
};
/** `starts`: wann man für jeden Schritt aufbricht. `now`: welcher Schritt gerade gilt, und in welchen Stunden sicher. */
export type Day = { readonly steps: readonly PlanStep[]; readonly call: Call | null; starts: number[] | null; now: { readonly step: number; readonly from: number; readonly to: number } | null };
/** Ein Hut auf dem Schneemann. `day`: geliehen an diesem Tag. `up`, `down`: Weltzeit, zu der er hinauf- oder hinunterfliegt, sonst null. */
export type Loan = { readonly p: Person; readonly day: number; readonly up: number | null; down: number | null };
/** So lange fliegt der Hut, in Sekunden */
export const FLIGHT = 0.8;
export type Snowball = { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: Person | null; /** So viele Sekunden fliegt er noch, dann ist er zerplatzt. */ bis: number };
type Script = Generator<number | void, void, void>;

const FIRST = ['Alma', 'Bruno', 'Carla', 'Didi', 'Elke', 'Frieder', 'Greta', 'Hannes', 'Ida', 'Jörg', 'Käthe', 'Lutz', 'Minna', 'Norbert', 'Oda', 'Paul', 'Resi', 'Sepp', 'Tilda', 'Uwe', 'Vroni', 'Willi', 'Yara', 'Zacharias', 'Bärbel', 'Emil', 'Frida', 'Gustav', 'Hilde', 'Jonte'];
const LAST = ['Krume', 'Tannhuber', 'Zapf', 'Mütze', 'Stolle', 'Kessel', 'Nuss', 'Wolle', 'Kerzel', 'Pfanner', 'Schlitt', 'Frost', 'Ofner', 'Kranz', 'Zimt', 'Lamm', 'Glöckner', 'Pantoffel', 'Marzahn', 'Leim'];

export type Track = { x: number; z: number; heading: number; kind: 'fuchs' | 'mensch' };

/** Nach so vielen verpassten Zügen, am nächsten Vormittag. Hin und zurück ist er bis zum Abend unterwegs. */
const ELSEWHERE = { bench: 'streichholzwald/kragenknopf:bank', every: 4 } as const;

/** Abstand von der Wegmitte, wenn zwei nebeneinander gehen und dieser außen */
const OUTER = 0.62;
/** Ist `k` rechts neben der Strecke irgendwo eine Kante oder ein fester Bau, an dem sie selbst vorbeiführt? */
const blocked = ([ax, az]: XZ, [bx, bz]: XZ, k: number): boolean => {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.25), nx = (-(bz - az) / d) * k, nz = ((bx - ax) / d) * k;
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    if (Math.abs(floorAt(x + nx, z + nz) - floorAt(x, z)) > 0.5 || (built(x + nx, z + nz, 0.1) && !built(x, z, 0))) return true;
  }
  return false;
};
/** Dasselbe für das Stück bis zum Punkt `i`. Wege ändern sich nicht, deshalb wird jedes nur einmal geprüft. */
const checked = new WeakMap<readonly XZ[], Map<number, boolean>>();
export const tight = (pts: readonly XZ[], i: number, k: number): boolean => {
  let known = checked.get(pts);
  if (!known) checked.set(pts, (known = new Map()));
  // `k` ist kleiner als 1, die Summe also je Stück und Abstand eindeutig.
  let hit = known.get(i + k);
  if (hit === undefined) known.set(i + k, (hit = blocked(pts[i - 1]!, pts[i]!, k)));
  return hit;
};

/** Warum Herr Eilig den Zug verpasst: Der Schuh geht auf, er bringt erst einen Brief weg, oder er war zu früh und ist eingeschlafen. */
export type Grund = 'schuh' | 'brief' | 'schlaf';
const GRUENDE: readonly Grund[] = ['schuh', 'brief', 'schlaf'];
/** So viele Sekunden vor dem Zug bricht er zu Kasten oder Bank auf. */
const LEAD = 40;
/** So lange nach der Einfahrt fährt der Zug ab, und so lange braucht er vom Schließen der Türen bis zum Anfahren. */
const STAY = 20.2, DOORS = 3.2;
/** So viel früher ist Herr Eilig da, wenn der Schuh aufgeht. */
const SHOE = 4.6;
/** So lange bindet er weiter, während der Zug schon rollt, und so lange sieht man davon die fertige Schleife */
const UNAWARE = 1.8, BOW = 0.7;
/** Was Herr Eilig gerade erlebt, seit welcher `w.time`. Film und Ton lesen das statt der Notiz. */
export type Eile = {
  readonly lage: 'daheim' | 'raus' | 'brief' | 'einwurf' | 'früh' | 'schläft' | 'wacht' | 'rennt' | 'schuh' | 'schreck' | 'erwischt' | 'fort' | 'zurück' | 'verpasst' | 'seufzt' | 'heim';
  readonly seit: number;
};

export class People {
  readonly w: World;
  list: Person[] = [];
  couriers: Person[] = [];
  volta: Person;
  eilig: Person;
  fox: Person;
  /** Größe des Schneemanns, 0…1 */
  snowman = 0.3;
  /** Was der Schneemann gerade geliehen hat. Der Besitzer geht so lange ohne. */
  hat: Loan | null = null;
  misses = 0;
  eile: Eile = { lage: 'daheim', seit: 0 };
  /** Womit Herr Eilig den nächsten Zug verpasst. null: wie es kommt. */
  grund: Grund | null = null;
  /** false: Herr Eilig bleibt daheim, bis `aufbruch` ihn ruft. */
  auto = true;
  private los: Grund | 'runde' | null = null;
  /** Ein Mal im Advent wartet der Zug auf Herrn Eilig. */
  grace = false;
  /** Herr Eilig ist am Kragenknopf. So lange wartet kein Zug auf ihn. */
  away = false;
  /** Frische Spuren für die Ansicht */
  tracks: Track[] = [];
  readonly visits: Visits;
  readonly cableway = new Cableway(this, (p, until) => refuge(this, p, until));
  readonly meetings = new Meetings(this);
  readonly travel = new Travel(this);
  readonly wild = new Wild(this);
  readonly loaders: Loaders;
  snowballs: Snowball[] = [];
  dt = 1 / 30;
  private readonly town: Circle = { region: 'stadt', self: makeRng(505), visit: makeRng(1206), meet: makeRng(1612) };
  private readonly rng = this.town.self;
  private flows = new Map<number, Search>();
  private slopes = new Map<number, number>();
  private events: Record<string, number> = {};

  constructor(w: World) {
    this.w = w;
    this.visits = new Visits(this);
    w.on((k) => (this.events[k] = this.w.time));
    houses.forEach((h, i) => {
      // Regionen benennen ihre Häuser selbst.
      if (h.name) return;
      const n = LAST[i % LAST.length]!;
      h.name = { bäckerei: 'Bäckerei Krume', club: 'Modellbauklub „Kleine Welt“', gasthof: 'Gasthof zum Tellerrand', schule: 'Alte Schule', post: 'Postamt', hütte: 'Forsthaus Tann', chalet: `Alm ${n}`, wohn: `Haus ${n}` }[h.role];
    });
    for (const n of ['Ilse', 'Kuno']) this.couriers.push(this.add(n + ', Paketdienst', 0.03, { visible: false, hat: 0.03, note: 'trägt ein Päckchen aus' }));
    this.volta = this.add('Elektrikerin Volta', 0.12, { visible: false, note: 'bringt das Licht zurück' });

    const baker = this.add('Bäcker Krume', 0.99, { home: houseOf('bäckerei'), note: 'backt' });
    baker.script = this.baker(baker);
    this.eilig = this.add('Herr Eilig', 0.62, { hold: 'koffer', note: '', senkel: 'zu' });
    const near = townHouses.filter((h) => h.role === 'wohn' && h.x > -32 && h.x < 26 && h.z > -30).sort((a, b) => Math.abs(this.distance(doorNode[a.id]!, poi.gleis1!) - 41) - Math.abs(this.distance(doorNode[b.id]!, poi.gleis1!) - 41));
    this.eilig.home = near[0]!;
    // beginnt daheim, nicht am Nullpunkt mitten auf dem Markt
    Object.assign(this.eilig, { x: near[0]!.door[0], z: near[0]!.door[1], node: doorNode[near[0]!.id]!, inside: true, visible: false });
    near[0]!.name = 'Haus Eilig';
    this.eilig.script = this.late(this.eilig);

    const guide = this.add('Fremdenführerin Oda', 0.85, { home: this.house(3) });
    const tour = [guide], builders: Person[] = [], skaters: Person[] = [];
    for (let i = 1; i < 6; i++) {
      const p = this.add(`Tourist ${LAST[i + 8]}`, this.rng(), { home: this.house(3 + i) });
      tour.push(p);
    }
    for (let i = 0; i < 3; i++) {
      const p = this.add(['Mats', 'Leni', 'Pim'][i]!, [0.02, 0.15, 0.6][i]!, { kind: 'kind', home: this.house([26, 27, 9][i]!) });
      builders.push(p);
    }
    const lanterns = [this.add('Laternenliese', 0.09, { home: this.house(1) })];
    for (let i = 1; i < 10; i++) {
      lanterns.push(this.add(FIRST[(i * 7 + 1) % FIRST.length]!, this.rng(), { kind: 'kind', home: this.house([10, 13, 17, 20, 21, 22][i % 6]!) }));
    }
    for (let i = 0; i < 6; i++) {
      const p = this.add(['Pirouetten-Petra', 'Kufen-Kalle', 'Rutsch-Rolf', 'Eis-Elfi', 'Schwung-Susi', 'Wackel-Willi'][i]!, i / 6, { home: this.house([40, 41, 42, 45, 40, 41][i]!) });
      skaters.push(p);
    }
    const fisher = this.add('Eisangler Ansgar', 0.3, { pose: 'sitz', note: 'angelt. Beißt es, wäre er überrascht', x: 60.6, z: 38.6, heading: 0.7 });
    fisher.lift = 0.05;
    fisher.greetable = false;
    fisher.script = this.fish(fisher);
    for (let i = 0; i < 6; i++) {
      const p = this.add(['Skilehrer Toni', 'Bruchpilot Benno', 'Slalom-Sina', 'Schuss-Schorsch', 'Pulver-Paula', 'Opa Kante'][i]!, (i * 0.37) % 1, { x: 103, z: -3 + i * 0.1, visible: false });
      p.greetable = false;
      p.script = this.skier(p, i);
    }
    for (let i = 0; i < 26; i++) {
      const h = this.house(i * 3 + 5);
      const p = this.add(`${FIRST[(i * 11 + 4) % FIRST.length]} ${h.name.replace('Haus ', '').split(' ').pop()!.replace(/[„“]/g, '')}`, this.rng(), { home: h, kind: i % 5 === 4 ? 'kind' : 'mensch' });
      if (i % 9 === 1) p.pet = { side: 1, x: p.x, y: p.y, z: p.z, heading: 0, phase: 0 };
      this.strollers.push(p);
    }
    const alm = townHouses.filter((h) => h.role === 'chalet');
    const village = alm.map((h, i) => this.add(['Senn Alois', 'Sennerin Vroni', 'Mesner Xaver', 'Zenzi', 'Hias', 'Burgl'][i]!, this.rng(), { home: h }));
    this.fox = this.add('Der Fuchs', 0, { kind: 'fuchs', x: -72, z: -26, visible: false, pace: 2.3 });
    this.fox.greetable = false;
    this.fox.script = this.foxNight(this.fox);
    const astro = this.add('Astronomin Lupe', 0.7, { x: 87.9, z: -42.3, heading: 0, note: 'vermisst das Große Auge. Also dich', pose: 'schau' });
    astro.script = astronomer(this, astro);
    const master = this.add('Bahnhofsvorsteher Pfeiffer', 0.62, { x: -8.6, z: 44.9, hat: 0.99, note: 'pfeift' });
    master.script = this.master(master);
    w.market.populate(this);
    settle(this, { tour, builders, lanterns, skaters, village, townsfolk: this.strollers });
    this.loaders = new Loaders(this);
    // Zuletzt, damit die Leute der Stadt ihre Nummern behalten
    for (const l of Object.values(lives)) addLife(this, plans[l.key], l);
    dayTrips(this, this.strollers);
    wirtin(this);
    this.travel.settle();
  }
  /** Gibt jemandem einen Tagesplan. */
  settle(p: Person, steps: readonly PlanStep[], call: Call | null = null): void {
    p.day = { steps: inOrder(p.name, steps), call, starts: null, now: null };
    p.script = this.visits.live(p, true, p.circle.self.range(0, 1.5));
  }

  house(i: number): House {
    const l = townHouses.filter((h) => h.role === 'wohn' || h.role === 'gasthof' || h.role === 'schule');
    return i >= 40 ? (townHouses.filter((h) => h.x > 40 && h.z > -8 && h.role === 'wohn')[i % 5] ?? l[0]!) : l[i % l.length]!;
  }

  add(name: string, coat: number, o: Partial<Person> = {}): Person {
    const kind = o.kind ?? 'mensch';
    const home = o.home ?? null, circle = o.circle ?? this.town, rng = circle.self;
    const p: Person = {
      id: this.list.length, kind, name, x: 0, y: 0, z: 0, heading: 0, goal: 0, phase: rng() * 9, speed: 0,
      pace: kind === 'kind' ? 1.75 : rng.range(1.35, 1.7), visible: true, pose: 'steh', hold: '', carry: false, coat, hat: rng(), circle,
      size: kind === 'kind' ? 0.68 : rng.range(0.94, 1.06), home, node: home ? doorNode[home.id]! : 0, inside: false, awake: true, note: '', script: null, doze: { script: null, till: 0 }, innen: null, ground: { x: NaN, z: NaN, y: 0 }, follow: null,
      senkel: null, licht: false, hutab: false, blick: null, gruss: 0, hüpft: false, greet: 0, calm: 0, left: 1, rush: false, aloft: false, greetable: true, pet: null, alpha: 0, fade: 4, lift: 0, mood: 'ruhig', within: '', aboard: '',
      aim: null, last: '', day: null, mate: null, scene: null, ready: -1, social: this.list.length * 0.7, ...o,
    };
    if (home) {
      [p.x, p.z] = home.door;
      p.inside = true;
      p.visible = false;
    }
    p.goal = p.heading;
    this.list.push(p);
    return p;
  }

  /* ------------------------------------------------------------ Wegfindung */

  private flow(target: number): Search {
    let f = this.flows.get(target);
    if (!f) {
      f = shortest(walk.length, [[target, 0]], (u, visit) => {
        for (const l of walk[u]!.links) visit(l.to, l.len + (l.zebra >= 0 ? 4 : 0));
      });
      this.flows.set(target, f);
    }
    return f;
  }
  /** Fußweg von a nach b. Zwischen Stadt, Bergdorf und Gipfel zählt die Seilbahn mit. */
  distance(a: number, b: number): number {
    const f = this.flow(b);
    if (f.dist[a]! < Infinity) return f.dist[a]!;
    const from = STOPS[this.stop(a)], to = STOPS[this.stop(b)];
    return this.flow(poi[from.node]!).dist[a]! + Math.abs(to.cost - from.cost) + f.dist[poi[to.node]!]!;
  }
  /** Station, die von hier aus zu Fuß erreichbar ist */
  private stop(node: number): Stop {
    return (Object.keys(STOPS) as Stop[]).find((s) => this.flow(poi[STOPS[s].node]!).dist[node]! < Infinity) ?? 'tal';
  }

  /** Geht einen Schritt auf (tx,tz) zu; true, wenn angekommen. */
  private stride(p: Person, tx: number, tz: number, speed: number): boolean {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 1e-4) return true;
    if (p.follow && p.follow.visible && Math.hypot(p.follow.x - p.x, p.follow.z - p.z) < 0.8) {
      p.speed = damp(p.speed, 0, 8, DT);
      return false;
    }
    p.goal = Math.atan2(dx, dz);
    if (p.left === 1 && p.speed !== speed) p.speed = damp(p.speed, speed, 6, DT);
    // Folgen mehrere kurze Wegstücke in einem Bild aufeinander, teilen sie sich dessen Strecke.
    const s = Math.min(d, p.speed * DT * p.left);
    p.left -= s / (p.speed * DT || 1);
    p.x += (dx / d) * s;
    p.z += (dz / d) * s;
    return d - s < 1e-4;
  }

  *line(p: Person, pts: readonly XZ[], speed: number | (() => number)): Script {
    const now = typeof speed === 'number' ? () => speed : speed;
    p.pose = 'geh';
    for (const [x, z] of pts) while (!this.stride(p, x, z, now())) yield;
    p.pose = 'steh';
  }

  /** Geht über das Wegenetz, wenn nötig mit der Seilbahn. `stop` beendet den Weg am nächsten Wegpunkt, nach einer Einladung wird sofort umgekehrt. */
  *walkTo(p: Person, target: number, speed: number | (() => number) = p.pace, stop?: () => boolean): Script {
    const now = typeof speed === 'number' ? () => speed : speed;
    if (this.flow(target).dist[p.node] === Infinity) {
      const from = this.stop(p.node), to = this.stop(target), gate = poi[STOPS[from].node]!;
      if (from === to || this.flow(target).dist[poi[STOPS[to].node]!] === Infinity) return;
      yield* this.walkTo(p, gate, speed, stop);
      if (p.node !== gate || stop?.()) return;
      yield* this.cableway.ride(p, from, to);
    }
    const next = this.flow(target).prev, side = 0.18 + (p.id % 5) * 0.07, aim = p.aim;
    while (p.node !== target) {
      if (stop?.()) break;
      const n = next[p.node]!, l = walk[p.node]!.links.find((q) => q.to === n)!;
      const z = l.zebra;
      if (z >= 0) {
        const lock = this.w.traffic.locks[zebras[z]!.node]!;
        p.pose = 'steh';
        const ahead = (p.goal = Math.atan2(l.pts[1]![0] - l.pts[0]![0], l.pts[1]![1] - l.pts[0]![1]));
        while ((lock.car >= 0 && lock.zebras.includes(z)) || (this.w.traffic.zebraCarWait[z]! > 0 && this.w.traffic.zebraPeds[z] === 0)) {
          this.queue(p, ahead);
          yield;
        }
        this.waiting.delete(p);
        this.w.traffic.zebraPeds[z]!++;
        p.calm = 9;
      }
      const talk = z < 0 && !l.crossings.length && speed === p.pace && !p.follow;
      const gates = l.crossings.map((c) => ({ ...c, state: 0 })), quer = querungen.get(l);
      try {
        p.pose = 'geh';
        let along = 0;
        for (let i = 1; i < l.pts.length; i++) {
          const a = l.pts[i - 1]!, b = l.pts[i]!;
          const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (seg < 1e-4) continue;
          const nx = -(b[1] - a[1]) / seg, nz = (b[0] - a[0]) / seg;
          const last = i === l.pts.length - 1;
          for (const g of gates) {
            const c = this.w.gates[g.i]!;
            if (g.state === 0 && along + seg > g.s - 3.2) {
              while (c.closed || c.bar > 0.1) {
                this.queue(p, Math.atan2(b[0] - a[0], b[1] - a[1]));
                if (!p.speed && this.train(p)) p.pose = 'wink';
                yield;
              }
              this.waiting.delete(p);
              p.pose = 'geh';
              c.peds++;
              g.state = 1;
              p.calm = 9;
            } else if (g.state === 1 && along > g.s + 2) {
              c.peds--;
              g.state = 2;
            }
          }
          const end = last && walk[n]!.links.length === 1;
          // Wo der Platz rechts der Mitte auf einer Kante oder in einem Bau läge, geht man in der Mitte.
          const own = tight(l.pts, i, side) ? 0 : side;
          let narrow: boolean | undefined;
          const ahead = Math.atan2(b[0] - a[0], b[1] - a[1]);
          for (;;) {
            // Zu zweit geht der eine innen, der andere außen. Wo außen eine Kante oder ein Bau ist, geht er hinterher.
            const inner = !!p.mate && p.id < p.mate.id, file = !!p.mate && (narrow ??= tight(l.pts, i, OUTER));
            if (quer && this.w.traffic.amRand(p, quer, nz, -nx)) {
              this.queue(p, ahead);
              yield;
              continue;
            }
            if (this.waiting.size && this.waiting.delete(p)) p.pose = 'geh';
            const k = end ? 0 : p.mate && z < 0 ? (inner ? 0.02 : file ? own : OUTER) : own;
            if (this.stride(p, b[0] + nx * k, b[1] + nz * k, gates.length && gates.some((g) => g.state === 1) ? Math.max(now(), 1.9) : p.mate ? this.abreast(p, p.mate, now(), file ? (inner ? 0.9 : -0.9) : 0) : now())) break;
            if (p.greet > 0) yield* this.wave(p);
            else if (p.scene) {
              yield* this.meetings.play(p);
              p.pose = 'geh';
              if (talk && stop && p.aim !== aim) {
                // kommt mit in die andere Richtung
                yield* this.line(p, l.pts.slice(0, i).reverse().map(([x, y]): XZ => [x - nx * k, y - nz * k]), now());
                return;
              }
            } else if (talk && !(quer && this.w.traffic.quert(p, quer))) p.ready = this.w.time;
            yield;
          }
          along += seg;
        }
      } finally {
        for (const g of gates) if (g.state === 1) this.w.gates[g.i]!.peds--;
        if (z >= 0) this.w.traffic.zebraPeds[z]!--;
      }
      p.node = n;
    }
    p.pose = 'steh';
    p.speed = 0;
  }

  /** Wartet vor Straße oder Schranke. Wer später kommt, stellt sich dahinter oder daneben. */
  private queue(p: Person, ahead: number): void {
    let to = this.waiting.get(p);
    if (!to) {
      const sx = Math.sin(ahead), sz = Math.cos(ahead);
      for (let k = 0; k < 25 && !to; k++) {
        const back = Math.floor(k / 5) * 0.5, side = [0, 0.45, -0.45, 0.9, -0.9][k % 5]!, x = p.x - sx * back + sz * side, z = p.z - sz * back - sx * side;
        if (![...this.waiting.values()].some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.4) && ![...houses, ...marketSolids].some((r) => inRect(r, x, z, 0.25))) to = [x, z];
      }
      this.waiting.set(p, (to ??= [p.x, p.z]));
    }
    if (this.stride(p, to[0], to[1], 1)) {
      p.speed = 0;
      p.pose = 'steh';
      p.goal = ahead;
    } else p.pose = 'geh';
  }
  private waiting = new Map<Person, XZ>();

  /** Bleibt auf gleicher Höhe mit seinem Begleiter. */
  /** `lead`: so weit geht `p` vor seiner Begleitung. */
  private abreast(p: Person, m: Person, speed: number, lead: number): number {
    const dx = p.x - m.x, dz = p.z - m.z;
    if (!m.visible || m.mate !== p || Math.hypot(dx, dz) > 5) {
      this.part(p);
      return speed;
    }
    return Math.min(p.pace, m.pace) * clamp(1 - (dx * Math.sin(p.goal) + dz * Math.cos(p.goal) - lead) * 0.45, 0.6, 1.3);
  }
  /** Trennt zwei, die zusammen gehen. */
  part(p: Person): void {
    if (p.mate?.mate === p) p.mate.mate = null;
    p.mate = null;
  }
  /** Rollt gerade ein Zug vorbei, dem dieser hier winken würde? */
  private train(p: Person): boolean {
    return (p.kind === 'kind' || p.id % 4 === 0) && this.w.rail.trains.some((t) => t.v > 0.8 && Math.hypot(this.w.rail.carPose(t, 0, this.spare).x - p.x, this.spare.z - p.z) < 9);
  }
  private spare = pose();

  *wave(p: Person): Script {
    const v = this.w.viewer;
    p.pose = 'wink';
    p.speed = 0;
    while (p.greet > 0) {
      p.goal = v.azimuth(p.x, p.z);
      yield;
    }
    p.pose = 'geh';
  }

  /** Bleibt `sec` Sekunden oder bis `sec()` wahr wird. */
  *stay(p: Person, sec: number | (() => boolean), face?: XZ, pose: Pose = 'steh'): Script {
    const till = this.w.time + (typeof sec === 'number' ? sec : 0), over = typeof sec === 'number' ? () => this.w.time >= till : sec;
    const chat = pose === 'steh' || pose === 'schau' || pose === 'sitz' || pose === 'strick';
    p.pose = pose;
    p.speed = 0;
    while (!over()) {
      if (p.greet > 0) {
        yield* this.wave(p);
        p.pose = pose;
      } else if (p.scene) yield* this.meetings.play(p);
      else {
        if (face) p.goal = Math.atan2(face[0] - p.x, face[1] - p.z);
        if (chat) p.ready = this.w.time;
        if (pose === 'steh') p.pose = this.near(p) && this.train(p) ? 'wink' : 'steh';
      }
      yield;
    }
    p.pose = 'steh';
  }
  /** Steht er am Bahnsteig? */
  private near(p: Person): boolean {
    return p.z > 44 && p.z < 47 && p.x > -31 && p.x < 7;
  }
  /** Wer lange dasselbe tut, sagt es abwechselnd: alle halbe Minute den nächsten Satz. */
  inTurn(p: Person, list: readonly string[]): string {
    return list[Math.floor(this.w.time / 31 + p.id * 0.37) % list.length]!;
  }
  /** Geht heim und verschwindet hinter der Tür, außer `stop` hält ihn unterwegs auf. */
  *goHome(p: Person, stop?: () => boolean): Script {
    const door = doorNode[p.home!.id]!;
    yield* this.walkTo(p, door, p.pace, stop);
    if (p.node !== door) return;
    yield* this.w.wait(0.4);
    p.visible = false;
    p.inside = true;
    // Was unterwegs galt, gilt hinter der Tür nicht mehr. Ohne Notiz sagt die Karte „ist daheim“ oder „schläft“.
    p.note = '';
  }
  *goOut(p: Person): Script {
    if (!p.inside) return;
    p.awake = true;
    p.inside = false;
    p.visible = true;
    p.fade = 4;
    [p.x, p.z] = p.home!.door;
    p.heading = p.goal = p.home!.ry;
    if (p.pet) Object.assign(p.pet, { x: p.x, y: p.y, z: p.z });
    yield* this.w.wait(0.5);
  }
  /** Steht nach einem Zeitsprung schon mitten im Geschehen, sanft eingeblendet. */
  *appear(p: Person, node: number, at: XZ, face: XZ, lift = 0): Script {
    p.awake = true;
    p.inside = false;
    p.visible = true;
    p.fade = 1.4;
    p.node = node;
    [p.x, p.z] = at;
    p.lift = lift;
    p.y = floorAt(p.x, p.z) + lift;
    p.pose = 'steh';
    p.heading = p.goal = Math.atan2(face[0] - at[0], face[1] - at[1]);
    if (p.pet) Object.assign(p.pet, { x: p.x, y: p.y, z: p.z });
    yield;
  }
  /** Setzt jemanden in der Luft auf Höhe y. */
  float(p: Person, y: number): void {
    p.y = y;
    p.aloft = true;
    p.lift = y - floorAt(p.x, p.z);
  }
  /** Wirft einen Schneeball. Trifft er `at`, wird dort gelacht. */
  toss(p: Person, to: XZ, at: Person | null): void {
    const x = p.x + Math.sin(p.goal) * 0.3, z = p.z + Math.cos(p.goal) * 0.3, y = p.y + 0.85 * p.size, t = Math.hypot(to[0] - x, to[1] - z) / 6.5;
    this.fliegt({ x, y, z }, { x: to[0], y: at ? at.y + 0.5 : floorAt(...to), z: to[1] }, t, at);
  }
  /** Schickt einen Schneeball im Bogen auf den Weg. Er ist nach `t` Sekunden da. */
  fliegt(von: Spot, nach: Spot, t: number, at: Person | null = null, bis = Infinity): void {
    this.snowballs.push({ bis, ...von, vx: (nach.x - von.x) / t, vy: (nach.y - von.y) / t + 4.5 * t, vz: (nach.z - von.z) / t, at });
  }
  private throwing(dt: number): void {
    for (const b of this.snowballs) {
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.vy -= 9 * dt;
      b.y += b.vy * dt;
      b.bis -= dt;
      const q = b.at;
      if (!q || q.mood === 'lacht' || q.pose === 'geh' || Math.hypot(b.x - q.x, b.z - q.z) > 0.3) continue;
      b.y = -9;
      q.mood = 'lacht';
      this.hits.push({ p: q, till: this.w.time + 1.3 });
      this.w.emit('schneeball', q.id);
    }
    if (this.snowballs.length) this.snowballs = this.snowballs.filter((b) => b.bis > 0 && b.y > floorAt(b.x, b.z));
    for (const h of this.hits) if (this.w.time >= h.till) h.p.mood = 'ruhig';
    if (this.hits.length) this.hits = this.hits.filter((h) => this.w.time < h.till);
  }
  private hits: { p: Person; till: number }[] = [];

  /** Nimmt jemanden aus allem heraus, woran er mit anderen hängt. Sein Ablauf muss schon beendet sein. */
  löse(p: Person): void {
    this.part(p);
    this.waiting.delete(p);
    Object.assign(p, { aim: null, scene: null, within: '', aboard: '', mood: 'ruhig', carry: false });
  }
  /** Bricht ab, was jemand gerade tut, und fährt an Ort und Stelle mit `next` fort. Nur für die Regie und den gerufenen Chor: Wer an einem Fahrzeug hängt wie Volta, wird von dort weiter gerufen. */
  übernimm(p: Person, next: Script): void {
    p.script?.return();
    this.löse(p);
    Object.assign(p, { visible: true, inside: false, awake: true, alpha: 1, speed: 0, follow: null, greet: 0, rush: false, licht: false, script: next });
  }
  /** Setzt ihn ohne Übergang auf seinen Boden. */
  erde(p: Person): void {
    p.y = floorAt(p.x, p.z) + p.lift;
  }
  /** Bricht ab, was jemand gerade tut, blendet ihn aus und beginnt daheim mit `next`. */
  restart(p: Person, next: Script): void {
    // `return` läuft durch alle finally-Blöcke und gibt Zebrastreifen, Plätze und Schlangen frei.
    p.script?.return();
    this.löse(p);
    p.visible = false;
    p.inside = true;
    p.awake = this.between(6.5, 22);
    p.speed = 0;
    p.fade = 1.6;
    p.node = doorNode[p.home!.id]!;
    p.script = (function* (): Script {
      while (p.alpha > 0) yield;
      p.lift = 0;
      p.hold = '';
      p.pose = 'steh';
      yield* next;
    })();
  }
  /** Schickt alle mit Tagesplan heim, die zu dieser Stunde nicht mehr in `area` gehören. */
  clear(area: (p: Person) => boolean): void {
    for (const p of this.list) if (p.day && p.visible && area(p)) this.restart(p, this.visits.live(p));
  }
  private strollers: Person[] = [];
  between(a: number, b: number): boolean {
    const h = this.w.hour;
    return a < b ? h >= a && h < b : h >= a || h < b;
  }
  *until(a: number, b: number): Script {
    while (!this.between(a, b)) yield* this.w.wait(1.5);
  }

  /* ------------------------------------------------------------ Tagesläufe */

  /** Eigener Platz neben einem Wegpunkt, damit niemand im anderen steht. */
  *beside(p: Person, r: number): Script {
    const n = walk[p.node]!;
    let to: XZ = [n.x, n.z];
    for (let i = p.id; i < p.id + 9; i++) {
      const a = i * 2.39996, k = r * (0.55 + (i % 3) * 0.25);
      to = [n.x + Math.cos(a) * k, n.z + Math.sin(a) * k * 0.45];
      // Auch der Platz eines anderen, der noch unterwegs ist, bleibt frei.
      if (!this.visits.standsNear(to[0], to[1], 0.4) && !this.list.some((q) => q !== p && q.visible && (q.pose !== 'geh' ? Math.hypot(q.x - to[0], q.z - to[1]) : this.heading(q, to)) < 0.4)) break;
    }
    // Wer zugleich ankommt, sucht sich einen anderen Platz.
    this.aside.set(p, to);
    try {
      yield* this.line(p, [to], p.pace);
    } finally {
      this.aside.delete(p);
    }
  }

  private readonly aside = new Map<Person, XZ>();
  /** Abstand des Platzes, auf den `q` gerade zugeht, von `to` */
  private heading(q: Person, to: XZ): number {
    const at = this.aside.get(q);
    return at ? Math.hypot(at[0] - to[0], at[1] - to[1]) : Infinity;
  }

  private *baker(p: Person): Script {
    const h = p.home!;
    const work: XZ = [h.door[0] + Math.sin(h.ry) * 0.9 + Math.cos(h.ry) * 1.5, h.door[1] + Math.cos(h.ry) * 0.9 - Math.sin(h.ry) * 1.5];
    for (;;) {
      p.awake = false;
      p.note = 'schläft schon';
      yield* this.until(3.4, 19);
      p.awake = true;
      p.note = 'macht als Erster Licht';
      this.w.chronicle.log('bäcker', 'Bäcker Krume machte wieder als Erster Licht. Die Sonne reichte Beschwerde ein.', 2);
      yield* this.until(6.4, 19);
      while (this.between(6.4, 18.8)) {
        yield* this.goOut(p);
        p.hold = 'besen';
        p.note = 'fegt die Stufe';
        yield* this.line(p, [work], 1.3);
        yield* this.stay(p, 14, undefined, 'arbeit');
        yield* this.line(p, [h.door], 1.3);
        p.hold = '';
        p.visible = false;
        p.inside = true;
        p.note = 'steht am Ofen';
        yield* this.w.wait(this.rng.range(35, 70));
      }
      yield* this.w.wait(5);
    }
  }

  private eilt(lage: Eile['lage'], note = this.eilig.note): void {
    this.eile = { lage, seit: this.w.time };
    this.eilig.note = note;
  }
  /** Herr Eilig geht jetzt los. false: Er ist nicht daheim, oder für den Schuh ist gerade kein Zug eingefahren. 'runde': Er sitzt sofort im Schienenbus, als hätte er ihn erwischt. Nur für den Film. */
  aufbruch(grund: Grund | 'runde'): boolean {
    if (this.eile.lage !== 'daheim' || (grund === 'schuh' && !this.arrived())) return false;
    this.los = grund;
    return true;
  }
  private arrived(): boolean {
    return this.w.rail.trains.some((t) => t.kind !== 'güter' && halted(t) && t.timer < 1);
  }
  private atPlatform(): Train | undefined {
    return this.w.rail.trains.find((t) => t.kind !== 'güter' && (halted(t) || (t.state === 'abfahrbereit' && t.stop === 'bahnhof')));
  }
  private get dark(): boolean {
    return this.w.power.level[2]! <= 0.5;
  }

  /** Verpasst jeden Zug, es sei denn, der Zug muss auf Strom warten. */
  private *late(p: Person): Script {
    let tried = this.misses;
    for (;;) {
      this.eilt('daheim', this.misses > 1 ? `hat ${this.misses} Züge verpasst` : this.misses ? 'hat einen Zug verpasst' : 'packt in aller Ruhe');
      const grund = yield* this.reason();
      if (grund === 'runde') {
        const at = poi.gleis1!;
        Object.assign(p, { inside: false, awake: true, node: at, x: walk[at]!.x, z: 46.3 });
        yield* this.round(p, this.w.rail.trains.find((t) => t.kind === 'schienenbus')!);
        this.eilt('heim', 'schlendert heim und schaut auf die Uhr');
        yield* this.goHome(p);
        continue;
      }
      this.eilt('raus');
      if (grund === 'schuh' && !this.grace) p.senkel = 'offen';
      p.licht = this.dark && this.w.daylight < 0.3;
      yield* this.goOut(p);
      if (p.senkel === 'offen') {
        // Erst schaut er uns an, dann hört er den Zug.
        p.pose = 'steh';
        yield* this.w.wait(0.7);
        p.mood = 'staunt';
        yield* this.w.wait(0.3);
        p.mood = 'ruhig';
      }
      const train = grund === 'schuh' ? this.atPlatform() ?? null : grund === 'brief' ? yield* this.wish(p) : yield* this.early(p);
      if (train) yield* this.catchIt(p, train);
      if (this.misses - tried >= ELSEWHERE.every && this.between(6, 11) && !this.grace) {
        tried = this.misses;
        yield* this.elsewhere(p);
      }
      this.eilt('heim', 'schlendert heim und schaut auf die Uhr');
      yield* this.goHome(p);
      p.licht = false;
      yield* this.w.wait(4);
    }
  }
  /** Wartet daheim, bis es losgeht. Brief und Bank brauchen Vorlauf; kommt der Zug eher, bleibt der Schuh. */
  private *reason(): Generator<number | void, Grund | 'runde', void> {
    const seen = this.events.ankunft ?? -1;
    for (;;) {
      if (this.los) {
        const g = this.los;
        this.los = null;
        return g;
      }
      if (this.auto && this.between(6, 22)) {
        const next = this.grace ? 'schuh' : this.grund ?? GRUENDE[this.misses % GRUENDE.length]!;
        if (next === 'schuh' || !this.grund) {
          if ((this.events.ankunft ?? -1) !== seen && this.arrived()) return 'schuh';
        }
        if (next !== 'schuh' && !this.dark && this.w.rail.trains.some((t) => t.kind !== 'güter' && Math.abs(this.w.rail.eta(t) - LEAD) < 2)) return next;
      }
      yield;
    }
  }
  /** Bringt erst einen Brief zum Wunschkasten. Zurück kommt der Zug, an dem er danach rennt. */
  private *wish(p: Person): Generator<number | void, Train | null, void> {
    const m = this.w.market, b = MARKET.letterbox, lane = marketLane.bot[8]!;
    let mine = false;
    try {
      p.hold = 'wunschbrief';
      this.eilt('brief', 'bringt noch schnell einen Brief zum Wunschkasten');
      yield* this.walkTo(p, lane, 2.1);
      yield* this.stay(p, () => !m.letterWho, [b.x, b.z], 'schau');
      m.letterWho = p;
      mine = true;
      yield* this.line(p, [[b.x - 0.1, 10.4], [b.x - 0.05, b.z - 0.66]], 1.6);
      this.eilt('einwurf', 'steckt den Brief in den Wunschkasten. Zeit ist ja genug');
      // Hebt ihn an den Schlitz und schiebt ihn langsam hinein. Wer den Ablauf ändert, ändert auch 'wunschbrief' in view/folk.
      p.goal = 0;
      p.pose = 'arbeit';
      yield* this.w.wait(1.9);
      p.hold = 'koffer';
      m.dropped();
      // Nickt dem Kasten zu, bis der Zug pfeift.
      let train = this.atPlatform();
      yield* this.stay(p, () => !!(train = this.atPlatform()) || !this.between(5, 23), [b.x, b.z], 'schau');
      if (train) {
        this.eilt('schreck', 'hört den Zug');
        const at = walk[poi.gleis1!]!;
        yield* this.stay(p, 0.8, [at.x, at.z], 'horcht');
        p.rush = true;
        this.eilt('rennt', `rennt zum Zug „${train.name}“`);
      }
      yield* this.line(p, [[b.x - 0.1, 10.4], [walk[p.node]!.x, walk[p.node]!.z]], train ? 3.2 : 1.6);
      return train ?? null;
    } finally {
      p.hold = 'koffer';
      p.rush = false;
      if (mine) m.letterWho = null;
    }
  }
  /** Ist einmal viel zu früh, setzt sich auf die Bank und schläft ein. Zurück kommt der Zug nur, wenn er ihn noch kriegen kann. */
  private *early(p: Person): Generator<number | void, Train | null, void> {
    this.eilt('früh', 'ist heute viel zu früh. Endlich einmal');
    yield* this.walkTo(p, poi.gleis1!, 2.1);
    const seat = this.visits.claim(p, 'stadt/bahnhof:bank'), s = seat?.stand;
    // Alle Bänke besetzt: Dann eben im Stehen, bis der Schuh aufgeht.
    if (!seat || !s) {
      let train = this.atPlatform();
      yield* this.stay(p, () => !!(train = this.atPlatform()) || !this.between(5, 23), [p.x, 50], 'schau');
      return train ?? null;
    }
    try {
      yield* this.line(p, [...(s.via ?? []), s.at], 1.6);
      p.note = 'sitzt auf der Bank. Der Zug kommt gleich';
      const tired = this.w.time + 3, late = this.w.time + 45;
      // Hält bis zuletzt durch. Kaum steht der Zug da, fallen die Augen zu.
      yield* this.stay(p, () => (this.w.time > tired && !!this.atPlatform()) || this.w.time > late, s.face, 'sitz');
      this.eilt('schläft', 'ist auf der Bank eingeschlafen');
      let train: Train | undefined;
      // Den Strom und das Wunder verschläft er nicht: Dann steht der Zug noch, wenn er aufwacht.
      yield* this.stay(p, () => {
        train ??= this.atPlatform();
        return (!!train && (rolling(train) || ((this.grace || this.dark) && halted(train) && train.timer > 6))) || !this.between(5, 23);
      }, s.face, 'schlaf');
      this.eilt('wacht', 'wacht auf und reckt sich');
      yield* this.stay(p, train && rolling(train) ? 2.2 : 1.2, s.face, 'gähn');
      yield* this.line(p, [...(s.via ?? [])].reverse(), 1.8);
      if (train && rolling(train)) {
        yield* this.miss(p);
        return null;
      }
      return train ?? null;
    } finally {
      seat.free();
    }
  }
  private *catchIt(p: Person, train: Train): Script {
    const late = this.eile.lage === 'rennt', left = () => this.distance(p.node, poi.gleis1!) - Math.hypot(p.x - walk[p.node]!.x, p.z - walk[p.node]!.z);
    // Vom Haus reicht es noch für den Schuh, vom Markt gerade nicht mehr. Was ihn ein Auto am Überweg kostet, holt er auf.
    const due = this.w.time + (train.state === 'hält' ? STAY - train.timer : DOORS - train.timer) + (late ? 0.5 : -SHOE);
    if (p.node !== poi.gleis1!) {
      if (!late) this.eilt('rennt', `rennt zum Zug „${train.name}“`);
      p.rush = true;
      try {
        yield* this.walkTo(p, poi.gleis1!, () => clamp(left() / Math.max(0.5, due - this.w.time), 2.2, 4.2));
      } finally {
        p.rush = false;
      }
    }
    // Kurz vor dem Ziel ist immer noch etwas
    if (!this.grace && !rolling(train) && !this.dark && !(late && train.state === 'abfahrbereit')) {
      this.eilt('schuh', 'bindet sich noch schnell den Schuh');
      p.pose = 'schuh';
      while (!rolling(train) && !this.dark) yield;
      // Der Zug fährt schon, und er bindet noch. Wer zuschaut, merkt es vor ihm.
      if (rolling(train)) yield* this.w.wait(UNAWARE - BOW);
      p.senkel = 'zu';
      if (rolling(train)) {
        yield* this.w.wait(BOW);
        this.eilt('schreck', 'merkt, dass der Zug fährt');
        p.pose = 'schreck';
        yield* this.w.wait(0.35);
        p.goal = Math.atan2(9, 49 - p.z);
        yield* this.w.wait(0.65);
      }
    }
    p.senkel = 'zu';
    while (late && train.state === 'abfahrbereit') yield;
    if (!halted(train)) return yield* this.miss(p, late);
    this.eilt('erwischt', 'ERWISCHT DEN ZUG!');
    this.w.chronicle.log('eilig', this.grace ? 'Weihnachtswunder am Gleis: Der Zug wartete auf Herrn Eilig. Er fuhr eine Runde und weinte ein bisschen.' : 'Sensation: Herr Eilig erreicht den Zug, weil dieser im Dunkeln warten musste. Er wirkte ratlos.', 9);
    yield* this.line(p, [[p.x, 46.3]], 2);
    this.grace = false;
    yield* this.round(p, train);
  }
  /** Fährt mit bis zum nächsten Halt am Bahnhof und steigt stolz wieder aus. */
  private *round(p: Person, train: Train): Script {
    p.visible = p.licht = false;
    p.aboard = train.name;
    this.eilt('fort', 'ERWISCHT DEN ZUG!');
    while (!rolling(train)) yield;
    while (!(halted(train) && train.timer > 3)) yield;
    p.visible = true;
    p.aboard = '';
    this.eilt('zurück', 'war eine Runde fort und ist sehr stolz');
    p.mood = 'froh';
    yield* this.line(p, [[p.x, 45.2]], 1.4);
    yield* this.stay(p, 3, [p.x, 38], 'schau');
    p.mood = 'ruhig';
  }
  /** `hutab`: winkt mit dem Hut statt mit der Hand */
  private *miss(p: Person, hutab = false): Script {
    this.misses++;
    p.hutab = hutab;
    this.eilt('verpasst', `verpasst Zug Nummer ${this.misses}`);
    this.w.chronicle.log('eilig', `Herr Eilig verpasste ${this.misses === 1 ? 'einen Zug' : `seinen ${this.misses}. Zug`}. „Knapp“, sagte er.`, 4);
    const gone: XZ = [p.x + 9, 49];
    yield* this.stay(p, 4, gone, 'nachwink');
    this.eilt('seufzt', 'seufzt');
    yield* this.stay(p, 6, gone, 'seufz');
    p.hutab = false;
  }

  /** Ab und zu versucht es Herr Eilig am Kragenknopf. Nur wenn es die Bank dort gibt, also die Region eingeschaltet ist. */
  private *elsewhere(p: Person): Script {
    const bench = this.visits.rooms.get(ELSEWHERE.bench);
    if (!bench || this.distance(p.node, bench.nodes[0]!) === Infinity) return;
    p.note = 'versucht es heute einmal am Kragenknopf';
    this.away = true;
    try {
      for (const _ of this.visits.visit(p, ELSEWHERE.bench, () => this.grace)) {
        if (p.pose === 'sitz') p.note = 'sitzt am Kragenknopf. Verpassen kann er hier nichts';
        yield;
      }
      p.hold = 'koffer';
      p.note = 'geht den weiten Weg zurück und schaut auf die Uhr';
      yield* this.goHome(p);
    } finally {
      p.hold = 'koffer';
      this.away = false;
    }
  }

  private *fish(p: Person): Script {
    for (;;) {
      p.note = this.inTurn(p, ['angelt. Beißt es, wäre er überrascht', 'schweigt. Der Fisch auch', 'hat eben gezuckt. Es war die Kälte']);
      yield* this.w.wait(2);
    }
  }

  private *skier(p: Person, i: number): Script {
    const o = pose();
    const HUT: XZ = [103, -2.4];
    yield* this.w.wait(i * 7);
    for (;;) {
      p.note = 'trocknet die Handschuhe';
      yield* this.until(8.4, 16.3);
      [p.x, p.z] = HUT;
      p.visible = true;
      let runs = 0;
      while (this.between(8.4, 16.3)) {
        p.note = 'steht am Lift an';
        yield* this.line(p, [[101.5, -0.4 + 0.2]], 1.3);
        while (this.list.some((q) => this.slopes.get(q.id)! < 3 && q !== p)) yield;
        p.pose = 'ski';
        p.note = 'lässt sich hinaufziehen';
        for (let s = 0; s < liftPath.len; s += 1.9 * DT * this.w.power.level[4]!) {
          this.slopes.set(p.id, s);
          liftPath.at(s, o);
          p.x = o.x;
          p.z = o.z;
          p.goal = Math.atan2(o.dx, o.dz);
          yield;
        }
        this.slopes.delete(p.id);
        yield* this.line(p, [[91, -39.2], [88.8, -38.8]], 1.3);
        while (this.list.some((q) => q !== p && this.slopes.get(q.id)! > 100 && this.slopes.get(q.id)! < 111)) yield;
        p.pose = 'ski';
        p.note = i === 1 ? 'fährt schneller, als er kann' : 'wedelt talwärts';
        let s = 0, v = 0.5;
        const top = i === 5 ? 2.6 : 3.7;
        while (s < skiPath.len - 0.1) {
          this.slopes.set(p.id, 100 + s);
          const left = skiPath.len - s;
          let lead = 99;
          for (const [id, q] of this.slopes) if (id !== p.id && q >= 100 + s) lead = Math.min(lead, q - 100 - s);
          v = damp(v, Math.min(top, left * 0.9 + 0.3, Math.max(0.2, (lead - 2) * 1.2)), 1.5, DT);
          s += v * DT;
          const amp = 1.7 * clamp(s / 5) * clamp(left / 5);
          skiPath.at(s, o, Math.sin(s * 0.75) * amp);
          p.goal = Math.atan2(o.dx, o.dz) - Math.cos(s * 0.75) * 0.75 * clamp(s / 5) * clamp(left / 5);
          p.x = o.x;
          p.z = o.z;
          p.speed = v;
          yield;
        }
        this.slopes.delete(p.id);
        if (++runs % 3 === 0) {
          yield* this.line(p, [HUT], 1.3);
          p.visible = false;
          yield* this.w.wait(12);
          p.visible = true;
        }
      }
      yield* this.line(p, [HUT], 1.3);
      p.visible = false;
    }
  }

  private *foxNight(p: Person): Script {
    const den: XZ = [-71, -26];
    const edge: XZ[] = [[-70.5, -20], [-68.5, -12], [-71.5, -5.5]];
    for (;;) {
      p.note = 'schläft im Bau';
      yield* this.until(22.6, 3.4);
      [p.x, p.z] = den;
      p.visible = true;
      p.note = 'schnürt durch den Schnee';
      yield* this.line(p, [...edge, [walk[poi.waldrand!]!.x, walk[poi.waldrand!]!.z]], 2);
      p.node = poi.waldrand!;
      yield* this.walkTo(p, poi.stand3!, 2.3);
      yield* this.line(p, [[stalls[3]!.x - 1, stalls[3]!.z + 1.3]], 1.4);
      yield* this.stay(p, 2.5, [stalls[3]!.x, stalls[3]!.z], 'schau');
      p.hold = 'wurst';
      this.w.market.steal();
      p.note = 'hat eine Wurst. Hatte er schon immer';
      this.w.chronicle.log('fuchs', 'Wieder fehlt eine Bratwurst. Zeugen beschreiben den Täter als „flauschig“. Spuren führen in den Wald.', 6);
      yield* this.line(p, [[walk[p.node]!.x, walk[p.node]!.z]], 1.8);
      yield* this.walkTo(p, poi.waldrand!, 2.6);
      yield* this.line(p, [...edge].reverse(), 2.4);
      yield* this.line(p, [den], 2);
      p.hold = '';
      p.visible = false;
      yield* this.w.wait(12);
    }
  }

  private *master(p: Person): Script {
    let shift = Math.floor(this.w.hour / 2);
    for (;;) {
      const now = Math.floor(this.w.hour / 2), calm = () => this.w.rail.trains.every((t) => t.kind === 'güter' || (t.stop !== 'bahnhof' && this.w.rail.eta(t) > 8));
      if (now !== shift && calm()) {
        // Alle zwei Stunden in die Dienststube, die Uhren vergleichen
        shift = now;
        p.note = 'vergleicht drei Uhren und nimmt die mittlere';
        yield* this.line(p, [[-8.05, 44.6], [-8.05, 42.4]], 1.3);
        const till = this.w.time + 20;
        yield* this.stay(p, () => !calm() || this.w.time > till, [-7.4, 40.2], 'schau');
        yield* this.line(p, [[-8.05, 44.6], [-8.6, 44.9]], 1.5);
      }
      const at = this.w.rail.trains.some((t) => t.stop === 'bahnhof' && (t.state === 'hält' || t.state === 'abfahrbereit'));
      p.goal = at ? 0.4 : Math.PI * 0.5;
      p.pose = at && this.w.rail.trains.some((t) => t.stop === 'bahnhof' && t.state === 'abfahrbereit') ? 'wink' : 'steh';
      p.note = at ? 'hebt gleich die Kelle' : 'vergleicht zwei Uhren';
      if (p.greet > 0) yield* this.wave(p);
      yield;
    }
  }

  /* --------------------------------------------------------------- Rahmen */

  /**
   * Winkt nebenbei und macht dabei weiter, was er gerade tut. Kein Ablauf fragt danach: Weg, Haltung und Zufall bleiben gleich, auch im Film.
   * Ohne freie Hand nickt er nur. false: Er kann gerade nicht einmal das.
   */
  winkt(p: Person, sekunden = 1.8, hüpft = false): boolean {
    if (!p.visible || p.kind === 'fuchs' || p.pose === 'liegt' || p.pose === 'hinfall') return false;
    p.gruss = sekunden;
    p.hüpft = hüpft;
    return true;
  }
  /** Wer lange beobachtet wird, merkt es irgendwann. */
  notice(x: number, z: number): void {
    if (this.w.time < this.nextNotice) return;
    const p = this.list
      .filter((q) => q.visible && q.greetable && q.kind !== 'fuchs' && q.calm <= 0 && q !== this.eilig && (q.pose === 'geh' || q.pose === 'steh' || q.pose === 'schau' || q.pose === 'lehnt' || (q.pose === 'sitz' && this.visits.at('stadt/burgruine:stockbrot').includes(q))) && Math.hypot(q.x - x, q.z - z) < 9)
      .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (!p) return;
    p.greet = 3.6;
    p.calm = 40;
    this.w.viewer.waves++;
    this.nextNotice = this.w.time + 2.8;
    this.w.emit('wink', p.id);
  }
  private nextNotice = 0;

  /** 0…1: brennt Licht im Haus? */
  lit(h: House): number {
    const hour = this.w.hour;
    if (h.role === 'bäckerei') return hour > 3.4 && hour < 20 && (hour < 8 || hour > 15.6) ? 1 : 0;
    // Bei Sturm und dichtem Nebel macht auch mittags Licht, wer zu Hause ist.
    const dark = hour > 15.4 + h.seed * 1.7 || hour < 8 || this.w.weather.clarity < 0.55 - h.seed * 0.08;
    if (!dark) return 0;
    if (this.occupied === null) {
      this.occupied = new Map();
      for (const p of this.list) if (p.home) this.occupied.set(p.home.id, [...(this.occupied.get(p.home.id) ?? []), p]);
    }
    const who = this.occupied.get(h.id), door = this.visits.houseDoors.get(h.id);
    const evening = hour > 15 && hour < 20.8 + h.seed * 2.6, morning = hour > 5.6 + h.seed * 1.5 && hour < 8;
    if (who?.some((p) => p.inside && p.awake && hour > 5) || (door && this.visits.crowd(door.key))) return 1;
    return evening || morning ? 1 : 0;
  }
  private occupied: Map<number, Person[]> | null = null;

  /** Nach einem Zeitsprung stehen alle dort, wo ihr Tagesplan sie zu dieser Stunde sieht. */
  private clock(dt: number): void {
    const d = this.w.hour - this.lastHour - dt / HOUR, off = Math.abs(d - 24 * Math.round(d / 24));
    this.lastHour = this.w.hour;
    if (off > 0.002) (this.skew += off), (this.calm = 0);
    else this.calm += dt;
    if (this.skew < 0.3 || this.calm < 0.25) return;
    this.skew = 0;
    // Wer gerade im Laternenumzug geht, löscht oder der Katze ausweicht, ist mitten in etwas, das man sieht. Er macht es fertig und geht dann nach der neuen Uhr weiter.
    const dabei = (p: Person): boolean => !!p.day?.call?.bleibt?.() || einsatz(this.w).has(p) || tauscher(this.w).has(p) || zuschauer(this.w).has(p);
    for (const p of this.list) if (p.day && !dabei(p)) this.restart(p, this.visits.live(p, true, p.circle.self.range(0, 1.2)));
  }
  private lastHour = NaN;
  private skew = 0;
  private calm = 1;

  step(dt: number): void {
    this.dt = DT = dt;
    this.clock(dt);
    this.cableway.step();
    this.meetings.step(dt);
    this.wild.step(dt);
    this.throwing(dt);
    this.snowman = Math.max(0.1, this.snowman - this.w.daylight * (1 - this.w.weather.cloud) * 0.0001 * dt);
    // Was für alle gleich ist, nur einmal: wer gerade anderswo mitmacht, und wie schnell man auf den Boden kommt (`damp` mit 18).
    const { w } = this, katze = publikum(w), holz = holzleute(w), feuer = löschende(w), schwebt = Math.exp(-18 * dt);
    for (const p of this.list) {
      if (p.greet) p.greet = Math.max(0, p.greet - dt);
      if (p.gruss) p.gruss = Math.max(0, p.gruss - dt);
      p.calm -= dt;
      p.left = 1;
      // Meist ruhen Katze, Holz und Feuer. Dann ist nur gefragt, wer den Takt dafür gibt: Löschke, die Sägemeisterin und der Erste in der Liste.
      const ruht = !feuer.wer.size && !holz.wer.size && holz.zeit === w.time && !katze.wer.size && !katze.lief && gang(w) < 0 && p.name !== LÖSCHKE && !amWerk(p);
      if ((ruht || (!weichtAus(w, katze, p, dt) && !(!trägtHolz(w, holz, p, dt) && löschtMit(w, feuer, p, dt)) && !tauschtMit(w, holz, p, dt))) && p.script && (p.script !== p.doze.script || w.time >= p.doze.till)) {
        const { script } = p, innen = p.innen?.script === script ? p.innen : null;
        let r = (innen ? innen.lauf : script).next();
        // Der innere Teil ist zu Ende: Im selben Schritt macht der Ablauf danach weiter.
        if (innen) r.done ? (r = script.next()) : innen.danach?.();
        const till = r.value;
        p.doze.script = typeof till === 'number' ? script : null;
        p.doze.till = till ?? 0;
      }
      if (!p.lift) p.aloft = false;
      const ziel = richtung(w, p);
      // Die meisten schauen schon dorthin. `+ 0` macht wie `angleDamp` aus -0 eine 0.
      p.heading = p.heading === ziel ? ziel + 0 : angleDamp(p.heading, ziel, 9, dt);
      const moving = p.pose === 'geh' || p.pose === 'eis';
      const before = p.phase;
      p.phase += moving ? (p.speed * dt * (p.rush ? 5.8 : 3.4)) / p.size : dt;
      if (p.kind !== 'elf') {
        const y = this.ground(p) + p.lift + (seated(p.pose) ? aufSitz(SITZ, p.size) : 0);
        p.y = y + (p.y - y) * schwebt;
      }
      p.alpha = clamp(p.alpha + (p.visible ? dt : -dt) * p.fade);
      if (p.pose === 'geh' && p.visible && Math.floor(before / Math.PI) !== Math.floor(p.phase / Math.PI) && this.tracks.length < 200 && (p.kind === 'fuchs' || this.onSnow(p.x, p.z)))
        this.tracks.push({ x: p.x, z: p.z, heading: p.heading, kind: p.kind === 'fuchs' ? 'fuchs' : 'mensch' });
      if (p.pet) {
        // Auf einer Terrasse oder in der Gondel bleibt der Hund dicht bei seinem Menschen und auf dessen Boden.
        const d = p.pet, back = p.heading - 0.7 * d.side, gap = p.aloft ? 0.5 : 1.05, tx = p.x - Math.sin(back) * gap, tz = p.z - Math.cos(back) * gap;
        d.y = p.aloft ? p.y : floorAt(d.x, d.z);
        const dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz);
        if (l > 0.12) {
          const s = Math.min(l, Math.max(0.6, l * 3) * dt);
          d.x += (dx / l) * s;
          d.z += (dz / l) * s;
          d.heading = angleDamp(d.heading, Math.atan2(dx, dz), 7, dt);
          d.phase += s * 7;
        }
      }
    }
  }
  /** Boden unter `p`. Die meisten stehen, sitzen oder sind daheim. */
  private ground(p: Person): number {
    const g = p.ground;
    if (g.x !== p.x || g.z !== p.z) {
      g.x = p.x;
      g.z = p.z;
      g.y = floorAt(p.x, p.z);
    }
    return g.y;
  }
  private onSnow(x: number, z: number): boolean {
    return (z > 66 && x > -48) || (x > 56 && z < -14) || (x < -62 && z < 45 && (z > 12 || z < -5));
  }
}
let DT = 1 / 30;
export const rolling = (t: Train): boolean => t.state === 'fährt';
export const halted = (t: Train): boolean => t.state === 'hält' && t.stop === 'bahnhof';
