import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SOURCES, TAKES } from '../src/audio/takes.ts';
import type { Store } from '../src/contract.ts';
import { DESCRIBED, recordings } from '../src/credits/recordings.ts';
import { keyAction, type KeyFocus } from '../src/ui/keys.ts';
import { clear, insetsOf, seat, spread, tuck } from '../src/ui/layout.ts';
import { BOOK0, Memory, PREFS0 } from '../src/ui/memory.ts';
import { angebot } from '../src/ui/vollbild.ts';

const store = (init: Record<string, string> = {}): Store & { data: Record<string, string> } => {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

test('alte Einstellungen werden übernommen, Gruß und Weiche an die Welt übergeben', () => {
  const s = store({ 'tischrand.wahl': JSON.stringify({ quality: 'mittel', route: 'see', greeting: 'Hallo Oma', calm: true, doors: [3, 3, 7, 99, 'x'] }) });
  const m = new Memory(s);
  assert.equal(m.prefs.quality, 'mittel');
  assert.equal(m.prefs.motion, 'ruhig');
  assert.deepEqual(m.book.doors, [3, 7]);
  assert.deepEqual(m.handover, { greeting: 'Hallo Oma', route: 'see' });
  // Beim zweiten Start ist nichts mehr zu übergeben, und es fehlt nichts.
  const again = new Memory(s);
  assert.equal(again.handover, null);
  assert.deepEqual(again.prefs, m.prefs);
  assert.deepEqual(again.book, m.book);
});

test('kaputter oder verweigerter Speicher ergibt Vorgaben', () => {
  for (const bad of ['{', '[]', 'null', '7', '{"v":2,"motion":4,"volume":{"musik":"laut","gesamt":9},"blur":"viel"}']) {
    const m = new Memory(store({ 'tischrand.wahl': bad, 'tischrand.heft': bad }));
    assert.equal(m.prefs.motion, 'system');
    assert.equal(m.prefs.blur, 'dezent');
    assert.equal(m.prefs.volume.musik, PREFS0.volume.musik);
    assert.ok(m.prefs.volume.gesamt <= 1);
    assert.deepEqual(m.book, BOOK0);
  }
  const no = (): never => { throw new Error('gesperrt'); };
  const m = new Memory({ getItem: no, setItem: no });
  m.setVolume({ musik: 0.2 });
  assert.deepEqual(m.prefs.volume, { ...PREFS0.volume, musik: 0.2 });
});

test('Namen in der Welt: an, bis sie jemand ausschaltet, und das bleibt so', () => {
  const s = store();
  assert.equal(new Memory(s).prefs.names, true);
  new Memory(s).setPrefs({ names: false });
  assert.equal(new Memory(s).prefs.names, false);
  assert.equal(new Memory(store({ 'tischrand.wahl': '{"v":2,"names":"nein"}' })).prefs.names, true);
});

test('das Heft merkt sich Neues einmal und verliert beim Leeren nur den Inhalt', () => {
  const m = new Memory(store());
  assert.equal(m.add('known', 'person:eilig'), true);
  assert.equal(m.add('known', 'person:eilig'), false);
  assert.equal(m.find('ort:see', 4), true);
  assert.equal(m.find('ort:see', 5), false);
  m.add('hints', 'ziehen');
  for (const r of ['ort:a', 'ort:b', 'ort:a', 'ort:c', 'ort:d', 'ort:e', 'ort:f'] as const) m.visit(r);
  assert.deepEqual(m.book.recent, ['ort:f', 'ort:e', 'ort:d', 'ort:c', 'ort:a']);
  m.clearBook();
  assert.deepEqual(m.book, { ...BOOK0, hints: ['ziehen'] });
});

test('im Film bleibt das Heft, wie es war, nur gesehene Kapitel kommen dazu', () => {
  const s = store(), m = new Memory(s);
  m.add('known', 'person:eilig');
  m.find('ort:see', 4);
  const before = { ...s.data }, book = m.book;
  let film = true;
  m.sealed = () => film;
  assert.equal(m.add('known', 'person:wanda'), false);
  assert.equal(m.add('met', 'geschichte:zug'), false);
  assert.equal(m.add('hints', 'tippen'), false);
  assert.equal(m.find('ort:bahnhof', 9), false);
  m.visit('ort:bahnhof');
  m.setBook({ read: 'Tag 9' });
  assert.deepEqual(m.book, book);
  assert.deepEqual(s.data, before);
  m.sawChapter('eilig/1');
  assert.deepEqual(Object.keys(s.data).filter((k) => s.data[k] !== before[k]), ['tischrand.film']);
  assert.deepEqual(new Memory(s).film.seen, ['eilig/1']);
  // Was vor der zweiten Folge gesehen war, bleibt gesehen, und keine andere Folge erbt es.
  assert.deepEqual(new Memory(store({ 'tischrand.film': '{"v":1,"words":true,"begun":true,"seen":["1","eilig/1","2"]}' })).film.seen, ['eilig/1', 'eilig/2']);
  film = false;
  assert.equal(m.find('ort:bahnhof', 9), true);
});

test('Kurztasten: deutsche Tastatur, Eingabefelder, Foto, abschaltbar', () => {
  const k = (key: string, focus: KeyFocus = 'frei', photo = false, letters = true, extra = {}) => keyAction({ key, ctrlKey: false, metaKey: false, altKey: false, ...extra }, focus, photo, letters);
  assert.deepEqual(k('/'), { do: 'suchen' }); // liegt auf Umschalt+7
  assert.deepEqual(k('7'), { do: 'region', index: 6 });
  assert.deepEqual(k('j'), { do: 'fläche', which: 'spiel' });
  assert.deepEqual([k('v'), k('f')], [{ do: 'vollbild' }, { do: 'foto' }]);
  assert.equal(k('v', 'frei', false, true, { ctrlKey: true }), null); // einfügen
  assert.equal(k('k', 'text'), null);
  assert.equal(k('Backspace', 'text'), null);
  assert.deepEqual(k('Escape', 'text'), { do: 'ebene' });
  assert.deepEqual(k(' '), { do: 'rundgang' });
  assert.equal(k(' ', 'taste'), null);
  assert.deepEqual(k(' ', 'frei', true), { do: 'auslösen' });
  assert.deepEqual(k('ArrowLeft', 'frei', true), { do: 'schärfe', dx: -1, dy: 0 });
  assert.equal(k('ArrowLeft', 'regler', true), null);
  assert.equal(k('ArrowLeft'), null); // gehört der Kamera
  assert.equal(k('ArrowRight'), null);
  const tour = (key: string, focus: KeyFocus = 'frei', extra = {}) => keyAction({ key, ctrlKey: false, metaKey: false, altKey: false, ...extra }, focus, false, false, true);
  assert.deepEqual(tour('ArrowRight'), { do: 'weiter' }); // auch ohne Buchstabentasten
  assert.deepEqual(tour('ArrowRight', 'taste'), { do: 'weiter' });
  for (const f of ['text', 'regler'] as const) assert.equal(tour('ArrowRight', f), null);
  assert.equal(tour('ArrowRight', 'frei', { altKey: true }), null);
  assert.equal(tour('ArrowLeft'), null);
  assert.equal(k('k', 'frei', false, false), null);
  assert.deepEqual(k('Escape', 'frei', false, false), { do: 'ebene' });
  assert.equal(k('f', 'frei', false, true, { ctrlKey: true }), null);
});

test('Vollbild: ein Knopf nur, wo er hält, was er verspricht', () => {
  const finger = 5;
  assert.equal(angebot({ maxTouchPoints: finger }, true), 'knopf'); // Android
  assert.equal(angebot({ maxTouchPoints: 0 }, true), 'knopf');
  assert.equal(angebot({ maxTouchPoints: 0 }, false), null); // eingebettet, ohne Erlaubnis
  assert.equal(angebot({ standalone: false, maxTouchPoints: 0 }, true), 'knopf'); // Safari am Mac
  assert.equal(angebot({ standalone: false, maxTouchPoints: finger }, undefined), 'symbol'); // iPhone
  assert.equal(angebot({ standalone: false, maxTouchPoints: finger }, true), 'symbol'); // iPad: ein Wisch nach unten beendete es
  assert.equal(angebot({ standalone: true, maxTouchPoints: finger }, true), null); // läuft schon vom Symbol aus
});

test('verdeckter Rand nimmt die günstigste Seite', () => {
  const strip = { left: 850, top: 720, right: 1428, bottom: 798 };
  assert.deepEqual(insetsOf([strip], 1440, 810), { top: 0, right: 0, bottom: 90, left: 0 });
  const map = { left: 516, top: 110, right: 1428, bottom: 710 };
  assert.equal(insetsOf([strip, map], 1440, 810).right, 924);
  const tall = { left: 12, top: 188, right: 372, bottom: 798 };
  assert.deepEqual(insetsOf([tall], 1440, 810), { top: 0, right: 0, bottom: 0, left: 372 });
  assert.deepEqual(insetsOf([], 1440, 810), { top: 0, right: 0, bottom: 0, left: 0 });
});

test('gedrängte Tasten rücken auseinander und bleiben im Rahmen', () => {
  const p = spread(Array.from({ length: 10 }, (_, i) => ({ x: 150 + (i % 3), y: 100 + (i % 2) })), 52, 52, 350, 220);
  for (let a = 0; a < p.length; a++) {
    assert.ok(p[a]!.x >= 26 && p[a]!.x <= 324 && p[a]!.y >= 26 && p[a]!.y <= 194);
    for (let b = a + 1; b < p.length; b++) assert.ok(Math.abs(p[a]!.x - p[b]!.x) > 44 || Math.abs(p[a]!.y - p[b]!.y) > 44, `${a} und ${b} überdecken sich`);
  }
});

test('reicht der Platz nicht, fallen die unwichtigsten Tasten weg statt zu überlappen', () => {
  const dense = Array.from({ length: 30 }, (_, i) => ({ x: 100 + (i % 6) * 12, y: 100 + Math.floor(i / 6) * 9 }));
  const p = seat(dense, 52, 52, 337, 210);
  assert.ok(p.length >= 8 && p.length < 30);
  for (const [i, a] of p.entries()) for (const b of p.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= 50 || Math.abs(a.y - b.y) >= 50);
  assert.equal(seat(dense.slice(0, 5), 52, 52, 337, 210).length, 5);
});

test('verschieden breite Tasten rücken nur so weit wie nötig auseinander', () => {
  const p = spread([{ x: 50, y: 50, w: 100 }, { x: 60, y: 50, w: 40 }], 0, 44, 300, 44);
  assert.ok(p[1]!.x - p[0]!.x >= 69 && p[1]!.x - p[0]!.x < 75, `${p[1]!.x - p[0]!.x}`);
});

test('ein Schild weicht der Bahn aus und bleibt sonst, wo es ist', () => {
  const line = Array.from({ length: 11 }, (_, i) => ({ x: 40 + i * 2, y: 50 })), land = { left: 0, top: 0, right: 100, bottom: 100 };
  assert.deepEqual(clear({ x: 50, y: 50 }, 60, 20, []), { x: 50, y: 50 });
  assert.ok(Math.abs(clear({ x: 50, y: 50 }, 60, 20, line, land).y - 50) > 10);
});

test('Mitwirkende: jede verwendete Aufnahme steht genau einmal da, mit allem, was CC BY verlangt', () => {
  const all = recordings().flatMap((g) => g.items), used = new Set(Object.values(TAKES).flatMap((t) => t.from));
  assert.deepEqual(all.map((c) => c.source + c.title).sort(), [...used].map((id) => SOURCES[id].page + SOURCES[id].title).sort());
  for (const c of all) {
    assert.ok(c.title && c.author && c.licence && c.edit, c.title);
    assert.match(c.source, /^https:/);
    if (c.licence.startsWith('CC ')) assert.match(c.licenceUrl ?? '', /^https:\/\/creativecommons\.org\//, c.title);
  }
});

test('Mitwirkende: übersetzt werden nur unsere eigenen Beschreibungen, und jede kommt noch vor', () => {
  const all = recordings().flatMap((g) => g.items);
  assert.deepEqual([...new Set(all.filter((c) => c.described).map((c) => c.author))].sort(), [...DESCRIBED].sort());
});

test('Regionsschilder: alle neun bleiben im Bild, überdecken weder einander noch die Leiste', () => {
  const w = [97, 187, 133, 160, 160, 142, 142, 133, 124];
  // Lage der Mitten vom ganzen Tisch aus: breites Fenster, dann Telefon mit sechs Gegenden außerhalb
  const wide = [[500, 274], [168, 273], [831, 272], [550, 164], [215, 171], [835, 172], [96, 413], [950, 413], [546, 422]];
  const phone = [[195, 375], [257, 240], [262, 588], [0, 402], [390, 400], [0, 326], [390, 340], [0, 473], [390, 468]];
  for (const [pts, frame, taken] of [[wide, { left: 0, top: 0, right: 1000, bottom: 550 }, { left: 0, right: 372, top: 500, bottom: 628 }], [phone, { left: 0, top: 0, right: 390, bottom: 760 }, { left: 8, right: 382, top: 760, bottom: 832 }]] as const) {
    const at = tuck(pts.map(([x, y], i) => ({ x: x!, y: y!, w: w[i]! })), 48, frame, [taken]);
    const boxes = at.map((p, i) => (assert.ok(p, `Schild ${i} fehlt`), { left: p.x - w[i]! / 2, right: p.x + w[i]! / 2, top: p.y - 24, bottom: p.y + 24 }));
    for (const [i, a] of boxes.entries()) {
      assert.ok(a.left >= frame.left && a.right <= frame.right && a.top >= frame.top && a.bottom <= frame.bottom);
      for (const b of [taken, ...boxes.slice(i + 1)]) assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, `Schild ${i} überdeckt`);
    }
  }
  assert.deepEqual(tuck([{ x: 50, y: 50, w: 80 }], 48, { left: 0, top: 0, right: 100, bottom: 100 }, [{ left: 0, right: 100, top: 0, bottom: 100 }]), [null]);
});
