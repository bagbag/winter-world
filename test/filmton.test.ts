import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sound } from '../src/audio.ts';
import { laut } from '../src/audio/dsp.ts';
import { SZENEN, VORRAT } from '../src/audio/film/szenen.ts';
import { FASSUNGEN, SCHRITT, TEILE, instrumente, setze, type Fassung, type Teil } from '../src/audio/film/weise.ts';
import { PIECES, parseChords, parseNotes } from '../src/audio/scores.ts';
import { TAKES, type Take } from '../src/audio/takes.ts';
import { Shown } from '../src/shown.ts';
import { World } from '../src/sim/world.ts';

const teile = Object.keys(TEILE) as Teil[], fassungen = Object.keys(FASSUNGEN) as Fassung[], GRUNDTON = 65;

test('Herrn Eiligs Weise kommt nur im Schluss beim Grundton an', () => {
  for (const t of teile) {
    const { notes, beats } = parseNotes(TEILE[t].melody), last = notes.at(-1)!;
    assert.equal(parseChords(TEILE[t].chords).beats, beats, t);
    if (t === 'schluss') assert.equal(last.midi, GRUNDTON);
    else {
      assert.notEqual(last.midi % 12, GRUNDTON % 12, t);
      assert.equal(beats % (SCHRITT * 8), 0, `${t}: der nächste Auftakt passt nicht`);
    }
    // Kinder singen mit: eine Oktave ab c'
    assert.ok(notes.every((n) => n.midi >= 60 && n.midi <= 72), t);
    assert.deepEqual(notes.slice(0, 2).map((n) => n.midi), [60, GRUNDTON], `${t}: ohne Erkennungszeichen`);
  }
  assert.ok(!PIECES.some((p) => p.melody.includes(TEILE.schluss.melody)), 'sonst spielt sie jeder Musikort bis zum Ende');
});

test('jede Fassung bleibt nah an aufgenommenen Tönen', () => {
  for (const f of fassungen) for (const t of teile) for (const n of setze(t, f).notes) {
    const tones = (TAKES[n.ton[0]] as Take).tones!;
    assert.ok(Math.min(...tones.map((k) => Math.abs(k - n.midi))) <= 4, `${f}/${t}: ${n.ton[0]} ${n.midi}`);
  }
  for (const f of fassungen) for (const n of instrumente(f)) assert.ok(TAKES[n], n);
});

test('Szenen heißen wie im Drehbuch, und ihr Vorrat reicht für die Weise', () => {
  for (const [id, s] of Object.entries(SZENEN)) {
    assert.match(id, /^[1-7]\.[1-6]a?$/);
    if (s.weise) for (const n of instrumente(s.weise.fassung)) assert.ok(VORRAT[id[0]!]?.includes(n), `${id}: ${n}`);
  }
});

test('der Seufzer ist endlich, ausgesteuert und endet bei null', () => {
  const d = laut(24000, 'seufzer'), p = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert.ok(d.every(Number.isFinite) && p > 0.3 && p <= 1 && Math.abs(d.at(-1)!) < 0.002);
});

test('eine Folge läuft auch mit ausgeschaltetem Ton durch', () => {
  // Node kennt kein Fenster; `Sound` fragt nur, ob es verdeckt ist.
  Object.assign(globalThis, { document: { hidden: false } });
  const s = new Sound(new Shown(new World())), film = new World();
  s.folge.einstellung('1.1', film, false);
  s.folge.halt(true);
  s.folge.halt(false);
  s.folge.blende(true);
  film.emit('ankunft', 0);
  s.folge.blende(false);
  s.folge.einstellung('1.5', film, true);
  s.folge.ende();
  assert.equal(s.on, false);
});
