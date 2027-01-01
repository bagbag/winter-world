import type { Quality, Store } from '../contract.ts';
import { sparsam, STUFEN } from '../stufen.ts';

/** Zäh ist ein Bild unter 27 je Sekunde, ruhig eines über 28, flott eines über 50. Ruhige 30 sind das Ziel und reichen deshalb für einen Versuch nach oben. */
const SLOW = 1 / 27, CALM = 1 / 28, QUICK = 1 / 50;
/** So viele Bilder zählen, bevor die Stufe fällt. */
const WINDOW = 150;
/** Klar unter 20 Bildern je Sekunde: Dann wartet niemand auf `WINDOW` Bilder, sondern nur `HASTE` Sekunden. Jedes flüssigere Bild nimmt `RELIEF` davon weg. */
const CRAWL = 1 / 18, HASTE = 3.5, RELIEF = 0.1;
/** Nach einem Wechsel zählen die ersten `SETTLE` Bilder nicht, dann reichen `SAMPLE` Bilder oder `SECONDS` Sekunden für ein Urteil. */
const SETTLE = 2, SAMPLE = 60, SECONDS = 2, LEAST = 10;
/** Um so viel flüssiger muss eine tiefere Stufe sein, damit sie bleibt. */
const GAIN = 1.15;
/** So lange wartet der Weg zurück auf einen unauffälligen Augenblick. Im Film kommt sonst lange keiner. */
const RETURN = 10;
/** Sekunden ruhiger Bilder bis zum ersten Versuch nach oben. Scheitert er, verdoppelt sich die Wartezeit bis `PATIENCE`. */
const WAIT = 20, PATIENCE = 640;
/** So lange wartet ein fälliger Versuch auf Schnitt oder ruhende Kamera. In der Tour kommt keins von beiden, dann geht der kleine Ruck vor. */
const OVERDUE = 15;
/** Fällt die Stufe nach einem Versuch dieses Besuchs wieder, liegt es wohl an der Gegend. Damit sie nicht pendelt, wartet der nächste so viel länger. */
const SWING = 8;
/** Ab dieser Dauer ist ein Bild eine Pause, etwa aus dem Hintergrund. */
const PAUSE = 0.5;
/** So lange gilt das Gemerkte, dann beginnt die Automatik von vorn: So heilt jede Fehleinschätzung von selbst. */
const VALID = 3 * 86400_000;
const KEY = 'tischrand.stufe';

/** `seit`: Wann der Eintrag entstand, in ms. Spätere Änderungen verlängern ihn nicht. */
type Merk = { readonly stufe: Quality; readonly warten: number; readonly seit: number };
function lies(speicher: Store | undefined): Merk | null {
  try {
    const m = JSON.parse(speicher?.getItem(KEY) ?? 'null') as Partial<Merk> | null;
    if (!m || !STUFEN.includes(m.stufe!) || !Number.isFinite(m.warten) || !Number.isFinite(m.seit)) return null;
    const alter = Date.now() - m.seit!;
    return alter >= 0 && alter < VALID ? { stufe: m.stufe!, warten: Math.min(PATIENCE, Math.max(WAIT, m.warten!)), seit: m.seit! } : null;
  } catch {
    return null;
  }
}
/** Mittlere Dauer ohne das langsamste Zehntel: Einzelne Ruckler zählen nicht, eine Mischung aus schnellen und langsamen Bildern schon. */
const mass = (a: readonly number[]): number => {
  const b = [...a].sort((x, y) => x - y).slice(0, Math.ceil(a.length * 0.9));
  return b.reduce((s, x) => s + x, 0) / (b.length || 1);
};

/**
 * Automatische Detailstufe. Nach anhaltend zähen Bildern geht es hinunter und bleibt dort nur, wenn es wirklich flüssiger wurde: Sonst lag es nicht an dem,
 * was wegfiel. Nach langer ruhiger Fahrt geht es versuchsweise wieder hinauf. Das Ergebnis bleibt einige Tage auf dem Gerät.
 */
export class Stufe {
  level: Quality;
  private readonly best: Quality;
  private readonly speicher: Store | undefined;
  /** Die Bilder, über die als Nächstes geurteilt wird */
  private bilder: number[] = [];
  private skip = 0;
  private sekunden = 0;
  /** Sekunden mit ruhigen Bildern am Stück; einzelne Ausreißer kosten Zeit, setzen aber nicht zurück */
  private good = 0;
  /** Sekunden mit sehr zähen Bildern, siehe `CRAWL` */
  private crawl = 0;
  private wait = WAIT;
  /** In diesem Besuch ging es schon versuchsweise hinauf. */
  private tried = false;
  /** Dieser Besuch hat schon gezeigt, dass es oben eng wird. Dann genügen ruhige Bilder nicht mehr für einen Versuch, es braucht flotte. */
  private tight = false;
  /** Tiefer wurde es nicht flüssiger. Gilt nur für diesen Besuch: Ein paar zähe Sekunden beim Laden hielten ein schwaches Gerät sonst tagelang oben. */
  private fest = false;
  /** Nach Bildverlusten wird nichts gemerkt, sonst bliebe die gesenkte Stufe tagelang. */
  private readonly gesenkt: boolean;
  private seit: number | null = null;
  /** Gerade einen Schritt hinunter: woher, und wie lange dort ein Bild dauerte */
  private vorher: { readonly stufe: Quality; readonly zeit: number } | null = null;
  /** Gerade versuchsweise oben */
  private versuch = false;
  /** Der Weg zurück steht noch aus, siehe `RETURN`. */
  private heim: Quality | null = null;

  /** `limit` ist, was das Gerät höchstens bekommt, `sparsamer` die Stufen Abzug nach Bildverlusten. Beim Bauen wird nichts gemerkt. */
  constructor(limit: Quality, speicher?: Store, sparsamer = 0) {
    this.speicher = speicher;
    this.gesenkt = sparsamer > 0;
    this.best = sparsam(limit, sparsamer);
    const m = lies(speicher);
    this.level = m ? sparsam(STUFEN[Math.min(STUFEN.indexOf(limit), STUFEN.indexOf(m.stufe))]!, sparsamer) : this.best;
    if (m) [this.wait, this.seit] = [m.warten, m.seit];
  }
  /** Neu beginnen und das Gemerkte vergessen, etwa wenn jemand die Automatik wieder wählt */
  reset(): Quality {
    this.wait = WAIT;
    this.tried = this.tight = this.fest = this.versuch = false;
    this.seit = this.vorher = this.heim = null;
    this.turn(this.best);
    this.speicher?.setItem(KEY, 'null');
    return this.level;
  }
  /** Nach jedem Bild. `raw` ist seine Dauer, `still` heißt: Ein Wechsel fiele jetzt nicht auf. true, wenn sich die Stufe geändert hat. */
  frame(raw: number, still: boolean): boolean {
    if (raw >= PAUSE) return false;
    if (this.heim) {
      this.sekunden += raw;
      return (still || this.sekunden >= RETURN) && this.turn(this.heim);
    }
    if (this.skip && this.skip--) return false;
    this.bilder.push(raw);
    this.sekunden += raw;
    this.good = raw < (this.tight ? QUICK : CALM) ? this.good + raw : Math.max(0, this.good - 1);
    this.crawl = raw > CRAWL ? this.crawl + raw : Math.max(0, this.crawl - RELIEF);
    const n = this.bilder.length, prüft = this.versuch || this.vorher !== null, kriecht = this.crawl >= HASTE;
    if (prüft ? n < SAMPLE && (n < LEAST || this.sekunden < SECONDS) : n < WINDOW && !kriecht) return !prüft && this.klettere(still);
    const zeit = mass(kriecht ? this.bilder.filter((d) => d > CRAWL) : this.bilder);
    // Verglichen wird mit dem, was zuletzt war: Flotte Bilder aus einer ruhigen Gegend ließen einen hilfreichen Schritt nutzlos aussehen.
    const zuletzt = kriecht ? zeit : mass(this.bilder.slice(-SAMPLE));
    this.bilder = [];
    if (this.versuch) {
      this.versuch = false;
      if (zeit > SLOW) {
        this.tight = true;
        this.wait = Math.min(PATIENCE, this.wait * 2);
        this.turn(sparsam(this.level, 1));
        this.merke();
        return true;
      }
      this.fest = false;
      this.merke();
    } else if (this.vorher) {
      const { stufe, zeit: alt } = this.vorher;
      this.vorher = null;
      if (zeit * GAIN > alt) {
        this.fest = true;
        this.merke(stufe);
        if (still) return this.turn(stufe);
        [this.heim, this.sekunden] = [stufe, 0];
        return false;
      }
      this.merke();
      if (zeit > SLOW && this.level !== 'niedrig') return this.sinke(zeit);
    } else if (zeit > SLOW && zuletzt > SLOW && !this.fest && this.level !== 'niedrig') {
      if (this.tried) this.wait = Math.min(PATIENCE, this.wait * SWING);
      return this.sinke(zuletzt);
    }
    return false;
  }
  private sinke(zeit: number): boolean {
    this.vorher = { stufe: this.level, zeit };
    this.tight = true;
    this.turn(sparsam(this.level, 1));
    // Kriecht es, wird schon jetzt gemerkt: Das Vorbereiten dauert dann so lange, dass mancher vorher geht.
    if (zeit > CRAWL) this.merke();
    return true;
  }
  private klettere(still: boolean): boolean {
    if (this.level === this.best || this.good < this.wait + (still ? 0 : OVERDUE)) return false;
    this.tried = this.versuch = true;
    // Bis der Versuch sich bewährt, gilt er als gescheitert: Wer mittendrin geht, beginnt nicht wieder mit ihm.
    this.merke(this.level, Math.min(PATIENCE, this.wait * 2));
    return this.turn(STUFEN[STUFEN.indexOf(this.level) + 1]!);
  }
  private merke(stufe = this.level, warten = this.wait): void {
    if (this.gesenkt) return;
    this.seit ??= Date.now();
    this.speicher?.setItem(KEY, JSON.stringify({ stufe, warten, seit: this.seit } satisfies Merk));
  }
  /** Immer true: Die Stufe ist eine andere. */
  private turn(to: Quality): true {
    this.level = to;
    this.heim = null;
    this.bilder = [];
    this.sekunden = this.good = this.crawl = 0;
    this.skip = SETTLE;
    return true;
  }
}
