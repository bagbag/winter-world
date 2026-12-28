import type { Opening, Prefs } from '../contract.ts';
import { attr, drawing, h, text } from './dom.ts';
import { icon } from './icons.ts';
import { languages } from './strip.ts';

/** Was auf der Karte steht: Begrüßung, Rückkehr nach verlorenem Bild oder ein Grund, warum es nicht weitergeht */
export type Anlass = 'start' | 'wieder' | 'oft' | 'fern';
const SATZ = {
  start: 'Eine Modellbahn, die weiterlebt, auch wenn niemand hinsieht. Schau zu, oder fass sie an.',
  wieder: 'Das Bild war kurz weg. Gleich bist du wieder da, wo du warst.',
  oft: 'Das Bild ist mehrmals ausgegangen. Schließ andere Seiten und Apps, dann versuch es noch einmal.',
  fern: 'Die Anlage lässt sich gerade nicht laden. Prüf die Verbindung und versuch es noch einmal.',
} as const;
const LOK = '<svg viewBox="0 0 34 20"><path d="M3 14.500V3.500h9v4h9V3h4v4.500h4.500V14.500z" fill="var(--lack)" stroke="var(--fuge)" stroke-width="1.500"/><path d="M5.500 6h4v3.500h-4z" fill="var(--lampe)"/><path d="M29 14.500h3.500L30 11.500" fill="var(--fuge)"/><g fill="var(--fuge)" stroke="var(--kante)"><circle cx="7.500" cy="15.500" r="3"/><circle cx="16" cy="15.500" r="3"/><circle cx="24" cy="15.500" r="3"/></g></svg>';

/**
 * Die Startkarte. Sie steht da, bevor das große Programm geladen ist, zeigt mit einer Lok auf dem Gleis, wie weit der Aufbau ist, und nimmt
 * schon Berührungen an. Los geht es, sobald gezeichnet werden kann. `touched` läuft noch in der Berührung, denn nur dort lässt der Browser Ton zu.
 */
export class Startbild implements Opening {
  readonly el = h('section', { class: 'startbild' });
  language: ((l: Prefs['sprache']) => void) | null = null;
  /** Läuft, sobald jemand herangetreten ist */
  begun = (): void => {};
  private readonly anlass: Anlass;
  private readonly touched: (loud: boolean) => void;
  private news: { readonly away: string; readonly meanwhile: string | undefined } | null = null;
  private begin: ((loud: boolean) => void) | null = null;
  /** Schon getippt, aber noch nicht fertig: laut oder leise */
  private waits: boolean | null;
  private done = 0;
  private bar = h('div', {});
  private word = h('p', {});
  private keys: [boolean, HTMLButtonElement][] = [];

  constructor(anlass: Anlass, touched: (loud: boolean) => void) {
    this.anlass = anlass;
    this.touched = touched;
    this.waits = anlass === 'wieder' ? false : null;
  }
  /** Baut die Karte in der gerade gültigen Sprache auf, auch nach einem Wechsel. */
  renew(): void {
    const { anlass, news } = this, satz = h('p', {}, news ? h('span', {}, news.away) : SATZ[anlass]), stuck = anlass === 'oft' || anlass === 'fern';
    if (news?.meanwhile) satz.append(h('span', { class: 'derweil' }, ' ', news.meanwhile));
    if (anlass !== 'start') attr(satz, 'role', 'status');
    this.bar = h('div', { class: 'strecke', role: 'progressbar', 'aria-label': 'Die Anlage wird aufgebaut.', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('div', { class: 'lok', 'aria-hidden': 'true' }));
    this.bar.firstElementChild!.innerHTML = LOK;
    this.word = h('p', { class: 'stand', role: 'status' });
    const key = (loud: boolean, pic: 'ton' | 'stumm', word: string): HTMLButtonElement => h('button', { type: 'button', class: loud ? 'druck haupt' : 'druck', onclick: () => this.press(loud) }, drawing(icon(pic)), h('span', {}, word));
    this.keys = anlass === 'start' ? [[true, key(true, 'ton', 'Herantreten')], [false, key(false, 'stumm', 'Leise herantreten')]] : [];
    this.el.replaceChildren(
      h('div', { class: 'titelkarte' }, h('div', { class: 'karton', 'aria-hidden': 'true' }), h('div', { class: 'loch', 'aria-hidden': 'true' }, h('i', {})), h('span', { class: 'nummer', 'aria-hidden': 'true' }, '2412'), h('h1', {}, 'Der Tisch am Rand der Welt')),
      satz,
      ...(stuck ? [h('div', {}, h('button', { type: 'button', class: 'druck haupt', onclick: () => location.reload() }, h('span', {}, 'Noch einmal versuchen')))] : [h('div', { class: 'aufbau' }, this.bar, this.word)]),
      ...(this.keys.length ? [h('div', {}, ...this.keys.map((k) => k[1]))] : []),
      ...(this.keys.length && this.language ? [h('div', { class: 'sprachen' }, ...languages((l) => this.language!(l), ['de', 'en'], 'druck').map((q) => q.b))] : []),
    );
    this.show();
    this.progress(this.done);
  }
  /** Erreichter Anteil des Aufbaus. `soon`: Bis dorthin fährt die Lok in den nächsten `sec` Sekunden schon einmal voraus, denn während langer Rechnungen meldet sich niemand. */
  progress(done: number, soon = done, sec = 0.4): void {
    this.done = done;
    attr(this.bar, 'aria-valuenow', String(Math.round(done * 100)));
    this.bar.style.setProperty('--dauer', `${sec}s`);
    this.bar.style.setProperty('--weit', String(soon));
  }
  tell(away: string, meanwhile?: string): void {
    this.news = { away, meanwhile };
    if (this.anlass === 'start') this.renew();
  }
  ready(begin: (loud: boolean) => void): void {
    this.begin = begin;
    this.progress(1);
    this.show();
    if (this.waits !== null) this.go(this.waits);
  }
  private go(loud: boolean): void {
    this.begin!(loud);
    this.begun();
  }
  private press(loud: boolean): void {
    this.touched(loud);
    if (this.begin) return this.go(loud);
    this.waits = loud;
    this.show();
  }
  private show(): void {
    this.el.classList.toggle('bereit', !!this.begin);
    for (const [loud, b] of this.keys) attr(b, 'aria-pressed', this.begin ? null : String(this.waits === loud));
    text(this.word, this.begin ? 'Alles bereit.' : this.waits !== null && this.anlass === 'start' ? 'Gleich geht es los.' : 'Die Anlage wird aufgebaut.');
  }
}
