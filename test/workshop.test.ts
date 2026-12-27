import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { receivers, type ParcelState } from '../src/sim/parcels.ts';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';
import { FLOOR, GAP, LEGS, TOYS, legNo, topPose, type Elf, type StationId } from '../src/sim/workshop.ts';

const run = (w: World, sec: number, each?: () => void): void => {
  for (let i = 0; i < sec / STEP; i++) {
    w.step(STEP);
    each?.();
  }
};

/** Breite des Kittels am Saum; näher dürfen sich zwei Wichtel nicht kommen. */
const BODY = 0.56;
/** Steht oder geht der Wichtel auf dem Boden seiner Etage? Leiter, Stange, Bett und Schaukelpferd zählen nicht. */
const afoot = (e: Elf): boolean => e.visible && !['klettert', 'rutscht', 'liegt', 'reitet'].includes(e.pose) && Math.abs(e.y - FLOOR[e.floor]!) < 0.35;
function apart(w: World, at: string): void {
  const E = w.workshop.elves.filter(afoot);
  for (let a = 0; a < E.length; a++) for (let b = a + 1; b < E.length; b++) {
    const A = E[a]!, B = E[b]!, d = Math.hypot(A.x - B.x, A.z - B.z);
    assert.ok(A.floor !== B.floor || d >= BODY, `${at}, ${w.hour.toFixed(2)} Uhr: ${A.name} (${A.pose}) und ${B.name} (${B.pose}) auf Etage ${A.floor} nur ${d.toFixed(2)} auseinander bei x=${A.x.toFixed(1)} z=${A.z.toFixed(1)}`);
  }
}
// Jeder Lauf ist eine eigene Welt in einem eigenen Prozess: `--abstand <Stunde>` springt dorthin, `tag` läuft einen ganzen Tag.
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
} else {

test('Wichtel stehen nie ineinander: ein ganzer Tag und Zeitsprünge', { concurrency: true, timeout: 120_000 }, async (t) => {
  await Promise.all(['tag', '3', '7', '11', '14', '19', '23'].map((job) => t.test(job === 'tag' ? 'ganzer Tag' : `Sprung auf ${job} Uhr`, async () => {
    await promisify(execFile)(process.execPath, [import.meta.filename, '--abstand', job]).catch((e: { stderr: string }) => assert.fail(/AssertionError.*?: (.*)/.exec(e.stderr)?.[1] ?? e.stderr));
  })));
});

test('jedes Teil bleibt vom Brief bis zur Rampe lückenlos und einmalig', { timeout: 300_000 }, () => {
  const w = new World();
  const last = new Map<number, { p: readonly number[]; state: ParcelState; leg: number }>();
  const seen = new Map<number, Set<StationId>>();
  const still = new Map<number, number>();
  const kinds = new Set<string>();
  let finished = 0, blackout = false;
  let n = 0, busy = 0, day = 0;
  /** Teile aus dem Vorlauf: Ihren Anfang hat hier niemand gesehen. */
  let old: Set<number> | null = null;
  run(w, DAY_SECONDS * 3, () => {
    n++;
    const at = `t=${w.time.toFixed(1)} h=${w.hour.toFixed(2)}`;
    if (!blackout && w.day === 2 && w.hour > 10) blackout = w.power.blackout();
    old ??= new Set(w.parcels.list.map((p) => p.id));
    const now = new Set<number>(), house = new Set<string>();
    for (const p of w.parcels.list) {
      assert.ok(!now.has(p.id), `${at}: Päckchen ${p.id} doppelt`);
      now.add(p.id);
      const key = `${p.house}/${p.round}`;
      assert.ok(!house.has(key), `${at}: Haus ${key} bekommt zwei Päckchen`);
      house.add(key);
      const q = last.get(p.id), v = w.parcels.position(p);
      if (q && ['werk', 'band'].includes(p.state)) assert.ok(Math.hypot(...v.map((c, i) => c - q.p[i]!)) < 0.35, `${at}: ${p.kind} ${p.id} springt (${q.state}/${LEGS[q.leg]!.id} → ${p.state}/${LEGS[p.leg]!.id})`);
      if (q?.state === 'werk') assert.ok(p.state === 'band' || (p.state === 'werk' && (p.leg === q.leg || LEGS[q.leg]!.next(p.kind) === LEGS[p.leg]!.id)), `${at}: Weg übersprungen`);
      if (p.state === 'werk') {
        const s = w.workshop.station(p);
        if (s && p.u > 0) (seen.get(p.id) ?? seen.set(p.id, new Set()).get(p.id)!).add(s.id);
        still.set(p.id, w.hour > 21 || w.hour < 7 || (q && Math.hypot(...v.map((c, i) => c - q.p[i]!)) > 1e-4) ? 0 : (still.get(p.id) ?? 0) + STEP);
        assert.ok(still.get(p.id)! < 120, `${at}: ${p.kind} ${p.id} steckt fest auf ${LEGS[p.leg]!.id} u=${p.u}`);
      } else if (q?.state === 'werk') {
        finished++;
        kinds.add(p.kind);
        if (!old.has(p.id)) for (const l of LEGS) {
          const t = l.station?.time;
          if (l.station && (typeof t === 'number' || t?.[p.kind])) assert.ok(seen.get(p.id)?.has(l.station.id), `${p.kind} ${p.id} hat ${l.station.id} ausgelassen`);
        }
      }
      last.set(p.id, { p: v, state: p.state, leg: p.leg });
    }
    for (const [id, q] of last) if (!now.has(id)) {
      assert.equal(q.state, 'haustür', `${at}: Päckchen ${id} verschwand aus ${q.state}`);
      last.delete(id);
    }
    // Wunsch, Weg oder Ziel: jedes Haus genau einmal in dieser Runde
    for (const h of receivers) {
      const c = (w.parcels.wishes.includes(h.id) ? 1 : 0) + (w.parcels.delivered.has(h.id) ? 1 : 0) + (w.parcels.list.some((p) => p.house === h.id && p.round === w.parcels.round) ? 1 : 0);
      assert.ok(c === 1, `${at}: ${h.name} zählt ${c}`);
    }
    if (n % 5 === 0) {
      const work = w.parcels.list.filter((p) => p.state === 'werk').map((p) => ({ p, v: w.workshop.position(p) }));
      for (let a = 0; a < work.length; a++) for (let b = a + 1; b < work.length; b++) {
        const A = work[a]!, B = work[b]!, d = Math.hypot(...A.v.map((c, i) => c - B.v[i]!));
        // Der Weg biegt um Ecken, deshalb etwas weniger als der Bahnabstand
        assert.ok(d > GAP * 0.72, `${at}: ${LEGS[A.p.leg]!.id} und ${LEGS[B.p.leg]!.id} überlappen (${d.toFixed(2)})`);
      }
    }
    if (w.hour > 7 && w.hour < 21) {
      day++;
      if (w.parcels.count('werk') >= 4) busy++;
    }
    for (const e of w.workshop.elves) assert.ok(Number.isFinite(e.x + e.y + e.z + e.heading), e.name);
  });
  console.log({ finished, delivered: w.parcels.total, made: w.parcels.produced, stock: w.parcels.stock, lebendig: +(busy / day).toFixed(2), round: w.parcels.round });
  assert.ok(blackout, 'Stromausfall wurde geprobt');
  assert.equal(kinds.size, TOYS.length, 'alle Spielzeuge kommen an die Reihe');
  assert.ok(finished > 45);
  assert.ok(busy / day > 0.7, 'tagsüber ist fast immer etwas in Arbeit');
});

test('Belegschaft: nachts im Bett, tagsüber an der Arbeit', { timeout: 120_000 }, () => {
  const w = new World();
  let bed = 0;
  const posts = new Set<string | null>();
  const met = new Set<string>();
  run(w, DAY_SECONDS * 2, () => {
    const E = w.workshop.elves;
    if (w.hour > 1 && w.hour < 4) bed = Math.max(bed, E.filter((e) => e.asleep && e.bed >= 0).length);
    if (w.hour > 9 && w.hour < 11) for (const e of E) if (e.ready) posts.add(e.post);
    for (const e of E) if (e.ready) met.add(e.name);
    const up = E.filter((e) => e.pose === 'klettert' && Math.abs(e.x + 85.8) < 0.1);
    assert.ok(up.length <= 1, 'nur einer auf der Leiter');
  });
  assert.equal(bed, 14, 'alle 14 Betten der Schichten belegt');
  assert.equal(posts.size, 7, 'alle sieben Plätze besetzt');
  assert.equal(met.size, 14, 'beide Schichten arbeiten');
});

test('Eingriffe wirken sichtbar und vertragen Dauerklicken', () => {
  const w = new World();
  const heard = new Set<string>();
  w.on((k) => heard.add(k));
  w.step(STEP);
  const f = w.workshop, ids = new Set(w.parcels.list.map((p) => p.id));
  assert.ok(f.lieblingsfarbe(0.9, 'pferd'));
  assert.ok(!f.lieblingsfarbe(0.1), 'ein offener Wunsch gilt');
  run(w, 3);
  const fresh = w.parcels.list.filter((p) => !ids.has(p.id));
  assert.deepEqual(fresh.map((p) => [p.kind, p.hue]), [['pferd', 0.9]]);
  assert.ok(f.dampfpfeife() && !f.dampfpfeife());
  run(w, 1.5);
  assert.ok(f.elves.some((e) => e.act === 'jubel'));
  run(w, 4);
  assert.ok(f.dampfpfeife(), 'danach wieder bereit');
  assert.ok(f.kreiselAnstossen() && !f.kreiselAnstossen() && !f.ueberraschungspaket());
  let far = 0;
  let prev = topPose(f).pos;
  run(w, 19, () => {
    const q = topPose(f).pos;
    assert.ok(Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]) < 0.35, `Kreisel springt bei ${f.topRun}`);
    prev = q;
    far = Math.max(far, Math.abs(q[0] - -77.4));
  });
  assert.ok(far > 10 && f.topRun < 0);
  assert.ok(f.ueberraschungspaket());
  run(w, 17);
  assert.ok(f.surprise < 0 && Math.abs(f.apprentice.y - -5.1) < 0.01);
  assert.ok(f.kakaopause());
  const u = w.parcels.list.map((p) => p.u);
  run(w, 2);
  assert.ok(f.elves.some((e) => e.act === 'trinkt') && u.length > 0);
  for (const k of ['dampfpfeife', 'kreisel', 'überraschung', 'kakao']) assert.ok(heard.has(k), k);
});

test('Rohstoffe: Auffüllen zählt, Mangel sieht man am Päckchen', { timeout: 60_000 }, () => {
  const w = new World();
  w.step(STEP);
  const L = w.workshop.lager;
  for (const s of Object.values(L)) {
    s.selbst = false;
    s.menge = 0;
  }
  const start = new Set(w.parcels.list.filter((p) => p.state !== 'werk' || p.leg >= legNo('a3')).map((p) => p.id));
  let plain = 0;
  run(w, 200, () => {
    plain = w.parcels.list.filter((p) => !start.has(p.id) && p.state !== 'werk' && !p.paper && !p.ribbon).length;
  });
  assert.ok(plain > 1, 'ohne Papier und Band geht es mit Zeitung und Schnur weiter');
  assert.equal(w.workshop.auffuellen('papier', 5), 5);
  assert.equal(w.workshop.auffuellen('papier', 50), L.papier.max - 5);
  assert.equal(w.workshop.auffuellen('band', -3), 0);
});
}
