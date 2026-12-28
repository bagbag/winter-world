// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lives } from '../src/regions/all-lives.ts';
import { HX, HZ, auf } from '../src/regions/vorlaeufig/bauplaetze/masse.ts';
import { baustand } from '../src/regions/vorlaeufig/bauplaetze/baustand.ts';
import { HAEUSER } from '../src/regions/vorlaeufig/bauplaetze/lage.ts';
import { bautag } from '../src/regions/vorlaeufig/kalender.ts';
import { life } from '../src/regions/vorlaeufig/life.ts';
import { plan } from '../src/regions/vorlaeufig/plan.ts';
import { HALL, VISE } from '../src/regions/vorlaeufig/rathaus/lage.ts';
import { addLife } from '../src/sim/lives.ts';
import type { Person } from '../src/sim/people.ts';
import { World } from '../src/sim/world.ts';
import { addRegion } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, inRect, poi, walk } from '../src/world/layout.ts';

if (!houses.some((h) => h.key.startsWith('vorlaeufig/'))) addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);
const CREW = ['Polier Lot', 'Zimmerin Dübel', 'Malerin Tupf'];
/** Welt am Tag `day` um `hour`, in der nur Vorläufig lebt. Klares Wetter, damit niemand wegen Sturm daheim bleibt. */
function start(day: number, hour: number): { w: World; own: Person[]; who: (n: string) => Person } {
  const w = new World();
  w.day = day;
  w.hour = hour;
  w.weather.auto = false;
  w.weather.set('klar', 9e9);
  if (!lives.vorlaeufig) addLife(w.people, plan, life);
  const own = w.people.list.filter((p) => p.circle.region === 'vorlaeufig');
  w.people.list = own;
  return { w, own, who: (n) => own.find((p) => p.name === n)! };
}
const until = (w: World, day: number, hour: number, each?: () => void): void => {
  for (let i = 0; w.day * 24 + w.hour < day * 24 + hour; i++) {
    w.step(1 / 30);
    if (i % 15 === 0) each?.();
  }
};
const from = (p: Person, x: number, z: number): number => Math.hypot(p.x - x, p.z - z);
const site = (day: number) => HAEUSER[baustand(day, 12).hier]!;

test('Die Bauleute arbeiten dort, wo gerade gebaut wird, und machen um vier Feierabend', () => {
  let da = 0, soll = 0;
  // Tag 1 bis 3: Wände, Farbe, neuer Strich nebenan. Ab Tag 12 stehen alle acht, es wird quer durch die Allee neu gebaut.
  for (const day of [1, 2, 3, 12, 15, 18, 21]) {
    const { w, who } = start(day, 4), l = site(day);
    until(w, day, 9.5);
    for (const n of CREW) {
      soll++;
      if (from(who(n), l.x, l.z) < 9) da++;
    }
    until(w, day, 16.3);
    for (const n of CREW) assert.equal(who(n).aim?.includes(':haustür') || /:(kran|richten|streichen)-/.test(who(n).aim ?? ''), false, `${n} arbeitet am Tag ${day} noch nach vier`);
    for (const n of CREW) assert.ok(who(n).lift < 0.01, `${n} steht am Tag ${day} noch auf dem Gerüst`);
  }
  assert.ok(da >= soll * 0.85, `${da} von ${soll} am Platz`);
});

test('Zum Start der Welt sind alle schon mitten im Tag', () => {
  // 15:12 am ersten Tag: So öffnet sich die Welt beim ersten Mal.
  const { w, own } = start(1, 15.2);
  until(w, 1, 15.35);
  assert.deepEqual(own.filter((p) => !p.visible).map((p) => p.name), []);
});

test('Nach einem Zeitsprung steht jeder gleich an seiner Arbeit', () => {
  const { w, own, who } = start(2, 20), l = site(3);
  until(w, 2, 20.2);
  w.day = 3;
  w.hour = 9;
  until(w, 3, 9.4);
  for (const n of [...CREW, 'Landvermesser Zirkel', 'Bürgermeisterin Skizze']) assert.ok(who(n).visible && from(who(n), l.x, l.z) < 9, `${n} fehlt am Strich`);
  w.hour = 14;
  until(w, 3, 14.4);
  for (const n of CREW) assert.ok(who(n).visible && from(who(n), l.x, l.z) < 9, `${n} fehlt nachmittags am Bau`);
  w.day = 4;
  w.hour = 9;
  until(w, 4, 9.4);
  assert.equal(who('Bürgermeisterin Skizze').aim, 'vorlaeufig/rathaus:pult');
  w.day = 3;
  w.hour = 23;
  until(w, 3, 23.3);
  assert.ok(own.every((p) => p.inside && !p.awake), 'nachts schlafen alle');
});

test('Trägt der Wind ein Haus fort, ist niemand darin oder davor', () => {
  let seen = 0;
  for (const day of [11, 14, 17]) {
    const { w, own } = start(day, 13);
    until(w, day, 17, () => {
      const b = baustand(w.day, w.hour), l = HAEUSER[b.hier]!;
      if (!b.wind) return;
      seen++;
      const [x, z] = auf(l, HX, HZ);
      for (const p of own) if (p.visible) assert.ok(!inRect({ x, z, ry: l.ry, w: 8, d: 8 }, p.x, p.z), `${p.name} steht am Tag ${day} im Wind`);
    });
  }
  assert.ok(seen > 20, 'der Wind kam');
});

test('Skizze weiht jeden Tag etwas ein: Strich, Band oder Haus', () => {
  for (const [day, at] of [[1, 15.1], [2, 15.75], [3, 10.62], [12, 10.62]] as const) {
    const { w, who } = start(day, bautag(day).phase === 0 ? 5.5 : 9), skizze = who('Bürgermeisterin Skizze');
    until(w, day, at);
    const [x, z] = bautag(day).phase === 1 ? [HALL.x, HALL.z + 5] : [site(day).x, site(day).z];
    assert.ok(from(skizze, x, z) < 8, `Tag ${day}: ${skizze.note} bei ${skizze.x.toFixed(0)}, ${skizze.z.toFixed(0)}`);
    assert.equal(skizze.pose, bautag(day).phase === 0 ? 'wink' : 'arbeit', `Tag ${day}: ${skizze.note}`);
  }
});

test('Zirkel fährt an den meisten Abenden im Fingerhut hinauf und kommt wieder herunter', () => {
  let oben = 0;
  for (const day of [1, 2, 3, 5]) {
    const { w, who } = start(day, 11), z = who('Landvermesser Zirkel');
    until(w, day, 18.4);
    if (z.y > 14 && from(z, VISE.x, VISE.z) < 6) oben++;
    until(w, day, 19.6);
    assert.ok(z.y < 0.5, 'er ist wieder unten');
  }
  assert.ok(oben >= 3, `${oben} von 4 Abenden`);
});
