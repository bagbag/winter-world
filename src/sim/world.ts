import { smooth } from '../core/math.ts';
import { Chronicle } from './chronicle.ts';
import { Events } from './events.ts';
import { Market } from './market.ts';
import { Parcels, receivers } from './parcels.ts';
import { People } from './people.ts';
import { Power } from './power.ts';
import { Rail } from './rail.ts';
import { Traffic } from './traffic.ts';
import { Viewer } from './viewer.ts';
import { Weather } from './weather.ts';
import { Factory } from './workshop.ts';

export const DAY_SECONDS = 660;
/** Größter erlaubter Zeitschritt */
export const STEP = 1 / 30;
export type Listener = (kind: string, arg: number) => void;
export type Saved = { v: 1; day: number; hour: number; snowman: number; delivered: number[]; misses: number; at: number };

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
  readonly parcels = new Parcels(this);
  readonly workshop = new Factory(this);
  readonly traffic = new Traffic(this);
  readonly market = new Market(this);
  readonly people = new People(this);
  readonly events = new Events(this);
  readonly viewer = new Viewer(this);
  /** Weg der Seilbahn; steht bei Stromausfall */
  cable = 0;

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
  *wait(sec: number): Generator<void, void, void> {
    const end = this.time + sec;
    while (this.time < end) yield;
  }

  /** Vergangene Echtzeit einspeisen; große Sprünge (Tabwechsel) werden gekappt. */
  advance(dt: number): void {
    const d = Math.min(dt, 0.25), n = Math.max(1, Math.ceil(d / STEP));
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
    this.rail.step(dt);
    this.workshop.step(dt);
    this.parcels.step(dt);
    this.traffic.step(dt);
    this.market.step(dt);
    this.people.step(dt);
    this.viewer.step(dt);
    this.cable += dt * 1.9 * this.power.level[4]!;
  }

  save(): Saved {
    return { v: 1, day: this.day, hour: this.hour, snowman: this.people.snowman, delivered: [...this.parcels.delivered], misses: this.people.misses, at: Date.now() };
  }
  restore(s: Saved): void {
    this.day = s.day;
    this.hour = s.hour;
    this.people.snowman = s.snowman;
    this.people.misses = s.misses;
    this.parcels.restore(s.delivered);
  }
}
