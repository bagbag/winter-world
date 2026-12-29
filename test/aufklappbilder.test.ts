import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Pose } from '../src/regions/model.ts';
import { bildPosen } from '../src/regions/buecherkuppen/aufklappbuch/bilder.ts';

const DT = 1 / 60, wo = { x: 0, y: 0, z: 0 }, RUHE = { seit: Infinity, schwung: 0, mal: 0, tipps: [] };
/** Tippt zu diesen Zeiten auf Bild `k` und schaut Bild für Bild zu. */
function* zu(k: number, zeiten: readonly number[], auf: boolean) {
  for (let t = 100; t < 125; t += DT) {
    const tipps = zeiten.filter((z) => 100 + z <= t).map((z, i) => ({ zeit: 100 + z, nr: i + 1, wo })), da = tipps.length && t - tipps.at(-1)!.zeit < 8;
    yield bildPosen([0, 1, 2].map(() => ({ auf, seit: 0 })), t, false, [0, 1, 2].map((i) => (i === k && da ? { seit: t - tipps[0]!.zeit, schwung: 1, mal: tipps.length, tipps } : RUHE)));
  }
}

test('Wie schnell man auch tippt: Kein Aufklappbild springt', () => {
  for (const k of [0, 1, 2]) for (const auf of [true, false]) for (const zeiten of [[1, 1.4, 1.9, 2.3, 2.6, 4, 5.1, 5.3], [1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 3.7, 6.4], [1, 1.1, 1.2, 1.3]]) {
    let vor: ReturnType<typeof bildPosen> | null = null;
    for (const p of zu(k, zeiten, auf)) {
      if (vor) for (const [name, b] of Object.entries(p)) {
        const a: Pose = vor[name]!;
        // Unsichtbar oder zum Punkt geschrumpft: Da sieht niemand einen Sprung.
        if (a.show === false || b.show === false || Math.min(a.sx ?? 1, b.sx ?? 1) < 0.15) continue;
        // Je Bild höchstens so weit, wie das Aufschnappen selbst schnell ist
        for (const w of ['rx', 'rz', 'sx', 'sy'] as const) assert.ok(Math.abs((a[w] ?? 0) - (b[w] ?? 0)) < 0.2, `${name}.${w} springt von ${a[w]} nach ${b[w]} (${zeiten})`);
        for (const w of ['x', 'y'] as const) assert.ok(Math.abs((a[w] ?? 0) - (b[w] ?? 0)) < 0.2, `${name}.${w} springt von ${a[w]} nach ${b[w]} (${zeiten})`);
      }
      vor = p;
    }
  }
});

test('Der Drache bewegt sich als ein Tier: Leib und Flügel lehnen sich gleich weit', () => {
  // Der erste Tipp klappt ihn zu und auf, erst danach stehen alle Karten.
  let i = 0, geneigt = 0;
  for (const p of zu(2, [1, 4.5, 5.3, 6.1, 9], true)) if (i++ * DT > 4.5) {
    assert.ok(Math.abs(p.drache1!.rx! - p.drache2!.rx!) < 0.02 && Math.abs(p.drache1!.rz! - p.drache2!.rz!) < 0.02);
    geneigt = Math.max(geneigt, Math.abs(p.drache1!.rx!));
  }
  assert.ok(geneigt > 0.05);
});
