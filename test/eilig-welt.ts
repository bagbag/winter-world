/** Gemeinsam für eilig.test.ts und eilig-wunder.test.ts */
import './nur-stadt.ts';
import assert from 'node:assert/strict';
import type { Eile } from '../src/sim/people.ts';
import { STEP, World } from '../src/sim/world.ts';

/** Herr Eilig wartet daheim, der nächste Personenzug hält in gut 40 Sekunden am Bahnhof. */
export const ready = (): World => {
  const w = new World();
  w.hour = 7;
  w.weather.auto = w.events.auto = w.people.auto = false;
  w.weather.set('klar', 1e9);
  for (let i = 0; i < 6000 && !w.rail.trains.some((t) => t.kind !== 'güter' && Math.abs(w.rail.eta(t) - 40) < 1); i++) w.step(STEP);
  assert.equal(w.people.eile.lage, 'daheim', 'ohne Ruf bleibt er daheim');
  return w;
};
/** Was er nacheinander erlebt und wie lange */
export const live = (w: World, end: Eile['lage'], each: () => void = () => {}): [Eile['lage'], number][] => {
  const list: [Eile['lage'], number][] = [];
  let last = w.people.eile;
  for (let i = 0; i < 6000; i++) {
    w.step(STEP);
    each();
    const now = w.people.eile;
    if (now === last) continue;
    list.push([last.lage, now.seit - last.seit]);
    last = now;
    if (now.lage === end) return list;
  }
  assert.fail(`kommt nie bis „${end}“: ${list.map((l) => l[0]).join(', ')}`);
};
