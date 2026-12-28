import type { Place, PlaceId, Ref, Region, Thing, XZ } from '../contract.ts';
import { attr, drawing, h, Rows, text } from './dom.ts';
import { icon, picture, sign } from './icons.ts';
import { seat, tuck } from './layout.ts';
import { face, type Face, type Panel, type Ui } from './shell.ts';

const NS = 'http://www.w3.org/2000/svg', TILE = 40;
/** So weit außerhalb des Ausschnitts zeigt die Tafel einen Ort noch am Rand: der Keks auf dem Rahmen ja, das Schaltpult hinter Klemmenau nicht */
const EDGE = 8;
const el = (tag: string, a: Record<string, string>): SVGElement => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(a)) e.setAttribute(k, v);
  return e;
};
const line = (p: readonly XZ[]) => p.map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' ');
type Frame = { x: number; z: number; w: number; d: number };
const box = (p: readonly XZ[]): Frame => {
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x = Math.min(...xs), z = Math.min(...zs);
  return { x, z, w: Math.max(...xs) - x, d: Math.max(...zs) - z };
};
type Pin = Place | Thing;
type Row = Face & { lamp?: boolean };

/** Gleisbild: finden, nicht schauen. Zeichnet sich vollständig aus dem Atlas. */
export class MapPanel implements Panel {
  readonly el: HTMLElement;
  private ui: Ui;
  private input: HTMLInputElement;
  private backB: HTMLButtonElement;
  private board = h('div', { class: 'tafel' });
  private svg = el('svg', { preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  private lit = el('g', { class: 'licht' });
  private trains = el('g', { class: 'züge' });
  private leads = el('g', { class: 'zeiger' });
  private heads = h('div', { class: 'köpfe', 'aria-hidden': 'true' });
  private pins = h('div', { class: 'stellen' });
  private bar: HTMLElement;
  private filmB: HTMLButtonElement;
  private barName = h('b', { tabindex: '-1' });
  private zoom: Region | null = null;
  private frame: Frame;
  private none = h('p', { class: 'leise', hidden: true }, 'So heißt hier niemand. Versuch es mit einem Teil des Namens.');
  private found: HTMLElement;
  private lists: { box: HTMLElement; rows: Rows<Row>; get: () => Row[] }[];
  private hits: Rows<Row>;
  private size = { w: 0, h: 0 };

  constructor(ui: Ui) {
    this.ui = ui;
    const { world, view } = ui, a = world.atlas;
    this.frame = { x: -a.half[0], z: -a.half[1], w: a.half[0] * 2, d: a.half[1] * 2 };
    this.board.style.setProperty('--form', String(this.frame.w / this.frame.d));

    this.input = h('input', { type: 'search', placeholder: 'Wen oder was?', 'aria-label': 'Wen oder was suchst du?', autocomplete: 'off', enterkeyhint: 'search' });
    this.input.addEventListener('input', () => this.search());
    this.input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const first = world.find(this.input.value, 1)[0];
      if (first && this.input.value.trim()) this.pick(first.ref);
    });
    this.backB = h('button', { type: 'button', class: 'blech knapp', onclick: () => view.order({ kind: 'zurück' }) }, drawing(icon('zurück')), h('span', {}));
    const whole = h('button', { type: 'button', class: 'blech knapp', 'aria-label': 'Ganzer Tisch', title: 'Ganzer Tisch', onclick: () => this.go('tisch') }, drawing(icon('tisch')), h('span', {}, 'Ganzer Tisch'));

    this.filmB = h('button', { type: 'button', class: 'blech knapp', 'aria-label': 'Film von hier', title: 'Film von hier', onclick: () => { if (this.zoom) view.order({ kind: 'film', region: this.zoom.id }); ui.open(null); } }, drawing(icon('film')), h('span', {}, 'Film von hier'));
    this.bar = h('div', { class: 'gegend', hidden: true },
      h('button', { type: 'button', class: 'blech nurbild', 'aria-label': 'Ganze Tafel zeigen', onclick: () => this.show(null) }, drawing(icon('zurück'))), this.barName,
      h('button', { type: 'button', class: 'blech an', onclick: () => this.zoom && this.go(this.zoom.id) }, drawing(icon('hin')), h('span', {}, 'Hinreisen')),
      this.filmB);

    // Tafel: Kacheln, Gegenden, Wasser, Gleise
    const f = this.frame, id = 'kachelraster';
    const defs = el('defs', {}), pat = el('pattern', { id, width: String(TILE), height: String(TILE), x: String(f.x), y: String(f.z), patternUnits: 'userSpaceOnUse' });
    pat.append(el('rect', { width: String(TILE), height: String(TILE), class: 'fuge' }), el('rect', { x: '.8', y: '.8', width: String(TILE - 1.6), height: String(TILE - 1.6), rx: '1.5', class: 'kachel' }));
    defs.append(pat);
    this.svg.append(defs, el('rect', { x: String(f.x), y: String(f.z), width: String(f.w), height: String(f.d), fill: `url(#${id})` }));
    a.regions.forEach((r, i) => this.svg.append(el('polygon', { points: line(r.outline), class: `gegend g${i % 3}` })));
    for (const w of a.water) this.svg.append(el('polygon', { points: line(w), class: 'wasser' }));
    this.svg.append(this.lit);
    for (const c of ['bett', 'gleis']) for (const t of a.tracks) this.svg.append(el('polyline', { points: line(t), class: c }));
    this.svg.append(this.trains, this.leads);
    this.board.append(this.svg, this.heads, this.pins);

    const row = (r: Row) => h('li', {}, h('button', { type: 'button', class: 'zeile', onclick: () => this.pick(r.ref) }, h('i', { class: 'schlitz' }), drawing(picture(r.picture)), h('span', {}, h('b', {}, r.name), h('small', {}))));
    const patch = (e: HTMLElement, r: Row) => {
      const s = e.querySelector('small')!;
      text(s, r.now);
      s.hidden = !r.now;
      e.classList.toggle('neu', !!r.lamp);
    };
    const list = (title: string, get: () => Row[]) => {
      const ul = h('ul', {}), b = h('section', {}, h('h3', {}, title), ul);
      return { box: b, rows: new Rows<Row>(ul, (r) => r.ref + (r.lamp ? r.name : ''), row, patch), get };
    };
    const faces = (l: readonly Ref[]): Row[] => l.map((r) => face(world, r)).filter((q) => q !== null);
    const b = () => ui.memory.book;
    this.lists = [
      list('Gerade jetzt', () => (this.zoom ? [] : world.happenings().map((q) => ({ ref: q.at, name: q.text, now: '', picture: face(world, q.at)?.picture ?? ('stern' as const), lamp: q.weight >= 5 })))),
      list('Hier', () => (this.zoom ? faces(this.pinned(2).sort((p, q) => Number('kind' in p) - Number('kind' in q)).map((p) => p.id)).map((r) => ({ ...r, now: this.switchText(r.ref) ?? r.now })) : [])),
      list('Bekannte', () => (this.zoom ? [] : faces(b().known))),
      list('Zuletzt besucht', () => (this.zoom ? [] : faces(b().recent.filter((r) => !b().known.includes(r as never))))),
      list('Gerade unterwegs', () => (this.zoom ? [] : world.find('', 5).filter((q) => !b().known.includes(q.ref as never) && !b().recent.includes(q.ref)).map((q) => ({ ...q })))),
      list('Gegenden', () => (this.zoom ? [] : a.regions.map((r, i) => ({ ref: r.id, name: r.name, now: matchMedia('(hover: hover)').matches ? `Taste ${i + 1}` : '', picture: r.sign })))),
    ];
    const hits = h('ul', {});
    this.hits = new Rows<Row>(hits, (r) => r.ref, row, patch);
    this.found = h('section', { hidden: true, 'aria-label': 'Gefunden' }, hits, this.none);

    this.el = h('div', { class: 'gleisbild' },
      h('div', { class: 'suche' }, h('label', { class: 'suchfeld' }, drawing(icon('suchen')), this.input), this.backB, whole),
      h('div', { class: 'brett' }, this.bar, this.board), h('div', { class: 'liste' }, this.found, ...this.lists.map((l) => l.box)));
    new ResizeObserver(([e]) => {
      this.size = { w: e!.contentRect.width, h: e!.contentRect.height };
      if (this.size.w) this.draw();
    }).observe(this.board);
  }

  private switchText(r: Ref): string | null {
    const t = this.ui.world.atlas.things.find((q) => q.id === r);
    if (!t?.positions) return null;
    const p = this.ui.world.position(t.id);
    return t.positions.find((q) => q.id === p)?.name ?? '';
  }
  /** Weichen und Orte der vergrößerten Gegend, Wichtiges zuerst. Auf schmaler Tafel nur Rang 1, der Rest steht in der Liste. */
  private pinned(rank: 1 | 2): Pin[] {
    const a = this.ui.world.atlas, z = this.zoom;
    if (!z) return [];
    const mine = new Set<PlaceId>(a.places.filter((p) => p.region === z.id).map((p) => p.id));
    return [...a.things.filter((t) => t.kind === 'weiche' && mine.has(t.place)), ...a.places.filter((p) => mine.has(p.id) && p.rank <= rank).sort((p, q) => p.rank - q.rank)];
  }
  private go(to: Ref | 'tisch'): void {
    this.ui.view.order({ kind: 'reisen', to });
    // Wo die Tafel das Bild verdeckt, macht sie Platz.
    if (matchMedia('(max-width: 899px), (max-height: 31.25em) and (orientation: landscape)').matches) this.ui.open(null);
  }
  private pick(r: Ref): void {
    if (r.startsWith('ding:')) this.ui.view.activate(r);
    else if (r.startsWith('region:')) {
      // Neben Treffern ist auf dem Handy kein Platz für die Tafel: Die Suche ist hier zu Ende.
      this.input.value = '';
      this.search();
      this.show(this.ui.world.atlas.regions.find((q) => q.id === r) ?? null);
      this.barName.focus({ preventScroll: true });
      this.bar.scrollIntoView({ block: 'nearest' });
    } else this.go(r);
  }
  private show(r: Region | null): void {
    this.zoom = r;
    this.bar.hidden = !r;
    this.filmB.hidden = !r || !this.ui.view.films(r.id);
    text(this.barName, r?.name ?? '');
    this.draw();
    this.tick();
  }
  private pos(x: number, z: number): { x: number; y: number } {
    const f = this.frame;
    return { x: ((x - f.x) / f.w) * this.size.w, y: ((z - f.z) / f.d) * this.size.h };
  }
  /** Ausschnitt und Tasten neu setzen; nur bei Wechsel der Gegend oder der Größe */
  private draw(): void {
    const a = this.ui.world.atlas, full = { x: -a.half[0], z: -a.half[1], w: a.half[0] * 2, d: a.half[1] * 2 };
    if (this.zoom) {
      const b = box(this.zoom.outline), k = Math.max(b.w / full.w, b.d / full.d) * 1.08;
      const w = full.w * k, d = full.d * k, fit = (v: number, half: number, size: number) => Math.min(half - size, Math.max(-half, v));
      this.frame = { w, d, x: fit(b.x + b.w / 2 - w / 2, a.half[0], w), z: fit(b.z + b.d / 2 - d / 2, a.half[1], d) };
    } else this.frame = full;
    const f = this.frame;
    this.svg.setAttribute('viewBox', `${f.x} ${f.z} ${f.w} ${f.d}`);
    this.leads.replaceChildren();
    if (!this.zoom) {
      this.pins.replaceChildren(...a.regions.map((r) => {
        const b = box(r.outline), p = this.pos(b.x, b.z), q = this.pos(b.x + b.w, b.z + b.d);
        const n = h('button', { type: 'button', class: 'region', 'data-ref': r.id, onclick: () => this.pick(r.id) }, h('span', {}, drawing(sign(r.sign)), h('b', {}, r.name)));
        Object.assign(n.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${q.x - p.x}px`, height: `${q.y - p.y}px` });
        return n;
      }));
      this.name();
      return;
    }
    // Bei großer Schrift sind auch die Tasten größer
    const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, near = (p: Pin) => p.at.x > f.x - EDGE && p.at.x < f.x + f.w + EDGE && p.at.z > f.z - EDGE && p.at.z < f.z + f.d + EDGE;
    const list = this.pinned(this.size.w > 560 * k ? 2 : 1).filter(near), real = list.map((p) => this.pos(p.at.x, p.at.z)), both = seat(real, 118 * k, 82 * k, this.size.w, this.size.h);
    // Ein Bild ohne Namen hilft niemandem: Wird es eng, entfällt überall das Bild. Wer dann noch keinen Platz hat, steht in der Liste.
    const words = both.length < list.length, keys = list.map((p) => h('button', { type: 'button', class: `ort${'kind' in p ? ' weiche' : ''}${words ? ' wort' : ''}`, 'data-ref': p.id, title: p.name, onclick: () => this.pick(p.id) }, h('span', { class: 'taste klein', hidden: words }, drawing(sign(p.sign))), h('b', {}, p.name)));
    this.pins.replaceChildren(...keys);
    let free: readonly ({ x: number; y: number } | null)[] = both;
    if (words) {
      // Dicht beieinander hilft Auseinanderschieben, übereinander Hochrücken: Es gilt, was mehr Namen unterbringt.
      const high = Math.max(...keys.map((n) => n.offsetHeight)) + 2, side = seat(real, 112 * k, high, this.size.w, this.size.h);
      const up = tuck(keys.map((n, i) => ({ ...real[i]!, w: n.offsetWidth + 4 })), high, { left: 0, top: 0, right: this.size.w, bottom: this.size.h }, []);
      free = side.length >= up.filter(Boolean).length ? side : up;
    }
    keys.forEach((n, i) => {
      const at = free[i], r = real[i]!, p = list[i]!;
      if (!at) return n.remove();
      n.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
      if (Math.hypot(at.x - r.x, at.y - r.y) > 12) {
        const back = { x: f.x + (at.x / this.size.w) * f.w, z: f.z + (at.y / this.size.h) * f.d };
        this.leads.append(el('line', { x1: String(p.at.x), y1: String(p.at.z), x2: String(back.x), y2: String(back.z) }));
      }
    });
  }
  /** Rückt die Schilder der Gegenden in die Tafel und auseinander. Reicht der Platz nicht für Bild und Name, bleibt überall der Name, sonst überall das Bild; vorgelesen und in der Liste stehen die Namen immer. */
  private name(): void {
    const all = [...this.pins.children] as HTMLElement[], tags = all.map((n) => n.firstElementChild as HTMLElement);
    for (const show of ['beides', 'wort', 'bild']) {
      for (const t of tags) {
        (t.firstElementChild as HTMLElement).hidden = show === 'wort';
        t.lastElementChild!.classList.toggle('nurlaut', show === 'bild');
      }
      const mid = all.map((n) => ({ x: n.offsetLeft + n.offsetWidth / 2, y: n.offsetTop + n.offsetHeight / 2 })), high = Math.max(...tags.map((t) => t.offsetHeight)) + 2;
      const free = tuck(tags.map((t, i) => ({ ...mid[i]!, w: t.offsetWidth + 2 })), high, { left: 0, top: 0, right: this.size.w, bottom: this.size.h }, []);
      const fits = free.every((p, i) => p && Math.abs(p.y - mid[i]!.y) <= all[i]!.offsetHeight / 2 && tags[i]!.offsetWidth + 2 <= this.size.w);
      if (show !== 'bild' && !fits) continue;
      // Ein Schild, das breiter ist als seine Gegend, sitzt von sich aus nicht in deren Mitte.
      free.forEach((p, i) => {
        const t = tags[i]!, n = all[i]!;
        t.style.translate = p ? `${p.x - n.offsetLeft - t.offsetLeft - t.offsetWidth / 2}px ${p.y - n.offsetTop - t.offsetTop - t.offsetHeight / 2}px` : '';
      });
      return;
    }
  }
  private search(): void {
    const q = this.input.value.trim(), on = q.length > 0;
    this.found.hidden = !on;
    this.el.classList.toggle('sucht', on);
    if (on) {
      const l = this.ui.world.find(q, 12);
      this.hits.set(l);
      this.none.hidden = l.length > 0;
    }
    for (const l of this.lists) l.box.classList.toggle('verdeckt', on);
  }
  opened(): void {
    this.input.value = '';
    this.search();
    this.show(null);
  }
  focusSearch(): void {
    this.input.focus();
  }
  tick(): void {
    const { world, view, memory } = this.ui, back = view.previous();
    this.backB.hidden = !back;
    if (back) {
      text(this.backB.lastElementChild as HTMLElement, `Zurück: ${back}`);
      attr(this.backB, 'aria-label', `Zurück: ${back}`);
    }
    const set = (g: SVGElement, n: number, make: () => SVGElement) => {
      while (g.childElementCount < n) g.append(make());
      while (g.childElementCount > n) g.lastElementChild!.remove();
      return [...g.children];
    };
    const t = world.trains();
    set(this.trains, t.length, () => el('polyline', {})).forEach((e, i) => attr(e, 'points', line(t[i]!.line)));
    const hot = world.happenings().filter((q) => q.weight >= 5).map((q) => world.locate(q.at)).filter((p) => p !== null);
    const snap = (v: number, h0: number) => Math.floor((v + h0) / TILE) * TILE - h0;
    set(this.lit, hot.length, () => el('rect', { width: String(TILE), height: String(TILE), rx: '2' })).forEach((e, i) => {
      attr(e, 'x', String(snap(hot[i]![0], world.atlas.half[0])));
      attr(e, 'y', String(snap(hot[i]![1], world.atlas.half[1])));
    });
    const known = memory.book.known.slice(-9);
    if (this.heads.dataset.who !== known.join()) {
      this.heads.dataset.who = known.join();
      this.heads.replaceChildren(...known.map((k) => { const q = face(world, k); return drawing(q ? picture(q.picture) : ''); }));
    }
    known.forEach((k, i) => {
      const p = world.locate(k), e = this.heads.children[i] as HTMLElement, s = p && this.pos(p[0], p[1]);
      e.hidden = !s || s.x < 0 || s.y < 0 || s.x > this.size.w || s.y > this.size.h;
      if (s) e.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
    });
    for (const n of this.pins.querySelectorAll<HTMLElement>('.weiche')) {
      const r = n.dataset.ref as Thing['id'], s = this.switchText(r), th = world.atlas.things.find((q) => q.id === r)!;
      attr(n, 'aria-label', `${th.name}, steht auf ${s}. Umstellen`);
      n.dataset.stand = String(th.positions?.findIndex((p) => p.id === world.position(r)) ?? 0);
    }
    for (const l of this.lists) {
      const items = l.get();
      l.box.hidden = !items.length;
      l.rows.set(items);
    }
  }
}
