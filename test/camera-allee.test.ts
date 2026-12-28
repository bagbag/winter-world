import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Shown } from '../src/shown.ts';
import { koerper } from '../src/regions/vorlaeufig/bauplaetze/koerper.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { CameraRig, type Setting } from '../src/view/camera/rig.ts';

const FPS = 30;

test('Bleistiftallee: Wer mitten in ein fertiges Haus oder den Kran fährt und loslässt, steht gleich wieder davor', () => {
  const w = new World(), set = citySetting(new Shown(w)), all = koerper(w), kran = all.find((s) => s.kind === 'kegel')!, haus = all.find((s) => s.kind === 'quader' && s.y0 < 0)!;
  for (const s of [kran, haus]) {
    /** Zieht so weit heran, dass der Wunschplatz im Körper liegt, wartet drei Sekunden und meldet, ob die Kamera noch darin steckt. */
    const stuck = (scene: Setting): boolean => {
      const cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), rig = new CameraRig(cam, scene);
      rig.jump({ x: s.x, z: s.z - 9, yaw: 0, pitch: 0.12, dist: 30 }, true);
      while (rig.goal.dist > 9.2) {
        rig.zoom(0.95);
        rig.update(1 / FPS, false);
      }
      for (let i = 0; i < 3 * FPS; i++) rig.update(1 / FPS, false);
      set.sight.movers(set.movers(0));
      return set.sight.crowded(cam.position.x, cam.position.y, cam.position.z, 0.1);
    };
    assert.ok(stuck({ ...set, movers: () => [] }), `${s.kind}: Der Fall führt gar nicht hinein`);
    assert.ok(!stuck(set), `${s.kind}: Die Kamera bleibt darin stehen`);
  }
});
