// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RegionLife } from '../src/regions/contract.ts';
import type { Person } from '../src/sim/people.ts';
import type { Acting, Stand } from '../src/sim/visit.ts';
import type { World } from '../src/sim/world.ts';

/** Das Gipsgebirge in der echten Welt. Es muss in den Listen stehen, bevor Lageplan und Simulation entstehen, deshalb erst dann die Importe. Geprüft werden Zusagen, keine Zufallsfolge. */
const plans = (await import('../src/regions/all-plans.ts')).plans as Record<string, unknown>;
const lives = (await import('../src/regions/all-lives.ts')).lives as Record<string, unknown>;
plans.gipsgebirge = (await import('../src/regions/gipsgebirge/plan.ts')).plan;
const life: RegionLife = (lives.gipsgebirge = (await import('../src/regions/gipsgebirge/life.ts')).life);
const { floorAt, heightAt, inRect, poi, walk } = await import('../src/world/layout.ts');
const { plan } = await import('../src/regions/gipsgebirge/plan.ts');
const { World: Welt } = await import('../src/sim/world.ts');
const { quarterOf } = await import('../src/world/compose.ts');
const { FAHRERSTAND, SITZE, STEIG } = await import('../src/regions/gipsgebirge/reissverschlussbahn/masse.ts');
const { imWagen, haelt } = await import('../src/regions/gipsgebirge/reissverschlussbahn/mitfahren.ts');
const { laedt, kippt } = await import('../src/regions/gipsgebirge/salzstollen/schicht.ts');
const { kurbelt } = await import('../src/regions/gipsgebirge/wetteramt/dienst.ts');

const names = Object.values(life.districts).flatMap((d) => d.people ?? []).map((p) => p.name);
const wer = (w: World, n: string): Person => w.people.list.find((p) => p.name === n)!;
const A = (n: string) => `gipsgebirge/${n}` as `${string}/${string}:${string}`;
/** Welt um `hour`. Der Zeitsprung stellt alle an ihren Platz. */
function welt(hour: number, wetter: 'klar' | 'sturm' = 'klar'): World {
  const w = new Welt();
  w.weather.auto = false;
  w.weather.set(wetter, 1e9);
  w.hour = hour;
  lauf(w, 0.2);
  return w;
}
function lauf(w: World, stunden: number, je: () => void = () => {}): void {
  const bis = w.day * 24 + w.hour + stunden;
  while (w.day * 24 + w.hour < bis) {
    w.step(1 / 30);
    je();
  }
}
const weg = (p: Person, q: { x: number; y: number; z: number }): number => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
const imTakt = (w: World, n: string): number => weg(wer(w, n), imWagen(w.hour, { abteil: 0, at: FAHRERSTAND, ry: 0 }));

for (const start of [5.3, 8.3]) test(`Vormittag ab ${start} Uhr: jeder ist bei seiner Arbeit und passt zu dem, was sich bewegt`, { timeout: 7000 }, () => {
  const w = welt(start), eigene = names.map((n) => wer(w, n)), besucht = new Set<string>(), vorher = new Map<Person, readonly number[]>();
  let fahrten = 0, gaeste = 0, geschaufelt = 0, gekippt = 0, gekurbelt = 0, war = false;
  lauf(w, 13.5 - w.hour, () => {
    for (const p of eigene) {
      if (p.aim && w.people.visits.at(p.aim).includes(p)) besucht.add(p.aim);
      const v = vorher.get(p);
      if (v && p.visible && p.alpha > 0.9) assert.ok(Math.hypot(p.x - v[0]!, p.y - v[1]!, p.z - v[2]!) < 0.6, `${p.name} springt um ${w.hour.toFixed(2)}: ${p.note}`);
      if (p.visible) vorher.set(p, [p.x, p.y, p.z]);
      else vorher.delete(p);
      if (p.visible && p.alpha > 0.9 && haelt(w.hour) !== null) assert.ok(p.y > floorAt(p.x, p.z) - 0.6, `${p.name} steckt im Boden: ${p.note}`);
    }
    const faehrt = haelt(w.hour) === null;
    if (faehrt) assert.ok(imTakt(w, 'Bergbahner Haken') < 0.12, `Haken steht um ${w.hour.toFixed(2)} nicht im Wagen`);
    if (faehrt && !war) fahrten++;
    war = faehrt;
    if (faehrt && ['Anton Grat', 'Lotte Firn'].every((n) => SITZE.some((s) => Math.hypot(...(['x', 'z'] as const).map((k) => wer(w, n)[k] - imWagen(w.hour, { abteil: 1, at: s.at, ry: 0 })[k])) < 0.12))) gaeste++;
    for (const n of ['Hauer Grob', 'Hauer Fein']) if (wer(w, n).hold === 'schaufel' && laedt(w.hour)) geschaufelt++;
    if (kippt(w.hour) && wer(w, 'Kipper Lorenz').note.startsWith('kippt')) gekippt++;
    if (kurbelt(w)) gekurbelt++, assert.equal(wer(w, 'Wetterwartin Siebeck').note, 'kurbelt das Sieb frei. Unten hält man das für Wetter');
  });
  for (const id of ['wetteramt:runde', 'wetteramt:kurbel', 'wetteramt:schreibtisch', 'wetteramt:suppe', 'salzstollen:rueckwand', 'salzstollen:zaehlen', 'salzstollen:packtisch', 'salzstollen:kran', 'reissverschlussbahn:auslage', 'reissverschlussbahn:theke', 'reissverschlussbahn:rutsche'])
    assert.ok(besucht.has(A(id)), `${id} blieb leer`);
  assert.equal(fahrten, start < 7 ? 3 : 2);
  assert.ok(gaeste > 500, 'zwei Gäste fahren mit');
  assert.ok(geschaufelt > 300 && gekippt > 100 && gekurbelt > 200, `${geschaufelt}, ${gekippt}, ${gekurbelt}`);
});

test('Kein Weg führt durch ein Bauwerk oder über eine Kante', () => {
  const fest = Object.values(plan.districts).flatMap((d) => d.blocks ?? []).filter((b) => b.solid), fehler = new Set<string>();
  for (const [name, i] of Object.entries(poi)) if (name.startsWith('gipsgebirge')) for (const l of walk[i]!.links) for (let k = 1; k < l.pts.length; k++) {
    const [ax, az] = l.pts[k - 1]!, [bx, bz] = l.pts[k]!, d = Math.hypot(bx - ax, bz - az);
    // Wer geht, hält sich ein Stück rechts der Mitte, siehe `walkTo`.
    for (const quer of [0, 0.32]) for (let t = 0, vorher = floorAt(ax, az); t <= d; t += 0.1) {
      const x = ax + ((bx - ax) * t - (bz - az) * quer) / d, z = az + ((bz - az) * t + (bx - ax) * quer) / d, y = floorAt(x, z);
      if (fest.some((b) => inRect(b, x, z, -0.1) && y < heightAt(x, z) + b.top)) fehler.add(`${name}: Bauwerk bei ${x.toFixed(1)}, ${z.toFixed(1)}`);
      if (quer === 0 && Math.abs(y - vorher) > 0.5) fehler.add(`${name}: Kante bei ${x.toFixed(1)}, ${z.toFixed(1)}`);
      vorher = y;
    }
  }
  assert.deepEqual([...fehler].slice(0, 5), []);
});

test('Wer die Bahn verpasst hat, wartet oben, bis sie wieder da ist, und fährt dann mit', () => {
  const w = new Welt(), p = wer(w, 'Josefine Grat'), offer = Object.values(life.districts).flatMap((d) => d.offers ?? []).find((o) => o.id === A('reissverschlussbahn:ausflug'))!;
  const stand = (offer.room as readonly Stand[])[0]!;
  Object.assign(p, { x: stand.at[0], z: stand.at[1], y: floorAt(...stand.at), alpha: 1, visible: true, lift: 0 });
  // Der Wagen steht im Tal und fährt um 15.8 ohne sie herauf.
  w.hour = 15.6;
  const a = { world: w, over: () => false, *stay() { yield; }, *line() { yield; } } as unknown as Acting, ablauf = offer.script!(p, a, stand);
  let gefahren = false;
  while (w.hour < 19.2 && !ablauf.next().done) {
    if (haelt(w.hour) !== 'berg' && w.hour < 17.6) assert.ok(Math.hypot(p.x - stand.at[0], p.z - stand.at[1]) < 0.1, `steht um ${w.hour.toFixed(2)} bei ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
    if (haelt(w.hour) === null && w.hour > 17.6) gefahren = weg(p, imWagen(w.hour, { abteil: 1, at: [0, STEIG, 0], ry: 0 })) < 1.6;
    w.hour += 0.005;
    w.time += 0.1;
  }
  assert.ok(gefahren, 'kam nicht mehr mit');
});

test('Um 17 Uhr ruft Siebeck die Vorhersage aus, abends ist Feierabend, nachts schlafen alle', { timeout: 7000 }, () => {
  const w = welt(15), ruft: number[] = [];
  let strich = 0;
  lauf(w, 7.8, () => {
    const s = wer(w, 'Wetterwartin Siebeck');
    if (s.note.startsWith('ruft ins Tal')) ruft.push(w.hour);
    if (/macht (links|rechts) einen Strich/.test(s.note)) strich++;
    if (haelt(w.hour) === null) assert.ok(imTakt(w, 'Bergbahner Haken') < 0.12);
  });
  assert.ok(ruft.length > 20 && ruft[0]! >= 17 && ruft[0]! < 17.3);
  assert.ok(strich > 200);
  for (const n of names) assert.ok(wer(w, n).inside && !wer(w, n).awake, `${n}: ${wer(w, n).note}`);
});

test('Zeitsprung mitten in die Fahrt: Haken und Fahrgäste sitzen schon im Wagen und steigen am Bahnsteig aus', { timeout: 7000 }, () => {
  for (const [hour, gast] of [[9.6, 'Anton Grat'], [11.7, 'Lotte Firn'], [14.6, 'Josefine Grat']] as const) {
    const w = welt(3);
    w.hour = hour;
    lauf(w, 0.35);
    assert.ok(imTakt(w, 'Bergbahner Haken') < 0.12, `${hour}: Haken`);
    assert.ok(SITZE.some((s) => { const q = imWagen(w.hour, { abteil: 1, at: s.at, ry: 0 }); return Math.hypot(wer(w, gast).x - q.x, wer(w, gast).z - q.z) < 0.12; }), `${hour}: ${gast}`);
    while (haelt(w.hour) === null) w.step(1 / 30);
    lauf(w, 0.15);
    for (const n of ['Bergbahner Haken', gast]) assert.ok(Math.abs(wer(w, n).y - floorAt(wer(w, n).x, wer(w, n).z)) < 0.1, `${hour}: ${n} steht auf dem Bahnsteig`);
  }
});

test('Sturm hält weder Bahn noch Schicht auf, das Sieb bleibt aber ungekurbelt', { timeout: 7000 }, () => {
  const w = welt(7.2, 'sturm');
  lauf(w, 1.9, () => assert.ok(!kurbelt(w)));
  assert.ok(imTakt(w, 'Bergbahner Haken') < 0.12);
  assert.ok(wer(w, 'Wetterwartin Siebeck').inside && !wer(w, 'Kipper Lorenz').inside);
});

test('Fällt nachts der Strom aus, klopft Löffler auf den Sicherungskasten und schläft weiter', { timeout: 7000 }, () => {
  const w = welt(1), q = quarterOf('gipsgebirge'), p = wer(w, 'Kranführer Löffler');
  w.power.blackout();
  // Die Regionen fallen nacheinander aus, die letzte nach gut vier Sekunden.
  lauf(w, 0.2);
  assert.ok(w.power.failed[q]);
  for (let i = 0; i < 30 * 27.5 * 4 && w.power.failed[q]; i++) w.step(1 / 30);
  assert.ok(!w.power.failed[q]);
  lauf(w, 2.5);
  assert.ok(p.inside && !p.awake, `${w.hour.toFixed(2)}: ${p.note}, ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
});
