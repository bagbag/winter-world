import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose } from '../src/core/path.ts';
import { World } from '../src/sim/world.ts';
import { stelle, type Texte } from '../src/sprache/index.ts';

// Beschriftungen der Oberflächen brauchen beim Laden eine Leinwand; gezeichnet wird hier nichts.
const canvas = { width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }) };
Object.assign(globalThis, { document: { createElement: () => canvas } });
const { Rolling } = await import('../src/view/rolling/fleet.ts');
const { TrackView } = await import('../src/view/rolling/trackwork.ts');
const DT = 1 / 30;

test('Räder rollen genau so weit, wie der Zug fährt', () => {
  // Verglichen wird mit dem Weg am Boden. `t.s` zählt auf dem Stammgleis, in der Ausweiche fährt der Zug aber weiter.
  const w = new World(), r = new Rolling(w), { rail } = w;
  const middle = (t: (typeof rail.trains)[number]) => rail.point(t, t.cars[0]!.len / 2, pose());
  r.update(w, DT);
  const start = rail.trains.map((t) => r.way(t.name)), driven = rail.trains.map(() => 0);
  for (let i = 0; i < 60 / DT; i++) {
    const before = rail.trains.map(middle);
    w.step(DT);
    r.update(w, DT);
    rail.trains.forEach((t, k) => {
      const p = middle(t);
      driven[k]! += Math.hypot(p.x - before[k]!.x, p.z - before[k]!.z);
    });
  }
  rail.trains.forEach((t, k) => {
    const rolled = r.way(t.name) - start[k]!;
    assert.ok(driven[k]! > 40, `${t.name} muss gefahren sein`);
    assert.ok(Math.abs(rolled - driven[k]!) < 0.005 * driven[k]!, `${t.name}: Rad ${rolled}, Zug ${driven[k]}`);
  });
});

test('Aufschriften an Fahrzeugen und Gleisbauten gibt es auch auf Englisch', async () => {
  // Fehlt dem kleinen Alphabet ein Zeichen, scheitert der Umbau beim Sprachwechsel.
  const tool = (await import(new URL('../tools/sprache.mjs', import.meta.url).href)) as { wörterbücher(): Promise<readonly { texte: Texte }[]>; vereint(b: readonly { texte: Texte }[]): Texte };
  const w = new World(), rolling = new Rolling(w), track = new TrackView(), before = rolling.depot.mesh;
  const texte = tool.vereint(await tool.wörterbücher());
  assert.doesNotThrow(() => stelle('en', texte));
  assert.notEqual(rolling.depot.mesh, before, 'Die Fahrzeuge müssen neu gebaut sein');
  assert.ok(track.group.children.length > 0);
  stelle('de');
});
