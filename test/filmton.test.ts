import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sound } from '../src/audio.ts';
import { laut, summen, type Laut } from '../src/audio/dsp.ts';
import { RUTSCHE, eilig } from '../src/audio/film/eilig.ts';
import { FOLGEN, finde } from '../src/audio/film/szenen.ts';
import { FASSUNGEN, SCHRITT, TEILE, ZEICHEN_KLÄNGE, instrumente, setze, type Fassung, type Teil } from '../src/audio/film/weise.ts';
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
  for (const { szenen, vorrat } of Object.values(FOLGEN)) for (const [id, s] of Object.entries(szenen)) {
    assert.match(id, /^\d+\.\d+[a-z]?$/);
    if (s.weise) for (const n of instrumente(s.weise.fassung)) assert.ok(vorrat[id.split('.')[0]!]?.includes(n), `${id}: ${n}`);
  }
  // Was erst mittendrin einsetzt, steht in keiner Szene. Fehlte ein Instrument, käme der Schluss zu spät.
  for (const [k, need] of [['6', instrumente('ganz')], ['7', instrumente('satt')], ['3', ZEICHEN_KLÄNGE], ['7', ZEICHEN_KLÄNGE]] as const) for (const n of need) assert.ok(eilig.vorrat[k]!.includes(n), `${k}: ${n}`);
});

test('jede Folge hat ihren eigenen Ton, Unbekanntes bleibt still', () => {
  assert.equal(finde('eilig/1.2').szene, eilig.szenen['1.2']);
  assert.equal(finde('eilig/1.2').kapitel, 'eilig/1');
  assert.deepEqual([finde('andere/1.2').szene, finde('eilig/9.9').szene, finde('andere/1.2').kapitel], [{}, {}, 'andere/1']);
});

test('auf der Rutsche geht es abwärts, bis zum Grundton', () => {
  assert.ok(RUTSCHE.every((m, i) => i < 2 || m <= RUTSCHE[i - 2]!) && RUTSCHE[0]! - RUTSCHE.at(-1)! > 24);
  for (const m of RUTSCHE) assert.ok(Math.min(...(TAKES[m < 72 ? 'harfe' : 'klangstab'] as Take).tones!.map((k) => Math.abs(k - m))) <= 4, `${m}`);
});

test('jeder gerechnete Laut ist endlich, ausgesteuert und endet bei null', () => {
  const arten: Record<Laut, true> = { seufzer: true, gähnen: true, schnarchen: true, fiepen: true, quietschen: true, plopp: true, pinsel: true, flügel: true };
  for (const [art, d] of [...(Object.keys(arten) as Laut[]).map((a) => [a, laut(24000, a)] as const), ['summen', summen(24000, [[0, 0.5, 262], [0.5, 1, 349]])] as const]) {
    const p = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(d.every(Number.isFinite) && p > 0.3 && p <= 1 && Math.abs(d.at(-1)!) < 0.002, art);
  }
});

test('eine Folge läuft auch mit ausgeschaltetem Ton durch', () => {
  // Node kennt kein Fenster; `Sound` fragt nur, ob es verdeckt ist.
  Object.assign(globalThis, { document: { hidden: false } });
  const s = new Sound(new Shown(new World())), film = new World();
  s.folge.einstellung('eilig/1.1', film, false);
  s.folge.halt(true);
  s.folge.halt(false);
  s.folge.blende(true);
  film.emit('ankunft', 0);
  s.folge.blende(false);
  s.folge.einstellung('eilig/1.5', film, true);
  s.folge.einstellung('eilig/7.6', film, false);
  s.folge.ende();
  assert.equal(s.on, false);
});
