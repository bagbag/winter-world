import assert from 'node:assert/strict';
import { test } from 'node:test';
import { antwort, hüpft, KITZORTE, ziegen, type Ziege } from '../src/regions/stadt/bergdorf/index.ts';
import { MERKT as ZIEGEN } from '../src/regions/stadt/bergdorf/kitz.ts';
import { angelPose } from '../src/regions/stadt/see/angel.ts';
import { MERKT as ANGEL } from '../src/regions/stadt/see/fang.ts';
import type { Pose } from '../src/regions/model.ts';

const tipps = (zeiten: readonly number[], t: number) => zeiten.filter((z) => z <= t).map((zeit, i) => ({ zeit, nr: i + 1, wo: { x: 0, y: 0, z: 0 } }));
const FOLGEN = [[0], [0, 5, 10], [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8], [0, 1.4, 2.1, 6, 7.7, 8.3, 9.9], [0, 13, 14.5, 28], [0, 5, 10, 15.5, 20]];
const TAKT = 1 / 60, weit = (a: Pose, b: Pose) => Math.hypot(a.x! - b.x!, a.y! - b.y!, a.z! - b.z!);

test('Stiefel, Fisch und Rute springen nie, und am Ende ist die Reihe wie zuvor', () => {
  for (const zeiten of FOLGEN) {
    let vor: Record<string, Pose> = {};
    const ende = zeiten.at(-1)! + ANGEL;
    for (let t = 0; t < ende; t += TAKT) {
      const p = angelPose({ tipps: tipps(zeiten, t), time: t, here: true, bite: 0, ruhig: false });
      for (const n of ['links', 'rechts', 'fisch', 'schwimmer']) {
        const a = vor[n], b = p[n]!;
        if (a && a.show !== false && b.show !== false) assert.ok(weit(a, b) < 0.32, `${n} springt bei ${t.toFixed(2)} in ${zeiten}: ${weit(a, b)}`);
        // Auftauchen und verschwinden darf etwas nur unter dem Eis.
        else if (a && (a.show ?? true) !== (b.show ?? true)) assert.ok((b.show === false ? a : b).y! < 0.05, `${n} erscheint oder verschwindet über dem Eis bei ${t.toFixed(2)} in ${zeiten}`);
      }
      assert.ok(Math.abs((p.angel!.ry ?? 0) - (vor.angel?.ry ?? p.angel!.ry ?? 0)) < 0.12, `Rute bei ${t}`);
      vor = p;
    }
    for (const n of ['links', 'rechts', 'fisch']) assert.equal(vor[n]!.show, false, `${n} ist noch da, wenn die Angel vergisst: ${zeiten}`);
  }
});
test('das Kitz springt in Bögen, nie sprunghaft, und ist zu Hause, bevor die Ziegen vergessen', () => {
  const START = 1000;
  for (const zeiten of FOLGEN) {
    const z = zeiten.map((q) => q + START), hoch = (q: Ziege) => ({ ...q, y: q.y + (q.haltung === 'springt' ? hüpft(q.t) * q.groesse : 0) }), bei = (t: number) => hoch(ziegen({ hour: 11, time: t, glocke: -1, ...antwort(tipps(z, t), { hour: 11, time: t }, false) }).at(-1)!);
    let vor = bei(START - TAKT), höchst = 0;
    const ende = z.at(-1)! + ZIEGEN;
    for (let t = START; t < ende + 1; t += TAKT) {
      const k = t < ende ? bei(t) : hoch(ziegen({ hour: 11, time: t, glocke: -1 }).at(-1)!), d = Math.hypot(k.x - vor.x, k.y - vor.y, k.z - vor.z);
      assert.ok(d < 0.32, `bei ${(t - START).toFixed(2)} in ${zeiten}: ${d}`);
      höchst = Math.max(höchst, k.y);
      vor = k;
    }
    assert.ok(Math.hypot(vor.x - KITZORTE.boden[0], vor.z - KITZORTE.boden[2]) < 0.01, 'nicht zu Hause');
    if (zeiten.length > 2) assert.ok(höchst > KITZORTE.dach[1], 'kommt nicht aufs Dach');
  }
});
test('nachts bleiben alle im Stall', () => {
  const t = 1003, ruhe = ziegen({ hour: 2, time: t, glocke: -1 }), wach = ziegen({ hour: 2, time: t, glocke: -1, ...antwort(tipps([1000, 1001, 1002], t), { hour: 2, time: t }, false) });
  wach.forEach((q, i) => assert.ok(Math.hypot(q.x - ruhe[i]!.x, q.z - ruhe[i]!.z) === 0 && q.y - ruhe[i]!.y < 0.3));
});
