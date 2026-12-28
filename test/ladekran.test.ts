import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlaceId } from '../src/contract.ts';
import { haltZeit } from '../src/regions/haltzeit.ts';
import { network } from '../src/regions/network.ts';
import { World } from '../src/sim/world.ts';

const KRANE = [['ort:oberputz', 'gipsgebirge/salzstollen:kran', 'Löffler', 'löffelt'], ['ort:span', 'streichholzwald/saegewerk:kran', 'Haspel', 'kurbelt']] as const satisfies readonly (readonly [PlaceId, string, string, string])[];

test('Fahrplan: Der Lange Samstag hält jeden Tag um dieselbe Zeit an beiden Ladekränen, mitten in der Schicht', () => {
  const w = new World(network.lines[0]!.trains), { line } = w.ring;
  for (let k = 0; k < 6 * 660 * 20; k++) {
    line.step(1 / 20);
    const hour = (15.2 + k / 20 / 27.5) % 24;
    if (haltZeit(w, 'ort:oberputz') === 0) assert.ok(hour > 8.5 && hour < 15.5, `Oberputz um ${hour.toFixed(1)}`);
    if (haltZeit(w, 'ort:span') === 0) assert.ok(hour > 8.5 && hour < 17, `Span um ${hour.toFixed(1)}`);
  }
});

test('Ein Welttag: An beiden Kränen wird der Zug wirklich beladen', () => {
  const w = new World(network.lines[0]!.trains), lädt = new Map<string, number>();
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  for (const end = w.time + 660; w.time < end; ) {
    w.step(1 / 10);
    for (const [ort, platz, name] of KRANE) {
      const t = haltZeit(w, ort);
      if (t < 1.5) continue;
      const [p] = w.people.visits.at(platz);
      assert.ok(p?.name.includes(name) && !p.note.includes('wartet'), `${ort}, Sekunde ${t.toFixed(1)}: ${p?.name ?? 'niemand'} ${p?.note ?? ''}`);
      lädt.set(ort, (lädt.get(ort) ?? 0) + 1 / 10);
    }
  }
  for (const [ort] of KRANE) assert.ok((lädt.get(ort) ?? 0) > 10, `${ort}: ${lädt.get(ort) ?? 0} s`);
});
