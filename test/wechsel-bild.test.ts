import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eye, rund } from './wechsel-ansicht.ts';
import { eigene, fremde } from './wechsel-welt.ts';

const { Rolling } = await import('../src/view/rolling/fleet.ts');
const { FolkView } = await import('../src/view/folk/folk.ts');
const { outfitOf } = await import('../src/view/folk/outfit.ts');
const own = eigene().finish(), film = fremde().finish();

test('Züge und Autos stehen nach einem Wechsel, wo sie in der neuen Welt sind', () => {
  const a = new Rolling(own), b = new Rolling(film), at = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
  const bild = (r: InstanceType<typeof Rolling>): unknown => [r.lamps.map((l) => rund([l.x, l.z, l.r, l.power])), ...[...film.rail.trains.map((t) => t.name), ...film.ring.line.vehicles.map((v) => v.id)].map((id) => { const e = r.eye(id, { ...at }); return e && rund([e.x, e.y, e.z, e.heading]); })];
  a.update(own, 1 / 60, eye);
  const mittag = bild(a);
  a.update(film, 1 / 60, eye);
  b.update(film, 1 / 60, eye);
  assert.deepEqual(bild(a), bild(b));
  assert.notDeepEqual(bild(a), mittag);
  a.update(own, 1 / 60, eye);
  assert.deepEqual(bild(a), mittag);
});

test('Figuren gehen mit in die andere Welt, statt neu dazuzukommen', () => {
  const v = new FolkView(), blick = { camera: eye, height: 800 };
  const zahl = (): number => (v as unknown as { tracks: Map<object, unknown> }).tracks.size;
  own.people.list.forEach((p, i) => {
    const q = film.people.list[i]!;
    assert.deepEqual([q.name, q.coat, q.kind, q.size, q.id, !!q.pet], [p.name, p.coat, p.kind, p.size, i, !!p.pet]);
  });
  // Alle zeigen, damit jeder eine Figur hat.
  for (const w of [own, film]) for (const p of w.people.list) p.alpha = 1;
  v.update(own, [], () => 0, blick);
  const n = zahl();
  assert.ok(n >= own.people.list.length);
  for (const w of [film, own, film]) v.update(w, [], () => 0, blick);
  assert.equal(zahl(), n);
});

test('Wer in einer der Welten eine neue Mütze gekauft hat, trägt sie nur dort', () => {
  const v = new FolkView(), blick = { camera: eye, height: 800 };
  const i = own.people.list.findIndex((p) => p.name === 'Trödel-Trudi'), a = own.people.list[i]!, b = film.people.list[i]!;
  a.alpha = b.alpha = 1;
  a.hat = 0.1;
  b.hat = 0.6;
  const farbe = (w: typeof own): number | undefined => {
    v.update(w, [], () => 0, blick);
    return (v as unknown as { tracks: Map<object, { outfit: { hatColor?: number } }> }).tracks.get(w.people.list[i]!)!.outfit.hatColor;
  };
  const hier = farbe(own), dort = farbe(film);
  assert.equal(hier, outfitOf(a.name, { kid: a.kind === 'kind', coat: a.coat, hat: a.hat }).hatColor);
  assert.notEqual(hier, dort);
  assert.equal(farbe(own), hier);
  b.hat = 0.1;
  assert.equal(farbe(film), hier);
});

test('Jeder kann ins Nachthemd und zurück, auch wer darin zum ersten Mal zu sehen ist', async () => {
  const { einsatz } = await import('../src/sim/loeschke.ts'), w = eigene().finish(), blick = { camera: eye, height: 800 }, leute = w.people.list.filter((p) => p.kind !== 'fuchs');
  for (const p of w.people.list) p.alpha = 1;
  const wer = einsatz(w) as unknown as Map<object, { bett: boolean }>;
  for (const zuerst of [true, false]) {
    const v = new FolkView(), mantel = (p: object): string => (v as unknown as { tracks: Map<object, { outfit: { coat: string } }> }).tracks.get(p)!.outfit.coat;
    for (const nachts of [zuerst, !zuerst, zuerst, !zuerst]) {
      wer.clear();
      if (nachts) for (const p of leute) wer.set(p, { bett: true });
      v.update(w, [], () => 0, blick);
      assert.ok(leute.every((p) => mantel(p) === (nachts ? 'talar' : outfitOf(p.name, { kid: p.kind === 'kind', coat: p.coat, hat: p.hat }).coat)));
    }
  }
  wer.clear();
});
