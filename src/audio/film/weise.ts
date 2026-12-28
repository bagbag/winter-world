import type { Scape, Voice } from '../scape.ts';
import { parseChords, parseNotes } from '../scores.ts';
import type { TakeName } from '../takes.ts';

/**
 * Herrn Eiligs Melodie. Eigene Weise für diese Welt, sechs Achtel im Takt: „Herr Ei-lig, Herr Ei-lig …“ läuft von selbst.
 *
 * Ihr Witz: Sie kommt nie an. Jede Fassung bleibt vor dem Grundton hängen, wie er vor dem Zug. Erst wenn er den Zug
 * erwischt, folgt `schluss`. Deshalb steht sie nicht im Notenheft (scores.ts): Dort würde sie jeder Musikort zufällig
 * und bis zum Ende spielen.
 *
 * Schläge zählen in Vierteln, ein Schritt sind drei Achtel. Jeder Teil beginnt mit seinem Auftakt und lässt am Ende
 * genau den Platz für den nächsten.
 */
const B = "c'8 | f'4 f'8 g'4 g'8 | a'4. c''4 c''8 | bes'8 a' g' a' g' e'", BC = 'C7:.5 F:1.5 C7:1.5 F:1.5 F7:1.5 Gm:1.5 C7:1.5';
export const TEILE = {
  frage: { melody: "c'8 | f'4 f'8 g'4 g'8 | a'4. f'4 c'8 | f'4 f'8 g'4 a'8 | g'4. r4", chords: 'C7:.5 F:1.5 C7:1.5 F:1.5 Dm:1.5 Bb:1.5 F:1.5 C7:2.5' },
  /** Steigt höher, purzelt herunter und fragt noch einmal nach. */
  offen: { melody: `${B} | g'4. r4`, chords: `${BC} C7:2.5` },
  /** Dasselbe, und dann endlich der Ton, der immer gefehlt hat */
  schluss: { melody: `${B} | f'2.`, chords: `${BC} F:3` },
} as const;
export type Teil = keyof typeof TEILE;
/** Länge eines Schritts und des Auftakts in Vierteln */
export const SCHRITT = 1.5, AUFTAKT = 0.5;

/** `hub`: um so viele Halbtöne höher. `kurz`: Anteil der Notenlänge; ab 1 klingt der Ton von selbst aus. */
type Ton = readonly [take: TakeName, hub: number, gain: number, kurz: number];
type Satz = {
  /** Schritte je Minute */
  readonly tempo: number;
  readonly gain: number;
  readonly melodie: readonly Ton[];
  readonly bass: Ton | null;
  readonly nachschlag: Ton | null;
  /** Zweite Stimme unter der Melodie */
  readonly zweite: Ton | null;
  /** Er handelt mit Taschenuhren: Eine tickt immer mit. */
  readonly tick: number;
};
const FASSUNG = {
  gemütlich: { tempo: 78, gain: 0.8, melodie: [['flöte', 12, 0.3, 0.82]], bass: ['harfe', 0, 0.26, 1], nachschlag: ['harfe', 0, 0.13, 1], zweite: null, tick: 0.16 },
  /** Diesmal klappt es bestimmt: dieselbe Gangart, nur mit zweiter Stimme. */
  zufrieden: { tempo: 74, gain: 0.8, melodie: [['flöte', 12, 0.3, 0.9]], bass: ['harfe', 0, 0.26, 1], nachschlag: ['harfe', 0, 0.13, 1], zweite: ['psalter', 12, 0.14, 1], tick: 0.16 },
  eilig: { tempo: 124, gain: 0.72, melodie: [['flöte', 12, 0.24, 0.5], ['klangstab', 12, 0.24, 0.9]], bass: ['harfe', 0, 0.26, 1], nachschlag: ['psalter', 12, 0.11, 0.5], zweite: null, tick: 0.2 },
  eiliger: { tempo: 134, gain: 0.72, melodie: [['flöte', 12, 0.24, 0.5], ['klangstab', 12, 0.24, 0.9]], bass: ['harfe', 0, 0.26, 1], nachschlag: ['psalter', 12, 0.11, 0.5], zweite: null, tick: 0.2 },
  /** Im Dunkeln: wie auf Zehenspitzen, aber in Dur */
  dunkel: { tempo: 96, gain: 0.62, melodie: [['klangstab', 12, 0.2, 0.98], ['harfe', 0, 0.24, 0.98]], bass: null, nachschlag: null, zweite: null, tick: 0.08 },
  /** Geschafft: alle, die ein Instrument haben */
  ganz: { tempo: 104, gain: 1.15, melodie: [['trompete', 0, 0.2, 0.86], ['flöte', 12, 0.2, 0.86], ['klangstab', 12, 0.14, 0.9]], bass: ['tuba', 0, 0.26, 0.7], nachschlag: ['waldhorn', 0, 0.09, 0.6], zweite: ['trompete', 0, 0.09, 0.86], tick: 0.1 },
  /** Dasselbe hinterher, breit und zufrieden */
  satt: { tempo: 84, gain: 1, melodie: [['trompete', 0, 0.15, 0.96], ['flöte', 12, 0.13, 0.96]], bass: ['tuba', 0, 0.22, 0.85], nachschlag: ['harfe', 0, 0.24, 1], zweite: ['psalter', 12, 0.1, 1], tick: 0.1 },
} as const satisfies Record<string, Satz>;
export type Fassung = keyof typeof FASSUNG;
export const FASSUNGEN: Readonly<Record<Fassung, Satz>> = FASSUNG;
/** Alles, was die Fassung zum Klingen braucht */
export function instrumente(f: Fassung): TakeName[] {
  const s = FASSUNGEN[f];
  return [...new Set<TakeName>([...s.melodie, s.bass, s.nachschlag, s.zweite].flatMap((t) => (t ? [t[0]] : [])).concat('uhr'))];
}

/** Was das Erkennungszeichen braucht */
export const ZEICHEN_KLÄNGE: readonly TakeName[] = ['klangstab', 'harfe'];

type Note = { readonly at: number; readonly dur: number; readonly midi: number; readonly ton: Ton; readonly vel: number };
const tief = (pc: number) => 41 + ((pc - 41 + 120) % 12), mitte = (pc: number) => 53 + ((pc - 53 + 120) % 12);
/** Setzt einen Teil für eine Fassung aus. `ziel` ist die Länge des Schlusstons, sonst 0. */
export function setze(teil: Teil, f: Fassung): { notes: Note[]; beats: number; ziel: number } {
  const s = FASSUNGEN[f], { melody, chords } = TEILE[teil], mel = parseNotes(melody), harm = parseChords(chords).chords, ziel = teil === 'schluss' ? 3 : 0, notes: Note[] = [];
  const akkord = (t: number) => harm.findLast((c) => c.at <= t + 1e-6)!, ende = mel.beats - ziel;
  for (const n of mel.notes) {
    const schwer = Math.abs(((n.at - AUFTAKT) / SCHRITT) % 1) < 1e-6, vel = (schwer ? 1 : 0.82) * (n.midi > 70 ? 1.08 : 1);
    for (const ton of s.melodie) notes.push({ ...n, midi: n.midi + ton[1], ton, vel });
    if (!s.zweite || n.dur < 0.75) continue;
    for (let m = n.midi - 3; m > n.midi - 10; m--) if (akkord(n.at).tones.includes(m % 12)) {
      notes.push({ ...n, midi: m + s.zweite[1], ton: s.zweite, vel });
      break;
    }
  }
  // Tick und Tack: Grundton und Quinte, dazwischen auf dem dritten Achtel ein Nachschlag
  for (let t = AUFTAKT, i = 0; t < ende - 1e-6; t += SCHRITT, i++) {
    const c = akkord(t);
    if (s.bass) notes.push({ at: t, dur: 1, midi: tief(i % 2 ? c.tones[2]! : c.root) + s.bass[1], ton: s.bass, vel: i % 2 ? 0.8 : 1 });
    if (s.nachschlag && t + 1 < ende) for (const k of c.tones.slice(1, 3)) notes.push({ at: t + 1, dur: 0.5, midi: mitte(k) + s.nachschlag[1], ton: s.nachschlag, vel: 0.8 });
  }
  if (ziel) {
    const c = harm.at(-1)!, n = s.nachschlag;
    if (s.bass) notes.push({ at: ende, dur: 2.4, midi: tief(c.root) + s.bass[1], ton: s.bass, vel: 1.1 });
    if (n) c.tones.forEach((k, j) => notes.push({ at: ende + 0.03 * j, dur: 2.4, midi: mitte(k) + n[1], ton: n, vel: 1 }));
  }
  return { notes: notes.sort((a, b) => a.at - b.at), beats: mel.beats, ziel };
}
/** Setzen weich ein; alles Angeschlagene und Gezupfte braucht seinen Anschlag. */
const GEBLASEN: ReadonlySet<TakeName> = new Set(['flöte', 'trompete', 'waldhorn', 'tuba']);
/** Viertel im Schluss, ab dem es breiter wird, und wie sehr */
const BREIT = 8, BREITE = 0.78;

/** Spielt die Weise, solange die Einstellung sie will. Der Einsatz kommt von Ereignissen, der Takt von ihr. */
export class Weise {
  /** Was gerade klingt */
  jetzt: { readonly fassung: Fassung; readonly teil: Teil } | null = null;
  private readonly scape: Scape;
  private stimme: Voice | null = null;
  /** Bestellt oder schon am Klingen */
  private fassung: Fassung | null = null;
  private folge: Teil = 'frage';
  private notes: readonly Note[] = [];
  private i = 0;
  private schritte = 0;
  private beats = 0;
  private ziel = 0;
  /** Beginn des laufenden Teils; vor dem ersten der früheste Einsatz */
  private start = 0;
  private anteil = 1;

  constructor(scape: Scape) {
    this.scape = scape;
  }
  /** Viertel je Sekunde */
  private rate(f: Fassung): number {
    return (FASSUNGEN[f].tempo * SCHRITT) / 60;
  }
  /** Sekunden ab Beginn des laufenden Teils */
  private zeit(at: number): number {
    const r = this.rate(this.fassung!);
    return this.ziel && at > BREIT ? BREIT / r + (at - BREIT) / (r * BREITE) : at / r;
  }
  /** Beginnt oder wechselt die Fassung. Läuft dieselbe schon, spielt sie ungestört weiter. */
  spiele(f: Fassung, warte = 0): void {
    if (f === this.fassung && this.folge !== 'schluss') return;
    this.aus(0.12);
    this.bestelle(f, 'frage', this.scape.now + 0.06 + warte);
  }
  /** Er hat ihn! Vom nächsten Schritt an bis zum Grundton, danach Ruhe. */
  schliesse(f: Fassung): void {
    const auftakt = AUFTAKT / this.rate(f), frühestens = this.scape.now + 0.06;
    let start = frühestens;
    if (this.jetzt) {
      const r = this.rate(this.fassung!), schritt = SCHRITT / r, eins = this.start + AUFTAKT / r;
      // Der neue Auftakt fällt noch in den laufenden Schritt.
      start = eins + Math.ceil((frühestens + auftakt - eins) / schritt) * schritt - auftakt;
    }
    this.aus(0.05, start - frühestens);
    this.bestelle(f, 'schluss', start);
  }
  /** Mit sehr kurzem `tc` bricht sie mitten im Ton ab. */
  aus(tc = 0.25, später = 0): void {
    if (this.stimme) this.scape.close(this.stimme, tc, später);
    this.stimme = this.jetzt = this.fassung = null;
  }
  private bestelle(f: Fassung, teil: Teil, start: number): void {
    this.fassung = f;
    this.folge = teil;
    this.start = start;
  }
  /** 0…1, wenn anderes wichtiger ist */
  set lautstärke(x: number) {
    this.anteil = x;
    if (this.stimme) this.stimme.gain = FASSUNGEN[this.fassung!].gain * x;
  }

  /** Erkennungszeichen: der Sprung nach oben, mit dem die Weise beginnt. Die Bahnhofsdurchsage fällt, dies hier steigt. */
  zeichen(warte = 0): void {
    const s = this.scape, v = s.roomVoice(0.6, 0, 9000, 0.5, 'stube'), t = s.now + 0.06 + warte;
    for (const [midi, at] of [[72, 0], [77, 0.3]] as const) {
      v.strip.tone('klangstab', midi, t + at, 0.3);
      v.strip.tone('harfe', midi - 12, t + at, 0.3);
    }
    v.once = true;
  }

  tick(now: number, until: number): void {
    if (!this.fassung) return;
    const { kit } = this.scape, { bank, rng } = kit;
    if (!this.jetzt) {
      // Alle anstoßen, nicht beim ersten Fehlenden aufhören. Fehlt etwas, setzt sie später ein, aber vollständig.
      if (instrumente(this.fassung).map((n) => bank.take(n)).includes(null)) return;
      // Sonst wäre der Zug auf dem Weg zum ersten Ton schon verklungen
      if (this.start > until) return;
      this.start = Math.max(this.start, now + 0.02);
      this.stimme = this.scape.roomVoice(FASSUNGEN[this.fassung].gain * this.anteil, 0, 9000, 0.35, 'stube');
      this.lade(this.fassung, this.folge);
    }
    for (;;) {
      const { fassung, teil } = this.jetzt!, strip = this.stimme!.strip;
      for (let n = this.notes[this.i]; n; n = this.notes[++this.i]) {
        const t = this.start + this.zeit(n.at);
        if (t > until) break;
        const [take, , gain, kurz] = n.ton, dur = kurz < 1 ? this.zeit(n.at + n.dur * kurz) - this.zeit(n.at) : Infinity;
        strip.tone(take, n.midi, Math.max(now + 0.005, t + rng.range(-0.006, 0.008)), gain * n.vel * rng.range(0.94, 1.04), dur, GEBLASEN.has(take) ? 0.022 : 0.004, 0.12);
      }
      for (let at = AUFTAKT + this.schritte * SCHRITT; at < this.beats - this.ziel; at = AUFTAKT + ++this.schritte * SCHRITT) {
        const t = this.start + this.zeit(at);
        if (t > until) break;
        strip.play(bank.take('uhr')![this.schritte % 2]!, Math.max(now + 0.005, t), FASSUNGEN[fassung].tick, 1.25);
      }
      const ende = this.start + this.zeit(this.beats);
      if (ende > until) return;
      if (teil === 'schluss') {
        this.stimme!.once = true;
        this.stimme = this.jetzt = this.fassung = null;
        return;
      }
      this.start = ende;
      this.lade(fassung, teil === 'frage' ? 'offen' : 'frage');
    }
  }
  private lade(fassung: Fassung, teil: Teil): void {
    const { notes, beats, ziel } = setze(teil, fassung);
    this.notes = notes;
    this.beats = beats;
    this.ziel = ziel;
    this.i = this.schritte = 0;
    this.jetzt = { fassung, teil };
  }
}
