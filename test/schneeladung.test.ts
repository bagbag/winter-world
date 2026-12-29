// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { alsNächstes, eimerketten, einsatz, eistees, pumpen, schläuche, schlittenAmKran, schneeladungen } from '../src/sim/loeschke.ts';
import { HASPEL } from '../src/sim/loeschen/schneeladung.ts';
import { alle, lage, zündeAlle } from '../src/sim/streichholz.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { hölzer } from '../src/world/wald.ts';
import { sein } from '../src/sim/loeschen/kerzenloescher.ts';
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
  const tipp = (i: number) => port.ask({ kind: 'baum', at: hölzer()[i]! }), haspel = w.people.list.find((p) => p.name === HASPEL)!;
  const zünde = (i: number): void => { for (let n = 0; n < 3; n++) tipp(i), run(0.2); };
  const wer = [...port.people()].find((id) => port.body(id)?.it === haspel)!;
  return { w, run, nah, tipp, haspel, zünde, grüßt: () => port.ask({ kind: 'grüßen', who: wer }).text };
};
const fertig = (w: World, i: number): boolean => (lage(w, i).mütze ?? -1) >= 0;

test('Haspel schleudert Schnee: Die Flamme wird Schneemann, niest, und geht am Klecks aus. Danach steht Haspel wieder auf dem Podest', () => {
  const { w, run, nah: [a], haspel, zünde } = spiel(11), vorher = { x: haspel.x, z: haspel.z, lift: haspel.lift };
  assert.ok(vorher.lift > 0, 'sie steht auf dem Podest');
  alsNächstes(w, 'schnee');
  zünde(a!);
  let flog = 0, zuvor = false, mann = false, nieste = false, steckte = false, höchste = 0, kraft = 1;
  const t = run(80, () => {
    const q = schneeladungen(w)[0], l = lage(w, a!);
    if (q?.flug && !zuvor) flog++;
    zuvor = !!q?.flug;
    if (flog === 1 && q?.flug) kraft = Math.min(kraft, l.kraft);
    mann ||= !!q && q.haube === 1 && q.zu === 0;
    nieste ||= q?.geniest != null;
    steckte ||= q?.hülle === 1;
    höchste = Math.max(höchste, haspel.lift);
    return !l.stufe;
  });
  assert.equal(flog, 3, 'zwei Ladungen und ein Klecks');
  assert.ok(mann && nieste && steckte, `${mann} ${nieste} ${steckte}`);
  assert.equal(kraft, 1, 'kleiner wird sie erst, wenn der Schnee oben ist');
  assert.ok(höchste > 1, `sie springt: ${höchste}`);
  assert.ok(Number.isFinite(haspel.y));
  assert.ok(t > 28 && t < 50, `${t}`);
  assert.equal(lage(w, a!).wer, 'leute');
  run(20, () => fertig(w, a!));
  run(90, () => !einsatz(w).size);
  run(1);
  assert.ok(Math.hypot(haspel.x - vorher.x, haspel.z - vorher.z) < 0.1 && haspel.lift === vorher.lift, `${haspel.x} ${haspel.z} ${haspel.lift}`);
  assert.equal(haspel.hold, '');
  assert.equal(schneeladungen(w).length, 0);
});

test('Der Schlitten steht immer am Kran, ist nie zweimal da, und Haspel bringt ihn zurück, auch wenn gleich das nächste Feuer brennt', () => {
  const { w, run, nah: [a, b], zünde } = spiel(11), platz = schlittenAmKran(w)!.schlitten!;
  const zahl = (): number => [...schneeladungen(w), schlittenAmKran(w)].filter((q) => q?.schlitten).length;
  let falsch = 0, zuvor = platz, sprung = 0;
  const schau = (): void => {
    if (zahl() !== 1) falsch++;
    const q = [...schneeladungen(w), schlittenAmKran(w)].find((o) => o?.schlitten)?.schlitten;
    if (q) (sprung = Math.max(sprung, Math.hypot(q.x - zuvor.x, q.z - zuvor.z))), (zuvor = q);
  };
  alsNächstes(w, 'schnee');
  zünde(a!);
  run(100, () => (schau(), fertig(w, a!)));
  // Mitten auf dem Heimweg brennt es wieder, und noch einmal kommt sie.
  run(4, () => (schau(), false));
  assert.equal(schlittenAmKran(w), null, 'sie zieht ihn noch');
  alsNächstes(w, 'schnee');
  zünde(b!);
  // Beim Anzünden vergeht eine gute halbe Sekunde.
  zuvor = schneeladungen(w).find((o) => o.schlitten)!.schlitten!;
  run(120, () => (schau(), fertig(w, b!)));
  assert.ok(fertig(w, b!));
  run(90, () => (schau(), !einsatz(w).size));
  run(3, () => (schau(), false));
  const q = schlittenAmKran(w)?.schlitten;
  assert.ok(q && Math.hypot(q.x - platz.x, q.z - platz.z) < 0.05 && q.da === 1);
  assert.equal(falsch, 0);
  assert.ok(sprung < 1.2, `er springt nie: ${sprung}`);
});

test('Ein Tipp auf Haspel bringt den Nachschlag sofort, und steckt sie im Schnee, schüttelt sie sich', () => {
  const dauer = [null, 'mann', 'hülle'].map((wann) => {
    const { w, run, nah: [a], zünde, grüßt } = spiel(11), sagte = new Set<string | undefined>();
    alsNächstes(w, 'schnee');
    zünde(a!);
    const t = run(80, () => { const q = schneeladungen(w)[0]; if (q && ((wann === 'mann' && q.haube === 1 && !q.zu && !sagte.size) || (wann === 'hülle' && q.hülle > 0.9 && !sagte.size))) sagte.add(grüßt()); return !lage(w, a!).stufe; });
    if (wann) assert.deepEqual([...sagte], [wann === 'mann' ? 'Nachschlag! Noch ein Löffel Schnee!' : 'Brrr! Einmal kräftig schütteln!']);
    return t;
  });
  assert.ok(dauer[1]! < dauer[0]! - 8 && dauer[2]! < dauer[0]! - 2, dauer.join(' '));
});

test('Fünf Feuer nacheinander: Jedes Mal kommt ein anderes Mittel', () => {
  const { w, run, nah, zünde } = spiel(11), sah: string[] = [];
  // An dem Holz neben der Wache käme der Kerzenlöscher.
  for (const i of [nah[0]!, nah[1]!, nah[12]!, nah[6]!, nah[4]!].map((q) => (q === sein() ? nah[9]! : q))) {
    const da = new Set<string>();
    zünde(i);
    run(120, () => { if (schläuche(w).length) da.add('schlauch'); if (eistees(w).length) da.add('eistee'); if (schneeladungen(w).length) da.add('schnee'); if (eimerketten(w).length) da.add('eimer'); if (pumpen(w).length) da.add('pumpe'), da.delete('schlauch'); return fertig(w, i); });
    run(90, () => !einsatz(w).size);
    sah.push([...da].join('+'));
  }
  assert.deepEqual(sah.sort(), ['eimer', 'eistee', 'pumpe', 'schlauch', 'schnee']);
});

test('Kurbelt Haspel gerade, kommt etwas anderes. Nachts steht sie dafür auf und legt sich danach wieder hin', () => {
  for (const stunde of [23.5, 11]) {
    const { w, run, nah: [a], zünde, haspel } = spiel(stunde);
    if (stunde === 11) haspel.script = (function* () { for (;;) { Object.assign(haspel, { pose: 'arbeit', lift: 0.4 }); yield; } })();
    run(0.2);
    alsNächstes(w, 'schnee');
    zünde(a!);
    let schnee = false;
    run(130, () => { schnee ||= schneeladungen(w).length > 0; return fertig(w, a!); });
    assert.equal(schnee, stunde > 20, `${stunde}`);
    assert.ok(fertig(w, a!), `${stunde}`);
    if (stunde < 20) continue;
    run(90, () => !einsatz(w).size);
    assert.ok(haspel.inside && !haspel.awake && !haspel.hold);
  }
});

test('Wirft das Kind die ganze Zeit mit, geht es auch gut aus, und den letzten Treffer setzt der Trupp', () => {
  const { w, run, nah: [a], zünde, tipp } = spiel(11);
  alsNächstes(w, 'schnee');
  zünde(a!);
  const t = run(80, () => { tipp(a!); return !lage(w, a!).stufe; });
  assert.ok(t < 50, `${t}`);
  assert.equal(lage(w, a!).wer, 'leute');
  run(20, () => fertig(w, a!));
  assert.ok(fertig(w, a!));
});

test('Überall im Wald, wo es brennen kann: Es kommt immer etwas, und niemand bleibt stecken', () => {
  const alle = spiel(12).nah;
  for (const k of [15, 75, 120, 160, 210]) {
    const { w, run, zünde } = spiel(12), i = alle[k]!;
    alsNächstes(w, 'schnee');
    zünde(i);
    run(110, () => fertig(w, i));
    assert.ok(fertig(w, i), `Holz ${i}`);
    run(90, () => !einsatz(w).size);
    assert.equal(einsatz(w).size, 0, `Holz ${i}`);
  }
});

test('Gehen mitten in der Schneeladung alle Hölzer an, geht es weiter wie sonst, und am Ende ist alles aus und jeder daheim', () => {
  const { w, run, nah: [a], zünde, haspel } = spiel(11);
  alsNächstes(w, 'schnee');
  zünde(a!);
  run(40, () => (schneeladungen(w)[0]?.hülle ?? 0) > 0.9);
  assert.ok(schneeladungen(w)[0]!.hülle > 0.9);
  zündeAlle(w);
  let zugleich = 0;
  run(900, () => { zugleich = Math.max(zugleich, dabei(w)); return alle(w) === null && !einsatz(w).size; });
  assert.equal(alle(w), null);
  assert.equal(einsatz(w).size, 0);
  assert.ok(zugleich <= 20, `${zugleich}`);
  run(5);
  assert.equal(schneeladungen(w).length, 0);
  assert.equal(haspel.hold, '');
  assert.ok(haspel.lift < 0.6);
});
