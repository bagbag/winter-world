// Rechenzeit: 20 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { griffe } from '../src/regions/all-griffe.ts';
import { ABSTELL, FELD, MOTIVE, WEGE, ZEICHENSTIFT, bild, fahrplan, malt, steht, stiftAt, stiftSchritt } from '../src/regions/vorlaeufig/land/bild.ts';
import { fassAn } from '../src/sim/griffe.ts';
import { read, restore, snapshot } from '../src/sim/save.ts';
import { World } from '../src/sim/world.ts';

const DT = 1 / 30, STUNDE = 660 / 24;
const um = (stunde: number, tag = 3): World => { const w = new World(); w.day = tag; w.hour = stunde; return w; };
const tipp = (w: World): string => fassAn(w, ZEICHENSTIFT, { x: FELD.x, y: 0, z: FELD.z }, griffe.get(ZEICHENSTIFT)!);
/** Nur Uhr und Stift, wie `World.step` sie stellt */
const lauf = (w: World, sek: number, je: (t: number) => void = () => {}): void => {
  for (let i = 1; i <= sek * 30; i++) {
    w.time += DT;
    w.hour += DT * w.dayRate / STUNDE;
    if (w.hour >= 24) { w.hour -= 24; w.day++; }
    stiftSchritt(w, DT);
    je(i * DT);
  }
};
const striche = (w: World): number => { const b = bild(w), da = steht(b); return WEGE[b.motiv]!.striche.filter((_, i) => da(i)).length; };
const fertig = (w: World): boolean => { const b = bild(w); return b.bis === 1 && b.ab === 0 && b.gummi === 0 && !malt(b); };
/** Achtet darauf, dass nichts springt: der Stift nicht, sein Schwenk nicht, und das Motiv wechselt nur auf leerem Bogen. */
const wacht = (w: World) => {
  let vor = stiftAt(bild(w)), b = bild(w), n = striche(w);
  return () => {
    const jetzt = stiftAt(bild(w)), c = bild(w), m = striche(w);
    assert.ok(Math.hypot(jetzt.x - vor.x, jetzt.z - vor.z) < 3, `Sprung um ${w.hour}: ${JSON.stringify(vor)} ${JSON.stringify(jetzt)}`);
    assert.ok(Math.abs(jetzt.hebt - vor.hebt) < 1.01 && jetzt.hebt >= -1e-9 && jetzt.hebt <= 1 + 1e-9);
    assert.ok(Math.abs(c.gummi - b.gummi) < 0.2, `Schwenk springt um ${w.hour}`);
    assert.ok(c.motiv === b.motiv || (n <= 1 && m <= 1), `Motiv wechselt bei ${n} Strichen um ${w.hour}`);
    if (c.motiv === b.motiv) assert.ok(Math.abs(m - n) < 16, `${n} → ${m} Striche auf einmal um ${w.hour}`);
    [vor, b, n] = [jetzt, c, m];
  };
};
const PHASEN = { 'nachts fertig': 1, 'radiert morgens': 5.8, 'schwenkt um': 11.75, 'leer am Morgen': 6.8, 'malt morgens': 8.2, 'mittags fertig': 11.3, 'radiert mittags': 12.5, 'leer mittags': 13.55, 'malt nachmittags': 15, 'abends fertig': 20 } as const;

test('Ein Tipp in jeder Lage: Er rührt sich sofort, ist in höchstens 30 s fertig und springt danach bis übermorgen nie', () => {
  for (const [lage, stunde] of Object.entries(PHASEN)) {
    const w = um(stunde), je = wacht(w), vor = bild(w), leer = vor.ab === 1, wischt = fertig(w) || vor.gummi > 0 && !leer;
    let rührt = -1, ende = -1;
    tipp(w);
    lauf(w, 31, (t) => {
      je();
      const b = bild(w), s = stiftAt(b), a = stiftAt(vor);
      if (rührt < 0 && (Math.hypot(s.x - a.x, s.z - a.z) > 0.15 || Math.abs(b.gummi - vor.gummi) > 0.05)) rührt = t;
      if (ende < 0 && fertig(w)) ende = t;
    });
    assert.ok(rührt > 0 && rührt < 0.35, `${lage}: rührt sich erst nach ${rührt} s`);
    assert.ok(ende > (vor.bis < 1 && vor.bis > 0 ? 5 : 18) && ende < 30.5, `${lage}: fertig nach ${ende} s`);
    assert.equal(bild(w).motiv, wischt || leer ? (vor.motiv + 1) % MOTIVE.length : vor.motiv, lage);
    // Zurück im Fahrplan: Einen Tag später läuft er wieder nach der Uhr, nur mit einem anderen Bild.
    lauf(w, 660 * 1.5, je);
    const { motiv: _, ...rest } = bild(w), { motiv: __, ...plan } = fahrplan(w.day, w.hour);
    assert.deepEqual(rest, plan, lage);
  }
});

test('Durchtippen zeigt alle sechs Bilder, und wer ihn antreibt, wartet kürzer', () => {
  const w = um(10.95), gesehen = new Set([bild(w).motiv]), je = wacht(w), dauer: number[] = [];
  for (let k = 0; k < MOTIVE.length; k++) {
    let t = 0;
    tipp(w);
    if (k % 2) lauf(w, 1, je), tipp(w), lauf(w, 0.3, je), tipp(w), tipp(w), (t = 1.3);
    while (!fertig(w)) lauf(w, 0.1, je), assert.ok((t += 0.1) < 31);
    dauer.push(t);
    gesehen.add(bild(w).motiv);
  }
  assert.equal(gesehen.size, MOTIVE.length);
  assert.ok(Math.max(dauer[1]!, dauer[3]!, dauer[5]!) < 17 && Math.min(dauer[0]!, dauer[2]!) > 24, dauer.join(' '));
});

test('Hämmern mit zwanzig Tipps je Sekunde lässt nichts springen, und die Sätze passen', () => {
  const w = um(11.3), je = wacht(w), sagt = new Set<string>();
  lauf(w, 20, () => { sagt.add(tipp(w)); je(); });
  assert.ok(sagt.size >= 3, [...sagt].join(' | '));
  assert.match(tipp(um(9)), /malt sofort los/);
  assert.match(tipp(um(11.3)), /Weg damit/);
});

test('Sichern und Laden mitten im Malen, Wischen und Warten: Es geht genau dort weiter', () => {
  for (const nach of [0.2, 3, 12, 40]) {
    const w = um(11.3);
    tipp(w);
    lauf(w, nach);
    const v = new World();
    restore(v, read(JSON.parse(JSON.stringify(snapshot(w))))!);
    for (let i = 0; i < 60; i++) {
      const a = bild(w), b = bild(v);
      assert.equal(a.motiv, b.motiv);
      for (const k of ['ab', 'bis', 'gummi'] as const) assert.ok(Math.abs(a[k] - b[k]) < 1e-9, `${nach} s: ${k}`);
      assert.deepEqual(a.wisch, b.wisch);
      lauf(w, 0.5), lauf(v, 0.5);
    }
  }
  // Ohne Tipp steht nichts im Stand, und Unsinn schadet nicht.
  assert.ok(!('stift' in snapshot(um(9))));
  for (const stift of [7, {}, { versatz: 9 }, { versatz: 1, lauf: { was: 'fliegt' } }, { versatz: 0, lauf: { motiv: 2, was: 'malt', u: NaN, ab: 0, von: [0, 0], dreh: 0, tempo: 1, eile: 0 } }]) {
    const v = new World();
    restore(v, read({ ...JSON.parse(JSON.stringify(snapshot(um(9)))), stift })!);
    assert.equal(malt(bild(v)), true);
    assert.equal(bild(v).wisch, null);
  }
});

test('Uhr gestellt, vorgespult und angehalten: Das begonnene Bild wird fertig, dann gilt wieder der Fahrplan', () => {
  for (const [von, nach] of [[8, 12.6], [15, 7.4], [20, 5.8], [11.3, 23]] as const) {
    const w = um(von), je = wacht(w);
    tipp(w);
    lauf(w, 6, je);
    w.hour = nach;
    lauf(w, 25, je);
    assert.ok(fertig(w), `${von} → ${nach}`);
    lauf(w, 660, je);
    const { motiv: _, ...rest } = bild(w), { motiv: __, ...plan } = fahrplan(w.day, w.hour);
    assert.deepEqual(rest, plan);
  }
  const steht = um(9);
  steht.dayRate = 0;
  tipp(steht);
  lauf(steht, 25);
  assert.ok(fertig(steht));
});

test('Ohne Tipp folgt er allein der Uhr, und die Welt schiebt ihn an', () => {
  const w = um(9);
  for (let i = 0; i < 60; i++) w.step(DT);
  assert.deepEqual(bild(w), fahrplan(w.day, w.hour));
  tipp(w);
  const vor = bild(w).bis;
  for (let i = 0; i < 60; i++) w.step(DT);
  assert.ok(bild(w).bis > vor + 0.04);
  assert.deepEqual([stiftAt(fahrplan(1, 0)).x, stiftAt(fahrplan(1, 0)).z], [...ABSTELL]);
});
