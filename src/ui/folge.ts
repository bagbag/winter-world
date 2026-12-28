import type { FilmChapter, FolgeState, ViewEvent } from '../contract.ts';
import { attr, drawing, h, text } from './dom.ts';
import { KAPITELBILDER, SCHLUSSBILDER } from './folge-bilder.ts';
import { icon, type IconName } from './icons.ts';
import type { Ui } from './shell.ts';

type Rest = { readonly words: string | null; readonly lead: string | null; readonly stage: FolgeState; readonly wall: boolean; readonly entry: boolean };

/** Alles, was man vom Film in Kapiteln bedient: Papierstreifen, Kapitelwand, Einstieg und Schluss. */
export class Folge {
  readonly el: HTMLElement;
  private strip: HTMLElement;
  /** Unsichtbar, so hoch wie der Streifen, auch wenn er gerade nicht zu sehen ist: Sonst spränge das Bild. */
  readonly gauge = h('i', { class: 'maß', 'aria-hidden': 'true' });
  private ui: Ui;
  private stamp = h('span', { class: 'stempel', 'aria-hidden': 'true' });
  private words = h('p', { class: 'vorlesen', 'aria-live': 'polite' });
  private play: HTMLButtonElement;
  private toggle: HTMLButtonElement;
  private more: HTMLElement;
  private thumb: HTMLElement;
  private wallEl = h('section', { class: 'kapitelwand', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Kapitel', hidden: true });
  private leadEl: HTMLElement;
  private leadPic = h('span', { class: 'motiv' });
  private endEl = h('section', { class: 'folgenschluss', hidden: true });
  private said: string | null = null;
  private lead: string | null = null;
  /** Worin angehalten wurde: 'hält' selbst sagt es nicht. */
  private stage: FolgeState = 'lädt';
  private shown = '';
  /** Ein Eintrag im Verlauf des Browsers, damit die Zurück-Taste des Handys anhält statt die Seite zu verlassen */
  private entry = false;
  private leaving = false;
  wall = false;

  constructor(ui: Ui, rest: Rest | undefined, signal: AbortSignal) {
    this.ui = ui;
    this.play = h('button', { type: 'button', class: 'anhalten', onclick: () => this.flip() }, drawing(icon('steht')));
    const tile = (pic: string, word: string, run: () => void) => h('button', { type: 'button', class: 'zettelknopf', onclick: run }, drawing(pic), h('span', {}, word));
    this.toggle = tile(icon('geschichten'), 'Text aus', () => {
      ui.memory.setFilm({ words: !ui.memory.film.words });
      this.tick();
    });
    const chapters = tile('', 'Kapitel', () => this.openWall());
    this.thumb = chapters.firstElementChild as HTMLElement;
    this.more = h('div', { class: 'mehr', hidden: true }, tile(icon('zurück'), 'Noch einmal', () => this.jump(this.chapter)), chapters, this.toggle, tile(icon('tisch'), 'Hierbleiben', () => this.leave(true)));
    this.strip = h('div', { class: 'streifen', hidden: true }, this.stamp, this.words, this.more, this.play);
    this.strip.addEventListener('click', (e) => {
      // Der Weg des Klicks, nicht sein Ziel: Das Zeichen im Knopf ist da schon ausgetauscht.
      if (!e.composedPath().some((q) => q instanceof HTMLButtonElement)) this.flip();
    });
    this.leadEl = h('section', { class: 'einstieg', hidden: true }, h('div', { class: 'leine' }, h('div', { class: 'kapitel' }, h('i', { class: 'klammer' }), h('span', { class: 'blatt' }, this.leadPic))));
    this.el = h('div', { class: 'folge' }, this.gauge, this.leadEl, this.endEl, this.strip, this.wallEl);
    addEventListener('popstate', () => {
      this.entry = false;
      if (this.leaving) this.leaving = false;
      else this.back();
    }, { signal });
    if (rest) {
      this.said = rest.words;
      this.lead = rest.lead;
      this.stage = rest.stage;
      this.entry = rest.entry;
      if (rest.wall) this.openWall();
    }
  }
  get rest(): Rest {
    return { words: this.said, lead: this.lead, stage: this.stage, wall: this.wall, entry: this.entry };
  }
  private get state(): FolgeState | null {
    const m = this.ui.view.mode();
    return m.kind === 'folge' ? m.state : null;
  }
  private get chapter(): string {
    const m = this.ui.view.mode();
    return m.kind === 'folge' ? m.chapter : '';
  }
  get active(): boolean {
    return this.state !== null;
  }
  /** Vom Streifen verdeckte Höhe. Ohne Text liegt nur ein Zettel in der Ecke, dem das Bild nicht ausweicht. */
  get covered(): number {
    return this.gauge.offsetHeight;
  }
  hear(e: ViewEvent): void {
    if (e.kind === 'vorlesen') this.said = e.text;
    else if (e.kind === 'kapitel') {
      this.lead = e.lead;
      this.said = null;
    } else if (e.kind === 'kapitel-gesehen') this.ui.memory.sawChapter(e.chapter);
    else return;
    this.tick();
  }
  start(): void {
    const first = this.ui.view.chapters()[0];
    if (first) this.jump(first.id);
  }
  private jump(id: string): void {
    this.ui.memory.setFilm({ begun: true });
    this.mark();
    this.closeWall(true);
    this.ui.view.order({ kind: 'folge', chapter: id });
    this.tick();
    this.play.focus({ preventScroll: true });
  }
  private leave(stay: boolean): void {
    this.closeWall();
    if (this.active) this.ui.view.order({ kind: 'folge-ende', stay });
    this.unmark();
  }
  private hold(on: boolean): void {
    this.ui.view.order({ kind: 'folge-halt', on });
    this.tick();
    this.play.focus({ preventScroll: true });
  }
  /** Tipp auf den Streifen, Leertaste */
  flip(): void {
    if (this.wall || !this.active || this.state === 'schluss') return;
    this.mark();
    this.hold(this.state !== 'hält');
  }
  /** Escape und Zurück-Taste: Wand zu, sonst anhalten, sonst hinaus. */
  back(): void {
    if (this.wall) this.closeWall();
    else if (this.state === 'schluss') this.leave(false);
    else if (this.state === 'hält') this.leave(true);
    else if (this.active) this.hold(true);
  }
  private mark(): void {
    if (this.entry) return;
    this.entry = true;
    history.pushState({ folge: true }, '');
  }
  private unmark(): void {
    if (!this.entry) return;
    this.entry = false;
    this.leaving = true;
    history.back();
  }
  openWall(): void {
    const { view } = this.ui;
    if (this.active && this.state !== 'hält' && this.state !== 'schluss') this.hold(true);
    this.mark();
    this.wall = true;
    const foot = (pic: IconName, word: string, run: () => void) => h('button', { type: 'button', class: 'druck', onclick: run }, drawing(icon(pic)), h('span', {}, word));
    this.wallEl.replaceChildren(
      h('h2', {}, 'Die Nacht, in der der Zug wartete'),
      h('div', { class: 'leine' }, ...view.chapters().map((c) => this.card(c))),
      h('div', { class: 'wandfuß' }, ...(!this.active
        ? [foot('film', 'Nur zusehen', () => { this.leave(false); view.order({ kind: 'film' }); }), foot('zu', 'Schließen', () => this.leave(false))]
        : [this.state !== 'schluss' && foot('läuft', 'Weiter', () => { this.closeWall(); this.flip(); }), foot('tisch', 'In meine Welt', () => this.leave(false))].filter((b) => b !== false))),
    );
    this.wallEl.hidden = false;
    this.tick();
    (this.wallEl.querySelector<HTMLElement>('[aria-current]') ?? this.wallEl.querySelector<HTMLElement>('.kapitel'))?.focus({ preventScroll: true });
  }
  private closeWall(stays = false): void {
    if (!this.wall) return;
    this.wall = false;
    this.wallEl.hidden = true;
    this.shown = '';
    if (!this.active && !stays) this.unmark();
    this.tick();
    (this.state === 'schluss' ? this.endEl.querySelector('button') : this.active ? this.play : null)?.focus({ preventScroll: true });
  }
  private card(c: FilmChapter): HTMLElement {
    const now = c.id === this.chapter && this.state !== 'schluss', seen = this.ui.memory.film.seen.includes(c.id);
    return h('button', { type: 'button', class: `kapitel${seen ? ' gesehen' : ''}`, 'aria-current': now && 'true', 'aria-label': now ? `${c.title}, läuft gerade` : seen ? `${c.title}, schon gesehen` : c.title, onclick: () => this.jump(c.id) },
      h('i', { class: 'klammer' }), h('span', { class: 'blatt' }, drawing(KAPITELBILDER[c.picture], 'motiv')), h('span', { class: 'name' }, c.title));
  }
  private end(): void {
    const all = this.ui.view.chapters();
    const big = (pics: readonly string[], word: string, run: () => void) => h('button', { type: 'button', class: 'kapitel', onclick: run },
      h('i', { class: 'klammer' }), h('span', { class: 'blatt' }, h('span', { class: `motiv${pics.length > 1 ? ' viele' : ''}`, 'aria-hidden': 'true' }, ...pics.map((p) => drawing(p))), h('span', { class: 'name' }, word)));
    this.endEl.replaceChildren(h('div', { class: 'leine' },
      // „Noch einmal“ heißt hier: die ganze Geschichte. Das letzte Kapitel allein findet man bei den Kapiteln.
      big([SCHLUSSBILDER.nochmal], 'Noch einmal', () => this.start()),
      all.length > 1 && big(all.slice(0, 4).map((c) => KAPITELBILDER[c.picture]), 'Kapitel', () => this.openWall()),
      big([SCHLUSSBILDER.welt], 'In meine Welt', () => this.leave(false))));
  }
  tick(): void {
    const s = this.state, held = s === 'hält', { words } = this.ui.memory.film;
    if (s && s !== 'hält') this.stage = s;
    const root = this.el.parentElement;
    if (root) {
      if (s) root.dataset.folge = s;
      else delete root.dataset.folge;
    }
    this.strip.hidden = !s || this.stage === 'schluss' || this.wall;
    this.leadEl.hidden = !s || this.stage !== 'einstieg' || this.wall;
    const over = !s || this.stage !== 'schluss' || this.wall, was = this.endEl.hidden;
    this.endEl.hidden = over;
    if (!s) return;
    if (!over && was) {
      this.end();
      this.endEl.querySelector('button')!.focus({ preventScroll: true });
    }
    this.gauge.hidden = !words;
    this.strip.classList.toggle('ohnetext', !words);
    this.strip.classList.toggle('hält', held);
    // Groß darüber hängt schon dasselbe Bild.
    this.stamp.hidden = this.stage === 'einstieg' && words;
    this.more.hidden = !held;
    const pic = held ? 'läuft' : 'steht';
    if (this.play.dataset.pic !== pic) {
      this.play.dataset.pic = pic;
      this.play.replaceChildren(drawing(icon(pic)));
    }
    attr(this.play, 'aria-label', held ? 'Weiter' : 'Anhalten');
    text(this.toggle.lastElementChild as HTMLElement, words ? 'Text aus' : 'Text an');
    this.words.hidden = !words;
    text(this.words, (this.stage === 'läuft' ? this.said : this.stage === 'einstieg' ? this.lead : null) ?? '');
    const c = this.ui.view.chapters().find((q) => q.id === this.chapter);
    if (c && this.shown !== c.id) {
      this.shown = c.id;
      for (const e of [this.stamp, this.thumb, this.leadPic]) e.replaceChildren(drawing(KAPITELBILDER[c.picture]));
    }
  }
}
export type FolgeRest = Rest;
