import assert from 'node:assert/strict';
import { test } from 'node:test';
import { floorAt } from '../src/world/layout.ts';
import { FLOTTE } from '../src/regions/harzmeer/flotte.ts';

type Rumpf = { x: number; z: number; ry: number; halb: number; lang: number };
/** Punkte entlang der Mittellinie */
const kiel = ({ x, z, ry, halb, lang }: Rumpf): [number, number][] => [-1, -0.5, 0, 0.5, 1].map((k) => [x + Math.sin(ry) * k * (lang / 2 - halb * 0.6), z + Math.cos(ry) * k * (lang / 2 - halb * 0.6)]);

test('Kein Boot fährt an Land, gegen die Brücke oder in ein anderes, den ganzen Tag', () => {
  const wrong = new Set<string>();
  for (let h = 0; h < 24; h += 0.01) {
    const alle = FLOTTE.map((b) => ({ ...b.linie.stand(h), halb: b.halb, lang: b.lang }));
    alle.forEach((b, i) => {
      const c = Math.cos(b.ry), s = Math.sin(b.ry), wo = `Nr. ${i + 1} um ${h.toFixed(1)} bei ${b.x.toFixed(0)}/${b.z.toFixed(0)}`;
      for (const u of [-1, 0, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) {
        // Am Bug und am Heck ist jeder Rumpf schmaler.
        const a = u * b.halb * (Math.abs(v) === 1 ? 0.4 : 0.95), l = (v * b.lang) / 2, x = b.x + a * c + l * s, z = b.z - a * s + l * c;
        if (floorAt(x, z) > -6.5) wrong.add(`${wo}: an Land`);
        if (Math.abs(z - 150) < 3.2 && x > -130 && x < 190 && Math.abs(Math.abs(((x % 20) + 20) % 20 - 10) - 3.3) < 0.85) wrong.add(`${wo}: am Brückenbein`);
      }
      for (const [j, d] of alle.entries()) if (j > i) {
        const nah = Math.min(...kiel(b).flatMap(([x, z]) => kiel(d).map(([p, q]) => Math.hypot(x - p, z - q))));
        if (nah < b.halb + d.halb + 0.25) wrong.add(`${wo}: zu nah an Nr. ${j + 1} (${nah.toFixed(1)})`);
      }
    });
  }
  assert.deepEqual([...wrong].slice(0, 25), []);
});
test('Alle sind abends daheim', () => { for (const { linie } of FLOTTE) assert.equal(linie.stand(21.5).halt, linie.daheim); });
