import type { World } from '../sim/world.ts';
import { smooth } from '../core/math.ts';
import type { Blick } from '../regions/shots.ts';
import type { Einstellung, Kapitel } from './typen.ts';

/** Sekunden für Ab- und Aufblende */
export const AB = 0.45, AUF = 0.6;
export type Bild = { readonly e: Einstellung; readonly blick: Blick; readonly ersatz: boolean; readonly seit: number };
type Hörer = {
  /** Ein Bild geht auf. */
  readonly bild?: (b: Bild) => void;
  readonly text?: (text: string | null) => void;
};

/**
 * Die Schnittfolge eines Kapitels, ohne Kamera und ohne Browser. Zählt nur in Weltzeit: `schritt` kommt vor jedem Schritt der Filmwelt,
 * deshalb fällt jeder Schnitt bei jeder Bildrate auf denselben Augenblick.
 */
export class Ablauf {
  readonly kapitel: Kapitel;
  /** Weniger Bewegung: Jeder Schnitt wird eine kurze Blende, außer der Blick bleibt derselbe. */
  sanft: boolean;
  bild: Bild | null = null;
  fertig = false;
  readonly gezeigt: string[] = [];
  /** 0…1 Abblende */
  schleier = 1;
  /** Das letzte Kapitel bleibt am Ende stehen, statt abzublenden. */
  private readonly bleibt: boolean;
  private readonly hörer: Hörer;
  private readonly beginn: number;
  private nächste = 0;
  /** Seit wann auf die nächste gewartet wird; -1: noch nicht */
  private wartet = -1;
  private geholfen = false;
  private abAb = -1;
  private aufAb = -1;
  private offenerText = false;

  /** Stellt in `w`, der fertig vorgerechneten Welt, gleich die Figuren auf. */
  constructor(kapitel: Kapitel, w: World, sanft: boolean, bleibt: boolean, hörer: Hörer = {}) {
    this.kapitel = kapitel;
    this.sanft = sanft;
    this.bleibt = bleibt;
    this.hörer = hörer;
    this.beginn = w.time;
    kapitel.aufstellung(w);
  }
  /** Dunkel und wartend: Die Welt darf unsichtbar vorauseilen. */
  get dunkel(): boolean {
    return this.schleier >= 1 && !this.fertig && (!this.bild || this.abAb >= 0);
  }
  /** Fortschritt der laufenden Einstellung, 0…1 */
  anteil(w: World): number {
    return this.bild ? Math.min(1, (w.time - this.bild.seit) / this.bild.e.dauer) : 0;
  }
  schritt(w: World): void {
    if (this.fertig) return;
    this.kapitel.ablauf?.(w, w.time - this.beginn);
    const b = this.bild;
    if (b && this.offenerText && b.e.textWenn!(w)) {
      this.offenerText = false;
      this.hörer.text?.(b.e.text);
    }
    if (!b || w.time - b.seit >= b.e.dauer || b.e.bis?.(w)) this.weiter(w);
    this.schleier = this.abAb >= 0 ? smooth(0, AB, w.time - this.abAb) : this.aufAb >= 0 ? 1 - smooth(0, AUF, w.time - this.aufAb) : this.bild ? 0 : 1;
  }
  private weiter(w: World): void {
    if (this.wartet < 0) this.wartet = w.time;
    for (;;) {
      const e = this.kapitel.einstellungen[this.nächste];
      if (!e) {
        if (this.bleibt || this.ab(w)) this.fertig = true;
        return;
      }
      if (e.nach && !this.gezeigt.includes(e.nach)) {
        this.nächste++;
        continue;
      }
      // Erst dunkel, dann warten
      if (e.davor === 'blende' && !this.ab(w)) return;
      if (!e.wenn || e.wenn(w)) return this.zeige(w, e, false);
      if (w.time - this.wartet < (e.frist ?? 0)) return;
      const { ersatz = 'auslassen' } = e;
      if (typeof ersatz === 'object' && 'tu' in ersatz && !this.geholfen) {
        this.geholfen = true;
        this.wartet = w.time;
        ersatz.tu(w);
        return;
      }
      if (typeof ersatz === 'object' && 'text' in ersatz) return this.zeige(w, e, true);
      this.nächste++;
      this.geholfen = false;
      this.wartet = w.time;
    }
  }
  /** Blendet ab. true, sobald es dunkel ist */
  private ab(w: World): boolean {
    if (!this.bild) return true;
    if (this.abAb < 0) this.abAb = w.time;
    return w.time - this.abAb >= AB;
  }
  private zeige(w: World, e: Einstellung, ersatz: boolean): void {
    const { ersatz: statt } = e, anders = ersatz && typeof statt === 'object' && 'text' in statt ? statt : null, blick = anders?.blick ?? e.blick, alt = this.bild;
    // Derselbe Blick: Es gibt keinen Schnitt zu mildern. Ohne eigenen Hochkantblick zieht die Figur ihn hochkant zu sich.
    const derselbe = alt?.blick === blick && (!!blick.hochkant || alt.e.figur === e.figur);
    if (((this.sanft && !derselbe) || this.kapitel.blendet) && !this.ab(w)) return;
    const dunkel = !alt || this.abAb >= 0;
    this.bild = { e, blick, ersatz, seit: w.time };
    this.gezeigt.push(e.id);
    this.nächste++;
    this.wartet = this.abAb = -1;
    this.aufAb = dunkel ? w.time : -1;
    this.geholfen = false;
    this.hörer.bild?.(this.bild);
    // Erst stellen, dann fragen: `textWenn` hängt oft an dem, was `beginn` tut.
    e.beginn?.(w);
    const text = anders ? anders.text : e.text;
    this.offenerText = !anders && text !== null && !!e.textWenn && !e.textWenn(w);
    this.hörer.text?.(this.offenerText ? null : text);
  }
}
