import type { World } from '../../sim/world.ts';
import { Loop, Reel } from '../kit.ts';
import { sound } from '../music.ts';
import { PIECES, arrange, type Event } from '../scores.ts';
import type { Scape, Voice } from '../scape.ts';
import type { TakeName } from '../takes.ts';

/** `an`: Es geht los, der Antrieb läuft. Ohne ihn rollt die Platte aus und wird dabei tiefer und langsamer. */
export type Lauf = { readonly laut: number; readonly an: (w: World) => boolean };

/**
 * Eine Aufnahme, die über Schnitte hinweg weiterläuft. Der Dirigent (music.ts) sucht selbst aus, was wann spielt, und macht lange Pausen;
 * hier bestimmt das allein die Einstellung. Sie klingt überall gleich nah, denn die Kamera springt vom Karussell zur Tischkante.
 */
export class Platte {
  /** 0 steht … 1 volle Fahrt */
  schwung = 0;
  private readonly scape: Scape;
  private readonly take: TakeName;
  /** Rollt sie aus, oder singen Menschen, die einfach aufhören? */
  private readonly schwer: boolean;
  private lauf: Lauf | null = null;
  private stimme: Voice | null = null;
  private reel: Reel | null = null;
  private zuletzt = 0;

  constructor(scape: Scape, take: TakeName, schwer: boolean) {
    this.scape = scape;
    this.take = take;
    this.schwer = schwer;
  }
  stelle(lauf: Lauf | null): void {
    this.lauf = lauf;
    if (!lauf) return this.aus(0.4);
    if (this.stimme) this.stimme.gain = lauf.laut;
  }
  /** Ein Schreck: Sie verschluckt sich und fängt sich wieder. */
  stocke(): void {
    this.schwung *= 0.35;
  }
  private aus(tc: number): void {
    if (this.stimme) this.scape.close(this.stimme, tc);
    this.stimme = this.reel = null;
    this.schwung = 0;
  }
  tick(w: World, now: number): void {
    const dt = Math.min(0.25, now - this.zuletzt), l = this.lauf;
    this.zuletzt = now;
    if (!l) return;
    // Wer singt, singt weiter, bis das Bild wechselt. Nur ein Antrieb kann ausgehen.
    const ziel = l.an(w) || (!this.schwer && this.reel) ? 1 : 0;
    if (!this.reel) {
      const b = ziel ? this.scape.kit.bank.take(this.take) : null;
      if (!b) return;
      this.schwung = this.schwer ? 0 : 1;
      // Singende blenden sich ein; das Schwungrad läuft hörbar an.
      this.stimme = this.scape.roomVoice(this.schwer ? l.laut : 0, 0, 8000, 0.5, 'stube');
      this.stimme.gain = l.laut;
      this.reel = new Reel(this.stimme.strip, b[0]!, now + 0.03, this.schwung);
    }
    if (this.schwer) this.schwung += (ziel - this.schwung) * Math.min(1, dt * (ziel < this.schwung ? 0.75 : 1.6));
    this.reel.turn(now, dt, this.schwung);
    if (this.reel.at >= this.reel.length || (!ziel && this.schwung < 0.03)) this.aus(0.3);
  }
}

/** Die Katze, wenn sie zufrieden ist. Ohne ihre Schläge und ihr Miau, die auf dem Tisch dazugehören: Im Film gibt es dafür keine Lücke. */
export class Schnurren {
  private readonly scape: Scape;
  private laut = 0;
  private stimme: Voice | null = null;
  private loop: Loop | null = null;
  constructor(scape: Scape) {
    this.scape = scape;
  }
  stelle(laut: number): void {
    this.laut = laut;
    if (laut || !this.stimme) return;
    this.scape.close(this.stimme, 0.5);
    this.stimme = this.loop = null;
  }
  tick(w: World, now: number): void {
    if (!this.laut) return;
    this.stimme ??= this.scape.roomVoice(1, 0, 3200, 0.25, 'raum');
    this.loop ??= new Loop(this.stimme.strip, 'schnurren');
    // Ein und aus, langsam wie im Schlaf; es schwillt an, statt plötzlich da zu sein.
    this.loop.set(now, this.laut * (0.72 + 0.28 * Math.sin(w.time * 1.75)), 0.8, 0.7);
  }
}

export const LIED_KLÄNGE: readonly TakeName[] = ['klangstab', 'harfe'];
/** Das Schlaflied: eine Strophe, ganz ruhig, danach Stille. */
export class Nachtlied {
  private readonly scape: Scape;
  private stimme: Voice | null = null;
  private notes: readonly Event[] = [];
  private i = 0;
  private start = 0;
  private rate = 1;
  constructor(scape: Scape) {
    this.scape = scape;
  }
  get spielt(): boolean {
    return this.stimme !== null;
  }
  spiele(warte: number): void {
    const p = PIECES.find((q) => q.id === 'nachtwache')!;
    this.aus(0.2);
    this.notes = arrange(p, 0.8, 0).events;
    this.i = 0;
    this.rate = p.bpm / 60;
    this.start = this.scape.now + warte;
    this.stimme = this.scape.roomVoice(0.26, 0, 6500, 0.6, 'stube');
  }
  aus(tc: number): void {
    if (this.stimme) this.scape.close(this.stimme, tc);
    this.stimme = null;
  }
  tick(now: number, until: number): void {
    const v = this.stimme, { bank } = this.scape.kit;
    if (!v) return;
    // Alle anstoßen, nicht beim ersten Fehlenden aufhören
    if (!this.i && LIED_KLÄNGE.map((n) => bank.take(n)).includes(null)) {
      this.start = Math.max(this.start, now + 0.1);
      return;
    }
    for (let e = this.notes[this.i]; e; e = this.notes[++this.i]) {
      const t = this.start + e.at / this.rate;
      if (t > until) return;
      sound(v.strip, 'stabspiel', e.part, e.midi, Math.max(now + 0.005, t), e.dur / this.rate, e.vel);
    }
    v.once = true;
    this.stimme = null;
  }
}
