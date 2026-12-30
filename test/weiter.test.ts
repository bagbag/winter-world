// Rechenzeit: 25 s, fliegt viel
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { citySetting } from '../src/view/camera/city.ts';
import { Shown } from '../src/shown.ts';
import { DT, studio, um } from './film-welt.ts';

type Studio = ReturnType<typeof studio>;
/** Der laufende Flug, nur zum Nachsehen */
const flug = ({ film }: Studio) => (film as unknown as { readonly flight: { readonly t: number; readonly next: { readonly shot: { readonly id: string; readonly dur: number } } } | null }).flight;
const ziel = (s: Studio): string | null => { const q = flug(s)?.next.shot; return q?.dur ? q.id : null; };
/** Tippt `tipps`-mal im Abstand von `alle` Sekunden und lässt danach landen. Nennt die Ziele und misst das Rucken. */
function tippt(s: Studio, tipps: number, alle: number): { ziele: string[]; warten: number; ruck: number; sprung: number; dunkel: number; eng: number } {
  const { film, w, cam, step } = s, { sight } = citySetting(new Shown(w)), war = cam.position.clone(), v = new THREE.Vector3(), nv = new THREE.Vector3(), ziele: string[] = [];
  let warten = 0, offen = -1, ruck = 0, sprung = 0, dunkel = 0, eng = 0, bilder = 0, zuvor: unknown = null, erstes = true;
  for (let t = 0, n = 0; n < tipps || film.flying || offen >= 0; t += DT) {
    assert.ok(t < tipps * alle + 90, `kommt nicht an: ${film.shot.id}`);
    if (n < tipps && t >= n * alle) {
      film.weiter(w);
      n++;
      // Hebt sie gerade erst ab, gilt der Tipp nicht.
      if (offen < 0 && (film as unknown as { drängt: boolean }).drängt) offen = t;
    }
    const { look } = step(), d = cam.position.distanceTo(look);
    nv.copy(cam.position).sub(war).divideScalar(DT);
    // Weiter hinten ist es ein gewöhnlicher Flug.
    if (!erstes && t < tipps * alle + 2) ruck = Math.max(ruck, nv.distanceTo(v) / DT / d);
    erstes = false;
    sprung = Math.max(sprung, war.distanceTo(cam.position) / d);
    dunkel = Math.max(dunkel, film.veil);
    // Auch dort, wo das Auslaufen des alten Flugs und der neue sich überlagern.
    bilder++;
    if (sight.crowded(cam.position.x, cam.position.y, cam.position.z, 0.05)) eng++;
    v.copy(nv);
    war.copy(cam.position);
    const f = flug(s);
    if (f && f !== zuvor) {
      if (ziel(s)) ziele.push(ziel(s)!);
      if (offen >= 0) warten = Math.max(warten, t - offen);
      offen = -1;
    }
    zuvor = f;
  }
  return { ziele, warten, ruck, sprung, dunkel, eng: eng / bilder };
}
const amOrt = (saat: number, stunde: number, shot?: string): Studio => {
  const s = studio(saat);
  s.w.events.auto = false;
  um(s.w, stunde);
  s.film.cut(s.w, { shot });
  for (let t = 0; t < 3; t += DT) s.step();
  return s;
};

test('Weiter: zwanzig schnelle Tipps, bei Tag und bei Nacht, führen an lauter andere Orte, ohne Sprung, Ruck oder Blende', () => {
  for (const [saat, stunde, alle] of [[5, 9, 1], [6, 15, 1.5], [7, 2, 1], [8, 20, 3]] as const) {
    const r = tippt(amOrt(saat, stunde), 20, alle), wo = `${stunde} Uhr, alle ${alle} s: ${r.ziele.join(', ')}`;
    assert.ok(r.ziele.length >= 12, `${wo}: nur ${r.ziele.length} Ziele`);
    assert.equal(new Set(r.ziele).size, r.ziele.length, wo);
    assert.equal(r.dunkel, 0, wo);
    assert.ok(r.eng < 0.01, `${wo}: ${(100 * r.eng).toFixed(1)} % der Bilder stecken in etwas`);
    // Ein gewöhnlicher Flug kommt auf 0,03 und manchmal auf 4.
    assert.ok(r.sprung < 0.05 && r.ruck < 3.5, `${wo}: Sprung ${r.sprung.toFixed(3)}, Ruck ${r.ruck.toFixed(2)}`);
    assert.ok(r.warten < 2.5, `${wo}: ${r.warten.toFixed(1)} s bis zum Aufbruch`);
  }
});

test('Weiter: Wer hämmert, kommt so schnell voran wie nach einem einzigen Tipp, und zwei bedachte Tipps biegen trotzdem ab', () => {
  const fliegt = (alle: number, secs: number): { weit: number; ziele: Set<string> } => {
    const s = amOrt(8, 9), { film, w, cam, step } = s, ab = cam.position.clone(), ziele = new Set<string>();
    for (let t = 0, n = 0; t < secs; t += DT) {
      if (t >= n * alle) film.weiter(w), n++;
      step();
      const z = ziel(s);
      if (z) ziele.add(z);
    }
    return { weit: cam.position.distanceTo(ab), ziele };
  };
  const einmal = fliegt(99, 5);
  assert.ok(einmal.weit > 30, `${einmal.weit}`);
  for (const alle of [0.1, 0.2, 0.5]) {
    const { weit, ziele } = fliegt(alle, 5);
    assert.ok(weit > 0.9 * einmal.weit && ziele.size === 1, `alle ${alle} s: ${weit.toFixed(0)} statt ${einmal.weit.toFixed(0)}, ${[...ziele]}`);
  }
  assert.ok(fliegt(1.2, 3).ziele.size > 1);
});

test('Weiter: Wer mitten im Flug tippt, biegt durch freie Luft ab, und wer übersprungen wurde, kommt nicht gleich wieder', () => {
  let nah = 0, bilder = 0;
  for (const [saat, stunde] of [[11, 10], [12, 14], [13, 21]] as const) for (const nach of [0.8, 3, 7]) {
    const s = amOrt(saat, stunde), { film, w, cam, step } = s, { sight } = citySetting(new Shown(w));
    film.weiter(w);
    for (let t = 0; (flug(s)?.t ?? 0) < nach; t += DT) assert.ok(t < 30), step();
    const alt = ziel(s), r = tippt(s, 1, 1);
    assert.ok(r.ziele.length && !r.ziele.includes(alt!), `${alt} → ${r.ziele}`);
    assert.ok(r.ruck < 3.5 && r.dunkel === 0 && r.eng < 0.01, `Ruck ${r.ruck}, eng ${r.eng}`);
    // Danach läuft der Rundgang von selbst weiter und zeigt das Übersprungene vorerst nicht.
    const seen = new Set<string>();
    for (let t = 0; t < 60; t += DT) {
      step();
      seen.add(film.shot.id);
      bilder++;
      if (film.flying && sight.crowded(cam.position.x, cam.position.y, cam.position.z, 0.05)) nah++;
    }
    assert.ok(seen.size > 1 && !seen.has(alt!), `${alt}: ${[...seen]}`);
  }
  assert.ok(nah / bilder < 0.01, `${nah} von ${bilder} Bildern stecken in etwas`);
});

test('Weiter: Bei Seltenem führt es fort, und auf dem Weg zum Weihnachtsmann nicht gleich wieder zu ihm', () => {
  for (const wann of ['unterwegs', 'da'] as const) {
    const s = amOrt(3, 14, 'markt-karussell'), { film, w, step } = s;
    w.events.trigger('schlitten');
    const hin = () => (wann === 'da' ? film.shot.id === 'schlitten' : ziel(s) === 'schlitten');
    for (let t = 0; !hin(); t += DT) assert.ok(t < 90, wann), step();
    for (let t = 0; t < 2; t += DT) step();
    film.weiter(w);
    for (let t = 0; t < 45; t += DT) {
      step();
      assert.ok(t < 3 || film.flying || film.shot.id !== 'schlitten', wann);
      assert.notEqual(ziel(s), 'schlitten', wann);
    }
    assert.ok(!w.weihnachtsmann.fahrt || w.weihnachtsmann.t > w.weihnachtsmann.fahrt.laden.bis, `${wann}: Er wartet nicht mehr auf sie`);
  }
});

test('Weiter: Seltenes, das jemand übersprang, ruft beim nächsten Mal wieder', () => {
  const s = amOrt(3, 14, 'markt-karussell'), { film, w, step } = s;
  w.events.trigger('schlitten');
  for (let t = 0; ziel(s) !== 'schlitten'; t += DT) assert.ok(t < 90), step();
  film.weiter(w);
  for (let t = 0; w.weihnachtsmann.fahrt || t < 5; t += DT) assert.ok(t < 300, 'Die erste Fahrt endet nie'), step();
  for (let t = 0; t < 5; t += DT) step();
  w.events.trigger('schlitten');
  for (let t = 0; ziel(s) !== 'schlitten' && film.shot.id !== 'schlitten'; t += DT) assert.ok(t < 90, 'Sie fliegt nicht wieder hin'), step();
});

// Erst nach fast 20 s ohne jeden Weg blendet der Rundgang über, wie auch ohne Tipp.
test('Weiter: Ist gerade kein Weg frei, steht sie ruhig, bleibt hell und bricht auf, sobald einer frei ist', () => {
  for (const wo of ['Halt', 'Flug'] as const) for (const lang of [4, 15]) {
    const s = amOrt(9, 14), { film, w, cam, step } = s, was = `${wo}, ${lang} s`;
    if (wo === 'Flug') {
      film.weiter(w);
      for (let t = 0; (flug(s)?.t ?? 0) < 3; t += DT) assert.ok(t < 30, was), step();
    }
    const { guard } = film as unknown as { guard: { weiter: (q: unknown) => { done: boolean; value?: unknown } } }, echt = guard.weiter;
    guard.weiter = () => ({ done: true, value: null });
    const war = cam.position.clone();
    let sprung = 0, offen = 0;
    const bild = (): void => {
      const { look } = step();
      sprung = Math.max(sprung, war.distanceTo(cam.position) / cam.position.distanceTo(look));
      war.copy(cam.position);
      assert.equal(film.veil, 0, was);
    };
    film.weiter(w);
    for (let t = 0; t < lang; t += DT) {
      if (Math.floor(t) !== Math.floor(t - DT)) film.weiter(w);
      bild();
      assert.ok(!film.flying, was);
    }
    guard.weiter = echt;
    for (; !film.flying; offen += DT) assert.ok(offen < 5, `${was}: kommt nicht los`), bild();
    for (let t = 0; t < 3; t += DT) bild();
    assert.ok(sprung < 0.05, `${was}: Sprung ${sprung.toFixed(3)}`);
  }
});

test('Weiter bei „Weniger Bewegung“: sofort die übliche Blende, zwanzigmal, jedes Mal woanders', () => {
  const { film, w, cam, step } = amOrt(4, 14);
  film.still = true;
  step();
  const orte: string[] = [];
  for (let n = 0; n < 20; n++) {
    const war = film.shot.id, steht = cam.position.clone();
    film.weiter(w);
    let t = 0;
    for (; film.shot.id === war; t += DT) {
      assert.ok(t < 1.5 && !film.flying, war);
      assert.ok(cam.position.distanceTo(steht) < 0.5 || film.veil > 0.9, 'steht, bis es dunkel ist');
      steht.copy(cam.position);
      step();
    }
    assert.equal(film.veil, 1);
    orte.push(film.shot.id);
    for (let q = 0; q < 0.5; q += DT) step();
  }
  assert.equal(new Set(orte).size, orte.length, orte.join(', '));
});
