import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose, type Path } from '../src/core/path.ts';
import { ausgespart, roehren } from '../src/view/table/roehren.ts';
import { GRID, SIDING_S, SIDING_W, heightAt, railFront, railMain, railTown, sidingOffset } from '../src/world/layout.ts';
import { regionAt, ring } from '../src/world/table/index.ts';

/** Höhe des gezeichneten Geländes: zwei Dreiecke je Masche, geteilt wie im Netz (`patch` in view/terrain.ts). `heightAt` rundet dazwischen anders. */
function gezeichnet(x: number, z: number): number {
  const fx = x / GRID, fz = z / GRID, a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, ecke = (i: number, k: number): number => heightAt((a + i) * GRID, (b + k) * GRID);
  const [h00, h10, h01, h11] = [ecke(0, 0), ecke(1, 0), ecke(0, 1), ecke(1, 1)];
  return u + v <= 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
}
/** Lichtraum: halbe Breite des Wagens mit etwas Luft, vom Schotter bis über den Schornstein */
const BREIT = 1.2, UNTEN = 0.35, OBEN = 3.5;
type Schnitt = (x: number, y: number, z: number) => boolean;
function stoesse(p: Path, von: number, bis: number, offen: Schnitt, quer: (s: number) => number = () => 0): string[] {
  const o = pose(), out: string[] = [];
  for (let s = von; s <= bis; s += 0.1) {
    p.at(s, o, quer(s));
    for (let q = -BREIT; q <= BREIT + 1e-6; q += 0.2) {
      const x = o.x - o.dz * q, z = o.z + o.dx * q, h = gezeichnet(x, z);
      if (h > o.y + UNTEN && h < o.y + OBEN && !offen(x, h, z)) { out.push(`${x.toFixed(1)}/${z.toFixed(1)} Fels ${(h - o.y).toFixed(1)} über dem Gleis`); break; }
    }
  }
  return out;
}

test('Kein Fels steht im Lichtraum der Züge', () => {
  const gleise: [string, Path, number, number, ((s: number) => number)?][] = [['Stadtgleis', railMain, 0, railMain.len], ['Lokalgleis', railTown, 0, railTown.len], ['Ring', ring, 0, ring.len], ...[SIDING_W, SIDING_S].map((d): [string, Path, number, number, (s: number) => number] => ['Ausweichgleis', railFront, d.from, d.to, (s) => sidingOffset(d, s)])];
  for (const [name, p, von, bis, quer] of gleise) assert.deepEqual(stoesse(p, von, bis, ausgespart, quer).slice(0, 4), [], name);
});

test('Ohne den Schnitt schlägt die Prüfung an jedem Tunnelmund an', () => {
  for (const r of roehren.filter((q) => q.unten)) for (const s of [r.von, r.bis]) assert.ok(stoesse(r.path, s - 2, s + 2, () => false).length > 0, `${r.art} bei ${s.toFixed(0)}`);
});

test('Wo ein Gleis unter dem Berg liegt, steht eine Röhre, und nirgends ragt sie heraus', () => {
  const o = pose();
  for (const p of [railMain, ring]) for (let s = 0; s < p.len; s += 0.5) {
    p.at(s, o);
    const drin = roehren.some((r) => r.path === p && s > r.von - 1 && s < r.bis + 1);
    if (heightAt(o.x, o.z) > o.y + 0.5) assert.ok(drin, `${regionAt(o.x, o.z)}: ${o.x.toFixed(1)}/${o.z.toFixed(1)} ohne Röhre`);
  }
  for (const r of roehren.filter((q) => q.unten)) for (let s = r.von + 1; s < r.bis - 1; s += 0.25) for (const q of [-2, -1, 0, 1, 2]) {
    r.path.at(s, o);
    const h = gezeichnet(o.x - o.dz * q, o.z + o.dx * q) - o.y;
    assert.ok(h > 4.2, `${r.art}: nur ${h.toFixed(1)} Fels bei ${o.x.toFixed(1)}/${o.z.toFixed(1)}`);
  }
});

test('Auch nichts Gebautes ragt in den Lichtraum der Züge', async () => {
  // Schilder brauchen beim Laden eine Leinwand; gezeichnet wird hier nichts.
  const canvas = { width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }) };
  Object.assign(globalThis, { document: { createElement: () => canvas } });
  const [{ Signs }, { Geo }, { buildTunnels }, { stollen }, { HOF }] = await Promise.all([import('../src/view/signs.ts'), import('../src/view/geo.ts'), import('../src/view/table/tunnel.ts'), import('../src/regions/gipsgebirge/salzstollen/stollen.ts'), import('../src/regions/gipsgebirge/salzstollen/masse.ts')]);
  const g = new Geo(), o = pose();
  buildTunnels(g, new Signs());
  g.at(...HOF, 0, () => { stollen.base(g); for (const p of stollen.parts ?? []) if (p.name === 'wand') g.at(...p.at, 0, () => p.draw(g)); });
  const p = g.build().toNonIndexed().getAttribute('position');
  // Züge reichen gemessen höchstens 0,96 zur Seite, in Kurven eingerechnet, und 2,9 hoch.
  const SEITE = 0.96, HOCH = 3;
  let geprueft = 0;
  for (let i = 0; i < p.count; i += 3) for (let a = 0; a <= 4; a++) for (let b = 0; a + b <= 4; b++) {
    const at = (k: 'getX' | 'getY' | 'getZ'): number => (p[k](i) * (4 - a - b) + p[k](i + 1) * a + p[k](i + 2) * b) / 4, [x, y, z] = [at('getX'), at('getY'), at('getZ')];
    for (const r of roehren) {
      if (r.mund.every((m) => Math.hypot(x - m.x, z - m.z) > r.bis - r.von + 2)) continue;
      const n = r.path.nearest(x, z);
      if (n.s < r.von || n.s > r.bis) continue;
      r.path.at(n.s, o);
      geprueft++;
      const q = Math.hypot(x - o.x, z - o.z);
      assert.ok(q > SEITE || y < o.y + UNTEN || y > o.y + HOCH, `${r.art}: Gebautes bei ${x.toFixed(1)}/${y.toFixed(1)}/${z.toFixed(1)}, ${q.toFixed(2)} neben dem Gleis`);
    }
  }
  assert.ok(geprueft > 1000);
});

test('Kein Zug leuchtet durch den Berg nach außen, und an den Portalen springt kein Licht', async () => {
  const canvas = { width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }) };
  Object.assign(globalThis, { document: { createElement: () => canvas } });
  const [{ Rolling }, { World }, { network }] = await Promise.all([import('../src/view/rolling/fleet.ts'), import('../src/sim/world.ts'), import('../src/regions/network.ts')]);
  const w = new World(network.lines[0]!.trains), rolling = new Rolling(w), o = pose(), autos = w.traffic.cars;
  autos.length = 0;
  let geprueft = 0, hell = 0;
  for (const r of roehren) for (const n of r.art === 'stadt' ? [0, 1, 2] : [0, 1]) {
    let vorher: number | null = null;
    for (let s = r.von - 16; s < r.bis + 50; s += 0.25) {
      if (r.art === 'stadt') w.rail.trains.forEach((t, i) => Object.assign(t, i === n ? { edge: 'lake', prev: 'front', s } : { edge: 'front', prev: 'lake', s: 60 + i * 60 }));
      else w.ring.line.vehicles.forEach((v, i) => (v.s = i === n ? s - v.len / 2 : 700 + i * 60));
      rolling.update(w, 1 / 30);
      let summe = 0;
      for (const l of rolling.lamps) {
        if (r.mund.every((m) => Math.hypot(m.x - l.x, m.z - l.z) > r.bis - r.von + 70)) continue;
        summe += l.power * l.r ** 2;
        hell++;
        for (let a = 0; a < 16; a++) for (const k of [0.3, 0.6, 0.95]) {
          const q = r.path.nearest(l.x + Math.cos(a * Math.PI / 8) * l.r * k, l.z + Math.sin(a * Math.PI / 8) * l.r * k);
          if (q.d > 2) continue;
          geprueft++;
          assert.ok(q.s < r.von + 0.5 || q.s > r.bis - 0.5, `${r.art}: Spitze bei ${s.toFixed(1)}, Licht im Berg bei ${q.s.toFixed(1)}`);
        }
      }
      r.path.at(s, o);
      assert.ok(vorher === null || Math.abs(summe - vorher) < 7, `${r.art}: Licht springt bei ${s.toFixed(1)} um ${(summe - vorher!).toFixed(1)}`);
      vorher = summe;
    }
  }
  assert.ok(geprueft > 5000 && hell > 500, `${geprueft} ${hell}`);
});
