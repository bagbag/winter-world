import assert from 'node:assert/strict';
import { test } from 'node:test';
import { receivers } from '../src/sim/parcels.ts';
import { read, restore, snapshot } from '../src/sim/save.ts';
import { MOMENTE, Takt, type MomentName } from '../src/sim/takt.ts';
import { DAY_SECONDS, World } from '../src/sim/world.ts';

const NAMEN = Object.keys(MOMENTE) as MomentName[];
type Blick = readonly [cam: readonly [number, number, number], ziel: readonly [number, number]];
const TISCH: Blick = [[0, 185, 340], [0, -40]], MARKT: Blick = [[-12, 30, 45], [-12, 5]], MEER: Blick = [[20, 60, 260], [30, 170]];
/** Nur Uhr, Wetter, Strom und Ereignisse: Stunden Echtzeit passen so in Sekunden. Was sonst die Leute tun, geschieht hier nach der Uhr. */
const DT = 0.1;
function lauf(w: World, stunden: number, [cam, ziel]: Blick): { t: number; n: MomentName }[] {
  const out: { t: number; n: MomentName }[] = [], beginn = w.time;
  w.on((k, i) => {
    if (k === 'moment') out.push({ t: w.time - beginn, n: NAMEN[i]! });
  });
  let zug = 0, dunkel = 0;
  for (let i = 0; i < (stunden * 3600) / DT; i++) {
    w.time += DT;
    w.hour += (DT * 24) / DAY_SECONDS;
    if (w.hour >= 24) {
      w.hour -= 24;
      w.day++;
    }
    w.viewer.look({ x: cam[0], y: cam[1], z: cam[2] }, { x: ziel[0], z: ziel[1] }, true);
    // Marktmusik wie in market.ts, der Fuchs wie in people.ts
    const h = w.hour, laut = w.weather.kind !== 'sturm';
    w.market.music = laut && ((h > 11.2 && h < 12.6) || (h > 15.2 && h < 16.7)) ? 'bläser' : laut && h > 18.9 && h < 21 ? 'chor' : '';
    w.people.fox.visible = h > 22.6 && h < 23.8;
    w.weather.step(DT);
    w.power.step(DT);
    w.events.step(DT);
    // Umzug und Reparatur enden nach der Uhr.
    zug = w.events.procession ? zug + DT : 0;
    if (zug > 120) w.events.procession = false;
    dunkel = w.power.failed.some(Boolean) ? dunkel + DT : 0;
    if (dunkel > 80) w.power.failed.fill(false);
  }
  return out;
}
const welt = (hour: number, pakete = 0): World => {
  const w = new World();
  w.hour = hour;
  w.parcels.restore(receivers.slice(0, pakete).map((h) => h.id));
  w.events.takt = new Takt(w);
  return w;
};

for (const [name, blick] of Object.entries({ TISCH, MARKT, MEER }))
  test(`Etwa alle drei Minuten geschieht etwas, und selten zweimal dasselbe (Blick: ${name})`, () => {
    for (const hour of [1, 7, 12, 15.2, 18, 22]) {
      const l = lauf(welt(hour, 20), 3, blick), was = `${name} ab ${hour} Uhr`;
      assert.ok(l[0]!.t >= 60 && l[0]!.t <= 180, `${was}: das erste nach ${l[0]!.t.toFixed(0)} s`);
      const lücken = l.slice(1).map((m, i) => m.t - l[i]!.t);
      // Ein Schneesturm hält den Takt gut 80 s an, ist aber selbst sehenswert.
      assert.ok(Math.max(...lücken) <= 430, `${was}: ${Math.max(...lücken).toFixed(0)} s ohne etwas`);
      assert.ok(lücken.filter((s) => s > 330).length <= lücken.length * 0.05, `${was}: zu oft länger als 330 s`);
      assert.ok(Math.min(...lücken) >= 140, `${was}: nach ${Math.min(...lücken).toFixed(0)} s schon das Nächste`);
      const mittel = lücken.reduce((a, b) => a + b) / lücken.length;
      assert.ok(mittel >= 150 && mittel <= 230, `${was}: im Mittel ${mittel.toFixed(0)} s`);
      for (const [i, m] of l.entries()) {
        const vorher = l.slice(0, i).findLast((q) => q.n === m.n);
        assert.ok(!vorher || m.t - vorher.t >= ('katze' in MOMENTE[m.n] ? 540 : 900), `${was}: ${m.n} schon nach ${vorher && (m.t - vorher.t).toFixed(0)} s wieder`);
      }
      const katzen = [0, ...l.filter((m) => 'katze' in MOMENTE[m.n]).map((m) => m.t), 3 * 3600];
      for (let i = 1; i < katzen.length; i++) assert.ok(katzen[i]! - katzen[i - 1]! <= 900, `${was}: ${((katzen[i]! - katzen[i - 1]!) / 60).toFixed(0)} min ohne Katze`);
    }
  });

test('Zuerst kommt die Katze hintenherum, wenn die Kamera die Berge zeigt', () => {
  const [a] = lauf(welt(12), 0.05, TISCH), [b] = lauf(welt(12), 0.05, MARKT);
  assert.equal(a!.n, 'hintenherum');
  assert.ok(a!.t <= 91, `nach ${a!.t} s`);
  assert.notEqual(b?.n, a!.n);
});

test('Ohne Zuschauer zählt er nicht, und ohne `auto` geschieht nichts', () => {
  const w = welt(12);
  for (let i = 0; i < 6000; i++) {
    w.time += DT;
    w.events.step(DT);
  }
  assert.equal(w.events.takt!.zuletzt.size, 0);
  const film = welt(20);
  film.events.auto = false;
  assert.deepEqual(lauf(film, 0.5, TISCH), []);
});

test('Was schon zu sehen war, weiß er nach dem Laden noch; Unsinn schadet nicht', () => {
  const w = welt(20);
  w.time = 5000;
  w.events.takt!.zuletzt.set('hintenherum', 4400);
  const s = read(JSON.parse(JSON.stringify(snapshot(w))))!, neu = new World();
  restore(neu, s);
  const takt = new Takt(neu);
  takt.load(s.takt, 100);
  assert.deepEqual(takt.save(), { hintenherum: 700 });
  for (const quatsch of [undefined, null, 7, 'x', [], { hintenherum: 'gestern', drache: 3, nebel: -4 }]) {
    const t = new Takt(neu);
    t.load(quatsch, 0);
    assert.deepEqual(t.save(), {});
  }
});

test('Tapp kommt etwa alle halbe Stunde, der Spaziergang etwa stündlich und nie in den ersten zehn Minuten, auch über Nächte hinweg', () => {
  const alle: Record<'tapp' | 'tischgang', number[]> = { tapp: [], tischgang: [] };
  for (const hour of [7, 13, 20]) {
    const l = lauf(welt(hour), 5, TISCH);
    for (const n of ['tapp', 'tischgang'] as const) {
      const t = l.filter((m) => m.n === n).map((m) => m.t);
      assert.ok(t[0]! > (n === 'tapp' ? 400 : 600), `${n} schon nach ${t[0]} s`);
      alle[n].push(...t.slice(1).map((v, i) => v - t[i]!));
    }
  }
  for (const [n, min, max] of [['tapp', 1200, 1900], ['tischgang', 2700, 3700]] as const) {
    assert.ok(Math.min(...alle[n]) >= min, `${n}: ${Math.min(...alle[n])}`);
    const mittel = alle[n].reduce((a, b) => a + b) / alle[n].length;
    assert.ok(mittel <= max, `${n}: im Mittel ${mittel}`);
  }
});

test('Selbst Gestartetes verschiebt den Zufall nicht und zählt nicht mit', () => {
  const w = welt(9), eigene: MomentName[] = [];
  lauf(w, 0.15, TISCH);
  const vorher = w.events.takt!.save();
  w.events.auftritt = null;
  assert.ok(w.events.zeigt('tischgang'));
  w.events.takt!.selbstGestartet(MOMENTE.tischgang.läuft);
  w.on((k, i) => { if (k === 'moment') eigene.push(NAMEN[i]!); });
  lauf(w, 0.01, TISCH);
  assert.deepEqual(eigene, []);
  assert.equal(w.events.takt!.save().tischgang, vorher.tischgang);
});
