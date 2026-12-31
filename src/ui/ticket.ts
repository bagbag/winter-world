import type { PersonView, PlaceView, PlanStop, Ref, StoryView, VehicleView } from '../contract.ts';
import { attr, drawing, h, Rows, text } from './dom.ts';
import { icon, picture, sign, type IconName } from './icons.ts';
import { clockText, face, isPerson, openFrom, openStories, type Face, type Ui } from './shell.ts';

type Shown = { kind: 'person'; p: PersonView } | { kind: 'fahrzeug'; v: VehicleView } | { kind: 'ort'; o: PlaceView; name: string; text: string; region: string };
const STATE: Record<PlanStop['state'], string> = { vorbei: 'vorbei', jetzt: 'jetzt', geplant: 'geplant', geplatzt: 'kam anders' };

/** Kartonfahrkarte nach Edmondson. Gelocht heißt: Ich bin mit dir unterwegs. Wer auf einem Platz sitzt, sieht nur einen schmalen Streifen davon. */
export class Ticket {
  readonly el: HTMLElement;
  private ui: Ui;
  private ref: Ref | null = null;
  private wide = false;
  private punched = false;
  /** Wen man vorher begleitet hat */
  private trail: Ref[] = [];
  private pic = h('span', { class: 'portrait', 'aria-hidden': 'true' });
  private no = h('span', { class: 'nummer', 'aria-hidden': 'true' });
  private name = h('h2', { tabindex: '-1' });
  private role = h('p', { class: 'rolle' });
  private now = h('p', { class: 'jetzt' });
  private says = h('p', { class: 'sagt' });
  private b: Record<'folgen' | 'mit' | 'weiter' | 'tafel' | 'mitten' | 'platz' | 'wach' | 'hin' | 'merken' | 'mehr', HTMLButtonElement>;
  private more = h('div', { class: 'abschnitt' });
  private parts: Record<'zurück' | 'heute' | 'kennt' | 'erlebt' | 'wach' | 'hier' | 'auch', { box: HTMLElement; list: HTMLElement }>;
  private plan: Rows<PlanStop>;
  private ties: Rows<Face>;
  private beats: Rows<StoryView['beats'][number]>;
  private awake: Rows<Face>;
  private here: Rows<Face>;
  private also: Rows<Face>;
  private back: Rows<Face>;
  private askAwake = false;
  private gesagt = '';

  constructor(ui: Ui) {
    this.ui = ui;
    const { view } = ui;
    const btn = (pic: IconName, word: string, click: () => void, cls = '') => h('button', { type: 'button', class: `druck ${cls}`, onclick: click }, drawing(icon(pic)), h('span', {}, word));
    this.b = {
      folgen: btn('begleiten', 'Begleiten', () => this.follow(), 'haupt'),
      mit: btn('einsteigen', 'Mit einsteigen', () => this.ride(), 'zurück'),
      platz: btn('platz', 'Platz wechseln', () => { const o = view.change(); if (o) view.order(o); }, 'nurplatz'),
      weiter: btn('nächstes', 'Nächstes', () => ui.weiter(), 'haupt'),
      tafel: btn('spielen', 'Alle Spiele', () => ui.open('spiel'), 'nurplatz'),
      mitten: btn('einsteigen', '', () => { const o = this.ref && view.seat(this.ref); if (o) ui.play(o); }),
      wach: btn('wach', 'Wer ist noch wach?', () => { this.askAwake = this.wide = true; this.tick(); }, 'wach'),
      hin: btn('hin', 'Hinreisen', () => this.ref && view.order({ kind: 'reisen', to: this.ref }), 'haupt'),
      merken: h('button', { type: 'button', class: 'druck nurbild', onclick: () => this.pin() }, drawing(icon('merken'))),
      mehr: btn('mehr', 'Mehr', () => { this.wide = !this.wide; if (!this.wide) this.askAwake = false; this.tick(); }),
    };
    this.b.weiter!.classList.add('weiter');
    const part = (title: string) => {
      const list = h('ul', {});
      return { list, box: h('section', {}, h('h3', {}, title), list) };
    };
    this.parts = { zurück: part('Eben noch'), wach: part('Noch wach'), heute: part('Heute'), kennt: part('Kennt'), erlebt: part('Gerade erlebt'), hier: part('Hier'), auch: part('Auch hier') };
    const person = (f: Face) => h('li', {}, h('button', { type: 'button', class: 'zeile', onclick: () => this.change(f.ref) }, drawing(picture(f.picture)), h('span', {}, h('b', {}, f.name), h('small', {}))));
    const patch = (e: HTMLElement, f: Face) => text(e.querySelector('small')!, f.now);
    const rows = (k: keyof typeof this.parts) => new Rows<Face>(this.parts[k].list, (f) => f.ref, person, patch);
    this.ties = rows('kennt');
    this.awake = rows('wach');
    this.here = rows('hier');
    this.also = rows('auch');
    this.back = rows('zurück');
    this.plan = new Rows<PlanStop>(this.parts.heute.list, (s) => `${s.hour}${s.text}`, (s) => h('li', { class: 'halt' }, h('i', {}), h('span', { class: 'um' }, s.hour === null ? '' : clockText(s.hour)), h('span', {}, s.text), h('small', {})), (e, s) => {
      attr(e, 'data-state', s.state);
      text(e.querySelector('small')!, s.state === 'jetzt' || s.state === 'geplatzt' ? STATE[s.state] : '');
    });
    this.beats = new Rows(this.parts.erlebt.list, (q) => q.text, (q) => h('li', { class: 'erlebt' }, q.text));
    this.more.append(...Object.values(this.parts).map((p) => p.box));
    this.el = h('section', { class: 'fahrkarte', hidden: true, 'aria-label': 'Fahrkarte' },
      h('div', { class: 'karton', 'aria-hidden': 'true' }), h('div', { class: 'loch', 'aria-hidden': 'true' }, h('i', {})), this.no,
      h('div', { class: 'kopfteil' }, this.pic, h('div', { class: 'wer' }, this.name, this.role, this.now, this.says),
        h('button', { type: 'button', class: 'zu', 'aria-label': 'Fahrkarte weglegen', onclick: () => view.order({ kind: 'abwählen' }) }, drawing(icon('zu')))),
      h('div', { class: 'knöpfe' }, this.b.folgen, this.b.hin, this.b.mit, this.b.weiter, this.b.tafel, this.b.mitten, this.b.platz, this.b.wach, this.b.merken, this.b.mehr),
      this.more);
  }

  /** Was die gezeigte Sache auf einen Tipp geantwortet hat. Bei Leuten und Fahrzeugen bleibt stehen, was sie gerade tun. */
  antwort(text: string): void {
    this.gesagt = text;
    this.tick();
  }
  /** Liest hier gerade niemand? Dann darf die Karte von selbst gehen und der Rundgang weiterfliegen. */
  get ruht(): boolean {
    return !this.wide && !this.el.matches(':has(:focus-visible)');
  }
  /** Auf einem Platz: der Weg zurück */
  heraus(): void {
    this.b.mit.focus({ preventScroll: true });
  }
  private shown(): Shown | null {
    const { world } = this.ui, r = this.ref;
    if (!r) return null;
    if (isPerson(r)) {
      const p = world.person(r);
      return p && { kind: 'person', p };
    }
    if (r.startsWith('fahrzeug:')) {
      const v = world.vehicle(r as VehicleView['id']);
      return v && { kind: 'fahrzeug', v };
    }
    const q = world.atlas.places.find((k) => k.id === r), o = q && world.place(q.id);
    return q && o ? { kind: 'ort', o, name: q.name, text: q.text, region: world.atlas.regions.find((k) => k.id === q.region)?.name ?? '' } : null;
  }
  /** Fährt oder läuft die Kamera gerade mit der gezeigten Figur? */
  private with(): 'begleiten' | 'mitfahren' | null {
    const m = this.ui.view.mode();
    if (m.kind === 'begleiten') return m.who === this.ref ? 'begleiten' : null;
    if (m.kind === 'mitfahren') return (m.who ?? m.train ?? m.on) === this.ref ? 'mitfahren' : null;
    return null;
  }
  private follow(): void {
    const r = this.ref;
    if (!r) return;
    if (this.with()) this.ui.view.order({ kind: 'frei' });
    else if (isPerson(r) || r.startsWith('fahrzeug:')) this.ui.view.order({ kind: 'begleiten', who: r as VehicleView['id'] });
  }
  private ride(): void {
    const s = this.shown(), { view } = this.ui;
    if (!s) return;
    if (s.kind === 'ort') {
      if (this.with() === 'mitfahren') view.order({ kind: 'frei' });
      return;
    }
    if (this.with() === 'mitfahren') view.order({ kind: 'begleiten', who: s.kind === 'person' ? s.p.id : s.v.id });
    else if (s.kind === 'fahrzeug') view.order({ kind: 'mitfahren', on: s.v.id, who: null });
    else if (s.p.where.kind === 'fahrzeug') view.order({ kind: 'mitfahren', on: s.p.where.vehicle, who: s.p.id });
  }
  private pin(): void {
    const { memory } = this.ui, r = this.ref;
    if (!isPerson(r)) return;
    if (!memory.add('known', r)) memory.setBook({ known: memory.book.known.filter((k) => k !== r) });
    this.tick();
  }
  private change(to: Ref): void {
    if (this.trail.at(-1) === to) this.trail.pop();
    else if (this.ref) this.trail.push(this.ref);
    this.ui.visit(to);
  }

  /** Für die nächste Oberfläche nach einem Sprachwechsel */
  get rest() {
    return { wide: this.wide, askAwake: this.askAwake, trail: this.trail };
  }
  resume(rest: Ticket['rest']): void {
    Object.assign(this, rest);
    this.tick();
  }
  /** Neue Auswahl. Von Karte zu Karte bleibt „Eben noch“ nur beim Wechsel über die Karte selbst. */
  show(r: Ref | null): void {
    if (r === this.ref) return;
    const before = this.ref;
    this.ref = r;
    if (!r || this.trail.at(-1) !== before) this.trail = r ? this.trail.filter((k) => k !== r).slice(-5) : [];
    this.wide = false;
    this.askAwake = false;
    this.gesagt = '';
    this.punched = !!this.with();
    this.tick();
    if (r && !this.el.hidden) {
      this.el.classList.remove('neu');
      void this.el.offsetWidth;
      this.el.classList.add('neu');
    }
  }
  tick(): void {
    const s = this.shown(), { world, memory, also } = this.ui, b = this.b;
    this.el.hidden = !s;
    if (!s) return;
    const r = this.ref!, on = this.with();
    this.el.dataset.art = s.kind;
    if (this.pic.dataset.ref !== r) {
      this.pic.dataset.ref = r;
      const f = face(world, r);
      this.pic.innerHTML = f ? picture(f.picture) : sign('schild');
      text(this.no, s.kind === 'person' ? String(s.p.number).padStart(4, '0') : '');
      text(this.role, s.kind === 'person' ? s.p.role : s.kind === 'ort' ? s.region : '');
    }
    // Auf einem Platz von der Spieltafel steht da, was man angetippt hat, nicht der Name des Orts.
    const spiel = on === 'mitfahren' && (s.kind === 'ort' || this.ui.spielt === 'gleis') ? this.ui.view.board().find((e) => e.picture === this.ui.spielt) : undefined;
    text(this.name, spiel?.name ?? (s.kind === 'person' ? s.p.name : s.kind === 'fahrzeug' ? s.v.name : s.name));
    text(this.now, s.kind === 'person' ? s.p.now : s.kind === 'fahrzeug' ? s.v.now : (!this.wide && this.gesagt) || s.text);
    const says = s.kind === 'person' && s.p.says ? `„${s.p.says}“` : s.kind === 'ort' ? s.o.now : '';
    text(this.says, says);
    this.says.hidden = !says;
    this.role.hidden = s.kind !== 'ort' && !this.wide;

    // Lochung
    if (!!on !== this.punched) {
      this.punched = !!on;
      this.el.classList.toggle('frisch', !!on);
    }
    this.el.classList.toggle('gelocht', !!on);
    const home = s.kind === 'person' && s.p.where.kind === 'haus';
    this.label(b.folgen, on ? 'loslassen' : home ? 'warten' : 'begleiten', on ? 'Loslassen' : home ? 'Warten' : 'Begleiten');
    // Auf einem Platz will man hinausschauen: Es bleiben Name, „Zurück“ und der Platzwechsel.
    const sits = on === 'mitfahren', held = this.el.classList.contains('sitzt') !== sits && this.el.contains(document.activeElement);
    this.el.classList.toggle('sitzt', sits);
    if (sits) this.wide = this.askAwake = false;
    b.folgen.hidden = s.kind === 'ort' || sits;
    b.hin.hidden = s.kind !== 'ort' || sits;
    const seat = s.kind === 'fahrzeug' ? s.v.rideable : s.kind === 'person' && s.p.where.kind === 'fahrzeug' && !!world.vehicle(s.p.where.vehicle)?.rideable;
    b.mit.hidden = !seat && !sits;
    b.platz.hidden = !sits || !this.ui.view.change();
    attr(b.platz, 'title', 'Platz wechseln');
    b.weiter.hidden = !sits || !this.ui.spielt;
    b.tafel.hidden = b.weiter.hidden || this.ui.panel === 'spiel';
    attr(b.tafel, 'title', 'Alle Spiele');
    this.label(b.mit, sits ? 'aussteigen' : 'einsteigen', sits ? 'Zurück' : 'Mit einsteigen');
    const platz = sits ? null : this.ui.view.seat(r);
    b.mitten.hidden = !platz;
    if (platz) this.label(b.mitten, platz.later ? 'warten' : seat ? 'platz' : 'einsteigen', platz.later ? `${platz.verb}: ${openFrom(platz.later)}` : platz.verb);
    // Der gedrückte Knopf ist gerade verschwunden: Wer mit der Tastatur kam, landet auf seinem Gegenstück.
    if (held) (b.mit.hidden ? b.mitten : b.mit).focus({ preventScroll: true });
    b.wach.hidden = !home || this.askAwake || sits;
    const known = isPerson(r) && memory.book.known.includes(r);
    b.merken.hidden = s.kind !== 'person' || sits;
    attr(b.merken, 'aria-pressed', String(known));
    attr(b.merken, 'aria-label', known ? 'Gemerkt. Nicht mehr merken' : 'Merken');
    attr(b.merken, 'title', known ? 'Gemerkt' : 'Merken');
    if (b.merken.dataset.on !== String(known)) {
      b.merken.dataset.on = String(known);
      b.merken.firstElementChild!.innerHTML = icon(known ? 'gemerkt' : 'merken');
    }

    // Abschnitt: nur, was es wirklich gibt
    const faces = (l: readonly Ref[]) => l.map((k) => face(world, k)).filter((f) => f !== null);
    const P = this.parts, story = s.kind === 'person' && s.p.story ? openStories(this.ui).find((q) => q.id === s.p.story) : undefined;
    const sets = {
      zurück: faces(this.trail.slice(-1)), heute: s.kind === 'person' ? s.p.plan : [],
      kennt: s.kind === 'person' ? s.p.ties.flatMap((t) => { const f = face(world, t.who); return f ? [{ ...f, now: t.text }] : []; }) : [],
      erlebt: story ? story.beats.slice(-1) : [], wach: this.askAwake ? world.find('', 6) : [],
      hier: s.kind === 'ort' ? faces(s.o.here) : s.kind === 'fahrzeug' ? faces(s.v.aboard) : [], auch: faces(also.filter((k) => k !== r)),
    };
    const any = Object.values(sets).some((l) => l.length);
    b.mehr.hidden = sits || (!any && !this.wide);
    this.label(b.mehr, this.wide ? 'weniger' : 'mehr', this.wide ? 'Weniger' : 'Mehr');
    attr(b.mehr, 'aria-expanded', String(this.wide));
    this.el.classList.toggle('offen', this.wide && any);
    this.more.hidden = !this.wide || !any;
    if (this.more.hidden) return;
    this.back.set(sets.zurück);
    this.plan.set(sets.heute);
    this.ties.set(sets.kennt);
    this.beats.set(sets.erlebt);
    this.awake.set(sets.wach);
    this.here.set(sets.hier);
    this.also.set(sets.auch);
    for (const k of Object.keys(P) as (keyof typeof P)[]) P[k].box.hidden = !sets[k].length;
  }
  private label(b: HTMLButtonElement, pic: IconName, word: string): void {
    if (b.dataset.pic === pic + word) return;
    b.dataset.pic = pic + word;
    b.firstElementChild!.innerHTML = icon(pic);
    text(b.lastElementChild as HTMLElement, word);
  }
}
