// Rechenzeit: 25 s, simuliert und filmt lange
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play } from './film-welt.ts';

test('Rundgang: mischt die Gegenden, fliegt durch freie Luft und ruckt nie', () => {
  let flights = 0, flying = false, last = 0;
  const seen = play(8, false, ({ film, cam, from, t, crowded }) => {
    const way = cam.position.distanceTo(from);
    if (film.flying) {
      if (!flying) flights++;
      assert.ok(!crowded(), `Flug von ${film.shot.id} streift etwas bei ${cam.position.toArray().map(Math.round)}`);
    }
    // Ohne Ruck: Das Tempo ändert sich von Bild zu Bild nur wenig, auch beim Abheben und Landen. Hoch oben geht es schneller voran.
    assert.ok(Math.abs(way - last) < Math.max(0.3, cam.position.y * 0.012), `Ruck bei ${film.shot.id} nach ${t.toFixed(1)} s: ${last.toFixed(2)} → ${way.toFixed(2)}`);
    last = way;
    flying = film.flying;
  });
  assert.ok(flights >= 12, `nur ${flights} Flüge`);
  // In jeder bleibt er zwei, drei Bilder lang, und wo nichts los ist, fliegt er nicht hin.
  assert.ok(new Set(seen).size >= 6, `nur ${[...new Set(seen)].join(', ')}`);
});
