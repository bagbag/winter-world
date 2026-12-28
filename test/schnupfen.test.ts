import assert from 'node:assert/strict';
import test from 'node:test';
import { MAUSTUN, maushaltung, mausImFilm, type Maustun } from '../src/regions/harzmeer/kante/mausfilm.ts';
import type { Haltung } from '../src/regions/klemmenau/katzenwarte/haltungen.ts';
import { SÜDRAND, TUN, katzeImFilm, katzennase, schnupfen, type Katzentun } from '../src/regions/klemmenau/katzenwarte/schnupfen.ts';
import { World } from '../src/sim/world.ts';

const DT = 1 / 60;
const weit = (a: readonly number[], b: readonly number[]): number => Math.hypot(...a.map((v, i) => v - b[i]!));
const TEILE = ['hüfte', 'rücken', 'brust', 'kopf', 'dreh', 'pl', 'pr', 'hl', 'hr'] as const satisfies readonly (keyof Haltung)[];
const sprung = (a: Haltung, b: Haltung): number => Math.max(...TEILE.map((k) => weit(a[k], b[k])));
const katze = (tun: Katzentun, t: number): Haltung => schnupfen(tun, t).stand.haltung;

test('Schnupfen: Die Katze bewegt sich ohne Sprung, auch von einer Station zur nächsten', () => {
  for (const tun of TUN) for (let t = 0; t < 9; t += DT) {
    // Der Nieser schnellt in 0,16 s vor, alles andere geht sanft.
    const s = sprung(katze(tun, t), katze(tun, t + DT));
    assert.ok(s < (tun === 'niest' ? 2.5 : 0.75), `${tun} bei ${t.toFixed(2)} s: ${s.toFixed(2)}`);
  }
  for (const [a, ab, b] of [['kitzelt', 4, 'holt Luft mit Flocke'], ['holt Luft', 4, 'niest'], ['holt Luft', 2.6, 'verkneift'], ['lauscht', 3, 'schnäuzt'], ['schnäuzt', 6.5, 'frei']] as const)
    assert.ok(sprung(katze(a, ab), katze(b, 0)) < 0.15, `${a} → ${b}: ${sprung(katze(a, ab), katze(b, 0)).toFixed(2)}`);
});

test('Schnupfen: Die Maus bewegt sich ohne Sprung', () => {
  const zahlen = (tun: Maustun, t: number): number[] => { const h = maushaltung(tun, t); return [h.hoch, h.vor, h.nick, h.gier, ...h.ohr]; };
  for (const tun of MAUSTUN) for (let t = 0; t < 6; t += DT) assert.ok(weit(zahlen(tun, t), zahlen(tun, t + DT)) < 0.36, `${tun} bei ${t.toFixed(2)} s`);
});

test('Schnupfen: Nur die Regie bringt ihn in die Welt, und Unbekanntes fällt auf', () => {
  const w = new World();
  assert.equal(katzeImFilm(w), null);
  assert.equal(mausImFilm(w), null);
  w.regie.bewege('katze', [{ name: 'sitzt', ort: () => SÜDRAND, haltung: 'kitzelt' }]);
  assert.ok(katzeImFilm(w)!.flocke);
  const n = katzennase(w);
  assert.ok(Math.abs(n.x - SÜDRAND.x) < 1 && n.z < SÜDRAND.z - 1 && n.y > 10, 'Die Nase zeigt über das Meer');
  w.regie.bewege('katze', [{ name: 'sitzt', ort: () => SÜDRAND, haltung: 'tanzt' }]);
  assert.throws(() => katzeImFilm(w), RangeError);
});
