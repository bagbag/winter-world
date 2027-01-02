import { Events } from './events.ts';
import type {
  Answer, Ask, Atlas, Clock, DoorView, Glimpse, Framing, Happening, Hit, Look, Pace, Paper, PersonId, PersonView, Place, PlaceId, PlaceView, PlanStop, Ref, RegionId, Spot, Thing, ThingId, StoryId, StoryView, TrainDot, Tie, VehicleId, VehicleView, WeatherName, Whereabouts, WorldEvent, WorldPort, XZ, Sign, Umriss,
} from '../contract.ts';
import { DOORS, doorOpen } from '../advent.ts';
import { pose, type Path } from '../core/path.ts';
import { griffe } from '../regions/all-griffe.ts';
import { jetzt } from '../regions/all-jetzt.ts';
import { imMeer, platschen } from '../regions/harzmeer/platsch.ts';
import { PUNKTE } from '../regions/gipsgebirge/reissverschlussbahn/masse.ts';
import { gruss } from '../regions/stadt/bahnhof/gruss.ts';
import { ganz } from '../regions/umriss.ts';
import { LINK_IN, LINK_OUT, QUARTERS, LAKE, floorAt, heightAt, houses, poi, railMain, railTown, river, walk, type House } from '../world/layout.ts';
import type { Shown } from '../shown.ts';
import { t } from '../sprache/index.ts';
import { FARBEN, HOCKERBLICK, KEKS, PINSEL, RAHMEN, VORN } from '../world/fundstuecke.ts';
import { TABLE, boundsOf, regionAt, regionId } from '../world/table/regions.ts';
import { landRoads, ring, ringStops } from '../world/table/network.ts';
import { SEA } from '../world/table/shapes.ts';
import { places as planned, regions, things } from '../world/places.ts';
import { nachthemd, outfitOf, portrait } from '../view/folk/outfit.ts';
import { CABLE_LEN, ropeAt } from './cableway.ts';
import type { Edition, Entry } from './chronicle.ts';
import type { EventName } from './events.ts';
import { gehupt, hupt, klopft } from './antworten.ts';
import { fassAn } from './griffe.ts';
import type { Person } from './people.ts';
import { triff, trifft } from './schneemann.ts';
import type { Line, LineVehicle } from './line.ts';
import { FABRIK } from './freitag.ts';
import type { Route } from './rail.ts';
import { istBaum, schüttle } from './schuettelbaum.ts';
import { landet } from './schneebau.ts';
import { hilftHeben, wünscht } from './holztausch.ts';
import { geweckt, löstPanne } from './loeschke.ts';
import { herz, holzBei, spitze, tippt, trifft as trifftHolz } from './streichholz.ts';
import { STELLHEBEL, frei, klemmt, nächste, stelle } from './weiche.ts';
import { Stories } from './stories/index.ts';
import type { Vehicle } from './traffic.ts';
import { HOME } from './visit.ts';
import { DAY_SECONDS, type World } from './world.ts';
import { muetze, type Elf } from './workshop.ts';

/** Was ein Eingriff zeigt und hören lässt. Die Welt selbst bleibt ohne Browser lauffähig. */
export type Effects = { readonly touch: (name: string, at: Spot) => void; readonly puff: (at: Spot) => void; /** Der Baum mit diesem Fuß wackelt, und sein Schnee fällt herunter. */ readonly rüttelt?: (at: Spot) => void; readonly stimme?: (p: Person, mood: 'gruß' | 'staunen') => void };
/** Gehört der Welt, steht aber nicht in `World.save` */
export type Kept = { readonly greeting?: string; readonly route?: string; readonly papers?: readonly Paper[] };
export type Body = { readonly kind: 'mensch'; readonly it: Person } | { readonly kind: 'wichtel'; readonly it: Elf };

/** Was ein Haus tut, wenn niemand aufmacht */
const HAUS = {
  schläft: 'Drinnen dreht sich jemand auf die andere Seite.', lawine: 'Rums! Der Schnee rutscht vom Dach.', katzen: 'Niemand da. Nur die Katze. Und noch eine. Und noch eine.',
  vorhang: 'Niemand da. Aber wer zieht dann den Vorhang zu?', rauch: 'Niemand da. Der Kamin macht Rauchringe.', niest: 'Hatschi! Das Haus hat Schnee in der Nase.',
} as const;
/** Was ein Streichholz auf einen Tipp tut */
const HOLZ = {
  raucht: 'Es raucht ein bisschen. Riecht das jemand?', glüht: 'Es glüht! Brandwart Löschke rennt los.', brennt: 'Es brennt! Eine kleine, freche Flamme.', mütze: 'Hopp! Mit Mütze brennt hier nichts.', fort: 'Hui! Weg ist die Mütze. Jetzt kann es wieder brennen.',
  frisch: 'Hihi! Sie ist gerade erst aufgewacht.', ball: 'Schneeball! Wirf gleich noch einen.', müde: 'Ist sie schon müde? Oder tut sie nur so?', groß: 'Huch, da ist sie wieder! Schnell, noch einer!', unterwegs: 'Hier sitzt sie nicht. Wo steckt sie bloß?', winzig: 'Nur noch ein Flämmchen. Gleich hast du es!',
  funke: 'Pst! Sie ist müde. Löschke holt sie mit der Laterne.', stummel: 'Abgebrannt! Hier kommt bald ein neues hin.',
} as const;
const RUF = { dampf: (n: string) => `${n} pfeift.`, horn: (n: string) => `${n} tutet.`, auto: (n: string) => `${n} hupt.`, glocke: (n: string) => `${n} klingelt.`, ballon: (n: string) => `${n} faucht.` };
/** So lange winkt ein Wichtel. */
const GRUSS = 1.8;
const GREETING = 'Frohe Weihnachten!';
const ROUTES = [{ id: 'auto', name: 'nach Fahrplan' }, { id: 'see', name: 'See und Tunnel' }, { id: 'stadt', name: 'Stadtbogen' }] as const;
const SWITCH: ThingId = 'ding:weiche-bahnhof';
const lever = (i: number): ThingId => `ding:hebel-${i}`;
/** Vom Schaltpult aus geschaltete Viertel, in der Reihenfolge der Hebel */
const LEVERS = QUARTERS.slice(0, 5);
/** Was als Fund ins Heft kommt; der Satz ist der des Ortes. */
const FINDS: readonly PlaceId[] = ['ort:pinzette', 'ort:schneemann', 'ort:eisloch', 'ort:fuchsbau', 'ort:keks', 'ort:burgruine',
  'ort:schublade', 'ort:pfotenplatz', 'ort:drahtfenster', 'ort:lesebändchenfall', 'ort:eierkarton', 'ort:nadelbruecke', 'ort:letzter-bauplatz', 'ort:sandwinde'];
const slug = (s: string): string => s.toLocaleLowerCase('de').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const settled = (h: House): boolean => h.key.includes('/');
/** Hat eine Region dem Haus schon einen eigenen Ort gegeben, steht dieser auch für das Haus. Sonst stünde der Gasthof zweimal in der Liste. */
const landmark = new Map(houses.filter(settled).flatMap((h) => {
  const c = Math.cos(h.ry), s = Math.sin(h.ry);
  const p = planned.find(({ region, at }) => {
    const dx = at.x - h.x, dz = at.z - h.z;
    return region === `region:${h.key.split('/')[0]!}` && Math.abs(dx * c - dz * s) < h.w / 2 && Math.abs(dx * s + dz * c) < h.d / 2;
  });
  return p ? [[h, p.id] as const] : [];
}));
const housePlace = (h: House): PlaceId => landmark.get(h) ?? `ort:haus-${h.key.replace('/', '-')}`;
/** Wer keinen Beruf im Namen trägt */
const TITLES = /^(Bäcker|Elektrikerin|Fremdenführerin|Bahnhofsvorsteher|Eisangler|Astronomin|Förster|Skilehrer|Senn|Sennerin|Mesner|Tourist)\b/;
const weatherNames: Readonly<Record<string, WeatherName>> = { 'Klar und knackig kalt.': 'klar', 'Bedeckt, mit Aussicht auf Kakao.': 'wolken', 'Schnee. Danach vermutlich Schnee.': 'schnee', 'Sturm. Mützen festhalten.': 'sturm', 'Nebel. Bitte langsam staunen.': 'nebel' };

/** Orte rund um die Platte, die zu keinem Areal gehören. Das Schaltpult zählt zur Stadt, weil es deren Viertel schaltet. */
const rim = ({ x, y, z }: Spot): Place[] => {
  const ort = (id: string, region: Place['region'], name: string, text: string, sign: Sign, at: Spot, yaw: number, pitch: number, height: number): Place => ({ id: `ort:${id}`, region, name, text, sign, at, framing: { yaw, pitch, height }, rank: 2 });
  return [
    ganz(ort('schaltpult', 'region:stadt', 'Schaltpult', 'Fünf Hebel, fünf Viertel. Pfotenabdrücke auf der Abdeckung.', 'hebel', { x, y, z }, -Math.PI / 2, 1.15, 24), [x - 1.5, x + 3], [y, y + 1.7], [z - 8.6, z + 8.6]),
    // Keks und Pinsel nennen keinen Umriss: Hier taucht die große Katze auf, der Blick lässt ihr Platz.
    ort('keks', 'region:harzmeer', 'Keks', 'Angebissen. Größe etwa ein Marktplatz.', 'brot', KEKS, 0, 0.4, 36),
    ganz(ort('farben', 'region:harzmeer', 'Farbdöschen', 'Lackrot und Tannengrün. Der Deckel sitzt nicht richtig.', 'schild', FARBEN, 0, 0.4, 20), [FARBEN.x - 5.4, FARBEN.x + 6], [RAHMEN, RAHMEN + 2.1], [VORN - 1.6, VORN + 2.5]),
    // Vom Meer aus gesehen: Wer nach dem Pinsel angelt, sitzt davor.
    ort('pinsel', 'region:harzmeer', 'Pinsel', 'Für Dachziegel zu grob, für den Himmel zu fein.', 'schild', PINSEL, Math.PI, 0.35, 36),
    // Gezeigt wird, wo über dem Hocker das Gesicht der großen Katze auftaucht: Er selbst steht unter der Tischkante.
    ganz(ort('hocker', 'region:streichholzwald', 'Hocker', 'Steht immer an der linken Kante. Warm ist er oft auch.', 'schild', HOCKERBLICK, Math.PI / 2, 0.24, 44), [HOCKERBLICK.x - 14, HOCKERBLICK.x], [4, 42], [HOCKERBLICK.z - 14, HOCKERBLICK.z + 14]),
  ];
};

/** Die Hauptsache eines gewöhnlichen Hauses samt Dach */
const haus = (h: House): Umriss => ({ x: h.x, z: h.z, ry: h.ry, w: h.w + 0.8, d: h.d + 0.8, y0: h.y, y1: h.y + h.floors * 2 + 3 });

const line = (p: Path, step = 3): XZ[] => {
  const o = pose(), n = Math.ceil(p.len / step);
  return Array.from({ length: n + 1 }, (_, i) => (p.at((i / n) * p.len, o), [o.x, o.z] as XZ));
};
const shore = (): XZ[] => Array.from({ length: 33 }, (_, i) => [LAKE.x + Math.cos((i / 16) * Math.PI) * LAKE.rx, LAKE.z + Math.sin((i / 16) * Math.PI) * LAKE.rz]);
const stream = (): XZ[] => {
  const l = line(river, 2), side = (k: number): XZ[] => l.map(([x, z]) => [x + k, z]);
  return [...side(-1.5), ...side(1.5).reverse()];
};

/** Uferlinie des Harzmeers, aus dem Gelände abgelesen */
const sea = (): XZ[] => {
  const b = boundsOf('harzmeer'), rows = Array.from({ length: 15 }, (_, i) => b.z0 + 1 + ((b.z1 - b.z0 - 2) * i) / 14);
  const edge = (z: number, from: number, dir: 1 | -1): XZ => {
    let x = from;
    while (Math.abs(x - from) < 60 && heightAt(x, z) > SEA.level) x += dir;
    return [x, z];
  };
  return [...rows.map((z) => edge(z, b.x0, 1)), ...rows.reverse().map((z) => edge(z, b.x1, -1))];
};

/** So oft wird gefragt, was geschieht, in Sekunden. Jede Gegend prüft dafür ihre Leute und Maschinen, und die Meldung ist nur ein Satz auf einem Streifen. */
const FRAGT = 0.25;
/** Was der Port zu einer Welt führt. Wechselt die gezeigte Welt, wechselt alles davon mit und wartet auf ihre Rückkehr. */
type Side = {
  readonly w: World;
  readonly bodies: ReadonlyMap<PersonId, Body>;
  readonly ids: ReadonlyMap<Person | Elf, PersonId>;
  readonly happening: Map<string, Happening>;
  readonly levers: string[];
  readonly later: { at: number; run: () => void }[];
  news: Paper[];
  hour: number;
  /** Weltzeit, zu der zuletzt gefragt wurde, was geschieht */
  gefragt: number;
  pace: Pace;
  warp: { hour: number; then: () => void } | null;
};

/** Übersetzt die gezeigte Welt für die Oberfläche und führt ihre Bitten aus. Kennt weder Kamera noch Browser. */
export class SimPort implements WorldPort {
  readonly atlas: Atlas;
  private readonly shown: Shown;
  private readonly sides = new WeakMap<World, Side>();
  private readonly fx: Effects;
  private readonly homes = new Map<PlaceId, House>();
  private readonly listeners = new Set<(e: WorldEvent) => void>();
  /** Gespeicherter Gruß; ein Gruß aus dem Link gilt nur für diesen Besuch. */
  private hello = '';

  constructor(shown: Shown, fx: Effects, at: { readonly panel: Spot; readonly levers: readonly Spot[]; readonly view: Atlas['view'] }) {
    this.shown = shown;
    this.fx = fx;
    // Zeitung und Geschichten gibt es nur aus der eigenen Welt. Was in einer fremden geschieht, soll danach nicht als Neuigkeit im Heft stehen.
    shown.own.on((kind, arg) => {
      if (kind === 'zeitung') this.print();
      if (kind === 'geschichte') this.emit({ kind: 'geschichte', story: Stories.id(arg) as StoryId });
    });
    const own: Place[] = houses.flatMap((h) => {
      this.homes.set(housePlace(h), h);
      if (landmark.has(h)) return [];
      const trade = h.role !== 'wohn' && h.role !== 'chalet';
      return { id: housePlace(h), region: settled(h) ? `region:${h.key.split('/')[0]!}` : 'region:stadt', name: h.name, text: trade ? 'Hier brennt Licht, wenn jemand arbeitet.' : 'Vier Wände, ein Dach und jemand, der darin wohnt.', sign: 'haus', at: { x: h.x, y: h.y + 2.4, z: h.z }, framing: { yaw: h.ry, pitch: 0.42, height: 16 }, umriss: haus(h), rank: 3, door: true };
    });
    const places = [...planned.map((p): Place => (this.homes.has(p.id) ? { ...p, door: true } : p)), ...rim(at.panel), ...own], half: XZ = [TABLE.x1, TABLE.z1];
    const switches: Thing[] = [
      ...LEVERS.map((name, i): Thing => ({ kind: 'hebel', id: lever(i), place: 'ort:schaltpult', name, verb: `Strom ${name} schalten`, sign: 'hebel', at: at.levers[i]!, brass: false, positions: [{ id: 'an', name: 'an' }, { id: 'aus', name: 'aus' }] })),
      { kind: 'weiche', id: SWITCH, place: 'ort:bahnhof', name: 'Weiche am Bahnhof', verb: 'Weiche stellen', sign: 'weiche', at: { x: STELLHEBEL.x, y: floorAt(STELLHEBEL.x, STELLHEBEL.z) + 1, z: STELLHEBEL.z }, brass: true, positions: ROUTES },
    ];
    this.atlas = {
      half, view: at.view, regions, places, things: [...switches, ...things], tracks: [line(railMain), line(railTown), line(ring), line(LINK_IN.path), line(LINK_OUT.path)],
      roads: landRoads.map((r) => ({ line: line(r.path, 5), pencil: !!r.pencil })), stops: ringStops.map((s) => ({ name: s.name, at: [s.x, s.z] as const })),
      lifts: [{ kind: 'zahn', line: PUNKTE.map((p): XZ => [p[0], p[2]]) }, { kind: 'seil', line: Array.from({ length: 41 }, (_, i): XZ => { const p = ropeAt((i / 40) * CABLE_LEN); return [p.x, p.z]; }) }],
      water: [shore(), stream(), sea()],
      finds: FINDS.flatMap((f) => places.filter((p) => p.id === f).map(({ id: ref, name, text, sign }) => ({ ref, name, text, sign }))), thread: [],
    };
  }
  private get w(): World {
    return this.shown.world;
  }
  private get now(): Side {
    return this.side(this.w);
  }
  /** Dieselben Leute tragen in jeder Welt dieselben Kennungen. */
  private side(w: World): Side {
    const old = this.sides.get(w);
    if (old) return old;
    const bodies = new Map<PersonId, Body>(), ids = new Map<Person | Elf, PersonId>();
    const enter = (base: string, b: Body): void => {
      for (let n = 1; ; n++) {
        const id: PersonId = `person:${slug(base)}${n > 1 ? `-${n}` : ''}`;
        if (bodies.has(id)) continue;
        bodies.set(id, b);
        ids.set(b.it, id);
        return;
      }
    };
    for (const p of w.people.list) enter(p.name, { kind: 'mensch', it: p });
    for (const e of w.workshop.elves) enter(`wichtel ${e.name}`, { kind: 'wichtel', it: e });
    const s: Side = { w, bodies, ids, happening: new Map(), levers: LEVERS.map(() => 'an'), later: [], news: [], hour: 0, gefragt: -Infinity, pace: 'läuft', warp: null };
    this.sides.set(w, s);
    return s;
  }
  /** Für die Kamera: wer hinter einer Kennung steht und umgekehrt */
  body(id: PersonId): Body | null {
    return this.now.bodies.get(id) ?? null;
  }
  people(): PersonId[] {
    return [...this.now.bodies.keys()];
  }
  /** Unter welcher Kennung ein Haus bekannt ist */
  houseAt(h: House): PlaceId {
    return housePlace(h);
  }
  idOf(p: Person | Elf): PersonId {
    return this.now.ids.get(p)!;
  }

  /* -------------------------------------------------------------- Dauer */
  restore(k: Kept): void {
    if (typeof k.greeting === 'string') this.greet(k.greeting, true);
    if (ROUTES.some((r) => r.id === k.route)) this.w.rail.route = k.route as Route;
    if (Array.isArray(k.papers)) this.now.news = k.papers.filter((p) => p && typeof p.day === 'number' && typeof p.lead?.text === 'string' && Array.isArray(p.items));
  }
  /** Immer aus der eigenen Welt, auch während eine andere gezeigt wird */
  kept(): Kept {
    const { own } = this.shown;
    return { greeting: this.hello, route: own.rail.route, papers: this.side(own).news };
  }
  /** Gruß auf dem Schild am Bahnhof. `keep` false: nur für diesen Besuch */
  greet(text: string, keep: boolean): void {
    const t = text.trim().slice(0, 36);
    if (keep) this.hello = t;
    gruss.text = t || GREETING;
  }
  /** Beim Start: Die heutige Ausgabe bleibt nach dem Neuladen, wie sie war, außer es gibt schon eine neuere. */
  open(): void {
    if (this.w.chronicle.edition?.day === this.w.day || this.now.news[0]?.day !== this.w.day) this.print();
  }
  /** Aktuelle Ausgabe festhalten; druckt eine, wenn es für heute noch keine gibt. */
  print(): void {
    const e = this.w.chronicle.edition?.day === this.w.day ? this.w.chronicle.edition : this.w.chronicle.print(), p = this.paper(e);
    this.now.news = [p, ...this.now.news.filter((q) => q.day !== p.day)].slice(0, 7);
    this.emit({ kind: 'zeitung', day: p.day });
  }
  private paper(e: Edition): Paper {
    const item = (q: Entry) => ({ text: q.text, at: this.mentioned(q.text), story: Stories.about(q.kind) as StoryId | null });
    return { day: e.day, lead: item(e.lead), items: e.items.map(item), ad: e.ad, forecast: e.forecast, forecastWeather: weatherNames[e.forecast] ?? null, sky: e.sky };
  }
  /** Wen oder was eine Meldung nennt; der längste Name gilt. */
  private mentioned(text: string): Ref | null {
    let best: Ref | null = null, len = 3;
    const test = (ref: Ref, name: string) => {
      if (name.length > len && text.includes(name)) [best, len] = [ref, name.length];
    };
    for (const [id, b] of this.now.bodies) if (b.kind === 'mensch') test(id, b.it.name);
    for (const p of this.atlas.places) test(p.id, p.name);
    return best;
  }

  /* ------------------------------------------------------------ je Bild */
  /** Vor `World.advance` */
  tick(): void {
    const w = this.w, h = this.now.warp;
    if (h) {
      // Zeit läuft vor bis zur gewünschten Stunde
      const left = (((h.hour - w.hour) % 24) + 24) % 24;
      w.dayRate = (Math.max(1.2, Math.min(7, left * 2.2)) * DAY_SECONDS) / 24;
      if (left < 0.12 || left > 23.7) {
        w.hour = h.hour;
        this.now.gefragt = -Infinity;
        this.now.warp = null;
        h.then();
      }
    }
    if (!this.now.warp) w.dayRate = { läuft: 1, eilt: 6, steht: 0 }[this.now.pace];
    // Abendausgabe: Was seit dem Morgen geschah, soll nicht bis morgen warten.
    if (w === this.shown.own && this.now.hour < 18 && w.hour >= 18 && w.hour - this.now.hour < 6) {
      w.chronicle.print();
      this.print();
    }
    this.now.hour = w.hour;
    for (let i = this.now.later.length - 1; i >= 0; i--) if (this.now.later[i]!.at <= w.time) this.now.later.splice(i, 1)[0]!.run();
    LEVERS.forEach((_, i) => {
      const now = w.power.failed[i] ? 'aus' : 'an';
      if (now !== this.now.levers[i]) this.emit({ kind: 'griff', thing: lever(i), position: (this.now.levers[i] = now) });
    });
    // Steht die Zeit, hat jemand in die Welt eingegriffen.
    const seit = w.time - this.now.gefragt;
    if (seit > 0 && seit < FRAGT) return;
    this.now.gefragt = w.time;
    const now = this.current();
    for (const q of now) if (!this.now.happening.has(q.id)) this.emit({ kind: 'geschehen', what: q, on: true });
    for (const [id, q] of this.now.happening) if (!now.some((n) => n.id === id)) this.emit({ kind: 'geschehen', what: q, on: false });
    this.now.happening.clear();
    for (const q of now) this.now.happening.set(q.id, q);
  }
  /** Vorlauf zu einer Stunde; jede andere Bitte um eine Stunde bricht ihn ab. */
  warpTo(hour: number, then: () => void): void {
    this.now.warp = { hour, then };
  }
  /** Die Stunde, die gilt oder zu der die Uhr gerade unterwegs ist */
  get uhr(): number {
    return this.now.warp?.hour ?? this.w.hour;
  }
  stopWarp(): void {
    this.now.warp = null;
  }
  private current(): Happening[] {
    const w = this.w, happening = ({ id, text, at, weight, mein, zeigt }: Omit<Happening, 'region'>): Happening => {
      const place = this.atlas.places.find((p) => p.id === at);
      return { id, text, at, weight, ...(mein && { mein }), ...(zeigt && { zeigt }), region: place?.region ?? regionId(regionAt(...this.locate(at)!)) };
    };
    // Den Ort des Stromausfalls gibt es nur als Person. Alles andere melden die Gegenden selbst.
    const strom = w.power.out ? [happening({ id: 'strom', text: 'Stromausfall. Elektrikerin Volta ist unterwegs', at: this.idOf(w.people.volta), weight: 9 })] : [];
    return [...strom, ...jetzt.filter((q) => q.when(w)).map(happening)];
  }
  private emit(e: WorldEvent): void {
    for (const l of [...this.listeners]) l(e);
  }
  on(l: (e: WorldEvent) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  /* -------------------------------------------------------------- Lesen */
  clock(): Clock {
    const w = this.w;
    return { day: w.day, hour: w.hour, pace: this.now.pace, weather: w.weather.kind, weatherAuto: w.weather.auto, night: 1 - w.daylight };
  }
  happenings(): readonly Happening[] {
    return [...this.now.happening.values()];
  }
  stories(): readonly StoryView[] {
    return this.w.stories.told().map((s) => ({ ...s, id: s.id as StoryId, who: s.who.flatMap((q) => this.known(q) ?? []), beats: s.beats.map((b) => ({ ...b, at: this.known(b.at) })) }));
  }
  /** Kennung zu einem vollen Namen oder Ort; `null`, wenn es beides gerade nicht gibt */
  private known(name: string): Ref | null {
    if (name.startsWith('ort:')) return this.atlas.places.find((p) => p.id === name)?.id ?? null;
    for (const [id, b] of this.now.bodies) if (b.kind === 'mensch' && b.it.name === name) return id;
    return null;
  }
  papers(): readonly Paper[] {
    return this.now.news;
  }
  doors(): readonly DoorView[] {
    return DOORS.map(({ title, text, sign }, i) => ({ n: i + 1, title, text, sign, available: doorOpen(i + 1) }));
  }
  greeting(): string {
    return gruss.text;
  }
  position(id: ThingId): string | null {
    if (id === SWITCH) return this.w.rail.route;
    const i = LEVERS.findIndex((_, k) => lever(k) === id);
    return i < 0 ? null : this.w.power.failed[i] ? 'aus' : 'an';
  }
  /** Nächster benannter Ort im Umkreis */
  near(x: number, z: number, r: number): PlaceId | null {
    let best: PlaceId | null = null;
    for (const p of this.atlas.places) {
      const d = Math.hypot(p.at.x - x, p.at.z - z);
      if (p.rank < 3 && d < r) [best, r] = [p.id, d];
    }
    return best;
  }
  /** Fahrzeug, in dem jemand sitzt */
  carrier(p: Person): VehicleId | null {
    if (!p.aboard) return null;
    const ring = this.w.people.travel.train(p);
    if (ring) return ring.id as VehicleId;
    const t = this.w.rail.trains.find((q) => q.name === p.aboard), c = t ? null : this.w.traffic.cars.find((q) => q.name === p.aboard);
    return t ? `fahrzeug:zug-${t.id}` : c ? `fahrzeug:auto-${c.id}` : null;
  }
  private behind(p: Person): PlaceId | null {
    const d = p.within ? this.w.people.visits.doors.get(p.within) : undefined;
    return d ? (d.house ? housePlace(d.house) : this.near(d.at[0], d.at[1], 14)) : p.inside && p.home ? housePlace(p.home) : null;
  }
  private where(p: Person): Whereabouts {
    const v = this.carrier(p);
    if (v) return { kind: 'fahrzeug', vehicle: v, text: v.startsWith('fahrzeug:auto') ? 'sitzt am Steuer' : 'sitzt im Zug' };
    const h = this.behind(p);
    if (h) return { kind: 'haus', place: h, awake: p.awake || !!p.within };
    return { kind: 'draußen', place: this.near(p.x, p.z, 16) };
  }
  person(id: PersonId): PersonView | null {
    const b = this.now.bodies.get(id);
    if (!b) return null;
    if (b.kind === 'wichtel') {
      const e = b.it;
      return { id, number: 501 + e.id, name: e.name, look: { form: 'wichtel', coat: hsl(e.hue, 0.52, 0.42), hat: hsl(...muetze(e)) }, role: e.job, now: e.note || e.job, says: null, where: { kind: 'draußen', place: 'ort:werkstatt' }, plan: [], ties: [], story: null };
    }
    const p = b.it, where = this.where(p);
    return {
      id, number: 1 + p.id, name: p.name, look: this.look(p), role: this.role(p), says: null, where, plan: this.plan(p), ties: this.ties(p), story: this.w.stories.of(p.name) as StoryId | null,
      now: p.note || (where.kind === 'haus' ? (where.awake ? 'ist daheim' : 'schläft') : 'ist einfach da'),
    };
  }
  private look(p: Person): Look {
    const o = outfitOf(p.name, { kid: p.kind === 'kind', coat: p.coat, hat: p.hat }), l = portrait(geweckt(this.w, p) ? nachthemd(o, p.name) : o, p === this.w.people.hat?.p);
    return p.kind === 'fuchs' ? { ...l, form: 'fuchs', coat: '#c4622d' } : l;
  }
  private role(p: Person): string {
    if (p.kind === 'fuchs') return 'Stammgast am Bratwurststand';
    const after = p.name.split(', ')[1], title = TITLES.exec(p.name)?.[1];
    if (after || title) return after ?? title!;
    if (p.kind === 'kind') return p.home ? `Kind, wohnt: ${p.home.name}` : 'Kind';
    return p.home ? `wohnt: ${p.home.name}` : 'auf Besuch';
  }
  private plan(p: Person): PlanStop[] {
    const steps = p.day?.steps;
    if (!steps?.length) return [];
    const h = this.w.hour;
    let now = -1;
    steps.forEach((s, i) => {
      if (s.hour <= h) now = i;
    });
    // Vor dem ersten Schritt gilt noch der letzte des Vortags.
    // Wer verreist ist, macht daheim gerade nichts davon.
    const idle = now < 0 || this.w.people.travel.away.has(p);
    return steps.map((s, i): PlanStop => ({ hour: s.hour, text: s.text, place: this.goal(p, s), state: idle ? 'geplant' : i < now ? 'vorbei' : i === now ? 'jetzt' : 'geplant' }));
  }
  private goal(p: Person, s: NonNullable<Person['day']>['steps'][number]): PlaceId | null {
    if ('at' in s && s.at === HOME) return p.home ? housePlace(p.home) : null;
    const node = 'at' in s ? s.at : typeof s.visit === 'string' ? [this.w.people.visits.rooms.get(s.visit)?.offer.node ?? []].flat()[0] : undefined;
    const n = node === undefined ? undefined : walk[poi[node] ?? -1];
    return n ? this.near(n.x, n.z, 20) : null;
  }
  private ties(p: Person): Tie[] {
    const out: Tie[] = [];
    if (p.mate) out.push({ who: this.idOf(p.mate), text: 'ist gerade mit dabei' });
    if (p.home) for (const q of this.w.people.list) if (q !== p && q !== p.mate && q.home === p.home && out.length < 4) out.push({ who: this.idOf(q), text: 'wohnt im selben Haus' });
    return out;
  }
  /** Zug des Großen Rings samt Freitag, der auch in die Stadt kommt; die Kennungen stehen in regions/network.ts und sim/freitag.ts */
  private ringTrain(id: string): { readonly line: Line; readonly v: LineVehicle } | undefined {
    return this.w.ring.trains.find(({ v }) => v.id === id);
  }
  private car(id: VehicleId): Vehicle | null {
    return id.startsWith('fahrzeug:auto-') ? (this.w.traffic.cars[Number(id.slice(14))] ?? null) : null;
  }
  vehicle(id: VehicleId): VehicleView | null {
    if (id === 'fahrzeug:geschenk') {
      const now = this.w.workshop.wunsch.unterwegs;
      return now ? { id, name: 'Dein Geschenk', sign: 'geschenk', now, rideable: false, aboard: [] } : null;
    }
    if (id === 'fahrzeug:ballon') {
      const { hour } = this.w;
      if (!Events.balloon(hour).on) return null;
      return { id, name: 'Heißluftballon', sign: 'ballon', now: hour < 8.2 ? 'heizt ein, gleich geht es hinauf' : hour < 9.3 ? 'steigt auf' : hour < 15.7 ? 'schwebt über der Stadt' : 'sinkt langsam zur Landung', rideable: false, aboard: [] };
    }
    const t = id.startsWith('fahrzeug:zug-') ? this.w.rail.trains[Number(id.slice(13))] : undefined, c = this.car(id);
    const r = this.ringTrain(id), aboard = this.w.people.list.filter((p) => this.carrier(p) === id).map((p) => this.idOf(p));
    if (r) {
      const { line, v } = r, stop = line.stopOf(v)!.place, name = ringStops.find((s) => `ort:${s.name.toLowerCase()}` === stop)?.name ?? '', halt = v.state === 'hält' || v.state === 'abfahrbereit';
      if (stop === FABRIK) return { id, name: v.name, sign: 'zug', now: halt ? 'bringt Wunschzettel in die Fabrik und lädt Päckchen' : 'bringt Wunschzettel in die Fabrik', rideable: true, aboard };
      return { id, name: v.name, sign: 'zug', now: halt ? `hält in ${name}` : `fährt nach ${name}`, rideable: true, aboard };
    }
    if (!t && !c) return null;
    return t ? { id, name: t.name, sign: 'zug', now: t.note || 'fährt', rideable: true, aboard } : { id, name: c!.name, sign: 'auto', now: c!.note, rideable: !!c!.tour, aboard };
  }
  /** Haus, vor dem das Geschenk eines Kindes angekommen ist, mit Blick auf die Tür; null, solange es reist */
  geschenkDaheim(): { readonly place: PlaceId; readonly at: Spot; readonly framing: Framing } | null {
    const { gift, daheim } = this.w.workshop.wunsch, h = daheim && houses[daheim.house]!;
    return gift || !h ? null : { place: housePlace(h), at: { x: h.door[0], y: h.y + 1.3, z: h.door[1] }, framing: { yaw: h.ry, pitch: 0.2, height: 3.4 } };
  }
  place(id: PlaceId): PlaceView | null {
    const p = this.atlas.places.find((q) => q.id === id), h = this.homes.get(id), l = this.w.people.list;
    if (!p) return null;
    if (h && !landmark.has(h)) return { id, now: this.house(h), here: l.filter((q) => this.behind(q) === id).map((q) => this.idOf(q)) };
    const r = Math.max(7, p.framing.height * 0.35);
    const here = (id === 'ort:werkstatt' ? this.w.workshop.elves.filter((e) => e.visible) : l.filter((q) => (this.behind(q) === id || (q.visible && Math.hypot(q.x - p.at.x, q.z - p.at.z) < r)))).slice(0, 12).map((q) => this.idOf(q));
    const { snowman, hat } = this.w.people, tall = (1 + snowman * 5.2).toFixed(1).replace('.', ',');
    const now = id === 'ort:schneemann' ? (hat ? `Zurzeit ${tall} Einheiten hoch. Der obere Hut ist geliehen und gehört ${hat.p.name}.` : `Zurzeit ${tall} Einheiten hoch.`) : here.length > 1 ? 'Hier ist gerade etwas los.' : here.length ? 'Hier ist gerade jemand.' : (this.tiere(id) ?? 'Gerade niemand da.');
    return { id, now, here };
  }
  /** Wer hier lebt und kein Mensch ist */
  private tiere(id: PlaceId): string | null {
    for (const t of this.atlas.things) {
      const da = t.place === id ? griffe.get(t.id)?.da?.(this.w) : null;
      if (da) return da;
    }
    return null;
  }
  /** Lebt dieses Ding und ist gerade unterwegs? */
  fort(id: ThingId): boolean {
    return griffe.get(id)?.da?.(this.w) === null;
  }
  private house(h: House): string {
    const w = this.w;
    if (w.power.failed[h.quarter]) return 'Alles dunkel. Jemand sucht Streichhölzer.';
    // Päckchen kommen nur zu den Häusern der Stadt.
    const gift = settled(h) ? '' : h.role === 'chalet' ? 'Päckchen kommen hier mit der Gondel.' : w.parcels.delivered.has(h.id) ? 'Das Päckchen ist da, der Baum leuchtet.' : 'Wartet noch auf ein Päckchen.';
    const who = w.people.list.filter((p) => p.home === h), home = who.find((p) => p.inside);
    if (home) {
      const wo = home.awake ? 'daheim' : 'im Bett';
      return gift ? `${home.name} ist ${wo}. ${gift}` : `${home.name} ist ${wo}.`;
    }
    return !gift ? 'Gerade niemand da.' : who.length ? `Gerade niemand da. ${gift}` : gift;
  }
  private o = pose();
  /** Wo etwas gerade ist, mit Höhe; bei Figuren im Haus oder Zug dessen Lage */
  spot(ref: Ref): Spot | null {
    const b = this.now.bodies.get(ref as PersonId), o = this.o;
    if (b?.kind === 'wichtel') return { x: b.it.x, y: b.it.y + 0.6, z: b.it.z };
    if (b) {
      const w = b.it.visible ? null : this.where(b.it);
      return w?.kind === 'haus' ? this.spot(w.place) : w?.kind === 'fahrzeug' ? this.spot(w.vehicle) : { x: b.it.x, y: b.it.y + 0.6, z: b.it.z };
    }
    if (ref === 'fahrzeug:geschenk') return this.w.workshop.wunsch.ort;
    if (ref === 'fahrzeug:ballon') {
      const { x, y, z } = Events.balloon(this.w.hour);
      return { x, y: y + 3.5, z };
    }
    if (ref.startsWith('fahrzeug:zug-')) {
      const t = this.w.rail.trains[Number(ref.slice(13))];
      if (!t) return null;
      this.w.rail.carPose(t, Math.min(1, t.cars.length - 1), o);
      return { x: o.x, y: 1.2, z: o.z };
    }
    const r = this.ringTrain(ref);
    if (r) {
      const q = r.line.carPose(r.v, Math.min(1, r.v.cars.length - 1), this.ringAt);
      return { x: q.x, y: q.y + 1.2, z: q.z };
    }
    const c = this.car(ref as VehicleId);
    if (c) {
      this.w.traffic.pose(c, o);
      return { x: o.x, y: o.y + 0.9, z: o.z };
    }
    return (this.atlas.places.find((p) => p.id === ref) ?? this.atlas.things.find((t) => t.id === ref) ?? this.atlas.regions.find((r) => r.id === ref))?.at ?? null;
  }
  locate(ref: Ref): XZ | null {
    // Reist gerade kein eigenes Geschenk, gilt der Ort, an dem es beginnt.
    const s = this.spot(ref) ?? (ref === 'fahrzeug:geschenk' ? this.spot('ding:wunschrad') : null);
    return s && [s.x, s.z];
  }
  trains(): readonly TrainDot[] {
    const { rail, ring } = this.w, q = this.ringAt;
    return [
      ...rail.trains.map((t): TrainDot => ({ id: `fahrzeug:zug-${t.id}`, name: t.name, line: t.cars.map((_, k): XZ => (rail.carPose(t, k, this.o), [this.o.x, this.o.z])) })),
      ...ring.trains.map(({ line, v }): TrainDot => ({ id: v.id as VehicleId, name: v.name, line: v.cars.map((_, k): XZ => (line.carPose(v, k, q), [q.x, q.z])) })),
    ];
  }
  private readonly ringAt = { ...pose(), dy: 0 };
  /** Mitte jedes Wagens; Autos haben keine */
  cars(id: VehicleId): Spot[] {
    const r = this.ringTrain(id), t = id.startsWith('fahrzeug:zug-') ? this.w.rail.trains[Number(id.slice(13))] : undefined;
    if (r) return r.v.cars.map((_, k) => { const q = r.line.carPose(r.v, k, this.ringAt); return { x: q.x, y: q.y + 1.2, z: q.z }; });
    if (!t) return [];
    return t.cars.map((_, k) => (this.w.rail.carPose(t, k, this.o), { x: this.o.x, y: 1.2, z: this.o.z }));
  }
  vehicles(): VehicleId[] {
    return [...(this.w.workshop.wunsch.gift ? ['fahrzeug:geschenk' as const] : []), ...(Events.balloon(this.w.hour).on ? ['fahrzeug:ballon' as const] : []), ...this.w.rail.trains.map((t): VehicleId => `fahrzeug:zug-${t.id}`), ...this.w.ring.trains.map(({ v }) => v.id as VehicleId), ...this.w.traffic.cars.map((c): VehicleId => `fahrzeug:auto-${c.id}`)];
  }
  busy(region: RegionId): Glimpse {
    const { people } = this.w, rank = { helfen: 3, feiern: 3, spielen: 2, schauen: 1, kaufen: 1, essen: 1, sitzen: 0 }, key = region.slice(7);
    let best: Person | null = null, top = -1;
    const look = (p: Person, r: number): void => {
      // Halbstündlich kommt jemand anderes mit derselben Art von Beschäftigung dran.
      const k = r + ((p.id * 7 + Math.floor(this.w.hour * 2)) % 5) / 5;
      if (k > top) [best, top] = [p, k];
    };
    // Die Umladehalle steht auf Stadtgrund und gehört zum Streichholzwald: Es zählt, wem das Angebot gehört.
    for (const { offer, seats } of people.visits.rooms.values()) if (offer.id.startsWith(`${key}/`)) for (const p of seats) if (p?.visible && p.note && p.pose !== 'geh') look(p, rank[offer.kind]);
    if (!best) for (const p of people.list) if (p.visible && p.note && p.circle.region === key && regionAt(p.x, p.z) === key) look(p, 0);
    const who = best as Person | null;
    if (who) return { who: this.idOf(who), text: who.note };
    const news = this.happenings().find((q) => q.region === region);
    if (news) return { who: null, text: news.text };
    const home = people.list.filter((p) => p.circle.region === key);
    if (!home.length || home.some((p) => !p.inside)) return { who: null, text: 'Gerade ist es ruhig.' };
    return { who: null, text: home.some((p) => p.awake) ? 'Alle sind drinnen. Ganz still ist es nicht.' : 'Alle schlafen. Bitte leise.' };
  }
  find(text: string, limit: number): readonly Hit[] {
    const q = text.trim().toLocaleLowerCase('de'), low = (s: string): string => s.toLocaleLowerCase('de');
    const people = [...this.now.bodies.keys()].map((id): Hit => { const p = this.person(id)!; return { ref: id, name: p.name, now: p.now, picture: p.look }; });
    if (!q) {
      const dull = new Set(['ist einfach da', 'ist daheim', 'schläft', '']), seen = new Set<string>();
      return people.filter((h) => { const b = this.now.bodies.get(h.ref as PersonId)!; return b.kind === 'mensch' && b.it.visible && !dull.has(h.now) && !seen.has(h.now) && seen.add(h.now); }).slice(0, limit);
    }
    const all = [...people, ...this.vehicles().map((id): Hit => { const v = this.vehicle(id)!; return { ref: id, name: v.name, now: v.now, picture: v.sign }; }), ...this.atlas.regions.map((r): Hit => ({ ref: r.id, name: r.name, now: '', picture: r.sign })), ...this.atlas.places.map((p): Hit => ({ ref: p.id, name: p.name, now: p.text, picture: p.sign }))];
    // Beide Namen gelten: „Eilig“ und „Scurry“ finden denselben.
    const rank = (h: Hit): number => Math.min(...[h.name, t(h.name)].map((s) => { const n = low(s); return n.startsWith(q) || n.includes(` ${q}`) ? 0 : n.includes(q) ? 1 : 2; }));
    return all.filter((h) => low(`${h.name} ${h.now} ${t(h.name)} ${t(h.now)}`).includes(q)).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
  }

  /* -------------------------------------------------------------- Bitten */
  ask(a: Ask): Answer {
    const w = this.w, done: Answer = { ok: true, when: 'sofort' };
    // Eine Filmwelt läuft immer gleich ab. Anfassen lässt sich nur die eigene.
    if (w !== this.shown.own && (a.kind === 'berühren' || a.kind === 'werfen' || a.kind === 'baum' || a.kind === 'klopfen' || a.kind === 'grüßen' || a.kind === 'schlitten')) return { ok: false, text: 'Im Film lässt sich nichts anfassen.' };
    switch (a.kind) {
      case 'stunde':
        this.now.warp = null;
        w.hour = a.hour;
        return done;
      case 'gang':
        this.now.pace = a.pace;
        return done;
      case 'wetter':
        w.weather.auto = a.weather === 'auto';
        // Von Hand Gewähltes bleibt, bis jemand etwas anderes wählt.
        if (a.weather === 'auto') w.weather.set(w.weather.kind, 20);
        else w.weather.choose(a.weather);
        return done;
      case 'gruß':
        this.greet(a.text, true);
        return done;
      case 'werfen':
        return this.hilft(a.at) ?? this.throwAt(a.at, a.on);
      case 'baum': {
        const holz = holzBei(a.at);
        if (holz >= 0) return this.hilft(a.at) ?? this.zündelt(holz);
        this.fx.touch('tanne', a.at);
        this.fx.rüttelt?.(a.at);
        if (istBaum(a.at)) {
          const kommt = schüttle(w);
          if (kommt) this.fx.touch(`baum-${kommt}`, a.at);
        }
        return done;
      }
      case 'klopfen':
        return this.knock(a.place, a.at);
      case 'grüßen':
        return this.hilft(this.spot(a.who)) ?? (a.who.startsWith('person:') ? this.greets(a.who as PersonId) : this.honks(a.who as VehicleId));
      case 'berühren':
        return this.handle(a.thing, a.position, a.at);
      case 'schlitten':
        if (a.was === 'einsteigen') w.weihnachtsmann.einsteigen();
        else return w.weihnachtsmann.loslassen();
        return done;
      case 'überraschung':
        return this.surprise();
    }
  }
  /** Klemmt beim Löschen gerade etwas, hilft ein Tipp dorthin. */
  private hilft(at: Spot | null): Answer | null {
    const text = at && (löstPanne(this.w, at) ?? hilftHeben(this.w, at));
    return text ? { ok: true, when: 'sofort', text } : null;
  }
  private after(sec: number, run: () => void): void {
    this.now.later.push({ at: this.w.time + sec, run });
  }
  /** Wen ein Schneeball auf diese Stelle träfe. Wer geht, läuft darunter weg. */
  target(at: Spot): PersonId | null {
    let best: PersonId | null = null, r = 1.8;
    for (const [id, b] of this.now.bodies) {
      if (b.kind !== 'mensch' || !b.it.visible || b.it.pose === 'geh') continue;
      const d = Math.hypot(b.it.x - at.x, b.it.y - at.y, b.it.z - at.z);
      if (d < r) [best, r] = [id, d];
    }
    return best;
  }
  /** `holz`: Der Ball gilt genau diesem Streichholz. */
  private throwAt(ground: Spot, on: Ref | null, holz = -1): Answer {
    const b = on ? this.now.bodies.get(on as PersonId) : undefined, foe = b?.kind === 'mensch' && b.it.visible ? b.it : null;
    const v = this.w.viewer, nass = !foe && imMeer(ground);
    // Der Blick geht bis auf den Meeresgrund. Der Ball bleibt an der Oberfläche.
    const tiefer = nass && v.y > SEA.level ? (SEA.level - ground.y) / (v.y - ground.y) : 0;
    // Wer sich bewegt, etwa auf dem Eis, ist bei der Ankunft schon ein Stück weiter.
    const vor = foe ? foe.speed * 0.75 : 0;
    const at = foe ? { x: foe.x + Math.sin(foe.heading) * vor, y: foe.y + 0.5, z: foe.z + Math.cos(foe.heading) * vor } : { x: ground.x + (v.x - ground.x) * tiefer, y: ground.y + (v.y - ground.y) * tiefer, z: ground.z + (v.z - ground.z) * tiefer };
    const dx = v.x - at.x, dy = v.y - at.y, dz = v.z - at.z, d = Math.hypot(dx, dy, dz) || 1, k = Math.min(9, d) / d, t = 0.75;
    // Aus der Nähe beginnt er etwas unter dem Auge, wie aus der eigenen Hand. Sonst flöge er unsichtbar mitten im Blick.
    this.w.people.fliegt({ x: at.x + dx * k, y: at.y + dy * k - (d < 9 ? 0.45 : 0), z: at.z + dz * k }, at, t, foe, holz < 0 ? Infinity : t);
    this.after(t, () => {
      const was = foe || holz >= 0 ? null : landet(this.w, at);
      if (holz >= 0) trifftHolz(this.w, holz, 'kind');
      else if (!foe && !was && trifft(this.w, at)) triff(this.w);
      this.fx.touch(nass ? 'platsch' : 'schneeball', at);
      if (was && was !== 'wächst') this.fx.touch(`bau-${was}`, at);
      for (const [x, y] of [[0, 0.1], [-0.16, 0.02], [0.16, 0.05], [0.04, 0.24]] as const) this.fx.puff({ x: at.x + x, y: at.y + y, z: at.z });
    });
    const text = nass ? platschen(this.w, at, this.w.time + t) : undefined;
    return { ok: true, when: 'sofort', ...(text !== undefined && { text }) };
  }
  private zündelt(i: number): Answer {
    const oben = spitze(this.w, i), was = tippt(this.w, i);
    if (was === 'unterwegs') return this.hilft(oben) ?? { ok: true, when: 'sofort', text: HOLZ[was] };
    if (was === 'raucht' || was === 'glüht' || was === 'brennt' || was === 'mütze' || was === 'fort') this.fx.touch(`holz-${was}`, oben);
    else this.throwAt(herz(this.w, i), null, i);
    return { ok: true, when: 'sofort', text: (was === 'stummel' && wünscht(this.w, i)) || HOLZ[was] };
  }
  private knock(id: PlaceId, at?: Spot): Answer {
    const h = this.homes.get(id);
    if (!h) return { ok: false, text: 'Hier gibt es keine Tür zum Klopfen.' };
    this.fx.touch('haustür', { x: h.door[0], y: h.y + 1, z: h.door[1] });
    const { art, mal, wer: [erst, zweit] } = klopft(this.w, h, at);
    if (art !== 'auf' && art !== 'vorhang') this.after(art === 'niest' ? 0.8 : 0.4, () => this.fx.touch(`haus-${art}`, { x: h.door[0], y: h.y + 2, z: h.door[1] }));
    const text = erst ? (mal > 2 ? `${erst.name} hüpft vor Freude.` : zweit ? `${erst.name} und ${zweit.name} winken aus der Tür.` : `${erst.name} macht auf und winkt.`) : HAUS[art as keyof typeof HAUS];
    return { ok: true, when: 'sofort', text };
  }
  /** Wer kann, dreht sich um und winkt. Wer liegt oder ein Fuchs ist, bekommt einen Schneeball daneben. */
  private greets(id: PersonId): Answer {
    const b = this.now.bodies.get(id), { w } = this;
    if (!b?.it.visible) return { ok: false, text: 'Gerade ist niemand zu sehen.' };
    if (b.kind === 'wichtel') {
      const e = b.it;
      this.fx.touch('glöckchen', e);
      if (e.asleep) return { ok: true, when: 'sofort', text: `${e.name} schläft und schmatzt.` };
      e.gruss = GRUSS;
      return { ok: true, when: 'sofort', text: `${e.name} winkt.` };
    }
    const p = b.it, nochmal = p.gruss > 0;
    if (!w.people.winkt(p)) return this.throwAt({ x: p.x, y: p.y + 0.3, z: p.z }, null);
    p.blick = { x: w.viewer.x, z: w.viewer.z, von: w.time, bis: w.time + 2.6 };
    this.fx.stimme?.(p, nochmal ? 'staunen' : 'gruß');
    // Ohne freie Hand nickt er nur. Beim zweiten Mal grüßt mit, wer danebensteht.
    const mit = nochmal ? w.people.list.filter((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 5 && w.people.winkt(q)) : [];
    return { ok: true, when: 'sofort', text: mit.length ? `${p.name} grüßt dich, und alle ringsum grüßen mit.` : `${p.name} grüßt dich.` };
  }
  /** Hält nie an und wird nie schneller. Beim zweiten Mal antwortet, wer in der Nähe fährt. */
  private honks(id: VehicleId): Answer {
    const v = this.vehicle(id), at = this.spot(id);
    if (!v || !at) return { ok: false, text: 'Das ist gerade nicht unterwegs.' };
    const nochmal = gehupt(this.w, id) < 5, art = this.horn(id);
    this.hupe(id, art);
    const nah = nochmal ? this.vehicles().map((q) => ({ q, p: this.spot(q) })).filter(({ q, p }) => q !== id && p && Math.hypot(p.x - at.x, p.z - at.z) < 40).sort((a, b) => Math.hypot(a.p!.x - at.x, a.p!.z - at.z) - Math.hypot(b.p!.x - at.x, b.p!.z - at.z))[0]?.q : undefined;
    if (nah) this.after(1, () => this.hupe(nah, this.horn(nah)));
    return { ok: true, when: 'sofort', text: nah ? `${v.name} und ${this.vehicle(nah)!.name} rufen sich etwas zu.` : RUF[art](v.name) };
  }
  private horn(id: VehicleId): keyof typeof RUF {
    if (id === 'fahrzeug:geschenk') return 'glocke';
    if (id === 'fahrzeug:ballon') return 'ballon';
    if (id.startsWith('fahrzeug:auto-')) return 'auto';
    const rail = id.startsWith('fahrzeug:zug-') ? this.w.rail.trains[Number(id.slice(13))] : undefined;
    return rail && rail.cars[0]!.kind !== 'dampflok' ? 'horn' : 'dampf';
  }
  private hupe(id: VehicleId, art: keyof typeof RUF): void {
    const at = this.cars(id)[0] ?? this.spot(id);
    if (!at) return;
    hupt(this.w, id);
    this.fx.touch(`hupe-${art}`, at);
    if (art !== 'horn') for (let i = 0; i < 6; i++) this.fx.puff({ x: at.x + Math.sin(i * 2.4) * 0.25, y: at.y + (art === 'auto' ? -0.2 : 1.6) + i * 0.16, z: at.z + Math.cos(i * 2.4) * 0.25 });
  }
  /** Wo sich ein Ding gerade anfassen lässt, zuerst dort, wohin es gewandert ist */
  stellen(t: Thing): readonly Spot[] {
    return [...(griffe.get(t.id)?.wo?.(this.w) ?? []), t.at, ...(t.also ?? [])];
  }
  private handle(id: ThingId, position?: string, at?: Spot): Answer {
    const w = this.w, t = this.atlas.things.find((q) => q.id === id), l = t?.positions;
    if (!t || (position !== undefined && !l?.some((p) => p.id === position))) return { ok: false, text: 'Das lässt sich gerade nicht bewegen.' };
    const g = griffe.get(id);
    if (g) {
      const nein = g.nein?.(w);
      return nein ? { ok: false, text: nein } : { ok: true, when: 'sofort', text: fassAn(w, id, at ?? t.at, g) };
    }
    const now = this.position(id), next = position ?? l?.[(l.findIndex((p) => p.id === now) + 1) % l.length]!.id ?? null;
    if (id === SWITCH) {
      if (!frei(w)) {
        klemmt(w);
        this.fx.touch('hebel', t.at);
        return { ok: false, text: 'Erst fährt der Zug durch. Dann geht es wieder.' };
      }
      const wohin = (position ?? nächste(w)) as Route;
      stelle(w, wohin);
      this.fx.touch('weiche', t.at);
      this.emit({ kind: 'griff', thing: id, position: wohin });
      return { ok: true, when: 'gleich', text: { auto: 'Ab jetzt wieder nach Fahrplan.', see: 'Der nächste Zug fährt um den See.', stadt: 'Der nächste Zug nimmt den Stadtbogen.' }[wohin] };
    }
    const i = LEVERS.findIndex((_, k) => lever(k) === id);
    if (i < 0) return { ok: false, text: 'Das lässt sich gerade nicht bewegen.' };
    if (next === 'an' && w.power.working === i) return { ok: false, text: 'Hier arbeitet gerade Elektrikerin Volta. Gleich leuchtet es von selbst.' };
    if (next === now) return { ok: true, when: 'sofort' };
    this.fx.touch('hebel', t.at);
    w.power.failed[i] = next === 'aus';
    if (next === 'an') w.emit('strom', i);
    return { ok: true, when: 'sofort', text: next === 'aus' ? `${t.name} ist dunkel. Elektrikerin Volta fährt los.` : `${t.name} leuchtet wieder.` };
  }
  private surprise(): Answer {
    const w = this.w, night = w.daylight < 0.1;
    const list: [EventName, string][] = [['katze', 'Klick. Hat da etwas geschnurrt?'], ['schneesturm', 'Klick. Oh. Das war der Sturm.'], ['nebel', 'Klick. Wo ist die Stadt hin?'], ['laternen', 'Klick. Irgendwo werden Laternen angezündet.'], ['stromausfall', 'Klick. Das war wohl der falsche Knopf.'],
      ...(night ? ([['polarlicht', 'Klick. Schau mal nach oben.'], ['feuerwerk', 'Klick. Über dem Meer tut sich etwas.'], ['schlitten', 'Klick. Hörst du die Glöckchen?'], ['sternschnuppe', 'Klick. Schnell, wünsch dir was!']] as [EventName, string][]) : [])];
    for (const [, [n, text]] of list.map((l) => [Math.random(), l] as const).sort((a, b) => a[0] - b[0]))
      if (w.events.trigger(n)) {
        if (n === 'nebel' || n === 'schneesturm') w.weather.auto = true;
        if (n === 'schlitten') w.weihnachtsmann.gerufen = true;
        return { ok: true, when: 'gleich', text };
      }
    return { ok: false, text: 'Klick. Diesmal passiert nichts. Es ist schon genug los.' };
  }
}

const hsl = (h: number, s: number, l: number): string => {
  const f = (n: number): string => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};
