// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lives } from '../src/regions/all-lives.ts';
import { plans } from '../src/regions/all-plans.ts';
import { EIGEN } from '../src/regions/klemmenau/dienst.ts';
import { standVon } from '../src/regions/klemmenau/katzenwarte/zustand.ts';
import { life } from '../src/regions/klemmenau/life.ts';
import { plan } from '../src/regions/klemmenau/plan.ts';
import { addLife } from '../src/sim/lives.ts';
import type { Person } from '../src/sim/people.ts';
import { World } from '../src/sim/world.ts';
import { addRegion } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, poi, walk } from '../src/world/layout.ts';

if (!plans.klemmenau) addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);
const U = 'klemmenau/umspannwerk', K = 'klemmenau/katzenwarte';
/** Welt mit Klemmenau, ruhiges Wetter, damit im Freien niemand heimgeschickt wird */
function welt(hour: number): World {
  const w = new World();
  if (!lives.klemmenau) addLife(w.people, plan, life);
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  // Der Zeitsprung stellt alle an ihren Platz.
  w.hour = hour;
  lauf(w, 0.3);
  return w;
}
function lauf(w: World, stunden: number, je?: () => void): void {
  const bis = w.day * 24 + w.hour + stunden;
  for (let i = 0; w.day * 24 + w.hour < bis; i++) {
    w.step(1 / 30);
    if (i % 15 === 0) je?.();
  }
}
const wer = (w: World, name: string): Person => w.people.list.find((p) => p.name === name)!;

test('Am Vormittag sind Werk und Warte besetzt, in der Siedlung fließt Strom', () => {
  for (const start of [6, 8.5]) {
    const w = welt(start), gesehen = new Set<string>(), eigene = w.people.list.filter((p) => p.circle.region === 'klemmenau');
    assert.equal(eigene.length, 17);
    lauf(w, 12 - w.hour, () => eigene.forEach((p) => {
      if (p.aim && w.people.visits.at(p.aim).includes(p)) gesehen.add(p.aim);
      // Drüben bleibt drüben: Den Ring überquert niemand.
      assert.equal(p.x > 320, ['Katzenwart Schnurr', 'Ada Filz', 'Motte Filz', 'Blinzelforscher Behr'].includes(p.name), p.name);
    }));
    for (const id of [`${U}:dienst`, `${U}:hof`, `${U}:stromkreis`, `${K}:winde`, `${K}:fegen`]) assert.ok(gesehen.has(id), `ab ${start} Uhr: ${id} blieb leer`);
  }
});

test('Fällt nachts der Strom aus, steht Ohmke auf, schaltet ein und schläft weiter', () => {
  const w = welt(22), ohmke = wer(w, 'Ingenieurin Ohmke');
  assert.ok(ohmke.inside);
  w.power.blackout();
  lauf(w, 0.2);
  assert.ok(w.power.failed[EIGEN]);
  lauf(w, 2.6);
  assert.ok(!w.power.failed[EIGEN], 'Klemmenau hat wieder Strom');
  lauf(w, 2.2);
  assert.ok(ohmke.inside && !ohmke.awake);
});

test('Kommt die Katze, läutet Schnurr, und wer auf dem Platz sitzt, bleibt und winkt', () => {
  const w = welt(18), schnurr = wer(w, 'Katzenwart Schnurr'), behr = wer(w, 'Blinzelforscher Behr'), leute = w.people.list.filter((p) => p.x > 330);
  lauf(w, 0.8);
  // Sie kommt abends auch von selbst. Dann erst ihr Ende abwarten.
  for (let i = 0; i < 1800 && (w.events.t.katze! >= 0 || w.power.failed[EIGEN] || !behr.aim); i++) w.step(1 / 30);
  lauf(w, 0.1);
  assert.ok(schnurr.lift > 9 && standVon(w).ausguck.läuten === 0, 'er steht oben, die Glocke schweigt');
  w.events.trigger('katze');
  const vorher = [behr.x, behr.z];
  let geläutet = false, gewinkt = false, geblieben = true;
  while (w.events.t.katze! >= 0) {
    w.step(1 / 30);
    geläutet ||= Math.abs(standVon(w).ausguck.läuten) > 0.5;
    gewinkt ||= leute.some((p) => p.lift < 1 && p.pose === 'wink') && behr.visible;
    geblieben &&= Math.hypot(behr.x - vorher[0]!, behr.z - vorher[1]!) < 6;
  }
  assert.ok(geläutet && gewinkt && geblieben, `geläutet ${geläutet}, gewinkt ${gewinkt}, geblieben ${geblieben}`);
  lauf(w, 0.4);
  assert.ok(leute.every((p) => p.hold !== 'kerze'), 'danach geht der Abend weiter');
});
