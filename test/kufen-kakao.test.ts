// Rechenzeit: 5 s, simuliert einen Tag am See
import assert from 'node:assert/strict';
import { test } from 'node:test';
import './nur-stadt.ts';
import { World } from '../src/sim/world.ts';
import { HUT } from '../src/regions/stadt/see/masse.ts';

const da = (w: World) => w.people.list.find((p) => p.name === 'Kufenwirtin Kandis')!;
const bis = (w: World, hour: number, je = (): void => {}): void => { while (w.hour < hour) { w.step(1 / 15); je(); } };
const drin = (w: World): boolean => { const p = da(w); return p.visible && p.lift > 0 && Math.hypot(p.x - HUT.x, p.z - HUT.z) < 1.6; };

test('Bei „Kufen & Kakao“ steht jemand hinter der Theke, solange Gäste kommen, bedient sie und geht abends heim', () => {
  const w = new World();
  w.hour = 7;
  bis(w, 9.4);
  assert.ok(drin(w), 'vor der Öffnung da');
  let bedient = 0, leer = 0;
  bis(w, 20.3, () => {
    if (!drin(w)) leer++;
    if (da(w).hold === 'becher') bedient++;
  });
  assert.equal(leer, 0, 'die Theke war einmal leer');
  assert.ok(bedient > 0, 'sie hat Kakao ausgeschenkt');
  w.people.winkt(da(w));
  assert.ok(da(w).gruss > 0, 'sie winkt zurück');
  bis(w, 22.2);
  assert.ok(da(w).inside && !da(w).visible, 'abends daheim');
  assert.equal(da(w).lift, 0);
});

test('Springt die Uhr mitten in den Tag, steht sie gleich da, und springt sie in die Nacht, ist niemand mehr dort', () => {
  const w = new World(), springt = (hour: number): void => {
    w.hour = hour;
    for (let i = 0; i < 90; i++) w.step(1 / 15);
  };
  springt(13);
  assert.ok(drin(w));
  springt(23);
  assert.ok(!da(w).visible && da(w).inside);
});
