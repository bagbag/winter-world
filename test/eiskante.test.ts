import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filmDauer, imFilm, FAEHRE, filmfahrt } from '../src/regions/harzmeer/fahrplan.ts';
import { FLOTTE } from '../src/regions/harzmeer/flotte.ts';
import { wal } from '../src/regions/harzmeer/wal.ts';
import { BECKEN, SCHOLLEN, amBerg } from '../src/regions/harzmeer/eiskante/masse.ts';
import { MUTLOS, SPRITZER, PINGUINE, losgesprungen, SPRUNG, TAKT, UMLAUF, ZAHL, pinguine, reihum, schläft, spritzer, type Lage } from '../src/regions/harzmeer/eiskante/schlange.ts';
import { SPRITZT } from '../src/regions/harzmeer/eiskante/eisberg.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { fassAn, griff } from '../src/sim/griffe.ts';
import { FLOSS } from '../src/sim/feuerwerk.ts';
import { World } from '../src/sim/world.ts';
import { heightAt } from '../src/world/layout.ts';
import { SEA } from '../src/world/table/shapes.ts';

const HZ = 60, abstand = (a: Lage, b: Lage): number => Math.hypot(...a.at.map((v, k) => v - b.at[k]!));
/** Lässt nur die Uhr laufen; an der übrigen Welt hängt hier nichts. */
const lauf = (w: World, sek: number, je: (alle: readonly Lage[]) => void): void => {
  for (let i = 0; i < sek * HZ; i++) {
    w.time += 1 / HZ;
    w.hour = (w.hour + (w.dayRate * 24) / 660 / HZ) % 24;
    assert.ok(spritzer(w, SPRITZT).length <= SPRITZER, 'mehr Spritzer als Kronen');
    je(pinguine(w, griff(w, PINGUINE).tipps));
  }
};
const tipp = (w: World): string => fassAn(w, PINGUINE, { x: 0, y: 0, z: 0 }, griffe.get(PINGUINE)!);
/** Meldet Sprünge im Bild und Zusammenstöße: Niemand steckt im anderen, niemand bewegt sich schneller als ein Köpfer, niemand dreht sich in einem Bild herum. */
const stetig = (): ((alle: readonly Lage[]) => void) => {
  let vor: readonly Lage[] | null = null;
  return (alle) => {
    alle.forEach((p, i) => {
      for (let j = i + 1; j < ZAHL; j++) if (p.da && alle[j]!.da) assert.ok(abstand(p, alle[j]!) > 0.95, `Nr. ${i} und ${j} stecken ineinander`);
      const v = vor?.[i];
      if (!v || !p.da || !v.da) return;
      assert.ok(abstand(p, v) < 0.45, `Nr. ${i} springt um ${abstand(p, v).toFixed(2)}`);
      assert.ok(Math.abs(Math.sin((p.ry - v.ry) / 2)) < 0.12, `Nr. ${i} dreht sich ruckartig: ${v.ry.toFixed(2)} nach ${p.ry.toFixed(2)}`);
    });
    vor = alle;
  };
};

test('Schollen und Eisberg liegen frei: kein Boot, kein Wal, kein Feuerwerksfloß, kein Sand, nichts ragt über die Tischkante', () => {
  const w = new World(), fahrer: { was: string; x: number; z: number; r: number }[] = [{ was: 'Feuerwerksfloß', ...FLOSS, r: 6 }];
  for (let h = 0; h < 24; h += 0.01) {
    FLOTTE.forEach(({ linie, lang }, i) => fahrer.push({ was: `Boot ${i + 1} um ${h.toFixed(1)}`, ...linie.stand(h), r: lang / 2 }));
    const tief = wal(h);
    if (tief) fahrer.push({ was: 'Wal', ...tief, r: 7 });
  }
  for (const was of ['hin', 'zurück'] as const) {
    filmfahrt(w, was);
    assert.ok(imFilm(w));
    for (let t = 0; t < filmDauer(was); t += 0.5) (w.time += 0.5), fahrer.push({ was: `Filmfahrt ${was}`, ...FAEHRE.wo(w), r: 3 });
  }
  const eis = [...SCHOLLEN.map(({ x, z, r }) => ({ x, z, r: r * 1.25 })), { x: BECKEN.at[0], z: BECKEN.at[1], r: BECKEN.r }];
  for (const [i, e] of eis.entries()) {
    for (const f of fahrer) assert.ok(Math.hypot(e.x - f.x, e.z - f.z) > e.r + f.r + 0.8, `Eis ${i} bei ${e.x}/${e.z} liegt im Weg: ${f.was}`);
    for (let a = 0; a < 6.28; a += 0.4) assert.ok(heightAt(e.x + Math.sin(a) * e.r, e.z + Math.cos(a) * e.r) < SEA.level - 0.5, `Eis ${i} bei ${e.x}/${e.z} liegt auf Grund`);
    assert.ok(e.z + e.r < 239, `Eis ${i} ragt über die Tischkante`);
    for (const [j, q] of eis.entries()) if (j > i) assert.ok(Math.hypot(e.x - q.x, e.z - q.z) > (e.r + q.r) * 0.9, `Eis ${i} und ${j} stoßen zusammen`);
  }
});
test('Die Schlange läuft rund: niemand springt im Bild, niemand steht im anderen, alle bleiben im Becken, und nur einer traut sich nie', () => {
  const nass = new Set<number>(), prüft = stetig();
  for (let l = 0; l <= UMLAUF; l += 1 / HZ) {
    const alle = Array.from({ length: ZAHL }, (_, i) => reihum(i, l));
    prüft(alle);
    alle.forEach((p, i) => {
      if (!p.da) nass.add(i);
      const [x, z] = amBerg(p.at[0], p.at[2]);
      assert.ok(Math.hypot(x - BECKEN.at[0], z - BECKEN.at[1]) < BECKEN.r, `Nr. ${i} verlässt das Becken`);
      for (let j = i + 1; j < ZAHL; j++) if (p.da && alle[j]!.da) assert.ok(abstand(p, alle[j]!) > 0.95, `Nr. ${i} und ${j} stehen ineinander bei ${l.toFixed(1)}`);
    });
  }
  assert.deepEqual([...nass].sort(), [0, 1, 2, 3, 4, 5].filter((i) => i !== MUTLOS));
  for (let i = 0; i < ZAHL; i++) assert.ok(abstand(reihum(i, 3), reihum(i, 3 + UMLAUF)) < 1e-6);
});
const taucht = (w: World): boolean => pinguine(w)[MUTLOS]!.at[2] > 4;
test('Ein Tipp hilft dem Letzten hinein und wieder heraus, zu jedem Zeitpunkt ohne Ruck und ohne Zusammenstoß', () => {
  for (let ab = 0; ab < UMLAUF; ab += 0.7) {
    const w = new World(), prüft = stetig();
    w.hour = 11;
    w.time = 100;
    lauf(w, ab, prüft);
    assert.match(tipp(w), /Platsch/);
    lauf(w, 1.6, prüft);
    assert.ok(taucht(w) && spritzer(w, 1).length >= 1);
    // Solange er badet, springt sonst niemand, und der Text behauptet es auch nicht.
    for (let i = 0; i < 3; i++) assert.match(tipp(w), /klatscht/), assert.equal(losgesprungen(w), 0);
    lauf(w, SPRUNG + 3, prüft);
    assert.ok(!taucht(w));
  }
});
test('Sind alle zurück, springen beim dritten Tipp die anderen, und niemand stößt mit einem anderen zusammen', () => {
  for (let ab = 0; ab < UMLAUF; ab += 0.7) {
    const w = new World(), prüft = stetig();
    w.hour = 11;
    w.time = 100;
    lauf(w, ab, prüft);
    tipp(w);
    lauf(w, 2, prüft);
    tipp(w);
    lauf(w, SPRUNG - 1.5, prüft);
    assert.match(tipp(w), /Alle auf einmal/);
    assert.ok(losgesprungen(w) >= 3);
    lauf(w, SPRUNG + 3, prüft);
  }
});
test('Nachts schlafen alle auf dem Trockenen in der Schlange, morgens geht es weiter, und Tippen weckt niemanden', () => {
  const w = new World();
  w.hour = 21.7;
  const prüft = stetig();
  lauf(w, UMLAUF + TAKT, prüft);
  assert.ok(schläft(w));
  assert.ok(pinguine(w).every((p) => p.da && p.frei && p.at[1] > 0));
  const vor = pinguine(w).map((p) => p.at.join());
  tipp(w), tipp(w), tipp(w);
  lauf(w, 9, prüft);
  assert.deepEqual(pinguine(w).map((p) => p.at.join()), vor);
  w.hour = 6.3;
  lauf(w, 20, prüft);
  assert.ok(!schläft(w));
});
test('Steht die Weltuhr, hängt niemand in der Luft, und zwei gleiche Läufe gleichen sich', () => {
  const zeig = (): string => { const w = new World(); w.hour = 12; w.dayRate = 0; const aus: unknown[] = []; lauf(w, 30, (a) => aus.push(a.map((p) => p.at))); return JSON.stringify(aus); };
  const a = zeig();
  assert.equal(a, zeig());
  assert.ok(new Set((JSON.parse(a) as number[][][]).map((p) => p[1]!.join())).size > 100);
});
