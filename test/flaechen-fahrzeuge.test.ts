import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Flaechen, liste, need, teileVon } from './flaechen.ts';
import { LOOKS, STÄNDE, außen, fern, innen } from './flaechen-fahrzeuge.ts';

const { Geo } = await import('../src/view/geo.ts');
const BLAU = 0x33638f, MESSING = 0xdba94a;

test('Die alte Fensterleiste der Aufziehlok fällt auf', () => {
  // So stand sie im Modell, als sie beim Mitfahren in jedem Bild anders zerriss: innen, oben und an den Enden bündig mit der Wand.
  const g = new Geo();
  g.snow = g.q = 0;
  g.box(0.05, 0.9, 2.04, 0.755, 0.86, 0, BLAU);
  g.box(0.06, 0.03, 2.04, 0.76, 1.73, 0, MESSING);
  const l = new Flaechen(teileVon(g.parts, 'lok', 'wagen'), () => 0).suche(), seen = (k: number, s: number): boolean => l.some((f) => Math.sign(f.n[k]!) === s && Math.abs(f.n[k]!) > 0.9);
  assert.ok(seen(0, -1) && seen(1, 1) && seen(2, 1) && seen(2, -1), liste(l));
});
test('Was sich nicht stören kann, wird nicht gemeldet', () => {
  const g = new Geo(), funde = (): string => liste(new Flaechen(teileVon(g.parts, 'probe'), () => 0).suche());
  g.box(1, 1, 1, 0, 2, 0, BLAU);
  // Rücken an Rücken, gleiche Farbe bündig, versteckt im Innern, mit genug Abstand davor
  g.box(1, 1, 1, 1, 2, 0, MESSING);
  g.box(0.5, 0.5, 1, 0, 2.2, 0, BLAU);
  g.box(0.4, 0.4, 0.4, 0, 2.1, 0, MESSING).box(0.4, 0.3, 0.4, 0, 2.2, 0, 0xffffff);
  g.box(0.3, 0.3, 0.1, 0, 2.3, 0.451 + need(0.3), MESSING);
  assert.equal(funde(), '');
  // Derselbe Aufkleber, nur zu dicht
  g.box(0.1, 0.1, 0.1, -0.3, 2.3, 0.4501, MESSING);
  assert.match(funde(), /^1 Stelle/);
});
test('Bodenplatten in Höhe des Geländes fallen auf', () => {
  const g = new Geo();
  g.box(2, 0.5, 2, 0, -0.5, 0, MESSING).box(2, 0.5, 2, 5, -0.4, 0, MESSING);
  assert.equal(new Flaechen(teileVon(g.parts, 'probe'), () => 0).boden().length, 1);
});

for (const [id, look] of Object.entries(LOOKS)) test(`${id}: keine zwei Flächen am selben Platz`, () => {
  const l = [außen(id, look, 0, STÄNDE[0]!), außen(id, look, 0, STÄNDE[1]!), außen(id, look, 1, STÄNDE[0]!), außen(id, look, 1, STÄNDE[1]!), fern(id, look), innen(id, look)].flatMap((t) => new Flaechen(t, () => 0).suche());
  assert.equal(liste(l), '');
});
