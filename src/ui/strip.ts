import type { Happening, Prefs } from '../contract.ts';
import { attr, drawing, h, text } from './dom.ts';
import { icon, type IconName } from './icons.ts';
import { clockText, type PanelName, type Ui } from './shell.ts';
import { istGroß } from './vollbild.ts';

/** Eine Kachel des Stellpults: Leuchtschlitz im Gleis, Zeichen, Wort. */
export function tile(pic: IconName | '', word: string, click: () => void, cls = ''): HTMLButtonElement {
  const b = h('button', { type: 'button', class: `taste ${cls}`, onclick: click }, h('i', { class: 'schlitz' }));
  if (pic) b.append(drawing(icon(pic)));
  b.append(h('span', { class: 'wort' }, word));
  return b;
}
/** Knöpfe für die Sprache. Jede heißt in sich selbst, sonst fände sie nicht, wer die andere nicht liest. */
export const languages = (choose: (l: Prefs['sprache']) => void, all: readonly Prefs['sprache'][], cls = 'blech') => all.map((v) => ({
  v, b: h('button', { type: 'button', class: cls, 'data-sprache': v, ...(v !== 'auto' && { lang: v }), onclick: () => choose(v) }, v === 'auto' ? 'Wie der Browser' : document.createTextNode(v === 'de' ? 'Deutsch' : 'English')),
}));
/** Ein einfacher Link statt des fertigen Skripts von Ko-fi: So erfährt Ko-fi erst beim Klick von jemandem. */
export const kofi = (word: string) => h('a', { class: 'kofi', href: 'https://ko-fi.com/patrick_h', target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Auf Ko-fi unterstützen' }, drawing(icon('tasse')), h('span', {}, word));
export function setPic(b: HTMLElement, pic: IconName): void {
  if (b.dataset.pic === pic) return;
  b.dataset.pic = pic;
  b.querySelector('.bild')!.innerHTML = icon(pic);
}

/** Die Leiste am Bildrand */
export class Strip {
  readonly el: HTMLElement;
  readonly tiles: Record<'uhr' | 'karte' | 'tour' | 'spiel' | 'film' | 'heft' | 'ton' | 'voll' | 'pult' | 'mein' | 'rot', HTMLButtonElement>;
  /** Dieselben Schalter für Ton und Vollbild, wo die Leiste keinen Platz für sie hat: am Handy, auf einem Platz und in einer Folge. Stehen allein in der Ecke. */
  readonly corner: HTMLElement;
  private eckTon: HTMLButtonElement;
  private eckVoll: HTMLButtonElement;
  private ui: Ui;
  private time = h('b', { class: 'ziffern' });
  private day = h('span', { class: 'wort' });
  private sky = h('span', { class: 'bild himmel', 'aria-hidden': 'true' });

  constructor(ui: Ui) {
    this.ui = ui;
    const flip = (p: PanelName) => () => ui.open(ui.panel === p ? null : p);
    this.tiles = {
      uhr: h('button', { type: 'button', class: 'taste uhr', onclick: flip('uhr') }, h('i', { class: 'schlitz' }), this.time, h('span', { class: 'unten' }, this.sky, this.day)),
      karte: tile('karte', 'Karte', flip('karte')),
      tour: tile('tour', 'Tour', () => ui.rundgang(), 'tour'),
      spiel: tile('spielen', 'Spielen', flip('spiel')),
      film: tile('film', 'Film', () => ui.film()),
      heft: tile('heft', 'Heft', flip('heft'), 'selten'),
      ton: tile('stumm', 'Ton', () => ui.setSound(!ui.sound.on), 'breit'),
      voll: tile('groß', 'Vollbild', () => ui.vollbild?.(), 'breit'),
      pult: tile('pult', 'Pult', flip('pult')),
      mein: tile('geschenk', 'Meins', () => {
        const q = this.mein;
        if (q) ui.view.order({ kind: 'reisen', to: q.at });
      }, 'meins'),
      rot: h('button', { type: 'button', class: 'taste rot', 'aria-label': 'Überraschung auslösen', title: 'Irgendetwas passiert', onclick: () => ui.surprise() }, h('i', { class: 'schlitz' }), h('span', { class: 'knauf' })),
    };
    const ecke = (pic: IconName, name: string, click: () => void) => h('button', { type: 'button', class: 'taste ohne', 'aria-label': name, onclick: click }, drawing(icon(pic)));
    this.eckTon = ecke('stumm', 'Ton', () => ui.setSound(!ui.sound.on));
    this.eckVoll = ecke('groß', 'Vollbild', () => ui.vollbild?.());
    this.corner = h('div', { class: 'ecke' }, this.eckTon, this.eckVoll);
    this.tiles.voll.hidden = this.eckVoll.hidden = !ui.vollbild;
    this.tiles.mein.hidden = true;
    attr(this.tiles.tour, 'aria-label', 'Tour: Zeig mir die Welt');
    this.el = h('nav', { class: 'leiste', 'aria-label': 'Stellpult' }, ...Object.values(this.tiles));
    // Nach einem Klick mit Zeiger soll die Leertaste wieder den Rundgang schalten und nicht dieselbe Kachel.
    for (const el of [this.el, this.corner]) el.addEventListener('click', (e) => {
      if (e.detail > 0 && el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    });
  }
  /** Was dem Zuschauer gehört. Ein Tipp führt immer dorthin zurück. */
  private get mein(): Happening | undefined {
    return this.ui.world.happenings().find((q) => q.mein);
  }
  tick(): void {
    const { world, view, panel, sound, news, memory } = this.ui, c = world.clock(), t = this.tiles;
    text(this.time, clockText(c.hour));
    text(this.day, `Tag ${c.day}`);
    const w = c.weather === 'klar' && c.night > 0.5 ? 'nacht' : c.weather;
    if (this.sky.dataset.pic !== w) {
      this.sky.dataset.pic = w;
      this.sky.innerHTML = icon(w);
    }
    attr(t.uhr, 'aria-label', `Uhr und Wetter. ${clockText(c.hour)}, Tag ${c.day}`);
    for (const p of ['uhr', 'karte', 'spiel', 'heft', 'pult'] as const) attr(t[p], 'aria-expanded', String(panel === p));
    attr(t.tour, 'aria-pressed', String(view.tour));
    t.film.hidden = !view.episodes().length;
    // Kein Film beginnt von selbst. Wer noch keinen kennt, sieht hier einen feinen Rahmen; bis er einmal an der Filmwand war, atmet auch das Zeichen. Ohne Lampe: Die gehört dem, was läuft.
    const neu = !memory.film.seen.length;
    attr(t.film, 'aria-label', neu ? 'Film, noch keinen gesehen' : 'Film');
    t.film.classList.toggle('winkt', neu);
    t.film.classList.toggle('atmet', neu && !memory.book.hints.includes('filmwand'));
    for (const b of [t.ton, this.eckTon]) {
      attr(b, 'aria-pressed', String(sound.on));
      setPic(b, sound.on ? 'ton' : 'stumm');
    }
    for (const b of [t.voll, this.eckVoll]) {
      attr(b, 'aria-pressed', String(istGroß()));
      setPic(b, istGroß() ? 'klein' : 'groß');
    }
    const { mein } = this;
    t.mein.hidden = !mein;
    if (mein) attr(t.mein, 'aria-label', mein.text), t.mein.classList.toggle('neu', mein.mein === 'ruft');
    const special = world.happenings().some((q) => q.weight >= 5);
    this.lamp(t.karte, special, 'Karte', 'irgendwo geschieht etwas');
    this.lamp(t.heft, news, 'Heft', 'Neues');
    // Auf schmalen Handys liegt das Heft im Pult.
    this.lamp(t.pult, news && !t.heft.offsetWidth && !this.el.hidden, 'Pult', 'Neues im Heft');
  }
  private lamp(b: HTMLElement, on: boolean, name: string, why: string): void {
    b.classList.toggle('neu', on);
    attr(b, 'aria-label', on ? `${name}, ${why}` : name);
  }
}
