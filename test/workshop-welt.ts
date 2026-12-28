import './nur-stadt.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { receivers, type ParcelState } from '../src/sim/parcels.ts';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';
import { GAP, LEGS, TOYS, type StationId } from '../src/sim/workshop.ts';

export const run = (w: World, sec: number, each?: () => void): void => {
  for (let i = 0; i < sec / STEP; i++) {
    w.step(STEP);
    each?.();
  }
};

/** Anderthalb Tage der Stadt, mehr schafft ein Lauf nicht sicher in 10 Sekunden. Deshalb zwei Starts in zwei Dateien. `dark`: Stunde des Stromausfalls am zweiten Tag */
export const madeWhole = (first: number, hour: number, dark: number): Promise<void> => test(`jedes Teil bleibt vom Brief bis zur Rampe lückenlos und einmalig, ab ${hour} Uhr`, { timeout: 60_000 }, () => {
  const w = new World();
  w.day = first;
  w.hour = hour;
  const last = new Map<number, { p: readonly number[]; state: ParcelState; leg: number }>();
  const seen = new Map<number, Set<StationId>>();
  const still = new Map<number, number>();
  const kinds = new Set<string>();
  let finished = 0, blackout = false;
  let n = 0, busy = 0, day = 0;
  /** Teile aus dem Vorlauf: Ihren Anfang hat hier niemand gesehen. */
  let old: Set<number> | null = null;
  run(w, DAY_SECONDS * 1.5, () => {
    n++;
    const at = `t=${w.time.toFixed(1)} h=${w.hour.toFixed(2)}`;
    if (!blackout && w.day === first + 1 && w.hour > dark) blackout = w.power.blackout();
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
      assert.ok(q.state === 'haustür' || q.state === 'schlitten', `${at}: Päckchen ${id} verschwand aus ${q.state}`);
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
  assert.ok(finished > 22);
  assert.ok(busy / day > 0.7, 'tagsüber ist fast immer etwas in Arbeit');
});
