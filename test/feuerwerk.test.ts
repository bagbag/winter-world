import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLITZE, DAUER, FLOSS, PROGRAMM, RUHIG, blitzt, eigene, type Rakete } from '../src/sim/feuerwerk.ts';
import type { World } from '../src/sim/world.ts';
import { JE, rakete } from '../src/view/feuerwerk/arten.ts';
import { HÖCHSTENS } from '../src/view/feuerwerk/funken.ts';

const auf = (q: Rakete): number => q.ab + q.steigt;
/** Wie viele höchstens in einer Sekunde aufleuchten */
const dicht = (l: readonly Rakete[]): number => {
  const t = l.filter(blitzt).map(auf);
  return Math.max(0, ...t.map((a) => t.filter((b) => b >= a && b < a + 1).length));
};
/** Nur, was `eigene` liest */
const welt = (t: number): World => ({ events: { eigene: [] as Rakete[], t: { feuerwerk: t } } }) as unknown as World;
const auge = [-16, 40, 330] as const;
const nach = (x: number, y: number, z: number = FLOSS.z): { von: typeof auge; hin: [number, number, number] } => {
  const d = [x - auge[0], y - auge[1], z - auge[2]] as const, l = Math.hypot(...d);
  return { von: auge, hin: [d[0] / l, d[1] / l, d[2] / l] };
};

test('Nie leuchten mehr als drei in einer Sekunde auf, in der ruhigen Fassung keine', () => {
  assert.ok(dicht(PROGRAMM) <= BLITZE, `${dicht(PROGRAMM)} in einer Sekunde`);
  assert.equal(RUHIG.filter(blitzt).length, 0);
  assert.ok(RUHIG.every((q) => auf(q) < DAUER));
});
test('Auch wer ohne Pause tippt, bekommt nie mehr Aufleuchter, aber immer gleich eine Rakete', () => {
  const w = welt(0), los = (w.events as { t: Record<string, number> }).t;
  for (let t = 0; t < DAUER; t += 0.1) {
    los.feuerwerk = t;
    assert.ok(eigene(w, nach(10 * Math.sin(t), 45)));
  }
  const alle = [...PROGRAMM, ...w.events.eigene];
  assert.ok(dicht(alle) <= BLITZE, `${dicht(alle)} in einer Sekunde`);
  assert.ok(w.events.eigene.length > 60, `nur ${w.events.eigene.length} eigene`);
  assert.ok(w.events.eigene[0]!.ab < 0.01);
});
test('Ohne Aufleuchten fehlt genau der weiche Schein, auch bei eigenen Raketen', () => {
  // Sorte 2 ist der Schein, die Nachkommastelle der Zufall des Funkens.
  const schein = (q: Rakete): number => { const z = rakete(q, [0, 0, 0], [0, q.y, 0], 1); return Array.from({ length: z.length / JE }, (_, k) => z[k * JE + JE - 1]!).filter((a) => a >= 2).length; };
  const w = welt(10);
  eigene(w, nach(0, 45));
  const [q] = w.events.eigene;
  assert.equal(schein(q!), 1);
  assert.equal(schein({ ...q!, sanft: true }), 0);
  assert.ok(RUHIG.every((r) => schein(r) === 0));
});
test('Die eigene Rakete platzt genau dort, wo der Finger war', () => {
  const w = welt(10);
  assert.ok(eigene(w, nach(-40, 52)));
  const [q] = w.events.eigene;
  assert.ok(Math.abs(q!.x + FLOSS.x + 40) < 1e-6 && Math.abs(q!.y - 52) < 1e-6);
});
test('Ohne Feuerwerk, zu tief oder nach hinten gilt der Tipp wie sonst', () => {
  assert.equal(eigene(welt(-1), nach(0, 50)), false);
  assert.equal(eigene(welt(5), nach(0, 2)), false);
  assert.equal(eigene(welt(5), nach(0, 60, 500)), false);
  assert.equal(eigene(welt(5), { von: auge, hin: [1, 0, 0] }), false);
});
test('Alle Funken der Vorführung passen in den Vorrat, mit Luft für eigene Raketen', () => {
  const enden = PROGRAMM.map((q, i) => {
    const z = rakete(q, [0, 0, 0], [0, q.y, 0], i);
    return Array.from({ length: z.length / JE }, (_, k) => q.ab + z[k * JE + 3]! + z[k * JE + 7]!);
  });
  // Neu gefüllt wird, wenn eine abhebt.
  const meist = Math.max(...PROGRAMM.map(({ ab }) => PROGRAMM.reduce((n, q, i) => n + (q.ab <= ab ? enden[i]!.filter((e) => e > ab).length : 0), 0)));
  assert.ok(meist < HÖCHSTENS - 1500, `${meist} Funken zugleich`);
});
