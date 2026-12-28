import { forge, type Order, type Ware } from './forge.ts';
import { TAKES, type Take, type TakeName } from './takes.ts';

/** So viel entpackter Ton bleibt höchstens liegen, am Telefon weniger. Ein Musikstück belegt gut 20 MB, eine Schleife zwei bis drei. */
const KEEP = globalThis.matchMedia?.('(pointer: coarse)').matches ? 56e6 : 96e6;
/** Musik entpackt mit weniger Höhen: Über 14 kHz ist da nichts, und der Speicher schrumpft um ein Drittel. */
const PIECE_RATE = 32000;

/**
 * Klangvorrat. Aufnahmen kommen einzeln aus dem Netz, sobald sie jemand braucht; Gemurmel und Räume rechnet ein Worker.
 * Was noch nicht da ist oder nie kommt, bleibt still, die Welt läuft weiter.
 */
export class Bank {
  readonly ctx: BaseAudioContext;
  private worker: Worker | null = null;
  private made = new Map<string, AudioBuffer>();
  private asked = new Map<string, Order>();
  private murmurs: string[] = [];
  private takes = new Map<TakeName, { parts: AudioBuffer[]; bytes: number }>();
  private coming = new Map<TakeName, Promise<void>>();
  /** Fehlschläge: frühester nächster Versuch */
  private missed = new Map<TakeName, number>();
  private bytes = 0;

  /** `now`: Gerechnetes sofort im selben Faden, für das Rendern ohne Echtzeit. */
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

  /* ----------------------------------------------------------- Aufnahmen */

  /** Alle Fassungen einer Aufnahme, oder null, solange sie unterwegs ist. */
  take(name: TakeName): readonly AudioBuffer[] | null {
    const t = this.takes.get(name);
    if (t) {
      // Zuletzt Benutztes ans Ende: Vorn liegt, was zuerst weichen darf.
      this.takes.delete(name);
      this.takes.set(name, t);
      return t.parts;
    }
    if (!this.coming.has(name) && performance.now() >= (this.missed.get(name) ?? 0)) this.coming.set(name, this.load(name));
    return null;
  }
  private async load(name: TakeName): Promise<void> {
    const t: Take = TAKES[name];
    try {
      const r = await fetch(new URL(`audio/${t.file}?${t.sha256.slice(0, 8)}`, document.baseURI));
      if (!r.ok) throw new Error(`${r.status}`);
      const whole = await new OfflineAudioContext(1, 1, t.piece ? PIECE_RATE : this.ctx.sampleRate).decodeAudioData(await r.arrayBuffer());
      const parts = t.parts.map(([at, sec]) => this.cut(whole, at, sec)), bytes = parts.reduce((n, b) => n + b.length * b.numberOfChannels * 4, 0);
      this.takes.set(name, { parts, bytes });
      this.bytes += bytes;
      for (const [k, old] of this.takes) {
        if (this.bytes <= KEEP || k === name) break;
        this.takes.delete(k);
        this.bytes -= old.bytes;
      }
    } catch {
      this.missed.set(name, performance.now() + 30000);
    } finally {
      this.coming.delete(name);
    }
  }
  /** Die Schnittmarken liegen in Sekunden; beidseits ist Luft (bei Schleifen Wiederholung), darum schadet kein Versatz des Kodierers. */
  private cut(b: AudioBuffer, at: number, sec: number): AudioBuffer {
    const a = Math.round(at * b.sampleRate), n = Math.round(sec * b.sampleRate), o = this.ctx.createBuffer(b.numberOfChannels, n, b.sampleRate);
    for (let c = 0; c < b.numberOfChannels; c++) o.copyToChannel(b.getChannelData(c).subarray(a, a + n), c);
    return o;
  }

  /* ----------------------------------------------------------- Gerechnetes */

  private store(key: string, w: Ware): AudioBuffer {
    const b = this.ctx.createBuffer(w.data.length, w.data[0]!.length, w.sr);
    w.data.forEach((d, i) => b.copyToChannel(d, i));
    this.made.set(key, b);
    this.asked.delete(key);
    if (key.startsWith('~')) {
      this.murmurs.push(key);
      if (this.murmurs.length > 60) this.made.delete(this.murmurs.shift()!);
    }
    return b;
  }
  get(key: string, order: Order): AudioBuffer | null {
    const b = this.made.get(key);
    if (b) return b;
    if (!this.worker) return this.store(key, forge(order, this.ctx.sampleRate));
    if (!this.asked.has(key)) {
      this.asked.set(key, order);
      this.worker.postMessage({ key, order, rate: this.ctx.sampleRate });
    }
    return null;
  }

  get idle(): boolean {
    return this.asked.size < 2 && this.coming.size < 2;
  }
  /** Fertig, wenn nichts mehr unterwegs ist. Nur beim Rendern ohne Echtzeit sinnvoll. */
  async settled(): Promise<void> {
    while (this.coming.size) await Promise.all(this.coming.values());
  }
  close(): void {
    this.worker?.terminate();
  }
}
