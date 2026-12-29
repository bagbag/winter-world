// Szenen in Vorläufig: der Stiefel im Leimsee, der gezeichnete Brunnen und wer am Halt, auf dem Teich und an der Allee zu tun hat. Nichts springt, wer kommt oder geht, tut es zu Fuß.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { DAUER as BADEZEIT, HERR, KINDER, auftritt, offen } from '../src/regions/vorlaeufig/rathaus/brunnen.ts';
import { badebrunnen } from '../src/regions/vorlaeufig/rathaus/brunnenbild.ts';
import { DAUER, PLATSCH, RISS, ZIEHER, am, griffhöhe, kippt, kommando, platz, schlaufe, seite } from '../src/regions/vorlaeufig/rathaus/zug.ts';
import { stiefelzug } from '../src/regions/vorlaeufig/rathaus/zugbild.ts';
import { bahnwärter, eisläufer, läuft, postbote, tour, zugLage } from '../src/regions/vorlaeufig/land/leute.ts';
import { STEIG, TEICH, steigFloor } from '../src/regions/vorlaeufig/land/lage.ts';
import type { Eye, Site } from '../src/regions/contract.ts';
import { built } from '../src/sim/meet.ts';
import { DAY_SECONDS, World } from '../src/sim/world.ts';
import type { Folk } from '../src/view/folk/folk.ts';

const DT = 1 / 20, nichts = (): void => {}, eye = { calm: false } as Eye;
const tick = (w: World): void => {
  w.hour = (w.hour + (DT * 24) / DAY_SECONDS) % 24;
  w.time += DT;
};
const ohneBild = (teile: THREE.Object3D[] = []): Site => ({ g: { at: nichts }, part: () => { const o = new THREE.Group(); teile.push(o); return o; }, near: nichts, schrift: nichts, lamp: nichts, window: nichts, sign: nichts, chimney: nichts, puff: nichts }) as unknown as Site;
/** Ein Tag mit einem Sturm alle 41 Sekunden: So trifft er jede Stelle des Ablaufs. Liefert, wie viele Bilder lang jemand da war. */
function tag(figures: readonly Folk[], update: (w: World, eye: Eye) => void, höchstens: number, each: (w: World) => void = nichts): number {
  const w = new World();
  let da = 0, war: { x: number; y: number; z: number; alpha: number }[] = [];
  for (w.hour = 6; w.time < DAY_SECONDS; ) {
    w.weather.kind = w.hour > 11 && w.hour < 19 && Math.floor(w.time / 41) % 3 === 1 ? 'sturm' : 'klar';
    tick(w);
    update(w, eye);
    figures.forEach((f, i) => {
      const q = war[i];
      if (f.alpha) da++;
      if (q && w.time > 1 && (f.alpha || q.alpha)) assert.ok(Math.abs(f.alpha - q.alpha) < 0.12 && Math.hypot(f.x - q.x, f.y - q.y, f.z - q.z) < höchstens * DT, `${f.name} ${i} springt um ${w.hour.toFixed(2)}`);
    });
    const sichtbar = figures.filter((f) => f.alpha > 0.3);
    sichtbar.forEach((f, i) => sichtbar.slice(i + 1).forEach((g) => assert.ok(Math.hypot(f.x - g.x, f.z - g.z) > 0.5, `${f.name} und ${g.name} stecken ineinander um ${w.hour.toFixed(2)}`)));
    each(w);
    war = figures.map(({ x, y, z, alpha }) => ({ x, y, z, alpha }));
  }
  assert.ok(figures.every((f) => !f.alpha), 'nachts ist niemand mehr da');
  return da;
}

test('Stiefel: Mit jedem Ruck kippt er weiter, und am Ende liegt er wieder wie zuvor', () => {
  let weit = 0;
  for (const t of [3, 8, 14, 19, 25, 30, 36, 41, 47]) {
    assert.ok(kippt(t) >= weit, `${t}`);
    weit = kippt(t);
  }
  assert.ok(kippt(RISS + 1.8) > weit);
  assert.ok(kippt(PLATSCH + 3) < 0.001 && kippt(0) === 0);
  for (let t = 0; t < DAUER; t += 1 / 60) assert.ok(Math.abs(kippt(t + 1 / 60) - kippt(t)) < 0.02, `Der Stiefel springt bei ${t.toFixed(2)} s`);
});
test('Stiefel: Das Seil bleibt beim Ziehen straff und gleich lang, und keiner steht im anderen', () => {
  const lang = (t: number): number => { const s = schlaufe(kippt(t)); return Math.hypot(platz(0, t) - s.d, s.y - griffhöhe(0)); };
  for (let t = 0; t < DAUER; t += 0.1) {
    if (t < RISS) assert.ok(Math.abs(lang(t) - lang(0)) < 0.001);
    const alle = [...ZIEHER.map((_, i) => am(platz(i, t), seite(i))), kommando(t)];
    alle.forEach((a, i) => alle.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.8)));
  }
});
test('Stiefel: Wer zieht, kommt zu Fuß und geht bei Sturm und am Abend zu Fuß, und der Stiefel sinkt dabei ohne Sprung zurück', () => {
  const teile: THREE.Object3D[] = [], { figures, update } = stiefelzug(ohneBild(teile)), schuh = teile[0]!;
  let war = schuh.rotation.x;
  assert.ok(tag(figures, update, 6, (w) => { if (w.time > 1) assert.ok(Math.abs(schuh.rotation.x - war) < 0.08, 'Der Stiefel springt'); war = schuh.rotation.x; }) > 10_000);
});
test('Brunnen: Nur im offenen Wasser ist jemand tiefer als das Papier, keiner steht im anderen, und nichts springt', () => {
  const rollen = [...KINDER, HERR];
  for (let t = 0, war = rollen.map((r) => auftritt(r, 0)); t < BADEZEIT; t += 1 / 60) {
    const alle = rollen.map((r) => auftritt(r, t));
    alle.forEach((a, i) => {
      if (a.y < -0.15) assert.ok(offen(t) > 0.1, `${i} steckt im Papier bei ${t.toFixed(2)} s`);
      assert.ok(Math.hypot(a.x - war[i]!.x, a.y - war[i]!.y, a.z - war[i]!.z) < 0.17, `${i} springt bei ${t.toFixed(2)} s`);
      alle.slice(i + 1).forEach((q) => assert.ok(Math.hypot(a.x - q.x, a.y - q.y, a.z - q.z) > 0.6, `${i} trifft jemanden bei ${t.toFixed(2)} s`));
    });
    war = alle;
  }
  assert.equal(offen(0), 0);
  assert.equal(offen(BADEZEIT), 0);
});
test('Brunnen: Wer badet, kommt zu Fuß und geht bei Sturm und am Abend zu Fuß', () => {
  const { figures, update } = badebrunnen(ohneBild());
  assert.ok(tag(figures, update, 10) > 5_000);
});
test('Halt: Der Wärter winkt ein, was kommt, grüßt, was steht, und winkt dem nach, was abfährt', () => {
  assert.deepEqual([90, 50, 0, -20, -60].map((m) => zugLage(m, 15)), ['keiner', 'kommt', 'steht', 'fort', 'keiner']);
});
test('Teich: Die beiden bleiben auf dem Eis, laufen am Papierboot vorbei und einander nicht um', () => {
  for (let t = 0; t < 24; t += 0.05) {
    const [a, b] = [läuft(0, t), läuft(1, t)];
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.2);
    for (const q of [a, b]) {
      const d = Math.hypot(q.x - TEICH.x, q.z - TEICH.z);
      assert.ok(d > 1.6 && d < TEICH.r - 0.5);
    }
  }
});
test('Allee: Post bekommt nur ein fertiges Haus, vor den anderen zuckt er mit den Schultern', () => {
  const { tut } = tour([true, false, true, false, false, false]);
  assert.equal(tut.filter((q) => q[2] === 'greift').length, 2);
  assert.equal(tut.filter((q) => q[2] === 'zuckt').length, 4);
});
for (const [name, neu] of Object.entries({ Bahnwärter: bahnwärter, Eisläufer: eisläufer, Briefträger: postbote })) test(`${name}: kommt und geht zu Fuß und läuft durch nichts hindurch`, () => {
  const { figures, update } = neu();
  assert.ok(tag(figures, update, 7, () => {
    for (const f of figures) if (f.alpha) {
      assert.ok(!built(f.x, f.z, 0.2), `${f.name} steckt bei ${f.x.toFixed(1)}, ${f.z.toFixed(1)}`);
      if (f.x > STEIG.x0 && f.x < STEIG.x1 && f.z > STEIG.z0 && f.z < STEIG.z1) assert.equal(f.y, steigFloor(f.x));
    }
  }) > 3_000);
});
