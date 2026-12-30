// Rechenzeit: 30 s
import { test } from 'node:test';
import { zündeAlle } from '../src/sim/streichholz.ts';
import { hölzer } from '../src/world/wald.ts';
import { spiel, wächter, zündet } from './streichholz-welt.ts';

test('Holztausch: Drei Trupps sind unterwegs, und dann brennt der ganze Wald: Keiner bleibt stecken', () => {
  const { w, port } = spiel(14), prüft = wächter(w), holz = hölzer().flatMap((h, i) => (h.mütze ? [] : [i])), t0 = w.time;
  for (let k = 0; k < 40; k++) zündet(w, holz[(k * 7) % holz.length]!);
  const bis = (sek: number): void => { while (w.time - t0 < sek) w.step(1 / 10), port.tick(), prüft(); };
  bis(82);
  zündeAlle(w);
  bis(1050);
});
