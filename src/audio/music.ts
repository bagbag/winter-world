import { clamp } from '../core/math.ts';
import type { World } from '../sim/world.ts';
import { MARKET, houses } from '../world/layout.ts';
import type { Kit, Strip } from './kit.ts';
import type { SoundSource } from './kinds.ts';
import { PIECES, arrange, type Event, type Feel, type Part, type Piece } from './scores.ts';
import type { Scape, Voice } from './scape.ts';

export type Instrument = 'spieldose' | 'zither' | 'celesta' | 'orgel' | 'bläser' | 'chor';
/** Ein Ort, an dem Musik gemacht wird. Es spielt immer höchstens einer in der ganzen Welt. */
export type Venue = Pick<SoundSource, 'id' | 'at' | 'reach' | 'near' | 'gain'> & {
  play: Record<Part, Instrument>;
  feels: readonly Feel[];
  /** Wird hier gerade musiziert? */
  when: (w: World) => boolean;
  /** Mechanischer Antrieb 0…1: Tempo und Tonhöhe hängen daran. Ohne Angabe spielen Menschen. */
  spin?: (w: World) => number;
  /** Pause zwischen zwei Stücken in Sekunden */
  rest: readonly [number, number];
  /** Verspätung der Bassstimme in Sekunden */
  lag?: number;
};
const all = (i: Instrument): Record<Part, Instrument> => ({ melodie: i, zweite: i, füllung: i, bass: i });

export function townVenues(signal: (name: string) => boolean): Venue[] {
  const alm = houses.find((h) => h.role === 'chalet');
  return [
    { id: 'karussell', at: [MARKET.carousel.x, 2, MARKET.carousel.z], near: 9, reach: 62, gain: 0.5, play: all('spieldose'), feels: ['tanz', 'lied'], rest: [22, 50], when: (w) => w.market.carousel.phase === 'fahrt' && w.power.level[2]! > 0.5, spin: (w) => (w.power.level[2]! > 0.3 ? clamp(w.market.carousel.v / 0.55) : 0) },
    // Die Tuba kommt wie immer etwas später.
    { id: 'marktkapelle', at: [MARKET.podium.x, 1.4, MARKET.podium.z], near: 12, reach: 84, gain: 0.6, play: all('bläser'), feels: ['tanz', 'lied', 'choral'], rest: [7, 14], when: () => signal('bläser'), lag: 0.085 },
    { id: 'marktchor', at: [MARKET.podium.x, 1.6, MARKET.podium.z], near: 12, reach: 80, gain: 0.62, play: all('chor'), feels: ['choral', 'lied'], rest: [7, 14], when: () => signal('chor') },
    { id: 'kirche', at: (_, out) => void Object.assign(out, { x: -22, y: 4, z: -18, muffle: 0.3 }), near: 13, reach: 62, gain: 0.55, play: all('orgel'), feels: ['choral'], rest: [40, 90], when: (w) => (w.hour > 9 && w.hour < 10.6) || (w.hour > 17 && w.hour < 18.4) || w.hour > 22.6 },
    ...(alm ? [{ id: 'alm', at: [64, 12.5, -26] as const, near: 9, reach: 48, gain: 0.7, play: all('zither'), feels: ['lied', 'tanz', 'nacht'] as const, rest: [45, 100] as const, when: (w: World) => w.hour > 11 && w.hour < 22 }] : []),
  ];
}
/** Das Radio im Bastelzimmer spielt, wenn sonst niemand spielt. */
const STUBE: Venue = {
  id: 'stube', at: [0, 0, 0], reach: 1, gain: 0.12, play: { melodie: 'celesta', zweite: 'celesta', füllung: 'zither', bass: 'zither' }, feels: [], rest: [45, 110], when: () => true,
};
const feelsAt = (h: number): readonly Feel[] => (h >= 21.5 || h < 5.5 ? ['nacht'] : h < 9 ? ['lied', 'nacht'] : h < 16.5 ? ['lied', 'tanz'] : ['lied', 'choral', 'tanz']);

const BRASS = [1, 0.85, 0.72, 0.5, 0.32, 0.2, 0.12, 0.07, 0.04], ORGAN = [1, 0.6, 0.34, 0.36, 0.07, 0.16, 0.03, 0.12];
/** Teiltöne eines gesungenen „o“ für genau diese Tonhöhe */
const vowel = (f: number): number[] => Array.from({ length: Math.min(24, Math.floor(3200 / f)) }, (_, i) => {
  const x = f * (i + 1), at = (c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
  return (at(430, 190) + 0.5 * at(860, 170) + 0.12 * at(2500, 420) + 0.04) / (1 + i * 0.12);
});
function sound(kit: Kit, s: Strip, i: Instrument, part: Part, midi: number, t: number, dur: number, vel: number, bend: number): void {
  const hz = 440 * 2 ** ((midi - 69) / 12) * bend, low = part === 'bass';
  if (i === 'spieldose') s.string(i, midi + 12, t, vel * (low ? 0.42 : part === 'melodie' ? 0.62 : 0.4), bend);
  else if (i === 'zither') s.string(i, midi, t, vel * (low ? 0.55 : 0.5), bend);
  else if (i === 'celesta') s.string(i, midi + 12, t, vel * 0.42, bend);
  else if (i === 'orgel') s.hold(kit.wave('orgel', ORGAN), hz, t, dur * 0.97, vel * 0.13, 0.05, 0.4, 2300);
  else if (i === 'bläser') s.hold(kit.wave('bläser', BRASS), hz, t, dur * 0.88, vel * (low ? 0.3 : 0.18), 0.055, 0.22, low ? 620 : 650 + vel * 1000);
  else s.hold(kit.wave(`chor${Math.round(midi)}`, vowel(hz)), hz, t, dur * 0.95, vel * 0.15, 0.11, 0.35, 2400);
}

/** Wählt Stück, Ort und Fassung. Zwischen zwei Stücken ist lange Ruhe. */
export class Conductor {
  /** Was gerade erklingt, für Anzeige und Prüfung */
  now: { piece: Piece; venue: string } | null = null;
  readonly venues: Venue[];
  private scape: Scape;
  private voice: Voice | null = null;
  private venue: Venue = STUBE;
  private notes: Event[] = [];
  private i = 0;
  private verse = 0;
  private beats = 0;
  private beat = 0;
  private spin = 1;
  private idle = 0;
  private bpm = 80;
  private key = 0;
  private free = -1;
  private clock = 0;
  private recent: string[] = [];

  constructor(scape: Scape, venues: Venue[]) {
    this.scape = scape;
    this.venues = venues;
  }
  /** Glocken und andere Hauptsachen haben Vorrang. */
  hush(until: number): void {
    this.free = Math.max(this.free, until);
  }
  /** Sofort das nächste Stück, etwa wenn jemand das Karussell aufzieht. */
  skip(): void {
    this.stop(0.4);
    this.free = this.clock;
  }
  private stop(tc: number): void {
    if (this.voice) this.scape.close(this.voice, tc);
    this.voice = this.now = null;
  }
  private choose(w: World): Venue {
    let best = STUBE, loud = 0.03;
    for (const v of this.venues) {
      if (!v.when(w)) continue;
      // Wer im Blick ist, spielt eher als der, an dem man vorbeischaut.
      const g = this.scape.loud(v) / (1 + this.scape.offGaze(v) / 14);
      if (g > loud) {
        loud = g;
        best = v;
      }
    }
    return best;
  }
  private begin(w: World): void {
    const v = this.choose(w), rng = this.scape.kit.rng, feels = v === STUBE ? feelsAt(w.hour) : v.feels;
    const pool = PIECES.filter((p) => feels.includes(p.feel));
    const fresh = pool.filter((p) => !this.recent.includes(p.id));
    const piece = rng.pick(fresh.length ? fresh : pool);
    const voice = v === STUBE ? this.scape.roomVoice(0.05, -0.25, 3300, 0.5, 'stube') : this.scape.open({ at: v.at, near: v.near ?? 10, reach: v.reach, gain: v.gain ?? 1 }, 'musik');
    if (!voice) return;
    this.recent.push(piece.id);
    if (this.recent.length > 5) this.recent.shift();
    this.voice = voice;
    this.venue = v;
    this.now = { piece, venue: v.id };
    this.bpm = piece.bpm * rng.range(0.93, 1.05) * (w.daylight < 0.1 ? 0.94 : 1);
    this.key = rng.pick([-3, -2, 0, 0, 2]);
    this.verse = rng() < 0.55 ? 2 : 1;
    this.spin = v.spin ? 0 : 1;
    this.idle = 0;
    this.write(rng() < 0.4 ? 0.3 : 0.8);
    this.beat = -1.5;
    // Auch die Töne der vollen zweiten Strophe jetzt bestellen: Zwischen den Strophen bleibt keine Zeit zum Rechnen.
    for (const e of arrange(piece, 1, this.key).events) this.scape.warm(v.play[e.part], e.midi);
  }
  private write(full: number): void {
    const a = arrange(this.now!.piece, full, this.key);
    this.notes = a.events;
    this.beats = a.beats;
    this.i = 0;
    this.beat = 0;
  }

  tick(w: World, now: number, until: number, dt: number): void {
    this.clock = now;
    if (this.free < 0) this.free = now + 4;
    if (!this.voice) {
      if (now >= this.free) this.begin(w);
      return;
    }
    const v = this.venue, rng = this.scape.kit.rng;
    // Schwungrad: läuft in Sekunden aus und wieder an, der Strom ist viel schneller weg
    const want = v.spin ? v.spin(w) : 1;
    this.spin += (want - this.spin) * Math.min(1, dt * (want < this.spin ? 0.75 : 1.6));
    const heard = v === STUBE || this.scape.loud(v) > 0.012, on = v.spin ? this.spin > 0.03 : v.when(w);
    this.idle = heard && on ? 0 : this.idle + dt;
    if (this.idle > (v.spin && heard ? 30 : 2.5)) {
      this.stop(0.9);
      this.free = now + rng.range(6, 14);
      return;
    }
    if (v === STUBE) {
      // Wer nah herangeht, lässt das Zimmer hinter sich; ein Musiker vor Ort löst das Radio ab.
      this.voice.gain = STUBE.gain! * (0.3 + 0.7 * this.scape.far);
      if (this.choose(w) !== STUBE) this.idle += dt * 2;
    }
    if (this.spin < 0.06) return;
    const rit = this.verse <= 1 && this.beats - this.beat < 3 ? 0.8 : 1;
    const rate = (this.bpm / 60) * this.spin * rit;
    this.beat += rate * dt;
    // `beat` ist die Stelle bei `now`; geplant wird bis zum Vorlauf.
    for (let e = this.notes[this.i]; e; e = this.notes[++this.i]) {
      const t = now + (e.at - this.beat) / rate;
      if (t > until) break;
      const human = v.spin ? 0 : rng.range(-0.008, 0.012), bend = v.spin ? 0.72 + 0.28 * this.spin + (1 - this.spin) * 0.02 * Math.sin(now * 7) : 1;
      sound(this.scape.kit, this.voice.strip, v.play[e.part], e.part, e.midi, Math.max(now + 0.005, t + human + (e.part === 'bass' ? (v.lag ?? 0) : 0)), e.dur / rate, e.vel * rng.range(0.92, 1.04), bend);
    }
    if (this.beat >= this.beats) {
      if (--this.verse > 0) this.write(1);
      else {
        this.scape.close(this.voice, 0.6, 3);
        this.voice = this.now = null;
        this.free = now + rng.range(...v.rest) * (w.daylight < 0.05 && v === STUBE ? 1.7 : 1);
      }
    }
  }
}
