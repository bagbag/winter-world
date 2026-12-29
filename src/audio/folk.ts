import { clamp, makeRng } from '../core/math.ts';
import type { Person } from '../sim/people.ts';
import type { World } from '../sim/world.ts';
import { TREE } from '../world/layout.ts';
import { persona, type Mood, type Persona } from './dsp.ts';
import type { Scape, Voice } from './scape.ts';
import { LANTERN_SONG, parseNotes } from './scores.ts';

const WALKERS = 5;
type Walker = { p: Person; voice: Voice; beat: number };
type Talk = { group: Person[]; turn: number; left: number; next: number; waiting: boolean };

/** Schritte und Gemurmel der nächsten Leute. Alle anderen kosten nur einen Abstandsvergleich. */
export class Folk {
  private scape: Scape;
  private rng = makeRng(88);
  private walkers: Walker[] = [];
  private look = 0;
  private talk: Talk | null = null;
  private nextTalk = 1;
  private nextSong = 0;
  private nextGreet = 0;
  private who = new Map<number, Persona>();
  private near: { p: Person; d: number }[] = [];
  private sighed = -1;

  constructor(scape: Scape) {
    this.scape = scape;
  }
  private persona(p: Person): Persona {
    let k = this.who.get(p.id);
    if (!k) this.who.set(p.id, (k = persona(p.name, p.kind, p.size)));
    return k;
  }
  private at(p: Person) {
    return (_: World, out: { x: number; y: number; z: number }) => {
      out.x = p.x;
      out.y = p.y + 0.8;
      out.z = p.z;
    };
  }
  /** Vergisst alle, die zur bisherigen Welt gehören. */
  leave(): void {
    for (const k of this.walkers) this.scape.close(k.voice);
    this.walkers.length = this.near.length = 0;
    this.talk = null;
    this.sighed = -1;
  }
  /** Lässt jemanden etwas Unverständliches sagen. `then` erfährt beim Einsatz, wie lange es dauert; 0 heißt: blieb stumm. `laut`: 1 wie immer */
  say(p: Person, mood: Mood, delay = 0.03, then?: (seconds: number) => void, laut = 1): void {
    const who = this.persona(p), n = this.rng.int(5), due = this.scape.now + delay;
    this.scape.kit.fetch(`~${who.seed}/${mood}/${n}`, { what: 'mumble', who, mood, seed: n }, due + 1.2, (b) => {
      const v = b && p.visible ? this.scape.open({ at: this.at(p), near: 8, reach: 36, gain: laut }, 'welt', true) : null;
      if (!b || !v) return then?.(0);
      v.strip.play(b, Math.max(due, this.scape.now + 0.01), mood === 'ruf' ? 0.42 : 0.34);
      v.once = true;
      then?.(b.duration);
    });
  }

  /** Wer lange hinschaut, wird alle paar Sekunden gegrüßt; hörbar soll nur gelegentlich jemand rufen. */
  greet(p: Person): void {
    if (this.scape.now < this.nextGreet) return;
    this.nextGreet = this.scape.now + this.rng.range(8, 17);
    this.say(p, 'gruß', 0.5);
  }

  tick(w: World, now: number): void {
    if (now >= this.look) {
      this.look = now + 0.2;
      this.pick(w);
    }
    for (const k of this.walkers) this.step(w, k, now);
    if (this.scape.regie) return;
    this.chat(w, now);
    this.lanterns(w, now);
  }
  /** In einer Folge hört man nur, wen sie meint. */
  private gain(p: Person): number {
    return this.scape.regie?.schritte(p) ?? 1;
  }
  private pick(w: World): void {
    const e = this.scape.ear;
    this.near.length = 0;
    for (const p of w.people.list) {
      if (!p.visible || this.gain(p) <= 0) continue;
      const d = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);
      if (d < 34) this.near.push({ p, d });
    }
    this.near.sort((a, b) => a.d - b.d);
    const moving = this.near.filter(({ p }) => p.pose === 'geh' || p.pose === 'eis' || p.pose === 'ski').slice(0, WALKERS);
    this.walkers = this.walkers.filter((k) => {
      const keep = moving.some(({ p }) => p === k.p);
      if (!keep) this.scape.close(k.voice);
      return keep;
    });
    for (const { p } of moving) {
      if (this.walkers.some((k) => k.p === p)) continue;
      const voice = this.scape.open({ at: this.at(p), near: 6.5, reach: 32, gain: this.gain(p) });
      if (voice) this.walkers.push({ p, voice, beat: Math.floor(p.phase / Math.PI) });
    }
  }
  private step(w: World, k: Walker, now: number): void {
    const p = k.p, slope = p.pose === 'ski', beat = Math.floor(p.phase / (slope ? 2.1 : Math.PI));
    if (beat === k.beat) return;
    k.beat = beat;
    const s = k.voice.strip, t = now + 0.01, r = this.rng.range(0.92, 1.1);
    if (slope) s.hit('kufe', t, 0.3, r * 0.5);
    else if (p.pose === 'eis') s.hit('kufe', t, 0.4, r);
    else if (p.kind === 'fuchs') s.hit('knirsch', t, 0.1, 1.6 * r);
    else {
      const square = Math.abs(p.x - TREE[0]) < 17 && Math.abs(p.z - TREE[1]) < 11 ? 1 : 0, snow = clamp(w.weather.cover * 1.2 - square * 0.45), light = p.kind === 'kind' ? 0.7 : 1, pitch = r / p.size ** 0.7;
      if (snow > 0.15) s.hit('knirsch', t, 0.36 * snow * light, pitch);
      if (snow < 0.8) s.hit('pflaster', t, 0.26 * (1 - snow) * light, pitch);
      if (p.pet && beat % 2 === 0) s.hit('knirsch', t + 0.13, 0.08, 1.5 * r);
    }
  }

  private chat(w: World, now: number): void {
    const e = w.people.eilig;
    if (e.note !== 'seufzt') this.sighed = -1;
    else if (this.sighed < 0 && this.near.some(({ p }) => p === e)) {
      this.sighed = now;
      this.say(e, 'seufzer');
    }
    const t = this.talk;
    if (t) {
      if (t.waiting || now < t.next) return;
      const p = t.group[t.turn++ % t.group.length]!;
      if (!p.visible || t.left-- <= 0) {
        this.talk = null;
        this.nextTalk = now + this.rng.range(1.2, 6) * (this.near.length > 12 ? 0.6 : 1);
        return;
      }
      const mood: Mood = p.pose === 'schau' && this.rng() < 0.4 ? 'staunen' : t.left > 0 && this.rng() < 0.3 ? 'frage' : p.kind === 'kind' && this.rng() < 0.35 ? 'ruf' : 'plaudern';
      t.waiting = true;
      this.say(p, mood, 0.03, (sec) => {
        t.waiting = false;
        t.next = this.scape.now + Math.max(0.4, sec) + this.rng.range(0.12, 0.7);
      });
      return;
    }
    if (now < this.nextTalk) return;
    this.nextTalk = now + 1;
    const able = this.near.filter(({ p, d }) => d < 28 && p.kind !== 'fuchs' && p.pose !== 'ski').slice(0, 14);
    if (!able.length) return;
    const first = this.rng.pick(able).p;
    const group = [first, ...able.filter(({ p }) => p !== first && Math.hypot(p.x - first.x, p.z - first.z) < 3.4).slice(0, 2).map(({ p }) => p)];
    // Wer allein ist, führt höchstens ein kurzes Selbstgespräch.
    if (group.length === 1 && this.rng() < 0.6) return;
    this.talk = { group, turn: 0, left: group.length === 1 ? 1 : 2 + this.rng.int(4), next: now, waiting: false };
  }

  /** Laternenumzug: drei Kinder mit Blockflöten, drei Meinungen über die Tonhöhe und den Einsatz. */
  private lanterns(w: World, now: number): void {
    // Spielt gerade jemand auf dem Platz, hören die Kinder lieber zu.
    if (!w.events.procession || now < this.nextSong || (this.scape.music.now && this.scape.music.now.venue !== 'stube')) return;
    const kids = this.near.filter(({ p }) => p.hold === 'laterne' && p.pose === 'geh').slice(0, 3);
    if (kids.length < 3 || !this.scape.kit.bank.take('flöte')) return;
    const beat = 60 / LANTERN_SONG.bpm, { notes } = parseNotes(LANTERN_SONG.melody), rng = this.rng;
    kids.forEach(({ p }, i) => {
      const v = this.scape.open({ at: this.at(p), near: 9, reach: 46, gain: 1 });
      if (!v) return;
      for (const n of notes) v.strip.tone('flöte', n.midi + 12 + [0, 0.13, -0.16][i]!, now + 0.12 + [0, 0.05, 0.1][i]! + n.at * beat + rng.range(0, 0.04), [0.2, 0.13, 0.12][i]! * rng.range(0.85, 1.1), n.dur * beat * 0.86, 0.03, 0.12);
      v.once = true;
    });
    this.scape.music.hush(now + 16);
    this.nextSong = now + this.rng.range(17, 30);
  }
}
