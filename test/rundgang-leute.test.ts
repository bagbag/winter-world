// Rechenzeit: 25 s, simuliert drei ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/sim/world.ts';
import { DT, reel, studio, um } from './film-welt.ts';

test('Rundgang: Wo es um Leute geht, sind sie bei der Landung noch da, den ganzen Tag, nach kurzem und nach langem Flug', () => {
  for (const lang of [8, 16, 24]) {
    const w = new World(), grob = 0.1, leer: string[] = [], halte = Object.values(reel).flat().filter((s) => s.halte).map((s) => ({ s, landet: NaN, ab: 0 }));
    let n = 0;
    um(w, 5);
    for (let t = 0; t < 660; t += grob) {
      w.step(grob);
      for (const h of halte) {
        if (Number.isNaN(h.landet)) {
          if (h.s.want(w) <= 0) continue;
          h.s.halte!(w, lang + 14);
          [h.landet, h.ab] = [t + lang, w.hour];
        } else if (t >= h.landet) {
          n++;
          if (!h.s.alive!(w)) leer.push(`${h.s.id} ab ${h.ab.toFixed(1)} Uhr`);
          h.landet = NaN;
        }
      }
    }
    assert.ok(n > 150, `nur ${n} Landungen`);
    assert.deepEqual(leer, [], `nach ${lang} s Flug`);
  }
});

test('Rundgang: Vor der Bretterwand am Meer bleibt er höchstens zweimal je Besuch', () => {
  for (const saat of [1, 2, 3]) {
    const { w, film, step } = studio(saat);
    um(w, 23);
    film.cut(w, { region: 'harzmeer' });
    let wand = 0, war = film.shot;
    for (let t = 0; t < 200 && film.at === 'harzmeer'; t += DT) if ((step(), film.shot !== war && !film.flying)) (war = film.shot), (wand += +!!war.kulisse);
    assert.ok(wand <= 2, `Saat ${saat}: ${wand}`);
  }
});

test('Rundgang: Der Weihnachtsmann wartet in der Halle auf die Kamera, nicht sie auf ihn, und kein Halt wird darüber lang', () => {
  for (const [saat, stunde, nach] of [[1, 18, 5], [2, 19, 22], [3, 20, 37], [4, 21, 51], [5, 18.5, 64], [6, 20.5, 14]] as const) {
    const { w, film, step } = studio(saat), santa = w.weihnachtsmann;
    w.events.auto = false;
    um(w, stunde);
    film.cut(w);
    let kommt = NaN, seit = 0, war = film.shot;
    for (let t = 0; t < 130; t += DT) {
      if (Math.abs(t - nach) < DT / 2) w.events.trigger('schlitten');
      step();
      if (film.flying || film.shot !== war) seit = t;
      war = film.shot;
      if (film.flying) continue;
      if (film.shot.id === 'schlitten') kommt = Number.isNaN(kommt) ? santa.fahrt!.laden.bis - santa.t : kommt;
      else assert.ok(t - seit < 18.6 && film['t'] < film.shot.dur + 2, `Saat ${saat}: ${film.shot.id} dauert ${(t - seit).toFixed(1)} s`);
    }
    assert.ok(kommt > 6 && kommt < 9, `Saat ${saat}: kommt ${kommt.toFixed(1)} s vor dem Abheben`);
  }
});

test('Rundgang: Wer den Weihnachtsmann selbst ruft oder mitfliegt, muss nicht auf die Kamera warten', () => {
  for (const wie of ['gerufen', 'gast'] as const) {
    const { w, film, step } = studio(1), santa = w.weihnachtsmann;
    w.events.auto = false;
    um(w, 19);
    film.cut(w);
    w.events.trigger('schlitten');
    santa[wie] = true;
    // Vor der Halle lässt er höchstens vierzehn Sekunden lang Autos vorbei, ein Kind steigt in dreieinhalb ein.
    for (let t = 0; t < 21; t += DT) step();
    assert.ok(santa.t > 2.7, `${wie}: noch bei ${santa.t.toFixed(1)} s`);
  }
});
