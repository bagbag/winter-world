// Rechenzeit: 25 s, simuliert ganze Tage
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { XZ } from '../src/core/path.ts';
import type { Bounds, Content } from '../src/regions/contract.ts';
import { RUNDE } from '../src/regions/wollweiden/schafweide/life.ts';
import { MITTE, TAGSÜBER } from '../src/regions/wollweiden/schafweide/masse.ts';
import { zählung } from '../src/regions/wollweiden/schafweide/zaehlen.ts';
import { rutsche } from '../src/regions/wollweiden/muehlen/mahlen.ts';
import { life } from '../src/regions/wollweiden/life.ts';
import { plan } from '../src/regions/wollweiden/plan.ts';
import { addLife } from '../src/sim/lives.ts';
import type { Person } from '../src/sim/people.ts';
import { World } from '../src/sim/world.ts';
import { addRegion, quarterOf } from '../src/world/compose.ts';
import { decks, doorNode, floorAt, heightAt, houses, inRect, poi, walk } from '../src/world/layout.ts';
import { distanceTo, ring } from '../src/world/table/index.ts';

if (!houses.some((h) => h.key.startsWith('wollweiden/'))) addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);

const parts: readonly (readonly [string, Content])[] = [['wollweiden', plan], ...Object.entries(plan.districts)];
const offers = Object.values(life.districts).flatMap((l) => l.offers ?? []);
const solid = parts.flatMap(([, c]) => c.blocks ?? []).filter((b) => b.solid);
const at = (name: string): XZ => { const n = walk[poi[name]!]!; return [n.x, n.z]; };
/** Alle 0,2 Einheiten ein Punkt */
const samples = (pts: readonly XZ[]): XZ[] => pts.slice(1).flatMap(([x, z], i) => {
  const [a, b] = pts[i]!, n = Math.max(1, Math.ceil(Math.hypot(x - a, z - b) / 0.2));
  return Array.from({ length: n + 1 }, (_, k): XZ => [a + ((x - a) * k) / n, b + ((z - b) * k) / n]);
});
const world = (hour: number): World => {
  const w = new World();
  w.hour = hour;
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  // Sobald die Region eingeschaltet ist, wohnen sie schon da.
  if (!w.people.list.some((p) => p.circle.region === 'wollweiden')) addLife(w.people, plan, life);
  return w;
};
const until = (w: World, day: number, hour: number, each: () => void): void => {
  for (let i = 0; w.day * 24 + w.hour < day * 24 + hour; i++) {
    w.step(1 / 30);
    if (i % 15 === 0) each();
  }
};
const who = (w: World, name: string): Person => w.people.list.find((p) => p.name === name)!;

test('Häuser und Wegpunkte liegen auf ihrem Grund, Wege führen um alles herum und nur bei (-232, 156) über den Ring', () => {
  const inside = (l: readonly Bounds[], x: number, z: number, pad: number) => l.some((b) => distanceTo(b, x, z) <= pad);
  for (const p of plan.plots) {
    const c = plan.districts[p.id]!;
    for (const h of c.houses ?? []) assert.ok([-1, 1].every((u) => [-1, 1].every((v) => {
      const a = (u * h.w) / 2, b = (v * h.d) / 2;
      return inside(p.ground, h.x + a * Math.cos(h.ry) + b * Math.sin(h.ry), h.z - a * Math.sin(h.ry) + b * Math.cos(h.ry), 0.3);
    })), h.key);
    for (const [name, [x, z]] of Object.entries(c.walk?.nodes ?? {})) assert.ok(inside(p.ground, x, z, 15), name);
    assert.ok((c.houses ?? []).length && (life.districts[p.id]!.people ?? []).length <= p.budget.people, p.id);
  }
  // Haustüren liegen im eigenen Bauwerk, deshalb zählt erst der Weg davor.
  for (const n of walk) if (Object.entries(poi).some(([k, i]) => i === n.id && k.startsWith('wollweiden'))) for (const l of n.links) {
    const own = [n, walk[l.to]!].flatMap((q) => (doorNode.includes(q.id) ? solid.filter((b) => inRect(b, q.x, q.z)) : []));
    for (const [x, z] of samples(l.pts)) {
      const b = solid.find((q) => !own.includes(q) && inRect(q, x, z));
      assert.ok(!b, `Weg bei ${x.toFixed(1)}, ${z.toFixed(1)} führt durch den Bau bei ${b?.x}, ${b?.z}`);
      if (Math.hypot(x + 232, z - 156) > 6) assert.ok(ring.nearest(x, z).d > 2, `Weg bei ${x.toFixed(1)}, ${z.toFixed(1)} liegt am Gleis`);
    }
  }
});

test('Zu jedem Platz kommt man frei hin, und Zwirn tritt auf kein Schaf', () => {
  for (const o of offers) {
    const [owner] = o.id.split(':') as [string], node = at(poi[`${owner}:${String(o.node)}`] !== undefined ? `${owner}:${String(o.node)}` : `wollweiden:${String(o.node)}`);
    if (typeof o.room !== 'number') for (const s of o.room) {
      const own = solid.filter((b) => inRect(b, ...s.at));
      for (const [x, z] of samples([node, ...(s.via ?? []), s.at])) assert.ok(!solid.some((b) => !own.includes(b) && inRect(b, x, z)), `${o.id} führt bei ${x.toFixed(1)}, ${z.toFixed(1)} durch einen Bau`);
    }
  }
  const way = samples([...RUNDE.map((h) => h.at), RUNDE[0]!.at]);
  TAGSÜBER.forEach(({ at: [x, z], haltung }, i) => {
    const near = Math.min(...way.map((q) => Math.hypot(q[0] - x - MITTE[0], q[1] - z - MITTE[1])));
    assert.ok(near > (haltung === 'gehen' ? 1.8 : 0.95), `Schaf ${i}: ${near.toFixed(2)}`);
  });
});

test('Der Tag hält, was er verspricht', () => {
  for (const start of [5.05, 22]) {
    const w = world(start), seen = new Map<string, Set<string>>(), done = { sack: 0, perlen: 0, oben: 0 };
    const day = start < 6 ? 1 : 2, own = w.people.list.filter((p) => p.circle.region === 'wollweiden');
    assert.equal(own.length, 9);
    const masche = who(w, 'Mutter Masche'), zwirn = who(w, 'Schäfer Zwirn'), wanda = who(w, 'Müllerin Wanda');
    // Unterwegs wird geplaudert, deshalb erst eine gute halbe Stunde nach der geplanten Ankunft.
    const promise: Record<number, readonly (readonly [Person, string, number])[]> = {
      9.5: [[masche, 'spinnerei:rad', 0], [zwirn, 'schafweide:hüten', 0], [wanda, 'muehlen:ratsch', 2.39]],
      11.9: [[masche, 'spinnerei:webstuhl', 0.72], [who(w, 'Packer Ballen'), 'spinnerei:rampe', 0.8], [wanda, 'muehlen:säcke', 0.44]],
      14: [[masche, 'spinnerei:strickbank', 0.24], [zwirn, 'schafweide:zählen', 0.26]],
      15: [[wanda, 'muehlen:stegbank', -5.43]],
      18: [[wanda, 'muehlen:ratsch', 2.39]],
      20: [[zwirn, 'spinnerei:zwirns-platz', 0.6], [masche, 'spinnerei:tellerwache', 0.6], [wanda, 'muehlen:wohnung', 3.38]],
    };
    const each = () => {
      done.sack = Math.max(done.sack, rutsche(w).sack);
      done.perlen = Math.max(done.perlen, zählung(w).perlen);
      done.oben = Math.max(done.oben, wanda.y - 1);
      for (const p of own) if (p.aim) seen.set(p.name, (seen.get(p.name) ?? new Set()).add(p.aim));
    };
    for (const [hour, list] of Object.entries(promise).sort(([a], [b]) => +a - +b)) {
      // Der zweite Durchgang endet am Nachmittag, das spart Rechenzeit.
      if (day === 2 && +hour > 15) break;
      until(w, day, +hour, each);
      for (const [p, id, high] of list) {
        assert.ok(w.people.visits.at(`wollweiden/${id}` as `${string}/${string}:${string}`).includes(p), `Start ${start}, ${hour} Uhr: ${p.name} ist nicht bei ${id}, sondern „${p.note}“`);
        const ground = id.startsWith('muehlen') ? 1 : id.startsWith('schaf') ? 0.5 : id.includes('strickbank') ? floorAt(p.x, p.z) : 0;
        assert.ok(Math.abs(p.y - ground - high) < 0.05, `${p.name} bei ${id}: Höhe ${p.y.toFixed(2)} statt ${(ground + high).toFixed(2)}`);
      }
    }
    assert.ok(done.sack === 1 && done.perlen === 9, JSON.stringify(done));
    if (day === 2) continue;
    assert.ok(done.oben > 3.3, JSON.stringify(done));
    until(w, day, 23.5, each);
    for (const p of own) assert.ok(p.inside && !p.awake, `Start ${start}: ${p.name} schläft nicht, sondern „${p.note}“`);
for (const p of own) assert.ok(seen.get(p.name)!.size > 1, `${p.name} war nur bei ${[...seen.get(p.name)!].join()}`);
  }
});

test('Bei Sturm geht es unter Dach weiter, und Packer Ballen macht wieder Licht', () => {
  const w = world(9.4), q = quarterOf('wollweiden'), nop = () => {};
  until(w, 1, 10.8, nop);
  w.weather.set('sturm', 1e9);
  until(w, 1, 11.4, nop);
  assert.equal(who(w, 'Mutter Masche').pose, 'werkelt', 'Sie webt im Haus');
  assert.equal(w.people.visits.at('wollweiden/schafweide:hüten').length, 0);
  w.weather.set('klar', 1e9);
  w.power.blackout();
  until(w, 1, 11.55, nop);
  assert.ok(w.power.failed[q]);
  until(w, 1, 13, nop);
  assert.ok(!w.power.failed[q]);
});
