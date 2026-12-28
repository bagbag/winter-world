import type { Paper, PersonId, Ref, Sign } from '../contract.ts';
import { attr, drawing, h, text } from './dom.ts';
import { icon, picture, sign, type IconName } from './icons.ts';
import { clockText, face, openStories, WEATHER, type Panel, type Ui } from './shell.ts';

export type Tab = 'zeitung' | 'geschichten' | 'bekannte' | 'funde' | 'kalender';
const TABS: [Tab, string, IconName][] = [['zeitung', 'Zeitung', 'zeitung'], ['geschichten', 'Geschichten', 'geschichten'], ['bekannte', 'Bekannte', 'bekannte'], ['funde', 'Funde', 'funde'], ['kalender', 'Kalender', 'kalender']];
export const paperKey = (p: Paper): string => `${p.day}:${p.lead.text}`;

/** Bastelheft: fünf Register auf Bausatzpapier. Füllt sich beim Zuschauen. */
export class BookPanel implements Panel {
  readonly el: HTMLElement;
  private ui: Ui;
  tab: Tab;
  private tabs: Record<string, HTMLButtonElement> = {};
  private page = h('div', { class: 'seite', role: 'tabpanel', id: 'heftseite', tabindex: '-1' });
  private issue = 0;
  private drawn = '';

  constructor(ui: Ui, tab: Tab = 'zeitung') {
    this.ui = ui;
    this.tab = tab;
    const bar = h('div', { class: 'register', role: 'tablist', 'aria-label': 'Register' }, ...TABS.map(([k, name, pic]) => (this.tabs[k] = h('button', { type: 'button', role: 'tab', id: `reg-${k}`, 'aria-controls': 'heftseite', onclick: () => this.turn(k) }, drawing(icon(pic)), h('span', {}, name)))));
    bar.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const i = (TABS.findIndex((t) => t[0] === this.tab) + d + TABS.length) % TABS.length;
      this.turn(TABS[i]![0]);
      this.tabs[this.tab]!.focus();
    });
    this.el = h('div', { class: 'heft' }, bar, this.page);
  }
  private turn(t: Tab): void {
    this.tab = t;
    this.issue = 0;
    this.drawn = '';
    this.tick();
    this.page.scrollTop = 0;
  }
  opened(): void {
    this.drawn = '';
    this.tick();
  }
  /** Seiten ändern sich selten. Neu gezeichnet wird nur, wenn sich ihr Inhalt wirklich geändert hat. */
  tick(now = false): void {
    const { world, memory } = this.ui, b = memory.book;
    for (const [k, e] of Object.entries(this.tabs)) {
      attr(e, 'aria-selected', String(k === this.tab));
      attr(e, 'tabindex', k === this.tab ? '0' : '-1');
    }
    attr(this.page, 'aria-labelledby', `reg-${this.tab}`);
    const state = { zeitung: () => [this.issue, world.papers().map(paperKey)], geschichten: () => openStories(this.ui).map((s) => [s.id, s.beats.length, s.open]), bekannte: () => b.known, funde: () => b.finds, kalender: () => [b.doors, world.doors().map((d) => d.available)] }[this.tab]();
    const key = this.tab + JSON.stringify(state);
    if (key !== this.drawn && (now || !this.page.matches(':active'))) {
      const inside = this.page.contains(document.activeElement) && document.activeElement !== this.page;
      this.drawn = key;
      this.page.dataset.tab = this.tab;
      this.page.replaceChildren(...{ zeitung: () => this.paper(), geschichten: () => this.stories(), bekannte: () => this.known(), funde: () => this.finds(), kalender: () => this.calendar() }[this.tab]());
      if (inside) this.page.focus({ preventScroll: true });
    }
    if (this.tab === 'bekannte') for (const e of this.page.querySelectorAll<HTMLElement>('[data-ref]')) text(e.querySelector('small')!, face(world, e.dataset.ref as Ref)?.now ?? '');
  }
  private go(r: Ref): void {
    this.ui.view.order({ kind: 'reisen', to: r });
    if (innerWidth < 900) this.ui.open(null);
  }
  private travel(r: Ref | null, what: string): HTMLElement | null {
    const f = r && face(this.ui.world, r);
    return f && h('button', { type: 'button', class: 'verweis', 'aria-label': `Hinreisen: ${what}`, title: `${f.name}: hinreisen`, onclick: () => this.go(f.ref) }, drawing(picture(f.picture)));
  }
  private empty(pic: IconName, t: string): HTMLElement {
    return h('div', { class: 'leer' }, drawing(icon(pic)), h('p', {}, t));
  }

  private paper(): HTMLElement[] {
    const all = this.ui.world.papers().slice(0, 7), p = all[this.issue];
    if (!p) return [this.empty('zeitung', 'Die erste Ausgabe wird noch gedruckt. Sie kommt am Morgen.')];
    if (this.issue === 0) this.ui.readPaper();
    const w = WEATHER.find((k) => k[0] === p.forecastWeather);
    return [
      all.length > 1 && h('div', { class: 'ausgaben', role: 'group', 'aria-label': 'Ältere Ausgaben' }, ...all.map((q, i) => h('button', { type: 'button', class: 'druck', 'aria-pressed': String(i === this.issue), onclick: () => { this.issue = i; this.tick(true); this.page.scrollTop = 0; } }, i === 0 ? 'Heute' : `Tag ${q.day}`))),
      h('article', { class: 'zeitung' },
        h('header', {}, h('h3', { class: 'titelkopf' }, 'Tischrand-Bote'), h('p', {}, h('span', {}, `Tag ${p.day}`), h('span', {}, p.sky))),
        h('div', { class: 'aufmacher' }, h('h4', {}, p.lead.text), this.travel(p.lead.at, p.lead.text)),
        h('div', { class: 'vorhersage' }, w ? drawing(icon(w[2])) : null, h('div', {}, h('b', {}, 'Für morgen'), h('span', {}, p.forecast))),
        h('div', { class: 'meldungen' }, ...p.items.map((i) => h('div', {}, h('p', {}, i.text), this.travel(i.at, i.text)))), h('p', { class: 'anzeige' }, p.ad)),
    ].filter((e) => e !== false);
  }
  private stories(): HTMLElement[] {
    const l = openStories(this.ui), { world } = this.ui;
    if (!l.length) return [this.empty('geschichten', world.stories().length ? 'Noch keine Geschichte. Tippe jemanden an, dann beginnt eine.' : 'Noch keine Geschichte. Es ist noch nichts passiert, worüber man reden müsste.')];
    return l.map((s) => h('article', { class: 'faden' }, h('h3', {}, s.title),
      h('div', { class: 'gesichter' }, ...s.who.map((r) => face(world, r)).filter((f) => f !== null).map((f) => h('button', { type: 'button', 'aria-label': `${f.name}. Hinreisen`, title: f.name, onclick: () => this.go(f.ref) }, drawing(picture(f.picture))))),
      h('ol', {}, ...s.beats.map((b) => h('li', {}, h('small', {}, `Tag ${b.day}, ${clockText(b.hour)}`), h('div', {}, h('p', {}, b.text), this.travel(b.at, b.text))))), s.open && h('p', { class: 'frage' }, s.open)));
  }
  private known(): HTMLElement[] {
    const l = this.ui.memory.book.known.map((k) => face(this.ui.world, k)).filter((f) => f !== null);
    if (!l.length) return [this.empty('merken', 'Hier stehen alle, die du dir merkst. Tippe dafür auf das Herz einer Fahrkarte.')];
    return [h('ul', { class: 'bekannte' }, ...l.map((f) => h('li', { 'data-ref': f.ref }, h('button', { type: 'button', class: 'zeile', onclick: () => this.go(f.ref) }, drawing(picture(f.picture)), h('span', {}, h('b', {}, f.name), h('small', {}, f.now))),
      h('button', { type: 'button', class: 'verweis', 'aria-label': `${f.name} nicht mehr merken`, title: 'Nicht mehr merken', onclick: () => {
        this.ui.memory.setBook({ known: this.ui.memory.book.known.filter((k) => k !== (f.ref as PersonId)) });
        this.tick(true);
      } }, drawing(icon('gemerkt'))))))];
  }
  private finds(): HTMLElement[] {
    const { world, memory } = this.ui, a = world.atlas, b = memory.book;
    const parts = b.finds.flatMap((f) => { const q = a.finds.find((k) => k.ref === f.ref); return q ? [{ ...q, day: f.day }] : []; });
    const has = new Set<Ref>(b.finds.map((f) => f.ref)), thread = a.thread.some((t) => has.has(t.thing));
    if (!parts.length && !thread) return [this.empty('funde', 'Noch kein Teil gefunden. Schau dich in Ruhe um, sie finden sich von selbst.')];
    const out: HTMLElement[] = [];
    if (thread) {
      const kids: HTMLElement[] = [];
      for (const t of a.thread) {
        if (has.has(t.thing)) kids.push(h('span', { class: 'fadenwort' }, t.word));
        else if (!kids.at(-1)?.classList.contains('garn')) {
          const g = drawing('<svg viewBox="0 0 60 16" preserveAspectRatio="none"><path d="M0 8c8-9 14-7 18 0s10 8 15 0 9-7 13 0 8 5 14 0"/></svg>', 'garn');
          kids.push(g);
        }
      }
      out.push(h('p', { class: 'satz', 'aria-label': `Der rote Faden: ${a.thread.map((t) => (has.has(t.thing) ? t.word : '…')).join(' ').replace(/(… ?)+/g, '… ').trim()}` }, ...kids));
    }
    if (parts.length) out.push(h('ul', { class: 'gießast' }, ...parts.map((p) => h('li', {}, h('button', { type: 'button', class: 'teil', title: 'Hinreisen', onclick: () => this.go(p.ref) }, drawing(sign(p.sign as Sign)), h('b', {}, p.name)), h('p', {}, p.text), h('small', {}, `Tag ${p.day}`)))));
    return out;
  }
  private calendar(): HTMLElement[] {
    const { world, memory, view } = this.ui, been = memory.book.doors;
    return [h('ol', { class: 'türen' }, ...world.doors().map((d) => {
      const open = been.includes(d.n);
      return h('li', {}, h('button', {
        type: 'button', class: `tür t${(d.n * 7) % 3}${open ? ' offen' : ''}${d.available ? '' : ' fest'}`, 'aria-label': open ? `Tür ${d.n}: ${d.title}` : d.available ? `Tür ${d.n} öffnen` : `Tür ${d.n}, öffnet am ${d.n}. Dezember`,
        onclick: () => {
          if (!d.available) return this.ui.say({ icon: 'warten', text: `Diese Tür klemmt noch. Sie öffnet am ${d.n}. Dezember.` });
          memory.add('doors', d.n);
          this.ui.open(null);
          view.order({ kind: 'tür', n: d.n });
          this.ui.say({ title: `${d.n}. ${d.title}`, text: d.text, sec: 11, stays: true });
        },
      }, h('b', {}, String(d.n)), open && drawing(sign(d.sign)), open && h('span', {}, d.title)));
    }))];
  }
}
