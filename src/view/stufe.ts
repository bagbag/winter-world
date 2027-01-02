import type { Own, Quality, Store } from '../contract.ts';
import { gleich, sparsam, STUFEN } from '../stufen.ts';

/**
 * Ziel sind ruhige 30 Bilder je Sekunde. Erst unter 27 geht es hinunter, dann aber bis ans Ziel, und nur was es oben hält, bleibt oben: Sonst endete die Suche auf der
 * ersten Sprosse, die gerade noch geht. Ab 28 lohnt ein Versuch nach oben. `GOAL` lässt einem Bildschirm mit 30 Bildern je Sekunde etwas Luft.
 */
const SLOW = 1 / 27, CALM = 1 / 28, GOAL = 1 / 29.5;
/** So viele Bilder zählen, bevor es hinuntergeht. */
const WINDOW = 150;
/** Klar unter 20 Bildern je Sekunde: Dann wartet niemand auf `WINDOW` Bilder, sondern nur `HASTE` Sekunden. Jedes flüssigere Bild nimmt `RELIEF` davon weg. */
const CRAWL = 1 / 18, HASTE = 3.5, RELIEF = 0.1;
/** Nach einem Wechsel zählen die ersten `SETTLE` Bilder nicht, denn die Grafikkarte hinkt so weit hinterher. Dann reichen `SAMPLE` Bilder oder `SECONDS` Sekunden für ein Urteil. */
const SETTLE = 4, SAMPLE = 60, SECONDS = 2, LEAST = 10;
/** Bleibt es nach einem Schritt hinunter zäh, muss es wenigstens um so viel flüssiger sein. */
const GAIN = 1.08;
/** Füllt das Rechnen mehr als diesen Anteil der Bilddauer, fehlt wohl nicht die Grafik. Dann gibt es nur eine kurze Probe mit weniger Bildpunkten, denn auch das Warten auf die Grafikkarte kann wie Rechnen aussehen. */
const BUSY = 0.7;
/** So lange wartet der Weg zurück auf einen unauffälligen Augenblick. Im Film kommt sonst lange keiner. */
const RETURN = 10;
/** Sekunden ruhiger Bilder bis zum ersten Versuch nach oben. Scheitert er, verdoppelt sich die Wartezeit bis `PATIENCE`. Gelingt er, ist `HEAD` davon schon um. */
const WAIT = 20, PATIENCE = 640, HEAD = 0.6;
/** So lange wartet ein fälliger Versuch auf Schnitt oder ruhende Kamera. In der Tour kommt keins von beiden, dann geht der kleine Ruck vor. */
const OVERDUE = 15;
/** Wird es nach einem Versuch dieses Besuchs wieder zäh, liegt es wohl an der Gegend. Damit nichts pendelt, wartet der nächste so viel länger. */
const SWING = 8;
/** Wo es in diesem Besuch schon eng war, zählen Sekunden nur ganz, wenn die Sprosse nach ihren Kosten passen müsste. Sonst so viel weniger: An einem Bildschirm mit 30 Bildern je Sekunde sieht man die Luft nicht. */
const DOUBT = 1 / 8;
/** Half nichts, gilt das so viele Sekunden, danach doppelt so lange. Wird ein Bild noch einmal `WORSE` mal so lang, ohne dass es nach Rechnen aussieht, etwa in der Hitze, gilt es nicht mehr. */
const USELESS = 300, WORSE = 1.3;
/** So viele Sekunden, in denen das Nachladen rechnet, zählen höchstens nicht. */
const LOADING = 20;
/** Ab dieser Dauer ist ein einzelnes Bild eine Pause, etwa aus dem Hintergrund. */
const PAUSE = 0.5;
/** So lange gilt das Gemerkte, dann beginnt die Automatik von vorn: So heilt jede Fehleinschätzung von selbst. */
const VALID = 3 * 86400_000;
const KEY = 'tischrand.stufe';

type Sprosse = { readonly reihe: keyof Own; readonly wert: Quality; /** nur Auflösung: Bildpunkte je CSS-Pixel */ readonly dichte?: number; /** so viel mal mehr Grafikarbeit, grob nach den Messungen am Gerät; bei der Auflösung zählen die Bildpunkte */ readonly kosten?: number; /** kostet Dreiecke und Aufrufe statt Bildpunkte, kann also auch helfen, wenn die Auflösung nichts ändert */ readonly netze?: true };
/**
 * Von unten nach oben: Schärfe zuerst, dann was Gesichter und Kleidung ausmacht, glatte Kanten und feine Schatten: das ist „Mittel“. Darüber kommt, was man kaum vermisst.
 * Ganz unten sind es 0,75 Bildpunkte je CSS-Pixel. Eine andere Auflösung braucht keinen neuen Shader, deshalb liegen dort die meisten Sprossen.
 */
const SPROSSEN: readonly Sprosse[] = [
  { reihe: 'pixel', wert: 'niedrig', dichte: 1 }, { reihe: 'pixel', wert: 'hoch', dichte: 1.25 }, { reihe: 'pixel', wert: 'hoch', dichte: 1.5 }, { reihe: 'pixel', wert: 'hoch', dichte: Infinity },
  { reihe: 'parts', wert: 'mittel', kosten: 1.2, netze: true }, { reihe: 'effects', wert: 'mittel', kosten: 1.25 }, { reihe: 'shadow', wert: 'mittel', kosten: 1.1, netze: true },
  { reihe: 'effects', wert: 'hoch', kosten: 1.5 }, { reihe: 'parts', wert: 'hoch', kosten: 1.05, netze: true }, { reihe: 'shadow', wert: 'hoch', kosten: 1.15, netze: true },
];
const GRAFIK = SPROSSEN.filter((s) => !s.netze);
const dichte = (o: Own): number => o.dichte ?? (o.pixel === 'hoch' ? Infinity : 1);
/** Welche Sprossen gelten: je Reihe alle bis zu dem, was `o` nennt */
type Stand = readonly boolean[];
const stand = (o: Own): Stand => SPROSSEN.map((s) => (s.dichte ? dichte(o) >= s.dichte : STUFEN.indexOf(o[s.reihe] as Quality) >= STUFEN.indexOf(s.wert)));
function bild(an: Stand): Own {
  let o: Own = { ...gleich('niedrig'), dichte: 0.75 };
  SPROSSEN.forEach((s, i) => an[i] && (o = { ...o, [s.reihe]: s.wert, ...(s.dichte && { dichte: s.dichte }) }));
  const { dichte: d, ...rest } = o;
  return d === dichte(rest) ? rest : o;
}
const setze = (an: Stand, i: number, v: boolean): Stand => an.map((da, j) => (j === i ? v : da));
const zahl = (an: Stand): number => an.filter(Boolean).length;

/** `seit`: Wann der Eintrag entstand, in ms. Spätere Änderungen verlängern ihn nicht. */
type Merk = { readonly own: Own; readonly warten: number; readonly seit: number };
function lies(speicher: Store | undefined): Merk | null {
  try {
    const m = JSON.parse(speicher?.getItem(KEY) ?? 'null') as (Partial<Merk> & { readonly stufe?: Quality }) | null;
    if (!m || !Number.isFinite(m.warten) || !Number.isFinite(m.seit)) return null;
    // Bis zum 2.1.2027 stand hier eine ganze Stufe. Ihre Wartezeit galt dem Sprung zur nächsten, eine Sprosse ist viel kleiner.
    const alt = STUFEN.includes(m.stufe!), own = alt ? gleich(m.stufe!) : bild(stand(m.own!)), alter = Date.now() - m.seit!;
    return alter >= 0 && alter < VALID ? { own, warten: alt ? WAIT : Math.min(PATIENCE, Math.max(WAIT, m.warten!)), seit: m.seit! } : null;
  } catch {
    return null;
  }
}
/** Mittlere Dauer ohne das langsamste Zehntel: Einzelne Ruckler zählen nicht, eine Mischung aus schnellen und langsamen Bildern schon. */
const mass = (a: readonly number[]): number => {
  const b = [...a].sort((x, y) => x - y).slice(0, Math.ceil(a.length * 0.9));
  return b.reduce((s, x) => s + x, 0) / (b.length || 1);
};

/** Mittel und Anteil zäher Bilder: Der Mittelwert allein übersähe jedes siebte Bild, das doppelt so lange steht. */
const hält = (a: readonly number[], mittel: number, zähe: number): boolean => mass(a) <= mittel && a.filter((d) => d > SLOW).length <= a.length * zähe;
const amZiel = (a: readonly number[]): boolean => hält(a, GOAL, 0.1), gehtNoch = (a: readonly number[]): boolean => hält(a, SLOW, 0.2);

/** Ein Bild: seine Dauer und die Zeit, die das Programm darin rechnete, beides in s. `still`: Ein Wechsel fiele jetzt nicht auf. `lädt`: Nahes entsteht gerade noch. */
export type Takt = { readonly raw: number; readonly js: number; readonly still: boolean; readonly lädt: boolean };

/**
 * Automatische Detailstufe, eine Sprosse nach der anderen. Nach anhaltend zähen Bildern geht es hinunter. Was es nicht flüssiger macht, kommt zurück, und die nächste
 * Reihe ist dran: So bleibt scharf, was nicht an der Grafikkarte liegt. Nach ruhiger Fahrt geht es versuchsweise wieder hinauf. Das Ergebnis bleibt einige Tage auf dem Gerät.
 */
export class Stufe {
  /** Was gerade gilt */
  level: Own;
  private an: Stand;
  private readonly best: Stand;
  private readonly speicher: Store | undefined;
  private readonly ratio: (o: Own) => number;
  /** Die Bilder, über die als Nächstes geurteilt wird, und ihre Rechenzeit */
  private bilder: number[] = [];
  private rechnen: number[] = [];
  private skip = 0;
  private sekunden = 0;
  /** Sekunden mit ruhigen Bildern am Stück; einzelne Ausreißer kosten Zeit, setzen aber nicht zurück */
  private good = 0;
  /** Sekunden mit sehr zähen Bildern, siehe `CRAWL` */
  private crawl = 0;
  private wait = WAIT;
  private pause = false;
  private geladen = 0;
  /** In diesem Besuch ging es schon versuchsweise hinauf. */
  private tried = false;
  /** Ab so vielen Sprossen gilt `wait`, darunter war es noch nie zäh. */
  private eng = Infinity;
  /** Das hat dieser Besuch selbst gezeigt, siehe `DOUBT`. */
  private tight = false;
  /** Sprossen, ohne die es nicht flüssiger wurde. Halfen alle nicht, ruht die Suche `sperre` Sekunden. Nur für diesen Besuch: Ein paar zähe Sekunden beim Laden hielten ein schwaches Gerät sonst tagelang oben. */
  private nutzlos = new Set<Sprosse>();
  private sperre = 0;
  /** So lange dauerte ein Bild, als nichts half */
  private egal = 0;
  private frist = USELESS;
  /** Weniger Bildpunkte halfen, obwohl es nach Rechnen aussah. Das kann Zufall sein, etwa weil das Laden gerade endete: Die Gegenprobe geht gleich noch einmal hinauf. */
  private gegen = false;
  /** Sie bestätigte es: Was wie Rechnen aussah, war Warten auf die Grafikkarte. */
  private staut = false;
  /** So lange dauerte ein Bild zuletzt */
  private zuletzt = 0;
  /** Nach Bildverlusten wird nichts gemerkt, sonst bliebe der Abzug tagelang. */
  private readonly gesenkt: boolean;
  private seit: number | null = null;
  /** Gerade hinunter: woher, und wie lange dort ein Bild dauerte */
  private vorher: { readonly an: Stand; readonly zeit: number } | null = null;
  /** Gerade versuchsweise oben: woher */
  private versuch: Stand | null = null;
  /** Ein Weg hinauf steht noch aus, siehe `RETURN`, und was danach gilt. */
  private heim: { readonly an: Stand; readonly dann?: () => void } | null = null;

  /**
   * `limit` ist, was das Gerät höchstens bekommt, `ratio` wie in `Engine`: Auf vielen Bildschirmen ergeben mehrere Sprossen dasselbe Bild.
   * `sparsamer` sind die Stufen Abzug nach Bildverlusten. Beim Bauen wird nichts gemerkt.
   */
  constructor(limit: Quality, ratio: (o: Own) => number, speicher?: Store, sparsamer = 0) {
    [this.ratio, this.speicher, this.gesenkt] = [ratio, speicher, sparsamer > 0];
    this.best = stand(gleich(sparsam(limit, sparsamer)));
    const m = lies(speicher);
    this.an = this.best;
    if (m) {
      const da = stand(m.own).map((an, i) => an && stand(gleich(limit))[i]!);
      // Abgezogen wird von der kleinsten Stufe, in die das Gemerkte passt.
      const q = STUFEN.find((s) => da.every((an, i) => !an || stand(gleich(s))[i]))!, grenze = stand(gleich(sparsam(q, sparsamer)));
      this.an = da.map((an, i) => an && grenze[i]!);
      [this.wait, this.seit, this.eng] = [m.warten, m.seit, zahl(this.an) + 1];
    }
    this.level = bild(this.an);
  }
  /** Neu beginnen und das Gemerkte vergessen, etwa wenn jemand die Automatik wieder wählt */
  reset(): Own {
    [this.wait, this.eng, this.frist, this.sperre] = [WAIT, Infinity, USELESS, 0];
    this.tried = this.tight = this.gegen = this.staut = false;
    this.seit = this.vorher = this.versuch = null;
    this.nutzlos.clear();
    this.turn(this.best);
    this.speicher?.setItem(KEY, 'null');
    return this.level;
  }
  /** Nach jedem Bild. true, wenn sich `level` geändert hat. */
  frame({ raw, js, still, lädt }: Takt): boolean {
    // Folgt gleich noch eins, ist das Gerät so langsam.
    const pause = raw >= PAUSE && !this.pause;
    this.pause = raw >= PAUSE;
    if (pause || (lädt && js > raw * BUSY && (this.geladen += raw) < LOADING)) return false;
    this.sperre = Math.max(0, this.sperre - raw);
    if (this.heim) {
      this.sekunden += raw;
      return this.hinauf(this.heim.an, still || this.sekunden >= RETURN, this.heim.dann);
    }
    if (this.skip && this.skip--) return false;
    this.bilder.push(raw);
    this.rechnen.push(js);
    this.sekunden += raw;
    this.crawl = raw > CRAWL ? this.crawl + raw : Math.max(0, this.crawl - RELIEF);
    const n = this.bilder.length, prüft = this.versuch ?? this.vorher, kriecht = this.crawl >= HASTE;
    if (prüft ? n < SAMPLE && (n < LEAST || this.sekunden < SECONDS) : n < WINDOW && !kriecht) return !prüft && this.klettere(raw, still);
    // Kriecht es, zählen nur die zähen Bilder: Die flotten davor verraten nicht, was jetzt bremst.
    const zählt = (_: number, i: number): boolean => !kriecht || this.bilder[i]! > CRAWL;
    const zeit = mass(this.bilder.filter(zählt)), rechnet = !this.staut && mass(this.rechnen.filter(zählt)) > zeit * BUSY;
    // Verglichen wird mit dem, was zuletzt war: Flotte Bilder aus einer ruhigen Gegend ließen einen hilfreichen Schritt nutzlos aussehen.
    const zuletzt = kriecht ? zeit : mass(this.bilder.slice(-SAMPLE)), davor = this.zuletzt;
    // Ging es in diesem Besuch schon hinunter, gilt das Ziel, sonst die lockere Grenze: Ein Gerät mit stetigen 28 bleibt in Ruhe.
    const ruhig = amZiel(this.bilder), reicht = this.tight ? amZiel : gehtNoch, zäh = !reicht(this.bilder) && !reicht(this.bilder.slice(-SAMPLE));
    this.zuletzt = zuletzt;
    [this.bilder, this.rechnen] = [[], []];
    if (this.versuch) {
      const von = this.versuch, { gegen } = this;
      this.versuch = null;
      this.gegen = false;
      // Wo unten nichts half, darf es oben so zäh sein wie unten.
      if (!ruhig && !((this.sperre || gegen) && zeit <= davor * GAIN)) {
        this.enger(this.an);
        if (gegen) this.staut = true;
        else this.wait = Math.min(PATIENCE, this.wait * 2);
        this.turn(von);
        this.merke();
        return true;
      }
      if (gegen) this.egalen(Math.max(zeit, this.egal));
      else this.good = WAIT * HEAD;
      this.merke();
    } else if (this.vorher) {
      const { an, zeit: alt } = this.vorher;
      this.vorher = null;
      if (!ruhig && zeit * GAIN > alt) {
        // Ändern weniger Bildpunkte nichts, hilft auch nichts anderes, was je Bildpunkt kostet, und dem Prozessor hilft keine Sprosse.
        for (const [i, s] of SPROSSEN.entries()) if (an[i] && !this.an[i]) for (const t of s.dichte ? (rechnet ? SPROSSEN : GRAFIK) : [s]) this.nutzlos.add(t);
        const anders = this.sinke(an, alt, rechnet, still);
        if (anders !== null) return anders;
        this.egalen(alt);
        this.merke(an);
        return this.hinauf(an, still);
      }
      if (!ruhig && rechnet && dichte(bild(an)) > dichte(this.level)) {
        const unten = this.an;
        this.egal = alt;
        return this.hinauf(an, still, () => ([this.versuch, this.gegen] = [unten, true]));
      }
      this.merke();
      return (!ruhig && this.sinke(this.an, zeit, rechnet, still)) ?? false;
    } else if (zäh && (!this.sperre || (!rechnet && zuletzt > this.egal * WORSE))) {
      this.nutzlos.clear();
      this.sperre = 0;
      const vorher = this.wait;
      if (this.tried) this.wait = Math.min(PATIENCE, this.wait * SWING);
      const tiefer = this.sinke(this.an, zuletzt, rechnet, still);
      if (tiefer !== null) return tiefer;
      this.wait = vorher;
    }
    return false;
  }
  /** Nichts half, und so lange dauert ein Bild eben. */
  private egalen(zeit: number): void {
    [this.sperre, this.egal] = [this.frist, zeit];
    this.frist *= 2;
  }
  private enger(an: Stand): void {
    this.tight = true;
    this.eng = Math.min(this.eng, zahl(an));
  }
  /** Jetzt, wenn es nicht auffällt, sonst später. Danach gilt `dann`. */
  private hinauf(an: Stand, still: boolean, dann?: () => void): boolean {
    if (still) this.turn(an), dann?.();
    else if (!this.heim) [this.heim, this.sekunden] = [{ an, dann }, 0];
    return still;
  }
  /** Wie viel mehr Grafikarbeit `b` macht, wenn dort die Sprosse `i` dazukommt. 1: Man sähe keinen Unterschied. */
  private mehr(a: Stand, b: Stand, i: number): number {
    return SPROSSEN[i]!.kosten ?? (this.ratio(bild(b)) / this.ratio(bild(a))) ** 2;
  }
  /** Von `an` aus hinunter, gleich um mehrere Sprossen, wenn eine nach ihren Kosten nicht reichen kann. null: Es gibt nichts mehr, was helfen könnte, sonst wie `frame`. */
  private sinke(an: Stand, zeit: number, rechnet: boolean, still: boolean): boolean | null {
    const nächste = (a: Stand, nur?: 'dichte'): number => SPROSSEN.findLastIndex((s, i) => a[i] && !this.nutzlos.has(s) && (!nur || s[nur]) && !SPROSSEN.some((t, j) => j > i && a[j] && t.reihe === s.reihe));
    const nur = rechnet && nächste(an, 'dichte') >= 0 ? 'dichte' : undefined;
    let neu = an, rest = zeit, mal = 1;
    // Die Probe halbiert die Bildpunkte: Weniger verschluckt der Takt des Bildschirms.
    for (let i; (mal === 1 || (nur ? mal < 2 : rest > GOAL)) && (i = nächste(neu, nur)) >= 0; ) {
      const ohne = setze(neu, i, false), k = this.mehr(ohne, neu, i);
      // Nicht alles im Bild wächst mit: Gerechnet wird mit der Hälfte, lieber noch ein Schritt als zu tief.
      rest /= (1 + k) / 2;
      mal *= k;
      neu = ohne;
    }
    if (mal === 1) return null;
    this.enger(an);
    // Nach einem Versuch liegt es an der Gegend: Dann geht auch keine Sprosse dazwischen mehr schnell hinauf.
    if (this.tried) this.eng = Math.min(this.eng, zahl(neu) + 1);
    // Kriecht es, wird schon jetzt gemerkt: Das Vorbereiten dauert dann so lange, dass mancher vorher geht.
    if (zeit > CRAWL) this.merke(neu);
    // Kommt dafür Auflösung zurück, ist es auch ein Weg hinauf.
    return this.hinauf(neu, still || dichte(bild(neu)) <= dichte(this.level), () => (this.vorher = { an, zeit }));
  }
  private klettere(raw: number, still: boolean): boolean {
    let neu = this.an, k = 1;
    for (let i; k === 1 && (i = this.best.findIndex((b, j) => b && !neu[j])) >= 0; ) {
      const mit = setze(neu, i, true);
      k = this.mehr(neu, mit, i);
      neu = mit;
    }
    if (k === 1) return false;
    const eng = zahl(neu) >= this.eng, zweifel = eng && this.tight && raw * k > GOAL;
    this.good = raw < CALM || this.sperre ? this.good + raw * (zweifel ? DOUBT : 1) : Math.max(0, this.good - 1);
    if (this.good < (eng ? this.wait : WAIT) + (still ? 0 : OVERDUE)) return false;
    // Bis der Versuch sich bewährt, gilt er als gescheitert: Wer mittendrin geht, beginnt nicht wieder mit ihm.
    this.merke(this.an, Math.min(PATIENCE, this.wait * 2));
    const von = this.an;
    this.turn(neu);
    this.tried = true;
    this.versuch = von;
    return true;
  }
  private merke(an = this.an, warten = this.wait): void {
    if (this.gesenkt) return;
    this.seit ??= Date.now();
    this.speicher?.setItem(KEY, JSON.stringify({ own: bild(an), warten, seit: this.seit } satisfies Merk));
  }
  /** Immer true: Es gilt etwas anderes. */
  private turn(an: Stand): true {
    this.an = an;
    this.level = bild(an);
    this.heim = null;
    [this.bilder, this.rechnen] = [[], []];
    this.sekunden = this.good = this.crawl = 0;
    this.skip = SETTLE;
    return true;
  }
}
