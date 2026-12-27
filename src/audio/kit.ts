import { makeRng } from '../core/math.ts';
import { PITCHED, SAMPLES } from './dsp.ts';
import { forge, type Order, type Ware } from './forge.ts';
import type { Heard } from './hearing.ts';

/** Höchstzahl gleichzeitiger Einzelschläge in der ganzen Welt */
export const MAX_HITS = 64;
/** Der Hallweg und der trockene Weg eines Mischpultzuges */
export type Bus = { dry: AudioNode; wet: AudioNode };

/** Klangvorrat. Rechnet im Hintergrund; was noch nicht fertig ist, bleibt still statt zu ruckeln. */
export class Bank {
  readonly ctx: BaseAudioContext;
  private worker: Worker | null = null;
  private ready = new Map<string, AudioBuffer>();
  private asked = new Map<string, Order>();
  private murmurs: string[] = [];

  /** `now`: sofort im selben Faden rechnen, für das Rendern ohne Echtzeit. */
  constructor(ctx: BaseAudioContext, now: boolean) {
    this.ctx = ctx;
    if (now) return;
    try {
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<{ key: string; ware: Ware }>) => this.store(e.data.key, e.data.ware);
      this.worker.onerror = () => {
        // Ohne Worker (strenge Sicherheitsregeln) rechnet der Hauptfaden: kurze Hänger statt Stille.
        this.worker = null;
        this.asked.clear();
      };
    } catch {
      this.worker = null;
    }
  }
  private store(key: string, w: Ware): AudioBuffer {
    const b = this.ctx.createBuffer(w.data.length, w.data[0]!.length, w.sr);
    w.data.forEach((d, i) => b.copyToChannel(d, i));
    this.ready.set(key, b);
    this.asked.delete(key);
    if (key.startsWith('~')) {
      this.murmurs.push(key);
      if (this.murmurs.length > 60) this.ready.delete(this.murmurs.shift()!);
    }
    return b;
  }
  get(key: string, order: Order): AudioBuffer | null {
    const b = this.ready.get(key);
    if (b) return b;
    if (!this.worker) return this.store(key, forge(order, this.ctx.sampleRate));
    if (!this.asked.has(key)) {
      this.asked.set(key, order);
      this.worker.postMessage({ key, order, rate: this.ctx.sampleRate });
    }
    return null;
  }
  get idle(): boolean {
    return this.asked.size < 2;
  }
  sample(name: string, v = 0): AudioBuffer | null {
    return this.get(`${name}/${v}`, { what: 'sample', name, v });
  }
  close(): void {
    this.worker?.terminate();
  }
}

export class Kit {
  readonly ctx: BaseAudioContext;
  readonly bank: Bank;
  readonly rng = makeRng(1207);
  /** Endzeiten laufender Einzelschläge */
  private ends: number[] = [];
  private waiting: { key: string; order: Order; until: number; use: (b: AudioBuffer | null) => void }[] = [];
  private waves = new Map<string, PeriodicWave>();
  constructor(ctx: BaseAudioContext, bank: Bank) {
    this.ctx = ctx;
    this.bank = bank;
  }
  get hits(): number {
    return this.ends.length;
  }
  /**
   * Übergibt den Klang, sobald er gerechnet ist, oder null, wenn er bis `until` nicht fertig wurde.
   * Für Einmaliges wie einen gesprochenen Satz, der sonst beim ersten Mal ausfiele.
   */
  fetch(key: string, order: Order, until: number, use: (b: AudioBuffer | null) => void): void {
    const b = this.bank.get(key, order);
    if (b) use(b);
    else this.waiting.push({ key, order, until, use });
  }
  deliver(now: number): void {
    if (!this.waiting.length) return;
    const list = this.waiting;
    this.waiting = [];
    for (const o of list) {
      const b = this.bank.get(o.key, o.order);
      if (b || now > o.until) o.use(b);
      else this.waiting.push(o);
    }
  }
  tidy(now: number): void {
    if (this.ends.length) this.ends = this.ends.filter((t) => t > now);
  }
  /** Platz für einen Schlag? Leise Klänge weichen zuerst. */
  admit(loud: number, end: number): boolean {
    if (loud < 0.0005 || this.ends.length >= MAX_HITS * (loud < 0.02 ? 0.7 : 1)) return false;
    this.ends.push(end);
    return true;
  }
  wave(name: string, parts: readonly number[]): PeriodicWave {
    let w = this.waves.get(name);
    if (!w) {
      const re = new Float32Array(parts.length + 1), im = new Float32Array([0, ...parts]);
      this.waves.set(name, (w = this.ctx.createPeriodicWave(re, im)));
    }
    return w;
  }
}

/** Dauerklang mit stufenloser Lautstärke und Tonhöhe. Beginnt, sobald sein Vorrat fertig ist. */
export class Loop {
  private strip: Strip;
  private name: string;
  private out: AudioNode;
  private g: GainNode;
  private src: AudioBufferSourceNode | null = null;
  readonly filter: BiquadFilterNode | null;
  constructor(strip: Strip, name: string, filter?: BiquadFilterOptions) {
    const c = strip.kit.ctx;
    this.strip = strip;
    this.name = name;
    this.g = new GainNode(c, { gain: 0 });
    this.filter = filter ? new BiquadFilterNode(c, filter) : null;
    this.out = this.filter ?? this.g;
    this.filter?.connect(this.g);
    this.g.connect(strip.input);
  }
  set(now: number, gain: number, rate = 1, tc = 0.12): void {
    if (!this.src && gain > 0.0005) {
      const b = this.strip.kit.bank.sample(this.name);
      if (!b) return;
      this.src = new AudioBufferSourceNode(this.strip.kit.ctx, { buffer: b, loop: true, playbackRate: rate });
      this.src.connect(this.out);
      this.src.start(now, this.strip.kit.rng() * b.duration);
      this.strip.sources.push(this.src);
    }
    this.g.gain.setTargetAtTime(gain, now, tc);
    this.src?.playbackRate.setTargetAtTime(rate, now, tc);
  }
  tune(now: number, f: number, tc = 0.2): void {
    this.filter?.frequency.setTargetAtTime(f, now, tc);
  }
}

/** Ein Zug am Mischpult: Einblendung, Entfernung, Richtung, Hall. Alles, was an einem Ort klingt, läuft hindurch. */
export class Strip {
  readonly kit: Kit;
  readonly input: GainNode;
  readonly sources: AudioScheduledSourceNode[] = [];
  /** Letzter gesetzter Pegel; entscheidet, ob ein Schlag überhaupt lohnt */
  gain = 0;
  /** Frühestens dann ist alles Angefangene verklungen */
  tail = 0;
  private lp: BiquadFilterNode;
  private pan: StereoPannerNode;
  private send: GainNode;
  private fresh = true;

  constructor(kit: Kit, bus: Bus) {
    const c = kit.ctx;
    this.kit = kit;
    this.input = new GainNode(c, { gain: 0 });
    this.lp = new BiquadFilterNode(c, { type: 'lowpass', frequency: 8000, Q: 0.3 });
    this.pan = new StereoPannerNode(c);
    this.send = new GainNode(c, { gain: 0 });
    this.input.connect(this.lp).connect(this.pan).connect(bus.dry);
    this.lp.connect(this.send).connect(bus.wet);
  }
  /** Schnitte im Film versetzen das Ohr schlagartig, darum folgt alles mit leichter Trägheit. */
  place(now: number, h: Heard, level: number, tc = 0.16): void {
    const g = h.gain * level;
    if (this.fresh) {
      this.lp.frequency.setValueAtTime(h.cut, now);
      this.pan.pan.setValueAtTime(h.pan, now);
      this.send.gain.setValueAtTime(h.wet, now);
      this.fresh = false;
      // Kurze Klänge wie eine Glocke dürfen beim ersten Schlag nicht verschluckt werden.
      if (tc === 0) this.input.gain.setValueAtTime(g, now);
    }
    this.gain = g;
    if (tc > 0) this.input.gain.setTargetAtTime(g, now, tc);
    else this.input.gain.setTargetAtTime(g, now, 0.16);
    if (h.gain > 0) {
      this.lp.frequency.setTargetAtTime(h.cut, now, 0.2);
      this.pan.pan.setTargetAtTime(h.pan, now, 0.2);
      this.send.gain.setTargetAtTime(h.wet, now, 0.2);
    }
  }
  play(b: AudioBuffer, t: number, gain: number, rate = 1, filter?: BiquadFilterOptions): boolean {
    const end = t + b.duration / rate;
    if (!this.kit.admit(gain * Math.max(this.gain, 0.02), end)) return false;
    const c = this.kit.ctx, s = new AudioBufferSourceNode(c, { buffer: b, playbackRate: rate }), g = new GainNode(c, { gain });
    const f = filter ? new BiquadFilterNode(c, filter) : null;
    (f ? s.connect(f) : s).connect(g).connect(this.input);
    s.onended = () => {
      g.disconnect();
      f?.disconnect();
    };
    s.start(t);
    this.tail = Math.max(this.tail, end);
    return true;
  }
  hit(name: string, t: number, gain: number, rate = 1, filter?: BiquadFilterOptions): boolean {
    const n = SAMPLES[name]?.n ?? 1, b = this.kit.bank.sample(name, n > 1 ? this.kit.rng.int(n) : 0);
    return b !== null && this.play(b, t, gain, rate, filter);
  }
  /** Gestimmter Klang; `bend` verstimmt, etwa wenn das Spielwerk ausläuft. */
  string(name: string, midi: number, t: number, gain: number, bend = 1): boolean {
    let v = 0;
    PITCHED.forEach((p, i) => Math.abs(p - midi) < Math.abs(PITCHED[v]! - midi) && (v = i));
    const b = this.kit.bank.get(`${name}/${v}`, { what: 'string', name, v });
    return b !== null && this.play(b, t, gain, 2 ** ((midi - PITCHED[v]!) / 12) * bend);
  }
  /** Gehaltener Ton aus zwei leicht verstimmten Teiltonwellen */
  hold(wave: PeriodicWave, f: number, t: number, dur: number, gain: number, attack: number, release: number, cut: number): boolean {
    const end = t + dur + release;
    if (!this.kit.admit(gain * Math.max(this.gain, 0.02), end)) return false;
    const c = this.kit.ctx, g = new GainNode(c, { gain: 0 }), lp = new BiquadFilterNode(c, { type: 'lowpass', frequency: cut, Q: 0.4 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(attack, dur * 0.6));
    g.gain.setTargetAtTime(gain * 0.8, t + Math.min(attack, dur * 0.6), 0.3);
    g.gain.setTargetAtTime(0, t + dur, release / 6.5);
    lp.connect(g).connect(this.input);
    for (const d of [-3.5, 3.5]) {
      const o = new OscillatorNode(c, { frequency: f, detune: d });
      o.setPeriodicWave(wave);
      o.connect(lp);
      o.start(t);
      o.stop(end);
      if (d > 0) o.onended = () => g.disconnect();
    }
    this.tail = Math.max(this.tail, end);
    return true;
  }
  /** Ausblenden; `drop` erst danach aufrufen. */
  fade(now: number, tc = 0.12): void {
    this.gain = 0;
    this.input.gain.cancelScheduledValues(now);
    this.input.gain.setTargetAtTime(0, now, tc);
  }
  drop(): void {
    for (const s of this.sources) s.stop();
    this.sources.length = 0;
    this.input.disconnect();
    this.lp.disconnect();
    this.pan.disconnect();
    this.send.disconnect();
  }
}
