import type { FilmChapter, FilmEpisode, FolgeBild, FolgeState, ViewEvent } from '../contract.ts';
import { attr, drawing, h, text } from './dom.ts';
import { KAPITELBILDER, SCHLUSSBILDER } from './folge-bilder.ts';
import { icon, type IconName } from './icons.ts';
import type { Ui } from './shell.ts';
import { RUNDGANGBILD } from './spiel-bilder.ts';

/** Was an der Wand hängt. `episode`: die Kapitel dieser Folge, null: alle Folgen. `from`: Zurück führt wieder zu allen Folgen. */
type Wall = { readonly episode: string | null; readonly from: boolean };
type Rest = { readonly words: string | null; readonly lead: string | null; readonly stage: FolgeState; readonly wall: Wall | null; readonly steps: number };
/**
 * So oft drückt man höchstens Zurück, bis man draußen ist: von den Kapiteln zu den Filmen, Wand zu, hinaus, und einmal Luft.
 * Die Einträge dafür entstehen alle beim Tippen. Was eine Seite erst beim Zurück in den Verlauf legte, dürfte Chrome überspringen.
 */
const SCHRITTE = 4;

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
  /** Unsere Einträge im Verlauf des Browsers, damit die Zurück-Taste des Handys anhält statt die Seite zu verlassen */
  private steps = 0;
  private leaving = false;
  private open: Wall | null = null;
  /** Rundgang gewünscht, während die Filmwelt noch ausblendet: Vorher nimmt die Kamera ihn nicht an. */
  private tour = false;
  /** Wer aus der Geschichte zu den Spielen will. Die Tafel öffnet, sobald sie wieder bedienbar ist. */
  spielen = false;

  constructor(ui: Ui, rest: Rest | undefined, signal: AbortSignal) {
    this.ui = ui;
    this.play = h('button', { type: 'button', class: 'anhalten', onclick: () => this.flip() }, drawing(icon('steht')));
    const tile = (pic: string, word: string, run: () => void, cls = '') => h('button', { type: 'button', class: `zettelknopf ${cls}`, onclick: run }, drawing(pic), h('span', {}, word));
    this.toggle = tile(icon('geschichten'), 'Text aus', () => {
      ui.memory.setFilm({ words: !ui.memory.film.words });
      this.tick();
    });
    const chapters = tile('', 'Kapitel', () => this.openWall());
    this.thumb = chapters.firstElementChild as HTMLElement;
    this.more = h('div', { class: 'mehr', hidden: true }, tile(icon('zurück'), 'Noch einmal', () => this.jump(this.chapter)), chapters, this.toggle, tile(icon('tisch'), 'Hierbleiben', () => this.leave(true)));
    const zumSpiel = tile(icon('spielen'), 'Spielen', () => {
      this.leave(false);
      this.spielen = true;
      this.tick();
    }, 'zumspiel');
    this.strip = h('div', { class: 'streifen', hidden: true }, this.stamp, this.words, this.more, zumSpiel, this.play);
    this.strip.addEventListener('click', (e) => {
      // Der Weg des Klicks, nicht sein Ziel: Das Zeichen im Knopf ist da schon ausgetauscht.
      if (!e.composedPath().some((q) => q instanceof HTMLButtonElement)) this.flip();
    });
    this.leadEl = h('section', { class: 'einstieg', hidden: true }, h('div', { class: 'leine' }, h('div', { class: 'kapitel' }, h('i', { class: 'klammer' }), h('span', { class: 'blatt' }, this.leadPic))));
    this.el = h('div', { class: 'folge' }, this.gauge, this.leadEl, this.endEl, this.strip, this.wallEl);
    addEventListener('popstate', ({ state }) => {
      const was = this.steps;
      this.steps = depth(state);
      if (this.leaving) this.leaving = false;
      // Vorwärts führt nirgends hin.
      else if (this.steps < was) this.back();
    }, { signal });
    if (rest) {
      this.said = rest.words;
      this.lead = rest.lead;
      this.stage = rest.stage;
      this.steps = rest.steps;
      if (rest.wall) this.hang(rest.wall);
    } else {
      // Mitten im Film neu geladen: Die Einträge von vorhin führen nirgends mehr hin.
      this.steps = depth(history.state);
      this.unmark();
    }
  }
  get rest(): Rest {
    return { words: this.said, lead: this.lead, stage: this.stage, wall: this.open, steps: this.steps };
  }
  private get state(): FolgeState | null {
    const m = this.ui.view.mode();
    return m.kind === 'folge' ? m.state : null;
  }
  private get chapter(): string {
    const m = this.ui.view.mode();
    return m.kind === 'folge' ? m.chapter : '';
  }
  get wall(): boolean {
    return this.open !== null;
  }
  /** Die laufende Folge */
  private get episode(): FilmEpisode | undefined {
    return this.ui.view.episodes().find((f) => f.chapters.some((c) => c.id === this.chapter));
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
  /** Die laufende Geschichte von vorn, sonst die erste */
  start(): void {
    const first = (this.episode ?? this.ui.view.episodes()[0])?.chapters[0];
    if (first) this.jump(first.id);
  }
  private jump(id: string): void {
    this.tour = this.spielen = false;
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
  /** Escape und Zurück-Taste: von den Kapiteln zu den Folgen, Wand zu, sonst anhalten, sonst hinaus. */
  back(): void {
    if (this.open?.from) this.hang({ episode: null, from: false }, false);
    else if (this.wall) this.closeWall();
    else if (this.state === 'schluss') this.leave(false);
    else if (this.state === 'hält') this.leave(true);
    else if (this.active) this.hold(true);
  }
  private mark(): void {
    while (this.steps < SCHRITTE) history.pushState({ folge: ++this.steps }, '');
  }
  private unmark(): void {
    if (!this.steps) return;
    this.leaving = true;
    history.go(-this.steps);
    this.steps = 0;
  }
  /** Mitten im Film dessen Kapitel, sonst die Wahl: Geschichten und Rundgang */
  openWall(): void {
    this.hang({ episode: (this.state === 'schluss' ? undefined : this.episode)?.id ?? null, from: false });
  }
  private hang(open: Wall, tapped = true): void {
    const { view } = this.ui, all = view.episodes(), f = all.find((q) => q.id === open.episode);
    if (this.active && this.state !== 'hält' && this.state !== 'schluss') this.hold(true);
    if (tapped) this.mark();
    this.open = open;
    const foot = (pic: IconName, word: string, run: () => void) => h('button', { type: 'button', class: 'druck', onclick: run }, drawing(icon(pic)), h('span', {}, word));
    this.wallEl.replaceChildren(
      h('h2', {}, f?.title ?? 'Was willst du sehen?'),
      h('div', { class: `leine${f ? '' : ' folgen'}` }, ...(f ? f.chapters.map((c) => this.card(c)) : all.map((q) => this.cover(q))), this.around()),
      h('div', { class: 'wandfuß' }, !!f && foot('filme', 'Alle Filme', () => this.hang({ episode: null, from: false })), ...(!this.active
        ? [foot('zu', 'Schließen', () => this.leave(false))]
        : [this.state !== 'schluss' && foot('läuft', 'Weiter', () => { this.closeWall(); this.flip(); }), foot('tisch', 'In meine Welt', () => this.leave(false))].filter((b) => b !== false))),
    );
    this.wallEl.hidden = false;
    this.tick();
    (this.wallEl.querySelector<HTMLElement>('[aria-current]') ?? this.wallEl.querySelector<HTMLElement>('.kapitel'))?.focus({ preventScroll: true });
  }
  private closeWall(stays = false): void {
    if (!this.open) return;
    this.open = null;
    this.wallEl.hidden = true;
    this.shown = '';
    if (!this.active && !stays) this.unmark();
    this.tick();
    (this.state === 'schluss' ? this.endEl.querySelector('button') : this.active ? this.play : null)?.focus({ preventScroll: true });
  }
  private card(c: FilmChapter): HTMLElement {
    return this.sheet(c, c.id === this.chapter, this.saw(c), () => this.jump(c.id));
  }
  /** Der Rundgang durch die eigene Welt hängt neben den Geschichten, auch mitten in einer. */
  private around(): HTMLElement {
    return h('button', { type: 'button', class: 'kapitel rundgang', onclick: () => {
      this.leave(false);
      this.tour = true;
      this.tick();
    } }, h('i', { class: 'klammer' }), h('span', { class: 'blatt' }, drawing(RUNDGANGBILD, 'motiv')), h('span', { class: 'name' }, 'Zeig mir die Welt'));
  }
  private cover(f: FilmEpisode): HTMLElement {
    return this.sheet(f, f === this.episode, f.chapters.every((c) => this.saw(c)), () => this.hang({ episode: f.id, from: true }));
  }
  private saw(c: FilmChapter): boolean {
    return this.ui.memory.film.seen.includes(c.id);
  }
  private sheet({ title, picture }: FilmChapter | FilmEpisode, runs: boolean, seen: boolean, run: () => void): HTMLElement {
    const now = runs && this.state !== 'schluss';
    return h('button', { type: 'button', class: `kapitel${seen ? ' gesehen' : ''}`, 'aria-current': now && 'true', 'aria-label': now ? `${title}, läuft gerade` : seen ? `${title}, schon gesehen` : title, onclick: run },
      h('i', { class: 'klammer' }), h('span', { class: 'blatt' }, drawing(KAPITELBILDER[picture], 'motiv')), h('span', { class: 'name' }, title));
  }
  private end(): void {
    const all = this.ui.view.episodes(), many = all.length > 1, { chapters } = this.episode ?? all[0]!;
    // Immer vier Felder, auch wenn es erst zwei oder drei Bilder gibt.
    const four = (l: readonly { readonly picture: FolgeBild }[]) => [0, 1, 2, 3].map((i) => KAPITELBILDER[l[i < l.length ? i : 3 - i]!.picture]);
    const big = (pics: readonly string[], word: string, run: () => void) => h('button', { type: 'button', class: 'kapitel', onclick: run },
      h('i', { class: 'klammer' }), h('span', { class: 'blatt' }, h('span', { class: `motiv${pics.length > 1 ? ' viele' : ''}`, 'aria-hidden': 'true' }, ...pics.map((p) => drawing(p))), h('span', { class: 'name' }, word)));
    this.endEl.replaceChildren(h('div', { class: 'leine' },
      // „Noch einmal“ heißt hier: die ganze Geschichte. Das letzte Kapitel allein findet man bei den Kapiteln.
      big([SCHLUSSBILDER.nochmal], 'Noch einmal', () => this.start()),
      many ? big(four(all), 'Filme', () => this.openWall()) : chapters.length > 1 && big(four(chapters), 'Kapitel', () => this.hang({ episode: (this.episode ?? all[0]!).id, from: true })),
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
    if (!s && this.tour) {
      this.tour = false;
      this.ui.view.order({ kind: 'film' });
    }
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
    const c = this.episode?.chapters.find((q) => q.id === this.chapter);
    if (c && this.shown !== c.id) {
      this.shown = c.id;
      for (const e of [this.stamp, this.thumb, this.leadPic]) e.replaceChildren(drawing(KAPITELBILDER[c.picture]));
    }
  }
}
/** Der wievielte unserer Einträge das ist, 0: keiner */
const depth = (state: unknown): number => Number((state as { folge?: number | boolean } | null)?.folge ?? 0);
export type FolgeRest = Rest;
