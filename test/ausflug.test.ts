// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';

// Der Hafen ist noch nicht eingeschaltet. Hier steht er in den Listen, bevor die Welt daraus entsteht. Andere Regionen bleiben weg.
const { plans } = await import('../src/regions/all-plans.ts');
const { lives } = await import('../src/regions/all-lives.ts');
for (const list of [plans, lives] as Record<string, unknown>[]) for (const k of Object.keys(list)) if (k !== 'stadt') delete list[k];
Object.assign(plans, { harzmeer: (await import('../src/regions/harzmeer/plan.ts')).plan });
const harbour = (await import('../src/regions/harzmeer/life.ts')).life;
const { World } = await import('../src/sim/world.ts');
type W = InstanceType<typeof World>;

const trippers = (w: W) => w.people.list.filter((p) => p.day?.steps.some((s) => 'around' in s && s.around === 'harzmeer/hafen'));

test('Ohne den Hafen plant niemand einen Ausflug dorthin', () => {
  assert.equal(trippers(new World()).length, 0);
});

test('Zwei aus der Stadt essen mittags am Hafen und sind abends wieder daheim', () => {
  Object.assign(lives, { harzmeer: harbour });
  const w = new World(), two = trippers(w), ate = new Set<string>();
  assert.equal(two.length, 2);
  w.weather.auto = false;
  while (w.day < 2 || w.hour < 23) {
    w.step(1 / 30);
    if (w.day === 2 && w.hour < 14.2) for (const p of two) if (['theke', 'tisch'].some((k) => w.people.visits.at(`harzmeer/hafen:${k}`).includes(p))) ate.add(p.name);
  }
  assert.deepEqual([...ate].sort(), two.map((p) => p.name).sort());
  for (const p of two) assert.ok(p.inside && !p.awake, `${p.name} ist um elf nicht im Bett: ${p.note}`);
});
