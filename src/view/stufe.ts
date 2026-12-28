import type { Quality } from './engine.ts';

const ORDER: readonly Quality[] = ['niedrig', 'mittel', 'hoch'];
/** Zäh ist ein Bild unter 38 je Sekunde, flott eines über 50. */
const SLOW = 1 / 38, QUICK = 1 / 50;
/** So viele Bilder zählen, bevor die Stufe fällt. Gleich nach einem Versuch genügt weniger, damit er nicht lange stört. */
const WINDOW = 150, TRIAL = 60;
/** Sekunden flotter Bilder bis zum ersten Versuch nach oben. Fällt die Stufe danach wieder, verdoppelt sich die Wartezeit bis `PATIENCE`. */
const WAIT = 20, PATIENCE = 640;

/**
 * Automatische Detailstufe. Nach anhaltend zähen Bildern geht es hinunter, nach langer flotter Fahrt versuchsweise wieder hinauf:
 * Sonst bestrafte ein Ruckler beim Laden den ganzen Besuch. Ob oben Platz ist, zeigt nur der Versuch, denn der Bildschirm deckelt die Bildrate.
 */
export class Stufe {
  level: Quality;
  private readonly best: Quality;
  private frames = 0;
  private slow = 0;
  private window = WINDOW;
  private wait = WAIT;
  /** Sekunden mit flotten Bildern am Stück; einzelne Ausreißer kosten Zeit, setzen aber nicht zurück */
  private good = 0;
  private tried = false;

  constructor(best: Quality) {
    this.level = this.best = best;
  }
  /** Neu beginnen, etwa wenn jemand die Automatik wieder wählt */
  reset(): Quality {
    this.wait = WAIT;
    this.tried = false;
    this.turn(this.best);
    return this.level;
  }
  /** Nach jedem Bild. `raw` ist seine Dauer, `still` heißt: Ein Wechsel fiele jetzt nicht auf. true, wenn sich die Stufe geändert hat. */
  frame(raw: number, still: boolean): boolean {
    // Pausen im Hintergrund sagen nichts über das Tempo.
    if (raw >= 0.5) return false;
    this.frames++;
    if (raw > SLOW) this.slow++;
    this.good = raw < QUICK ? this.good + raw : Math.max(0, this.good - 1);
    if (this.frames >= this.window) {
      const bad = this.slow > this.frames / 2;
      this.frames = this.slow = 0;
      this.window = WINDOW;
      if (bad && this.level !== 'niedrig') {
        if (this.tried) this.wait = Math.min(PATIENCE, this.wait * 2);
        return this.turn(ORDER[ORDER.indexOf(this.level) - 1]!);
      }
    }
    if (!still || this.level === this.best || this.good < this.wait) return false;
    this.tried = true;
    this.turn(ORDER[ORDER.indexOf(this.level) + 1]!);
    this.window = TRIAL;
    return true;
  }
  private turn(to: Quality): boolean {
    const other = to !== this.level;
    this.level = to;
    this.frames = this.slow = this.good = 0;
    this.window = WINDOW;
    return other;
  }
}
