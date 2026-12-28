// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Answer } from '../src/contract.ts';
import { network } from '../src/regions/network.ts';
import { Shown } from '../src/shown.ts';
import type { Parcel } from '../src/sim/parcels.ts';
import { KAMINE, plane } from '../src/sim/weihnachtsmann.ts';
import { STEP, World } from '../src/sim/world.ts';
import type { Eye } from '../src/view/cabin/types.ts';
import { imSchlitten } from '../src/view/mittendrin/schlitten.ts';
import type { Bühne } from '../src/view/mittendrin/quelle.ts';
import { houses } from '../src/world/layout.ts';

const ink = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true });
Object.assign(globalThis, { window: new EventTarget(), innerWidth: 1280, innerHeight: 720, document: { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ink }) }, addEventListener: () => {} });
const { citySetting } = await import('../src/view/camera/city.ts');

/** Bis `ende` zutrifft, höchstens fünf Minuten; Rückgabe: vergangene Sekunden */
const bis = (w: World, ende: () => boolean): number => {
  const ab = w.time;
  while (!ende() && w.time - ab < 300) w.step(STEP);
  assert.ok(ende(), 'nach fünf Minuten noch nicht');
  return w.time - ab;
};
const daheim = (w: World) => () => !w.weihnachtsmann.fahrt;

test('Wer die Fahrt startet, erlebt auch tief in der Nacht und mehrmals nacheinander mindestens zwei Schornsteine', () => {
  const w = new World();
  w.hour = 23;
  const m = w.weihnachtsmann;
  for (let i = 0; i < 3; i++) {
    m.einsteigen();
    const { ladung } = m.fahrt!;
    assert.ok(ladung.length >= 2, `Fahrt ${i + 1}: ${ladung.length} Päckchen`);
    assert.equal(new Set(ladung.map((p) => p.house)).size, ladung.length);
    bis(w, daheim(w));
    assert.deepEqual([m.mann.alpha, m.wichtel.alpha], [1, 1], 'Zum Schluss stehen beide noch in der Halle');
    assert.ok(ladung.every((p) => !w.parcels.list.includes(p)), `Fahrt ${i + 1}: nicht alle angekommen`);
  }
});

test('Am Schornstein wartet das Päckchen auf den Tipp und fällt sonst von allein, und allein fliegt er weiter wie immer', () => {
  const w = new World(), m = w.weihnachtsmann;
  w.hour = 12;
  m.einsteigen();
  assert.equal(m.loslassen().ok, false, 'in der Halle');
  const erstes = m.fahrt!.ladung[0]!, zweites = m.fahrt!.ladung[1]!, weg = (p: Parcel) => () => !w.parcels.list.includes(p);
  bis(w, () => m.wartet === erstes);
  for (let i = 0; i < 60; i++) w.step(STEP);
  assert.equal(m.wartet, erstes, 'liegt nach zwei Sekunden noch da');
  assert.equal(m.loslassen().ok, true);
  assert.equal(m.loslassen().ok, false, 'zweimal geht nicht');
  assert.ok(bis(w, weg(erstes)) < 1.5);
  bis(w, () => m.wartet === zweites);
  const allein = bis(w, () => m.wartet !== zweites);
  assert.ok(allein > 5 && allein < 9, `${allein.toFixed(1)} s`);
  bis(w, daheim(w));
  for (let i = 0; i < 30; i++) w.step(STEP);
  assert.equal(m.mann.alpha, 1, 'auch am Tag steht er danach noch da');
  // Ohne Kind hält ihn nichts auf.
  w.events.trigger('schlitten');
  const { dauer } = m.fahrt!;
  while (m.fahrt) {
    assert.equal(m.wartet, null);
    w.step(STEP);
  }
  assert.ok(m.gast === false && dauer > 60);
});

const w = new World(network.lines[0]!.trains), { sight } = citySetting(new Shown(w)), m = w.weihnachtsmann;
const bühne = (o: Partial<Bühne>): Bühne => ({ calm: () => false, hoch: () => false, bitte: (): Answer => ({ ok: true, when: 'sofort' }), eile: () => {}, ...o }) as Bühne;
const dreh = (d: number) => Math.abs(d - Math.round(d / (Math.PI * 2)) * Math.PI * 2);

test('Von keinem Schornstein aus steckt das Auge irgendwo drin, und der Blick bleibt ruhig', () => {
  const alle = houses.filter((h) => KAMINE[h.key]).map((h) => h.id);
  for (const [hoch, calm] of [[false, false], [true, false], [false, true]] as const) for (let k = 0; k < alle.length; k += hoch || calm ? 12 : 4) {
    m.fahrt = plane([0, 1, 2, 3].map((i) => ({ house: alle[(k + i * (hoch ? 7 : 1)) % alle.length]!, slot: i }) as Parcel).filter((p, i, l) => l.findIndex((q) => q.house === p.house) === i));
    const sitz = imSchlitten(bühne({ hoch: () => hoch, calm: () => calm })), dt = 0.1;
    let alt: Eye | null = null;
    for (let t = 0.1; t < m.fahrt.dauer; t += dt) {
      w.events.t.schlitten = t;
      const o = { ...sitz(w, {} as Eye)! }, { art } = m.jetzt!, wo = `${art} ${t.toFixed(1)} ${hoch ? 'hochkant' : calm ? 'ruhig' : ''}: ${[o.x, o.y, o.z].map((v) => v.toFixed(1)).join(', ')}`;
      if (art !== 'halle' && art !== 'heim') assert.ok(!sight.crowded(o.x, o.y, o.z, 0.4), wo);
      // Gesprungen wird nur hinter dem Schleier.
      if (alt && Math.min(o.veil ?? 0, alt.veil ?? 0) < 0.6) {
        assert.ok(Math.hypot(o.x - alt.x, o.y - alt.y, o.z - alt.z) < 2.2, `Sprung, ${wo}`);
        assert.ok(dreh(o.heading - alt.heading) / dt < 0.95, `dreht zu schnell, ${wo}`);
      }
      alt = o;
    }
  }
  w.events.t.schlitten = -1;
  m.fahrt = null;
});

test('Kommt er gerade heim, läuft hinter dem Schleier die alte Fahrt zu Ende und eine neue beginnt', () => {
  let eilig = 0, an = 0;
  m.einsteigen();
  w.events.t.schlitten = m.fahrt!.dauer - 5;
  const sitz = imSchlitten(bühne({ eile: () => void eilig++, bitte: () => (an++, m.einsteigen(), { ok: true, when: 'sofort' }) }));
  assert.equal(sitz(w, {} as Eye)!.veil, 1);
  assert.deepEqual([eilig, an], [1, 0]);
  bis(w, daheim(w));
  assert.equal(sitz(w, {} as Eye)!.veil, 0);
  assert.equal(m.jetzt!.art, 'halle');
  // Unterwegs steigt man einfach zu.
  w.events.t.schlitten = 40;
  assert.ok(imSchlitten(bühne({}))(w, {} as Eye)!.y > 0);
  bis(w, daheim(w));
  assert.equal(sitz(w, {} as Eye), null, 'zu Ende');
});
