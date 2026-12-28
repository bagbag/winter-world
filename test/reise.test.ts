// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPOT, World, placed, start, travellers, until } from './reise-welt.ts';
import { Shown } from '../src/shown.ts';
import type { Person } from '../src/sim/people.ts';
import { SimPort } from '../src/sim/port.ts';

test('Ohne Züge verreist niemand', () => {
  const w = new World();
  w.hour = 6;
  until(w, () => w.day > 1, 20, () => assert.equal(w.people.travel.away.size, 0));
});

test('Eine Reise: sichtbar warten, mitfahren, übernachten, heimkommen, und nie verschwindet jemand', () => {
  const w = start(), port = new SimPort(new Shown(w), { touch: () => {}, puff: () => {} }, { panel: SPOT, levers: Array.from({ length: 5 }, () => SPOT), view: { min: 3, max: 166 } }), [p] = travellers(w) as [Person], seen = new Set<string>(), id = port.idOf(p);
  let x = p.x, z = p.z, out = false;
  until(w, () => out && !w.people.travel.away.has(p), 90, () => {
    const away = w.people.travel.away;
    assert.ok(away.size <= 2, 'mehr als zwei sind verreist');
    for (const q of away) assert.ok(placed(q), `${q.name} ist weg: ${q.note}`);
    if (away.has(p)) {
      // Einsteigen führt zur Wagenmitte, sonst geht es Schritt für Schritt.
      assert.ok(!out || Math.hypot(p.x - x, p.z - z) < 3, `${p.name} springt: ${p.note}`);
      out = true;
      if (p.visible && p.pose === 'steh' && p.hold === 'koffer' && p.note.startsWith('wartet')) seen.add('wartet');
      if (p.aboard) {
        const where = port.person(id)!.where;
        assert.ok(where.kind === 'fahrzeug' && where.vehicle === 'fahrzeug:express');
        assert.ok(port.vehicle('fahrzeug:express')!.aboard.includes(id));
        seen.add('fährt');
      }
      if (p.within === 'glutwinkel/kachelhaus') seen.add(p.awake ? 'zu Gast' : 'schläft dort');
    }
    [x, z] = [p.x, p.z];
  });
  assert.deepEqual([...seen].sort(), ['fährt', 'schläft dort', 'wartet', 'zu Gast']);
  assert.ok(p.inside || Math.hypot(p.x - p.home!.door[0], p.z - p.home!.door[1]) < 3, 'am Ende daheim');
});
