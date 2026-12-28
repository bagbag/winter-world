// Rechenzeit: 28 s, simuliert ganze Abende
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { snapshot, read, restore } from '../src/sim/save.ts';
import { receivers, type Parcel } from '../src/sim/parcels.ts';
import { KAMINE, LADUNG, LANDUNG, hatKamin, hirsch, lage, plane } from '../src/sim/weihnachtsmann.ts';
import { STEP, World } from '../src/sim/world.ts';
import { citySolids, type TreeSpot } from '../src/view/camera/solids.ts';
import type { Solid } from '../src/view/camera/sight.ts';
import { Geo } from '../src/view/geo.ts';
import { drawHouse } from '../src/view/houses/index.ts';
import { lookOf } from '../src/view/houses/look.ts';
import type { Sinks } from '../src/view/houses/pen.ts';
import { townSite } from '../src/view/houses/site.ts';
import { TOWN } from '../src/view/houses/town.ts';
import { clockwork } from '../src/view/houses/uhrenladen.ts';
import { plantTrees } from '../src/view/nature.ts';
import { heightAt, houses } from '../src/world/layout.ts';

const trees: readonly TreeSpot[] = plantTrees(), solids = citySolids(trees);
/** Oberkante des Festen über einer Stelle */
function oben(x: number, z: number, list: readonly Solid[]): number {
  let y = heightAt(x, z);
  for (const s of list) {
    const dx = x - s.x, dz = z - s.z;
    if (s.kind === 'kegel') {
      const d = Math.hypot(dx, dz);
      if (d < s.r0) y = Math.max(y, s.y0 + (s.y1 - s.y0) * Math.min(1, (s.r0 - d) / Math.max(0.01, s.r0 - s.r1)));
      continue;
    }
    const c = Math.cos(s.ry), n = Math.sin(s.ry), lx = Math.abs(dx * c - dz * n), lz = Math.abs(dx * n + dz * c);
    if (lx < s.w / 2 && lz < s.d / 2) y = Math.max(y, s.kind === 'dach' ? s.y1 - ((s.y1 - s.y0) * lz) / (s.d / 2) : s.y1);
  }
  return y;
}
const päckchen = (key: string, slot = 0): Parcel => ({ house: houses.find((h) => h.key === key)!.id, slot }) as Parcel;

test('Die Schornsteine stehen, wo die Häuser sie bauen', () => {
  const site = townSite(trees);
  for (const h of receivers) {
    if (!hatKamin(h.id)) continue;
    const o: Sinks = { form: new Geo(), trim: new Geo(), near: new Geo(), wins: [], smokes: [], leaves: [], boards: [], clockwork: clockwork() };
    drawHouse(h, site, o, TOWN[h.id]);
    assert.notEqual({ ...lookOf(h, site), ...TOWN[h.id] }.chimney, 'putz', `${h.key}: Der Schornstein hat ein Dächlein`);
    const k = KAMINE[h.key]!, s = o.smokes[0]!;
    assert.ok(Math.hypot(k[0] - s.x, k[1] + 0.2 - s.y, k[2] - s.z) < 0.03, `${h.key}: ${s.x.toFixed(2)}, ${(s.y - 0.2).toFixed(2)}, ${s.z.toFixed(2)}`);
  }
});

test('Schlitten und Hirsche streifen nichts, und nichts springt', () => {
  const keys = Object.keys(KAMINE), schlecht = new Set<string>();
  for (let n = 0; n < 45; n++) {
    const f = plane(n ? [0, 7, 19, 26, 33].map((d, i) => päckchen(keys[(n + d * (1 + (n % 3))) % keys.length]!, i)).filter((p, i, l) => l.findIndex((q) => q.house === p.house) === i) : []);
    let alt = lage(f, 9);
    for (let t = 9; t < f.dauer - 9; t += 0.1) {
      const l = lage(f, t), s = Math.sin(l.kurs), c = Math.cos(l.kurs), nah = solids.filter((q) => Math.hypot(q.x - l.x, q.z - l.z) < 9 + (q.kind === 'kegel' ? q.r0 : Math.hypot(q.w, q.d) / 2));
      const weit = Math.hypot(l.x - alt.x, l.y - alt.y, l.z - alt.z), dreh = Math.abs(Math.atan2(Math.sin(l.kurs - alt.kurs), Math.cos(l.kurs - alt.kurs)));
      if (weit > 1.6) schlecht.add(`Sprung ${weit.toFixed(1)} bei ${t.toFixed(1)}`);
      if (dreh > 0.27) schlecht.add(`Fahrt ${n}: dreht ${dreh.toFixed(2)} bei ${t.toFixed(1)} s, ${f.ladung.map((p) => houses[p.house]!.key)}`);
      alt = l;
      if (l.z > 80 || l.x > 56) schlecht.add(`Fahrt ${n}: verlässt die Stadt bei ${l.x.toFixed(0)}, ${l.z.toFixed(0)}`);
      for (const d of [-1.3, 0, 1.2, 2.4, 3.6, 4.9]) for (const q of [-0.6, 0.6]) {
        const x = l.x + s * d + c * q, z = l.z + c * d - s * q, y = oben(x, z, nah) - 0.35 * (l.x === LANDUNG.x && l.z === LANDUNG.z ? 1 : 0);
        if (y > l.y - Math.sin(l.neigung) * d) schlecht.add(`Fahrt ${n}: ${x.toFixed(0)}, ${z.toFixed(0)} auf ${l.y.toFixed(1)}, dort ${y.toFixed(1)}`);
      }
    }
    for (let t = 0; t < f.dauer; t += 0.1) for (let i = 0; i < 4; i++) {
      const a = hirsch(f, t, i), b = hirsch(f, t + 0.1, i);
      if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 2.2) schlecht.add(`Hirsch ${i} springt bei ${t.toFixed(1)} von ${f.dauer.toFixed(0)}`);
    }
  }
  assert.deepEqual([...schlecht].slice(0, 40), []);
});

/** Läuft bis zur Stunde `bis` und zählt Fahrten und Lieferungen. */
function abend(w: World, bis: (w: World) => boolean): { fahrten: number; gebracht: number; doppelt: string[] } {
  const r = { fahrten: 0, gebracht: 0, doppelt: [] as string[] };
  let vorher = w.events.t.schlitten!, da = new Map(w.parcels.list.map((p) => [p.id, p]));
  while (!bis(w)) {
    w.step(STEP);
    const t = w.events.t.schlitten!;
    if (vorher < 0 && t >= 0) r.fahrten++;
    vorher = t;
    const jetzt = new Map(w.parcels.list.map((p) => [p.id, p]));
    for (const [id, p] of da) if (!jetzt.has(id)) {
      if (p.state === 'schlitten') r.gebracht++;
      else if (p.state !== 'haustür') r.doppelt.push(`${id} verschwand aus ${p.state}`);
    }
    for (const p of w.parcels.list) if (p.state === 'schlitten' && w.weihnachtsmann.fahrt?.ladung.includes(p) !== true) r.doppelt.push(`${p.id} fliegt ohne ihn`);
    da = jetzt;
  }
  return r;
}

test('Er fliegt am Abend genau einmal, jedes Päckchen kommt genau einmal an', () => {
  const w = new World();
  w.hour = 17.8;
  let ladung = 0;
  const r = abend(w, (q) => {
    ladung = Math.max(ladung, q.weihnachtsmann.fahrt?.ladung.length ?? 0);
    return q.hour > 23.9;
  });
  assert.equal(r.fahrten, 1);
  assert.ok(ladung >= 3 && ladung <= LADUNG, `${ladung} Päckchen`);
  assert.equal(r.gebracht, ladung);
  assert.deepEqual(r.doppelt, []);
  assert.ok(w.parcels.delivered.size >= ladung);
});

test('Auch am Ende einer Runde ist der Sack nicht leer, und was er vorausbringt, zählt für die nächste', () => {
  const w = new World();
  w.hour = 12;
  for (const h of receivers) w.parcels.delivered.add(h.id);
  w.parcels.wishes = [];
  w.parcels.list = [];
  let voraus: number[] = [];
  abend(w, (q) => {
    voraus = q.weihnachtsmann.fahrt?.ladung.map((p) => p.house) ?? voraus;
    return q.hour > 23.5;
  });
  assert.ok(voraus.length > 0, 'kein Päckchen');
  assert.ok(w.parcels.complete);
  w.hour = 4.99;
  for (let i = 0; i < 30; i++) w.step(STEP);
  assert.deepEqual([...w.parcels.delivered].sort(), voraus.sort());
  assert.ok(!w.parcels.wishes.some((id) => voraus.includes(id)));
});

test('Der rote Knopf wirkt auch spät, zweimal zugleich fliegt er nicht, und in Filmwelten bleibt er zu Hause', () => {
  const w = new World();
  w.hour = 23.4;
  w.events.auto = false;
  assert.ok(w.events.trigger('schlitten'));
  assert.equal(w.events.trigger('schlitten'), false);
  const n = w.weihnachtsmann.fahrt!.ladung.length;
  assert.ok(n > 0);
  const r = abend(w, (q) => q.events.t.schlitten! < 0);
  assert.equal(r.gebracht, n);
  assert.equal(w.parcels.count('schlitten') + w.parcels.count('beiseite'), 0);
  const film = new World();
  film.events.auto = false;
  film.hour = 17.9;
  assert.equal(abend(film, (q) => q.hour > 19).fahrten, 0);
});

test('Ein Kind behält sein Geschenk bei der Post, und ein geladener Stand hat wieder Päckchen bereit', () => {
  const w = new World();
  const p = w.parcels.wish('teddy', 0.1, 0)!;
  Object.assign(p, { state: 'band', belt: 30 });
  assert.ok(!w.parcels.abholen().includes(p));
  const neu = new World();
  restore(neu, read(JSON.parse(JSON.stringify(snapshot(w))))!);
  assert.equal(neu.parcels.count('beiseite'), 3);
  const häuser = neu.parcels.list.map((q) => q.house);
  assert.ok(!neu.parcels.wishes.some((id) => häuser.includes(id)));
});

test('Kommt ein Päckchen der nächsten Runde vor dem jetzigen, leuchtet der Baum trotzdem gleich, und beide zählen', () => {
  const { parcels: q } = new World(), p = q.list.find((o) => o.state === 'beiseite')!, altes = { ...p, id: -1, state: 'halle' as const };
  q.list.push(altes);
  p.round++;
  q.gebracht(p);
  assert.ok(q.delivered.has(p.house));
  assert.equal(altes.round, p.round + 1);
  q.newRound();
  assert.ok(!q.delivered.has(p.house) && q.list.includes(altes));
});
