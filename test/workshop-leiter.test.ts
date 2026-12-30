// Rechenzeit: 20 s, simuliert einen ganzen Tag
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';
import { LEGS } from '../src/sim/workshop.ts';

/** Um halb drei begonnen, treffen sich am Nachmittag beim Schichtwechsel mehrere an der Leiter und keilen einander ein. Lösen sie sich nicht, steht nach und nach die ganze Fabrik. */
test('an der Leiter bleibt niemand für immer stecken: Tagsüber steht kein Stück zwei Minuten still', () => {
  const w = new World(network.lines[0]!.trains), still = new Map<number, { wo: string; seit: number }>();
  w.hour = 2.5;
  const vorher = w.workshop.made;
  for (let i = 0; i < DAY_SECONDS / STEP; i++) {
    w.step(STEP);
    const tag = w.hour > 7 && w.hour < 21;
    for (const p of w.parcels.list) {
      if (p.state !== 'werk') continue;
      const wo = `${LEGS[p.leg]!.id} ${p.d} ${p.u}`, s = still.get(p.id);
      if (!tag || s?.wo !== wo) still.set(p.id, { wo, seit: w.time });
      else assert.ok(w.time - s.seit < 120, `Tag ${w.day}, ${w.hour.toFixed(1)} Uhr: ${p.kind} steht auf ${LEGS[p.leg]!.id}`);
    }
  }
  assert.ok(w.workshop.made - vorher > 14, `nur ${w.workshop.made - vorher} Geschenke an einem Tag`);
});
