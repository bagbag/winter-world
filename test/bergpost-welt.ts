import assert from 'node:assert/strict';
import { test } from 'node:test';
import './nur-stadt.ts';
import { World } from '../src/sim/world.ts';
import { houses } from '../src/world/layout.ts';

const chalets = new Set(houses.filter((h) => h.role === 'chalet').map((h) => h.id));

/** Zugesagt ist der Rhythmus, nicht der einzelne Tag: Deshalb zwei verschiedene Starts (je eine Datei) und eine Mehrheit statt fester Tage. */
export const bergpost = (day: number, hour: number): Promise<void> =>
  test(`Bergpost ab Tag ${day}: an den meisten Tagen kommt oben ein Päckchen an, getragen von jemandem`, { timeout: 60_000 }, () => {
    const w = new World(), up = new Map<number, number>();
    w.day = day;
    w.hour = hour;
    while (w.day < day + 4) {
      for (let i = 0; i < 10; i++) w.step(1 / 30);
      for (const p of w.parcels.list) {
        if (p.state === 'haustür' && chalets.has(p.house) && !up.has(p.id)) up.set(p.id, w.day);
        if (p.state === 'getragen') assert.ok(w.people.list[p.carrier]!.carry, `Päckchen ${p.id} schwebt neben ${w.people.list[p.carrier]!.name}`);
      }
    }
    const days = new Set(up.values());
    let good = 0;
    for (let d = day + 1; d < day + 4; d++) if (days.has(d)) good++;
    assert.ok(good >= 2, `nur an ${good} von 3 Tagen kam etwas oben an`);
  });
