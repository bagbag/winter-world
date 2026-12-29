// Rechenzeit: 20 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { alsNächstes, einsatz, eistees, schläuche } from '../src/sim/loeschke.ts';
import { KÜHL } from '../src/sim/loeschen/eistee.ts';
import { alle, lage, zündeAlle } from '../src/sim/streichholz.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { hölzer } from '../src/world/wald.ts';
import { dabei } from './streichholz-welt.ts';

const spiel = (stunde: number) => {
  const w = new World(network.lines[0]!.trains), shown = new Shown(w), spot = { x: 384, y: -4, z: 33 };
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.events.auto = false;
  w.hour = stunde;
  const port = new SimPort(shown, { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: citySetting(shown).view });
  const run = (sek: number, bis = (): boolean => false): number => { let t = 0; for (; t < sek && !bis(); t += 1 / 15) w.step(1 / 15), port.tick(); return t; };
  run(3);
  const nah = hölzer().map((h, i) => [i, Math.hypot(h.x + 270, h.z + 14), h] as const).filter(([, , h]) => !h.mütze).sort((a, b) => a[1] - b[1]).map(([i]) => i);
  const tipp = (i: number) => port.ask({ kind: 'baum', at: hölzer()[i]! }), kühl = w.people.list.find((p) => p.name === KÜHL)!;
  const zünde = (i: number): void => { for (let n = 0; n < 3; n++) tipp(i), run(0.2); };
  const wer = [...port.people()].find((id) => port.body(id)?.it === kühl)!;
  return { w, port, run, nah, tipp, kühl, zünde, grüßt: () => port.ask({ kind: 'grüßen', who: wer }).text };
};
const fertig = (w: World, i: number): boolean => (lage(w, i).mütze ?? -1) >= 0;

test('Kühl bringt Eistee: Die Flamme trinkt, hickst, und geht am Eiswürfel aus. Danach steht Kühl wieder am Tresen', () => {
  const { w, run, nah: [a], kühl, zünde } = spiel(11), vorher = { within: kühl.within, visible: kühl.visible, x: kühl.x, z: kühl.z };
  assert.ok(vorher.within && !vorher.visible, 'sie ist drinnen');
  alsNächstes(w, 'eistee');
  zünde(a!);
  let trank = false, kraft = 9, hickste = false, strahlte = false, steckte = false;
  const t = run(80, () => {
    const q = eistees(w)[0], l = lage(w, a!);
    if (q?.trinkt) trank = true, (kraft = Math.min(kraft, l.kraft));
    hickste ||= q?.hicks != null;
    strahlte ||= !!q?.trifft;
    steckte ||= (q?.würfel ?? 0) > 0.8;
    return !l.stufe;
  });
  assert.ok(trank && hickste && strahlte && steckte, `${trank} ${hickste} ${strahlte} ${steckte}`);
  assert.equal(kraft, 1, 'vom Trinken wird sie nicht kleiner');
  assert.ok(t > 28 && t < 50, `${t}`);
  assert.equal(lage(w, a!).wer, 'leute');
  assert.ok(eistees(w)[0]!.flog! >= 0.4, 'erst trifft der Eiswürfel, dann geht sie aus');
  run(20, () => fertig(w, a!));
  run(60, () => !einsatz(w).size);
  assert.deepEqual({ within: kühl.within, visible: kühl.visible, x: kühl.x, z: kühl.z }, vorher);
  assert.equal(kühl.hold, '');
  assert.equal(eistees(w).length, 0);
});

test('Ein Tipp auf Kühl lässt sie sofort pusten, ein zweiter löst den Eiswürfel', () => {
  const dauer = [true, false].map((hilft) => {
    const { w, run, nah: [a], zünde, grüßt } = spiel(11), sagte = new Set<string | undefined>();
    alsNächstes(w, 'eistee');
    zünde(a!);
    const t = run(80, () => { const q = eistees(w)[0]; if (hilft && (q?.trinkt || (q?.würfel ?? 0) > 0.5)) sagte.add(grüßt()); return !lage(w, a!).stufe; });
    if (hilft) assert.deepEqual([...sagte], ['Backen dick, und pusten!', 'Plopp! Der Eiswürfel ist frei!']);
    return t;
  });
  assert.ok(dauer[0]! < dauer[1]! - 8, dauer.join(' '));
});

test('Zwei Feuer zugleich: Jedes bekommt ein anderes Mittel', () => {
  const { w, run, nah, zünde } = spiel(11), sah: string[] = [];
  for (const i of [nah[0]!, nah[30]!]) zünde(i);
  run(150, () => { if (schläuche(w).some((q) => q.strahlt) && !sah.includes('schlauch')) sah.push('schlauch'); if (eistees(w).some((q) => q.strahlt) && !sah.includes('eistee')) sah.push('eistee'); return fertig(w, nah[0]!) && fertig(w, nah[30]!); });
  assert.deepEqual(sah, ['schlauch', 'eistee']);
  assert.ok(fertig(w, nah[30]!));
});

test('Ist Kühl unterwegs, kommt etwas anderes. Nachts steht sie dafür auf und legt sich danach wieder hin', () => {
  for (const stunde of [23.5, 11]) {
    const { w, run, nah: [a], zünde, kühl } = spiel(stunde), nacht = stunde > 20;
    if (!nacht) kühl.lift = 1;
    alsNächstes(w, 'eistee');
    zünde(a!);
    let tee = false, leute = 0;
    run(90, () => { tee ||= eistees(w).length > 0; leute = Math.max(leute, dabei(w)); return fertig(w, a!); });
    assert.equal(tee, nacht, `${stunde}`);
    assert.ok(fertig(w, a!), `${stunde}`);
    if (!nacht) continue;
    assert.equal(leute, 2, 'nachts sind sie nur zu zweit');
    run(60, () => !einsatz(w).size);
    assert.ok(kühl.inside && !kühl.awake && !kühl.hold);
  }
});

test('Wirft das Kind die ganze Zeit mit, geht es auch gut aus, und den letzten Treffer setzt der Eistee', () => {
  const { w, run, nah: [a], zünde, tipp } = spiel(11);
  alsNächstes(w, 'eistee');
  zünde(a!);
  const t = run(80, () => { tipp(a!); return !lage(w, a!).stufe; });
  assert.ok(t < 45, `${t}`);
  assert.equal(lage(w, a!).wer, 'leute');
  run(20, () => fertig(w, a!));
  assert.ok(fertig(w, a!));
});

test('Überall im Wald, wo es brennen kann: Es kommt immer etwas, und niemand bleibt stecken', () => {
  const alle = spiel(12).nah;
  for (const k of [15, 75, 120, 160, 210]) {
    const { w, run, zünde } = spiel(12), i = alle[k]!;
    alsNächstes(w, 'eistee');
    zünde(i);
    run(110, () => fertig(w, i));
    assert.ok(fertig(w, i), `Holz ${i}`);
    run(90, () => !einsatz(w).size);
    assert.equal(einsatz(w).size, 0, `Holz ${i}`);
  }
});

test('Gehen mitten im Eistee alle Hölzer an, geht es weiter wie sonst, und am Ende ist alles aus und jeder daheim', () => {
  const { w, run, nah: [a], zünde, kühl } = spiel(11);
  alsNächstes(w, 'eistee');
  zünde(a!);
  run(30, () => !!eistees(w)[0]?.trinkt);
  assert.ok(eistees(w)[0]?.trinkt);
  zündeAlle(w);
  let zugleich = 0;
  run(900, () => { zugleich = Math.max(zugleich, dabei(w)); return alle(w) === null && !einsatz(w).size; });
  assert.equal(alle(w), null);
  assert.equal(einsatz(w).size, 0);
  assert.ok(zugleich <= 20, `${zugleich}`);
  assert.equal(eistees(w).length, 0);
  // Inzwischen kann es Abend sein: Sie steht am Tresen oder schläft, hat aber keinen Krug mehr.
  run(20, () => !kühl.visible);
  assert.ok(!kühl.visible && (kühl.inside || !!kühl.within));
  assert.equal(kühl.hold, '');
});
