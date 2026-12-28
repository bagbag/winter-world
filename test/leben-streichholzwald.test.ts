// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RegionLife } from '../src/regions/contract.ts';
import type { Person } from '../src/sim/people.ts';
import type { World } from '../src/sim/world.ts';

/**
 * Der Streichholzwald in der echten Welt. Er muss in den Listen stehen, bevor Lageplan und Simulation entstehen, deshalb eine eigene Datei
 * und erst dann die Importe. Geprüft werden Zusagen aus zwei Startzeiten, keine Zufallsfolge.
 */
const plans = (await import('../src/regions/all-plans.ts')).plans as Record<string, unknown>;
const lives = (await import('../src/regions/all-lives.ts')).lives as Record<string, unknown>;
plans.streichholzwald = (await import('../src/regions/streichholzwald/plan.ts')).plan;
const life: RegionLife = (lives.streichholzwald = (await import('../src/regions/streichholzwald/life.ts')).life);
const { floorAt } = await import('../src/world/layout.ts');
const { World: Welt } = await import('../src/sim/world.ts');
const { network } = await import('../src/regions/network.ts');
const { haltZeit } = await import('../src/regions/haltzeit.ts');
const { kran, werk } = await import('../src/regions/streichholzwald/saegewerk/life.ts');
const { eimerFort, glocke } = await import('../src/regions/streichholzwald/feuerwache/life.ts');
const { kofferDa, last } = await import('../src/regions/streichholzwald/kragenknopf/life.ts');

const names = Object.values(life.districts).flatMap((d) => d.people ?? []).map((p) => p.name);
const who = (w: World, n: string): Person => w.people.list.find((p) => p.name.endsWith(n))!;
/** Beginnt um `hour` und läuft bis `end` desselben Tages; `each` sieht jede Zehntelsekunde. */
function run(w: World, hour: number, end: number, each: () => void): void {
  w.hour = hour;
  w.weather.auto = false;
  while (w.hour < end) {
    w.step(1 / 20);
    each();
  }
}

for (const start of [5.2, 8.5]) test(`Vormittag ab ${start} Uhr: jeder ist bei seiner Arbeit, und was sich bewegt, hat jemand in der Hand`, { timeout: 9000 }, () => {
  const w = new Welt(), own = names.map((n) => who(w, n)), [erna, löschke, stapel] = ['Span', 'Löschke', 'Umlademeister Stapel'].map((n) => who(w, n)) as [Person, Person, Person];
  w.weather.set('klar', 1e9);
  const hours = new Set<number>(), wares = new Set<string>();
  let sawn = 0, runde = 0, bundles = 0, seil = 0;
  run(w, start, 13, () => {
    if (werk(w).läuft && erna.note.startsWith('hört')) sawn++;
    if (werk(w).läuft) assert.ok(erna.visible && erna.x < -221, 'das Gatter läuft nur, solange Erna im Werk ist');
    if (glocke(w).bis === Infinity) {
      seil = Math.max(seil, Math.hypot(löschke.x + 265.95, löschke.z + 14));
      hours.add(Math.floor(w.hour));
    }
    if (eimerFort(w) && Math.hypot(löschke.x + 250, löschke.z + 5.5) < 0.2) runde++;
    if (werk(w).trägt?.carry) bundles++;
    const l = last(w);
    if (l) wares.add(l.ware), assert.equal(l.wer, stapel);
    assert.ok(!kofferDa(w), 'ohne Herrn Eilig kein Koffer');
    for (const p of own) if (p.visible && p.alpha > 0.9) assert.ok(Math.abs(p.y - p.lift - floorAt(p.x, p.z)) < 0.6, `${p.name} schwebt bei ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  });
  assert.ok(sawn > 100, 'Erna hört dem laufenden Gatter zu');
  assert.ok(hours.has(9) && hours.has(10) && !hours.has(11), `geläutet um ${[...hours]}, um elf ist er mit dem Eimer am Hang`);
  assert.ok(seil < 0.7, 'geläutet wird am Seil');
  assert.ok(runde > 50, 'um zehn geht der Eimer zum abgebrannten Stamm');
  assert.ok(bundles > 50 && wares.size === 3);
});

test('Abends steht das Gatter, Kühl bedient Erna am Stammplatz, nachts schlafen alle', { timeout: 9000 }, () => {
  const w = new Welt(), own = names.map((n) => who(w, n));
  w.weather.set('klar', 1e9);
  let seat = 0, served = 0;
  run(w, 14.5, 23.9, () => {
    if (who(w, 'Span').pose === 'sitz' && w.people.visits.at('streichholzwald/kalter-ofen:stammplatz').length) seat++;
    if (who(w, 'Kühl').note.startsWith('bringt Sägemeisterin Erna Span')) served++;
    if (w.hour > 18) assert.ok(!werk(w).läuft);
  });
  assert.ok(seat > 200, 'Erna sitzt am Stammplatz');
  assert.ok(served > 10, 'Kühl bringt ihr den Eistee');
  for (const p of own) assert.ok(p.inside && !p.awake, `${p.name}: ${p.note}`);
});

test('Bei Sturm schweigt die Glocke, unter Dach geht es weiter, und Erna lässt den Gang zur Lade aus', { timeout: 9000 }, () => {
  const w = new Welt();
  w.weather.set('sturm', 1e9);
  let bell = 0;
  run(w, 9.5, 12.6, () => {
    if (glocke(w).bis === Infinity) bell++;
  });
  assert.equal(bell, 0);
  assert.ok(who(w, 'Löschke').inside);
  assert.ok(werk(w).läuft && who(w, 'Span').x < -243);
  assert.ok(!who(w, 'Umlademeister Stapel').inside || w.hour > 12);
});

test('Haspel kurbelt am Kran, solange der Lange Samstag in Span hält, und sonst nicht', { timeout: 9000 }, () => {
  const w = new Welt(network.lines[0]!.trains), haspel = who(w, 'Haspel');
  w.weather.set('klar', 1e9);
  let halte = 0, vorher = -1;
  run(w, 8, 18, () => {
    const t = haltZeit(w, 'ort:span'), amKran = w.people.visits.at('streichholzwald/saegewerk:kran').includes(haspel), kurbelt = amKran && haspel.pose === 'arbeit';
    if (t >= 0 && vorher < 0) halte++;
    vorher = t;
    // Ab Sekunde 0,8 bewegt sich der Kran, wenn sie arbeitet (land/build.ts).
    if (t > 0.8) assert.ok(kurbelt && Math.abs(w.time - t - kran(w).halt) < 0.5, `Sekunde ${t.toFixed(1)}: ${haspel.note}`);
    if (t < 0 && kurbelt) assert.fail(`kurbelt ohne Zug: ${haspel.note}`);
  });
  assert.ok(halte > 0, 'der Zug kam');
});
