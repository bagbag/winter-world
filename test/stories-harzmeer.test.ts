import assert from 'node:assert/strict';
import { test } from 'node:test';

// Das Harzmeer ist noch nicht eingeschaltet. Hier steht es in den Listen, bevor die Welt daraus entsteht.
const { plans } = await import('../src/regions/all-plans.ts');
const { lives } = await import('../src/regions/all-lives.ts');
const { plan } = await import('../src/regions/harzmeer/plan.ts');
const { life } = await import('../src/regions/harzmeer/life.ts');
Object.assign(plans, { harzmeer: plan });
Object.assign(lives, { harzmeer: life });
const { World } = await import('../src/sim/world.ts');
const { leuchtet, leuchtturm } = await import('../src/sim/stories/leuchtturm.ts');
const { burning } = await import('../src/regions/harzmeer/leuchtturm/dienst.ts');

const what = (w: InstanceType<typeof World>): string[] => w.stories.save()[leuchtturm.id]!.beats.map((b) => b.what);

test('Der Leuchtturm bleibt dunkel, bis der Nebel seinen Wärter kränkt, dann leuchtet er jeden Abend', () => {
  const w = new World();
  w.weather.auto = false;
  w.hour = 17;
  w.stories.step(0);
  assert.deepEqual(what(w), []);
  assert.ok(!burning(w));
  w.weather.set('nebel', 1e9);
  w.stories.step(0);
  assert.deepEqual(what(w), ['leserbrief']);
  w.day++;
  w.hour = 15;
  w.stories.step(0);
  assert.ok(!burning(w));
  w.hour = 16.5;
  w.stories.step(0);
  w.stories.step(0);
  assert.deepEqual(what(w), ['leserbrief', 'leuchtet']);
  assert.ok(leuchtet(w) && burning(w));
});
