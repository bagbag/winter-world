import type { BoardEntry, BoardPicture } from '../contract.ts';
import { attr, drawing, h, Rows, text } from './dom.ts';
import { icon } from './icons.ts';
import { openFrom, type Panel, type Ui } from './shell.ts';
import { FOTOBILD, SPIELBILDER, zifferblatt } from './spiel-bilder.ts';

/** Spieltafel: alles, wo man hinein, mitfahren oder etwas ausprobieren kann, als Bilder. Ein Tipp bringt hin. Was gerade nicht geht, zeigt eine Uhr und geht trotzdem. Was gerade läuft, leuchtet, und ein Tipp bringt hin. */
export class PlayPanel implements Panel {
  readonly el: HTMLElement;
  private ui: Ui;
  private foto: HTMLButtonElement;
  private groups: { group: BoardEntry['group']; rows: Rows<BoardEntry> }[];

  constructor(ui: Ui) {
    this.ui = ui;
    const card = (svg: string, run: () => void) => h('button', { type: 'button', class: 'spielbild', onclick: run }, h('span', { class: 'motiv' }, drawing(svg), h('i', { class: 'wann', 'aria-hidden': 'true' })), h('b', {}), h('small', {}));
    const list = (group: BoardEntry['group'], word: string, more?: HTMLElement) => {
      const ul = h('ul', { class: 'spiele' });
      const rows = new Rows<BoardEntry>(ul, (e) => e.picture, (e) => h('li', {}, Object.assign(card(SPIELBILDER[e.picture], () => this.play(e.picture)), { value: e.picture })), (e, q) => this.patch(e.firstElementChild as HTMLElement, q));
      return { group, rows, box: h('section', {}, h('h3', {}, word), h('div', { class: 'spielreihe' }, ul, more ?? null)) };
    };
    const foto = (this.foto = card(FOTOBILD, () => ui.photo(true)));
    foto.value = 'foto';
    text(foto.querySelector('b')!, 'Foto machen');
    foto.querySelector('small')!.hidden = foto.querySelector<HTMLElement>('.wann')!.hidden = true;
    const lists = [list('mitfahren', 'Mitfahren'), list('besuchen', 'Besuchen'), list('tun', 'Ausprobieren', foto), list('staunen', 'Überraschungen')];
    this.groups = lists;
    this.el = h('div', { class: 'spieltafel' }, ...lists.map((l) => l.box));
  }
  /** Zurück auf der Tafel: der Eintrag, von dem man kommt */
  zeige(picture: BoardPicture | 'foto'): void {
    this.el.querySelector<HTMLElement>(`.spielbild[value='${picture}']`)?.focus({ preventScroll: true });
  }
  /** Zug und Bus wechseln, darum zählt der Eintrag im Augenblick des Tippens. */
  private play(p: BoardPicture): void {
    const e = this.ui.view.board().find((q) => q.picture === p);
    if (e) this.ui.play(e);
  }
  /** Was gerade gespielt wird und was man schon kennt */
  private merke(b: HTMLElement, picture: BoardPicture | 'foto'): void {
    const jetzt = this.ui.spielt === picture || this.ui.view.zeigtVor === picture;
    if (jetzt && !b.hasAttribute('aria-current')) b.scrollIntoView({ block: 'nearest' });
    attr(b, 'aria-current', jetzt ? 'true' : null);
    b.classList.toggle('bekannt', this.ui.memory.book.hints.includes(`spiel:${picture}`));
  }
  private patch(b: HTMLElement, { name, verb, later, picture, läuft }: BoardEntry): void {
    this.merke(b, picture);
    const when = läuft ? 'läuft gerade' : later ? openFrom(later) : '', dial = b.querySelector<HTMLElement>('.wann')!, small = b.querySelector('small')!, pic = !later ? '' : 'hour' in later ? String(later.hour) : 'gleich';
    text(b.querySelector('b')!, name);
    text(small, when);
    small.hidden = !when;
    dial.hidden = !later;
    b.classList.toggle('läuft', !!läuft);
    b.classList.toggle('später', !!later);
    attr(b, 'aria-label', läuft ? `${name}, läuft gerade. Ein Tipp bringt dich hin` : !later ? (name === verb ? name : `${name}: ${verb}`) : 'hour' in later ? `${name}, ${when}. Ein Tipp stellt die Uhr dorthin` : `${name}. ${later.why}`);
    if (dial.dataset.pic === pic) return;
    dial.dataset.pic = pic;
    dial.innerHTML = !later ? '' : 'hour' in later ? zifferblatt(later.hour) : icon('warten');
  }
  opened(): void {}
  tick(): void {
    const all = this.ui.view.board();
    for (const g of this.groups) g.rows.set(all.filter((e) => e.group === g.group));
    this.merke(this.foto, 'foto');
  }
}
