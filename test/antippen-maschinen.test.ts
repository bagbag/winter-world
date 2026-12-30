// Rechenzeit: 10 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ThingId } from '../src/contract.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { DRUCKPRESSE } from '../src/regions/buecherkuppen/druckerei/masse.ts';
import { SCHULGLOCKE } from '../src/regions/buecherkuppen/bibliothek/masse.ts';
import { schulglocke } from '../src/regions/buecherkuppen/bibliothek/zustand.ts';
import { presse, wach } from '../src/regions/buecherkuppen/druckerei/zustand.ts';
import { werk } from '../src/regions/glutwinkel/grosser-ofen/index.ts';
import { KATZENGLOCKE } from '../src/regions/klemmenau/katzenwarte/lage.ts';
import { standVon } from '../src/regions/klemmenau/katzenwarte/zustand.ts';
import { zirkelstand } from '../src/regions/vorlaeufig/land/anschub.ts';
import { KLEBEBANDRAD, ZIRKELGRIFF, kreis, radiert } from '../src/regions/vorlaeufig/land/lage.ts';
import { MÜHLEN, tempo } from '../src/regions/wollweiden/muehlen/zustand.ts';
import { SPINNRAD, tempo as spinnt } from '../src/regions/wollweiden/spinnerei/takt.ts';
import { AUSREISSER, ausflug, hüpftDaheim } from '../src/regions/wollweiden/schafweide/ausreisser.ts';
import { fassAn } from '../src/sim/griffe.ts';
import { World } from '../src/sim/world.ts';

const DT = 1 / 30;
const um = (stunde: number): World => { const w = new World(); w.day = 3; w.hour = stunde; return w; };
const tipp = (w: World, id: ThingId): string => fassAn(w, id, { x: 0, y: 0, z: 0 }, griffe.get(id)!);
/** Nur die Uhr, wie `World.step` sie stellt */
const lauf = (w: World, sek: number, je: (t: number) => void = () => {}): void => {
  for (let i = 1; i <= sek * 30; i++) { w.time += DT; w.hour = (w.hour + (DT * w.dayRate * 24) / 660) % 24; je(i * DT); }
};

test('Der Zirkel antwortet zu jeder Stunde mit einer ganzen Bewegung und kehrt ohne Sprung zur Uhr zurück', () => {
  for (const stunde of [2, 7.5, 9, 12, 15, 17.2, 17.45, 18.5, 20.5, 21.6, 23]) for (const oft of [false, true]) {
    const w = um(stunde), anfang = zirkelstand(w);
    let vor = anfang, weg = 0, halb = -1;
    tipp(w, ZIRKELGRIFF);
    lauf(w, 24, (t) => {
      if (oft && t < 6 && Math.round(t * 30) % 12 === 0) tipp(w, ZIRKELGRIFF);
      const jetzt = zirkelstand(w);
      assert.ok(Math.abs(jetzt.teil - vor.teil) < 0.012, `Drehung springt um ${stunde} nach ${t}`);
      assert.ok(Math.abs(jetzt.radiert - vor.radiert) < 0.13, `Halter springt um ${stunde} nach ${t}`);
      weg += Math.abs(jetzt.teil - vor.teil);
      if (halb < 0 && Math.abs(jetzt.teil - anfang.teil) > 0.4) halb = t;
      vor = jetzt;
    });
    assert.ok(weg > 0.9 && halb > 0 && halb < 6, `um ${stunde}: Weg ${weg}, halber Kreis nach ${halb}`);
    assert.deepEqual(zirkelstand(w), { teil: kreis(w.hour), radiert: radiert(w.hour) });
  }
});

test('Mühle, Spinnrad und Presse laufen spätestens nach einer halben Sekunde, auch wenn sonst alles steht, und kommen wieder zur Ruhe', () => {
  const w = um(2);
  w.weather.wind = 0;
  const dreht: readonly (readonly [ThingId, () => number])[] = [...MÜHLEN.map((id, i) => [id, () => tempo(w)[i]!] as const), [SPINNRAD, () => spinnt(w)], [DRUCKPRESSE, () => presse(w)]];
  for (const [id, wert] of dreht) {
    assert.equal(wert(), 0, `${id} steht`);
    tipp(w, id);
    let vor = 0, größter = 0;
    lauf(w, 11, (t) => {
      const jetzt = wert();
      if (Math.abs(t - 0.5) < DT / 2) assert.ok(jetzt > 0.9, `${id} nach 0,5 s: ${jetzt}`);
      größter = Math.max(größter, Math.abs(jetzt - vor));
      vor = jetzt;
    });
    assert.ok(größter < 0.6, `${id} ruckt: ${größter}`);
    assert.equal(wert(), 0, `${id} ruht wieder`);
  }
});

test('In der Druckerei brennt nachts Licht, solange die Presse läuft', () => {
  const w = um(1);
  assert.equal(wach(w), false);
  tipp(w, DRUCKPRESSE);
  lauf(w, 0.5);
  assert.equal(wach(w), true);
  lauf(w, 11);
  assert.equal(wach(w), false);
});

test('Beim dritten Pusten drehen alle drei Mühlen, vorher nur die eine', () => {
  const w = um(10);
  w.weather.wind = 0;
  tipp(w, MÜHLEN[1]!); lauf(w, 1); tipp(w, MÜHLEN[1]!); lauf(w, 1);
  assert.deepEqual(tempo(w).map((v) => v > 0), [false, true, false]);
  tipp(w, MÜHLEN[1]!); lauf(w, 1);
  assert.ok(tempo(w).every((v) => v > 1.5));
});

test('Schubsen am Klebebandrad ändert seinen Lauf nicht: Unten steigt man weiter im selben Takt ein', () => {
  const a = um(12), b = um(12);
  tipp(b, KLEBEBANDRAD);
  for (let i = 0; i < 90; i++) { a.step(DT); b.step(DT); }
  assert.equal(a.rad, b.rad);
});

test('Thermometer, Hammer, Katzen- und Schulglocke rühren sich binnen einer halben Sekunde, ohne Ruck, und zeigen danach wieder das Wirkliche', () => {
  const w = um(3);
  w.weather.wind = 0;
  const dinge: readonly (readonly [ThingId, () => number, mindestens: number, schritt: number])[] = [
    ['ding:thermometer', () => werk(w).celsius, 5, 2.5], ['ding:schmiedehammer', () => werk(w).hammer, 0.5, 0.75], [KATZENGLOCKE, () => standVon(w).ausguck.läuten, 0.5, 0.45],
    [SCHULGLOCKE, () => schulglocke(w), 0.3, 0.25],
  ];
  for (const [id, wert, mindestens, schritt] of dinge) {
    const ruhe = wert();
    tipp(w, id);
    let vor = ruhe, früh = 0, größter = 0;
    lauf(w, 8, (t) => {
      const jetzt = wert();
      if (t <= 0.5) früh = Math.max(früh, Math.abs(jetzt - ruhe));
      größter = Math.max(größter, Math.abs(jetzt - vor));
      vor = jetzt;
    });
    assert.ok(früh > mindestens, `${id} nach 0,5 s: ${früh}`);
    assert.ok(größter < schritt, `${id} ruckt: ${größter}`);
    assert.ok(Math.abs(wert() - ruhe) < 0.2, `${id} ruht wieder`);
  }
});

test('Der Zirkel sagt nur, was er auch tut', () => {
  const w = um(9);
  assert.match(tipp(w, ZIRKELGRIFF), /rundherum/i);
  lauf(w, 6);
  // Der Griff ruht schon, der Zirkel dreht noch.
  assert.match(tipp(w, ZIRKELGRIFF), /hüpft/);
});

test('Mit weniger Bewegung schlagen Schul- und Katzenglocke nur wenig aus', () => {
  const w = um(3);
  tipp(w, SCHULGLOCKE); tipp(w, KATZENGLOCKE);
  let laut = [0, 0], leise = [0, 0];
  lauf(w, 3, () => {
    laut = [Math.max(laut[0]!, Math.abs(schulglocke(w))), Math.max(laut[1]!, Math.abs(standVon(w).ausguck.läuten))];
    leise = [Math.max(leise[0]!, Math.abs(schulglocke(w, true))), Math.max(leise[1]!, Math.abs(standVon(w, true).ausguck.läuten))];
  });
  assert.ok(leise.every((v, i) => v > 0 && v < laut[i]! * 0.5), `${laut} ${leise}`);
});

test('Ist Krümel daheim, hüpft er auf einen Tipp sofort, jeder Hüpfer geht zu Ende, und fort läuft er davon nicht', () => {
  const w = um(11.5);
  assert.equal(hüpftDaheim(w), null);
  tipp(w, AUSREISSER);
  let vor = hüpftDaheim(w), anfänge = 1;
  assert.equal(vor, 0);
  lauf(w, 5, (t) => {
    if (Math.abs(t - 0.5) < DT / 2 || Math.abs(t - 3) < DT / 2) tipp(w, AUSREISSER);
    const jetzt = hüpftDaheim(w);
    if (vor === null && jetzt !== null) { anfänge++; assert.equal(jetzt, 0, 'nach der Pause von vorn'); }
    if (jetzt !== null && vor !== null && jetzt < vor) { anfänge++; assert.ok(vor > 0.5, `Hüpfer abgebrochen nach ${vor}`); }
    vor = jetzt;
    assert.equal(ausflug(w), null);
  });
  assert.equal(anfänge, 3);
  assert.equal(hüpftDaheim(w), null);
});
