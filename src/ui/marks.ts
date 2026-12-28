import type { Happening, Mode, Ref, Target } from '../contract.ts';
import { t } from '../sprache/index.ts';
import { attr, drawing, h, Rows, text } from './dom.ts';
import { icon, picture, sign } from './icons.ts';
import { tuck, type Box } from './layout.ts';
import { face, type Notice, type Ui } from './shell.ts';

/** Hier hängen keine Schilder. Vom Platz aus schwebten die ferner Häuser vor Kirchenfenstern und Zugwänden. */
const BLANK: readonly Mode['kind'][] = ['film', 'foto', 'mitfahren'];
/** Prägeband an Ort und Stelle: Gegenden vom Tisch aus, Ortsnamen bei stehender Kamera. */
export class Labels {
  readonly el = h('div', { class: 'schilder' });
  private ui: Ui;
  private stage = '';
  private tapes: { ref: Ref; e: HTMLButtonElement; w: number; x: number; y: number; on: boolean }[] = [];
  private still = 0;
  private last = 0;
  constructor(ui: Ui) {
    this.ui = ui;
  }
  private build(): void {
    const { view, world } = this.ui, a = world.atlas;
    const all = BLANK.includes(view.mode().kind) ? [] : this.stage === 'tisch' ? a.regions : this.stage === 'region' ? a.places.filter((p) => p.rank === 1) : [];
    this.tapes = all.map((p) => ({ ref: p.id, w: t(p.name).length * 9 + 52, x: 0, y: 0, on: false, e: h('button', { type: 'button', class: 'band ort', tabindex: '-1', onclick: () => view.activate(p.id) }, drawing(sign(p.sign)), h('span', {}, p.name)) }));
    this.el.replaceChildren(...this.tapes.map((t) => t.e));
  }
  private made = '';
  private put(t: (typeof this.tapes)[number], x: number, y: number): boolean {
    if (Math.hypot(x - t.x, y - t.y) <= 0.5) return false;
    t.x = x;
    t.y = y;
    t.e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    return true;
  }
  /** Vom ganzen Tisch aus fehlt keine Gegend: Was außerhalb liegt, steht mit Pfeil am Rand. */
  private regions(edge: Box, taken: readonly Box[]): void {
    const seen = this.tapes.map((t) => ({ t, s: this.ui.view.onScreen(t.ref) })).filter((q) => q.s !== null).sort((a, b) => Number(a.s!.edge) - Number(b.s!.edge));
    const at = tuck(seen.map(({ t, s }) => ({ x: s!.x, y: s!.y, w: t.w + (s!.edge ? 18 : 0) })), 48, edge, taken);
    for (const t of this.tapes) t.on = false;
    seen.forEach(({ t, s }, i) => {
      const p = at[i];
      t.on = !!p;
      attr(t.e, 'data-rand', s!.edge ? (s!.x < innerWidth / 2 ? 'links' : 'rechts') : null);
      if (p) this.put(t, p.x, p.y);
    });
  }
  /** `edge`: das freie Bild. Dahinter läge ein Schild unter der Leiste. `taken`: offene Flächen darin */
  frame(now: number, edge: Box, taken: readonly Box[]): void {
    const dt = now - this.last;
    this.last = now;
    const { view } = this.ui, m = view.mode().kind, made = `${view.stage()}${BLANK.includes(m) ? 'x' : ''}`;
    if (made !== this.made) {
      this.made = made;
      this.stage = view.stage();
      this.build();
    }
    if (!this.tapes.length) return;
    if (this.stage === 'tisch') {
      this.regions(edge, taken);
      for (const t of this.tapes) t.e.classList.toggle('da', t.on);
      return;
    }
    let moved = false;
    const placed: typeof this.tapes = [];
    for (const t of this.tapes) {
      const s = view.onScreen(t.ref), vis = !!s && !s.edge;
      if (s && this.put(t, s.x, s.y)) moved = true;
      t.on = vis && t.x > edge.left + t.w / 2 && t.x < edge.right - t.w / 2 && t.y > edge.top + 24 && t.y < edge.bottom - 24 && placed.length < 6 && !placed.some((q) => Math.abs(q.x - t.x) < (q.w + t.w) / 2 && Math.abs(q.y - t.y) < 48);
      if (t.on) placed.push(t);
    }
    this.still = moved ? 0 : this.still + dt;
    for (const t of this.tapes) t.e.classList.toggle('da', this.still > 350 && t.on);
  }
}

/** Höchstens eine Signallampe am Rand, in Richtung des Geschehens. */
export class Beacon {
  readonly el: HTMLButtonElement;
  private ui: Ui;
  private what: Happening | null = null;
  private next = 0;
  private seen = new Set<string>();
  private since = 0;
  /** Halbe Breite samt Pfeil; im Takt gemessen, damit frame() kein Layout liest */
  private reach = 44;
  constructor(ui: Ui) {
    this.ui = ui;
    this.el = h('button', { type: 'button', class: 'randlampe', hidden: true, onclick: () => {
      const w = this.what;
      this.set(null);
      if (w) ui.view.order({ kind: 'reisen', to: w.at });
    } }, h('i', { 'aria-hidden': 'true' }), h('span', { class: 'pfeil', 'aria-hidden': 'true' }));
  }
  private set(w: Happening | null): void {
    this.what = w;
    this.el.hidden = !w;
    if (w) attr(this.el, 'aria-label', `Dort geschieht etwas: ${w.text}. Hinreisen`);
  }
  /** `film`: Der Rundgang gehört dem Bild, dort genügt ein kurzer Hinweis. */
  tick(now: number, allowed: boolean, film: boolean): void {
    const list = this.ui.world.happenings().filter((q) => q.weight >= 5).sort((a, b) => b.weight - a.weight);
    for (const id of this.seen) if (!list.some((q) => q.id === id)) this.seen.delete(id);
    if (this.what && (!allowed || (film && now - this.since > 8000) || !list.some((q) => q.id === this.what!.id) || !this.ui.view.onScreen(this.what.at)?.edge)) this.set(null);
    if (this.what) this.reach = this.el.offsetWidth / 2 + 18;
    if (this.what || !allowed) return;
    // Kleineres wartet anderthalb Minuten, Besonderes ist bis dahin vorbei.
    const w = list.find((q) => (q.weight >= 6 || now >= this.next) && !this.seen.has(q.id) && this.ui.view.onScreen(q.at)?.edge);
    if (!w) return;
    this.seen.add(w.id);
    this.next = now + 90_000;
    this.since = now;
    this.set(w);
  }
  /** Bleibt im freien Bild: `edge` ist der Rand, den die Oberfläche übrig lässt. */
  frame(edge: Box): void {
    const s = this.what && this.ui.view.onScreen(this.what.at);
    if (!s) return;
    const m = this.reach, x = Math.min(edge.right - m, Math.max(edge.left + m, s.x)), y = Math.min(edge.bottom - m, Math.max(edge.top + m, s.y));
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    const a = Math.atan2(s.y - innerHeight / 2, s.x - innerWidth / 2);
    this.el.style.setProperty('--richtung', `${a.toFixed(2)}rad`);
  }
}

/** Zettel mit einem Satz und Prägeband mit einem Namen, unten links über der Fahrkarte */
export class Slips {
  readonly el: HTMLElement;
  readonly live = h('div', { class: 'nurlaut', role: 'status' });
  private ui: Ui;
  private title = h('span', { class: 'band' });
  private pic = h('span', { class: 'bild', 'aria-hidden': 'true' });
  private words = h('p', {});
  private go: HTMLButtonElement;
  private slip: HTMLElement;
  private caption: HTMLButtonElement;
  private to: Ref | null = null;
  private about: Ref | null = null;
  private slipEnd = 0;
  private capEnd = 0;
  /** Unterschrift, die auf das Ende eines Zettels wartet. */
  private due = false;
  private stays = false;
  /** Der Zeiger kam nach dem Erscheinen dorthin. Wer nur zufällig dort liegt, hält den Zettel nicht fest. */
  private held = false;
  constructor(ui: Ui) {
    this.ui = ui;
    this.go = h('button', { type: 'button', class: 'druck haupt', onclick: () => {
      this.slip.hidden = true;
      if (this.to) ui.view.order({ kind: 'reisen', to: this.to });
    } }, drawing(icon('hin')), h('span', {}, 'Hinreisen'));
    this.slip = h('div', { class: 'zettel', hidden: true }, this.title, h('div', {}, this.pic, this.words, this.go));
    this.caption = h('button', { type: 'button', class: 'band unterschrift', hidden: true, onclick: () => this.about && ui.view.activate(this.about) }, h('span', {}));
    this.el = h('div', { class: 'zettelplatz' }, this.caption, this.slip);
    this.el.addEventListener('pointermove', (e) => { this.held ||= !!(e.movementX || e.movementY); });
    this.el.addEventListener('pointerleave', () => { this.held = false; });
  }
  get busy(): boolean {
    return !this.slip.hidden;
  }
  say(n: Notice): void {
    text(this.title, n.title ?? '');
    this.title.hidden = !n.title;
    text(this.words, n.text);
    this.words.hidden = !n.text;
    this.pic.innerHTML = n.icon ? icon(n.icon) : '';
    this.pic.hidden = !n.icon;
    this.to = n.go ?? null;
    this.stays = !!n.stays;
    this.go.hidden = !n.go;
    this.slip.classList.toggle('nurband', !n.text && !n.icon && !n.go);
    this.slip.hidden = this.held = false;
    this.caption.hidden = true;
    // Lesezeit nach Länge, wenn nichts anderes verlangt ist
    this.slipEnd = performance.now() + (n.sec ?? 3 + n.text.length * 0.06) * 1000;
    if (!n.quiet) text(this.live, `${n.title ? `${n.title}. ` : ''}${n.text}`);
  }
  film(about: Ref | null, words: string | null): void {
    this.about = about;
    const f = about && face(this.ui.world, about), t = words ?? (f ? f.name : '');
    this.caption.hidden = true;
    text(this.caption.firstElementChild as HTMLElement, t);
    this.due = !!t;
    this.tick(performance.now());
  }
  clearCaption(): void {
    this.due = false;
    this.caption.hidden = true;
  }
  /** `chosen`: Eine Auswahl räumt auf, lässt aber stehen, was zu ihr gehört. */
  clear(chosen = false): void {
    if (!chosen || !this.stays) this.slip.hidden = true;
    this.clearCaption();
  }
  tick(now: number): void {
    const hold = this.el.contains(document.activeElement) || (this.held && this.el.matches(':hover'));
    if (!hold && now > this.slipEnd) this.slip.hidden = true;
    if (!hold && now > this.capEnd) this.caption.hidden = true;
    if (this.due && this.slip.hidden) {
      this.due = this.caption.hidden = this.held = false;
      this.capEnd = now + 4000;
    }
  }
}

/** Alles Anfassbare im Bild als echte Knöpfe, sichtbar bei Tastaturfokus. */
export class InSight {
  readonly el: HTMLElement;
  private ui: Ui;
  private rows: Rows<{ target: Target; label: string }>;
  private next = 0;
  constructor(ui: Ui) {
    this.ui = ui;
    const ul = h('ul', {});
    this.rows = new Rows(ul, (q) => q.target, (q) => h('li', {}, h('button', { type: 'button', class: 'blech', onclick: () => ui.view.activate(q.target), onfocus: () => ui.view.highlight(q.target), onblur: () => ui.view.highlight(null) }, drawing(q.target === 'boden' ? icon('schneeball') : q.target === 'baum' ? sign('tanne') : ''), h('span', {}))), (e, q) => {
      text(e.querySelector('button')!.lastElementChild as HTMLElement, q.label);
      if (q.target.includes(':') && !e.dataset.pic) {
        e.dataset.pic = '1';
        const f = face(ui.world, q.target as Ref);
        if (f) e.querySelector('.bild')!.replaceWith(drawing(f.picture ? picture(f.picture) : ''));
      }
    });
    this.el = h('nav', { class: 'insicht', 'aria-label': 'In Sicht' }, h('h2', {}, 'In Sicht'), ul);
  }
  tick(now: number): void {
    if (now < this.next || this.el.contains(document.activeElement)) return;
    this.next = now + 1000;
    this.rows.set(this.ui.view.inSight(12));
  }
}
