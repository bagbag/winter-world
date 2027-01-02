import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Own, Quality } from '../src/contract.ts';
import { gleich } from '../src/stufen.ts';
import { Stufe } from '../src/view/stufe.ts';

/** Bildpunkte je CSS-Pixel auf einem Bildschirm dieser Dichte */
const schirm = (dpr: number) => (o: Own): number => Math.min(dpr, { niedrig: 1, mittel: 1.25, hoch: 2, voll: Infinity }[o.pixel], o.dichte ?? Infinity);
const ratio = schirm(2), neu = (limit: Quality, s?: ReturnType<typeof speicher>, um = 0): Stufe => new Stufe(limit, ratio, s, um);
/** Grafikzeit eines Bildes in ms: `fest` unabhängig von der Auflösung, `punkte` bei zwei Bildpunkten je CSS-Pixel */
const grafik = (fest: number, punkte: number, dicht = ratio) => (o: Own): number => fest + punkte * (dicht(o) / 2) ** 2 * { niedrig: 1, mittel: 1.15, hoch: 1.7 }[o.effects] * (o.parts === 'niedrig' ? 1 : 1.15);
type Gerät = { readonly ms: (o: Own, t: number) => number; readonly js?: (o: Own, t: number) => number; readonly still?: (t: number) => boolean; readonly lädt?: (t: number) => boolean };
type Wechsel = [s: number, level: Own];
/** Spielt `sec` Sekunden ab, zurück kommen alle Wechsel mit ihrer Zeit. Die Dauer schwankt um ±5 %. */
function play(s: Stufe, sec: number, { ms, js = () => 5, still = () => true, lädt = () => false }: Gerät): Wechsel[] {
  const out: Wechsel[] = [];
  for (let t = 0; t < sec; ) {
    const r = js(s.level, t), raw = (Math.max(r, ms(s.level, t)) * (0.95 + zufall() * 0.1)) / 1000;
    t += raw;
    if (s.frame({ raw, js: r / 1000, still: still(t), lädt: lädt(t) })) out.push([Math.round(t), s.level]);
  }
  return out;
}
let saat = 7;
const zufall = (): number => (saat = (saat * 48271) % 2147483647) / 2147483647;
/** Speicher im Kopf. `stand` liest, was gemerkt ist. */
function speicher(alt?: string) {
  let v = alt ?? null;
  return { getItem: () => v, setItem: (_: string, neu: string) => void (v = neu), stand: () => JSON.parse(v ?? 'null') as { own: Own; warten: number; seit: number } | null };
}
const eintrag = (own: Own, warten = 20, seit = Date.now()): string => JSON.stringify({ own, warten, seit });
const TAG = 86400_000, niedrig = gleich('niedrig'), mittel = gleich('mittel');

test('Reicht die Grafik nicht, geht es nur so weit hinunter wie nötig, und scharf bleibt es vor allem anderen', () => {
  // „Hoch“ und „Mittel“ sind zu viel, die Auflösung nicht.
  const a = neu('hoch');
  play(a, 120, { ms: (o) => (o.effects === 'hoch' || o.parts === 'hoch' ? 45 : 30) });
  assert.equal(ratio(a.level), 2);
  assert.notEqual(a.level.effects, 'niedrig');
  // Hier muss auch Auflösung weg, aber nicht alle.
  const b = neu('mittel');
  play(b, 120, { ms: grafik(12, 34) });
  assert.ok(ratio(b.level) > 1 && ratio(b.level) < 2, JSON.stringify(b.level));
  assert.ok(grafik(12, 34)(b.level) < 37);
});

test('Bremst der Prozessor, bleibt das Bild scharf, und die Gegenprobe kommt je Besuch nur einmal', () => {
  for (const js of [5, 38]) {
    const s = speicher(), auto = neu('mittel', s), turns = play(auto, 290, { ms: () => 40, js: () => js });
    assert.deepEqual(auto.level, mittel);
    // Ist es offensichtlich, bleibt es bei einer Probe mit weniger Auflösung: Die braucht keine Vorbereitung.
    if (js > 30) assert.deepEqual(turns.map(([, o]) => o), [{ ...mittel, dichte: 1.25 }, mittel]);
    assert.ok(turns.length <= 3, `${turns.length} Wechsel`);
    assert.deepEqual(s.stand()!.own, mittel);
  }
});

test('Helfen weniger Bildpunkte nicht, aber weniger Dreiecke, bleibt es scharf', () => {
  const auto = neu('mittel');
  play(auto, 120, { ms: (o) => (o.parts === 'niedrig' ? 32 : 42) });
  assert.deepEqual([ratio(auto.level), auto.level.parts], [2, 'niedrig']);
});

test('Sieht das Warten auf die Grafik wie Rechnen aus, findet die Gegenprobe doch hinunter', () => {
  const ms = grafik(8, 40), auto = neu('mittel');
  play(auto, 60, { ms, js: (o) => ms(o) * 0.95 });
  assert.ok(ms(auto.level) < 38, JSON.stringify(auto.level));
});

test('Reicht eine Sprosse, bleibt es bei ihr', () => {
  const davor: Own = { ...mittel, shadow: 'niedrig' }, turns = play(neu('mittel', speicher(eintrag(davor))), 60, { ms: (o) => (o.effects === 'mittel' ? 37.8 : 32) });
  assert.deepEqual(turns.map(([, o]) => o), [{ ...davor, effects: 'niedrig' }]);
});

test('Geht es schon hinunter, dann bis zu ruhigen 30, und 28 oben sind kein Erfolg', () => {
  const ms = (o: Own): number => ({ 2: 47, 1.5: 35.5, 1.25: 30 }[ratio(o)] ?? 26), auto = neu('mittel');
  play(auto, 120, { ms });
  assert.ok(ms(auto.level) < 34, JSON.stringify(auto.level));
  assert.equal(play(neu('mittel'), 120, { ms: () => 35.5 }).length, 0);
});

test('Steht die Grafik am Takt von 60 Hz fest und sieht nach Rechnen aus, bleibt es doch nicht zäh', () => {
  for (let punkte = 28; punkte <= 90; punkte += 2) {
    const ms = (o: Own): number => Math.ceil(grafik(6, punkte)(o) / 16.7) * 16.7, auto = neu('mittel');
    play(auto, 120, { ms, js: (o) => ms(o) * 0.95 });
    assert.ok(ms(auto.level) < 34, `${punkte}: ${JSON.stringify(auto.level)}`);
  }
});

test('Sprossen, die auf diesem Bildschirm nichts ändern, zählen nicht', () => {
  const eins = schirm(1), auto = new Stufe('mittel', eins), turns = play(auto, 120, { ms: grafik(8, 140, eins) });
  assert.equal(eins(auto.level), 0.75);
  for (let i = 1; i < turns.length; i++) assert.ok(eins(turns[i]![1]) !== eins(turns[i - 1]![1]) || turns[i]![1].effects !== turns[i - 1]![1].effects);
});

test('Ruhige 28 bis 60 Bilder je Sekunde ändern nichts, bei jedem Takt', () => {
  for (const fps of [29, 30, 35, 42, 60, 90, 120]) for (const limit of ['mittel', 'hoch'] as const) {
    const s = speicher();
    assert.deepEqual(play(neu(limit, s), 300, { ms: () => 1000 / fps }), [], `${fps}/s`);
    assert.equal(s.stand(), null);
  }
});

test('Ein schwaches Tablet wird nach wenigen Sekunden flüssiger und beginnt beim nächsten Besuch dort', () => {
  // 75 bis 84 ms, jedes 20. Bild 234 ms
  let n = 0;
  const ms = (o: Own): number => (++n % 20 ? 1 : 3) * grafik(20, 50)(o), s = speicher(), auto = neu('mittel', s), turns = play(auto, 300, { ms });
  assert.ok(turns[0]![0] <= 5, `erst nach ${turns[0]![0]} s`);
  assert.ok(turns.length <= 5 && grafik(20, 50)(auto.level) < 37, JSON.stringify(turns));
  const dann = neu('mittel', s);
  assert.deepEqual(dann.level, auto.level);
});

test('Auch unter zwei Bildern je Sekunde kommt Hilfe, ein einzelnes langes Bild zählt nicht', () => {
  const auto = neu('mittel');
  play(auto, 30, { ms: grafik(100, 900) });
  assert.notDeepEqual(neu('mittel').level, auto.level);
  let n = 0;
  assert.deepEqual(play(neu('mittel'), 120, { ms: () => (++n % 10 ? 16 : 900) }), []);
});

test('Das Nachladen am Anfang senkt nichts, hält aber auch nicht ewig auf', () => {
  const laden = { ms: () => 16, js: (_: Own, t: number) => (t < 15 ? 60 : 8), lädt: (t: number) => t < 15 };
  assert.deepEqual(play(neu('mittel'), 120, laden), []);
  const auto = neu('hoch'), turns = play(auto, 60, { ms: () => 16, js: (o) => (o.parts === 'niedrig' ? 30 : 60), lädt: () => true });
  assert.ok(turns[0]![0] >= 20 && turns[0]![0] < 30, `${turns[0]![0]} s`);
});

test('Nach einem zähen Anfang erholt sich ein flottes Gerät Sprosse für Sprosse', () => {
  const auto = neu('mittel'), turns = play(auto, 120, { ms: (_, t) => (t < 9 ? 60 : 16) });
  assert.deepEqual(auto.level, mittel);
  assert.ok(turns.at(-1)![0] < 100, `erst nach ${turns.at(-1)![0]} s`);
});

test('Hinauf geht es möglichst unauffällig, ohne solchen Augenblick etwas später, und nie über die Obergrenze', () => {
  const s = (): Stufe => neu('mittel', speicher(eintrag({ ...mittel, shadow: 'niedrig' }))), ms = (): number => 16;
  const ruhig = play(s(), 120, { ms, still: (t) => t > 25 }), unruhig = play(s(), 120, { ms, still: () => false });
  for (const turns of [ruhig, unruhig]) assert.deepEqual(turns.map(([, o]) => o), [mittel]);
  assert.ok(ruhig[0]![0] >= 25 && ruhig[0]![0] < 30, `${ruhig[0]![0]}`);
  assert.ok(unruhig[0]![0] >= 35 && unruhig[0]![0] <= 40, `${unruhig[0]![0]}`);
});

test('Reicht es oben nicht, werden die Versuche immer seltener und enden schnell', () => {
  const turns = play(neu('mittel'), 3600, { ms: (o) => (o.effects === 'mittel' ? 42 : 16) }), up = turns.filter(([, o]) => o.effects === 'mittel').map(([t]) => t);
  assert.ok(up.length >= 3 && up.length <= 10, `${up.length} Versuche in einer Stunde`);
  for (let i = 2; i < up.length; i++) assert.ok(up[i]! - up[i - 1]! >= up[i - 1]! - up[i - 2]! - 2, `Abstände ${up}`);
  turns.forEach(([t, o], i) => o.effects === 'mittel' && assert.ok(turns[i + 1]![0] - t <= 4, `ab ${t} s zu lange zäh`));
});

test('Wechselnd schwere Gegenden und Hitze lassen nichts pendeln', () => {
  for (const limit of ['mittel', 'hoch'] as const)
    for (const schwer of [1.6, 2, 2.6])
      for (const dauer of [8, 20, 30, 90]) {
        const ms = grafik(8, 16), turns = play(neu(limit), 600, { ms: (o, t) => ms(o) * (t % (2 * dauer) < dauer ? schwer : 1) });
        assert.ok(turns.length <= 12, `${limit} ${schwer} ${dauer} s: ${turns.map(([t, o]) => `${t} ${ratio(o)} ${o.effects}`).join(', ')}`);
      }
});

test('Was vorhin nichts half, wird in der Hitze noch einmal versucht', () => {
  const auto = neu('mittel');
  play(auto, 60, { ms: () => 40 });
  assert.deepEqual(auto.level, mittel);
  play(auto, 60, { ms: (o) => Math.max(40, grafik(10, 60)(o)) });
  assert.ok(ratio(auto.level) < 2);
});

test('Ein gemerktes „niedrig“ kommt bei ruhigen 30 Bildern je Sekunde nach und nach wieder hinauf', () => {
  const s = speicher(eintrag(niedrig)), auto = neu('mittel', s), turns = play(auto, 300, { ms: () => 33 });
  assert.deepEqual(turns.map(([, o]) => [ratio(o), o.parts, o.effects, o.shadow].join(' ')), ['1.25 niedrig niedrig niedrig', '1.5 niedrig niedrig niedrig', '2 niedrig niedrig niedrig', '2 mittel niedrig niedrig', '2 mittel mittel niedrig', '2 mittel mittel mittel']);
  assert.ok(turns[0]![0] <= 25 && turns[5]![0] <= 90, `${turns.map(([t]) => t)}`);
  assert.deepEqual(s.stand()!.own, mittel);
});

test('Ein gescheiterter Versuch wird gemerkt, und der nächste Besuch wartet länger', () => {
  const s = speicher(eintrag(niedrig)), ms = (o: Own): number => (ratio(o) > 1 ? 45 : 30);
  let davor = 0;
  for (let i = 0; i < 3; i++) {
    const turns = play(neu('mittel', s), 150, { ms });
    assert.equal(turns.length, 2);
    assert.ok(turns[0]![0] > davor, `${turns[0]![0]} nach ${davor}`);
    davor = turns[0]![0];
  }
  assert.deepEqual([s.stand()!.own, s.stand()!.warten], [niedrig, 160]);
});

test('Wer mitten in einem Wechsel geht, beginnt beim nächsten Mal unten', () => {
  const s = speicher(), auto = neu('mittel', s), takt = { raw: 0.1, js: 0.005, still: true, lädt: false };
  while (!auto.frame(takt));
  assert.deepEqual(neu('mittel', s).level, auto.level);
  assert.notDeepEqual(auto.level, mittel);
  const t = speicher(eintrag(niedrig)), hinauf = neu('mittel', t);
  while (!hinauf.frame({ ...takt, raw: 0.03 }));
  assert.deepEqual([neu('mittel', t).level, t.stand()!.warten], [niedrig, 40]);
});

test('Was die frühere Automatik sich gemerkt hat, gilt weiter, nur ohne ihre lange Wartezeit', () => {
  for (const [stufe, q] of [['niedrig', niedrig], ['mittel', mittel], ['hoch', mittel]] as const) assert.deepEqual(neu('mittel', speicher(JSON.stringify({ stufe, warten: 640, seit: Date.now() - TAG }))).level, q);
  const seit = Date.now() - TAG, s = speicher(JSON.stringify({ stufe: 'niedrig', warten: 640, seit })), turns = play(neu('mittel', s), 40, { ms: () => 16 });
  assert.ok(turns[0]![0] <= 25);
  // Die Frist verlängert sich dabei nicht.
  assert.equal(s.stand()!.seit, seit);
});

test('Nach drei Tagen beginnt die Automatik von vorn, auch bei verstellter Uhr', () => {
  for (const seit of [Date.now() - 3 * TAG - 1, Date.now() + 60_000]) assert.deepEqual(neu('mittel', speicher(eintrag(niedrig, 640, seit))).level, mittel);
  assert.deepEqual(neu('mittel', speicher(eintrag(niedrig, 640, Date.now() - 2 * TAG))).level, niedrig);
});

test('Kaputtes im Speicher zählt als nichts gemerkt', () => {
  for (const alt of ['{', 'null', '7', '"niedrig"', '{"stufe":"niedrig","warten":20}', JSON.stringify({ stufe: 'voll', warten: 20, seit: Date.now() })]) assert.deepEqual(neu('mittel', speicher(alt)).level, mittel, alt);
});

test('Nach Bildverlusten gilt auch vom Gemerkten eine Stufe weniger, ohne dass der Abzug gemerkt wird', () => {
  const alt = eintrag(mittel), s = speicher(alt), auto = neu('hoch', s, 1);
  assert.deepEqual(auto.level, niedrig);
  play(auto, 200, { ms: () => 16 });
  assert.deepEqual(auto.level, mittel);
  assert.equal(s.getItem(), alt);
  assert.deepEqual(neu('mittel', speicher(eintrag({ ...mittel, effects: 'niedrig', dichte: 1.5 })), 1).level, niedrig);
});

test('Wer die Automatik neu wählt, beginnt von vorn', () => {
  const s = speicher(eintrag(niedrig, 80)), auto = neu('mittel', s);
  assert.deepEqual(auto.reset(), mittel);
  assert.equal(s.stand(), null);
});

test('Bleibt die Kamera unruhig, wartet der Weg zurück, aber nicht ewig', () => {
  const schärfer = (turns: Wechsel[]): number[] => turns.flatMap(([t, o], i) => (i && ratio(o) > ratio(turns[i - 1]![1]) ? [t - turns[i - 1]![0]] : []));
  for (const js of [5, 38]) {
    const auto = neu('mittel'), turns = play(auto, 60, { ms: () => 40, js: () => js, still: () => false });
    assert.deepEqual(auto.level, mittel);
    assert.ok(schärfer(turns).every((s) => s >= 10), `${js}: ${turns.map(([t]) => t)}`);
  }

});
