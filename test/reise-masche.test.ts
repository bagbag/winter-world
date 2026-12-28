// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placed, start, until } from './reise-welt.ts';

test('Oma Flausch steigt in Masche ein, schläft bei Opa Henkel und kommt wieder heim', () => {
  const w = start(), p = w.people.list.find((q) => q.name === 'Oma Flausch')!, seen = new Set<string>();
  let out = false;
  w.weather.set('klar', 1e9);
  until(w, () => out && !w.people.travel.away.has(p), 60, () => {
    if (!w.people.travel.away.has(p)) return;
    out = true;
    assert.ok(placed(p), `${p.name} ist weg: ${p.note}`);
    // Bahnsteig in den Wollweiden, hinter der Schräge
    if (p.visible && p.pose === 'steh' && p.note.startsWith('wartet') && p.x < -200 && p.z > 114) seen.add(`wartet auf dem Steig ${p.y > 0.25 ? 'oben' : 'daneben'}`);
    if (p.aboard) seen.add('fährt');
    if (p.within === 'glutwinkel/henkeltasse') seen.add(p.awake ? 'zu Gast' : 'schläft dort');
  });
  assert.deepEqual([...seen].sort(), ['fährt', 'schläft dort', 'wartet auf dem Steig oben', 'zu Gast']);
  assert.ok(p.inside || Math.hypot(p.x - p.home!.door[0], p.z - p.home!.door[1]) < 3, 'am Ende daheim');
});
