// Rechenzeit: 30 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Takt } from '../src/sim/takt.ts';
import { einsatz } from '../src/sim/loeschke.ts';
import { dorthin, takeSeat } from '../src/ui/shell.ts';
import { LISTE } from '../src/view/mittendrin/ueberraschungen.ts';
import { spiel } from './ueberraschungen-welt.ts';

type Spiel = ReturnType<typeof spiel>;
const tippt = ({ port, view, kachel }: Spiel, bild: string) => takeSeat(port, view, kachel(bild));
const läuft = ({ w }: Spiel, bild: string): boolean => LISTE.find((q) => q.bild === bild)!.läuft(w);

const HIMMEL = ['polarlicht', 'sternregen', 'feuerwerk'];
test('Schnell auf alle Kacheln: nichts bricht, der ganze Himmel und die Laternen laufen zugleich, alles endet', () => {
  const s = spiel(12), { w, view } = s;
  for (let n = 0; n < 3; n++) for (const { bild } of LISTE) tippt(s, bild), s.run(1 / 15);
  s.run(4);
  for (const e of view.board()) assert.ok(!(e.läuft && e.later), e.picture);
  const t = spiel(12);
  for (const p of ['laternen', 'hölzer', ...HIMMEL]) tippt(t, p), t.run(0.2);
  t.run(3);
  for (const p of ['laternen', 'hölzer', ...HIMMEL]) assert.ok(läuft(t, p), p);
  // Wer löscht, trägt keine Laterne: Sonst käme der Umzug nie an.
  t.run(20, () => { for (const p of einsatz(t.w).keys()) assert.ok(!p.day?.call?.bleibt?.(), p.name); });
  assert.ok(Number.isFinite(t.rig.cam.position.x + w.hour));
});

test('Ein Sprung der Uhr nimmt den Kindern nicht die Laternen und Löschke nicht das Feuer', () => {
  const s = spiel(17), { w, port } = s;
  tippt(s, 'laternen');
  s.run(30);
  const kinder = w.people.list.filter((p) => p.day?.call?.bleibt?.()), wo = kinder.map((p) => [p.x, p.z] as const);
  assert.ok(kinder.length >= 8, `${kinder.length}`);
  port.ask({ kind: 'stunde', hour: 21 });
  s.run(1);
  kinder.forEach((p, i) => assert.ok(p.visible && p.hold === 'laterne' && Math.hypot(p.x - wo[i]![0], p.z - wo[i]![1]) < 4, p.name));
  s.run(200);
  assert.equal(w.events.procession, false, 'der Umzug kommt an');
  const f = spiel(16);
  tippt(f, 'hölzer');
  f.run(25);
  const helfer = [...einsatz(f.w).keys()];
  assert.ok(helfer.length > 0);
  f.port.ask({ kind: 'stunde', hour: 18 });
  f.run(1);
  assert.deepEqual(helfer.filter((p) => !einsatz(f.w).has(p)).map((p) => p.name), []);
});

test('Ein Tipp auf eine laufende fliegt hin und startet nichts neu; „Zurück“ führt an den Anfang', () => {
  const s = spiel(21), { w, view, rig } = s, anfang = { ...rig.shown };
  tippt(s, 'polarlicht');
  s.run(6);
  tippt(s, 'feuerwerk');
  s.run(6);
  const t = w.events.t.polarlicht!, hier = { ...rig.shown };
  assert.ok(s.kachel('polarlicht').läuft && s.kachel('feuerwerk').läuft);
  tippt(s, 'polarlicht');
  s.run(4);
  assert.ok(w.events.t.polarlicht! > t + 3 && w.events.t.feuerwerk! > 9);
  assert.equal(view.zeigtVor, 'polarlicht');
  assert.ok(Math.abs(rig.shown.dist - 200) < 1 && Math.abs(hier.x + 16) < 1);
  // Selbst geschaut: Sie lässt los, ein neuer Tipp holt sie zurück.
  rig.pan(300, 0);
  s.run(1);
  assert.equal(view.zeigtVor, null);
  tippt(s, 'polarlicht');
  s.run(4);
  assert.ok(Math.abs(rig.shown.x - 10) < 0.5);
  view.order({ kind: 'zurück' });
  view.order({ kind: 'zurück' });
  s.run(5);
  assert.ok(Math.hypot(rig.shown.x - anfang.x, rig.shown.z - anfang.z) < 1, 'zweimal zurück: dort, wo man anfangs war');
  // Von selbst gekommen gilt dasselbe.
  const u = spiel(23);
  u.w.events.trigger('polarlicht');
  u.run(1);
  assert.ok(u.kachel('polarlicht').läuft);
  tippt(u, 'polarlicht');
  u.run(1);
  assert.ok(u.w.events.t.polarlicht! > 1.9);
});

test('Die Kamera springt nie: nicht beim Start, nicht beim Wechsel mitten im Flug, nicht beim Folgen', () => {
  const s = spiel(17), { rig } = s, c = rig.cam.position;
  let alt = c.clone(), schlimm = 0, wann = '';
  let was = '';
  const je = (): void => { const d = c.distanceTo(alt) / Math.max(20, rig.shown.dist); if (d > schlimm) [schlimm, wann] = [d, was]; alt = c.clone(); };
  for (const [p, sek] of [['laternen', 1.2], ['polarlicht', 0.8], ['hölzer', 1.5], ['laternen', 5], ['feuerwerk', 6], ['laternen', 40]] as const) tippt(s, was = p), s.run(sek, je);
  assert.ok(schlimm < 0.35, `${schlimm.toFixed(2)} Abstände in einem Bild bei ${wann}`);
});

test('Der Anfang wartet auf die Kamera', () => {
  for (const p of ['katzenbesuch', 'tapp', 'tischgang', 'blase', 'schneerolle', 'baummütze', 'papierflieger']) {
    const s = spiel(10), t = (): number => s.w.events.auftritt?.t ?? [...s.w.events.szenen.values()][0]?.t ?? NaN;
    tippt(s, p);
    s.run(0.5);
    assert.ok(läuft(s, p) && t() === 0 && s.rig.flying, p);
    while (s.rig.flying) s.run(1 / 15);
    s.run(0.3);
    assert.ok(t() > 0 && t() < 0.5, `${p}: ${t()}`);
  }
});

test('Der Zufall wartet, bis alles Selbstgestartete vorbei ist, nicht nur das Letzte', () => {
  const { w } = spiel(21), takt = (w.events.takt = new Takt(w)), an = { a: true, b: true };
  let momente = 0;
  w.on((k) => { if (k === 'moment') momente++; });
  w.events.auto = true;
  takt.selbstGestartet(() => an.a);
  takt.selbstGestartet(() => an.b);
  an.b = false;
  w.viewer.look({ x: 0, y: 185, z: 340 }, { x: 0, z: -40 }, true);
  for (let i = 0; i < 4000; i++) w.time += 0.1, takt.step(0.1);
  assert.equal(momente, 0);
  an.a = false;
  for (let i = 0; i < 4000 && !momente; i++) w.time += 0.1, takt.step(0.1);
  assert.equal(momente, 1);
});

test('In ruhiger Darstellung bleibt der Himmel im Bild: Die Kamera sinkt nach der Landung nicht zum Boden', () => {
  const s = spiel(21);
  s.view.setup({ autoFilm: true, blur: 'dezent' }, true);
  tippt(s, 'polarlicht');
  s.run(8);
  assert.ok(!s.rig.flying && Math.abs(s.rig.shown.y - 34) < 1, `Höhe ${s.rig.shown.y}`);
});

test('Die Reise zu etwas Laufendem führt zu dessen Blick und startet nach dem Ende nichts neu', () => {
  const s = spiel(22);
  s.w.events.trigger('feuerwerk');
  s.run(1);
  const q = s.port.happenings().find((h) => h.id === 'feuerwerk')!;
  assert.deepEqual(dorthin(s.view, q), { kind: 'überraschung', was: 'feuerwerk' });
  s.w.events.t.feuerwerk = -1;
  assert.deepEqual(dorthin(s.view, q), { kind: 'reisen', to: q.at });
});
