import assert from 'node:assert/strict';
import { test } from 'node:test';
import { world } from './life-welt.ts';

test('Der Laternenumzug geht bald los, nimmt Nachzügler mit und kommt an', () => {
  for (const [day, hour] of [[2, 17], [3, 18.5], [4, 20.5]] as const) {
    const w = world(day, hour), lang = (s: number, bis: () => boolean): number => {
      for (let t = 0; t < s; t += 1 / 30) { if (bis()) return t; w.step(1 / 30); }
      return Infinity;
    };
    lang(5, () => false);
    // Auch ein zweites Mal
    for (const _ of [1, 2]) {
      assert.ok(w.events.trigger('laternen'));
      const los = lang(60, () => w.people.list.some((p) => p.note === 'führt den Laternenumzug an'));
      assert.ok(los < 15, `Tag ${day}, ${hour} Uhr: Erst nach ${los.toFixed(0)} s geht es los`);
      lang(35, () => false);
      assert.ok(w.people.list.filter((p) => p.note === 'singt etwas mit „Laterne“').length >= 4, 'Eine Laterne ist noch kein Umzug');
      assert.ok(lang(150, () => !w.events.procession) < Infinity, 'Der Umzug kommt nicht an');
    }
  }
});
