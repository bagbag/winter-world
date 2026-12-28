import assert from 'node:assert/strict';
import type { Person } from '../src/sim/people.ts';
import { STEP, World } from '../src/sim/world.ts';

/** Sätze aus Tagesplänen, die erst am Ziel stimmen */
const there = (p: Person): ReadonlySet<string> => new Set(p.day?.steps.flatMap((s) => ('visit' in s && !s.unterwegs ? [s.text] : [])) ?? []);
const LONG = 120;
/** Die Malerin wartet, solange der Bauabschnitt auf der anderen Seite dauert; ihr Satz gehört zum Bauplan. */
const PATIENT = new Set(['Malerin Tupf']);

/** Verfolgt `span` Weltstunden lang alle Notizen: unterwegs, im Schlaf und auf Dauer. */
export const hours = (from: number, span: number): void => {
  const w = new World(), texts = new Map(w.people.list.map((p) => [p, there(p)])), said = new Map<Person, [note: string, since: number]>(), bored = new Map<string, number>();
  w.hour = from;
  w.weather.auto = w.events.auto = false;
  w.weather.set('klar', 1e9);
  // Der Sprung auf die Startstunde muss erst verdaut sein.
  for (let i = 0; i < 25 / STEP; i++) w.step(STEP);
  for (let i = 0; i < (span * 27.5) / STEP; i++) {
    w.step(STEP);
    if (i % 5) continue;
    for (const p of w.people.list) {
      const at = `${w.hour.toFixed(2)} Uhr, ${p.name}: „${p.note}“`;
      if (p.visible && p.pose === 'geh' && p.aim && p.node >= 0 && walking(w, p)) assert.ok(!texts.get(p)!.has(p.note), `${at} noch auf dem Weg`);
      if (p.inside && !p.awake) assert.ok(!p.note || p.day?.steps.some((s) => s.text === p.note) || /schläft|verreist/.test(p.note), `${at} im Schlaf`);
      const was = said.get(p);
      if (!was || was[0] !== p.note || !p.visible || p.pose === 'geh') said.set(p, [p.note, w.time]);
      else if (w.time - was[1] > LONG && !PATIENT.has(p.name)) bored.set(`${p.name}: ${p.note}`, w.time - was[1]);
    }
  }
  assert.deepEqual([...bored].map(([n, s]) => `${n} (${Math.round(s)} s)`), [], `länger als ${LONG} s derselbe Satz`);
};
const walking = (w: World, p: Person): boolean => [...w.people.visits.rooms.values()].some((r) => r.going.has(p));
