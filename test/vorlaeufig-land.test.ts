import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lives } from '../src/regions/all-lives.ts';
import { life } from '../src/regions/vorlaeufig/life.ts';
import { FELD, MOTIVE, WEGE, fahrplan, stiftAt } from '../src/regions/vorlaeufig/land/bild.ts';
import { KABINENSITZ, KABINENZ, RAD, kabine } from '../src/regions/vorlaeufig/land/lage.ts';
import { plan } from '../src/regions/vorlaeufig/plan.ts';
import { addLife } from '../src/sim/lives.ts';
import type { Person } from '../src/sim/people.ts';
import { SITZ } from '../src/sim/sitz.ts';
import { World } from '../src/sim/world.ts';
import { addRegion } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, poi, walk } from '../src/world/layout.ts';

test('Jedes Bild des Zeichenstifts liegt ganz auf seinem Bogen', () => {
  WEGE.forEach(({ striche }, i) => {
    assert.ok(striche.length > 60, MOTIVE[i]!.text);
    for (const s of striche) assert.ok(Math.abs(s.x - FELD.x) < FELD.w / 2 && Math.abs(s.z - FELD.z) < FELD.d / 2, `${MOTIVE[i]!.text}: ${s.x} ${s.z}`);
  });
});

test('Der Stift springt nie, auch nicht um Mitternacht und beim Wechsel des Bilds', () => {
  const step = 1 / 200;
  const motive = new Set<number>();
  let was = stiftAt(fahrplan(1, 0));
  for (let t = step; t < 24 * MOTIVE.length; t += step) {
    const b = fahrplan(1 + Math.floor(t / 24), t % 24), now = stiftAt(b);
    // 0,14 s der Weltzeit: gemalt wird mit gut zwei, leer gefahren und radiert mit höchstens zwanzig Einheiten je Sekunde.
    assert.ok(Math.hypot(now.x - was.x, now.z - was.z) < 2.8, `Sprung um ${t % 24} am Tag ${1 + Math.floor(t / 24)}`);
    motive.add(b.motiv);
    was = now;
  }
  assert.equal(motive.size, MOTIVE.length, 'nicht jedes Motiv kommt dran');
});

test('Im Klebebandrad fährt jeder in einem eigenen Becher und steht danach wieder unten', () => {
  if (!houses.some((h) => h.key.startsWith('vorlaeufig/'))) addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);
  const w = new World();
  w.day = 2;
  w.hour = 9;
  w.weather.auto = false;
  w.weather.set('klar', 9e9);
  if (!lives.vorlaeufig) addLife(w.people, plan, life);
  w.people.list = w.people.list.filter((p) => p.circle.region === 'vorlaeufig');
  const oben = (p: Person): boolean => Math.abs(p.z - KABINENZ) < 0.01 && p.lift > 4, gefahren = new Set<Person>();
  for (let i = 0; i < 30 * 230; i++) {
    w.step(1 / 30);
    const fahrer = w.people.list.filter(oben), becher = fahrer.map((p) => Array.from({ length: RAD.kabinen }, (_, k) => k).find((k) => {
      const c = kabine(w.time, k);
      return Math.hypot(c.x - p.x, c.y - KABINENSITZ - SITZ - p.lift) < 0.15;
    }));
    assert.ok(becher.every((k) => k !== undefined && k % 2 === 0), 'sitzt neben dem Becher oder bei einem Kind');
    assert.equal(new Set(becher).size, becher.length, 'zwei in einem Becher');
    for (const p of fahrer) gefahren.add(p);
    for (const p of gefahren) if (!oben(p) && p.z > RAD.z + 3.8 && p.z < RAD.z + 7) assert.equal(p.lift, 0, `${p.name} schwebt`);
  }
  assert.ok(gefahren.size > 0, 'niemand ist gefahren');
});
