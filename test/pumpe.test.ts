// Rechenzeit: 25 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { network } from '../src/regions/network.ts';
import { alsNächstes, einsatz, löstPanne, pumpen, schläuche, szenen, wagenAnDerWache } from '../src/sim/loeschke.ts';
import { hand } from '../src/sim/loeschen/pumpe.ts';
import { alle, lage, tippt, zündeAlle } from '../src/sim/streichholz.ts';
import { World } from '../src/sim/world.ts';
import { hölzer } from '../src/world/wald.ts';
import { dabei } from './streichholz-welt.ts';

const spiel = (stunde: number) => {
  const w = new World(network.lines[0]!.trains);
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.events.auto = false;
  w.hour = stunde;
  const run = (sek: number, bis = (): boolean => false): number => { let t = 0; for (; t < sek && !bis(); t += 1 / 30) w.step(1 / 30); return t; };
  run(3);
  const nah = hölzer().map((h, i) => [i, Math.hypot(h.x + 270, h.z + 14), h] as const).filter(([, , h]) => !h.mütze).sort((a, b) => a[1] - b[1]).map(([i]) => i);
  const zünde = (i: number): void => { for (let n = 0; n < 3; n++) tippt(w, i), run(0.2); };
  const hilft = (): string | null => { const q = pumpen(w)[0]; return q ? löstPanne(w, { x: q.wagen.x, y: 0, z: q.wagen.z }) : null; };
  return { w, run, nah, zünde, hilft };
};
const fertig = (w: World, i: number): boolean => (lage(w, i).mütze ?? -1) >= 0;

test('Vier pumpen im Wechsel, das Wasser kommt in Stößen und hebt die Flamme vom Holz. Kleiner wird sie nur, wenn es sie trifft', () => {
  const { w, run, nah: [a], zünde } = spiel(11);
  alsNächstes(w, 'pumpe');
  zünde(a!);
  let klemmte = false, stöße = 0, zuvor = false, höchste = 0, weitester = 0, unten = 0, vorher = 1, grundlos = 0, zappelt = 0, steigt = [Infinity, 0];
  const t = run(80, () => {
    const q = pumpen(w)[0], l = lage(w, a!), rohr = schläuche(w).find((s) => s.stoß !== undefined);
    klemmte ||= !!q?.klemmt;
    if (rohr?.strahlt && !zuvor) stöße++;
    zuvor = !!rohr?.strahlt;
    if (rohr?.strahlt) unten = Math.max(unten, -rohr.neben.y), (steigt = [Math.min(steigt[0]!, -rohr.neben.y), Math.max(steigt[1]!, -rohr.neben.y)]);
    höchste = Math.max(höchste, l.gehoben);
    if (l.kraft < vorher - 0.02 && !stöße) grundlos++;
    vorher = l.kraft;
    for (const p of q?.pumper ?? []) if (p.fasst === 1) {
      const h = hand(q!.wagen, q!.kipp, p.ende, p.seite, 1);
      weitester = Math.max(weitester, Math.hypot(h.x - p.wer.x, h.z - p.wer.z));
      zappelt = Math.max(zappelt, p.wer.lift);
    }
    return !l.stufe;
  });
  assert.ok(klemmte, 'erst drücken alle zugleich');
  assert.ok(stöße > 15, `${stöße} Stöße`);
  assert.ok(steigt[0]! < 0.2 && unten > 3, `er steigt vom Fuß bis hinauf: ${steigt}`);
  assert.ok(höchste > 1, `sie reitet auf dem Wasser: ${höchste}`);
  assert.ok(zappelt > 0.2, `der Leichteste hängt in der Luft: ${zappelt}`);
  assert.ok(weitester < 0.55, `jeder reicht an seinen Griff: ${weitester}`);
  assert.equal(grundlos, 0);
  assert.ok(t > 28 && t < 50, `${t}`);
  assert.equal(lage(w, a!).wer, 'leute');
});

test('Wer im Takt mittippt, hilft: Sie sind früher fertig, und die Flamme fliegt höher', () => {
  const [ohne, mit] = [false, true].map((tippend) => {
    const { w, run, nah: [a], zünde, hilft } = spiel(11);
    alsNächstes(w, 'pumpe');
    zünde(a!);
    let n = 0, höchste = 0, sagte = '';
    const t = run(80, () => { if (tippend && n++ % 10 === 0) sagte += hilft() ?? ''; höchste = Math.max(höchste, lage(w, a!).gehoben); return !lage(w, a!).stufe; });
    return { t, höchste, sagte };
  });
  assert.ok(mit!.t < ohne!.t - 4, `${mit!.t} ${ohne!.t}`);
  assert.ok(mit!.höchste > ohne!.höchste + 0.2, `${mit!.höchste} ${ohne!.höchste}`);
  assert.match(mit!.sagte, /abwechselnd.*Und eins.*Höher/s);
});

test('Der Wagen steht an der Wache, ist nie zweimal da und kommt zurück, auch wenn gleich das nächste Feuer brennt', () => {
  const { w, run, nah: [a, b], zünde } = spiel(11), platz = wagenAnDerWache(w)!.wagen;
  let falsch = 0, zuvor = { x: platz.x, z: platz.z }, sprung = 0;
  const schau = (): void => {
    const alleWagen = [...pumpen(w), wagenAnDerWache(w)].filter((q) => q !== null), q = alleWagen[0]?.wagen;
    if (alleWagen.length !== 1) falsch++;
    if (q) (sprung = Math.max(sprung, Math.hypot(q.x - zuvor.x, q.z - zuvor.z))), (zuvor = { x: q.x, z: q.z });
  };
  alsNächstes(w, 'pumpe');
  zünde(a!);
  zuvor = { ...[...pumpen(w), wagenAnDerWache(w)].find((q) => q !== null)!.wagen };
  run(100, () => (schau(), fertig(w, a!)));
  run(3, () => (schau(), false));
  zünde(b!);
  zuvor = { ...[...pumpen(w), wagenAnDerWache(w)].find((q) => q !== null)!.wagen };
  run(120, () => (schau(), fertig(w, b!)));
  assert.ok(fertig(w, b!));
  run(120, () => (schau(), !einsatz(w).size));
  run(3, () => (schau(), false));
  const q = wagenAnDerWache(w)?.wagen;
  assert.ok(q && Math.hypot(q.x - platz.x, q.z - platz.z) < 0.05 && q.da === 1);
  assert.equal(falsch, 0);
  assert.ok(sprung < 0.7, `er springt nie: ${sprung}`);
});

test('Nachts und wenn niemand Zeit hat, kommt etwas anderes', () => {
  for (const [stunde, keiner] of [[23.5, false], [11, true]] as const) {
    const { w, run, nah: [a], zünde } = spiel(stunde);
    // Alle bis auf Löschke haben etwas anderes vor.
    if (keiner) for (const e of w.people.list) if (e.kind === 'mensch' && !e.name.includes('Löschke')) e.script = (function* () { for (;;) { e.lift = 0.4; yield; } })();
    alsNächstes(w, 'pumpe');
    zünde(a!);
    let pumpt = false;
    run(130, () => { pumpt ||= pumpen(w).length > 0; return !lage(w, a!).stufe; });
    assert.ok(!pumpt, `${stunde}`);
    assert.equal(lage(w, a!).stufe, 0, `${stunde}`);
  }
});

test('Überall im Wald, wo es brennen kann: Es kommt immer etwas, und niemand bleibt stecken', () => {
  const alleHölzer = spiel(12).nah;
  for (const k of [15, 75, 120, 160, 210]) {
    const { w, run, zünde } = spiel(12), i = alleHölzer[k]!;
    alsNächstes(w, 'pumpe');
    zünde(i);
    run(120, () => fertig(w, i));
    assert.ok(fertig(w, i), `Holz ${i}`);
    run(100, () => !einsatz(w).size);
    assert.equal(einsatz(w).size, 0, `Holz ${i}`);
    assert.ok(w.people.list.every((e) => e.hold !== 'zugseil'), `Holz ${i}`);
  }
});

test('Gehen mitten in der Fontäne alle Hölzer an, geht es weiter wie sonst, und am Ende ist alles aus und der Wagen steht an der Wache', () => {
  const { w, run, nah: [a], zünde } = spiel(11);
  alsNächstes(w, 'pumpe');
  zünde(a!);
  run(60, () => lage(w, a!).gehoben > 0.8);
  assert.ok(lage(w, a!).gehoben > 0.8);
  zündeAlle(w);
  let zugleich = 0;
  run(900, () => { zugleich = Math.max(zugleich, dabei(w)); return alle(w) === null && !einsatz(w).size; });
  assert.equal(alle(w), null);
  assert.equal(einsatz(w).size, 0);
  assert.ok(zugleich <= 20, `${zugleich}`);
  run(5);
  assert.equal(pumpen(w).length, 0);
  assert.equal(wagenAnDerWache(w)?.wagen.da, 1);
  assert.ok(w.people.list.every((e) => e.hold !== 'zugseil'));
});

test('Zwei Feuer, beide wollen die Pumpe: Es gibt nur einen Wagen, also löscht der zweite Trupp mit etwas anderem', () => {
  const { w, run, nah: [a, , , , , , , , , b], zünde } = spiel(11), pumpt = new Set<number>();
  for (const i of [a!, b!]) alsNächstes(w, 'pumpe'), zünde(i), run(3);
  run(150, () => { for (const q of szenen(w)) if (q.mittel === 'pumpe') pumpt.add(q.holz); return !lage(w, a!).stufe && !lage(w, b!).stufe; });
  assert.equal(pumpt.size, 1);
});
