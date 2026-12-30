import { forge, type Order, type Ware } from './forge.ts';
import { ANTWORTEN } from './antworten.ts';
import { TAKES, type Take, type TakeName } from './takes.ts';

/** So viel entpackter Ton bleibt höchstens liegen, am Telefon weniger. Ein Musikstück belegt gut 20 MB, eine Schleife zwei bis drei. */
const KEEP = globalThis.matchMedia?.('(pointer: coarse)').matches ? 56e6 : 96e6;
/** Musik entpackt mit weniger Höhen: Über 14 kHz ist da nichts, und der Speicher schrumpft um ein Drittel. */
const PIECE_RATE = 32000;
/** So viele Aufnahmen laden höchstens zugleich. Eine Bahn gehört dem Vorrat, bis er vollständig ist. */
const BAHNEN = 4;
/** So viele Millisekunden hält Eiliges alles andere auf. Hängt es länger, laden die anderen daneben weiter. */
const VORFAHRT = 2000;
/** Danach gilt eine Aufnahme als verloren und gibt ihre Bahn frei. */
const frist = (name: TakeName): number => (klein(name) ? 20000 : 60000);
/** Kurze Aufnahmen und Instrumente bleiben gepackt liegen, zusammen unter 5 MB. Entpackt sind sie dann in wenigen Millisekunden, auch wenn sie zwischendurch weichen mussten. */
const klein = (name: TakeName): boolean => {
  const t: Take = TAKES[name];
  return (!t.loop && !t.piece) || ANTWORTEN.includes(name);
};
/** Wer Daten spart oder kaum Empfang hat, lädt nur, was er antippt. Safari und Firefox sagen dazu nichts. */
const sparsam = (): boolean => {
  const c = (globalThis.navigator as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)?.connection;
  return !!c?.saveData || !!c?.effectiveType?.endsWith('2g');
};

/**
 * Klangvorrat. Aufnahmen kommen einzeln aus dem Netz, sobald sie jemand braucht, die Antworten auf einen Tipp schon vorher; Gemurmel und Räume rechnet ein Worker.
 * Was noch nicht da ist oder nie kommt, bleibt still, die Welt läuft weiter.
 */
export class Bank {
  readonly ctx: BaseAudioContext;
  private worker: Worker | null = null;
  private made = new Map<string, AudioBuffer>();
  private asked = new Map<string, Order>();
  private murmurs: string[] = [];
  private takes = new Map<TakeName, { parts: AudioBuffer[]; bytes: number }>();
  /** Gewünscht und noch nicht da, das Jüngste zuletzt */
  private coming = new Set<TakeName>();
  /** Wer in `settled` auf die nächste fertige Aufnahme wartet */
  private leer: (() => void)[] = [];
  /** Darauf wartet jemand, der getippt hat, und bis wann es Vorfahrt hat */
  private eilig = new Map<TakeName, number>();
  /** Was gerade durch die Leitung kommt */
  private bahnen = new Map<TakeName, { readonly stopp: AbortController; readonly bis: number }>();
  /** Geladen, aber noch nicht entpackt; Kurzes bleibt für das nächste Mal. */
  private gepackt = new Map<TakeName, ArrayBuffer>();
  /** Was noch im Voraus zu holen ist */
  private vorrat = new Set<TakeName>(ANTWORTEN);
  /** So lange bleibt der Vorrat nach einem Fehlschlag liegen. */
  private ruht = 0;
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

  /** Alle Fassungen einer Aufnahme, oder null, solange sie unterwegs ist. `eilig`: Ein Kind hat getippt und wartet. */
  take(name: TakeName, eilig = false): readonly AudioBuffer[] | null {
    const t = this.takes.get(name);
    if (t) {
      // Zuletzt Benutztes ans Ende: Vorn liegt, was zuerst weichen darf.
      this.takes.delete(name);
      this.takes.set(name, t);
      return t.parts;
    }
    const neu = !this.coming.has(name);
    if (neu) {
      if (performance.now() < (this.missed.get(name) ?? 0)) return null;
      this.coming.add(name);
    }
    if (eilig && !this.eilig.has(name)) this.eilig.set(name, performance.now() + VORFAHRT);
    const da = neu && this.gepackt.get(name);
    if (da) void this.entpacke(name, da);
    return null;
  }
  unterwegs(name: TakeName): boolean {
    return this.coming.has(name);
  }
  /** Einmal je Bild, solange der Ton läuft: belegt die freien Bahnen. Erst Eiliges, dann das zuletzt Gewünschte, daneben immer eins aus dem Vorrat. */
  lade(): void {
    const jetzt = performance.now(), { bahnen } = this;
    for (const b of bahnen.values()) if (jetzt > b.bis) b.stopp.abort();
    const fehlt = [...this.coming].filter((n) => !this.gepackt.has(n)), eilig = fehlt.filter((n) => jetzt < (this.eilig.get(n) ?? 0));
    // Auf langsamer Leitung käme die Antwort sonst zu spät. Was hier abbricht, beginnt danach von vorn.
    if (eilig.length) for (const [n, { stopp }] of bahnen) if (!eilig.includes(n)) bahnen.delete(n), stopp.abort();
    for (const n of eilig) if (!bahnen.has(n)) void this.hole(n, 'high');
    if (eilig.length) return;
    const voraus = [...this.vorrat].find((n) => !this.coming.has(n));
    if (voraus && bahnen.size < BAHNEN && jetzt >= this.ruht && ![...bahnen.keys()].some((n) => !this.coming.has(n)) && !sparsam()) void this.hole(voraus, 'low');
    for (const n of fehlt.reverse()) if (bahnen.size < BAHNEN && !bahnen.has(n)) void this.hole(n, 'auto');
  }
  private async hole(name: TakeName, priority: RequestPriority): Promise<void> {
    const t: Take = TAKES[name], stopp = new AbortController(), bahn = { stopp, bis: performance.now() + frist(name) };
    this.bahnen.set(name, bahn);
    let daten: ArrayBuffer | null = null;
    try {
      const r = await fetch(new URL(`audio/${t.file}?${t.sha256.slice(0, 8)}`, document.baseURI), { priority, signal: stopp.signal });
      if (r.ok) daten = await r.arrayBuffer();
    } catch {
      // Kein Netz oder abgebrochen
    }
    // Anderes hatte Vorfahrt: Sie kommt später noch einmal dran.
    if (this.bahnen.get(name) !== bahn) return;
    this.bahnen.delete(name);
    this.vorrat.delete(name);
    if (daten) {
      this.gepackt.set(name, daten);
      if (this.coming.has(name)) void this.entpacke(name, daten);
      return;
    }
    if (ANTWORTEN.includes(name)) this.vorrat.add(name);
    // Misslingt der Vorrat, soll der Tipp selbst es gleich versuchen dürfen.
    if (this.coming.has(name)) this.missed.set(name, performance.now() + 30000);
    else this.ruht = performance.now() + 30000;
    this.fertig(name);
  }
  private fertig(name: TakeName): void {
    this.coming.delete(name);
    this.eilig.delete(name);
    for (const da of this.leer.splice(0)) da();
  }
  private async entpacke(name: TakeName, daten: ArrayBuffer): Promise<void> {
    const t: Take = TAKES[name];
    try {
      // Eine Abschrift, denn das Entpacken verbraucht seine Vorlage.
      const whole = await new OfflineAudioContext(1, 1, t.piece ? PIECE_RATE : this.ctx.sampleRate).decodeAudioData(daten.slice(0));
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
      this.gepackt.delete(name);
    }
    if (!klein(name)) this.gepackt.delete(name);
    this.fertig(name);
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

  /** Fertig, wenn nichts mehr unterwegs ist. Nur beim Rendern ohne Echtzeit sinnvoll. */
  async settled(): Promise<void> {
    while (this.coming.size) {
      this.lade();
      await new Promise<void>((da) => this.leer.push(da));
    }
  }
  close(): void {
    this.worker?.terminate();
  }
}
