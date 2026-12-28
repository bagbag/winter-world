import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRIFF_SEKUNDEN, HÜGEL_GRIFF, bestellt, miene, seitMäh } from '../src/regions/wollweiden/land/miene.ts';
import { pace, tempo } from '../src/regions/wollweiden/muehlen/zustand.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { fassAn, griff } from '../src/sim/griffe.ts';
import { World } from '../src/sim/world.ts';

const tippe = (w: World): string => fassAn(w, HÜGEL_GRIFF, { x: 0, y: 0, z: 0 }, griffe.get(HÜGEL_GRIFF)!);
/** Tippt zu diesen Sekunden und schaut in jedem Schritt zu */
const lauf = (wann: readonly number[], je: (w: World, t: number) => void): World => {
  const w = new World(), offen = [...wann], start = w.time;
  for (let i = 0; i < (wann.at(-1)! + GRIFF_SEKUNDEN + 1) * 30; i++) {
    while (offen.length && w.time - start >= offen[0]!) offen.shift(), tippe(w);
    je(w, w.time - start);
    w.time += 1 / 30;
  }
  return w;
};

test('Der Hügel erwacht, mäht und schläft wieder ein, ohne dass ein Teil seines Gesichts springt', () => {
  const muster = [[0], [0, 1, 2, 3, 4, 5, 6, 7], Array.from({ length: 160 }, (_, i) => i * 0.12), [0, 5.3], [0, 6.2], [0, 7], [0, 8.4], [0, 9.6, 11]];
  for (const wann of muster) {
    let vor: ReturnType<typeof miene> | null = null, maul = 0, mähs = 0, alt = Infinity;
    const drehzahl: number[][] = [];
    const w = lauf(wann, (welt, t) => {
      const m = miene(welt, true), [s] = seitMäh(welt), v = tempo(welt), vorV = drehzahl.at(-1);
      if (vor) for (const q of ['auge', 'maul', 'hoch', 'mütze'] as const) assert.ok(Math.abs(m[q] - vor[q]) < 0.36, `${q} springt bei ${t.toFixed(2)} s (${vor[q].toFixed(2)} → ${m[q].toFixed(2)}), getippt ${wann.slice(0, 4)} …`);
      if (vorV) v.forEach((x, i) => assert.ok(Math.abs(x - vorV[i]!) < 0.45, `Mühle ${i} ruckt bei ${t.toFixed(2)} s`));
      if (s < alt && s < 0.1) mähs++;
      [vor, alt, maul] = [m, s, Math.max(maul, m.maul)];
      drehzahl.push(v);
    });
    assert.ok(maul > 0.9 && mähs >= 1);
    // Er fällt sich nicht ins Wort: Zwischen zwei Mähs liegen fünf Sekunden.
    assert.ok(mähs <= wann.at(-1)! / 5 + 2, `${mähs} Mähs`);
    assert.deepEqual([griff(w, HÜGEL_GRIFF).seit, miene(w).auge, miene(w).mütze, miene(w).maul], [Infinity, 0, 0, 0]);
    for (const [i, v] of tempo(w).entries()) assert.ok(Math.abs(v - pace(w.weather.wind)[i]!) < 1e-6);
  }
});

test('Jedes Mäh klingt genau einmal, und nur solche, die man auch sieht', () => {
  for (const wann of [[0], [0, 0.4, 0.8, 2, 3, 6.5, 7], [0, 5.3], Array.from({ length: 24 }, (_, i) => i * 0.55)]) {
    const klang: number[] = [], bild: number[] = [];
    let mal = 0;
    lauf(wann, (w, t) => {
      const l = griff(w, HÜGEL_GRIFF);
      if (l.mal > mal) { const um = bestellt(w); if (um !== null) klang.push(um - w.time + t); }
      mal = l.mal;
      const [s] = seitMäh(w);
      if (s >= 0 && s < 100 && !bild.some((b) => Math.abs(b - (t - s)) < 0.01)) bild.push(t - s);
    });
    assert.deepEqual(klang.map((x) => x.toFixed(1)), bild.map((x) => x.toFixed(1)), `getippt ${wann}`);
  }
});
