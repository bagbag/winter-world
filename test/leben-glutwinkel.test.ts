// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { busy } from '../src/regions/glutwinkel/dienst.ts';
import { life } from '../src/regions/glutwinkel/life.ts';
import { plan } from '../src/regions/glutwinkel/plan.ts';
import { lives } from '../src/regions/all-lives.ts';
import { addLife } from '../src/sim/lives.ts';
import type { Person } from '../src/sim/people.ts';
import { World } from '../src/sim/world.ts';
import { addRegion } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, inRect, poi, walk } from '../src/world/layout.ts';

if (!houses.some((h) => h.key.startsWith('glutwinkel/'))) addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);
const OFEN = 'glutwinkel/grosser-ofen', GLAS = 'glutwinkel/glasblaeserei';
const blocks = Object.values(plan.districts).flatMap((c) => c.blocks ?? []).filter((b) => b.solid);
/** Hier arbeitet man im Bauwerk, unter dem Trichter oder oben am Turm. */
const INDOORS = [`${GLAS}:pfeife`, `${GLAS}:malertisch`, `${OFEN}:amboss`, `${OFEN}:wagen`, `${OFEN}:nullpunkt`];

function world(hour: number): { w: World; own: Person[]; who: (n: string) => Person } {
  const w = new World();
  w.hour = hour;
  if (!lives.glutwinkel) addLife(w.people, plan, life);
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  const own = w.people.list.filter((p) => p.circle.region === 'glutwinkel');
  return { w, own, who: (n) => own.find((p) => p.name.includes(n))! };
}
const until = (w: World, day: number, hour: number, each: () => void): void => {
  for (let i = 0; w.day * 24 + w.hour < day * 24 + hour; i++) {
    w.step(1 / 30);
    if (i % 15 === 0) each();
  }
};

for (const start of [13, 20.5]) test(`Ab ${start} Uhr: Nachts ist Betrieb, jedes Gerät läuft nur mit Bedienung, niemand steckt in einer Wand`, () => {
  const { w, own, who } = world(start), seen = new Map<string, Set<number>>(), stuck = new Set<string>();
  const note = (key: string) => void (seen.get(key) ?? seen.set(key, new Set()).get(key)!).add(Math.floor(w.day * 24 + w.hour));
  until(w, 2, 12, () => {
    for (const [id, name] of [[`${GLAS}:pfeife`, 'Perle'], [`${OFEN}:amboss`, 'Öse'], [`${OFEN}:wagen`, 'Lore']] as const) if (busy(w, id) !== null) {
      assert.equal(who(name).aim, id, `${id} läuft ohne ${name}`);
      note(id);
    }
    const seil = w.people.visits.at(`${OFEN}:zugseil`);
    if (busy(w, `${OFEN}:zugseil`) !== null) assert.ok(seil.length > 0), note(`${OFEN}:zugseil`);
    for (const p of own) {
      if (!p.inside) note(p.name);
      if (p.aim) note(p.aim);
      if (p.visible && !INDOORS.includes(p.aim ?? '')) for (const b of blocks) if (inRect(b, p.x, p.z, 0.05)) stuck.add(`${p.name} bei ${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${p.note}`);
    }
  });
  assert.deepEqual([...stuck], []);
  const at = (key: string, from: number, to: number) => [...(seen.get(key) ?? [])].filter((h) => h >= from && h < to).length;
  assert.ok(at(`${GLAS}:pfeife`, 38, 47) + at(`${GLAS}:pfeife`, 48, 60) >= 1, 'Perle bläst am Abend');
  assert.ok(at(`${OFEN}:zugseil`, 46, 54) >= 5, 'nachts zieht jemand am Blasebalg');
  assert.ok(at(`${OFEN}:wagen`, 46, 54) >= 4, 'nachts fährt der Wagen');
  assert.ok(at(`${OFEN}:tür`, 45, 51) >= 1 && at(`${OFEN}:asche`, 48, 56) >= 1, 'Rußmann sieht nach Flamme und Asche');
  assert.ok(at(`${OFEN}:stammplatz`, 40, 50) >= 3, 'jemand wärmt sich');
  assert.ok(at(`${GLAS}:laternen`, 54, 60) >= 1 && at(`${GLAS}:packen`, 56, 60) >= 1, 'morgens Allee und Eierkarton');
  for (const p of own) assert.ok(seen.has(p.name), `${p.name} kommt nie vor die Tür`);
});

test('Bei Stromausfall brennt das Feuer weiter, und Öse bringt die Lampen zurück', () => {
  const { w, who } = world(2);
  until(w, 1, 2.5, () => {});
  w.power.blackout();
  let near = Infinity;
  until(w, 1, 6, () => (near = Math.min(near, Math.hypot(who('Öse').x - 286.4, who('Öse').z + 151.45))));
  assert.ok(near < 0.2, 'sie war am Sicherungskasten');
});
