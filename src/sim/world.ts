import { Flock } from './flock.ts';
import { smooth } from '../core/math.ts';
import { Chronicle } from './chronicle.ts';
import { Events } from './events.ts';
import { radlauf } from '../regions/klemmenau/katzenwarte/tapp.ts';
import { stiftSchritt } from '../regions/vorlaeufig/land/bild.ts';
import { zugHält } from './katzengang.ts';
import { Market } from './market.ts';
import { Parcels, receivers } from './parcels.ts';
import { People } from './people.ts';
import { Power } from './power.ts';
import type { LineTrain } from './line.ts';
import { Rail, type Crossing } from './rail.ts';
import { Regie } from './regie.ts';
import { RingRail } from './ring.ts';
import { Stories } from './stories/index.ts';
import { Traffic } from './traffic.ts';
import { Viewer } from './viewer.ts';
import { Weather } from './weather.ts';
import { Weihnachtsmann } from './weihnachtsmann.ts';
import { Factory } from './workshop.ts';

export const DAY_SECONDS = 660;
/** Üblicher Zeitschritt, mit ihm rechnen die Prüfungen. */
export const STEP = 1 / 30;
/** Größter Zeitschritt, den ein Bild auslöst. Länger als `STEP`, sonst rechnete die Welt doppelt, sobald ein Gerät 30 Bilder je Sekunde knapp verfehlt, und machte es noch langsamer. Liegt zwischen fünf und sechs Takten bei 120 Hz. */
export const LÄNGSTER = 1 / 22;
export type Listener = (kind: string, arg: number) => void;

/** Der gesamte Zustand der Welt. Läuft auch ohne Browser. */
export class World {
  time = 0;
  day = 1;
  hour = 15.2;
  dayRate = 1;
  private listeners: Listener[] = [];
  readonly chronicle = new Chronicle(this);
  readonly weather = new Weather(this);
  readonly power = new Power(this);
  readonly rail = new Rail(this);
  readonly ring: RingRail;
  /** Alle Schranken, wie `WalkLink.crossings` sie zählt: erst `crossingDefs` der Stadt, dann `ringGates`. */
  readonly gates: readonly Crossing[];
  readonly parcels = new Parcels(this);
  readonly workshop = new Factory(this);
  readonly traffic = new Traffic(this);
  readonly market = new Market(this);
  readonly people = new People(this);
  readonly regie = new Regie(this);
  readonly events = new Events(this);
  readonly weihnachtsmann = new Weihnachtsmann(this);
  readonly flock = new Flock(this);
  readonly viewer = new Viewer(this);
  readonly stories = new Stories(this);
  /** Weg der Seilbahn; steht bei Stromausfall */
  cable = 0;
  /** Weg des Klebebandrads in Sekunden seines Umlaufs. Es dreht sich Tag und Nacht, bis jemand den Schalter findet. */
  rad = 0;

  /** `ringTrains`: Züge des Großen Rings, siehe regions/network.ts. Ohne Angabe ist der Ring leer. */
  constructor(ringTrains: readonly LineTrain[] = []) {
    this.ring = new RingRail(ringTrains, this.rail);
    this.gates = [...this.rail.crossings, ...this.ring.gates];
  }

  get stamp(): number {
    return this.day * 24 + this.hour;
  }
  /** 0 Nacht … 1 Tag */
  get daylight(): number {
    return smooth(6.4, 8.6, this.hour) * (1 - smooth(15.6, 17.6, this.hour));
  }
  get pendingHouses(): number {
    return receivers.length - this.parcels.delivered.size;
  }
  on(l: Listener): void {
    this.listeners.push(l);
  }
  emit(kind: string, arg: number): void {
    for (const l of this.listeners) l(kind, arg);
  }
  /** Gibt heraus, bis wann nichts geschieht. Wer das liest (`People.step`), weckt den Ablauf erst dann wieder. */
  *wait(sec: number): Generator<number, void, void> {
    const end = this.time + sec;
    while (this.time < end) yield end;
  }

  /** Vergangene Echtzeit einspeisen; große Sprünge (Tabwechsel) werden gekappt. */
  advance(dt: number): void {
    const d = Math.min(dt, 0.25), n = Math.max(1, Math.ceil(d / LÄNGSTER));
    for (let i = 0; i < n; i++) this.step(d / n);
  }
  step(dt: number): void {
    this.time += dt;
    const before = this.hour;
    this.hour += (dt * this.dayRate * 24) / DAY_SECONDS;
    if (before < 6 && this.hour >= 6) {
      this.chronicle.print();
      this.viewer.reset();
      this.emit('zeitung', this.day);
    }
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day++;
    }
    this.weather.step(dt);
    this.power.step(dt);
    this.events.step(dt);
    this.weihnachtsmann.step();
    this.rail.step(dt);
    this.ring.step(dt, this.rail.collecting, (i) => this.traffic.onCrossing(this.rail.crossings.length + i), (v, ahead) => zugHält(this, v, ahead));
    this.workshop.step(dt);
    this.parcels.step(dt);
    this.traffic.step(dt);
    this.market.step(dt);
    this.people.step(dt);
    this.flock.step(dt);
    this.regie.step();
    this.ring.gaben?.step(dt, this);
    this.viewer.step(dt);
    this.rad += dt * radlauf(this);
    stiftSchritt(this, dt);
    this.cable += dt * 1.9 * this.power.level[4]!;
    // Zuletzt: Geschichten erzählen, was in diesem Schritt geschah.
    this.stories.step(dt);
  }
}
