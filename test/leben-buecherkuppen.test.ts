import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lives } from '../src/regions/all-lives.ts';
import { plans } from '../src/regions/all-plans.ts';
import { bibliothek } from '../src/regions/buecherkuppen/bibliothek/zustand.ts';
import { druckerei } from '../src/regions/buecherkuppen/druckerei/zustand.ts';
import { life } from '../src/regions/buecherkuppen/life.ts';
import { muehle } from '../src/regions/buecherkuppen/papiermuehle/zustand.ts';
import { plan } from '../src/regions/buecherkuppen/plan.ts';
import { addLife } from '../src/sim/lives.ts';
import type { Person } from '../src/sim/people.ts';
import { World } from '../src/sim/world.ts';
import { network } from '../src/regions/network.ts';
import { addRegion, quarterOf } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, poi, walk } from '../src/world/layout.ts';

if (!plans.buecherkuppen) addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);
const P = 'buecherkuppen/papiermuehle', D = 'buecherkuppen/druckerei', B = 'buecherkuppen/bibliothek';
/** Welt mit den Bücherkuppen, ruhiges Wetter, damit im Freien niemand heimgeschickt wird */
function welt(hour: number, zuege = false): World {
  const w = new World(zuege ? network.lines[0]!.trains : []);
  if (!lives.buecherkuppen) addLife(w.people, plan, life);
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  // Der Zeitsprung stellt alle an ihren Platz.
  w.hour = hour;
  lauf(w, hour + 0.02);
  return w;
}
function lauf(w: World, bis: number, je?: () => void): void {
  for (const tag = w.day; w.day === tag && w.hour < bis; ) {
    w.step(1 / 30);
    je?.();
  }
}
const eigene = (w: World): Person[] => w.people.list.filter((p) => p.circle.region === 'buecherkuppen');
/** Wer war wo? „Name an Angebot“ */
const merke = (w: World, da: Set<string>) => (): void => {
  for (const p of eigene(w)) if (p.aim && w.people.visits.at(p.aim).includes(p)) da.add(`${p.name} an ${p.aim}`);
};
const waren = (da: ReadonlySet<string>, ...soll: readonly (readonly [string, string])[]): void => {
  for (const [wer, wo] of soll) assert.ok(da.has(`${wer} an ${wo}`), `${wer} war nicht an ${wo}`);
};

test('In der Nacht entsteht die Zeitung: Gedruckt wird nur zur festen Zeit und nur, wenn Agathe am Hebel steht', () => {
  const w = welt(2.9), da = new Set<string>(), d = druckerei(w), merk = merke(w, da);
  let von = 0, bis = 0;
  lauf(w, 6.4, () => {
    merk();
    if (!d.druckt) return;
    von ||= w.hour;
    bis = w.hour;
    assert.equal(w.people.visits.at(`${D}:presse`)[0]?.name, 'Redakteurin Agathe Letter');
  });
  assert.ok(Math.abs(von - 4.5) < 0.25 && Math.abs(bis - 5.75) < 0.2, `gedruckt von ${von} bis ${bis}`);
  waren(da, ['Redakteurin Agathe Letter', `${D}:redaktion`], ['Setzer Blocksatz', `${D}:setztisch`], ['Setzer Blocksatz', `${D}:bündel`], ['Zeitungsbote Zwiebelfisch', `${D}:ausrufen`]);
  assert.ok(d.ruf > 0 && d.arbeiten === 0, 'geläutet, danach ist das Licht aus');
});

test('Am Vormittag wird geschöpft, gepresst, gelernt und gewippt, auch nach einem Zeitsprung', () => {
  for (const start of [6.2, 9]) {
    const w = welt(start), da = new Set<string>(), m = muehle(w), b = bibliothek(w), merk = merke(w, da), bogen = m.bogen;
    let presse = 0, tief = 1, hoch = -1, schwung = 0;
    lauf(w, 11.1, () => {
      merk();
      presse = Math.max(presse, m.druck);
      [tief, hoch] = [Math.min(tief, b.wippe), Math.max(hoch, b.wippe)];
      schwung = Math.max(schwung, Math.abs(b.schaukel ?? 0));
    });
    assert.ok(m.bogen >= bogen + 3 && presse === 1, `ab ${start}: ${m.bogen - bogen} Bögen, Presse ${presse}`);
    assert.ok(tief < -0.8 && hoch > 0.8 && schwung > 0.5, `ab ${start}: Wippe ${tief}…${hoch}, Schaukel ${schwung}`);
    waren(da, ['Papiermüller Bütten', `${P}:bütte`], ['Verladerin Palette', `${P}:kran`], ['Bruder Fußnote', `${B}:pult`], ['Tante Kapitel', `${B}:lesetisch`], ['Fliegerkind Falz', `${B}:unterricht`], ['Fliegerkind Falz', `${B}:hüpfen`],
      ['Schulkind Komma', `${B}:wippe`], ['Schulkind Punkt', `${B}:wippe`], ['Schulkind Silbe', `${B}:schaukel`], ['Lehrerin Fibel', `${B}:aufsicht`]);
  }
});

test('Am Nachmittag wirft Fußnote zweimal ein, liest den Kindern vor, und Falz trifft das falsche Dach vor Agathes Augen', () => {
  const w = welt(12.2), da = new Set<string>(), d = druckerei(w), b = bibliothek(w), merk = merke(w, da), klappe = new Set<number>(), daecher = new Set<string>();
  lauf(w, 19.6, () => {
    merk();
    klappe.add(d.klappe);
    if (b.nummer) daecher.add(b.dach);
  });
  klappe.delete(-Infinity);
  assert.equal(klappe.size, 2, 'Brief und Berichtigung');
  assert.ok(daecher.size >= 2, `${b.nummer} Flieger auf ${[...daecher]}`);
  waren(da, ['Bruder Fußnote', `${D}:leserbrief`], ['Bruder Fußnote', `${B}:pult`], ['Schulkind Silbe', `${B}:kissen`], ['Fliegerkind Falz', `${B}:starten`], ['Redakteurin Agathe Letter', `${B}:interview`], ['Papiermüller Bütten', `${P}:leine`], ['Herr Nachwort', `${B}:sessel`]);
});

test('Vor dem Buchtunnel winkt man, solange ein Zug hindurchfährt, und danach nicht mehr', () => {
  const w = welt(12, true), da = `${P}:zugfenster` as const, gesehen = new Set<string>(), p = w.people.list.find((q) => q.name === 'Verladerin Palette')!, line = w.ring.line, wagen = { x: 0, y: 0, z: 0, dx: 1, dz: 0, dy: 0 };
  // Der nächste Zug soll kommen, solange sie wartet.
  for (let i = 0; i < 100 * 30; i++) w.ring.step(1 / 30, false);
  w.people.settle(p, [{ hour: 0, text: 'sieht nach dem Zug', visit: da }]);
  // Der Zeitsprung stellt sie gleich vor die Bögen.
  w.hour = 13;
  lauf(w, 17, () => {
    if (!w.people.visits.at(da).includes(p) || p.pose === 'geh' || p.greet > 0 || p.scene) return;
    const nah = line.vehicles.some((v) => v.cars.some((_, i) => (line.carPose(v, i, wagen), Math.hypot(wagen.x + 165, wagen.z + 154.7) < 12)));
    if (nah && p.pose === 'wink') gesehen.add('winkt');
    if (nah && p.pose === 'schau') gesehen.add('verpasst');
    if (!nah && p.pose === 'schau') gesehen.add('wartet');
  });
  assert.deepEqual([...gesehen].sort(), ['wartet', 'winkt']);
});

test('Ein Zeitsprung lässt nichts in der Hand, in der Luft oder am Laufen', () => {
  const w = welt(10.3);
  w.hour = 23;
  lauf(w, 23.3);
  assert.ok(eigene(w).every((p) => p.inside && !p.hold && !p.lift && p.mood === 'ruhig'));
  assert.deepEqual([bibliothek(w).schaukel, muehle(w).druck, muehle(w).last, muehle(w).bogen % 1, druckerei(w).arbeiten], [null, 0, null, 0, 0]);
});

test('Fällt nachts der Strom aus, steht der Setzer auf und dreht die Sicherung ein', () => {
  const w = welt(20), q = quarterOf('buecherkuppen');
  w.power.blackout();
  // Die Regionen fallen nacheinander aus, die letzte nach gut vier Sekunden.
  lauf(w, 20.22);
  assert.ok(w.power.failed[q]);
  lauf(w, 23.5);
  assert.ok(!w.power.failed[q]);
});
