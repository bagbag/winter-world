import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bereit, bibliothek } from '../src/regions/buecherkuppen/bibliothek/zustand.ts';
import { HERDE, lagen } from '../src/regions/buecherkuppen/buchstabenweide/herde.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { welt } from './leben-buecherkuppen-welt.ts';

test('Der Starthebel löst einen Flug aus und wartet, bis der Schlitten zurück ist', () => {
  const w = welt(12), g = griffe.get('ding:flieger')!;
  assert.equal(g.nein!(w), null);
  g.tut!(w);
  assert.equal(bibliothek(w).nummer, 1);
  assert.ok(!bereit(w) && g.nein!(w));
  for (let i = 0; i < 11 * 30; i++) w.step(1 / 30);
  assert.equal(g.nein!(w), null);
});

test('Die Herde springt nie und steht nie ineinander, auch wenn sie sich zu einem Wort verirrt', () => {
  const zug = { ry: 0.4, nah: 0 }, WACH = 1000;
  for (const wort of ['OMA', 'BAa']) for (const drin of [true, false]) {
    let alt: ReturnType<typeof lagen> | null = null;
    for (let t = WACH - 30; t < WACH + 30; t += 1 / 30) {
      const vorher = t < WACH, l = lagen(t, { drin: vorher ? !drin : drin, seit: vorher ? -Infinity : WACH, wortSeit: drin ? null : WACH - 25 }, wort, zug);
      const da = [...HERDE, 'a', '!'] as const;
      da.forEach((b, i) => {
        if (alt) assert.ok(Math.hypot(l[b].x - alt[b].x, l[b].y - alt[b].y, l[b].z - alt[b].z) < 0.5, `${b} springt bei ${(t - WACH).toFixed(1)}`);
        for (const c of da.slice(i + 1)) assert.ok(Math.hypot(l[b].x - l[c].x, l[b].z - l[c].z) > 0.75, `${b} steht in ${c} bei ${(t - WACH).toFixed(1)}`);
      });
      alt = l;
    }
  }
});
