import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { fertigung, gibtHer } from '../src/regions/streichholzwald/saegewerk/fertigung.ts';
import { TAUCHTOPF } from '../src/regions/streichholzwald/saegewerk/tauchen.ts';

const morgen = (): World => {
  const w = new World();
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.hour = 8.2;
  return w;
};
/** Läuft bis zur Bedingung, höchstens `sek` Sekunden Weltzeit. */
const bis = (w: World, sek: number, wahr: () => boolean): boolean => {
  for (let i = 0; i < sek * 20 && !wahr(); i++) w.step(1 / 20);
  return wahr();
};
const daheim = (w: World): boolean => {
  const { schlitten: s, zieht } = fertigung(w);
  return !zieht && Math.hypot(s.x + 241.4, s.z - 12.6) < 0.2;
};

test('Taucherei: Jeden Morgen kommt ein Holz in die große Schachtel, der Schlitten steht wieder da, und eine Nase ist rot', () => {
  const w = morgen(), f = fertigung(w), phasen = new Set<string>();
  assert.ok(bis(w, 110, () => (phasen.add(f.phase), f.phase === 'ruht' && f.tag === w.day && daheim(w))), `hängt in ${f.phase}`);
  assert.deepEqual([...phasen], ['ruht', 'taucht', 'trocknet', 'lädt', 'fährt', 'schiebt']);
  assert.deepEqual(w.people.list.filter((p) => p.farbnase).map((p) => p.name), ['Lehrling Splint']);
});

test('Taucherei: Springt die Uhr mitten in die Fahrt, ist aufgeräumt, und am nächsten Morgen geht es weiter', () => {
  const w = morgen(), f = fertigung(w);
  assert.ok(bis(w, 90, () => f.phase === 'fährt'));
  w.hour = 22;
  assert.ok(bis(w, 40, () => f.phase === 'ruht' && daheim(w)), `hängt in ${f.phase}`);
  w.day += 1;
  w.hour = 8.2;
  assert.ok(bis(w, 60, () => f.phase === 'taucht'), 'kein zweiter Morgen');
});

test('Taucherei: Holt jemand ein Holz aus der Schachtel, kommt am selben Tag ein neues, abends nicht mehr', () => {
  for (const [stunde, neu] of [[12.8, true], [17.1, false]] as const) {
    const w = morgen(), f = fertigung(w);
    assert.ok(bis(w, 140, () => f.phase === 'ruht' && f.tag === w.day && daheim(w)), `hängt in ${f.phase}`);
    w.hour = stunde;
    assert.ok(!bis(w, 8, () => f.phase !== 'ruht'), 'taucht ohne Anlass');
    gibtHer(w);
    assert.equal(bis(w, 60, () => f.phase === 'taucht'), neu, `um ${stunde} Uhr`);
  }
});

test('Tauchtopf: Drei Tipps steigern sich, und der Nächste bekommt den Klecks', () => {
  const w = morgen(), sagt: string[] = [], ort = { x: 200, y: 5, z: 30 };
  const port = new SimPort(new Shown(w), { touch: () => {}, puff: () => {} }, { panel: ort, levers: Array.from({ length: 5 }, () => ort), view: { min: 3, max: 166 } });
  assert.ok(bis(w, 60, () => fertigung(w).phase === 'trocknet'));
  for (let i = 0; i < 3; i++) {
    const a = port.ask({ kind: 'berühren', thing: TAUCHTOPF });
    assert.ok(a.ok);
    sagt.push(a.text ?? '');
    for (let k = 0; k < 50; k++) w.step(1 / 20);
  }
  assert.equal(new Set(sagt).size, 3);
  assert.ok(w.people.list.filter((p) => p.farbnase && w.time >= p.farbnase.von && w.time < p.farbnase.bis).length >= 2);
});
