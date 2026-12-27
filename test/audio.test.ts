import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sound } from '../src/audio.ts';
import { SAMPLES, STRINGS, PITCHED, mumble, persona } from '../src/audio/dsp.ts';
import { forge } from '../src/audio/forge.ts';
import { hear, type Ear, type Heard } from '../src/audio/hearing.ts';
import { PIECES, arrange, parseChords, parseNotes } from '../src/audio/scores.ts';
import { World } from '../src/sim/world.ts';

const peak = (d: Float32Array): number => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test('jeder Klang ist endlich, ausgesteuert und endet bei null', () => {
  const check = (name: string, d: Float32Array, loop: boolean) => {
    assert.ok(d.length > 0 && d.every(Number.isFinite), `${name}: ungültige Werte`);
    const p = peak(d);
    assert.ok(p > 0.3 && p <= 1.0001, `${name}: Spitze ${p}`);
    if (loop) {
      // Die Naht darf nicht größer sein als der größte Schritt im Klang selbst.
      let step = 0;
      for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i]! - d[i - 1]!));
      assert.ok(Math.abs(d[0]! - d.at(-1)!) <= step * 1.05 + 1e-6, `${name}: hörbare Naht`);
    } else assert.ok(Math.abs(d[0]!) < 0.01 && Math.abs(d.at(-1)!) < 0.002, `${name}: Rand ${d[0]} / ${d.at(-1)}`);
  };
  for (const [name, s] of Object.entries(SAMPLES)) for (let v = 0; v < (s.n ?? 1); v++) check(`${name}/${v}`, forge({ what: 'sample', name, v }, 48000).data[0]!, s.loop ?? false);
  for (const name of Object.keys(STRINGS)) PITCHED.forEach((_, v) => check(`${name}/${v}`, forge({ what: 'string', name, v }, 44100).data[0]!, false));
  for (const mood of ['plaudern', 'frage', 'gruß', 'ruf', 'staunen', 'seufzer'] as const) check(mood, mumble(24000, persona('Herr Eilig', 'mensch'), mood, 1), false);
});

test('gezupfte Saiten und Zungen sitzen auf ihrer Tonhöhe', () => {
  for (const name of ['spieldose', 'zither'])
    PITCHED.forEach((m, v) => {
      const sr = 48000, d = forge({ what: 'string', name, v }, sr).data[0]!, f = 440 * 2 ** ((m - 69) / 12), at = Math.round(sr * 0.25), n = Math.round(sr * 0.5);
      // Stärkste Frequenz im Umkreis eines Halbtons; Raster 3 Cent
      let best = 0, cents = 99;
      for (let c = -90; c <= 90; c += 3) {
        const w = (2 * Math.PI * f * 2 ** (c / 1200)) / sr;
        let re = 0, im = 0;
        for (let i = 0; i < n; i++) {
          const x = d[at + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
          re += x * Math.cos(w * i);
          im += x * Math.sin(w * i);
        }
        const e = re * re + im * im;
        if (e > best) [best, cents] = [e, c];
      }
      assert.ok(Math.abs(cents) <= 12, `${name} ${m}: ${cents} Cent daneben`);
    });
});

test('Noten: Melodie, Akkorde und Einzelstimmen sind gleich lang, Herkunft ist vermerkt', () => {
  for (const p of PIECES) {
    const { beats, notes } = parseNotes(p.melody);
    assert.equal(parseChords(p.chords).beats, beats, p.id);
    for (const v of p.parts ?? []) assert.equal(parseNotes(v).beats, beats, `${p.id}: Stimme`);
    assert.ok(Math.abs(((beats % p.bar) + p.bar) % p.bar) < 1e-6 || p.pickup > 0, `${p.id}: unvollständiger Takt`);
    assert.ok(p.free.length > 10, p.id);
    for (const full of [0, 0.5, 1]) assert.ok(arrange(p, full, 0).events.filter((e) => e.part === 'melodie').length === notes.length, p.id);
  }
  assert.throws(() => parseNotes("h'4"));
});

test('Gehör: stetig, an der Reichweite genau still, Seite stimmt', () => {
  const ear: Ear = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0, fx: 0, fy: 0, fz: -1, dist: 30 }, h: Heard = { gain: 0, pan: 0, cut: 0, wet: 0 };
  let last = Infinity;
  for (let d = 0; d < 60; d += 0.5) {
    const g = hear(ear, { x: 0, y: 0, z: -d, muffle: 0 }, 8, 50, 0.3, h).gain;
    assert.ok(g <= last && last - g < 0.09 || d === 0, `Sprung bei ${d}`);
    if (d >= 50) assert.equal(g, 0);
    last = g;
  }
  // Tunnel: von draußen dumpf, für Mitfahrende nicht
  const cut = (z: number, muffle: number) => hear(ear, { x: 0, y: 0, z, muffle }, 8, 50, 0, h).cut;
  assert.ok(cut(-30, 0.9) < cut(-30, 0) * 0.2);
  assert.equal(cut(-4, 0.9), cut(-4, 0));
  assert.ok(hear(ear, { x: 12, y: 0, z: -5, muffle: 0 }, 8, 50, 0, h).pan > 0.4);
  assert.ok(hear(ear, { x: -12, y: 0, z: -5, muffle: 0 }, 8, 50, 0, h).pan < -0.4);
});

test('Sound läuft ohne Browser mit, nimmt Anmeldungen vor dem ersten Ton an und weist Unbekanntes ab', () => {
  const w = new World(), s = new Sound(w);
  const off = s.add({ id: 'test', kind: 'windmühle', at: [0, 0, 0], reach: 40 });
  s.volume({ gesamt: 0.5, musik: 1, umgebung: 0 });
  assert.throws(() => s.add({ id: 'falsch', kind: 'gibtsnicht', at: [0, 0, 0], reach: 40 }), /unbekannte Art/);
  assert.throws(() => s.touch('gibtsnicht', 0, 0, 0));
  w.emit('abfahrt', 0);
  s.burst(0, 0, 0);
  off();
  assert.equal(s.on, false);
});
