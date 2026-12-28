/** Welt mit Reisenden, gemeinsam für reise.test.ts und reise-stoerung.test.ts. */
import assert from 'node:assert/strict';
import type { Person } from '../src/sim/people.ts';

// Nur die Regionen, zwischen denen gereist wird
const { lives } = await import('../src/regions/all-lives.ts');
for (const k of Object.keys(lives)) if (!['klemmenau', 'glutwinkel', 'wollweiden'].includes(k)) delete (lives as Record<string, unknown>)[k];
export const { network } = await import('../src/regions/network.ts');
const { trips } = await import('../src/regions/reisen.ts');
export const { World } = await import('../src/sim/world.ts');
export type W = InstanceType<typeof World>;

export const DT = 1 / 20, SPOT = { x: 0, y: 0, z: 0 };
/** Beginnt um acht: Der erste Zug kommt nach fünf in Klemmenau an, Frau Toleranz ist mittags daheim. */
export const start = (): W => {
  const w = new World(network.lines[0]!.trains);
  w.hour = 8;
  w.weather.auto = false;
  return w;
};
export const until = (w: W, ok: () => boolean, hours: number, each?: () => void): void => {
  for (let t = 0; !ok(); t += DT) {
    assert.ok(t < hours * 27.5, `nach ${hours} Stunden noch nicht so weit`);
    w.step(DT);
    each?.();
  }
};
export const travellers = (w: W): Person[] => trips.map((t) => w.people.list.find((p) => p.name === t.who)!);
/** Niemand ist verloren: Er ist zu sehen, sitzt im Zug oder ist hinter einer Tür. */
export const placed = (p: Person): boolean => p.visible || p.aboard !== '' || p.within !== '' || p.inside;
