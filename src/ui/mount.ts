import './pult.css';
import './folge.css';
import type { BoardPicture, Mode, MountUi, Ref, ThingId, UiHandle, UiHost } from '../contract.ts';
import { BookPanel, paperKey, type Tab } from './book.ts';
import { ClockPanel, heading } from './clock.ts';
import { DeskPanel } from './desk.ts';
import { attr, drawing, h, text } from './dom.ts';
import { Folge, type FolgeRest } from './folge.ts';
import { icon } from './icons.ts';
import { keyAction, type KeyFocus } from './keys.ts';
import { insetsOf, type Box } from './layout.ts';
import { MapPanel } from './map.ts';
import { Beacon, InSight, Labels, Slips } from './marks.ts';
import { Memory } from './memory.ts';
import { PhotoBar } from './photo.ts';
import { Rat } from './rat.ts';
import { PlayPanel } from './spiel.ts';
import { clockText, isPerson, meet, takeSeat, type Panel, type PanelName, type Ui } from './shell.ts';
import { Strip } from './strip.ts';
import { Ticket } from './ticket.ts';
import { meinAngebot, schalteGroß } from './vollbild.ts';

const TITLES = { uhr: ['Uhr und Wetter', 'klar'], karte: ['Gleisbild', 'karte'], heft: ['Bastelheft', 'heft'], pult: ['Schaltpult', 'pult'], spiel: ['Was willst du machen?', 'spielen'] } as const;
/** Was gleich kommt, wo es erst nach ein paar Sekunden zu sehen ist */
const LOS: Partial<Record<BoardPicture | 'foto', string>> = { gleis: 'Gleich kommt der Zug!', gondel: 'Es geht hinauf auf den Gipfel!', riesenrad: 'Gleich kommt dein Becher!' };
/** Wenn eine Fahrt von selbst aufhört */
const ENDE: Partial<Record<BoardPicture | 'foto', string>> = {
  fernrohr: 'Schau mal, da hinten! Deine Bilder stehen am Himmel.',
  schlitten: 'Wieder da! Der Weihnachtsmann sagt danke.', ballon: 'Gelandet! Rosa sagt: Bis bald!', gleis: 'Da fährt er hin. Bald kommt der nächste.', gondel: 'Oben angekommen! Schau, wie weit.', riesenrad: 'Einmal herum! Das Rad dreht sich weiter.', paket: 'Das war die Reise vom Geschenk.', geschenk: 'Das war die Reise vom Geschenk.', bus: 'Endstation! Der Bus hupt zum Abschied.', zug: 'Wieder am Bahnhof! Der Zug fährt weiter.',
  feuer: 'Sie winken dir. Bis bald!', zipper: 'Angekommen! Haken winkt zum Abschied.',
};
/** Einmal im Leben: Wer es schon getan hat, sieht den Hinweis nie. */
const HINTS = [['ziehen', 'Zieh am Tisch.'], ['tippen', 'Tippe jemanden an.'], ['karte', 'Auf der Karte findest du neun Gegenden.'], ['messing', 'Tipp irgendwohin. Es antwortet.']] as const;
const STILL_AFTER = 4000, PEEK = 3000;
/** So lange nach dem Herantreten zählt ein weiterer Tipp noch zum ersten, in ms */
const DOPPELT = 500;
/** So lange bleibt die Fahrkarte am Handy liegen, in ms. Dort deckt sie viel vom Bild zu. */
const STREIFEN = 12_000;

/** Was eine Oberfläche der nächsten hinterlässt, wenn die Sprache wechselt */
type Rest = {
  readonly started: boolean; readonly panel: PanelName | null; readonly scroll: number; readonly sel: Ref | null; readonly also: readonly Ref[]; readonly ticket: Ticket['rest'];
  readonly tab: Tab | undefined; readonly news: boolean; readonly hintAt: number; readonly followed: number; readonly focus: string | undefined;
  readonly folge: FolgeRest;
};

/** Setzt die Oberfläche zusammen. Kennt die Welt nur durch den Vertrag. */
export const mountUi: MountUi = (host): UiHandle => {
  // Bleibt über einen Sprachwechsel hinweg dasselbe: In einem privaten Fenster steht sonst nirgends, was im Heft war.
  const memory = new Memory(host.store);
  let now = build(host, memory, null);
  return { frame: () => now.frame(), veil: (v) => now.veil(v), renew: () => void (now = build(host, memory, now.dispose())), dispose: () => void now.dispose() };
};
function build(host: UiHost, memory: Memory, rest: Rest | null) {
  const { root, world, view, sound } = host, stop = new AbortController(), on = { signal: stop.signal };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  memory.sealed = () => view.mode().kind === 'folge';
  let sel: Ref | null = view.mode().kind === 'begleiten' ? (view.mode() as Extract<Mode, { kind: 'begleiten' }>).who : null, also: readonly Ref[] = rest?.also ?? [];
  if (rest) sel = rest.sel;
  let panel: PanelName | null = null, opener: HTMLElement | null = null, started = rest?.started ?? false, calm = false, news = rest?.news ?? false;
  /** Das gespielte Bild der Tafel, und wie weit sie gerollt war */
  let gespielt: BoardPicture | 'foto' | null = null, gerollt = 0;
  /** Dasselbe für den Schlusssatz: Eine Fahrt kann auch auf der Fahrkarte beginnen. */
  let fährt: BoardPicture | null = null;
  /** Wohin der Fokus soll, sobald der Knopf davor verschwunden ist: auf „Zurück“ im Platz, danach auf den Eintrag oder „Spielen“. Sonst begänne die Tastatur wieder ganz vorn. */
  let fokus: 'platz' | BoardPicture | 'foto' | null = null;
  /** Bis dahin lockt „Spielen“: Die Fahrt ging von selbst zu Ende. */
  let lockt = 0, angekommen = false, verabschiedet = false, wartet = false;
  /** Nur hier verdeckt die Tafel das Spiel nicht: Sie bleibt als schmale Spalte daneben offen. */
  const breit = matchMedia('(min-width: 68.75em) and (min-height: 31.3em)');
  /** Wann zuletzt etwas ausgewählt wurde oder geantwortet hat */
  let gewählt = 0;
  const schmal = matchMedia('(max-width: 44.9375em), (max-height: 31.25em) and (orientation: landscape)');
  let hidden: 'nein' | 'gleich' | 'ja' = 'nein', hideAt = 0, last = performance.now(), acted = last, nextTick = 0, hintAt = rest?.hintAt ?? Infinity, followed = rest?.followed ?? 0, surprised = 0, busy: boolean | null = null, disposed = false;
  /** Zuletzt kam ein Finger, keine Maus und keine Taste. `tap`: Er liegt noch auf der blanken Welt und hat nichts verschoben. */
  let finger = false, tap: { x: number; y: number } | null = null;

  const ui: Ui = {
    world, view, sound, memory, credits: host.credits, grafik: host.grafik,
    get sel() { return sel; }, get also() { return also; }, get panel() { return panel; }, get calm() { return calm; }, get news() { return news; },
    open, say: (n) => slips.say(n), hide, surprise,
    prefs: (p) => {
      memory.setPrefs(p);
      apply();
      tick();
    },
    setSound: (v) => {
      memory.setPrefs({ sound: v });
      // `toggle` muss noch in der Eingabe laufen, sonst sperrt der Browser den Ton.
      void sound.toggle(v).then(tick, () => slips.say({ text: 'Der Browser lässt gerade keinen Ton zu.' }));
      sound.volume(memory.prefs.volume);
    },
    vollbild: meinAngebot() === 'knopf' ? () => void schalteGroß().catch(() => slips.say({ text: 'Der Browser lässt gerade kein Vollbild zu.' })) : undefined,
    language: host.language && ((l) => {
      memory.setPrefs({ sprache: l });
      tick();
      void host.language!(l).then((ok) => ok || slips.say({ text: 'Lade die Seite einmal neu, dann erscheint sie in dieser Sprache.' }));
    }),
    photo: (motiv) => {
      if (motiv && panel === 'spiel' && breit.matches) plate.dataset.schmal = '';
      else open(null);
      if (view.mode().kind === 'foto') return view.order({ kind: 'fotoende' });
      if (!motiv) return photo.start();
      // Von einem Spiel zum nächsten: erst aufstehen, damit „Fertig“ dorthin führt, wo man vor den Spielen war.
      const m = view.mode();
      if (m.kind === 'mitfahren') view.order({ kind: m.on.startsWith('ort:') ? 'zurück' : 'frei' });
      gespielt = 'foto';
      memory.add('hints', 'spiel:foto');
      photo.start(true);
    },
    film: () => {
      memory.add('hints', 'filmwand');
      open(null);
      folge.openWall();
    },
    rundgang: () => {
      const an = !view.tour;
      if (an) open(null);
      view.order({ kind: an ? 'film' : 'frei' });
      // Wartete er nur, ändert sich die Betriebsart nicht, und niemand meldet es.
      tick();
    },
    readPaper: () => {
      const p = world.papers()[0];
      if (p) memory.setBook({ read: paperKey(p) });
      for (const i of p ? [p.lead, ...p.items] : []) meet(ui, i.story);
      news = false;
    },
    visit: (r) => {
      const m = view.mode();
      if ((m.kind === 'begleiten' || m.kind === 'mitfahren') && isPerson(r)) view.order({ kind: 'begleiten', who: r });
      else view.order({ kind: 'reisen', to: r });
    },
    get spielt() { return view.mode().kind === (gespielt === 'foto' ? 'foto' : 'mitfahren') ? gespielt : null; },
    weiter: () => {
      // Das Foto steht auf der Tafel ganz hinten.
      const alle = [...view.board().filter((e) => e.group !== 'staunen' && e.order.kind !== 'besuchen'), null], i = alle.findIndex((e) => (e?.picture ?? 'foto') === gespielt);
      const e = [...alle.slice(i + 1), ...alle.slice(0, i + 1)].find((q) => !(q?.later && 'why' in q.later));
      if (e) ui.play(e);
      else ui.photo(true);
    },
    play: (s) => {
      // Neben der schmalen Tafel sieht man die Überraschung und kann gleich noch eine starten oder zu einer anderen wechseln.
      const staunen = s.order.kind === 'überraschung';
      if (panel === 'spiel' && breit.matches) plate.dataset.schmal = '';
      else open(null);
      if (view.mode().kind === 'foto') view.order({ kind: 'fotoende' });
      const hour = s.later && 'hour' in s.later ? s.later.hour : null, { later } = takeSeat(world, view, s), why = later && 'why' in later ? later.why : null;
      gespielt = (view.mode().kind === 'mitfahren' && s.picture) || null;
      if (gespielt) {
        memory.add('hints', `spiel:${gespielt}`);
        rat.ruf();
        fokus = 'platz';
      } else if (s.order.kind === 'besuchen' && s.picture) {
        memory.add('hints', `spiel:${s.picture}`);
        rat.ruf();
      }
      if (why) slips.say({ icon: 'warten', text: why, stays: true });
      else if (hour !== null && !staunen) slips.say({ icon: 'warten', text: `Jetzt ist es ${clockText(Math.round(hour))} Uhr.`, stays: true });
      else if (gespielt && LOS[gespielt]) slips.say({ text: LOS[gespielt]!, sec: 9 }), wartet = gespielt === 'gleis';
    },
    reveal: () => {
      view.revealThings(4);
      if (innerWidth < 900) open(null);
    },
  };
  function apply(): void {
    calm = memory.prefs.motion === 'ruhig' || (memory.prefs.motion === 'system' && reduce.matches);
    document.documentElement.dataset.motion = calm ? 'ruhig' : 'voll';
    sound.volume(memory.prefs.volume);
    host.prefs(memory.prefs);
  }

  /* ------------------------------------------------------------ Aufbau */
  const strip = new Strip(ui), ticket = new Ticket(ui), slips = new Slips(ui), sight = new InSight(ui), labels = new Labels(ui), beacon = new Beacon(ui), photo = new PhotoBar(ui), folge = new Folge(ui, rest?.folge, stop.signal), rat = new Rat(ui);
  const panels: Partial<Record<PanelName, Panel>> = {};
  const make = { uhr: () => new ClockPanel(ui), karte: () => new MapPanel(ui), heft: () => new BookPanel(ui, rest?.tab), pult: () => new DeskPanel(ui), spiel: () => new PlayPanel(ui) };
  const inner = h('div', { class: 'inhalt' }), head = h('header', {});
  const plate = h('section', { class: 'fläche', hidden: true }, head, h('button', { type: 'button', class: 'zu', 'aria-label': 'Schließen', onclick: () => open(null) }, drawing(icon('zu'))), inner);
  const veil = h('div', { class: 'blende', 'aria-hidden': 'true' });
  const back = h('button', { type: 'button', class: 'taste rückholer', hidden: true, onclick: show }, h('i', { class: 'schlitz' }), drawing(icon('pult')), h('span', { class: 'wort' }, 'Bedienung'));
  const zuAnderen = h('button', { type: 'button', class: 'taste anderer', hidden: true, 'aria-label': 'Zu jemand anderem', onclick: () => { const was = view.zeigtVor; if (was) view.order({ kind: 'überraschung', was }); } }, drawing(icon('anderer')));
  /** „Zeig mir etwas anderes“: weiter zum nächsten Ort, im Rundgang und sonst auch. Mit dem Zeiger behält er den Fokus nicht, sonst schaltete die Leertaste nicht mehr den Rundgang. */
  const vor = h('button', { type: 'button', class: 'taste vor', hidden: true, 'aria-label': 'Weiter zum nächsten Ort', onkeydown: (e: KeyboardEvent) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); }, onclick: (e: MouseEvent) => {
    if (e.detail > 0) vor.blur();
    weiter();
  } }, drawing(icon('vor')));
  const weiter = () => {
    view.order({ kind: 'weiter' });
    // Man sieht sofort, dass es angekommen ist, auch wenn die Kamera noch einen Weg sucht.
    vor.classList.remove('tippt');
    void vor.offsetWidth;
    vor.classList.add('tippt');
  };
  /** Führt schon ein anderer Pfeil weiter, etwa zum nächsten Löschtrupp, genügt der. */
  const zeigVor = () => {
    vor.hidden = !started || !!panel || view.zeigtWeiter || !['film', 'frei', 'begleiten'].includes(view.mode().kind);
    vor.classList.toggle('leise', !view.tour);
  };
  const left = h('div', { class: 'links' }, slips.el, ticket.el);
  const begin = (loud: boolean) => {
    started = true;
    last = acted = performance.now();
    hintAt = last + 8000;
    // Kinder tippen doppelt. Das verblassende Bild fängt den zweiten Tipp noch ab, seine Knöpfe sind schon tot. Eine Uhr gibt frei, denn auf das Ende einer Bewegung ist kein Verlass.
    for (const e of start.children) (e as HTMLElement).inert = true;
    const schild = new AbortController();
    for (const n of ['keydown', 'keyup'] as const) addEventListener(n, (e) => { if (e.key === ' ' || e.key === 'Enter') e.preventDefault(), e.stopImmediatePropagation(); }, { capture: true, signal: schild.signal });
    setTimeout(() => {
      start.inert = true;
      schild.abort();
    }, DOPPELT);
    start.classList.add('weg');
    setTimeout(() => start.remove(), 1500);
    if (loud) ui.setSound(true);
    delete root.dataset.start;
    // Der Rundgang steht schon hinter dem Startbild und geht jetzt los. Ging das Bild verloren, führt main.ts gleich darauf dorthin zurück, wo man war.
    if (view.mode().kind === 'film') view.order({ kind: 'film' });
    tick();
  };
  const told = host.away && world.papers()[0]?.items.find((i) => i.story && i.text.length < 120)?.text;
  const start = host.start.el;
  host.start.language = ui.language ?? null;
  if (!rest && host.away) host.start.tell(host.away, told || undefined);
  else host.start.renew();
  root.classList.add('stellpult');
  if (!started) root.dataset.start = '';
  const parts = [veil, labels.el, beacon.el, photo.cross, strip.corner, sight.el, rat.finger, zuAnderen, vor, left, rat.el, strip.el, photo.el, photo.print, plate, back, slips.live, folge.el];
  // Ein Startbild, das schon steht, bleibt stehen. Umgehängt verlöre es den Fokus, und seine Bewegungen begännen von vorn.
  if (!started && start.parentNode === root) start.before(...parts);
  else root.append(...parts, ...(started ? [] : [start]));

  // Verdeckter Rand für die Kamera. Nur gemessen, wenn sich wirklich etwas geändert hat.
  let edge = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, taken: readonly Box[] = [], knopf: Box | null = null, sent = '';
  const measure = () => {
    const boxes: Box[] = [];
    if (folge.active) boxes.push({ left: 0, right: innerWidth, top: innerHeight - folge.covered, bottom: innerHeight });
    else if (started && hidden === 'nein') for (const e of [strip.el, photo.el, ticket.el, plate]) if (!e.hidden && e.offsetWidth) boxes.push(e.getBoundingClientRect());
    const i = insetsOf(boxes, innerWidth, innerHeight), key = JSON.stringify(i);
    // Die Tonecke verdeckt der Kamera nichts Nennenswertes, nur Schilder sollen nicht darunter.
    knopf = vor.offsetWidth ? vor.getBoundingClientRect() : null;
    taken = [...boxes, ...(strip.corner.offsetWidth ? [strip.corner.getBoundingClientRect()] : []), ...(knopf ? [knopf] : [])];
    edge = { left: i.left, top: i.top, right: innerWidth - i.right, bottom: innerHeight - i.bottom };
    if (key !== sent) {
      sent = key;
      view.insets(i);
    }
  };
  const watch = new ResizeObserver(() => {
    // Die Leiste bricht bei großer Schrift um; Fahrkarte und Flächen weichen ihr aus.
    if (strip.el.offsetHeight) {
      root.style.setProperty('--leiste', `${strip.el.offsetHeight}px`);
      root.style.setProperty('--spalte', `${strip.el.offsetWidth}px`);
    }
    measure();
  });
  for (const e of [root, strip.el, vor, photo.el, ticket.el, plate, folge.gauge]) watch.observe(e);

  /* ------------------------------------------------------------ Flächen */
  function open(p: PanelName | null, focus?: 'suche', zettelBleibt = false): void {
    if (p === panel) {
      if (p && focus) (panels.karte as MapPanel).focusSearch();
      return;
    }
    if (p && hidden !== 'nein') show();
    // Die Titelkarte verblasst noch, wenn jemand gleich etwas öffnet. Dann weicht sie sofort.
    if (p && started) start.remove();
    if (!zettelBleibt) slips.clear();
    const inside = plate.contains(document.activeElement);
    if (panel === 'spiel') gerollt = inner.scrollTop;
    delete plate.dataset.schmal;
    if (p) {
      if (!panel) opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      const q = (panels[p] ??= make[p]());
      const t = heading(TITLES[p][0], TITLES[p][1]);
      head.replaceChildren(t);
      attr(plate, 'aria-label', TITLES[p][0]);
      inner.replaceChildren(q.el);
      inner.scrollTop = p === 'spiel' ? gerollt : 0;
      if (p === 'karte') learn('karte');
      panel = p;
      plate.dataset.art = p;
      plate.hidden = false;
      q.opened();
      if (focus && p === 'karte') (q as MapPanel).focusSearch();
      else t.focus({ preventScroll: true });
    } else {
      panel = null;
      plate.hidden = true;
      // Er war unter der Fläche fort und bekäme den Fokus sonst nicht zurück.
      zeigVor();
      if (inside) opener?.isConnected && opener !== document.body ? opener.focus({ preventScroll: true }) : (document.activeElement as HTMLElement | null)?.blur();
      opener = null;
    }
    tick();
    measure();
  }
  /** Unter dem Rand der Spieltafel liegen noch Bilder. */
  function zeigtMehr(): void {
    plate.toggleAttribute('data-mehr', panel === 'spiel' && inner.scrollHeight - inner.scrollTop - inner.clientHeight > 16);
  }
  inner.addEventListener('scroll', zeigtMehr, { passive: true });
  function hide(): void {
    if (hidden !== 'nein') return;
    open(null);
    hidden = 'gleich';
    hideAt = performance.now() + PEEK;
    slips.say({ icon: 'tippen', text: finger ? 'Tipp irgendwohin, dann bin ich wieder da.' : 'H oder eine Berührung holt mich zurück.', sec: PEEK / 1000 });
    root.dataset.weg = 'gleich';
    measure();
  }
  function show(): void {
    if (hidden === 'nein') return;
    const focused = document.activeElement === back;
    hidden = 'nein';
    delete root.dataset.weg;
    back.hidden = true;
    slips.clear();
    if (focused) strip.tiles.uhr.focus({ preventScroll: true });
    last = performance.now();
    tick();
    measure();
  }
  function surprise(): void {
    const a = world.ask({ kind: 'überraschung' });
    slips.say({ text: a.text ?? 'Klick.', sec: 4 });
    if (a.ok) surprised = performance.now() + 8000;
  }
  function choose(r: Ref | null, more: readonly Ref[]): void {
    sel = r;
    gewählt = performance.now();
    also = more;
    if (r) {
      memory.visit(r);
      learn('tippen');
      if (isPerson(r)) {
        const s = world.person(r)?.story ?? null;
        if (meet(ui, s)) news = true;
      }
      found(r);
    }
    ticket.show(r);
    if (r) slips.clear(true);
    measure();
  }
  const learn = (what: string) => memory.add('hints', what);
  const found = (r: Ref) => {
    if (world.atlas.finds.some((f) => f.ref === r) && memory.find(r, world.clock().day)) news = true;
  };

  /** Wer mit seinem Geschenk mitgereist ist, steht schon davor, auch wenn er sich gerade umschaut. */
  const vorDerTür = (at: Ref): boolean => {
    const m = view.mode(), tür = world.locate(at), { from } = view.where();
    return m.kind === 'mitfahren' && (m.on === 'ort:werkstatt' || m.on === 'ort:wunschrad') && !!tür && Math.hypot(tür[0] - from[0], tür[1] - from[1]) < 14;
  };

  /* ---------------------------------------------------------- Meldungen */
  const off = [
    view.on((e) => {
      folge.hear(e);
      if (e.kind === 'gewählt') choose(e.ref, e.also);
      else if (e.kind === 'gesehen') found(e.ref);
      else if (e.kind === 'angekommen') angekommen = true;
      else if (e.kind === 'abschied') {
        const satz = (gespielt ?? fährt) && ENDE[(gespielt ?? fährt)!];
        if (satz) verabschiedet = true, slips.say({ text: satz, sec: 7 });
      }
      else if (e.kind === 'scharf') photo.zeige(e.x, e.y);
      else if (e.kind === 'art') {
        if (e.mode.kind === 'frei') hintAt = Math.max(hintAt, (acted = performance.now()) + 8000);
        if ((e.mode.kind === 'foto' || e.mode.kind === 'folge' || e.mode.kind === 'mitfahren') && panel && !(e.mode.kind !== 'folge' && plate.dataset.schmal !== undefined)) open(null);
        // Wer beim Mitfahren fotografiert, spielt danach weiter.
        const eben = gespielt ?? fährt, { mode } = e;
        if (mode.kind !== 'foto') fährt = mode.kind === 'mitfahren' ? view.board().find((b) => b.order.kind === 'mitfahren' && b.order.on === mode.on)?.picture ?? null : null;
        if (e.mode.kind !== 'mitfahren' && e.mode.kind !== 'foto') [gespielt, fokus] = [null, gespielt];
        rat.neu();
        if (eben === 'foto' && e.mode.kind !== 'foto') slips.clear();
        const gesagt = verabschiedet;
        verabschiedet = false;
        if (angekommen) {
          angekommen = false;
          lockt = performance.now() + 9000;
          if (!gesagt) slips.say({ text: (eben && ENDE[eben]) || 'Hier ist Schluss.', sec: 7 });
        }
        followed = performance.now();
        slips.clearCaption();
        if (e.mode.kind !== 'film') wake();
        tick();
        measure();
      } else if (e.kind === 'einstellung') {
        if (memory.prefs.captions && started && hidden === 'nein' && !sel && !panel) slips.film(e.about, e.text);
      } else if (e.kind === 'ansage') slips.say({ text: `Nächster Halt: ${e.stop}` });
      else if (e.kind === 'antwort') {
        const t = e.thing && world.atlas.things.find((q) => q.id === e.thing), words = e.answer.text ?? '';
        if (!t) {
          // Die Karte liegt schon da. Der Satz steht auf ihr oder ist nur für Vorleser.
          if (words && e.answer.ok && e.thing && e.thing === sel && !view.hint()) {
            gewählt = performance.now();
            ticket.antwort(words);
            text(slips.live, words);
            return;
          }
          // Auf einem Platz sieht man, was geschah: Der Satz dazu bleibt klein und steht dort, wo eben noch der Rat stand.
          if (words && e.answer.ok && view.hint()) {
            rat.ergebnis(words);
            text(slips.live, words);
          } else if (words) slips.say({ text: words });
          return;
        }
        learn('messing');
        if (t.kind === 'schild') {
          const w = world.atlas.thread.find((q) => q.thing === t.id);
          if (w && memory.find(t.id, world.clock().day)) {
            news = true;
            slips.say({ title: w.word, text: 'Ein Papierschild an einem roten Faden.' });
          }
          return;
        }
        found(t.id);
        // Beim ersten Mal steht der Name dabei, später nur noch, was zu sagen ist.
        const first = memory.add('hints', `griff:${t.id}`);
        if (first || words) slips.say({ title: first ? t.name : undefined, text: words, sec: words ? undefined : 4 });
      }
      if (e.kind !== 'einstellung') strip.tick();
    }),
    world.on((e) => {
      // Zeitung und Geschichten der Filmwelt sind für das eigene Heft keine Neuigkeit.
      if (memory.sealed()) return;
      if (e.kind === 'zeitung') news = true;
      else if (e.kind === 'geschehen' && e.on && e.what.mein === 'ruft') vorDerTür(e.what.at) || slips.say({ icon: 'geschenk', text: `${e.what.text}.`, sec: 12, ...(sel !== e.what.at && { go: e.what.at }) });
      else if (e.kind === 'geschichte') news ||= !!memory.book.met.includes(e.story);
      // Der rote Knopf löst nur Seltenes aus. Was in den Gegenden ohnehin beginnt, soll ihm den Zettel nicht wegnehmen.
      else if (e.kind === 'geschehen' && e.on && performance.now() < surprised && (e.what.region === 'region:stadt' || e.what.weight >= 8)) {
        surprised = 0;
        slips.say({ text: `${e.what.text}.`, sec: 9, go: e.what });
      }
    }),
  ];

  /* ------------------------------------------------------------ Eingabe */
  // Vor dem Herantreten gehört keine Taste der Kamera, die ebenfalls am Fenster lauscht.
  addEventListener('keydown', (e) => ((!started && !start.contains(e.target as Node)) || (folge.wall && e.key !== 'Escape' && !folge.el.contains(e.target as Node))) && e.stopPropagation(), { capture: true, signal: stop.signal });
  // Vor der Kamera, die am selben Fenster lauscht: Ihr gehört der Pfeil, solange der Rundgang weder läuft noch wartet.
  addEventListener('keydown', (e) => {
    if (!started || e.defaultPrevented || keyAction(e, focusKind(e.target), false, false, view.tour && !panel && !folge.wall)?.do !== 'weiter') return;
    e.preventDefault();
    if (!e.repeat) weiter();
  }, { capture: true, signal: stop.signal });
  // Der Rahmen um die Anlage gehört zum Wandern mit Tab. Wer klickt und dann Pfeile drückt, braucht ihn nicht.
  addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    root.dataset.tab = '';
    if (started && !e.repeat) sight.genau();
  }, { capture: true, signal: stop.signal });
  addEventListener('pointerdown', () => { delete root.dataset.tab; }, { capture: true, signal: stop.signal });
  const focusKind = (t: EventTarget | null): KeyFocus => {
    const e = t instanceof HTMLElement ? t : null;
    if (e?.matches('input[type=range]')) return 'regler';
    if (e?.matches('input, textarea, select')) return 'text';
    return e?.closest('button, summary, a') ? 'taste' : 'frei';
  };
  const letGo = () => {
    // Eine Ebene zurück: Fläche, Foto, Mitfahren, Begleiten, Fahrkarte
    const m = view.mode();
    if (hidden !== 'nein') show();
    else if (panel) open(null);
    else if (m.kind === 'foto') view.order({ kind: 'fotoende' });
    else if (m.kind === 'mitfahren') view.order(m.who ? { kind: 'begleiten', who: m.who } : { kind: 'frei' });
    else if (m.kind === 'begleiten') view.order({ kind: 'frei' });
    else if (sel) view.order({ kind: 'abwählen' });
  };
  addEventListener('keydown', (e) => {
    wake(e);
    if (!started || e.defaultPrevented) return;
    if (folge.active || folge.wall) {
      // Der Film kennt nur wenige Tasten: Jede andere führte mitten in der Geschichte irgendwohin.
      const was = keyAction(e, focusKind(e.target), false, memory.prefs.keys)?.do;
      const a = was === 'ebene' ? () => folge.back() : was === 'rundgang' ? () => folge.flip() : was === 'ton' ? () => ui.setSound(!sound.on) : was === 'vollbild' ? ui.vollbild : null;
      if (a) e.preventDefault();
      if (a && !e.repeat) a();
      return;
    }
    const a = keyAction(e, focusKind(e.target), view.mode().kind === 'foto', memory.prefs.keys);
    if (!a) return;
    e.preventDefault();
    if (e.repeat && a.do !== 'schärfe') return;
    if (a.do === 'ebene') letGo();
    else if (a.do === 'rundgang') ui.rundgang();
    else if (a.do === 'foto') ui.photo();
    else if (a.do === 'auslösen') void photo.shoot();
    else if (a.do === 'schärfe') photo.move(a.dx, a.dy);
    else if (a.do === 'ton') ui.setSound(!sound.on);
    else if (a.do === 'vollbild') ui.vollbild?.();
    else if (a.do === 'griffe') ui.reveal();
    else if (a.do === 'ausblenden') hidden === 'nein' ? hide() : show();
    else if (a.do === 'suchen') open('karte', 'suche');
    else if (a.do === 'zurück') view.order({ kind: 'zurück' });
    else if (a.do === 'tisch') view.order({ kind: 'reisen', to: 'tisch' });
    else if (a.do === 'fläche') open(panel === a.which ? null : a.which);
    else if (a.do === 'region') {
      const r = world.atlas.regions[a.index];
      if (r) view.order({ kind: 'reisen', to: r.id });
    }
  }, on);
  // Im Vollbild gehört das erste Escape dem Browser: Er beendet es, und die Seite erfährt nur das hier. Erst das nächste schließt eine Ebene.
  document.addEventListener('fullscreenchange', tick, on);
  /** Geweckte Tasten nehmen erst die nächste Berührung an, sonst träfe der Klick derselben Berührung die Leiste statt der Welt. */
  let drowsy = 0;
  const awake = () => {
    clearTimeout(drowsy);
    delete root.dataset.schlaf;
  };
  function wake(e?: Event): void {
    last = performance.now();
    if (e instanceof PointerEvent) finger = e.pointerType !== 'mouse';
    else if (e?.type === 'keydown') finger = false;
    // Wer nur die Maus bewegt, sucht vielleicht gerade und soll den Hinweis bekommen.
    if (e && (e.type !== 'pointermove' || (e as PointerEvent).buttons)) {
      acted = last;
      // Auch wer auf der Fahrkarte oder in der Leiste tippt, ist noch beschäftigt.
      if (busy !== null) view.busy(busy);
    }
    if (e?.type === 'pointerdown' && (root.dataset.ruhe !== undefined || (finger ? hidden !== 'nein' : root.dataset.weg === 'ganz'))) {
      root.dataset.schlaf = finger && hidden !== 'nein' ? 'ganz' : '';
      clearTimeout(drowsy);
    }
    if (root.dataset.ruhe !== undefined) delete root.dataset.ruhe;
    // Wer mit dem Finger durch die blanke Welt schiebt, will sie blank behalten. Ihm genügt ein Tipp.
    if (hidden === 'ja' && !finger) {
      back.hidden = false;
      root.dataset.weg = 'blick';
    }
  }
  // Wecken geschieht nebenbei: Die Berührung selbst wirkt trotzdem ganz normal in der Welt.
  for (const n of ['pointermove', 'pointerdown', 'wheel', 'focusin'] as const) addEventListener(n, wake, { capture: true, passive: true, signal: stop.signal });
  for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, () => { if (root.dataset.schlaf !== undefined) drowsy = window.setTimeout(awake, 60); }, { capture: true, signal: stop.signal });
  addEventListener('pointerdown', (e) => {
    tap = hidden !== 'nein' && finger && e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
  }, { capture: true, signal: stop.signal });
  addEventListener('pointermove', (e) => {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 12) tap = null;
  }, { capture: true, signal: stop.signal });
  addEventListener('pointercancel', () => (tap = null), { capture: true, signal: stop.signal });
  addEventListener('pointerup', (e) => {
    if (!tap) return;
    tap = null;
    // Dieser Tipp holt nur die Bedienung zurück. Die Kamera lässt ohne ihn los, wenn der Browser den Zeiger freigibt.
    e.stopPropagation();
    show();
  }, { capture: true, signal: stop.signal });
  let drag: { x: number; y: number } | null = null;
  addEventListener('pointerdown', (e) => {
    drag = root.contains(e.target as Node) ? null : { x: e.clientX, y: e.clientY };
    // Der Schärfepunkt gehört den Pfeiltasten; ein Tipp ins Bild macht ihn ungültig.
    if (drag) photo.cross.hidden = true;
  }, { capture: true, signal: stop.signal });
  addEventListener('pointermove', (e) => drag && e.buttons && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 24 && learn('ziehen'), on);
  addEventListener('pointerup', () => (drag = null), { capture: true, signal: stop.signal });
  addEventListener('resize', measure, on);
  reduce.addEventListener('change', apply, on);
  // Wird das Fenster schmaler, etwa beim Drehen, ist neben dem Spiel kein Platz mehr für die Spalte: Sie läge auf der Leiste. Wie in jedem schmalen Fenster geht sie beim Spielen zu.
  breit.addEventListener('change', () => breit.matches || plate.dataset.schmal === undefined || open(null, undefined, true), on);

  /* --------------------------------------------------------------- Takt */
  function tick(): void {
    if (disposed) return;
    const now = performance.now(), m = view.mode(), c = world.clock();
    root.style.setProperty('--dunkel', `${Math.round(c.night * 100)}%`);
    const p = world.papers()[0];
    // Beim allerersten Besuch ist noch nichts neu: Die Zeitung von heute gilt als bekannt.
    if (p && !memory.sealed() && !memory.book.read) memory.setBook({ read: paperKey(p) });
    if (p && !memory.sealed() && paperKey(p) !== memory.book.read && !(panel === 'heft')) news = true;
    if (panel === 'heft') news = false;
    const isPhoto = m.kind === 'foto';
    zuAnderen.hidden = !started || !view.zeigtWeiter;
    zeigVor();
    folge.tick();
    const story = folge.active;
    strip.el.hidden = !started || isPhoto || story;
    // Was hinter der Kapitelwand oder dem Film liegt, ist auch für Tastatur und Vorleser weg.
    for (const e of [strip.el, left, rat.el, zuAnderen, vor, plate, back, sight.el, labels.el, beacon.el]) e.inert = story || folge.wall;
    photo.el.hidden = !isPhoto;
    left.classList.toggle('foto', isPhoto);
    strip.tick();
    photo.tick();
    ticket.tick();
    slips.tick(now);
    // Sobald er zu sehen ist, stimmt „Gleich kommt der Zug!“ nicht mehr.
    if (wartet && view.hint()) wartet = false, slips.clear();
    rat.tick(now, !!panel && plate.dataset.schmal === undefined);
    if (panel) panels[panel]!.tick();
    strip.tiles.spiel.classList.toggle('lockt', now < lockt && !panel);
    zeigtMehr();
    if (fokus) {
      const a = document.activeElement, ort = fokus, leer = !a || a === document.body || !a.checkVisibility();
      fokus = null;
      if (ort === 'platz') leer && ticket.heraus();
      else if (leer || ticket.el.contains(a) || photo.el.contains(a)) panel === 'spiel' ? (panels.spiel as PlayPanel).zeige(ort) : panel || strip.tiles.spiel.focus({ preventScroll: true });
    }
    sight.tick(now);

    const keysIn = strip.el.contains(document.activeElement) && document.activeElement!.matches(':focus-visible');
    // Wer zum ersten Mal da ist, soll die Leiste sehen, bis der Rat gegeben ist.
    const neu = m.kind === 'film' && (!memory.book.hints.includes('tippen') || slips.busy);
    if (!neu && (m.kind === 'film' || (m.kind === 'folge' && m.state === 'läuft')) && started && !panel && !sel && !keysIn && hidden === 'nein' && now - last > STILL_AFTER) root.dataset.ruhe = '';
    if (hidden === 'gleich' && now > hideAt) {
      hidden = 'ja';
      root.dataset.weg = 'ganz';
    } else if (hidden === 'ja' && now - last > PEEK && document.activeElement !== back) {
      back.hidden = false; // bleibt für Tastatur und Vorleser erreichbar, nur unsichtbar
      root.dataset.weg = 'ganz';
    }
    beacon.tick(now, memory.prefs.beacon && started && hidden === 'nein' && !panel && !view.zeigtVor && (m.kind === 'frei' || m.kind === 'film'), m.kind === 'film');
    if (m.kind === 'begleiten' && isPerson(m.who) && now - followed > 45_000) {
      followed = Infinity;
      memory.add('known', m.who);
    }
    // Am Handy geht der Streifen von selbst und gibt das Bild wieder frei.
    if (sel && m.kind === 'frei' && !panel && schmal.matches && ticket.ruht && now - gewählt > STREIFEN) view.order({ kind: 'abwählen' });
    const quiet = !started || !!panel || (!!sel && !ticket.ruht) || calm || !memory.prefs.autoFilm || isPhoto || story || folge.wall;
    if (quiet !== busy) view.busy((busy = quiet));
    if (now > hintAt && now - acted > 8000 && !sel && !panel && !slips.busy && hidden === 'nein' && !isPhoto && !story && !folge.wall && !view.zeigtVor) {
      // Der Rundgang verträgt nur einen: dass man die Welt anfassen darf.
      const film = view.tour, hint = HINTS.find((q) => (!film || q[0] === 'tippen') && !memory.book.hints.includes(q[0]));
      hintAt = hint || film ? now + 20_000 : Infinity;
      if (hint) {
        learn(hint[0]);
        slips.say({ icon: hint[0], text: hint[1], sec: 6, quiet: true });
      }
    }
  }

  apply();
  // Gruß und Weiche standen früher bei den Einstellungen: einmal an die Welt übergeben.
  const old = rest ? null : memory.handover;
  if (old?.greeting) world.ask({ kind: 'gruß', text: old.greeting });
  const route = old?.route;
  if (route && route !== 'auto') {
    const t = world.atlas.things.find((q) => q.kind === 'weiche' && q.positions?.some((p) => p.id === route));
    if (t) world.ask({ kind: 'berühren', thing: t.id as ThingId, position: route });
  }
  if (sel) ticket.show(sel);
  if (rest) {
    ticket.resume(rest.ticket);
    if (rest.panel) open(rest.panel);
    inner.scrollTop = rest.scroll;
    if (rest.focus) root.querySelector<HTMLElement>(`[data-sprache="${rest.focus}"]`)?.focus({ preventScroll: true });
  }
  tick();
  measure();

  /** Bilder bis zum Einlass. Das erste ist beim Aufruf noch nicht auf dem Schirm, dahinter wäre es kurz schwarz. */
  let bis = started ? 0 : 3;
  return {
    frame: (): void => {
      if (bis && !--bis) host.start.ready(begin);
      const now = performance.now();
      if (now > nextTick) {
        nextTick = now + 250;
        tick();
      }
      rat.frame();
      if (hidden === 'nein') {
        labels.frame(now, edge, taken, knopf, started && !panel && !folge.active && !folge.wall, !!drag);
        beacon.frame(edge, knopf);
      }
    },
    veil: (v: number): void => {
      veil.style.opacity = v.toFixed(3);
    },
    dispose: (): Rest => {
      const left: Rest = {
        started, panel, scroll: inner.scrollTop, sel, also, ticket: ticket.rest, tab: (panels.heft as BookPanel | undefined)?.tab ?? rest?.tab, news, hintAt, followed,
        focus: document.activeElement instanceof HTMLElement ? document.activeElement.dataset.sprache : undefined,
        folge: folge.rest,
      };
      disposed = true;
      stop.abort();
      clearTimeout(drowsy);
      watch.disconnect();
      for (const f of off) f();
      // Das Startbild bleibt eingehängt, siehe oben.
      for (const e of [...root.children]) if (started || e !== start) e.remove();
      for (const k of ['ruhe', 'weg', 'schlaf', 'folge']) delete root.dataset[k];
      return left;
    },
  };
}
