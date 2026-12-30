// Rechenzeit: 30 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { takeSeat } from '../src/ui/shell.ts';
import { spiel } from './ueberraschungen-welt.ts';

test('Bei „Weniger Bewegung“ stehen die Bilder still und wechseln selten', () => {
  for (const seite of [16 / 9, 0.46]) for (const [p, höchstens] of [['blase', 0], ['schneerolle', 0], ['baummütze', 0], ['papierflieger', seite < 1 ? 3 : 2], ['chor', 0]] as const) {
    const { view, port, rig, run, kachel } = spiel(12);
    rig.cam.aspect = seite;
    view.setup({ autoFilm: true, blur: 'dezent' }, true);
    takeSeat(port, view, kachel(p));
    let flüge = -1;
    const fliege = rig.fliege.bind(rig);
    rig.fliege = (...a) => (flüge++, fliege(...a));
    flüge = 0;
    run(60);
    assert.ok(flüge <= höchstens, `${p}: ${flüge} Wechsel`);
  }
});
