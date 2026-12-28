import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shown } from '../src/shown.ts';
import { network } from '../src/regions/network.ts';
import { SimPort } from '../src/sim/port.ts';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';
import { fehlt, stelle, sucher, t, type Texte } from '../src/sprache/index.ts';

const tool = (await import(new URL('../tools/sprache.mjs', import.meta.url).href)) as { OFFEN: readonly string[]; auszüge(): readonly { text: string; sicher: boolean }[]; wörterbücher(): Promise<readonly { texte: Texte }[]>; vereint(b: readonly { texte: Texte }[]): Texte };

/** Alles, was die Welt der Oberfläche gerade zu lesen gibt */
function* gelesen(port: SimPort, w: World): Generator<string | null | undefined> {
  for (const id of port.people()) {
    const p = port.person(id)!;
    yield* [p.name, p.role, p.now, ...p.plan.map((s) => s.text), ...p.ties.map((s) => s.text)];
  }
  for (const id of port.vehicles()) {
    const v = port.vehicle(id)!;
    yield* [v.name, v.now];
  }
  for (const p of port.atlas.places) yield port.place(p.id)?.now;
  for (const h of port.happenings()) yield h.text;
  for (const s of port.stories()) yield* [s.title, s.open, ...s.beats.map((b) => b.text)];
  for (const e of w.chronicle.entries) yield e.text;
  for (const p of port.papers()) yield* [p.lead.text, ...p.items.map((i) => i.text), p.ad, p.forecast, p.sky];
}

/**
 * Lässt die ganze Welt acht Stunden laufen und übersetzt jeden Text, den sie zeigt. Findet, was tools/sprache.mjs im Quelltext
 * übersieht: gebildete Namen, Einzelwörter, leere Lücken. Je Datei eine Startzeit, mehr schafft ein Lauf nicht sicher in 10 Sekunden.
 * Solange in `OFFEN` etwas steht, macht Fehlendes nichts rot. Aufgezählt wird dann nur, was das Werkzeug nicht schon selbst nennt.
 */
export const achtStunden = (day: number, hour: number): Promise<void> => test(`Texte der Welt, Tag ${day} ab ${hour} Uhr`, { timeout: 60_000 }, async () => {
  stelle('en', tool.vereint(await tool.wörterbücher()));
  const w = new World(network.lines[0]!.trains), spot = { x: 200, y: 5, z: 30 };
  w.day = day;
  w.hour = hour;
  const port = new SimPort(new Shown(w), { touch: () => undefined, puff: () => undefined }, { panel: spot, levers: Array.from({ length: 5 }, () => spot), view: { min: 3, max: 166 } });
  const deutsch = new Set<string>(), lies = (l: Iterable<string | null | undefined>) => { for (const s of l) if (s) deutsch.add(s); };
  const { places, regions, things, finds, thread } = port.atlas;
  lies(regions.map((p) => p.name));
  lies(places.flatMap((p) => [p.name, p.text]));
  lies(things.flatMap((q) => [q.name, q.verb, ...(q.positions ?? []).map((p) => p.name)]));
  lies(finds.flatMap((f) => [f.name, f.text]));
  lies(thread.map((f) => f.word));
  const steps = Math.round(DAY_SECONDS / 3 / STEP);
  for (let i = 0; i < steps; i++) {
    w.step(STEP);
    if (i % 10 === 0) port.tick();
    if (i % 90 === 0) lies(gelesen(port, w));
  }
  assert.ok(deutsch.size > 500, `nur ${deutsch.size} Texte gelesen`);
  const kaputt = [...deutsch].flatMap((s) => [s, t(s)]).filter((s) => /undefined|NaN|\[object|\{\d+\}|\$\{/.test(s));
  assert.deepEqual(kaputt, []);
  if (!tool.OFFEN.length) return assert.deepEqual([...fehlt], []);
  const kennt = sucher(Object.fromEntries(tool.auszüge().filter((q) => q.sicher).map((q) => [q.text, q.text]))), neu = [...fehlt].filter((s) => kennt(s) === null).sort();
  console.log(`${deutsch.size} Texte gelesen, ${fehlt.size} ohne Englisch. Davon findet nur dieser Lauf ${neu.length}:\n${neu.map((s) => JSON.stringify(s)).join('\n')}`);
});
