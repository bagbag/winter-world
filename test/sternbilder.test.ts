import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Eye, Strahl } from '../src/view/cabin/types.ts';
import { amOkularSitzen } from '../src/regions/stadt/sternwarte/okular.ts';
import { FIGUREN, LEBT, STERNE, amHimmel, amRohr, auge, bild, geblinzelt, leuchte, mond, wolken } from '../src/sim/sternbilder.ts';
import { World } from '../src/sim/world.ts';
import { Sternbild, sterne } from '../src/view/sternbild/index.ts';
import { angebot } from '../src/view/mittendrin/index.ts';

const abend = (): World => Object.assign(new World(), { hour: 21 });
const blick = (): Eye => ({ x: 0, y: 0, z: 0, heading: 0, pitch: 0 });
const platz = (hoch = false) => amOkularSitzen({ hoch: () => hoch } as Parameters<typeof amOkularSitzen>[0]);
/** Vom Auge durch einen Punkt */
const durch = (e: Eye, p: { x: number; y: number; z: number }): Strahl => {
  const d = [p.x - e.x, p.y - e.y, p.z - e.z] as const, l = Math.hypot(...d);
  return { von: [e.x, e.y, e.z], hin: [d[0] / l, d[1] / l, d[2] / l] };
};

/** Tippt das laufende Bild fertig. Rückgabe: wie viele Tipps es brauchte */
const tippeFertig = (w: World, sitz: ReturnType<typeof platz>, e: Eye): number => {
  for (let n = 0; ; n++) {
    assert.ok(sitz(w, Object.assign(e, { tipp: undefined, ziel: undefined })));
    if (bild(w).lebt >= 0) return n;
    assert.equal(bild(w).an.filter((t) => t >= 0).length, n);
    // Jeder zweite Tipp geht weit daneben.
    assert.equal(e.tipp!(n % 2 ? { von: [e.x, e.y, e.z], hin: [0.4, 0.9, -0.17] } : durch(e, e.ziel!))?.ok, true);
    w.time += 0.1;
  }
};
/** Lässt die Zeit laufen, bis `bis` gilt. */
const warte = (w: World, sitz: ReturnType<typeof platz>, e: Eye, bis: () => boolean, je?: () => void): Eye | null => {
  for (let i = 0; i < 1200; i++) {
    const q = sitz(w, Object.assign(e, { tipp: undefined, frei: undefined, veil: 0 }));
    if (!q || bis()) return q;
    je?.();
    w.time += 1 / 30;
  }
  return assert.fail('es geht nicht weiter');
};
for (const hoch of [false, true]) test(`Drei Bilder, dazwischen ein Blick zum Himmel, zuletzt das Große Auge (${hoch ? 'hochkant' : 'quer'})`, () => {
  const w = abend(), e = blick(), sitz = platz(hoch);
  for (const [i, figur] of FIGUREN.entries()) {
    assert.equal(bild(w).figur, figur);
    assert.equal(tippeFertig(w, sitz, e), STERNE[figur]);
    assert.equal(e.tipp, undefined, 'solange es lebt, wartet kein Stern');
    if (i === 2) break;
    // Gesprungen wird nur hinter dem Schleier.
    let da = false;
    warte(w, sitz, e, () => {
      if (!!e.frei !== da) assert.equal(e.veil, 1), da = !da;
      return bild(w).figur === FIGUREN[i + 1] && !e.frei && e.veil === 0;
    });
    assert.deepEqual(amHimmel(w).map((q) => q.figur), FIGUREN.slice(0, i + 1));
  }
  assert.ok(warte(w, sitz, e, () => auge(w) > 3));
  assert.equal(e.tipp!(durch(e, e.ziel!))?.ok, true);
  assert.ok(geblinzelt(w) < 0.01);
  assert.equal(warte(w, sitz, e, () => false), null);
  assert.ok(e.after);
  assert.deepEqual(amHimmel(w).map((q) => q.figur), FIGUREN);
});
test('Ein Tipp kürzt den Blick zum Himmel ab, wer dort oder mitten im Bild geht, behält alles', () => {
  const dauer = (tippt: boolean): number => {
    const w = abend(), e = blick(), sitz = platz();
    tippeFertig(w, sitz, e);
    warte(w, sitz, e, () => !!e.frei && e.veil === 0);
    const ab = w.time;
    if (tippt) e.tipp!(durch(e, { x: 0, y: 50, z: -236 }));
    warte(w, sitz, e, () => !e.frei);
    return w.time - ab;
  };
  assert.ok(dauer(false) > 3 && dauer(true) < 1, `${dauer(false)} ${dauer(true)}`);
  const w = abend(), e = blick(), sitz = platz();
  tippeFertig(w, sitz, e);
  w.time += LEBT;
  leuchte(w, 0);
  const neu = platz();
  neu(w, e);
  assert.equal(bild(w).figur, 'zug');
  leuchte(w, 2);
  w.time += 60;
  platz()(w, e);
  assert.deepEqual([bild(w).figur, bild(w).an.filter((t) => t >= 0).length], ['zug', 1]);
  assert.deepEqual(amHimmel(w).map((q) => q.figur), ['katze']);
});
test('Vor dichten Wolken pustet der erste Tipp, danach stehen die Sterne da und es bleibt klar', () => {
  const w = abend(), e = blick(), sitz = platz();
  w.weather.cloud = 0.9;
  sitz(w, e);
  assert.ok(wolken(w).dicht);
  e.tipp!(durch(e, e.ziel!));
  assert.ok(!wolken(w).dicht && bild(w).an.every((t) => t < 0));
  w.time += 0.1;
  tippeFertig(w, sitz, e);
  assert.ok(warte(w, sitz, e, () => bild(w).figur === 'zug'));
  assert.ok(!wolken(w).dicht);
});
test('Man trifft genau den Stern unter dem Finger, in beliebiger Reihenfolge', () => {
  const w = abend(), e = blick(), sitz = platz();
  leuchte(w, 0);
  sitz(w, e);
  const zweiter = { ...e.ziel! };
  e.tipp!(durch(e, zweiter));
  assert.deepEqual(bild(w).an.map((t) => t >= 0), [true, true, false, false, false, false]);
});
test('Die Zeichnungen gehen in keinem Augenblick kaputt', () => {
  for (const figur of FIGUREN) {
    assert.equal(sterne(figur).length, STERNE[figur]);
    for (const calm of [false, true]) for (const ort of ['glas', 'himmel'] as const) {
      const s = new Sternbild(ort), g = s.mesh.geometry, alle = sterne(figur).map(() => 9);
      for (let t = -1; t < 60; t += 0.23) {
        if (ort === 'glas') s.zeige(figur, alle, Math.min(t, 12), t + 1, calm);
        else s.steht(figur, 1, t + 1, calm);
        const n = g.drawRange.count, p = g.getAttribute('position').array;
        assert.ok(n > 300 && n < p.length / 3, `${figur} ${t}: ${n} Ecken`);
        for (let i = 0; i < n * 3; i++) if (!Number.isFinite(p[i])) assert.fail(`${figur} bei ${t}`);
      }
    }
  }
});
test('Der Mond ist am 24. Dezember voll', () => {
  const w = abend();
  w.day = 24;
  assert.equal(mond(w), 0.5);
  w.day = 9;
  assert.ok(mond(w) < 0.02 || mond(w) > 0.98);
});
test('Über Mitternacht bleibt das Bild stehen, am nächsten Abend ist der Himmel leer, auch wenn jemand die Uhr stellt', () => {
  const w = abend();
  for (let i = 0; i < STERNE.katze; i++) leuchte(w, i);
  w.time += LEBT;
  Object.assign(w, { day: w.day + 1, hour: 3 });
  assert.equal(amHimmel(w).length, 1);
  w.hour = 21;
  assert.equal(amHimmel(w).length, 0);
});
test('Lupe steht neben dem Gast und geht danach wieder an ihr Rohr', () => {
  const w = abend(), e = blick(), sitz = platz(), lupe = w.people.list.find((p) => p.name === 'Astronomin Lupe')!;
  for (let i = 0; i < 300; i++) w.step(1 / 30);
  for (let i = 0; i < 30; i++) { sitz(w, e); w.step(1 / 30); }
  const [x, z] = amRohr(w)!;
  assert.ok(lupe.visible && Math.hypot(lupe.x - 86.4 - x, lupe.z + 45.4 - z) < 0.01);
  for (let i = 0; i < 30; i++) w.step(1 / 30);
  assert.equal(amRohr(w), null);
  assert.ok(Math.abs(Math.hypot(lupe.x - 86.4, lupe.z + 45.4) - 1.55) < 0.01);
});
test('Am Tag stellt der Knopf die Uhr auf den Abend', () => {
  const w = new World();
  w.hour = 12;
  assert.deepEqual(angebot(w, 'ort:sternwarte')?.later, { hour: 20 });
  w.hour = 23;
  assert.equal(angebot(w, 'ort:sternwarte')?.later, undefined);
});
