import assert from 'node:assert/strict';
import { Shown } from '../src/shown.ts';
import { network } from '../src/regions/network.ts';
import { SimPort } from '../src/sim/port.ts';
import { read, restore, snapshot } from '../src/sim/save.ts';
import type { Facts } from '../src/sim/stories/index.ts';
import { schal } from '../src/sim/stories/schal.ts';
import { STEP, World } from '../src/sim/world.ts';

export const world = (): World => new World(network.lines[0]!.trains);
export const spot = { x: 200, y: 5, z: 30 };
export const port = (w: World): SimPort => new SimPort(new Shown(w), { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array.from({ length: 5 }, () => spot), view: { min: 3, max: 166 } });
export const run = (w: World, sec: number, until?: () => boolean): boolean => {
  for (let t = 0; t < sec; t += STEP) {
    w.step(STEP);
    if (until?.()) return true;
  }
  return false;
};
export const told = (w: World, id: string): string[] => (w.stories.save()[id]?.beats ?? []).map((b) => b.what);
/** Stand durch den Speicher des Browsers in eine neue Welt */
export const through = (w: World, change?: (s: Record<string, unknown>) => void): World => {
  const raw = JSON.parse(JSON.stringify(snapshot(w))) as Record<string, unknown>;
  change?.(raw);
  const s = read(raw), fresh = world();
  assert.ok(s);
  restore(fresh, s);
  return fresh;
};
/** Setzt den Stand einer Geschichte, als hätte die Welt ihn erreicht. */
export const mit = <F extends Facts = typeof schal.facts>(w: World, state: string, facts: Partial<F> = {}, tale: { readonly id: string; readonly facts: F } = schal as never): World => through(w, (s) => {
  const all = s.stories as Record<string, { state: string; since: number; facts: object }>, q = all[tale.id]!;
  q.state = state;
  q.since = 0;
  Object.assign(q.facts, facts);
});
