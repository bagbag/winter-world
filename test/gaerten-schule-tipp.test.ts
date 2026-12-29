import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ThingId } from '../src/contract.ts';
import type { Auftritt, Bühne } from '../src/regions/stadt/auftritte.ts';
import { FIGUREN } from '../src/regions/stadt/post-schule/figurenspiel.ts';
import { wettbewerb } from '../src/regions/stadt/post-schule/hof.ts';
import { ELEFANT } from '../src/regions/stadt/schrebergaerten/eisspiel.ts';
import { lage } from '../src/regions/stadt/schrebergaerten/index.ts';
import { ABSTAND, BERG, Y, ZUG, fahrt, wagen } from '../src/regions/stadt/schrebergaerten/gleis.ts';
import { GARTENBAHN, meisen, zug } from '../src/regions/stadt/schrebergaerten/meisenzug.ts';
import { ZWERGE } from '../src/regions/stadt/schrebergaerten/zwergenspiel.ts';
import type { Pose } from '../src/regions/model.ts';
import { Shown } from '../src/shown.ts';
import { griff } from '../src/sim/griffe.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';

type Stellt = (folge: readonly Auftritt[], time: number, ruhig: boolean, day: number) => Record<string, Pose>;
const garten = (b: Bühne): Stellt => { const m = lage.find((l) => l.spiel === b)!.model; return (folge, time, ruhig, day) => m.pose({ folge, time, ruhig, day, hour: 13 }) as Record<string, Pose>; };
const alle: readonly (readonly [Bühne, Stellt])[] = [
  [ZWERGE, garten(ZWERGE)], [ELEFANT, garten(ELEFANT)], [GARTENBAHN, garten(GARTENBAHN)],
  [FIGUREN, (folge, time, ruhig) => wettbewerb.pose({ folge, time, ruhig }) as Record<string, Pose>],
];
const spot = { x: 200, y: 5, z: 30 }, LÄNGEN = ['x', 'y', 'z'] as const, DT = 1 / 30;

for (const [b, stellt] of alle) test(`${b.id}: trommeln lässt nichts springen, und danach steht alles wie zuvor`, () => {
  const w = new World(), port = new SimPort(new Shown(w), { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: { min: 3, max: 166 } }), tippe = (): void => void port.ask({ kind: 'berühren', thing: b.id as ThingId });
  for (const ruhig of [false, true]) {
    let vor: Record<string, Pose> | null = null;
    // Erst schnell hintereinander, dann mit Pausen durch alle drei Stufen
    const tipps = [0, 0.2, 0.5, 0.9, 1.3, 5, 9.1, 14, 21, 27], stufen = new Set<number>();
    for (let i = 0; i < 30 * 30; i++) {
      if (tipps.length && i * DT >= tipps[0]!) tipps.shift(), tippe();
      w.step(DT);
      const jetzt = stellt(b.folge(w), w.time, ruhig, w.day);
      for (const a of b.folge(w)) if (a.ab <= w.time) stufen.add(a.stufe);
      if (vor) for (const [name, p] of Object.entries(jetzt)) {
        const q: Pose = vor[name]!;
        // Wer eben erst erscheint, darf überall erscheinen.
        if (p.show === false || q.show === false) continue;
        for (const k of LÄNGEN) assert.ok(Math.abs((p[k] ?? 0) - (q[k] ?? 0)) < 0.42, `${name}.${k} springt bei ${(i * DT).toFixed(2)} von ${q[k]} auf ${p[k]}`);
      }
      vor = jetzt;
    }
    assert.deepEqual([...stufen].sort(), [0, 1, 2]);
    while (griff(w, b.id).seit !== Infinity) w.step(0.1);
    assert.deepEqual(stellt(b.folge(w), w.time, ruhig, w.day), stellt([], w.time, ruhig, w.day));
    assert.deepEqual(b.folge(w), []);
  }
});

for (const [b, stellt] of alle) test(`${b.id}: ein letzter Tipp zu früh, und der Griff ruht erst, wenn alles ausgeklungen ist`, () => {
  const w = new World(), port = new SimPort(new Shown(w), { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: { min: 3, max: 166 } });
  const tippe = (): void => void port.ask({ kind: 'berühren', thing: b.id as ThingId });
  // Bis zur dritten Stufe, dann gleich der vierte Tipp: Er stellt sich hinten an und kommt spät dran.
  while (b.folge(w).at(-1)?.stufe !== 2) { tippe(); for (let i = 0; i < 3; i++) w.step(DT); }
  while (b.folge(w).at(-1)!.ab > w.time) w.step(DT);
  tippe();
  let vor = b.folge(w);
  while (griff(w, b.id).seit !== Infinity) { vor = b.folge(w); w.step(DT); }
  const zuletzt = stellt(vor, w.time, false, w.day), ruht = stellt([], w.time, false, w.day);
  for (const [name, p] of Object.entries(ruht)) {
    const q: Pose = zuletzt[name]!;
    assert.equal(q.show ?? true, p.show ?? true, `${name} verschwindet oder erscheint schlagartig`);
    if (p.show !== false) for (const k of ['x', 'y', 'z', 'rx', 'ry', 'rz'] as const) assert.ok(Math.abs(Math.sin(((p[k] ?? 0) - (q[k] ?? 0)) / 2)) < 0.02, `${name}.${k}`);
  }
});

test('die Gartenbahn fliegt nie durch den Berg, und ihre Fahrgäste auch nicht', () => {
  const [bx, bz, r, h] = BERG;
  // Jede Stelle der Runde als Augenblick des dritten Tipps
  for (let ab = 0; ab < 34; ab += 0.9) {
    const folge: readonly Auftritt[] = [0, 1, 2].map((stufe, i) => ({ ab: ab + i * 2, stufe: stufe as 0 | 1 | 2, nr: i + 1, von: null }));
    let hoch = 0;
    for (let t = ab + 4; t < ab + 30; t += 0.1) {
      const über = (x: number, z: number): number => Y + h * Math.max(0, 1 - Math.hypot(x - bx, z - bz) / r);
      for (let i = 0; i < ZUG; i++) {
        const o = wagen(fahrt(t) - i * ABSTAND), { y } = zug(i, folge, t);
        hoch = Math.max(hoch, y);
        if (y > 0.02) assert.ok(Y + y > über(o.x, o.z), `Wagen ${i} im Berg, Tipp ${ab.toFixed(1)}, Zeit ${t.toFixed(1)}`);
      }
      for (const m of meisen(folge, t)) if (m.da) assert.ok(m.y > über(m.x, m.z), `Meise im Berg, Tipp ${ab.toFixed(1)}, Zeit ${t.toFixed(1)}`);
    }
    assert.ok(hoch > 1, `hebt nicht ab, Tipp ${ab.toFixed(1)}`);
  }
});
