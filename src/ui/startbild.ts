import './startbild.css';
import type { Opening, Prefs } from '../contract.ts';
import { Auspacken } from './auspacken.ts';
import { attr, drawing, h, text } from './dom.ts';
import { icon } from './icons.ts';
import { kofi, languages, setPic } from './strip.ts';
import { istGroß, meinAngebot, schalteGroß } from './vollbild.ts';

/** Warum das Startbild da ist: Begrüßung, Rückkehr nach verlorenem Bild oder ein Grund, warum es nicht weitergeht */
export type Anlass = 'start' | 'wieder' | 'oft' | 'foto' | 'fern';
const SATZ = {
  start: 'Eine Modellbahn, die weiterlebt, auch wenn niemand hinsieht. Schau zu, oder fass sie an.',
  wieder: 'Das Bild war kurz weg. Gleich bist du wieder da, wo du warst.',
  oft: 'Das Bild ist mehrmals ausgegangen. Schließ andere Seiten und Apps, dann versuch es noch einmal.',
  foto: 'Das vorige Laden kam nicht ans Ende. Fotografier diese Seite, dann versuch es noch einmal.',
  fern: 'Die Anlage lässt sich gerade nicht laden. Prüf die Verbindung und versuch es noch einmal.',
} as const;

/**
 * Das Startbild steht da, bevor das große Programm geladen ist: Auf dem Tisch packt sich das Dorf aus, siehe auspacken.ts. Erst wenn alles bereit ist,
 * erscheinen die Knöpfe, und dann wirkt ein Tippen sofort. `touched` läuft noch in der Berührung, denn nur dort lässt der Browser Ton zu.
 */
export class Startbild implements Opening {
  readonly el = h('section', { class: 'startbild' });
  language: ((l: Prefs['sprache']) => void) | null = null;
  /** Läuft, sobald jemand herangetreten ist */
  begun = (): void => {};
  private anlass: Anlass;
  private readonly touched: (loud: boolean) => void;
  private readonly szene: Auspacken;
  private news: { readonly away: string; readonly meanwhile: string | undefined } | null = null;
  private begin: ((loud: boolean) => void) | null = null;
  private schlusspunkt: Promise<void> | null = null;
  private readonly titel = h('h1', {});
  private readonly inhalt = h('p', { class: 'inhaltsangabe' });
  private readonly sprachen = h('div', { class: 'sprachen' });
  /** Ganz außen in der Ecke, wo es auch in der Welt ist. Ohne die Meldung bei einer Absage: Das Zeichen bleibt dann einfach, wie es war. */
  private readonly voll = meinAngebot() === 'knopf' && h('button', { type: 'button', class: 'druck voll', onclick: () => void schalteGroß().catch(() => {}) }, drawing(icon('groß')));
  private readonly kopfreihe = h('div', { class: 'kopfreihe' }, this.sprachen, this.voll);
  private readonly hilfe = kofi('Unterstützen');
  private readonly bar = h('div', { class: 'nurlaut', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 });
  /** Sagt den Stand an, und in den Sonderfällen den Satz. Bleibt über jeden Umbau derselbe Knoten, sonst liest ihn kein Vorleser vor. */
  private readonly meldung = h('p', { class: 'nurlaut', role: 'status' });
  private readonly nummer = h('b', {});
  private readonly satz = h('span', {});
  private readonly anleitung = h('p', { class: 'anleitung', 'aria-hidden': 'true' }, this.nummer, this.satz);
  private readonly schluss = h('div', { class: 'schluss' });
  private readonly uhr: ReturnType<typeof setInterval>;

  constructor(anlass: Anlass, touched: (loud: boolean) => void) {
    this.anlass = anlass;
    this.touched = touched;
    this.szene = new Auspacken(anlass !== 'start');
    this.el.append(h('div', { class: 'tisch', 'aria-hidden': 'true' }), h('div', { class: 'deckel' }, this.titel, this.inhalt), this.hilfe, this.kopfreihe, this.szene.el, h('div', { class: 'fuß' }, this.bar, this.meldung, this.anleitung, this.schluss));
    document.addEventListener('fullscreenchange', this.zeigGroß);
    this.uhr = setInterval(() => {
      this.szene.lies();
      this.sage();
    }, 400);
  }
  private readonly zeigGroß = (): void => {
    if (!this.voll) return;
    attr(this.voll, 'aria-label', 'Vollbild');
    attr(this.voll, 'aria-pressed', String(istGroß()));
    setPic(this.voll, istGroß() ? 'klein' : 'groß');
  };
  /** Schreibt alle Wörter in der gerade gültigen Sprache. Die Szene läuft weiter. */
  renew(): void {
    const { anlass, news } = this, hängt = anlass !== 'start' && anlass !== 'wieder';
    text(this.titel, 'Der Tisch am Rand der Welt');
    text(this.inhalt, 'Inhalt: 1 Dorf, 1 Zug, 1 Stern. Ohne Maus.');
    attr(this.bar, 'aria-label', 'Die Anlage wird aufgebaut.');
    this.bar.hidden ||= hängt;
    const key = (loud: boolean, word: string, ton: string): HTMLButtonElement => h('button', { type: 'button', class: loud ? 'druck haupt' : 'druck', onclick: () => this.press(loud) }, drawing(icon(loud ? 'ton' : 'stumm')), h('span', {}, word, ' ', h('small', {}, ton)));
    // Der Platz ist von Anfang an vergeben, sichtbar und erreichbar wird es erst mit „bereit“.
    this.schluss.replaceChildren(
      h('p', { 'aria-hidden': anlass !== 'start' && 'true' }, h('span', {}, news ? h('span', {}, news.away) : SATZ[anlass], news?.meanwhile ? h('span', { class: 'derweil' }, ' ', news.meanwhile) : null)),
      ...(anlass === 'start' ? [key(true, 'Herantreten', 'mit Ton'), key(false, 'Leise herantreten', 'ohne Ton')] : hängt ? [h('button', { type: 'button', class: 'druck haupt', onclick: () => location.reload() }, h('span', {}, 'Noch einmal versuchen'))] : []),
    );
    // Nur einmal gebaut: Ein Tausch nähme der Tastatur mitten im Laden den Fokus.
    if (!this.language || anlass !== 'start') this.sprachen.replaceChildren();
    else if (!this.sprachen.firstChild) this.sprachen.append(...languages((l) => this.language!(l), ['de', 'en'], 'druck').map((q) => q.b));
    this.zeigGroß();
    this.hilfe.hidden = anlass !== 'start';
    attr(this.hilfe, 'aria-label', 'Auf Ko-fi unterstützen');
    text(this.hilfe.lastElementChild as HTMLElement, 'Unterstützen');
    if (anlass !== 'start') this.el.classList.add('bereit');
    this.sage();
  }
  /** Erreichter Anteil des Aufbaus. `soon`: Bis dorthin geht es in den nächsten `sec` Sekunden schon einmal voraus, denn während langer Rechnungen meldet sich niemand. */
  progress(done: number, soon = done, sec = 0.4): void {
    attr(this.bar, 'aria-valuenow', String(Math.round(done * 100)));
    this.szene.plan(done, soon, sec);
    this.sage();
  }
  tell(away: string, meanwhile?: string): void {
    this.news = { away, meanwhile };
    if (this.anlass === 'start') this.renew();
  }
  /** Es geht nicht weiter. Was schon steht, bleibt stehen. */
  scheitert(): void {
    clearInterval(this.uhr);
    this.anlass = 'fern';
    this.szene.halt();
    this.renew();
  }
  /** Der Schlusspunkt dauert knapp eine Sekunde. Wer ihn anstößt, während das erste Bild noch entsteht, lässt niemanden darauf warten. */
  gleich(): void {
    if (this.anlass !== 'start' || this.schlusspunkt) return;
    this.schlusspunkt = new Promise((r) => this.szene.schluss(r));
  }
  ready(begin: (loud: boolean) => void): void {
    const erstes = !this.begin;
    this.begin = begin;
    if (this.anlass !== 'start') return this.go(false);
    if (!erstes) return;
    this.gleich();
    // Erst jetzt: Bis die Knöpfe kommen, blättert die Anleitung weiter.
    clearInterval(this.uhr);
    attr(this.bar, 'aria-valuenow', '100');
    void this.schlusspunkt!.then(() => {
      this.el.classList.add('bereit');
      this.bar.hidden = true;
      this.sage();
      // Erst leuchtet der Stern, dann wird aus dem gezeichneten Dorf das echte. Titel und Knöpfe bleiben.
      setTimeout(() => this.el.classList.add('offen'), 1800);
    });
  }
  private go(loud: boolean): void {
    clearInterval(this.uhr);
    document.removeEventListener('fullscreenchange', this.zeigGroß);
    this.begin!(loud);
    this.begun();
  }
  private press(loud: boolean): void {
    if (!this.begin) return;
    this.touched(loud);
    this.go(loud);
  }
  private sage(): void {
    const { schritt, schritte } = this.szene;
    text(this.nummer, `Schritt ${schritt + 1} von ${schritte.length}`);
    text(this.satz, schritte[schritt]!);
    text(this.meldung, this.anlass !== 'start' ? SATZ[this.anlass] : this.el.classList.contains('bereit') ? 'Alles bereit.' : 'Die Anlage wird aufgebaut.');
  }
}
