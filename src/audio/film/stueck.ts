import { AHEAD, type Scape, type Voice } from '../scape.ts';
import { parseNotes } from '../scores.ts';
import type { TakeName } from '../takes.ts';

/** `hub`: um so viele Halbtöne höher. `kurz`: Anteil der Notenlänge; ab 1 klingt der Ton von selbst aus. */
export type Klang = readonly [take: TakeName, hub: number, gain: number, kurz: number];
/**
 * Die kleine Melodie einer Folge. Alle Spuren sind gleich lang und beginnen immer wieder von vorn.
 * Notiert wird sie dort, wo ein Kind sie mitsummt, in der Oktave ab c'; `hub` legt sie in die Lage des Instruments.
 */
export type Stück = {
  /** Viertel je Minute */
  readonly tempo: number;
  readonly gain: number;
  readonly spuren: Readonly<Record<string, { readonly noten: string; readonly klang: readonly Klang[] }>>;
};
/** Was eine Einstellung von ihrem Stück will. Ohne `mit` spielen alle Spuren, ohne `tempo` geht es im notierten Schritt. */
export type Spielweise = { readonly stück: Stück; readonly mit?: readonly string[]; readonly laut?: number; readonly tempo?: number; readonly warte?: number; /** Nur eine Strophe, dann ist es still. Gilt von ihrem Beginn an. */ readonly einmal?: true };

export const instrumente = (s: Stück): TakeName[] => [...new Set(Object.values(s.spuren).flatMap((p) => p.klang.map(([take]) => take)))];

type Note = { readonly at: number; readonly dur: number; readonly midi: number; readonly spur: string; readonly klang: readonly Klang[] };
export function setze(s: Stück): { readonly notes: readonly Note[]; readonly beats: number } {
  const spuren = Object.entries(s.spuren).map(([spur, p]) => ({ spur, klang: p.klang, ...parseNotes(p.noten) }));
  return { notes: spuren.flatMap(({ spur, klang, notes }) => notes.map((n) => ({ ...n, spur, klang }))).sort((a, b) => a.at - b.at), beats: spuren[0]!.beats };
}
/** Setzen weich ein; alles Gezupfte und Angeschlagene braucht seinen Anschlag. */
const GEBLASEN: ReadonlySet<TakeName> = new Set(['fagott', 'piccolo', 'flöte', 'tuba', 'waldhorn', 'trompete']);
/** So schnell nähert sich das Tempo dem gewünschten, in Sekunden */
const TRÄGE = 1.2;

/**
 * Spielt ein Stück, hält mitten im Ton an und geht mit demselben Ton weiter. Anders als die Weise von Herrn Eilig zählt es
 * seinen Weg in Vierteln mit, darum darf sich das Tempo jederzeit ändern.
 */
export class Spieler {
  private readonly scape: Scape;
  private stimme: Voice | null = null;
  private will: Spielweise | null = null;
  private notes: readonly Note[] = [];
  private beats = 1;
  private i = 0;
  private runde = 0;
  /** Bis hierhin ist es bestellt: Viertel seit Beginn und die Zeit dazu */
  private viertel = 0;
  private zeit = 0;
  private schritt = 1;
  private hält = false;
  private zuvor = 0;
  /** Dorthin strebt das Tempo, 1 wie notiert. Darf sich jederzeit ändern. */
  eile = 1;
  /** Ab diesem Viertel kommt nichts mehr. */
  private letztes = Infinity;

  constructor(scape: Scape) {
    this.scape = scape;
  }
  /** Läuft dasselbe Stück schon, geht es ungestört weiter, nur Besetzung, Tempo und Lautstärke ändern sich. */
  spiele(s: Spielweise): void {
    if (this.will?.stück !== s.stück) {
      this.aus(0.12);
      ({ notes: this.notes, beats: this.beats } = setze(s.stück));
      this.i = this.runde = this.viertel = 0;
      this.schritt = s.tempo ?? 1;
      this.zeit = this.scape.now + 0.06 + (s.warte ?? 0);
      this.letztes = s.einmal ? this.beats : Infinity;
      this.hält = false;
    }
    this.will = s;
    this.eile = s.tempo ?? 1;
    if (this.stimme) this.stimme.gain = this.pegel;
  }
  private get pegel(): number {
    return this.will!.stück.gain * (this.will!.laut ?? 1);
  }
  /** Viertel je Sekunde */
  private get rate(): number {
    return (this.will!.stück.tempo * this.schritt) / 60;
  }
  /** Mitten im Ton ist es still. `tc`: 0,015 bricht ab, ein größerer Wert hält sanft die Luft an. */
  halte(tc = 0.015): void {
    if (!this.will || this.hält) return;
    this.hält = true;
    // Vorausbestelltes ist noch nicht erklungen.
    this.viertel = Math.max(0, this.viertel - Math.max(0, this.zeit - this.scape.now) * this.rate);
    this.schweige(tc);
    // Der angefangene Ton beginnt nachher noch einmal.
    const jetzt = this.viertel;
    this.runde = Math.floor(jetzt / this.beats);
    const da = jetzt - this.runde * this.beats, ab = this.notes.findLast((n) => n.at <= da + 1e-6)?.at ?? 0;
    this.viertel = this.runde * this.beats + ab;
    this.i = this.notes.findIndex((n) => n.at >= ab - 1e-6);
  }
  weiter(warte = 0): void {
    if (!this.hält) return;
    this.hält = false;
    this.zeit = this.scape.now + 0.03 + warte;
  }
  /** Nur noch die letzten `viertel`, und selbst da fehlt der allerletzte Ton. */
  laufAus(viertel: number): void {
    if (!this.will) return;
    this.halte(0.3);
    const ab = this.beats - viertel;
    this.runde = 0;
    this.viertel = ab;
    this.i = this.notes.findIndex((n) => n.at >= ab - 1e-6);
    this.letztes = Math.max(...this.notes.map((n) => n.at));
  }
  aus(tc = 0.25): void {
    this.schweige(tc);
    this.will = null;
  }
  private schweige(tc: number): void {
    if (this.stimme) this.scape.close(this.stimme, tc);
    this.stimme = null;
  }

  tick(): void {
    const { will, scape } = this, { now, kit } = scape, dt = Math.min(0.2, now - this.zuvor);
    this.zuvor = now;
    if (!will || this.hält) return;
    // Alle anstoßen, nicht beim ersten Fehlenden aufhören. Fehlt etwas, setzt es später ein, aber vollständig.
    if (instrumente(will.stück).map((n) => kit.bank.take(n)).includes(null)) return;
    this.schritt += (this.eile - this.schritt) * (1 - Math.exp(-dt / TRÄGE));
    const until = now + AHEAD;
    if (this.zeit > until) return;
    this.zeit = Math.max(this.zeit, now + 0.01);
    this.stimme ??= scape.roomVoice(this.pegel, 0, 9000, 0.35, 'stube');
    const { rate } = this, ende = this.viertel + Math.max(0, until - this.zeit) * rate, { strip } = this.stimme;
    for (;;) {
      const n = this.notes[this.i], at = n ? this.runde * this.beats + n.at : Infinity;
      if (!n) {
        if ((this.runde + 1) * this.beats > ende) break;
        this.runde++;
        this.i = 0;
        continue;
      }
      if (at >= ende) break;
      this.i++;
      if (at >= this.letztes || (will.mit && !will.mit.includes(n.spur))) continue;
      const t = this.zeit + (at - this.viertel) / rate, vel = (n.at % 1 ? 0.86 : 1) * kit.rng.range(0.94, 1.04);
      for (const [take, hub, gain, kurz] of n.klang)
        strip.tone(take, n.midi + hub, Math.max(now + 0.005, t + kit.rng.range(-0.004, 0.006)), gain * vel, kurz < 1 ? (n.dur * kurz) / rate : Infinity, GEBLASEN.has(take) ? 0.03 : 0.004, 0.12);
    }
    this.viertel = ende;
    this.zeit = Math.max(this.zeit, until);
  }
}
