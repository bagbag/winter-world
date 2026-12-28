/** Gemeinsam für life.test.ts und life-sprung.test.ts: Welt zu einer Stunde, Zeit vergehen lassen, Leute überwachen */
import assert from 'node:assert/strict';
import { HOUR } from '../src/sim/visit.ts';
import { World } from '../src/sim/world.ts';

export const world = (day: number, hour: number): World => {
  const w = new World();
  w.day = day;
  w.hour = hour;
  return w;
};
export const hours = (n: number) => Math.round(n * HOUR * 30);
export const run = (w: World, h: number, each?: () => void) => {
  for (let i = 0; i < hours(h); i++) {
    w.step(1 / 30);
    if (i % 15 === 0) each?.();
  }
};
export const trace = (w: World) => w.people.list.map((p) => `${p.x.toFixed(4)},${p.z.toFixed(4)},${p.pose},${p.note}`).join('|');

/** Wacht darüber, dass niemand feststeckt, jeder Platz einem gehört und niemand im anderen steht. */
export function watch(w: World): () => void {
  const P = w.people, seat = new Map<string, { id: number; t: number }>(), pos = new Map<number, { x: number; z: number; t: number }>(), close = new Map<number, number>();
  return () => {
    const at = `Tag ${w.day}, ${w.hour.toFixed(2)} Uhr`, holds = new Map<number, string>();
    for (const [id, r] of P.visits.rooms)
      r.seats.forEach((p, i) => {
        const key = `${id}#${i}`, o = seat.get(key);
        if (!p) return void seat.delete(key);
        if (o?.id !== p.id) seat.set(key, { id: p.id, t: w.time });
        else assert.ok(w.time - o.t < 500, `${at}: ${key} bleibt von ${p.name} belegt`);
        assert.ok(!p.inside, `${at}: ${p.name} ist daheim und belegt ${key}`);
        // Wer Zug fährt, belegt neben der Reise einen Warteplatz am Bahnsteig.
        const other = holds.get(p.id);
        assert.ok(!other || (id.startsWith('stadt/bahnhof:') && other.startsWith('stadt/bahnhof:')), `${at}: ${p.name} belegt ${key} und ${other}`);
        holds.set(p.id, id);
      });
    for (const p of P.list) {
      if (!p.visible || p.pose !== 'geh') {
        pos.delete(p.id);
        continue;
      }
      const o = pos.get(p.id);
      if (!o || Math.hypot(o.x - p.x, o.z - p.z) > 0.15) pos.set(p.id, { x: p.x, z: p.z, t: w.time });
      // Im Laternenumzug wartet einer auf den anderen.
      else assert.ok(w.time - o.t < 45, `${at}: ${p.name} steckt fest bei ${p.x.toFixed(1)},${p.z.toFixed(1)} (${p.note})`);
    }
    const standing = P.list.filter((p) => p.visible && p.pose !== 'geh' && p.speed < 0.1 && p.day);
    for (let i = 0; i < standing.length; i++)
      for (let k = i + 1; k < standing.length; k++) {
        const a = standing[i]!, b = standing[k]!, key = a.id * 1000 + b.id;
        const t = Math.hypot(a.x - b.x, a.z - b.z) < 0.27 && Math.abs(a.y - b.y) < 0.5 ? (close.get(key) ?? 0) + 0.5 : 0;
        close.set(key, t);
        assert.ok(t < 6, `${at}: ${a.name} (${a.note}) steht in ${b.name} (${b.note}) bei ${a.x.toFixed(1)},${a.z.toFixed(1)}`);
      }
  };
}
