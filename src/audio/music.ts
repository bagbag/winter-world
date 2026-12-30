import { clamp } from '../core/math.ts';
import type { PlaceId } from '../contract.ts';
import type { World } from '../sim/world.ts';
import { MARKET, houses } from '../world/layout.ts';
import type { SoundSource } from './kinds.ts';
import { Reel, type Strip } from './kit.ts';
import { PIECES, arrange, type Event, type Feel, type Part, type Piece } from './scores.ts';
import type { Scape, Voice } from './scape.ts';
import { TAKES, type Take, type TakeName } from './takes.ts';

/** Besetzungen, die nach Noten spielen: aufgenommene Einzeltöne echter Instrumente */
export type Instrument = 'orgel' | 'bläser' | 'saiten' | 'stabspiel';
/** Ein Ort, an dem Musik gemacht wird. Es spielt immer höchstens einer in der ganzen Welt. */
export type Venue = Pick<SoundSource, 'id' | 'at' | 'reach' | 'near' | 'gain'> & {
  /** Fertige Aufnahmen, die hier erklingen dürfen */
  records?: readonly TakeName[];
  /** Spielt hier jemand aus dem Notenheft, dann diese Besetzung und diese Art Stücke. */
  play?: Instrument;
  feels?: readonly Feel[];
  /** Wird hier gerade musiziert? */
  when: (w: World) => boolean;
  /** Sitzt der Zuschauer an diesem Ort, wird für ihn gespielt: gleich, zu jeder Stunde und mit kurzen Pausen. */
  platz?: PlaceId;
  /** Hat jemand die Musik eigens gerufen? Wer sie dann hören kann, für den gilt dasselbe wie auf dem Platz. */
  gerufen?: (w: World) => boolean;
  /** Hier stehen Leute auf einer Bühne. Radio und Karussellplatte hören für sie auf, auch mitten im Stück. */
  auftritt?: true;
  /** Mechanischer Antrieb 0…1 für `records`: Tempo und Tonhöhe hängen daran. Ohne Angabe spielen Menschen. */
  spin?: (w: World) => number;
  /** Pause zwischen zwei Stücken in Sekunden */
  rest: readonly [number, number];
};

/** Polyphon-Platten: gestanzte Blechscheiben aus den Jahren um 1900, heute aufgenommen */
const DISCS: readonly TakeName[] = ['platte_volkslied', 'platte_rose', 'platte_haus'];
const CHOIR: readonly TakeName[] = ['chor_ros'];
const PIANO: readonly TakeName[] = ['klavier_stille', 'klavier_schlitten', 'divertimento'];

export function townVenues(): Venue[] {
  const alm = houses.find((h) => h.role === 'chalet');
  return [
    { id: 'karussell', at: [MARKET.carousel.x, 2, MARKET.carousel.z], near: 9, reach: 62, gain: 0.62, records: DISCS, rest: [22, 50], when: (w) => w.market.carousel.phase === 'fahrt' && w.power.level[2]! > 0.5, spin: (w) => (w.power.level[2]! > 0.3 ? clamp(w.market.carousel.v / 0.55) : 0) },
    { id: 'marktkapelle', at: [MARKET.podium.x, 1.4, MARKET.podium.z], near: 12, reach: 84, gain: 0.9, play: 'bläser', feels: ['tanz', 'lied', 'choral'], rest: [7, 14], auftritt: true, when: (w) => w.market.music === 'bläser' },
    { id: 'marktchor', at: [MARKET.podium.x, 1.6, MARKET.podium.z], near: 12, reach: 80, gain: 0.95, records: CHOIR, rest: [7, 14], auftritt: true, when: (w) => w.market.music === 'chor', gerufen: (w) => w.market.ständchen && w.market.music === 'chor' },
    { id: 'kirche', at: (_, out) => void Object.assign(out, { x: -22, y: 4, z: -18, muffle: 0.3 }), near: 13, reach: 62, gain: 0.62, play: 'orgel', feels: ['choral'], rest: [40, 90], platz: 'ort:kirche', when: (w) => (w.hour > 9 && w.hour < 10.6) || (w.hour > 17 && w.hour < 18.4) || w.hour > 22.6 },
    ...(alm ? [{ id: 'alm', at: [64, 12.5, -26] as const, near: 9, reach: 48, gain: 0.66, play: 'saiten' as const, feels: ['lied', 'tanz', 'nacht'] as const, rest: [45, 100] as const, when: (w: World) => w.hour > 11 && w.hour < 22 }] : []),
  ];
}
/** Das Radio im Bastelzimmer spielt, wenn sonst niemand spielt. */
const STUBE: Venue = { id: 'stube', at: [0, 0, 0], reach: 1, gain: 0.09, play: 'stabspiel', records: PIANO, rest: [45, 110], when: () => true };
/** Solange jemand eigens zum Zuhören dasitzt: Pausen, und wie viel voller es drinnen klingt */
const PAUSE = [4, 9] as const, VOLL = 2.4;
/** Ab dieser Lautstärke gilt ein Ort als zu hören. */
const HÖRBAR = 0.03;
const feelsAt = (h: number): readonly Feel[] => (h >= 21.5 || h < 5.5 ? ['nacht'] : h < 9 ? ['lied', 'nacht'] : h < 16.5 ? ['lied', 'tanz'] : ['lied', 'choral', 'tanz']);

const TAPES: Record<Instrument, readonly TakeName[]> = { orgel: ['orgel', 'pedal'], bläser: ['trompete', 'waldhorn', 'tuba'], saiten: ['psalter', 'harfe'], stabspiel: ['klangstab', 'harfe'] };
/** Welches Instrument eine Stimme übernimmt und wie es angefasst wird. `dur` in Sekunden. */
export function sound(s: Strip, i: Instrument, part: Part, midi: number, t: number, dur: number, vel: number): void {
  const low = part === 'bass';
  if (i === 'saiten') s.tone(midi < 61 ? 'harfe' : 'psalter', midi, t, vel * (low ? 0.6 : midi < 61 ? 0.42 : 0.4));
  else if (i === 'stabspiel') {
    if (part === 'melodie') s.tone('klangstab', midi + 12, t, vel * 0.42);
    else s.tone('harfe', midi, t, vel * (low ? 0.6 : 0.42));
  } else if (i === 'orgel') {
    s.tone('orgel', midi, t, vel ** 0.5 * (part === 'melodie' ? 0.42 : 0.3), dur * 0.96, 0.03, 0.22);
    if (low) s.tone('pedal', midi - 12, t, 0.34, dur * 0.96, 0.05, 0.25);
  }
  // Die Tuba kommt wie immer etwas später.
  else if (low) s.tone('tuba', midi, t + 0.085, vel * 0.66, dur * 0.82, 0.03, 0.14);
  else s.tone(part === 'füllung' && midi < 63 ? 'waldhorn' : 'trompete', midi, t, vel * (part === 'melodie' ? 0.46 : 0.27), dur * (part === 'melodie' ? 0.93 : 0.84), 0.02, 0.13);
}

type Tune = { id: string; piece: Piece } | { id: string; take: TakeName };
/** Wählt Stück, Ort und Fassung. Zwischen zwei Stücken ist lange Ruhe. */
export class Conductor {
  /** Was gerade erklingt, für Anzeige und Prüfung */
  now: { title: string; venue: string } | null = null;
  readonly venues: Venue[];
  private scape: Scape;
  private voice: Voice | null = null;
  private venue: Venue = STUBE;
  /** Ausgesucht, aber die Töne sind noch unterwegs */
  private next: { tune: Tune; venue: Venue; by: number } | null = null;
  private piece: Piece | null = null;
  private reel: Reel | null = null;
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
  /** So lange haben Glocken und andere Hauptsachen Vorrang. */
  private still = -1;
  private eigens: Venue | undefined;
  private clock = 0;
  private recent: string[] = [];

  constructor(scape: Scape, venues: Venue[]) {
    this.scape = scape;
    this.venues = venues;
  }
  /** Glocken und andere Hauptsachen haben Vorrang. */
  hush(until: number): void {
    this.still = Math.max(this.still, until);
    this.free = Math.max(this.free, until);
  }
  /** Sofort das nächste Stück, etwa wenn jemand das Karussell aufzieht. */
  skip(): void {
    this.stop(0.4);
    this.free = this.clock;
  }
  private stop(tc: number, later = 0): void {
    if (this.voice) this.scape.close(this.voice, tc, later);
    this.voice = this.now = this.reel = this.piece = this.next = null;
  }
  private hier(v: Venue): boolean {
    return (v.platz !== undefined && v.platz === this.scape.platz) || (!!v.gerufen?.(this.scape.w) && this.scape.loud(v) > HÖRBAR);
  }
  private spielt(v: Venue, w: World): boolean {
    return this.hier(v) || v.when(w);
  }
  /** Wer sich eben irgendwo hingesetzt hat, wo Musik gemacht wird, sie gerufen hat oder zu einem Auftritt kommt, wartet nicht lange darauf. */
  private setze(w: World, now: number): void {
    const best = this.choose(w), v = best.auftritt || this.hier(best) ? best : undefined;
    if (v === this.eigens) return;
    // Ein Auftritt nach Spielplan fällt anderen Musikanten nicht ins Wort. Er kommt dran, wenn sie fertig sind.
    if (v && !this.hier(v) && this.voice && this.venue !== v && this.venue !== STUBE && !this.venue.spin) return;
    this.eigens = v;
    if (!v || (this.voice && this.venue === v)) return;
    this.stop(0.6);
    // Wer gerufen wurde, singt schon sichtbar. Er wartet nicht, bis die Glocken ausgeklungen sind.
    this.free = v.gerufen?.(this.scape.w) ? now + 1.2 : Math.max(this.still, now + 1.2);
  }
  private choose(w: World): Venue {
    const eigens = this.venues.find((v) => this.hier(v));
    if (eigens) return eigens;
    let best = STUBE, loud = HÖRBAR;
    for (const v of this.venues) {
      if (!v.when(w)) continue;
      // Wer im Blick ist, spielt eher als der, an dem man vorbeischaut.
      const g = this.scape.loud(v) / (1 + this.scape.offGaze(v) / 14);
      if (g > (v.auftritt && best.spin ? HÖRBAR : loud)) {
        loud = g;
        best = v;
      }
    }
    return best;
  }
  /** Sucht ein Stück aus und holt, was dazu fehlt. Musik lädt erst hier, nie auf Vorrat. */
  private pick(w: World): void {
    const venue = this.choose(w), feels = venue === STUBE ? feelsAt(w.hour) : (venue.feels ?? []);
    const pool: Tune[] = [...(venue.records ?? []).map((take) => ({ id: take, take })), ...(venue.play ? PIECES.filter((p) => feels.includes(p.feel)).map((piece) => ({ id: piece.id, piece })) : [])];
    if (!pool.length) return;
    const fresh = pool.filter((p) => !this.recent.includes(p.id)), tune = this.scape.kit.rng.pick(fresh.length ? fresh : pool);
    this.recent.push(tune.id);
    if (this.recent.length > 5) this.recent.shift();
    this.next = { tune, venue, by: this.clock + 12 };
  }
  private begin(w: World): void {
    const { tune, venue: v, by } = this.next!, rng = this.scape.kit.rng, bank = this.scape.kit.bank;
    const need = 'take' in tune ? [tune.take] : TAPES[v.play!];
    // Alle anstoßen, nicht beim ersten Fehlenden aufhören
    if (need.map((n) => bank.take(n)).includes(null)) {
      if (this.clock > by) {
        this.next = null;
        this.free = this.clock + 5;
      }
      return;
    }
    this.next = null;
    if (v !== STUBE && !this.spielt(v, w)) return;
    const voice = v === STUBE ? this.scape.roomVoice(0.05, -0.25, 5200, 0.4, 'stube') : this.scape.open({ at: v.at, near: v.near ?? 10, reach: v.reach, gain: v.gain ?? 1 }, 'musik');
    if (!voice) return;
    this.voice = voice;
    this.venue = v;
    this.spin = v.spin ? 0 : 1;
    this.idle = 0;
    if ('take' in tune) {
      this.now = { title: (TAKES[tune.take] as Take).title ?? tune.take, venue: v.id };
      this.reel = new Reel(voice.strip, bank.take(tune.take)![0]!, this.clock + 0.05, this.spin);
      return;
    }
    this.piece = tune.piece;
    this.now = { title: tune.piece.title, venue: v.id };
    this.bpm = tune.piece.bpm * rng.range(0.93, 1.05) * (w.daylight < 0.1 ? 0.94 : 1);
    this.key = rng.pick([-3, -2, 0, 0, 2]);
    this.verse = rng() < 0.55 ? 2 : 1;
    this.write(rng() < 0.4 ? 0.3 : 0.8);
    this.beat = -1.5;
  }
  private write(full: number): void {
    const a = arrange(this.piece!, full, this.key);
    this.notes = a.events;
    this.beats = a.beats;
    this.i = 0;
    this.beat = 0;
  }

  tick(w: World, now: number, until: number, dt: number): void {
    this.clock = now;
    if (this.free < 0) this.free = now + 4;
    // In einer Folge kommt die Musik von der Regie.
    if (this.scape.regie) return this.stop(0.2);
    this.setze(w, now);
    if (!this.voice) {
      if (now < this.free) return;
      if (this.next) this.begin(w);
      else this.pick(w);
      return;
    }
    const v = this.venue, rng = this.scape.kit.rng;
    if (v.platz) this.voice.gain = (v.gain ?? 1) * (this.hier(v) ? VOLL : 1);
    // Schwungrad: läuft in Sekunden aus und wieder an, der Strom ist viel schneller weg
    const want = v.spin ? v.spin(w) : 1;
    this.spin += (want - this.spin) * Math.min(1, dt * (want < this.spin ? 0.75 : 1.6));
    const heard = v === STUBE || this.scape.loud(v) > 0.012, on = v.spin ? this.spin > 0.03 : this.spielt(v, w);
    this.idle = heard && on ? 0 : this.idle + dt;
    if (this.idle > (v.spin && heard ? 30 : 2.5)) {
      this.stop(0.9);
      this.free = now + rng.range(6, 14);
      return;
    }
    if (v === STUBE) {
      // Wer nah herangeht, lässt das Zimmer hinter sich.
      // Fertige Aufnahmen sind leiser ausgesteuert als die gezupften Einzeltöne.
      this.voice.gain = STUBE.gain! * (this.reel ? 1.8 : 1) * (0.3 + 0.7 * this.scape.far);
    }
    if (this.reel) {
      this.reel.turn(now, dt, this.spin);
      if (this.reel.at >= this.reel.length) this.end(w);
      return;
    }
    const p = this.piece!, bar = (((this.beat - p.pickup) / (p.bar * 4)) % 1 + 1) % 1;
    // Am Ende einer Zeile holen alle Luft, am Schluss wird es breiter.
    const breath = bar > 1 - 0.6 / (p.bar * 4) ? 0.72 : 1 + 0.025 * Math.sin(bar * Math.PI), rit = this.verse <= 1 && this.beats - this.beat < 3 ? 0.8 : 1;
    const rate = (this.bpm / 60) * breath * rit;
    this.beat += rate * dt;
    // `beat` ist die Stelle bei `now`; geplant wird bis zum Vorlauf.
    for (let e = this.notes[this.i]; e; e = this.notes[++this.i]) {
      const t = now + (e.at - this.beat) / rate;
      if (t > until) break;
      sound(this.voice.strip, v.play!, e.part, e.midi, Math.max(now + 0.005, t + rng.range(-0.01, 0.016)), e.dur / rate, e.vel * rng.range(0.9, 1.06));
    }
    if (this.beat >= this.beats) {
      if (--this.verse > 0) this.write(1);
      else this.end(w);
    }
  }
  private end(w: World): void {
    const v = this.venue;
    this.stop(0.6, this.reel ? 0 : 3);
    this.free = this.clock + this.scape.kit.rng.range(...(this.hier(v) ? PAUSE : v.rest)) * (w.daylight < 0.05 && v === STUBE ? 1.7 : 1);
  }
}
