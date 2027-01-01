import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Quality } from '../src/view/engine.ts';
import { Stufe } from '../src/view/stufe.ts';

/** Spielt `sec` Sekunden ab. `fps` nennt die Bildrate je Stufe, zurück kommen alle Wechsel mit ihrer Zeit. */
function play(s: Stufe, sec: number, fps: (q: Quality, t: number) => number, still = (_: number): boolean => true): [number, Quality][] {
  const out: [number, Quality][] = [];
  for (let t = 0; t < sec; ) {
    const raw = 1 / fps(s.level, t);
    t += raw;
    if (s.frame(raw, still(t))) out.push([Math.round(t), s.level]);
  }
  return out;
}

test('Ein Ruckler beim Laden senkt die Stufe nur vorübergehend', () => {
  const s = new Stufe('hoch'), turns = play(s, 60, (_, t) => (t < 9 ? 20 : 60));
  assert.deepEqual(turns.map(([, q]) => q), ['mittel', 'hoch']);
  assert.equal(s.level, 'hoch');
});

test('Reicht die Karte nicht, werden die Versuche nach oben immer seltener', () => {
  const s = new Stufe('hoch'), turns = play(s, 3600, (q) => (q === 'hoch' ? 25 : 60)), up = turns.filter(([, q]) => q === 'hoch').map(([t]) => t);
  assert.ok(up.length >= 3 && up.length <= 10, `${up.length} Versuche in einer Stunde`);
  // Die Zeiten sind auf Sekunden gerundet.
  for (let i = 2; i < up.length; i++) assert.ok(up[i]! - up[i - 1]! >= up[i - 1]! - up[i - 2]! - 2, `Abstände ${up}`);
  // Jeder Versuch endet nach höchstens drei Sekunden.
  turns.forEach(([t, q], i) => q === 'hoch' && assert.ok(turns[i + 1]![0] - t <= 3, `ab ${t} s zu lange zäh`));
});

test('Hinauf geht es möglichst unauffällig, ohne solchen Augenblick etwas später, und nie über die Obergrenze', () => {
  const load = (_: Quality, t: number): number => (t < 9 ? 20 : 60);
  const ruhig = play(new Stufe('mittel'), 120, load, (t) => t > 35), unruhig = play(new Stufe('mittel'), 120, load, () => false);
  for (const turns of [ruhig, unruhig]) assert.deepEqual(namen(turns), ['niedrig', 'mittel']);
  assert.ok(ruhig[1]![0] >= 35 && ruhig[1]![0] < 40, `${ruhig}`);
  assert.ok(unruhig[1]![0] >= 40 && unruhig[1]![0] <= 50, `${unruhig}`);
});

test('Bei 30 bis 45 Bildern je Sekunde bleibt alles, wie es ist', () => {
  const s = new Stufe('hoch');
  assert.deepEqual(play(s, 300, () => 42), []);
});

/** Speicher im Kopf. `stand` liest, was gemerkt ist. */
function speicher(alt?: string) {
  let v = alt ?? null;
  return { getItem: () => v, setItem: (_: string, neu: string) => void (v = neu), stand: () => JSON.parse(v ?? 'null') as { stufe: Quality; warten: number; seit: number } | null };
}
const eintrag = (stufe: string, warten = 20, seit = Date.now()): string => JSON.stringify({ stufe, warten, seit });
const namen = (turns: [number, Quality][]): Quality[] => turns.map(([, q]) => q);
let saat = 7;
const zufall = (): number => (saat = (saat * 48271) % 2147483647) / 2147483647;
/** Bilder je Sekunde, wie sie auf einem Bildschirm mit 60 Hz ankommen: eine Mischung aus ganzen Takten */
const takt = (fps: number): number => 60 / (Math.floor(60 / fps) + (zufall() < (60 / fps) % 1 ? 1 : 0));
/** Das Galaxy Tab S8: 75 bis 84 ms, jedes 20. Bild 234 ms, „mittel“ noch langsamer */
function tablet(): (q: Quality) => number {
  let n = 0;
  return (q) => 1000 / ((++n % 20 === 0 ? 234 : 75 + zufall() * 9) * (q === 'niedrig' ? 1 : 1.31));
}

test('Ruhige 28, 30, 35 oder 42 Bilder je Sekunde ändern nichts', () => {
  for (const fps of [28, 30, 35, 42]) {
    const s = speicher();
    assert.deepEqual(play(new Stufe('mittel', s), 300, () => fps + zufall() - 0.5), [], `${fps}/s`);
    assert.equal(s.stand(), null);
  }
});

test('Macht die tiefere Stufe nichts flüssiger, geht es zurück und bleibt für diesen Besuch dabei', () => {
  for (const fps of [24, 25]) {
    const s = speicher(), auto = new Stufe('mittel', s);
    assert.deepEqual(namen(play(auto, 300, () => takt(fps))), ['niedrig', 'mittel'], `${fps}/s`);
    assert.equal(s.stand()!.stufe, 'mittel');
    assert.deepEqual(namen(play(new Stufe('mittel', s), 300, () => takt(fps))), ['niedrig', 'mittel']);
  }
});

test('Das Tablet ist nach wenigen Sekunden auf „niedrig“ und beginnt beim nächsten Besuch dort', () => {
  const s = speicher(), turns = play(new Stufe('mittel', s), 300, tablet());
  assert.deepEqual(namen(turns), ['niedrig']);
  assert.ok(turns[0]![0] <= 5, `erst nach ${turns[0]![0]} s`);
  const dann = new Stufe('mittel', s);
  assert.equal(dann.level, 'niedrig');
  assert.deepEqual(play(dann, 300, tablet()), []);
});

test('Wer während des Vorbereitens geht, beginnt nicht wieder oben', () => {
  const s = speicher(), auto = new Stufe('mittel', s);
  while (!auto.frame(0.1, true));
  assert.equal(new Stufe('mittel', s).level, 'niedrig');
});

test('Nach zähen Sekunden beim Laden findet ein schwaches Gerät beim nächsten Besuch doch nach unten', () => {
  const s = speicher(), schwach = (q: Quality) => (q === 'niedrig' ? 22 : 10), erst = new Stufe('mittel', s);
  play(erst, 120, (q, t) => (t < 10 ? 10 : schwach(q)));
  assert.equal(erst.level, 'mittel');
  const dann = new Stufe('mittel', s);
  play(dann, 120, schwach);
  assert.equal(dann.level, 'niedrig');
});

test('Ein flotter Rechner erholt sich von einem Aussetzer', () => {
  const s = speicher(), auto = new Stufe('mittel', s);
  play(auto, 300, (_, t) => (t > 60 && t < 66 ? 12 : 60));
  assert.equal(auto.level, 'mittel');
  assert.equal(new Stufe('mittel', s).level, 'mittel');
});

test('Wechselnd schwere Gegenden lassen die Stufe nicht pendeln', () => {
  const ms = (niedrig: number, mittel: number, hoch: number) => (q: Quality) => 1000 / { niedrig, mittel, hoch }[q];
  for (const limit of ['mittel', 'hoch'] as const)
    for (const schwer of [ms(24, 40, 48), ms(40, 60, 75), ms(39, 41, 43), ms(20, 24, 45)])
      for (const dauer of [20, 30, 90]) {
        const turns = play(new Stufe(limit), 600, (q, t) => (t % (2 * dauer) < dauer ? schwer(q) : ms(13, 16, 18)(q)));
        // Auf „hoch“ liegen zwei Stufen darunter, jede geht einmal hinunter, hinauf und wieder hinunter.
        assert.ok(turns.length <= (limit === 'mittel' ? 4 : 6), `${limit} ${dauer} s: ${turns.join(' ')}`);
      }
});

test('Schnelle Bilder aus der ruhigen Gegend davor lassen den Schritt nach unten nicht nutzlos aussehen', () => {
  const auto = new Stufe('hoch'), ms = (niedrig: number, mittel: number, hoch: number) => (q: Quality) => 1000 / { niedrig, mittel, hoch }[q];
  play(auto, 600, (q, t) => (t % 180 < 90 ? ms(24, 40, 48) : ms(13, 16, 18))(q));
  play(auto, 60, ms(24, 40, 48));
  assert.equal(auto.level, 'niedrig');
});

test('Bei ruhigen 30 Bildern je Sekunde kommt ein gemerktes „niedrig“ nach gut 20 s wieder hinauf', () => {
  const s = speicher(eintrag('niedrig')), turns = play(new Stufe('mittel', s), 300, () => 30);
  assert.deepEqual(namen(turns), ['mittel']);
  assert.ok(turns[0]![0] <= 25, `erst nach ${turns[0]![0]} s`);
  assert.equal(s.stand()!.stufe, 'mittel');
});

test('Schafft „mittel“ es nicht, bleibt es je Besuch bei einem Versuch, und der kommt immer später', () => {
  const s = speicher(eintrag('niedrig'));
  let davor = 0;
  for (let i = 0; i < 4; i++) {
    const turns = play(new Stufe('mittel', s), 300, (q) => (q === 'niedrig' ? 35 : 22));
    assert.deepEqual(namen(turns), ['mittel', 'niedrig']);
    assert.ok(turns[0]![0] > davor, `${turns[0]![0]} nach ${davor}`);
    davor = turns[0]![0];
  }
});

test('Ein gescheiterter Versuch kommt beim nächsten Besuch erst viel später wieder', () => {
  const s = speicher(eintrag('niedrig')), fps = (q: Quality) => (q === 'niedrig' ? 60 : 10);
  play(new Stufe('mittel', s), 30, fps);
  assert.deepEqual([s.stand()!.stufe, s.stand()!.warten], ['niedrig', 40]);
  const dann = new Stufe('mittel', s);
  assert.equal(dann.level, 'niedrig');
  assert.deepEqual(play(dann, 35, fps), []);
});

test('Ein gelungener Aufstieg wird gemerkt, ohne den Eintrag zu verlängern', () => {
  const seit = Date.now() - 86400_000, s = speicher(eintrag('niedrig', 20, seit));
  assert.deepEqual(namen(play(new Stufe('mittel', s), 60, () => 60)), ['mittel']);
  assert.deepEqual(s.stand(), { stufe: 'mittel', warten: 20, seit });
});

test('Nach drei Tagen beginnt die Automatik von vorn, auch bei verstellter Uhr', () => {
  for (const seit of [Date.now() - 3 * 86400_000 - 1, Date.now() + 60_000]) assert.equal(new Stufe('mittel', speicher(eintrag('niedrig', 640, seit))).level, 'mittel');
  assert.equal(new Stufe('mittel', speicher(eintrag('niedrig', 640, Date.now() - 2 * 86400_000))).level, 'niedrig');
});

test('Kaputtes oder Altes im Speicher zählt als nichts gemerkt', () => {
  for (const alt of ['{', 'null', '7', '"niedrig"', eintrag('voll'), '{"stufe":"niedrig","warten":20}']) assert.equal(new Stufe('mittel', speicher(alt)).level, 'mittel', alt);
  assert.equal(new Stufe('mittel', speicher(eintrag('hoch', 1e9))).level, 'mittel');
});

test('Nach Bildverlusten gilt auch vom Gemerkten eine Stufe weniger, ohne dass der Abzug gemerkt wird', () => {
  const alt = eintrag('mittel'), s = speicher(alt), auto = new Stufe('hoch', s, 1);
  assert.equal(auto.level, 'niedrig');
  play(auto, 120, () => 60);
  assert.equal(auto.level, 'mittel');
  assert.equal(s.getItem(), alt);
});

test('Wer die Automatik neu wählt, beginnt von vorn', () => {
  const s = speicher(eintrag('niedrig', 80)), auto = new Stufe('mittel', s);
  assert.equal(auto.reset(), 'mittel');
  assert.equal(s.stand(), null);
});

test('Bleibt die Kamera unruhig, wartet der Weg zurück, aber nicht ewig', () => {
  const auto = new Stufe('mittel');
  play(auto, 10, () => 25, () => false);
  assert.equal(auto.level, 'niedrig');
  play(auto, 15, () => 25, () => false);
  assert.equal(auto.level, 'mittel');
});
