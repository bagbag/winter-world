import type { Happening, Mode, Ref, RegionId, Target } from '../contract.ts';
import { t } from '../sprache/index.ts';
import { attr, drawing, h, Rows, text } from './dom.ts';
import { icon, picture, sign } from './icons.ts';
import { tuck, type Box } from './layout.ts';
import { dorthin, face, type Notice, type Ui } from './shell.ts';

/** Hier hängen keine Schilder. Vom Platz aus schwebten die ferner Häuser vor Kirchenfenstern und Zugwänden. */
const BLANK: readonly Mode['kind'][] = ['film', 'foto', 'mitfahren'];
/** So lange steht am Handy der ganze Name, bis nur noch das Bildzeichen bleibt; `FADE` davon zum Überblenden oder Schrumpfen (ms) */
const NAMED = 3000, FADE = 350;
/** Platz eines Zeichens samt Tippfläche; `EDGE` mehr für den Pfeil am Rand */
const DOT = (rem: number) => Math.max(48, 18 + 20 * rem), EDGE = 8;
type Tape = { ref: Ref; e: HTMLButtonElement; w: number; x: number; y: number; on: boolean; sx: number; sy: number };
/**
 * Prägeband an Ort und Stelle: Gegenden vom Tisch aus, Ortsnamen bei stehender Kamera.
 * Am Handy schrumpft es nach kurzer Zeit auf sein Bildzeichen und tritt zurück, solange sich das Bild bewegt. Vorgelesen wird immer der Name.
 */
export class Labels {
  readonly el = h('div', { class: 'schilder' });
  private ui: Ui;
  private stage = '';
  private tapes: Tape[] = [];
  /** Handy: Dort decken neun Namen ein Achtel des Bildes. Ein Computer mit großer Schrift ist ähnlich schmal, soll sie aber behalten. */
  private phone = matchMedia('(pointer: coarse) and (max-width: 44.9375em), (pointer: coarse) and (max-height: 31.25em) and (orientation: landscape)');
  /** Schriftgröße gegenüber der üblichen; Bänder wachsen mit */
  private rem = 1;
  private still = 0;
  private last = 0;
  /** So lange bleiben die Namen noch stehen; bis -FADE wird geschrumpft */
  private named = 0;
  /** Gegend, in der das Bild zuletzt stand, und ob es seitdem jemand mit dem Finger verschoben hat */
  private region: RegionId | null = null;
  private pulled = false;
  constructor(ui: Ui) {
    this.ui = ui;
  }
  private build(blank: boolean): void {
    const { view, world } = this.ui, a = world.atlas;
    const all = blank ? [] : this.stage === 'tisch' ? a.regions : this.stage === 'region' ? a.places.filter((p) => p.rank === 1) : [];
    this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;
    this.named = NAMED;
    this.tapes = all.map((p) => ({ ref: p.id, w: (t(p.name).length * 9 + 52) * this.rem, x: 0, y: 0, on: false, sx: 0, sy: 0, e: h('button', { type: 'button', class: 'band ort', tabindex: '-1', onclick: () => view.activate(p.id) }, drawing(sign(p.sign)), h('span', {}, p.name)) }));
    for (const t of this.tapes) t.e.style.setProperty('--w', `${t.w}px`);
    this.el.replaceChildren(...this.tapes.map((t) => t.e));
  }
  private made = '';
  private put(t: Tape, x: number, y: number): void {
    if (Math.hypot(x - t.x, y - t.y) <= 0.5) return;
    t.x = x;
    t.y = y;
    t.e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  }
  /** Ob sich das Bild seit dem letzten Mal bewegt hat. Verglichen wird die Lage in der Welt: Ein Schild weicht auch aus, wenn sie steht. */
  private moved(t: Tape, s: { x: number; y: number }): boolean {
    if (Math.hypot(s.x - t.sx, s.y - t.sy) <= 0.5) return false;
    t.sx = s.x;
    t.sy = s.y;
    return true;
  }
  /** Vom ganzen Tisch aus fehlt keine Gegend: Was außerhalb liegt, steht mit Pfeil am Rand. */
  private regions(edge: Box, taken: readonly Box[], small: boolean): boolean {
    const seen = this.tapes.map((t) => ({ t, s: this.ui.view.onScreen(t.ref) })).filter((q) => q.s !== null).sort((a, b) => Number(a.s!.edge) - Number(b.s!.edge));
    const at = tuck(seen.map(({ t, s }) => ({ x: s!.x, y: s!.y, w: small ? DOT(this.rem) + (s!.edge ? EDGE : 0) : t.w + (s!.edge ? 18 : 0) })), small ? DOT(this.rem) : 16 + 32 * this.rem, edge, taken);
    let moved = false;
    const breit = innerWidth;
    for (const t of this.tapes) t.on = false;
    seen.forEach(({ t, s }, i) => {
      const p = at[i];
      t.on = !!p;
      if (this.moved(t, s!)) moved = true;
      attr(t.e, 'data-rand', s!.edge ? (s!.x < breit / 2 ? 'links' : 'rechts') : null);
      if (s!.edge) t.e.style.setProperty('--richtung', s!.x <= 1 ? '180deg' : s!.x >= breit - 1 ? '0deg' : s!.y <= 1 ? '-90deg' : '90deg');
      if (p) this.put(t, p.x, p.y);
    });
    return moved;
  }
  private places(edge: Box, taken: readonly Box[], small: boolean): boolean {
    const placed: Tape[] = [], tall = small ? DOT(this.rem) : 16 + 32 * this.rem, wide = (t: Tape) => (small ? tall : t.w);
    let moved = false;
    // Erst alle fragen, dann alle rücken: Die Frage liest die Größe des Fensters, und nach jedem gerückten Schild rechnete der Browser dafür die ganze Seite neu aus.
    for (const [t, s] of this.tapes.map((t) => [t, this.ui.view.onScreen(t.ref)] as const)) {
      if (s && this.moved(t, s)) moved = true;
      if (s) this.put(t, s.x, s.y);
      t.on = !!s && !s.edge && t.x > edge.left + wide(t) / 2 && t.x < edge.right - wide(t) / 2 && t.y > edge.top + tall / 2 && t.y < edge.bottom - tall / 2 && placed.length < 6 && !taken.some((b) => t.x + wide(t) / 2 > b.left && t.x - wide(t) / 2 < b.right && t.y + tall / 2 > b.top && t.y - tall / 2 < b.bottom) && !placed.some((q) => Math.abs(q.x - t.x) < (wide(q) + wide(t)) / 2 && Math.abs(q.y - t.y) < tall);
      if (t.on) placed.push(t);
    }
    return moved;
  }
  /** `edge`: das freie Bild. Dahinter läge ein Schild unter der Leiste. `taken`: offene Flächen darin; `knopf`: der runde Pfeil, unter dem auch auf breiten Bildschirmen kein Name verschwinden soll; `seen`: nichts liegt davor; `held`: jemand hält den Tisch fest */
  frame(now: number, edge: Box, taken: readonly Box[], knopf: Box | null, seen: boolean, held: boolean): void {
    const dt = Math.min(100, now - this.last);
    this.last = now;
    const { view, memory, calm } = this.ui, zu = view.zeigtVor !== null, blank = !memory.prefs.names || BLANK.includes(view.mode().kind), made = `${view.stage()}${blank ? 'x' : ''}`;
    if (made !== this.made) {
      this.made = made;
      this.stage = view.stage();
      this.build(blank);
    }
    if (!this.tapes.length) return;
    const phone = this.phone.matches, table = this.stage === 'tisch', small = phone && this.named <= 0;
    const moved = table ? this.regions(edge, taken, small) : this.places(edge, phone ? taken : knopf ? [knopf] : [], small);
    const rested = this.still > 350;
    this.still = moved ? 0 : this.still + dt;
    const rests = this.still > 350;
    if (moved && held) this.pulled = true;
    if (rests && !rested) {
      // Eine Reise in die Nachbargegend bleibt auf derselben Höhe und baut nichts neu, zeigt aber lauter neue Namen.
      const { region } = view.where();
      if (region !== this.region && !this.pulled) this.named = NAMED;
      this.region = region;
      this.pulled = false;
    }
    if (phone) {
      // Wer schon gelesen hat und weiterschiebt, bekommt danach nur noch die Zeichen.
      if (moved && held && this.named < NAMED) this.named = -FADE;
      else if (seen && !zu && rests && this.named > -FADE) this.named -= dt;
    }
    // Wer einer Überraschung zusieht, sieht den Himmel frei.
    this.el.toggleAttribute('data-schaut', zu);
    this.el.toggleAttribute('data-klein', small);
    this.el.toggleAttribute('data-schrumpft', small && this.named > -FADE);
    // Bei „Weniger Bewegung“ verschwindet der Name erst ganz, dann erscheint das Zeichen.
    this.el.toggleAttribute('data-weicht', phone && (!rests || (calm && !small && this.named < FADE)));
    for (const t of this.tapes) t.e.classList.toggle('da', t.on && (rests || phone || table));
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
      if (w) ui.view.order(dorthin(ui.view, w));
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
  /** Bleibt im freien Bild: `edge` ist der Rand, den die Oberfläche übrig lässt, `knopf` ein Knopf unten rechts darin. */
  frame(edge: Box, knopf: Box | null): void {
    const s = this.what && this.ui.view.onScreen(this.what.at);
    if (!s) return;
    const m = this.reach, x = Math.min(edge.right - m, Math.max(edge.left + m, s.x)), y = Math.min((knopf && x > knopf.left - m ? knopf.top : edge.bottom) - m, Math.max(edge.top + m, s.y));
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
  private to: Notice['go'] | null = null;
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
      if (this.to) ui.view.order(typeof this.to === 'string' ? { kind: 'reisen', to: this.to } : dorthin(ui.view, this.to));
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
  private grob = true;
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
    // Vorleser setzen den Fokus auch ohne Taste. Wer schon darin steht, behält seinen Knopf, alles Verdeckte ringsum verschwindet.
    this.el.addEventListener('focusin', () => this.grob && this.frage(false));
  }
  tick(now: number): void {
    if (now < this.next || this.el.contains(document.activeElement)) return;
    this.next = now + 1000;
    // Ob ein Vorleser mitliest, weiß niemand, die Liste muss also immer stimmen. Auf das Bild zu warten kostet manche Geräte aber jedes Mal einen Ruckler.
    this.frage(true);
  }
  /** Gleich kommt der Fokus vielleicht hier an. Dann zählt nur, was man wirklich sieht. */
  genau(): void {
    if (!this.el.inert && !this.el.contains(document.activeElement)) this.frage(false);
  }
  private frage(grob: boolean): void {
    this.grob = grob;
    this.rows.set(this.ui.view.inSight(12, grob));
  }
}
