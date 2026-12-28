import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Ablauf } from '../src/folge/ablauf.ts';
import { eiligsNacht } from '../src/folge/eilig.ts';
import { richte, winkel } from '../src/folge/erzaehler.ts';
import type { World } from '../src/sim/world.ts';
import { zugImFenster } from '../src/sim/stories/zug.ts';
import { Geo } from '../src/view/geo.ts';
import { drawHouse, type Sinks } from '../src/view/houses/index.ts';
import { townSite } from '../src/view/houses/site.ts';
import { TOWN } from '../src/view/houses/town.ts';
import { clockwork, trainAt } from '../src/view/houses/uhrenladen.ts';
import { Vorlauf } from '../src/vorlauf.ts';
import { houses } from '../src/world/layout.ts';
import { prüfe } from './folge-welt.ts';

const seins = (w: World) => w.people.eilig.home!.id;
const vorDerTür = (w: World) => w.parcels.list.some((p) => p.house === seins(w) && p.state === 'haustür');

// Das Päckchen kommt wirklich an, bevor Herr Eilig zurück ist. Es bleibt liegen, bis er es hineinträgt, und erst dann fährt sein Zug.
prüfe('7', {
  '7.2': (w) => vorDerTür(w) && !zugImFenster(w),
  '7.4': (w) => vorDerTür(w) && !zugImFenster(w),
  '7.4a': (w) => w.parcels.delivered.has(seins(w)) && !vorDerTür(w) && zugImFenster(w),
  '7.5': zugImFenster,
});

/** So lange legt sich das Gleis ins Fenster, dann fährt der Zug los (view/houses/uhrenladen.ts). */
const GLEISBAU = 1.25;
test('„Sein eigener Zug!“ steht nur da, solange der kleine Zug zu sehen ist', () => {
  const k = eiligsNacht.kapitel.find((q) => q.id === '7')!, h = houses.find((q) => q.key === 'h9')!;
  const o: Sinks = { form: new Geo(), trim: new Geo(), near: new Geo(), wins: [], smokes: [], leaves: [], boards: [], clockwork: clockwork() };
  drawHouse(h, townSite([]), o, TOWN[h.id]);
  const [t] = o.clockwork.tracks, [links] = t!.panes, pos = new THREE.Vector3(), look = new THREE.Vector3();
  const cams = [1280 / 720, 390 / 844].map((seite) => new THREE.PerspectiveCamera(32, seite, 0.1, 500)), mit = [0, 0];
  let satz: string | null = null, seit = -1, schritte = 0;
  const w = new Vorlauf(k.lage, 5).finish(), a = new Ablauf(k, w, false, true, { text: (s) => (satz = s) });
  while (a.bild?.e.id !== '7.5') {
    a.schritt(w);
    w.step(1 / 30);
    if (seit < 0 && zugImFenster(w)) seit = w.time;
    if (a.bild?.e.id !== '7.4a' || !satz) continue;
    schritte++;
    const x = trainAt(w.time - seit - GLEISBAU, t!.panes);
    if (x === null || x < links![0] || x > links![1]) continue;
    cams.forEach((cam, i) => {
      richte(a.bild!, a.anteil(w), w, cam.aspect < 1, pos, look);
      cam.fov = winkel(cam.aspect, a.bild!.blick);
      cam.updateProjectionMatrix();
      cam.position.copy(pos);
      cam.lookAt(look);
      cam.updateMatrixWorld();
      if (Math.abs(new THREE.Vector3(x, t!.y + 0.1, -0.185).applyMatrix4(t!.m).project(cam).x) < 1) mit[i]!++;
    });
  }
  assert.ok(schritte > 60, `der Satz steht nur ${(schritte / 30).toFixed(1)} s`);
  // Am Ende verschwindet der Zug im Tunnel, und seine Freude klingt noch einen Augenblick nach.
  for (const [i, n] of mit.entries()) assert.ok((schritte - n) / 30 < 1, `${i ? 'hochkant' : 'breit'}: ${((schritte - n) / 30).toFixed(2)} von ${(schritte / 30).toFixed(1)} s ohne Zug`);
});
