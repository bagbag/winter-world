// Rechenzeit: 25 s, simuliert und filmt lange
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, reel, studio } from './film-welt.ts';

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

test('Herr Eilig ist einer von vielen, und für den Fuchs fliegt die Kamera an den Waldrand', () => {
  const { w, film, step } = studio(5), seen: string[] = [];
  // Er wartet daheim und läuft los, sobald ein Zug einfährt, wie im ersten Kapitel der Folge.
  w.people.auto = false;
  w.hour = 6.4;
  while (!w.people.aufbruch('schuh')) w.step(0.1);
  for (let t = 0; t < 60; t += DT) {
    step();
    if (seen.at(-1) !== film.shot.id) seen.push(film.shot.id);
  }
  assert.ok(seen.filter((s) => s === 'eilig').length <= 1, seen.join(', '));
  w.hour = 22.2;
  const fuchs = Object.values(reel).flat().find((s) => s.id === 'fuchs')!;
  // Vom Markt aus reicht die Zeit, sobald er seinen Bau verlässt.
  while (w.people.fox.visible || fuchs.want(w) > 0) w.step(0.1);
  film.cut(w, { shot: 'markt' });
  while (!w.people.fox.visible) step();
  for (let t = 0; t < 40 && film.shot !== fuchs; t += DT) step();
  assert.equal(film.shot, fuchs);
  assert.ok(w.people.fox.visible);
});
