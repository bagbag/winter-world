// Rechenzeit: 25 s, simuliert und filmt lange
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, studio } from './film-welt.ts';

test('Das Ruhebild beginnt nah bei jemandem und zeigt die Totale höchstens alle fünf Minuten', () => {
  for (const seed of [1, 2, 3]) {
    const { w, film, cam } = studio(seed), totalen: number[] = [], grob = 0.1, step = () => (w.step(grob), film.update(grob, w, cam));
    step();
    assert.ok(film.shot.erste, `Saat ${seed} beginnt mit ${film.shot.id}`);
    let was = film.shot;
    for (let t = 0; seed === 1 && t < 320; t += grob) {
      step();
      if (film.shot !== was && film.shot.id.startsWith('panorama')) totalen.push(t);
      was = film.shot;
    }
    assert.ok(totalen.every((t, i) => !i || t - totalen[i - 1]! >= 300), `Totalen bei ${totalen.map(Math.round).join(', ')} s`);
  }
});

test('Wer zum Zug rennt, wird bis zum Seufzer verfolgt, und der Fuchs unterbricht alles andere', () => {
  const { w, film, step } = studio(5), seen: string[] = [];
  // Er wartet daheim und läuft los, sobald ein Zug einfährt, wie im ersten Kapitel der Folge.
  w.people.auto = false;
  w.hour = 6.4;
  while (!w.people.aufbruch('schuh')) w.step(0.1);
  for (let t = 0; t < 60 && !seen.includes('eilig-winkt'); t += DT) {
    step();
    if (seen.at(-1) !== film.shot.id) seen.push(film.shot.id);
  }
  const i = seen.indexOf('eilig');
  assert.deepEqual(seen.slice(i), ['eilig', 'eilig-halle', 'eilig-schuh', 'eilig-winkt']);
  w.hour = 22.2;
  while (!w.people.fox.visible) w.step(0.1);
  for (let t = 0; t < 16 && film.shot.id !== 'fuchs'; t += DT) step();
  assert.equal(film.shot.id, 'fuchs');
});
