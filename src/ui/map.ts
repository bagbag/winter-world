import type { Order, PersonId, Place, PlaceId, Ref, Region, Seat, Thing, VehicleId, XZ } from '../contract.ts';
import { attr, drawing, h, Rows, text } from './dom.ts';
import { icon, picture, sign } from './icons.ts';
import { clear, seat, spread, tuck, type Point } from './layout.ts';
import { dorthin, face, openFrom, type Face, type Panel, type Ui } from './shell.ts';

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
/** `news`: Kennung eines Geschehens; ein Tipp führt gleich hin */
type Row = Face & { lamp?: boolean; news?: string };
/** Punkte alle `step` Einheiten, damit eine Linie aus wenigen Stützpunkten so viel zählt wie eine dichte */
const dense = (l: readonly XZ[], step = 3): XZ[] => l.slice(1).flatMap((b, i) => {
  const a = l[i]!, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  return Array.from({ length: n }, (_, k): XZ => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
});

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
  private stops = h('div', { class: 'halte', 'aria-hidden': 'true' });
  private me = h('i', { class: 'hier', 'aria-hidden': 'true' });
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
      if (!first || !this.input.value.trim()) return;
      // Der Fokus springt zurück auf den Kartenknopf, und dieselbe Taste öffnete die Karte gleich wieder.
      e.preventDefault();
      this.pick(first.ref);
    });
    this.backB = h('button', { type: 'button', class: 'blech knapp', onclick: () => this.send({ kind: 'zurück' }) }, drawing(icon('zurück')), h('span', {}));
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
    a.regions.forEach((r) => this.svg.append(el('polygon', { points: line(r.outline), class: 'gegend', 'data-land': r.id.slice(7) })));
    for (const w of a.water) this.svg.append(el('polygon', { points: line(w), class: 'wasser' }));
    this.svg.append(this.lit);
    for (const r of a.roads) this.svg.append(el('polyline', { points: line(r.line), class: r.pencil ? 'straße stift' : 'straße' }));
    for (const l of a.lifts) for (const c of [l.kind, `${l.kind} oben`]) this.svg.append(el('polyline', { points: line(l.line), class: c }));
    for (const c of ['bett', 'gleis']) for (const t of a.tracks) this.svg.append(el('polyline', { points: line(t), class: c }));
    this.svg.append(this.trains, this.leads);
    this.board.append(this.svg, this.stops, this.me, this.heads, this.pins);

    const row = (r: Row) => h('li', {}, h('button', { type: 'button', class: 'zeile', onclick: () => (r.news ? this.news(r) : this.pick(r.ref)) }, h('i', { class: 'schlitz' }), drawing(picture(r.picture)), h('span', {}, h('b', {}, r.name), h('small', {}))),
      h('button', { type: 'button', class: 'blech mit', hidden: true, onclick: () => { const o = this.ride(r); if (o) ui.play(o); } }, drawing(icon('einsteigen')), h('span', {})));
    const patch = (e: HTMLElement, r: Row) => {
      const s = e.querySelector('small')!;
      text(s, r.now);
      s.hidden = !r.now;
      e.classList.toggle('neu', !!r.lamp);
      const mit = e.lastElementChild as HTMLElement, platz = this.ride(r);
      mit.hidden = !platz;
      if (!platz) return;
      const word = platz.later ? `${platz.verb}: ${openFrom(platz.later)}` : platz.verb;
      text(mit.lastElementChild as HTMLElement, word);
      attr(mit, 'aria-label', `${r.name}. ${word}`);
    };
    const list = (title: string, get: () => Row[]) => {
      const ul = h('ul', {}), b = h('section', {}, h('h3', {}, title), ul);
      return { box: b, rows: new Rows<Row>(ul, (r) => r.news ?? r.ref, row, patch), get };
    };
    const faces = (l: readonly Ref[]): Row[] => l.map((r) => face(world, r)).filter((q) => q !== null);
    const b = () => ui.memory.book;
    this.lists = [
      list('Gerade jetzt', () => world.happenings().filter((q) => (this.zoom ? q.region === this.zoom.id : q.weight >= 3)).slice(0, 5).map((q) => ({ ref: q.at, news: q.id, name: q.text, now: '', picture: face(world, q.at)?.picture ?? ('stern' as const), lamp: q.weight >= 5 }))),
      list('Hier geschieht', () => (this.zoom ? faces([world.busy(this.zoom.id).who].filter((q) => q !== null)) : [])),
      list('Auf den Gleisen', () => (this.zoom ? [] : faces(world.trains().map((t) => t.id)))),
      list('Hier', () => (this.zoom ? faces(this.pinned(2).sort((p, q) => Number('kind' in p) - Number('kind' in q)).map((p) => p.id)).map((r) => ({ ...r, now: this.switchText(r.ref) ?? r.now })) : [])),
      list('Bekannte', () => (this.zoom ? [] : faces(b().known))),
      list('Zuletzt besucht', () => (this.zoom ? [] : faces(b().recent.filter((r) => !b().known.includes(r as never))))),
      list('Gegenden', () => (this.zoom ? [] : a.regions.map((r) => ({ ref: r.id, name: r.name, now: this.glimpse(r.id), picture: r.sign })))),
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
  /** Orte und Weichen der vergrößerten Gegend, Wichtiges und was in der Mitte liegt zuerst. Auf schmaler Tafel nur Rang 1, der Rest steht in der Liste. */
  private pinned(rank: 1 | 2): Pin[] {
    const a = this.ui.world.atlas, z = this.zoom;
    if (!z) return [];
    const mine = new Set<PlaceId>(a.places.filter((p) => p.region === z.id).map((p) => p.id));
    const far = (p: Pin) => Math.hypot(p.at.x - z.at.x, p.at.z - z.at.z), order = (p: Pin) => ('kind' in p ? 1.5 : p.rank);
    return [...a.places.filter((p) => mine.has(p.id) && p.rank <= rank), ...a.things.filter((t) => t.kind === 'weiche' && mine.has(t.place))].sort((p, q) => order(p) - order(q) || far(p) - far(q));
  }
  private glimpse(r: Region['id']): string {
    const { who, text: words } = this.ui.world.busy(r), p = who && this.ui.world.person(who);
    return p ? `${p.name}: ${words}` : words;
  }
  /** Platz im Zug, bei jemandem, der gerade darin sitzt, oder an einem Ort, der einen anbietet. Fährt der Zug, geht Einsteigen vor; das Warten am Gleis steht auf seiner Fahrkarte. */
  private ride({ ref, news }: Row): Seat | null {
    const { world, view } = this.ui, where = ref.startsWith('person:') && !news ? world.person(ref as PersonId)?.where : null;
    const vehicle = ref.startsWith('fahrzeug:') ? (ref as VehicleId) : where?.kind === 'fahrzeug' ? where.vehicle : null;
    if (vehicle && world.vehicle(vehicle)?.rideable) return { verb: 'Mit einsteigen', order: { kind: 'mitfahren', on: vehicle, who: where ? (ref as PersonId) : null } };
    return ref.startsWith('ort:') || ref.startsWith('fahrzeug:') ? view.seat(ref) : null;
  }
  private go(to: Ref | 'tisch'): void {
    this.send({ kind: 'reisen', to });
  }
  private news(r: Row): void {
    const q = this.ui.world.happenings().find((h) => h.id === r.news);
    this.send(q ? dorthin(this.ui.view, q) : { kind: 'reisen', to: r.ref });
  }
  private send(o: Order): void {
    this.ui.view.order(o);
    // Wer gewählt hat, will hinsehen: Die Tafel macht Platz.
    this.ui.open(null);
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
    const rails = a.tracks.flat().map((p) => this.pos(...p)), lifts = a.lifts.flatMap((l) => dense(l.line).map((p) => this.pos(...p)));
    const mark = (cls: string, at: XZ, svg = '') => {
      const p = this.pos(...at), n = h('i', { class: cls });
      n.innerHTML = svg;
      n.style.transform = `translate(${p.x}px, ${p.y}px)`;
      return n;
    };
    // Seil- und Zahnradbahn sind auf der ganzen Tafel nur kurze Striche. Ein Zeichen neben dem oberen Ende sagt, was dort fährt.
    this.stops.replaceChildren(...a.stops.map((s) => mark('halt', s.at)), ...(this.zoom ? [] : a.lifts.map((l) => mark('oben', l.kind === 'seil' ? l.line[l.line.length >> 1]! : l.line.at(-1)!, sign(l.kind === 'seil' ? 'gondel' : 'zug')))));
    if (!this.zoom) {
      this.pins.replaceChildren(...a.regions.map((r, i) => {
        const b = box(r.outline), p = this.pos(b.x, b.z), q = this.pos(b.x + b.w, b.z + b.d);
        const n = h('button', { type: 'button', class: 'region', 'data-ref': r.id, title: matchMedia('(hover: hover)').matches && `Taste ${i + 1}`, onclick: () => this.pick(r.id) }, h('span', {}, drawing(sign(r.sign)), h('b', {}, r.name)));
        Object.assign(n.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${q.x - p.x}px`, height: `${q.y - p.y}px` });
        return n;
      }));
      this.name(rails, lifts);
      return;
    }
    // Bei großer Schrift sind auch die Tasten größer
    const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, near = (p: Pin) => p.at.x > f.x - EDGE && p.at.x < f.x + f.w + EDGE && p.at.z > f.z - EDGE && p.at.z < f.z + f.d + EDGE;
    const list = this.pinned(this.size.w > 560 * k ? 2 : 1).filter(near), { w, h: high } = this.size;
    const keys = list.map((p) => h('button', { type: 'button', class: `ort${'kind' in p ? ' weiche' : ''}`, 'data-ref': p.id, title: p.name, onclick: () => this.pick(p.id) }, h('span', { class: 'taste klein' }, drawing(sign(p.sign))), h('b', {}, p.name)));
    this.pins.replaceChildren(...keys);
    const real = list.map((p) => this.pos(p.at.x, p.at.z)), beside = (p: Point, i: number) => clear(p, keys[i]!.offsetWidth + 4, keys[i]!.offsetHeight + 4, lifts);
    let free: readonly Point[] = seat(real.map(beside), 118 * k, 82 * k, w, high);
    if (free.length < list.length) {
      // Wird es eng, rückt das Bild neben den Namen, und die hinteren Tasten behalten nur ihr Bild. Weg fällt keine, und in der Liste steht jeder Name.
      for (const n of keys) n.classList.add('eng');
      const tall = Math.max(...keys.map((n) => n.offsetHeight)) + 2;
      for (let named = list.length; named >= 0; named--) {
        keys.forEach((n, i) => n.classList.toggle('stumm', i >= named));
        const start = real.map((p, i) => ({ ...beside(p, i), w: keys[i]!.offsetWidth + 4 }));
        free = seat(start, 0, tall, w, high);
        if (free.length === list.length) break;
        if (!named) free = spread(start, 0, tall, w, high);
      }
    }
    keys.forEach((n, i) => {
      const at = free[i]!, r = real[i]!, p = list[i]!;
      n.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
      if (Math.hypot(at.x - r.x, at.y - r.y) > 12) {
        const back = { x: f.x + (at.x / this.size.w) * f.w, z: f.z + (at.y / this.size.h) * f.d };
        this.leads.append(el('line', { x1: String(p.at.x), y1: String(p.at.z), x2: String(back.x), y2: String(back.z) }));
      }
    });
  }
  /** Setzt die Schilder der Gegenden neben Gleise und Bahnen und auseinander. Wird es eng, rückt das Bild neben den Namen, danach bleibt überall nur das Bild; vorgelesen und in der Liste stehen die Namen immer. */
  private name(rails: readonly Point[], lifts: readonly Point[]): void {
    const all = [...this.pins.children] as HTMLElement[], tags = all.map((n) => n.firstElementChild as HTMLElement), { w, h: tall } = this.size;
    // Eine Bahn ist kurz: Verdeckt das Schild sie, ist sie fort. Vom Ring bleibt immer genug zu sehen.
    const lines = [...rails, ...lifts, ...lifts, ...lifts, ...lifts];
    for (const show of w < 480 ? ['eng', 'bild'] : ['beides', 'eng', 'bild']) {
      for (const t of tags) {
        t.classList.toggle('eng', show === 'eng');
        t.lastElementChild!.classList.toggle('nurlaut', show === 'bild');
      }
      const high = Math.max(...tags.map((t) => t.offsetHeight)) + 2, land = all.map((n) => ({ left: n.offsetLeft, top: n.offsetTop, right: n.offsetLeft + n.offsetWidth, bottom: n.offsetTop + n.offsetHeight }));
      const best = land.map((b, i) => clear({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 }, tags[i]!.offsetWidth + 6, high + 6, lines, b));
      const free = tuck(tags.map((t, i) => ({ ...best[i]!, w: t.offsetWidth + 2 })), high, { left: 0, top: 0, right: w, bottom: tall }, []);
      const fits = free.every((p, i) => p && p.y >= land[i]!.top && p.y <= land[i]!.bottom && tags[i]!.offsetWidth + 2 <= w);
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
    // Auf der ganzen Tafel genügt die Lampe am Schild der Gegend.
    const hot = !this.zoom ? [] : world.happenings().filter((q) => q.weight >= 4).map((q) => world.locate(q.at)).filter((p) => p !== null);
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
    const me = view.where(), mp = this.pos(...me.at), turn = Math.atan2(me.at[1] - me.from[1], me.at[0] - me.from[0]);
    this.me.hidden = !me.region || mp.x < 0 || mp.y < 0 || mp.x > this.size.w || mp.y > this.size.h;
    this.me.style.transform = `translate(${mp.x.toFixed(1)}px, ${mp.y.toFixed(1)}px) rotate(${turn.toFixed(2)}rad)`;
    const lively = new Set<string>(world.happenings().filter((q) => q.weight >= 4).map((q) => q.region));
    for (const n of this.pins.querySelectorAll<HTMLElement>('.region')) {
      attr(n, 'aria-current', n.dataset.ref === me.region ? 'location' : null);
      n.classList.toggle('los', lively.has(n.dataset.ref!));
    }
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
