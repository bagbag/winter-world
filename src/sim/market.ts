import { TAU, approach, clamp, makeRng } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { HOUR } from './visit.ts';
import { MARKET, doorNode, houseOf, marketLane, poi, stalls, walk, type House } from '../world/layout.ts';
import type { Hold, People, Person } from './people.ts';
import { DAY_SECONDS, type World } from './world.ts';
import { townHouses } from './homes.ts';

type Script = Generator<number | void, void, void>;
/** Wie `Script`, meldet am Ende aber, ob es geklappt hat. */
type Attempt = Generator<number | void, boolean, void>;

export const STOCK = 12;
export const HORSES = 6;
export const TREES = 6;
const PLACES = 4;
/** Was man in der Hand hält, wenn man an Bude i gekauft hat; '' = sitzt schon auf dem Kopf. */
export const WARE: readonly Hold[] = ['becher', 'mandeln', 'kerze', 'bratwurst', 'teddy', 'lebkuchen', '', 'stern'];
/** Vorlauf der Musiker in Stunden: Anziehen, Zebrastreifen, Notensuche */
const LEAD = 1.3;
/** So lange singt der Chor in s, wenn ihn jemand ruft */
const STÄNDCHEN = 62;
/** Wer beim Ruf höchstens so weit von der Bühne weg ist, rennt mit diesem Tempo hin. Wer weiter weg ist, ist nicht im Bild, und die Bühne bliebe zu lange leer. */
const RUFWEITE = 6.5, RENNT = 4;
const GUESTS = ['Bummel-Berta', 'Nasch-Nils', 'Trödel-Trudi', 'Flitze-Fine', 'Punsch-Peter', 'Guck-Gundula', 'Senf-Simon', 'Hopser-Henri', 'Zimt-Zita', 'Frier-Fred', 'Schal-Schorsch', 'Kicher-Kati', 'Muff-Martha', 'Plausch-Pia', 'Stiefel-Stefan', 'Zappel-Zoe'];
const G = 0, KERZEN = 2, WURST = 3, HERZEN = 5, MUETZEN = 6;

export type Booth = {
  /** Klappe, 0 zu … 1 offen */
  open: number;
  goal: number;
  /** Jemand steht hinter der Theke */
  staffed: boolean;
  stock: number;
  /** Anstehende; der Erste wird bedient */
  line: Person[];
  busy: boolean;
  sold: number;
  /** Wer seinen Becher zurückbringt; der Erste steht an der Theke */
  cups: Person[];
};
type Kind = 'tisch' | 'tonne' | 'bank' | 'musik' | 'krippe';
type Spot = { kind: Kind; x: number; z: number; face: XZ; via: XZ[]; node: number; who: Person | null; table: number; sit: boolean };
export type Sparrow = { x: number; y: number; z: number; heading: number; fly: number; t: number; dur: number; from: number[]; to: number[]; home: boolean; peck: number };
export type Ride = 'zu' | 'einsteigen' | 'fahrt' | 'halt';

/** Führt einen Ablauf aus und gibt danach frei, was er belegt hat; auch wenn er abgebrochen wird. */
function* guard<T>(run: Generator<number | void, T, void>, release: () => void): Generator<number | void, T, void> {
  try {
    return yield* run;
  } finally {
    release();
  }
}
const drop = (l: Person[], p: Person): void => {
  const k = l.indexOf(p);
  if (k >= 0) l.splice(k, 1);
};
const dir = (i: number): 1 | -1 => (stalls[i]!.z < 5 ? 1 : -1);
const laneZ = (i: number): number => (stalls[i]!.z < 5 ? 0.6 : 9.4);
/** Schlange an Bude i, Platz k: an der Theke entlang nach Westen. */
export const queueAt = (i: number, k: number): XZ => [stalls[i]!.x + 0.6 - k * 0.64, stalls[i]!.z + dir(i) * 1.58];
/** Schlange zur Becherrückgabe, Platz k: der Erste rechts an der Glühweintheke, die anderen dahinter nach Osten. */
const cupsAt = (k: number): XZ => (k ? [stalls[G]!.x + 1.32 + (k - 1) * 0.55, 0] : [stalls[G]!.x + 1.32, stalls[G]!.z + 1.5]);
/** So hoch über der Mitte seines Rückens liegt der Sattel. */
const SATTEL = 0.005;
/** Wo Pferd i gerade ist; y ist die Mitte des Rückens. */
export function horseAt(i: number, ang: number): { x: number; y: number; z: number; heading: number } {
  const a = ang + (i / HORSES) * TAU;
  return { x: MARKET.carousel.x + Math.cos(a) * 1.5, y: 0.66 + 0.14 * Math.sin(ang * 3 + i * 2.1), z: MARKET.carousel.z + Math.sin(a) * 1.5, heading: -a };
}
const nearLane = (x: number, z: number): number => {
  const l = z < 5 ? marketLane.top : marketLane.bot;
  return l.reduce((a, b) => (Math.abs(walk[a]!.x - x) <= Math.abs(walk[b]!.x - x) ? a : b));
};

/** Der Weihnachtsmarkt: Buden, Kundschaft, Karussell, Kapelle, Nachschub und Spatzen. */
const onMarket = (p: Person): boolean => p.x > -27 && p.x < 3 && p.z > -4.5 && p.z < 14.5;

/** Je Bude: was zu tun ist, wenn niemand kauft */
const TIDY = [
  ['rührt im Kessel', 'schnuppert am Kessel und nickt'], ['röstet Mandeln', 'schüttelt die Pfanne, dass es klappert'], ['stellt Kerzen nach Größe auf', 'riecht an jeder Kerze. Alle riechen nach Kerze'], ['wendet Würste', 'dreht die Würste auf die Sonnenseite'],
  ['zieht jedes Spielzeug einmal auf', 'spielt. Nur zur Prüfung'], ['schreibt Namen auf Herzen', 'sucht einen Namen, der auf das kleine Herz passt'], ['probiert die eigenen Mützen', 'trägt gerade drei Mützen'], ['faltet einen Stern', 'zählt die Zacken noch einmal'],
] as const;
/** Fiete neben dem Schlitten, solange alle Buden voll sind */
const IDLE = ['steht am Schlitten und wartet, dass jemand etwas braucht', 'zählt die Kisten auf dem Schlitten. Es sind noch alle da', 'schaut, bei wem die Auslage leer wird'] as const;

export class Market {
  readonly w: World;
  booths: Booth[] = stalls.map(() => ({ open: 0, goal: 0, staffed: false, stock: 0, line: [], busy: false, sold: 0, cups: [] }));
  carousel = { ang: 0, v: 0, phase: 'zu' as Ride, t: 0, seats: Array.from({ length: HORSES }, () => null as Person | null), mounted: new Set<Person>(), line: [] as Person[], staffed: false, rides: 0 };
  /** Was gerade gespielt wird */
  music: '' | 'bläser' | 'chor' = '';
  trees = TREES;
  letters = 0;
  /** Kisten für den Markt, die am Bahnhof warten */
  depot = 3;
  sled = { x: 0, z: 0, heading: 0, load: 0, visible: false, alpha: 0 };
  birds: Sparrow[] = [];
  crumbs = MARKET.tables.map(() => 0.3);
  readonly spots: Spot[] = [];
  private band: { p: Person; ready: boolean; at: XZ; brass: boolean }[] = [];
  /** Bis dahin in `w.time` singt der Chor auf Wunsch, zu jeder Stunde */
  private gerufen = -Infinity;
  private treeBuyer: Person | null = null;
  private treeSeller = false;
  private porter: Person | null = null;
  /** Wer gerade am Wunschkasten steht oder dorthin geht */
  letterWho: Person | null = null;
  private rng = makeRng(2512);
  private people!: People;
  /** Wer zu welcher Stunde hier sein soll, und wie man ihn dafür umstellt */
  private cast: (() => void)[] = [];
  private last = NaN;
  // Der Weltbeginn ist auch ein Sprung: Um 15 Uhr läuft der Markt längst.
  private skew = 1;
  private calm = 1;

  constructor(w: World) {
    this.w = w;
    // Jeder Zug am Bahnhof bringt ein paar Kisten für den Markt mit.
    w.on((k) => {
      if (k === 'ankunft') this.depot = Math.min(9, this.depot + 3);
    });
    const add = (kind: Kind, x: number, z: number, face: XZ, via: XZ[], node: number, table = -1, sit = false) => this.spots.push({ kind, x, z, face, via, node, who: null, table, sit });
    MARKET.tables.forEach(([x, z], t) => {
      const top = z < 5, lz = top ? 0.6 : 9.4;
      for (const [dx, dz] of [[-0.6, 0], [0.6, 0], [0, top ? -0.6 : 0.6]] as const) add('tisch', x + dx, z + dz, [x, z], [[x + dx, lz]], nearLane(x, z), t);
    });
    const b = MARKET.barrel;
    for (const a of [0, 1, -1, 1.95, -1.95]) {
      const via: XZ[] = [];
      const g = a < 0 ? -1 : 1;
      for (let k = 0; k <= 6; k++) {
        const q = g * Math.PI + ((a - g * Math.PI) * k) / 6;
        via.push([b.x + Math.cos(q) * 1.25, b.z + Math.sin(q) * 1.25]);
      }
      add('tonne', b.x + Math.cos(a) * 0.82, b.z + Math.sin(a) * 0.82, [b.x, b.z], via, poi.marktW!);
    }
    MARKET.benches.forEach(([x, z, ry]) => {
      const f = Math.cos(ry);
      for (const u of [-0.34, 0.34]) add('bank', x + u, z, [x + u, z + f * 9], [[x + u, z + f * 0.75]], nearLane(x, z), -1, true);
    });
    const c = MARKET.podium;
    for (let i = 0; i < 9; i++) {
      const row = i < 5 ? 0 : 1, x = c.x + (row ? i - 6.5 : i - 2) * 0.86, z = c.z + (row ? 3.85 : 3);
      add('musik', x, z, [c.x, c.z], [[x, 9.0]], nearLane(x, 9));
    }
    for (const x of [-0.35, 0.35]) add('krippe', MARKET.crib.x + x, MARKET.crib.z + 1.65, [MARKET.crib.x, MARKET.crib.z], [], nearLane(MARKET.crib.x, 0));
    for (let i = 0; i < 9; i++) this.birds.push({ ...this.roof(i), heading: i, fly: 0, t: 3 + i, dur: 0, from: [], to: [], home: true, peck: 0 });
  }

  /* --------------------------------------------------------------- Zustand */

  get storm(): boolean {
    return this.w.weather.kind === 'sturm';
  }
  get dark(): boolean {
    return this.w.power.level[2]! < 0.4;
  }
  private between(a: number, b: number): boolean {
    return this.w.hour >= a && this.w.hour < b;
  }
  /** Füllt eine Bude auf; woher die Ware stammt, weiß nur der Lieferant. Gibt zurück, was Platz fand. */
  refill(i: number, n: number): number {
    const b = this.booths[i]!, k = Math.max(0, Math.min(n, STOCK - b.stock));
    b.stock += k;
    return k;
  }
  /** Der Fuchs bedient sich. */
  steal(): void {
    const b = this.booths[WURST]!;
    b.stock = Math.max(0, b.stock - 1);
    this.missing = true;
  }
  private missing = false;
  private selling(i: number): boolean {
    const b = this.booths[i]!;
    return b.staffed && b.stock > 0 && b.goal > 0.9 && !this.storm;
  }

  /** Merkt, wenn die Uhr verstellt oder vorgespult wurde, und zieht den Markt nach, sobald sie wieder ruhig läuft. */
  private clock(dt: number): void {
    const d = this.w.hour - this.last - (dt * 24) / DAY_SECONDS, off = Math.abs(d - 24 * Math.round(d / 24));
    this.last = this.w.hour;
    if (off > 0.002) (this.skew += off), (this.calm = 0);
    else this.calm += dt;
    if (this.skew < 0.3 || this.calm < 0.2) return;
    this.skew = 0;
    for (const fit of this.cast) fit();
    if (!this.between(9.5, 22)) this.people.clear((p) => this.visitors.has(p) || onMarket(p));
  }

  step(dt: number): void {
    this.clock(dt);
    const w = this.w, night = this.dark;
    for (const b of this.booths) b.open = approach(b.open, b.goal, dt * (this.storm ? 0.7 : 0.4));

    // Karussell
    const c = this.carousel, on = c.staffed && !this.storm && w.power.level[2]! > 0.5;
    c.t += dt;
    if (c.phase === 'zu') {
      if (c.staffed && !this.storm) this.phase('einsteigen');
    } else if (c.phase === 'einsteigen') {
      if (!c.staffed || this.storm) {
        if (!c.seats.some(Boolean)) this.phase('zu');
      } else if (on && c.t > 7 && c.seats.every((s) => !s || c.mounted.has(s)) && (c.t > 24 || c.line.length === 0 || c.seats.every(Boolean))) {
        this.phase('fahrt');
        c.rides++;
        w.emit('karussell', 1);
      }
    } else if (c.phase === 'fahrt') {
      if (!on) c.t -= dt;
      if (c.t > 25 || !c.staffed || this.storm) this.phase('halt');
    } else if (c.v === 0) {
      this.phase('einsteigen');
      w.emit('karussell', 0);
    }
    c.v = approach(c.v, c.phase === 'fahrt' && on ? 0.62 : 0, dt * (c.phase === 'halt' ? 0.16 : 0.12));
    c.ang += c.v * dt;
    c.seats.forEach((p, i) => {
      if (!p || !c.mounted.has(p)) return;
      const h = horseAt(i, c.ang);
      p.x = h.x;
      p.z = h.z;
      p.lift = h.y + SATTEL;
      p.heading = p.goal = h.heading;
      p.pose = 'reit';
    });

    // Musik. Ein Sturm beendet auch das Ständchen, danach steht niemand mehr auf der Bühne.
    if (this.storm) this.gerufen = -Infinity;
    const ready = this.band.filter((b) => b.ready).length;
    const now = this.programme();
    // Gerufen fangen die an, die schon da sind. Die anderen kommen singend dazu.
    const play = now && ready >= (this.music || this.ständchen ? 3 : 6) ? now : '';
    if (play !== this.music) {
      if (this.music) w.emit(this.music, 0);
      this.music = play;
      if (play) {
        w.emit(play, 1);
        w.chronicle.log('musik', play === 'chor' ? 'Der Marktchor sang drei Lieder. Beim vierten kannte nur noch die Kantorin den Text.' : 'Platzkonzert der Marktkapelle. Die Tuba kam wie immer etwas später, dafür umso tiefer.', 3);
      }
    }
    if (night && this.music === 'chor') w.chronicle.log('musik', 'Stromausfall mitten im Lied. Der Chor sang im Dunkeln weiter, und es war so still wie schön.', 7);
    if (night && this.booths[KERZEN]!.line.length > 1) w.chronicle.log('kerzen', 'Beim Stromausfall bildete sich am Kerzenstand die längste Schlange des Jahres. Man konnte sie gut sehen.', 6);

    this.sled.visible = (this.porter?.alpha ?? 0) > 0;
    this.sled.alpha = this.porter?.alpha ?? 0;
    if (this.porter?.visible) {
      const p = this.porter, s = this.sled;
      const tx = p.x - s.x, tz = p.z - s.z, l = Math.hypot(tx, tz);
      if (l > 1.05) {
        s.x += (tx / l) * (l - 1.05);
        s.z += (tz / l) * (l - 1.05);
      }
      if (l > 0.1) s.heading = Math.atan2(tx, tz);
    }
    this.sparrows(dt);
  }
  private phase(p: Ride): void {
    this.carousel.phase = p;
    this.carousel.t = 0;
  }
  /** Singt der Chor gerade, weil ihn jemand gerufen hat? */
  get ständchen(): boolean {
    return this.w.time < this.gerufen && !this.storm;
  }
  /** Ruft den Chor. Wer schon in der Nähe ist, bleibt zu sehen und rennt auf seinen Platz, die Kapelle tauscht dort ihre Instrumente gegen Noten. Alle anderen sind gleich da, wie nach einem Sprung der Uhr. Singt er schon, singt er weiter. */
  singt(): boolean {
    if (this.storm || this.ständchen) return false;
    this.gerufen = this.w.time + STÄNDCHEN;
    this.band.forEach((m, i) => {
      const { p } = m;
      if (!p.visible || Math.hypot(p.x - MARKET.podium.x, p.z - MARKET.podium.z) > RUFWEITE) this.people.restart(p, this.musician(m, i, true));
      else if (!m.ready && !p.lift) this.people.übernimm(p, this.musician(m, i, false, true));
    });
    return true;
  }
  /** Spielplan; `lead` zieht den Beginn für den Anmarsch vor. */
  private programme(lead = 0): '' | 'bläser' | 'chor' {
    if (this.storm) return '';
    if (this.ständchen) return 'chor';
    return this.between(11 - lead, 12.6) || this.between(15 - lead, 16.7) ? 'bläser' : this.between(18.7 - lead, 21) ? 'chor' : '';
  }

  /* --------------------------------------------------------------- Spatzen */

  /** Schlafplatz: der Balken der beiden Torbögen */
  private roof(i: number): { x: number; y: number; z: number } {
    const [x, z] = MARKET.arches[i % 2]!;
    return { x: x + ((i >> 1) - 2) * 0.55 + (i % 3) * 0.12, y: MARKET.archY, z };
  }
  /** Picken Krümel an den Stehtischen und fliegen auf, sobald jemand zu nahe kommt. */
  private sparrows(dt: number): void {
    const awake = this.w.daylight > 0.25 && !this.storm;
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i]!;
      if (b.fly > 0) {
        b.fly = Math.max(0, b.fly - dt / b.dur);
        const t = 1 - b.fly, e = t * t * (3 - 2 * t);
        b.x = b.from[0]! + (b.to[0]! - b.from[0]!) * e;
        b.z = b.from[2]! + (b.to[2]! - b.from[2]!) * e;
        b.y = b.from[1]! + (b.to[1]! - b.from[1]!) * e + Math.sin(e * Math.PI) * 0.9;
        continue;
      }
      b.t -= dt;
      b.peck += dt;
      if (b.home) {
        if (!awake || b.t > 0) continue;
        const t = this.rng() < 0.75 ? this.crumbs.indexOf(Math.max(...this.crumbs)) : this.rng.int(this.crumbs.length);
        const a = this.rng() * TAU, r = this.rng.range(0.45, 1.0), x = MARKET.tables[t]![0] + Math.cos(a) * r, z = MARKET.tables[t]![1] + Math.sin(a) * r;
        if (this.near(x, z, 1.1) || this.birds.some((q) => q !== b && Math.hypot(q.x - x, q.z - z) < 0.22)) {
          b.t = 1;
          continue;
        }
        this.fly(b, [x, 0, z], false);
        b.t = this.rng.range(6, 16);
      } else {
        if (Math.floor(b.peck / 1.7) !== Math.floor((b.peck - dt) / 1.7)) {
          b.heading += this.rng.range(-1, 1);
          const t = this.crumbs.reduce((m, _, k) => (Math.hypot(MARKET.tables[k]![0] - b.x, MARKET.tables[k]![1] - b.z) < Math.hypot(MARKET.tables[m]![0] - b.x, MARKET.tables[m]![1] - b.z) ? k : m), 0);
          this.crumbs[t] = Math.max(0, this.crumbs[t]! - 0.03);
        }
        if (!awake || b.t < 0 || this.near(b.x, b.z, 0.8)) {
          const r = this.roof(i);
          this.fly(b, [r.x, r.y, r.z], true);
          b.t = this.rng.range(3, 10);
        }
      }
    }
  }
  private fly(b: Sparrow, to: number[], home: boolean): void {
    b.from = [b.x, b.y, b.z];
    b.to = to;
    b.home = home;
    b.heading = Math.atan2(to[0]! - b.x, to[2]! - b.z);
    b.dur = 0.5 + Math.hypot(to[0]! - b.x, to[2]! - b.z) / 7;
    b.fly = 1;
  }
  private near(x: number, z: number, r: number): boolean {
    for (const p of this.people.list) if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && p.visible && p.pose === 'geh') return true;
    return false;
  }

  /* --------------------------------------------------------------- Personal */

  /** Stellt alle ein, die auf dem Markt arbeiten oder nur seinetwegen kommen. */
  populate(people: People): void {
    this.people = people;
    // Wer auf dem Markt arbeitet, wohnt in Rufweite.
    const way = (h: House) => people.distance(doorNode[h.id]!, poi.marktN!);
    const close = townHouses.filter((h) => h.role === 'wohn').sort((a, b) => way(a) - way(b));
    const near = (i: number) => close[i % Math.min(26, close.length)]!;
    const NAMES = ['Glühwein-Hannes', 'Mandel-Ida', 'Kerzen-Jörg', 'Brater Käthe', 'Spielzeug-Lutz', 'Lebkuchen-Minna', 'Mützen-Norbert', 'Sternen-Oda'];
    stalls.forEach((s, i) => {
      const p = people.add(NAMES[i]!, s.hue, { home: near(i) });
      this.hire(p, (here) => this.keeper(p, i, here), () => this.between(...this.hours(i)), () => this.booths[i]!.staffed || p.hold === 'schaufel');
    });
    const oskar = people.add('Karussellbremser Oskar', 0.95, { home: near(9) });
    this.hire(oskar, (here) => this.brakeman(oskar, here), () => this.between(8.7, 21.2), () => this.carousel.staffed);
    const toni = people.add('Tannen-Tilda', 0.36, { home: near(10) });
    this.hire(toni, (here) => this.treeStand(toni, here), () => this.between(8.5, 19.5) && !this.storm, () => this.treeSeller);
    const fiete = (this.porter = people.add('Fiete mit dem Schlitten', 0.55, { home: near(12) }));
    this.hire(fiete, (here) => this.supply(fiete, here), () => this.between(8.5, 20.4) && !this.storm, () => fiete.visible);
    // Die Kapelle wohnt den Advent über im Gasthof, gleich über die Straße.
    const c = MARKET.podium;
    ['Kantorin Dur', 'Tenor Theo', 'Sopran Sanni', 'Alt Anton', 'Bass Bertl', 'Trompeten-Trude', 'Tuba-Tom'].forEach((n, i) => {
      const at: XZ = i === 0 ? [c.x, c.z + 1.7] : [c.x + ((i - 1) % 3 - 1) * 1.02 + (i > 3 ? 0.18 : -0.1), c.z + (i > 3 ? 0.48 : -0.42)];
      const p = people.add(n, i === 0 ? 0.97 : 0.62 + (i % 2) * 0.36, { home: houseOf('gasthof') });
      const m = { p, ready: false, at, brass: false };
      this.band.push(m);
      // Wer schon unterwegs zum nächsten Auftritt ist, soll weitergehen. Zum Ständchen hat `singt` schon alle geschickt, auch wenn der Tipp zugleich die Uhr stellt.
      this.hire(p, (here) => this.musician(m, i, here), () => this.programme() !== '', () => this.ständchen || (m.ready && m.brass === (this.programme() !== 'chor')), () => this.programme(LEAD) !== '' && !m.ready);
    });
    for (let i = 0; i < 3; i++) {
      const home = near([9, 13, 17][i]!);
      const dad = people.add(['Papa Pustekuchen', 'Mama Mollig', 'Oma Ottilie'][i]!, this.rng(), { home });
      const kid = people.add(['Klein-Klara', 'Klein-Karl', 'Enkel Egon'][i]!, this.rng(), { home, kind: 'kind' });
      const start = (here: boolean) => {
        const f = { stage: 0, bench: null as Spot[] | null };
        people.restart(dad, this.parent(dad, kid, f, i, here));
        people.restart(kid, this.child(kid, f, here));
      };
      start(false);
      this.cast.push(() => {
        const day = this.between(10.5, 19) && !this.storm, home = dad.inside && kid.inside;
        if (day === home) start(day);
      });
    }
    for (let i = 0; i < GUESTS.length; i++) {
      const p = people.add(GUESTS[i]!, this.rng(), { home: near(i * 3 + 14), kind: i % 4 === 3 ? 'kind' : 'mensch' });
      const to = p.kind === 'kind' ? 19.5 : 21;
      this.hire(p, (here) => this.guest(p, i, here), () => this.between(10 + (i % 5) * 0.5, to) && !this.storm, () => p.visible);
    }
  }
  /** Stellt jemanden ein. Nach einem Zeitsprung wird er nur umgestellt, wenn sein Tun nicht zur Stunde passt. */
  private hire(p: Person, script: (here: boolean) => Script, due: () => boolean, there: () => boolean, coming: () => boolean = () => false): void {
    p.script = script(false);
    this.cast.push(() => {
      if (due() ? !there() : p.visible && !coming()) this.people.restart(p, script(due()));
    });
  }
  /** Öffnungszeit von Bude i */
  private hours(i: number): [number, number] {
    return [7.7 + ((i * 3) % 8) * 0.09, 21.2 + (i % 3) * 0.25];
  }

  private keeper(p: Person, i: number, here: boolean): Script {
    const b = this.booths[i]!;
    return guard(this.keeping(p, i, here), () => {
      p.lift = 0;
      b.staffed = false;
      b.goal = 0;
      if (i === WURST) b.stock = Math.max(1, b.stock);
    });
  }
  private *keeping(p: Person, i: number, here: boolean): Script {
    const s = stalls[i]!, b = this.booths[i]!, f = dir(i), P = this.people;
    const [open, close] = this.hours(i);
    const work = { x: s.x, z: s.z + f * MARKET.podest.z };
    /** Vor der Tür und davor, auf das Podest zu steigen */
    const door: XZ[] = [[s.x + 1.9, s.z - f * 0.55], [s.x + 1.2, s.z - f * 0.45]];
    const hinein = function* (): Script {
      yield* P.line(p, door, 1.2);
      p.lift = MARKET.podest.h;
      yield* P.line(p, [[work.x, work.z]], 1.2);
    };
    const hinaus = function* (...weiter: XZ[]): Script {
      yield* P.line(p, [door[1]!], 1.2);
      p.lift = 0;
      yield* P.line(p, [door[0]!, ...weiter], 1.2);
    };
    const tidy = TIDY[i]!;
    let shovel = 0;
    // Zur Öffnungszeit steht er an der Bude, nicht erst vor der eigenen Haustür.
    const early = P.distance(doorNode[p.home!.id]!, poi['hinter' + i]!) / p.pace / HOUR;
    for (;;) {
      yield* P.until(open - early, close);
      if (here) {
        yield* P.appear(p, poi['hinter' + i]!, [work.x, work.z], [s.x, s.z + f * 9], MARKET.podest.h);
        b.stock = Math.max(b.stock, 8);
        here = false;
      } else {
        yield* P.goOut(p);
        p.note = 'ist auf dem Weg zur Bude';
        yield* P.walkTo(p, poi['hinter' + i]!);
        yield* hinein();
        yield* P.until(open, close);
      }
      p.goal = f > 0 ? 0 : Math.PI;
      p.note = 'klappt den Laden auf';
      p.pose = 'arbeit';
      b.staffed = true;
      b.goal = 1;
      while (b.open < 0.95 && !this.storm) yield;
      if (i === WURST && this.missing) {
        this.missing = false;
        p.note = 'zählt die Würste. Zweimal';
        this.w.chronicle.log('wurst', 'Am Bratwurststand wurde heute früh nachgezählt. Und noch einmal. Es fehlt eine.', 3);
        yield* P.stay(p, 6, [s.x, s.z + f], 'schau');
      }
      while (b.stock < STOCK && P.between(open, close)) {
        p.note = `legt ${s.kind} aus`;
        p.pose = 'arbeit';
        this.refill(i, 1);
        yield* this.w.wait(0.7);
      }
      while (P.between(open, close)) {
        b.goal = this.storm ? 0.22 : 1;
        p.goal = Math.atan2(b.line[0] ? b.line[0].x - p.x : 0, f * 1.9);
        p.pose = b.busy || this.storm ? 'arbeit' : 'lehnt';
        p.note = this.storm ? 'hält den Laden fest' : b.stock === 0 ? 'ist ausverkauft und ein bisschen stolz' : b.busy ? `verkauft ${s.kind}` : this.dark ? 'verkauft bei Kerzenlicht weiter' : P.inTurn(p, tidy);
        if (!this.storm && !b.busy && !b.line.length) p.pose = Math.sin(this.w.time * 0.3 + i * 2) > 0.2 ? 'arbeit' : 'lehnt';
        if (this.w.weather.snowfall < 0.2) shovel = Math.max(shovel, this.w.time + 8 + i * 6);
        if (this.w.time > shovel && !b.line.length && !this.storm) {
          shovel = this.w.time + 80;
          b.staffed = false;
          p.note = 'schippt den Platz vor der Bude frei';
          yield* hinaus([s.x + 1.95, s.z + f * 0.7]);
          p.hold = 'schaufel';
          yield* P.stay(p, 9, [s.x + 1.2, s.z + f * 2.4], 'arbeit');
          p.hold = '';
          yield* hinein();
          b.staffed = true;
        }
        if (p.greet > 0) yield* P.stay(p, 0.1);
        yield;
      }
      // Feierabend; am Grill bleibt immer eine Wurst liegen
      p.note = 'klappt den Laden zu';
      p.pose = 'arbeit';
      b.goal = 0;
      b.staffed = false;
      if (i === WURST) b.stock = Math.max(1, b.stock);
      while (b.open > 0.02) yield;
      p.note = 'macht Feierabend';
      yield* hinaus([walk[p.node]!.x, walk[p.node]!.z]);
      yield* P.goHome(p);
      p.awake = false;
    }
  }

  private brakeman(p: Person, here: boolean): Script {
    return guard(this.braking(p, here), () => (this.carousel.staffed = false));
  }
  private *braking(p: Person, here: boolean): Script {
    const P = this.people, c = this.carousel, at: XZ = [MARKET.till.x + 0.78, MARKET.till.z - 0.2];
    for (;;) {
      yield* P.until(8.7, 21.2);
      if (here) yield* P.appear(p, marketLane.top[1]!, at, [MARKET.carousel.x, MARKET.carousel.z]);
      else {
        yield* P.goOut(p);
        p.note = 'ölt in Gedanken schon die Pferde';
        yield* P.walkTo(p, marketLane.top[1]!);
        yield* P.line(p, [[at[0], 0.7], at], 1.3);
      }
      here = false;
      c.staffed = true;
      while (P.between(8.7, 21.2)) {
        p.note = this.storm ? 'hat die Pferde festgebunden' : this.dark && c.phase === 'fahrt' ? 'erklärt den Kindern, dass Stehen auch eine Art Fahren ist' : c.phase === 'einsteigen' ? 'ruft: „Alles einsteigen!“' : 'zählt die Runden mit den Fingern';
        yield* P.stay(p, 1, [MARKET.carousel.x, MARKET.carousel.z], c.phase === 'einsteigen' && c.t < 3 ? 'wink' : 'steh');
        if (this.dark) this.w.chronicle.log('karussell', 'Stromausfall im Karussell. Die Kinder blieben sitzen und verlangten, dass die Zeit mitzählt.', 4);
      }
      c.staffed = false;
      while (c.seats.some(Boolean)) yield;
      yield* P.line(p, [[at[0], 0.7], [walk[p.node]!.x, walk[p.node]!.z]], 1.3);
      yield* P.goHome(p);
      p.awake = false;
    }
  }

  private treeStand(p: Person, here: boolean): Script {
    return guard(this.treeSelling(p, here), () => (this.treeSeller = false));
  }
  private *treeSelling(p: Person, here: boolean): Script {
    const P = this.people, at: XZ = [MARKET.treeSale.x - 0.15, MARKET.treeSale.z + 1.35];
    for (;;) {
      yield* P.until(8.5, 19.5);
      if (here) yield* P.appear(p, marketLane.top[2]!, at, [MARKET.treeSale.x, MARKET.treeSale.z]);
      else {
        yield* P.goOut(p);
        p.note = 'bringt die Bäume in Stellung';
        yield* P.walkTo(p, marketLane.top[2]!);
        yield* P.line(p, [[at[0], 0.4], at], 1.3);
      }
      here = false;
      while (this.trees < TREES && P.between(8.5, 19.5)) {
        this.trees++;
        yield* P.stay(p, 1.4, [MARKET.treeSale.x, MARKET.treeSale.z], 'arbeit');
      }
      this.treeSeller = true;
      while (P.between(8.5, 19.5) && !this.storm) {
        p.note = this.treeBuyer ? 'sagt: „Der wirkt im Wohnzimmer kleiner“' : this.trees ? P.inTurn(p, ['dreht jeden Baum auf die gute Seite', 'misst einen Baum in Armlängen', 'zupft die Nadeln vom Mantel']) : 'verkauft jetzt nur noch Luft und Nadeln';
        yield* P.stay(p, 1.5, this.treeBuyer ? [this.treeBuyer.x, this.treeBuyer.z] : [MARKET.treeSale.x, MARKET.treeSale.z], this.treeBuyer ? 'arbeit' : 'steh');
      }
      this.treeSeller = false;
      yield* P.line(p, [[at[0], 0.4], [walk[p.node]!.x, walk[p.node]!.z]], 1.3);
      yield* P.goHome(p);
      yield* this.w.wait(8);
    }
  }

  /** Holt Kisten vom Bahnhof und bringt sie dorthin, wo am wenigsten liegt. */
  private *supply(p: Person, here: boolean): Script {
    const P = this.people, s = this.sled;
    const day = () => P.between(8.5, 20.4) && !this.storm;
    for (;;) {
      yield* P.until(8.5, 20.4);
      if (here) {
        yield* P.appear(p, marketLane.bot[6]!, [MARKET.store.x, 11.6], [MARKET.store.x, 5]);
        s.load = Math.max(s.load, 2);
        here = false;
      } else yield* P.goOut(p);
      Object.assign(s, { x: p.x - Math.sin(p.heading) * 1.05, z: p.z - Math.cos(p.heading) * 1.05, heading: p.heading });
      while (day()) {
        if (!s.load) {
          p.note = 'holt Ware vom Bahnhof';
          yield* P.walkTo(p, poi.bahnhof!, 1.7);
          while (!this.depot && day()) {
            p.note = this.w.power.out ? 'wartet auf Ware. Kein Strom, kein Zug, keine Mandeln' : 'wartet auf den nächsten Zug mit Ware';
            yield* P.stay(p, 2, [-12, 45]);
          }
          while (this.depot && s.load < 3 && day()) {
            p.note = 'lädt Kisten auf den Schlitten';
            yield* P.stay(p, 1.1, [s.x, s.z], 'arbeit');
            this.depot--;
            s.load++;
          }
          if (!s.load) break;
        }
        const need = this.booths.map((b, i) => ({ i, k: b.stock })).filter((q) => q.k <= 7 && this.booths[q.i]!.staffed).sort((a, b) => a.k - b.k)[0];
        if (!need) {
          p.note = 'zieht den Schlitten zum Lager';
          if (p.node !== marketLane.bot[6]) yield* P.walkTo(p, marketLane.bot[6]!, 1.6);
          yield* P.line(p, [[MARKET.store.x, 11.6]], 1.4);
          while (day() && !this.booths.some((b) => b.stock <= 7 && b.staffed)) {
            p.note = P.inTurn(p, IDLE);
            yield* P.stay(p, 2, [MARKET.store.x, 5], 'schau');
          }
          yield* P.line(p, [[walk[p.node]!.x, walk[p.node]!.z]], 1.4);
          continue;
        }
        p.note = `bringt Nachschub für „${stalls[need.i]!.kind}“`;
        yield* P.walkTo(p, poi['hinter' + need.i]!, 1.7);
        yield* P.stay(p, 1.6, [stalls[need.i]!.x, stalls[need.i]!.z], 'arbeit');
        s.load--;
        this.refill(need.i, 6);
        this.w.emit('nachschub', need.i);
      }
      p.note = 'bringt den Schlitten nach Hause';
      yield* P.goHome(p);
      yield* this.w.wait(6);
    }
  }

  private musician(m: { p: Person; ready: boolean; at: XZ; brass: boolean }, i: number, here: boolean, nah = false): Script {
    return guard(this.playing(m, i, here, nah), () => (m.ready = m.p.rush = false));
  }
  /** `here`: gleich auf seinem Platz. `nah`: vom Boden neben oder vor der Bühne geradewegs hin. */
  private *playing(m: { p: Person; ready: boolean; at: XZ; brass: boolean }, i: number, here: boolean, nah: boolean): Script {
    const P = this.people, p = m.p, c = MARKET.podium, door: XZ = [c.x + c.w / 2 + 0.28, c.z + 0.03], ecke: XZ = [door[0] + 0.1, c.z + 1.7];
    const INST: Hold[] = ['taktstock', 'trompete', 'posaune', 'trompete', 'posaune', 'trompete', 'tuba'];
    const nimmt = (): void => {
      m.brass = this.programme(LEAD) !== 'chor';
      p.hold = m.brass ? INST[i]! : i ? 'noten' : 'taktstock';
    };
    // Wer gerufen wird, rennt.
    const tempo = (ruhig: number) => () => ((p.rush = this.ständchen) ? RENNT : ruhig);
    for (;;) {
      while (!this.programme(LEAD)) yield* this.w.wait(1);
      // Wer auf dem Heimweg umkehrt, wartet nicht hinter der Tür.
      if (p.inside) yield* this.w.wait(here ? i * 0.15 : i === 6 ? 14 : i * 0.9);
      if (!here) yield* P.goOut(p);
      nimmt();
      p.note = m.brass ? 'geht zum Platzkonzert' : 'geht zur Chorprobe, die zufällig öffentlich ist';
      if (here) yield* P.appear(p, marketLane.top[8]!, m.at, i ? [c.x, m.at[1] + 7] : [c.x, c.z], i ? c.h : 0);
      else if (nah) p.node = marketLane.top[8]!;
      else yield* P.walkTo(p, marketLane.top[8]!, 1.8);
      // Von vorn um die Ecke der Bühne, von der Gasse zwischen den Buden hindurch
      const vor: XZ[] = nah ? ((p.z > ecke[1] - 0.3) === !i ? [] : [ecke]) : [[i ? door[0] : ecke[0], 1.6], ...(i ? [] : [ecke])];
      nah = false;
      if (here) here = false;
      else if (i) {
        yield* P.line(p, [...vor, door], tempo(1.4));
        p.lift = c.h;
        yield* P.line(p, [[m.at[0], door[1]], m.at], tempo(1.1));
      } else yield* P.line(p, [...vor, m.at], tempo(1.4));
      p.rush = false;
      m.ready = true;
      while (this.programme(LEAD)) {
        // Das Ständchen beginnt oder endet, während die Kapelle dran ist.
        if (m.brass !== (this.programme(LEAD) !== 'chor')) {
          if (i) p.hold = '';
          yield* P.stay(p, 0.4 + i * 0.08);
          nimmt();
        }
        const brass = m.brass, on = this.music !== '';
        p.goal = i ? Math.atan2(c.x - p.x, 7) : Math.PI;
        p.pose = on ? (i === 0 ? 'dirigiert' : brass ? 'bläst' : 'singt') : 'steh';
        p.note = !on ? 'wartet, bis alle da sind' : i === 0 ? (brass ? 'gibt den Takt. Die Tuba nimmt ihn später an' : 'dirigiert mit Handschuhen') : brass ? (i === 6 ? 'ist einen Takt später dran, wie immer' : 'bläst gegen kalte Finger an') : this.dark ? 'singt im Dunkeln weiter' : 'singt aus voller Lunge und halbem Text';
        yield;
      }
      m.ready = false;
      p.pose = 'steh';
      // Ruft sie jemand, während sie gehen, kehren sie um.
      const ab = this.w.time + 1 + i * 0.7;
      yield* P.stay(p, () => this.w.time >= ab || this.ständchen);
      if (i) {
        yield* P.line(p, [[m.at[0], door[1]], [c.x + c.w / 2 + 0.04, door[1]]], tempo(1.1));
        p.lift = 0;
        yield* P.line(p, [door, [door[0], 1.6]], tempo(1.3));
      } else yield* P.line(p, [ecke, [ecke[0], 1.6]], tempo(1.4));
      p.note = 'sucht das Warme';
      yield* P.goHome(p, () => this.ständchen);
      p.hold = '';
    }
  }

  /* -------------------------------------------------------------- Kundschaft */

  private back(p: Person): Script {
    return this.people.line(p, [[walk[p.node]!.x, walk[p.node]!.z]], p.pace);
  }

  /** Anstellen, warten, kaufen. Bricht ab, wenn die Bude schließt oder leer ist. */
  private buy(p: Person, i: number): Attempt {
    const b = this.booths[i]!;
    return guard(this.buying(p, i), () => {
      if (b.line[0] === p) b.busy = false;
      drop(b.line, p);
    });
  }
  private *buying(p: Person, i: number): Attempt {
    const P = this.people, b = this.booths[i]!, s = stalls[i]!, lz = laneZ(i);
    if (!this.selling(i)) return false;
    p.note = `steuert auf „${s.kind}“ zu`;
    yield* P.walkTo(p, poi['stand' + i]!);
    if (!this.selling(i) || b.line.length >= PLACES) {
      p.note = 'findet die Schlange zu lang';
      return false;
    }
    b.line.push(p);
    const [x0, z0] = queueAt(i, b.line.length - 1);
    yield* P.line(p, [[x0, lz], [x0, z0]], p.pace);
    const start = this.w.time;
    let ok = false;
    while (this.selling(i) && this.w.time - start < 70) {
      const k = b.line.indexOf(p), [x, z] = queueAt(i, k);
      if (Math.hypot(x - p.x, z - p.z) > 0.08) {
        yield* P.line(p, [[x, z]], 1.1);
        continue;
      }
      if (k > 0) {
        p.note = k === 1 ? 'ist gleich dran' : i === WURST ? 'riecht schon mal' : 'steht an und übt Geduld';
        yield* P.stay(p, 0.4, k === 1 ? [s.x, s.z] : [x + 5, z]);
        continue;
      }
      b.busy = true;
      p.note = ['bestellt „einmal mit alles, bitte warm“', 'nimmt die große Tüte. Für zwei. Angeblich', 'sucht die gerade Kerze', 'riecht erst, zahlt dann', 'sagt, es sei „für die Kinder“', 'lässt „Schatzi“ draufschreiben', 'hat schon fünf Mützen', 'fragt, ob man Sterne auch umtauschen kann'][i]!;
      yield* P.stay(p, this.rng.range(4.5, 8), [s.x, s.z]);
      b.busy = false;
      if (!this.selling(i)) break;
      b.stock--;
      b.sold++;
      this.w.emit('verkauf', i);
      p.hold = WARE[i]!;
      if (i === MUETZEN) p.hat = this.rng();
      ok = true;
      break;
    }
    b.busy = b.line[0] === p ? false : b.busy;
    if (!ok) p.note = b.stock ? 'kommt ein andermal wieder' : i === WURST ? 'kam eine Wurst zu spät' : 'kam ein bisschen zu spät';
    yield* P.line(p, [[p.x, lz]], p.pace);
    b.line.splice(b.line.indexOf(p), 1);
    yield* this.back(p);
    return ok;
  }

  private free(kinds: Kind[]): Spot | null {
    const l = this.spots.filter((s) => !s.who && kinds.includes(s.kind));
    return l.length ? this.rng.pick(l) : null;
  }
  /** Geht zu einem reservierten Platz, bleibt dort und macht ihn wieder frei. */
  private rest(p: Person, s: Spot, sec: number, until: () => boolean = () => false, here = false): Script {
    s.who = p;
    return guard(this.resting(p, s, sec, until, here), () => {
      if (s.who === p) s.who = null;
    });
  }
  private *resting(p: Person, s: Spot, sec: number, until: () => boolean, here: boolean): Script {
    const P = this.people;
    if (here) yield* P.appear(p, s.node, [s.x, s.z], s.face);
    else {
      yield* P.walkTo(p, s.node);
      yield* P.line(p, [...s.via, [s.x, s.z]], p.pace);
    }
    const end = this.w.time + sec;
    while (this.w.time < end && !this.storm && !until()) {
      if (s.table >= 0 && (p.hold === 'bratwurst' || p.hold === 'mandeln' || p.hold === 'lebkuchen')) this.crumbs[s.table] = clamp(this.crumbs[s.table]! + 0.03);
      yield* P.stay(p, 0.5, s.face, s.sit ? 'sitz' : 'steh');
    }
    if (s.kind === 'musik' && !this.music && !this.storm) yield* P.stay(p, 2.5, s.face, 'klatscht');
    yield* P.line(p, [...[...s.via].reverse(), [walk[s.node]!.x, walk[s.node]!.z]], p.pace);
    s.who = null;
  }

  /** Pfand ist Pfand. Wer noch nicht dran ist, stellt sich an: Jeder hat seinen eigenen Platz. */
  private returnCup(p: Person): Script {
    const { cups } = this.booths[G]!;
    return guard(this.returning(p, cups), () => drop(cups, p));
  }
  private *returning(p: Person, cups: Person[]): Script {
    const P = this.people, b = this.booths[G]!, s = stalls[G]!;
    yield* P.walkTo(p, poi['stand' + G]!);
    cups.push(p);
    for (;;) {
      const k = cups.indexOf(p), [x, z] = cupsAt(k);
      if (Math.hypot(x - p.x, z - p.z) > 0.08) yield* P.line(p, p.z > 0.2 ? [[x, 0.45], [x, z]] : [[x, z]], p.pace);
      else if (k > 0) yield* P.stay(p, 0.4, [s.x + 0.9, s.z]);
      else break;
    }
    if (b.staffed) {
      p.note = 'bringt den Becher zurück. Pfand ist Pfand';
      yield* P.stay(p, 1.2, [s.x + 0.9, s.z], 'arbeit');
    }
    p.hold = '';
    // Links hinaus, rechts dahinter wartet vielleicht der Nächste.
    yield* P.line(p, [[p.x - 0.42, p.z + 0.5], [p.x - 0.42, 0.45]], p.pace);
    drop(cups, p);
    yield* this.back(p);
  }

  private *consume(p: Person, i: number): Script {
    // Wer als Letzter gekauft hat, isst auf dem Heimweg weiter.
    const late = () => this.w.hour > 22.5;
    if (i === G) {
      const s = this.free(this.w.weather.snowfall > 0.2 || this.rng() < 0.25 ? ['tonne', 'tisch'] : ['tisch', 'bank']);
      if (s) {
        p.note = s.kind === 'tonne' ? 'wärmt sich von außen und innen' : 'wärmt sich die Hände am Becher';
        yield* this.rest(p, s, this.rng.range(14, 26), late);
      }
      yield* this.returnCup(p);
      return;
    }
    if (i === WURST || i === 1 || i === HERZEN) {
      const s = this.free(i === WURST ? ['tisch'] : ['bank', 'tisch', 'krippe']);
      if (!s) return;
      p.note = i === WURST ? 'kämpft mit dem Senf' : i === 1 ? 'wollte eigentlich welche übrig lassen' : 'isst „Schatzi“ von links nach rechts';
      yield* this.rest(p, s, this.rng.range(12, 22), late);
      p.hold = '';
    }
  }

  private ride(p: Person): Attempt {
    const c = this.carousel;
    return guard(this.riding(p), () => {
      drop(c.line, p);
      c.mounted.delete(p);
      const k = c.seats.indexOf(p);
      if (k >= 0) c.seats[k] = null;
    });
  }
  private *riding(p: Person): Attempt {
    const P = this.people, c = this.carousel, M = MARKET.carousel;
    if (!c.staffed || this.storm || c.line.length >= 4) return false;
    p.note = 'rennt zum Karussell';
    yield* P.walkTo(p, marketLane.bot[2]!, 2);
    if (!c.staffed || c.line.length >= 4) return false;
    c.line.push(p);
    const slot = (k: number): XZ => [M.x + 0.2 - k * 0.6, 8.1];
    yield* P.line(p, [[slot(c.line.length - 1)[0], 9.2], slot(c.line.length - 1)], 1.7);
    let seat = -1;
    while (c.staffed && !this.storm) {
      const k = c.line.indexOf(p), [x, z] = slot(k);
      if (Math.hypot(x - p.x, z - p.z) > 0.08) {
        yield* P.line(p, [[x, z]], 1.4);
        continue;
      }
      if (k === 0 && c.phase === 'einsteigen' && c.t > 1.5 && c.t < 22) {
        // das nächstgelegene freie Pferd
        let best = -9;
        c.seats.forEach((q, j) => {
          const h = horseAt(j, c.ang);
          if (!q && h.z > best) (best = h.z), (seat = j);
        });
        if (seat >= 0) break;
      }
      p.note = 'hat sich schon ein Pferd ausgesucht';
      yield* P.stay(p, 0.3, [M.x, M.z]);
    }
    c.line.splice(c.line.indexOf(p), 1);
    if (seat < 0) {
      yield* P.line(p, [[p.x, 9.2], [walk[p.node]!.x, walk[p.node]!.z]], p.pace);
      return false;
    }
    c.seats[seat] = p;
    const ring = (a: number): XZ => [M.x + Math.cos(a) * 2.5, M.z + Math.sin(a) * 2.5];
    /** Außen herum vom Einstieg (vorn) zum Pferd oder zurück */
    const arc = (to: number, home: boolean): XZ[] => {
      const from = Math.PI / 2, d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
      const l: XZ[] = [];
      for (let i = 0; i <= 6; i++) l.push(ring(from + (d * i) / 6));
      return home ? l.reverse() : l;
    };
    const angle = () => c.ang + (seat / HORSES) * TAU;
    yield* P.line(p, arc(angle(), false), 1.7);
    yield* this.hop(p, () => horseAt(seat, c.ang), 0.7, 1);
    c.mounted.add(p);
    p.note = 'reitet. Bis nach Amerika, mindestens';
    while (c.phase === 'einsteigen' && c.staffed && !this.storm) yield;
    while (c.phase === 'fahrt' || c.v > 0) yield;
    c.mounted.delete(p);
    const [gx, gz] = ring(angle());
    yield* this.hop(p, () => ({ x: gx, y: 0, z: gz }), 0.6, 0);
    p.pose = 'geh';
    c.seats[seat] = null;
    p.note = 'will sofort noch einmal';
    yield* P.line(p, [...arc(angle(), true), [M.x + 1.3, 8.1], [walk[p.node]!.x, 9.2]], 1.6);
    return true;
  }
  /** Weicher Satz auf oder von etwas; `on` = 1 landet oben. */
  private *hop(p: Person, to: () => { x: number; y: number; z: number }, sec: number, on: number): Script {
    const x = p.x, z = p.z, y = p.lift, t0 = this.w.time;
    p.speed = 0;
    for (;;) {
      const t = clamp((this.w.time - t0) / sec), e = t * t * (3 - 2 * t), q = to();
      p.x = x + (q.x - x) * e;
      p.z = z + (q.z - z) * e;
      p.lift = y + ((on ? q.y : 0) - y) * e + Math.sin(e * Math.PI) * 0.3;
      if (on) p.goal = horseGoal(p, q, x, z);
      if (t >= 1) return;
      yield;
    }
  }

  private buyTree(p: Person): Attempt {
    return guard(this.choosing(p), () => {
      if (this.treeBuyer === p) this.treeBuyer = null;
    });
  }
  private *choosing(p: Person): Attempt {
    const P = this.people, at: XZ = [MARKET.treeSale.x + 0.62, MARKET.treeSale.z + 1.75];
    if (!this.treeSeller || this.trees < 1 || this.treeBuyer) return false;
    this.treeBuyer = p;
    p.note = 'braucht einen Baum, „aber einen kleinen“';
    yield* P.walkTo(p, marketLane.top[2]!);
    yield* P.line(p, [[at[0], 0.4], at], p.pace);
    yield* P.stay(p, 9, [MARKET.treeSale.x, MARKET.treeSale.z], 'schau');
    const ok = this.treeSeller && this.trees > 0;
    if (ok) {
      this.trees--;
      p.hold = 'baum';
      this.w.emit('baumkauf', p.id);
      this.w.chronicle.log('baum', `${p.name} kaufte einen „kleinen“ Baum und wurde seither nur noch als Baum gesehen.`, 4);
    }
    yield* P.line(p, [[at[0], 0.5]], p.pace);
    yield* this.back(p);
    this.treeBuyer = null;
    return ok;
  }

  private letter(p: Person): Script {
    return guard(this.posting(p), () => {
      if (this.letterWho === p) this.letterWho = null;
    });
  }
  private *posting(p: Person): Script {
    const P = this.people, b = MARKET.letterbox;
    if (this.letterWho) return;
    this.letterWho = p;
    p.hold = 'brief';
    p.note = 'trägt einen sehr langen Wunschzettel';
    yield* P.walkTo(p, marketLane.bot[8]!, 1.9);
    yield* P.line(p, [[b.x - 0.1, 10.4], [b.x - 0.05, b.z - 0.75]], 1.5);
    p.note = 'stopft den Wunschzettel in den Kasten';
    yield* P.stay(p, 2.4, [b.x, b.z], 'arbeit');
    p.hold = '';
    this.dropped();
    yield* P.stay(p, 2, [b.x, b.z], 'wink');
    yield* P.line(p, [[b.x - 0.1, 10.4], [walk[p.node]!.x, walk[p.node]!.z]], 1.6);
    this.letterWho = null;
  }

  dropped(): void {
    this.letters++;
    this.w.emit('wunschbrief', this.letters);
    this.w.chronicle.log('brief', 'Der Wunschbriefkasten am Markt klemmt. Ein Wunschzettel hatte Anlagen.', 3);
  }

  /** Ein Marktbesuch: ein bis drei Vorhaben, dann zurück auf die Gasse. */
  visit(p: Person): Script {
    this.visitors.add(p);
    return guard(this.touring(p), () => this.visitors.delete(p));
  }
  /** Alle mit Marktplänen, auch wer noch auf dem Weg hierher ist */
  private visitors = new Set<Person>();
  private *touring(p: Person): Script {
    const kid = p.kind === 'kind';
    let fails = 0;
    // Erst hingehen, dann aussuchen: Was von daheim aus lockt, ist bei der Ankunft vielleicht vorbei.
    if (!onMarket(p)) {
      const far = (n: string) => this.people.distance(p.node, poi[n]!);
      yield* this.people.walkTo(p, poi[['marktN', 'marktS', 'marktW', 'marktE'].reduce((a, b) => (far(b) < far(a) ? b : a))]!);
    }
    for (let n = 1 + this.rng.int(3); n > 0 && fails < 3 && !this.storm; ) {
      // Feierabend: Wer jetzt noch sucht, steht den anderen nur im Weg.
      if (!this.music && !stalls.some((_, i) => this.selling(i))) return;
      const r = this.rng();
      let done = true;
      if (this.dark && !p.hold && this.selling(KERZEN) && this.booths[KERZEN]!.line.length < PLACES) done = yield* this.buy(p, KERZEN);
      else if (kid && r < 0.55) done = yield* this.ride(p);
      else if (kid && r < 0.68) yield* this.letter(p);
      else if (this.music && r < 0.5) {
        const s = this.free(['musik']);
        if (s) {
          p.note = this.music === 'chor' ? 'hört dem Chor zu und summt daneben' : 'wippt im Takt der Kapelle';
          yield* this.rest(p, s, this.rng.range(25, 45), () => !this.music);
        } else done = false;
      } else if (!kid && r > 0.93 && !p.hold) {
        if (yield* this.buyTree(p)) return;
        done = false;
      } else if (r > 0.88) {
        const s = this.free(['krippe']);
        if (s) {
          p.note = 'zählt die Schafe in der Krippe';
          yield* this.rest(p, s, this.rng.range(7, 13));
        }
      } else {
        // Im Schneefall gehen Mützen und Glühwein besser.
        const cold = this.w.weather.snowfall > 0.2;
        const want = stalls.map((_, i) => (this.selling(i) && this.booths[i]!.line.length < PLACES ? [kid ? 0 : 3, 2, 0.7, 2.6, kid ? 2.5 : 1, 1.6, cold ? 3 : 1, 1][i]! : 0));
        let q = this.rng() * want.reduce((a, b) => a + b, 0);
        const i = want.findIndex((k) => k > 0 && (q -= k) <= 0);
        if (i < 0) done = false;
        else {
          p.hold = '';
          done = yield* this.buy(p, i);
          if (done) yield* this.consume(p, i);
        }
      }
      if (done) n--;
      else {
        fails++;
        yield* this.people.stay(p, 0.6);
      }
    }
  }

  /** Nach einem Zeitsprung: steht schon am Tisch, am Feuer, vor der Bühne oder schlendert durch die Gasse. */
  private *amid(p: Person, i: number): Script {
    const P = this.people, kid = p.kind === 'kind', show = this.programme() !== '';
    yield* this.w.wait(i * 0.12);
    const s = i % 4 === 1 ? null : this.free(show && i % 3 ? ['musik'] : kid ? ['bank', 'krippe'] : i % 5 ? ['tisch', 'bank'] : ['tonne']);
    if (!s) {
      const n = (i % 2 ? marketLane.top : marketLane.bot)[1 + ((i * 3) % 7)]!, q = walk[n]!;
      yield* P.appear(p, n, [q.x + ((i % 3) - 1) * 0.6, q.z], [MARKET.carousel.x, q.z]);
      return;
    }
    p.hold = s.kind === 'tonne' ? 'becher' : s.kind === 'tisch' ? WARE[[G, WURST, G, 1][i % 4]!]! : s.kind === 'bank' ? 'lebkuchen' : '';
    p.note = s.kind === 'musik' ? 'hört zu und wippt mit' : s.kind === 'krippe' ? 'zählt die Schafe in der Krippe' : 'lässt es sich schmecken';
    yield* this.rest(p, s, this.rng.range(8, 26), s.kind === 'musik' ? () => !this.programme() : undefined, true);
    if (p.hold === 'becher') yield* this.returnCup(p);
    p.hold = '';
  }

  private *guest(p: Person, i: number, here: boolean): Script {
    const P = this.people, from = 10 + (i % 5) * 0.5, to = p.kind === 'kind' ? 19.5 : 21;
    if (!here) yield* this.w.wait(i * 4.5);
    for (;;) {
      if (!P.between(from, to) || this.storm) {
        p.awake = P.between(7, 22);
        yield* this.w.wait(2);
        continue;
      }
      if (here) yield* this.amid(p, i);
      else {
        // Abends wird es voller
        yield* this.w.wait(this.rng.range(3, this.w.hour > 15 ? 14 : 45));
        if (!P.between(from, to) || this.storm) continue;
        yield* P.goOut(p);
        p.note = 'geht auf den Markt';
        yield* P.walkTo(p, poi[this.rng.pick(['marktN', 'marktS', 'marktW', 'marktE'])]!);
      }
      here = false;
      yield* this.visit(p);
      if (p.hold !== 'baum' && this.rng() < 0.5) yield* this.visit(p);
      p.note = p.hold === 'baum' ? 'sieht nichts, kennt aber den Weg' : 'ist auf dem Heimweg';
      yield* P.goHome(p);
      p.hold = '';
    }
  }

  private parent(p: Person, kid: Person, f: { stage: number; bench: Spot[] | null }, i: number, here: boolean): Script {
    const own = { watch: false };
    return guard(this.parenting(p, kid, f, i, here, own), () => {
      if (own.watch) this.watch[i % 2] = false;
      for (const s of f.bench ?? []) if (s.who === p || s.who === kid) s.who = null;
    });
  }
  private *parenting(p: Person, kid: Person, f: { stage: number; bench: Spot[] | null }, i: number, here: boolean, own: { watch: boolean }): Script {
    const P = this.people, M = MARKET.carousel, at: XZ = [M.x + 2.9, i % 2 ? M.z - 0.9 : M.z + 0.9];
    if (!here) yield* this.w.wait(i * 8);
    for (;;) {
      f.stage = 0;
      while (!P.between(10.5, 19) || this.storm) yield* this.w.wait(2);
      if (!here) {
        yield* this.w.wait(this.rng.range(2, 18) + i * 6);
        if (!P.between(10.5, 19) || this.storm) continue;
      }
      f.stage = 1;
      if (!here) {
        yield* P.goOut(p);
        p.note = `kommt mit ${kid.name} kaum hinterher`;
        yield* P.walkTo(p, marketLane.top[2]!, 1.6);
      }
      const spot = !this.watch[i % 2];
      if (spot) this.watch[i % 2] = own.watch = true;
      if (here) yield* P.appear(p, marketLane.top[2]!, spot ? at : [M.x + 1.6, 0.6], [M.x, M.z]);
      else if (spot) yield* P.line(p, [[M.x + 2.3, 0.6], [M.x + 2.3, 2.9], at], p.pace);
      here = false;
      while (f.stage === 1) {
        const riding = this.carousel.mounted.has(kid), near = riding && Math.hypot(kid.x - p.x, kid.z - p.z) < 2.1;
        p.note = riding ? 'winkt bei jeder Runde, als wäre es die erste' : 'hält die Handschuhe';
        yield* P.stay(p, 0.4, riding ? [kid.x, kid.z] : [M.x, M.z], near ? 'wink' : 'steh');
      }
      if (spot) {
        yield* P.line(p, [[M.x + 2.3, 2.9], [M.x + 2.3, 0.6], [walk[p.node]!.x, walk[p.node]!.z]], p.pace);
        this.watch[i % 2] = own.watch = false;
      }
      const pair = [0, 2, 4, 6].map((k) => this.spots.filter((s) => s.kind === 'bank').slice(k, k + 2)).find((q) => q.every((s) => !s.who));
      if (pair) pair[0]!.who = kid, pair[1]!.who = p;
      f.bench = pair ?? null;
      f.stage = 2;
      if (yield* this.buy(p, this.rng() < 0.5 ? HERZEN : 1)) {
        const ware = p.hold;
        if (pair) {
          p.note = 'teilt gerecht. Fast';
          yield* this.rest(p, pair[1]!, 16, () => {
            if (kid.pose === 'sitz') kid.hold = ware;
            return false;
          });
        }
      } else if (pair) pair[1]!.who = null;
      p.hold = '';
      f.stage = 3;
      p.note = 'verspricht, morgen wiederzukommen';
      yield* P.goHome(p);
      while (!kid.inside) yield;
    }
  }
  private watch = [false, false];

  private *child(p: Person, f: { stage: number; bench: Spot[] | null }, here: boolean): Script {
    const P = this.people;
    for (;;) {
      while (f.stage !== 1) yield;
      if (here) yield* P.appear(p, marketLane.bot[2]!, [MARKET.carousel.x + 1 + (p.id % 3) * 0.55, 8.65], [MARKET.carousel.x, MARKET.carousel.z]);
      else {
        yield* this.w.wait(0.8);
        yield* P.goOut(p);
        p.note = 'hüpft voraus zum Markt';
        yield* P.walkTo(p, marketLane.bot[3]!, 1.9);
      }
      here = false;
      const own: XZ = [MARKET.carousel.x + 1 + (p.id % 3) * 0.55, 8.65];
      for (let k = 0; k < 3 && !(yield* this.ride(p)) && !this.storm; k++) {
        // Bis zum nächsten Versuch auf dem eigenen Warteplatz, nicht auf der Gasse
        p.note = 'wartet auf die nächste Fahrt';
        yield* P.line(p, [own], 1.4);
        yield* P.stay(p, 3);
        yield* this.back(p);
      }
      // aus dem Weg gehen und auf die Großen warten
      yield* P.line(p, [own], 1.4);
      f.stage = 2.5;
      while (f.stage === 2.5) yield;
      p.note = 'wartet auf etwas Süßes';
      if (f.bench) {
        yield* this.back(p);
        yield* this.rest(p, f.bench[0]!, 90, () => f.stage !== 2);
      } else {
        // ohne freie Bank auf dem eigenen Warteplatz bleiben, nicht auf der Gasse
        while (f.stage === 2) yield* P.stay(p, 0.5);
        yield* this.back(p);
      }
      p.note = 'schläft gleich im Gehen ein';
      yield* P.goHome(p);
      p.hold = '';
    }
  }
}
const horseGoal = (p: Person, q: { x: number; z: number }, x: number, z: number): number => (Math.hypot(q.x - x, q.z - z) > 0.05 ? Math.atan2(q.x - x, q.z - z) : p.goal);
