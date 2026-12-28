import './nur-stadt.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEP, World } from '../src/sim/world.ts';
import { FIGUREN, type Haltung } from '../src/sim/spielnacht.ts';

const lagen = (w: World): Haltung[] => FIGUREN.map((_, i) => w.workshop.spiel.haltung(i));
const weit = (a: Haltung, b: Haltung): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('Zwei Nächte: Die Spielzeuge tanzen, erstarren vor Funzel und stehen morgens wieder im Regal', { timeout: 120_000 }, () => {
  const w = new World(), { spiel, elves } = w.workshop, funzel = elves.find((e) => e.name === 'Funzel')!;
  w.hour = 19;
  w.step(STEP);
  const daheim = lagen(w), gesehen = new Set<string>();
  let vor = daheim, starr: Haltung[] | null = null, stopps = 0, nah = 9;
  for (let i = 0; i < (2 * 660 - 60) / STEP; i++) {
    w.step(STEP);
    const h = lagen(w);
    h.forEach((p, k) => assert.ok(weit(p, vor[k]!) < 0.42, `${FIGUREN[k]!.kind} springt um ${w.hour.toFixed(2)} (${spiel.station})`));
    if (spiel.starr > 0.5) {
      if (!starr) stopps++;
      else h.forEach((p, k) => assert.deepEqual(p, starr![k], `${FIGUREN[k]!.kind} wackelt vor Funzel`));
      starr = h;
    } else starr = null;
    if (spiel.unterwegs && spiel.t > 0) for (const e of elves) if (!e.asleep && Math.abs(e.y - h[0]!.y) < 1.5) nah = Math.min(nah, Math.hypot(e.x - h[0]!.x, e.z - h[0]!.z));
    if (funzel.pose === 'pst') gesehen.add('pst');
    gesehen.add(spiel.station);
    vor = h;
    if (w.hour > 7 && w.hour < 22) assert.deepEqual(h, daheim, `nicht im Regal um ${w.hour.toFixed(2)}`);
  }
  for (const s of ['wach', 'sprung', 'unten', 'tanz', 'allein', 'küche', 'schoß', 'pst', 'getragen', 'abgestellt']) assert.ok(gesehen.has(s), `nie: ${s}`);
  assert.ok(stopps >= 3, `nur ${stopps} mal erstarrt`);
  assert.ok(nah > 0.7, `Teddy läuft in einen Wichtel: ${nah.toFixed(2)}`);
});

test('Jede Station lässt sich von außen beginnen, und ohne Freigabe geschieht nichts von selbst', () => {
  const w = new World(), { spiel } = w.workshop;
  spiel.frei = false;
  w.hour = 23;
  for (let i = 0; i < 40 / STEP; i++) w.step(STEP);
  assert.equal(spiel.station, 'regal');
  for (const s of ['wach', 'unten', 'tanz', 'allein', 'küche', 'schoß'] as const) {
    spiel.start(s);
    w.step(STEP);
    assert.equal(spiel.station, s);
    assert.ok(lagen(w).every((p) => [p.x, p.y, p.z, p.rx, p.ry, p.rz].every(Number.isFinite)));
  }
});

test('Nach einem Sprung der Uhr steht jedes Spielzeug dort, wo es hingehört', () => {
  const w = new World(), { spiel } = w.workshop;
  for (const [h, s] of [[0.5, 'tanz'], [3.5, 'schoß'], [9, 'regal']] as const) {
    w.hour = h;
    for (let i = 0; i < 0.5 / STEP; i++) w.step(STEP);
    assert.equal(spiel.station, s, `um ${h}`);
  }
});
