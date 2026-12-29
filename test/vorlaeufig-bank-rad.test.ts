// Im Bauplan: die Bank, die nicht passt, und das Klebebandrad zum Mitfahren. Nichts springt, niemand sitzt schief, bei Sturm sind die Becher leer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { DAUER, KINDER, RUNDEN, auftritt, banklauf, bankstand, umriss, zeichnerin } from '../src/regions/vorlaeufig/land/bank.ts';
import { diebank } from '../src/regions/vorlaeufig/land/bankbild.ts';
import { KABINENSITZ, KABINENZ, RAD, RADBLICK, kabine } from '../src/regions/vorlaeufig/land/lage.ts';
import { besetzt, radfahrt } from '../src/regions/vorlaeufig/land/platz.ts';
import { klebebandrad } from '../src/regions/vorlaeufig/land/rad.ts';
import { koerper } from '../src/regions/vorlaeufig/bauplaetze/koerper.ts';
import { Shown } from '../src/shown.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { CameraRig } from '../src/view/camera/rig.ts';
import type { Eye as SceneEye, Site } from '../src/regions/contract.ts';
import { SITZ } from '../src/sim/sitz.ts';
import { DAY_SECONDS, World } from '../src/sim/world.ts';
import type { Eye } from '../src/view/cabin/types.ts';
import { angebot } from '../src/view/mittendrin/index.ts';

const DT = 1 / 20, nichts = (): void => {};
/** Rad und Bank lesen nur Uhr und Wetter. `rad`: Es kann auch stehen. */
const tick = (w: World, rad = 1): void => {
  w.hour = (w.hour + (DT * 24) / DAY_SECONDS) % 24;
  w.time += DT;
  w.rad += DT * rad;
};
const auge = (): Eye => ({ x: 0, y: 0, z: 0, heading: 0, pitch: 0 });
const fahrt = (w: World) => radfahrt({ calm: () => false, hoch: () => false, schein: nichts, klang: nichts, stimme: nichts, eile: (bis) => { for (let i = 0; i < 2000 && !bis?.(); i++) tick(w); } });
/** Die Gegend ohne gezeichnete Teile. `teile`: was sich bewegt, in der Reihenfolge, in der es entsteht */
const ohneBild = (teile: THREE.Object3D[] = []): Site => ({ g: { at: nichts }, part: () => { const o = new THREE.Group(); teile.push(o); return o; }, near: nichts, schrift: nichts, lamp: nichts, window: nichts, sign: nichts, chimney: nichts, puff: nichts }) as unknown as Site;

test('Bank: Kinder und Zeichnerin springen nie, auch nicht, wenn der Ablauf von vorn beginnt', () => {
  const step = 1 / 60;
  for (const [name, wo] of [...KINDER.map((k, i) => [`Kind ${i}`, (t: number) => auftritt(k, t)] as const), ['Zeichnerin', zeichnerin] as const]) {
    let was = wo(0);
    for (let t = step; t <= DAUER + 1; t += step) {
      const now = wo(t % DAUER);
      assert.ok(Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z) < 8 * step, `${name} springt bei ${t.toFixed(2)} s`);
      was = now;
    }
  }
});
test('Bank: Der Stift folgt dem Strich, und erst der fertige Umriss klappt auf', () => {
  for (let t = 0; t < DAUER; t += 0.05) {
    const s = bankstand(t), z = zeichnerin(t);
    if (s.hoch > 0.01) assert.equal(s.bis, 1, `${t}`);
    if (z.malt) assert.ok(Math.hypot(z.spitze[0] - umriss(s, s.bis)[0], z.spitze[2] - umriss(s, s.bis)[1]) < 1e-9);
  }
  // Auf der großen sitzen alle drei, bevor sie zuklappt, sind alle unten.
  const riese = RUNDEN.at(-1)!;
  for (const k of KINDER) {
    assert.ok(auftritt(k, 55).y > 1);
    assert.equal(auftritt(k, riese.zu).y, 0);
  }
});
test('Bank: Ein Durchgang vom Tag läuft abends zu Ende', () => {
  const w = new World();
  w.hour = 7;
  let war: number | null = null;
  for (let s = 0; s < DAY_SECONDS; s += DT) {
    tick(w);
    const t = banklauf(w);
    if (war === null && t !== null) assert.ok(t < 0.2);
    if (war !== null && t === null) assert.ok(war > DAUER - 0.2);
    war = t;
  }
});

test('Bank: Niemand läuft durch einen anderen', () => {
  for (let t = 0; t < DAUER; t += 0.05) {
    const alle = [...KINDER.map((k) => auftritt(k, t)), zeichnerin(t)];
    alle.forEach((a, i) => alle.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 0.7, `${i} trifft jemanden bei ${t.toFixed(1)} s`)));
  }
});
test('Bank: Sie wechselt den ganzen Tag und bei jedem Sturm nur zusammengeklappt, und niemand springt', () => {
  const w = new World(), teile: THREE.Object3D[] = [], { figures, update } = diebank(ohneBild(teile)), bank = teile[0]!, eye = { calm: false } as SceneEye;
  let mass = 0, hoch = 0, stürme = 0, war: { x: number; y: number; z: number; alpha: number }[] = [];
  for (w.hour = 7; w.time < DAY_SECONDS; ) {
    // Ein Sturm alle 23 Sekunden trifft jede Stelle des Ablaufs.
    const sturm = w.hour > 9 && w.hour < 17 && Math.floor(w.time / 23) % 2 === 1;
    if (sturm !== (w.weather.kind === 'sturm')) stürme++;
    w.weather.kind = sturm ? 'sturm' : 'klar';
    tick(w);
    update(w, eye);
    const jetzt = bank.visible ? bank.scale.y : 0;
    if (w.time > 1) assert.ok(Math.abs(jetzt - hoch) < 7.5 * DT * Math.max(mass, bank.scale.x), `Bank springt bei ${w.time.toFixed(1)} s`);
    if (hoch > 0.1 && jetzt > 0.1) assert.equal(bank.scale.x, mass);
    figures.forEach((f, i) => { const q = war[i]; if (q && f.alpha > 0.2) assert.ok(Math.hypot(f.x - q.x, f.y - q.y, f.z - q.z) < 9 * DT && Math.abs(f.alpha - q.alpha) < 0.1, `Figur ${i} springt bei ${w.time.toFixed(1)} s`); });
    [mass, hoch, war] = [bank.scale.x, jetzt, figures.map(({ x, y, z, alpha }) => ({ x, y, z, alpha }))];
  }
  assert.ok(stürme > 8);
});

test('Riesenrad: Man steigt unten ein, fährt genau einmal herum und steigt unten wieder aus, auch wenn das Rad zwischendurch steht', () => {
  for (const steht of [false, true]) {
    const w = new World(), quelle = fahrt(w), e = auge();
    w.hour = 11;
    let alt: Eye | null = null, start = -1, ende = 0, hoch = 0, abschied = 0, t = 0;
    for (; t < 220; t += DT) {
      tick(w, steht && t > 30 && t < 60 ? 0 : 1);
      Object.assign(e, { seated: false, abschied: false, veil: 0 });
      if (!quelle(w, e)) break;
      if (alt && (alt.veil ?? 0) < 0.8 && (e.veil ?? 0) < 0.8) assert.ok(Math.hypot(e.x - alt.x, e.y - alt.y, e.z - alt.z) < 1.2 * DT, `Sprung nach ${t.toFixed(1)} s`);
      if (e.seated) [start, ende, hoch] = [start < 0 ? w.rad : start, w.rad, Math.max(hoch, e.y)];
      if (e.abschied) abschied += DT;
      alt = { ...e };
    }
    assert.ok(Math.abs(ende - start - RAD.umlauf) < 0.2, `${ende - start}`);
    const i = Array.from({ length: RAD.kabinen }, (_, k) => k).find((k) => Math.min(kabine(start, k).a, 1 - kabine(start, k).a) < 0.01);
    assert.ok(i! % 2 === 1, 'Bewohner nehmen die geraden Becher');
    assert.ok(hoch > RAD.y + RAD.r - 1.2);
    assert.ok(abschied > 5);
    assert.ok(e.after);
  }
});
test('Riesenrad: Das Kind rückt zur Seite, sitzt auf der Bank und bleibt die ganze Runde da', () => {
  const w = new World(), quelle = fahrt(w), e = auge(), { figures, update } = klebebandrad(ohneBild());
  // Die Runde beginnt am Abend, in der die anderen Becher leer werden.
  w.hour = 20.3;
  let saß = 0;
  for (let t = 0; t < 200 && quelle(w, e); t += DT) {
    update(w);
    for (let n = 0; n < 5; n++) if (besetzt(w, n * 2 + 1) && e.seated) {
      const f = figures[n]!, k = kabine(w.rad, n * 2 + 1);
      saß++;
      assert.equal(f.alpha, 1);
      assert.ok(f.x - k.x > 0.3 && f.x - e.x > 0.6);
      assert.ok(Math.abs(f.y + SITZ * f.size - (k.y - KABINENSITZ)) < 1e-6);
    }
    tick(w);
  }
  assert.ok(saß > 1000);
});
test('Riesenrad: Bei Sturm steigen die Kinder nur unten aus, warten daneben und steigen danach unten wieder ein', () => {
  const w = new World(), teile: THREE.Object3D[] = [], { figures, update } = klebebandrad(ohneBild(teile)), deckel = teile.slice(-RAD.kabinen);
  // Um elf sitzt schon in jedem Becher ein Kind.
  w.hour = 11;
  const war = figures.map((f) => ({ x: f.x, y: f.y, z: f.z }));
  const lauf = (sec: number): void => {
    for (let t = 0; t < sec; t += DT) {
      tick(w);
      update(w);
      figures.forEach((f, n) => {
        const q = war[n]!, o = deckel[n * 2 + 1]!;
        // Über dem Rand, zwischen Becher und Boden
        if (f.z > RAD.z + 0.6 && f.y > 0.01 && f.z < RAD.z + 4) assert.ok(!o.visible || o.rotation.x < -1, `Kind ${n} steigt durch den Deckel`);
        if (q.y) assert.ok(Math.hypot(f.x - q.x, f.y - q.y, f.z - q.z) < 9 * DT, `Kind ${n} springt um ${w.hour.toFixed(2)}`);
        Object.assign(q, { x: f.x, y: f.y, z: f.z });
      });
    }
  };
  lauf(5);
  assert.ok(figures.every((f) => f.y > 0.1));
  w.weather.kind = 'sturm';
  lauf(RAD.umlauf + 5);
  assert.ok(figures.every((f) => f.y < 0.001 && f.alpha === 1));
  assert.ok(angebot(w, 'ort:klebebandrad')!.later);
  w.weather.kind = 'klar';
  lauf(2 * RAD.umlauf);
  assert.ok(figures.every((f) => f.y > 0.1));
  assert.ok(!angebot(w, 'ort:klebebandrad')!.later);
});
test('Riesenrad: Stürmt es abends, gehen die wartenden Kinder heim, und morgens kommen sie zu Fuß wieder', () => {
  const w = new World(), { figures, update } = klebebandrad(ohneBild());
  w.hour = 18;
  w.weather.kind = 'sturm';
  const war = figures.map(() => ({ x: 0, z: 0, alpha: 0 }));
  let lief = 0;
  const bis = (stunde: number): void => {
    while (Math.abs(w.hour - stunde) > 0.01) {
      tick(w);
      update(w);
      figures.forEach((f, n) => {
        const q = war[n]!;
        if (w.time > 1 && (f.alpha || q.alpha)) assert.ok(Math.abs(f.alpha - q.alpha) < 0.1 && Math.hypot(f.x - q.x, f.z - q.z) < 3 * DT, `Kind ${n} verschwindet oder springt um ${w.hour.toFixed(2)}`);
        if (f.pose === 'geh') lief++;
        Object.assign(q, { x: f.x, z: f.z, alpha: f.alpha });
      });
    }
  };
  bis(20);
  assert.ok(figures.every((f) => f.alpha === 1 && f.y < 0.001));
  bis(22);
  assert.ok(figures.every((f) => f.alpha === 0));
  bis(10);
  assert.ok(figures.every((f) => f.alpha === 1 && f.y < 0.001));
  assert.ok(lief > 1000);
});
test('Riesenrad: Kommt der Sturm erst am Abend, steigen die Kinder aus und gehen heim, leere Becher bleiben leer', () => {
  const w = new World(), { figures, update } = klebebandrad(ohneBild());
  w.hour = 20;
  for (let da = 0, letzte = figures.map(() => 0), y = figures.map(() => 0); w.hour > 1; ) {
    tick(w);
    w.weather.kind = w.hour > 20.7 ? 'sturm' : 'klar';
    update(w);
    if (w.hour > 23.9) { assert.equal(figures.filter((f) => f.alpha > 0).length, 0); assert.ok(da > 0); break; }
    figures.forEach((f, n) => {
      // Oben im Becher taucht niemand auf und verschwindet niemand.
      if (w.time > 1 && y[n]! > 1.5) assert.equal(f.alpha > 0, letzte[n]! > 0);
      if (f.y < 0.001 && f.alpha === 1) da++;
      [letzte[n], y[n]] = [f.alpha, f.y];
    });
  }
});
test('Riesenrad: Wer hinreist, sieht das ganze Rad, wo immer der Kran mit dem Mond gerade steht', () => {
  const w = new World(), set = citySetting(new Shown(w)), { x, z, yaw, pitch, height } = RADBLICK, plätze = new Set<number>();
  // Quer und hochkant hat die Kamera verschiedene Öffnungswinkel. Vor der Mitfahrt fliegt sie hochkant noch weiter zurück (`ansicht` in session.ts).
  for (const [fov, aspect, weiter] of [[32, 1.6, 1], [46, 0.46, 1], [46, 0.46, 0.8 / 0.46]] as const) {
    const cam = new THREE.PerspectiveCamera(fov, aspect, 0.3, 2500), rig = new CameraRig(cam, set);
    for (let i = 0; i < 72; i++) {
      [w.day, w.hour] = [1 + Math.floor(i / 2), i % 2 ? 22.7 : 7.4];
      rig.travel({ x, z, y: RAD.y, yaw, pitch, dist: rig.distFor(height * weiter) }, 'Rad', true);
      rig.lande();
      rig.update(0, true);
      assert.ok(Math.abs(rig.shown.yaw - yaw) < 0.01, 'Die Kamera weicht aus');
      cam.updateMatrixWorld();
      const solids = koerper(w), { x: cx, y: cy, z: cz } = cam.position;
      plätze.add(solids.at(-1)!.x);
      set.sight.movers(solids);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, p = new THREE.Vector3(RAD.x + Math.sin(a) * 8.8, RAD.y - Math.cos(a) * 8.8, KABINENZ), weit = p.distanceTo(cam.position);
        // Was so nah am Rad getroffen wird, ist das Rad selbst.
        const frei = 1 - set.sight.first(cx, cy, cz, p.x, p.y, p.z);
        assert.ok(!(frei * weit > 9), `Tag ${w.day}, ${w.hour} Uhr: Etwas steht vor dem Rad`);
        p.project(cam);
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 0.95, 'Das Rad ragt aus dem Bild');
      }
    }
  }
  assert.ok(plätze.size >= 8, 'nicht jeder Bauplatz war dran');
});
