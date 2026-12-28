import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOLGEN } from '../src/folge/alle.ts';
import { hügelMäht } from '../src/folge/huegel.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { angesteckt, gähntSeit } from '../src/regions/wollweiden/land/gaehnen.ts';
import { miene } from '../src/regions/wollweiden/land/miene.ts';
import { AUSREISSER, AUSGUCK, FENSTER, HIN, ausflug } from '../src/regions/wollweiden/schafweide/ausreisser.ts';
import { KRÜMEL, MITTE, TAGSÜBER } from '../src/regions/wollweiden/schafweide/masse.ts';
import { fassAn } from '../src/sim/griffe.ts';
import { World } from '../src/sim/world.ts';
import { heightAt } from '../src/world/layout.ts';
import { things } from '../src/world/places.ts';

const DT = 1 / 30;
const um = (stunde: number): World => { const w = new World(); w.hour = stunde; return w; };
/** Nur die Uhr: Wer hier läuft, rechnet allein aus ihr. */
const lauf = (w: World, sek: number, je: (t: number) => void = () => {}): void => { for (let i = 0; i < sek * 30; i++) { w.time += DT; w.hour += (DT * w.dayRate * 24) / 660; je(i * DT); } };
const ruf = (w: World): string => fassAn(w, AUSREISSER, { x: 0, y: 0, z: 0 }, griffe.get(AUSREISSER)!);
const heim = TAGSÜBER[KRÜMEL]!, daheim = { x: MITTE[0] + heim.at[0], y: heightAt(MITTE[0] + heim.at[0], MITTE[1] + heim.at[1]), z: MITTE[1] + heim.at[1], ry: heim.ry };

test('Krümel reißt aus, bleibt auf dem Rahmen und kommt auf einen Tipp heim, ohne je zu springen', () => {
  // Gerufen unterwegs, unter dem Gatter, mitten im Hopser, beim Umschauen und gar nicht
  for (const wann of [0.5, 2.7, 5, HIN - 0.4, HIN + 0.5, HIN + 2, HIN + 3.4, HIN + 9.1, Infinity]) {
    const w = um(FENSTER[2][0] - 0.01);
    let vor: { x: number; y: number; z: number; ry: number } = daheim, fort = 0, oben = false, gerufen = false, zurück = -1;
    lauf(w, 85, (t) => {
      const a = ausflug(w), q = a ?? daheim;
      if (a) fort ||= t;
      if (a?.da) oben = true;
      if (!a && fort && zurück < 0) zurück = t;
      if (fort && !gerufen && t - fort >= wann) { gerufen = true; assert.match(ruf(w), /komm heim/); }
      assert.ok(Math.hypot(q.x - vor.x, q.y - vor.y, q.z - vor.z) < 0.4, `Sprung bei ${t.toFixed(2)} s, gerufen nach ${wann}`);
      assert.ok(Math.abs(Math.sin((q.ry - vor.ry) / 2)) < 0.17, `Dreht ruckartig bei ${t.toFixed(2)} s, gerufen nach ${wann}`);
      assert.ok(q.y >= heightAt(q.x, q.z) - 1e-6);
      vor = q;
    });
    assert.ok(fort > 0 && zurück > 0, `gerufen nach ${wann}: fort ${fort}, zurück ${zurück}`);
    assert.equal(oben, wann > HIN);
    if (wann < Infinity) assert.ok(zurück - fort - wann < HIN + 1, 'trödelt');
    // Wer heimgerufen wurde, bleibt erst einmal daheim.
    assert.equal(ausflug(w), null);
  }
});

test('Der Tipp trifft ihn dort, wo er hopst, und daheim behauptet niemand, er käme', () => {
  const t = things.find((q) => q.id === AUSREISSER)!, [x, z] = [MITTE[0] + AUSGUCK[0], MITTE[1] + AUSGUCK[1]];
  assert.ok(Math.hypot(t.at.x - x, t.at.z - z) < 0.1);
  const w = um(12);
  assert.equal(ausflug(w), null);
  assert.doesNotMatch(ruf(w), /komm heim/);
  // Der Tipp ist zugleich der erste Blick auf ihn: Er läuft trotzdem los.
  const v = um(FENSTER[0][0]);
  assert.doesNotMatch(ruf(v), /komm heim/);
  lauf(v, HIN + 1, () => ausflug(v));
  assert.ok(ausflug(v)?.da);
});

test('Bei angehaltener Uhr hopst er weiter, beim Vorspulen über Stunden bleibt er daheim', () => {
  const w = um(FENSTER[0][0]);
  w.dayRate = 0;
  lauf(w, HIN + 3, () => ausflug(w));
  assert.ok(ausflug(w)?.da);
  const v = um(8);
  v.dayRate = 40;
  lauf(v, 8, () => assert.equal(ausflug(v), null));
});

test('Abends gähnt erst der Hügel, dann wandert es über die Weide, und bevor die Herde schläft, ist es vorbei', () => {
  const w = um(19.05);
  let maul = 0, vor = 0, ende = 0, mal = 0, alt = Infinity;
  lauf(w, 30, () => {
    const t = gähntSeit(w), m = miene(w, true);
    if (t < alt) mal++;
    if (t < Infinity) ende = w.hour;
    alt = t;
    assert.ok(Math.abs(m.maul - vor) < 0.1 && m.auge === 0);
    [vor, maul] = [m.maul, Math.max(maul, m.maul)];
    const nah = angesteckt(w, -266, 178), fern = angesteckt(w, -242, 126);
    if (t < Infinity) assert.ok(nah < t && fern < nah);
  });
  assert.ok(maul > 0.95 && mal === 1);
  assert.ok(ende < 19.65, `noch um ${ende}`);
});

test('In keiner Folge reißt Krümel von selbst aus, und niemand gähnt', () => {
  for (const folge of new Set([...FOLGEN, hügelMäht])) for (const k of folge.kapitel) {
    const w = new World();
    k.lage(w);
    for (const h of [8.9, 9.5, 13, 13.5, 15.1, 16, 19.1, 19.2]) {
      w.hour = h;
      lauf(w, 1, () => assert.ok(ausflug(w) === null && gähntSeit(w) === Infinity, `${folge.titel} ${k.id} um ${h}`));
    }
  }
});
