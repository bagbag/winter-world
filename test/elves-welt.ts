import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import type { TestContext } from 'node:test';
import './nur-stadt.ts';
import { promisify } from 'node:util';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';
import { FLOOR, type Elf } from '../src/sim/workshop.ts';

export const run = (w: World, sec: number, each?: () => void): void => {
  for (let i = 0; i < sec / STEP; i++) {
    w.step(STEP);
    each?.();
  }
};

/** Breite des Kittels am Saum; näher dürfen sich zwei Wichtel nicht kommen. */
const BODY = 0.56;
/** Steht oder geht der Wichtel auf dem Boden seiner Etage? Leiter, Stange, Bett und Schaukelpferd zählen nicht. */
const afoot = (e: Elf): boolean => e.visible && !['klettert', 'rutscht', 'liegt', 'reitet'].includes(e.pose) && (e.ready || Math.abs(e.y - FLOOR[e.floor]!) < 0.35);
function apart(w: World, at: string): void {
  const E = w.workshop.elves.filter(afoot);
  for (let a = 0; a < E.length; a++) for (let b = a + 1; b < E.length; b++) {
    const A = E[a]!, B = E[b]!, d = Math.hypot(A.x - B.x, A.z - B.z);
    assert.ok(A.floor !== B.floor || d >= BODY, `${at}, ${w.hour.toFixed(2)} Uhr: ${A.name} (${A.pose}) und ${B.name} (${B.pose}) auf Etage ${A.floor} nur ${d.toFixed(2)} auseinander bei x=${A.x.toFixed(1)} z=${A.z.toFixed(1)}`);
  }
}
/** Läuft jeden Auftrag als eigene Welt in einem eigenen Prozess: 'tag' einen ganzen Tag, sonst ein Sprung auf diese Stunde. */
export const abstand = (t: TestContext, jobs: string[]): Promise<unknown> => Promise.all(jobs.map((job) => t.test(job === 'tag' ? 'ganzer Tag' : `Sprung auf ${job} Uhr`, async () => {
  await promisify(execFile)(process.execPath, [import.meta.filename, '--abstand', job]).catch((e: { stderr: string }) => assert.fail(/AssertionError.*?: (.*)/.exec(e.stderr)?.[1] ?? e.stderr));
})));

if (process.argv[2] === '--abstand') {
  const job = process.argv[3]!, w = new World();
  const still = new Map<number, [number, number, number]>();
  const watch = () => {
    apart(w, job === 'tag' ? 'ganzer Tag' : `Sprung auf ${job}`);
    for (const e of w.workshop.elves) {
      let stuck = 0;
      const s = still.get(e.id);
      if (e.pose !== 'geh' && !(e.pose === 'steh' && !e.ready && e.post)) still.delete(e.id);
      else if (!s || Math.hypot(s[0] - e.x, s[1] - e.z) > 0.3) still.set(e.id, [e.x, e.z, w.time]);
      else stuck = w.time - s[2];
      // In der Schlange vor der Leiter darf es dauern, anderswo nicht
      assert.ok(stuck < (e.slot ? 100 : 40), `${job}, ${w.hour.toFixed(2)} Uhr: ${e.name} kommt nicht vom Fleck`);
    }
  };
  if (job === 'tag') run(w, DAY_SECONDS, watch);
  else {
    const h = +job, crew = w.workshop.elves.filter((e) => e.post), most = { early: 0, late: 0, asleep: 0 };
    // Aus zwei Lagen springen: kurz nach dem Start und mitten aus dem Betrieb
    for (const warm of [5, 150]) {
      run(w, warm, watch);
      w.hour = h;
      most.early = most.late = most.asleep = 0;
      run(w, 120, () => {
        watch();
        most.early = Math.max(most.early, crew.filter((e) => e.shift === 0 && e.ready).length);
        most.late = Math.max(most.late, crew.filter((e) => e.shift === 1 && e.ready).length);
        most.asleep = Math.max(most.asleep, crew.filter((e) => e.asleep).length);
      });
    }
    // Vor lauter Rücksicht darf niemand seine Schicht oder sein Bett verpassen
    // Um 11 Uhr sitzen immer ein paar beim gestaffelten Kakao
    if (h === 7 || h === 11) assert.ok(most.early >= (h === 7 ? 6 : 5), `Frühschicht: ${most.early} von 7 am Platz`);
    if (h === 14 || h === 19) assert.ok(most.late >= 6, `Spätschicht: ${most.late} von 7 am Platz`);
    if (h === 3 || h === 23) assert.ok(most.asleep >= 10, `${most.asleep} von 14 im Bett`);
  }
}
