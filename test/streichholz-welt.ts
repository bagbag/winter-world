/** Eine Welt mit Wald zum Zündeln, für die Tests rund ums Löschen */
import assert from 'node:assert/strict';
import { network } from '../src/regions/network.ts';
import { NAME } from '../src/regions/streichholzwald/feuerwache/life.ts';
import { kranOrt, tauscher, trupps } from '../src/sim/holztausch.ts';
import { einsatz, funkenzug, geschafft, schläuche } from '../src/sim/loeschke.ts';
import { alle, brände, lage, tippt, wartetAlle, zündeAlle } from '../src/sim/streichholz.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
import type { Person } from '../src/sim/people.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { hölzer } from '../src/world/wald.ts';

export const spiel = (stunde: number) => {
  const w = new World(network.lines[0]!.trains), shown = new Shown(w), spot = { x: 384, y: -4, z: 33 };
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  w.events.auto = false;
  w.hour = stunde;
  const port = new SimPort(shown, { touch: () => {}, puff: () => {} }, { panel: spot, levers: Array(5).fill(spot), view: citySetting(shown).view });
  const run = (sek: number, bis = (): boolean => false): number => { let t = 0; for (; t < sek && !bis(); t += 1 / 15) w.step(1 / 15), port.tick(); return t; };
  run(3);
  const nah = hölzer().map((h, i) => [i, Math.hypot(h.x + 270, h.z + 14), h] as const).filter(([, , h]) => !h.mütze).sort((a, b) => a[1] - b[1]).map(([i]) => i);
  return { w, port, run, nah, l: w.people.list.find((p) => p.name === NAME)!, tipp: (i: number) => port.ask({ kind: 'baum', at: hölzer()[i]! }) };
};
export const zünde = ({ tipp, run }: ReturnType<typeof spiel>, i: number): void => { for (let n = 0; n < 3; n++) tipp(i), run(0.2); };
/** Wie `tippt`, aber es hat schon fast genug gebrannt: Der Zustand eines Holzes entsteht erst beim ersten Tipp. */
export function zündet(w: World, i: number, rest = 0.2): void {
  const { set } = Map.prototype;
  let b: Record<string, unknown> = {};
  Map.prototype.set = function (k: unknown, v: unknown) {
    if (k === i && v && typeof v === 'object' && 'zehrt' in v) b = v as typeof b;
    return set.call(this, k, v);
  };
  try {
    tippt(w, i);
  } finally {
    Map.prototype.set = set;
  }
  Object.assign(b, { stufe: 3, zeit: w.time - 300, aus: w.time + 0.3, geholt: w.time + 0.4, zehrt: w.time + 0.3, brannte: (b.zäh as number) + 24 * (1 - rest), trotz: 0 });
}
/** Was einen Trupp gerade voranbringt, gemessen von außen */
type Lage = { zeit: number; /** Bester Stand je Handgriff und je Weg. Nur wer weiter ist als je zuvor, kommt voran; hin und her zählt nicht. */ best: Map<string, number>; phase: string };
/** So lange darf ein Trupp höchstens nicht vorankommen. */
const GEDULD = 60;
/**
 * Nach jedem Schritt aufgerufen: Kein Trupp steht länger still, außer neben einer wirklichen Flamme oder im Hof, solange es überall noch brennt. Ob es
 * dort brennt, sieht er selbst nach und glaubt es nicht dem Trupp. Wer noch weit zu gehen hat, muss seinem Ziel dabei näher kommen. Niemand überlegt es
 * sich dauernd anders, und niemand springt durch den Wald. Rückgabe: die längste Pause bisher
 */
export function wächter(w: World): () => number {
  type Rolle = { reise: { teile: readonly (readonly (readonly [number, number])[])[]; k: number; lauf: { i: number } } | null; ziel: readonly [number, number] | null; fertig: boolean };
  const stand = new Map<unknown, Lage>(), ort = new Map<Person, { x: number; z: number; reise: unknown; zeit: number; oft: number; rolle: unknown }>();
  let längste = 0;
  return () => {
    const wer = tauscher(w) as ReadonlyMap<Person, Rolle>, flammen = [...brände(w)].filter(([, l]) => l.stufe === 3 || l.funke).map(([i]) => hölzer()[i]!);
    for (const t of trupps(w)) {
      const i = t.hölzer[0], [a] = t.leute, kran = kranOrt(t), hier = [i, t.vor?.i].flatMap((k) => (k === undefined ? [] : [hölzer()[k]!]));
      let o = stand.get(t);
      if (!o) stand.set(t, (o = { zeit: w.time, best: new Map(), phase: '' }));
      const was = [t.phase, i, t.vor?.i, t.vor?.phase, t.stücke.filter((q) => q.fach >= 0).length].join();
      // Mit jeder Fuhre beginnt alles von vorn.
      if (t.phase === 'lädt' && o.phase !== 'lädt') o.best.clear();
      o.phase = t.phase;
      let weiter = false;
      const besser = (k: string, v: number): void => { if (v > (o.best.get(k) ?? -Infinity) + 0.02) o.best.set(k, v), (weiter = true); };
      besser(`${was} t`, t.t), besser(`${was} vor`, t.vor?.t ?? 0), t.träger.forEach((q, n) => besser(`${was} ${n} ${q.platz} ${!!q.stück}`, q.t));
      for (const p of t.leute) {
        const r = wer.get(p);
        if (!r?.reise || einsatz(w).has(p)) continue;
        let { x, z } = p, rest = 0;
        for (const [px, pz] of [...r.reise.teile[r.reise.k]!.slice(r.reise.lauf.i), ...r.reise.teile.slice(r.reise.k + 1).flat()]) (rest += Math.hypot(px - x, pz - z)), ([x, z] = [px, pz]);
        besser(`${was} ${p.name} ${r.ziel}`, -Math.round(rest));
      }
      const brennt = flammen.some((h) => [...hier, kran, ...t.leute.slice(0, 1)].some((q) => Math.hypot(q.x - h.x, q.z - h.z) < 14)) || (t.phase === 'sammelt' && i === undefined && flammen.length > 0);
      if (weiter || brennt) o.zeit = w.time;
      längste = Math.max(längste, w.time - o.zeit);
      assert.ok(w.time - o.zeit < GEDULD, `Trupp ${t.nr} hängt in ${t.phase} an ${i} mit ${t.leute.length} Leuten, voraus: ${t.vor?.phase} ${t.vor?.i}, Feuer: ${t.feuer}, ${a?.name}: ${t.leute.map((p) => p.note).join(' / ')}`);
    }
    for (const [p, r] of wer) {
      const o = ort.get(p), neu = !o || w.time - o.zeit > 2;
      if (o && !r.fertig && o.rolle === r) assert.ok(Math.hypot(p.x - o.x, p.z - o.z) < 1.6, `${p.name} springt: ${p.note}`);
      const oft = (neu ? 0 : o.oft) + Number(o?.reise !== r.reise);
      assert.ok(oft < 10, `${p.name} weiß nicht, wohin: ${p.note}`);
      ort.set(p, { x: p.x, z: p.z, reise: r.reise, zeit: neu ? w.time : o.zeit, oft, rolle: r });
    }
    return längste;
  };
}
/** So viele löschen gerade. Wer heimgeht, zählt nicht mehr. */
export const dabei = (w: World): number => [...einsatz(w).values()].filter((f) => f.phase !== 'heim' && f.phase !== 'geht').length;
/** Bis alles versorgt ist und jeder wieder daheim. Rückgabe: wie viele höchstens halfen */
export const bisFertig = ({ w, run }: ReturnType<typeof spiel>): number => { let n = 0; run(900, () => { n = Math.max(n, dabei(w)); return alle(w) === null && !einsatz(w).size; }); assert.equal(alle(w), null); assert.equal(einsatz(w).size, 0); return n; };
/** Der ganze Wald brennt ab dieser Stunde: Es kommen höchstens zwanzig, und am Ende ist jedes versorgt. */
export const brenntGanz = (stunde: number): void => {
  const brennbar = hölzer().flatMap((h, i) => (h.mütze ? [] : [i]));
  const s = spiel(stunde), { w, run } = s, wo = new Map<unknown, readonly [number, number]>(), kam = new Map<unknown, readonly [number, number]>(), merkt = (): boolean => {
    for (const p of w.people.list) if (einsatz(w).has(p)) { if (!kam.has(p)) kam.set(p, wo.get(p)!); } else { const v = kam.get(p); if (v) assert.ok(Math.hypot(p.x - v[0], p.z - v[1]) < 1.5, `${p.name} steht nicht, wo er war`), kam.delete(p); wo.set(p, [p.x, p.z]); }
    return false;
  };
  merkt();
  assert.ok(zündeAlle(w));
  wartetAlle(w, 3);
  run(2.8, merkt);
  assert.equal([...brände(w)].filter(([, q]) => q.stufe).length, 0, 'es wartet auf die Kamera');
  run(15, merkt);
  assert.ok(Math.abs(w.hour - stunde) < 1, 'die Uhr läuft weiter wie immer');
  assert.ok(brennbar.filter((i) => lage(w, i).stufe === 3).length > brennbar.length * 0.9);
  assert.ok(!zündeAlle(w));
  let jubel = 0, leute = 0, gelöscht = 0;
  const weg = new Set<number>();
  run(900, () => {
    for (const [i, q] of brände(w)) if (q.aus < Infinity && !weg.has(i)) weg.add(i), q.wer === 'leute' && gelöscht++;
    if (geschafft(w)) jubel++, assert.ok(brennbar.every((i) => lage(w, i).stufe !== 3));
    merkt();
    leute = Math.max(leute, dabei(w));
    return alle(w) === null && !einsatz(w).size;
  });
  assert.ok(jubel > 5);
  assert.equal(alle(w), null);
  assert.equal(einsatz(w).size, 0);
  assert.equal(schläuche(w).length, 0);
  assert.ok(brennbar.every((i) => { const q = lage(w, i); return !q.stufe && !q.funke && (q.rest < 0.28 || q.mütze !== null || q.rest === 1); }), 'jedes hat seine Mütze, ist wieder blank oder ein Stummel');
  assert.ok(gelöscht > 15 && leute > 12 && leute <= 20, `${gelöscht} gelöscht, ${leute} Leute zugleich`);
  run(60, () => !funkenzug(w).lichter(w).length);
  assert.equal(funkenzug(w).lichter(w).length, 0);
  assert.ok(funkenzug(w).schlafen()!.every((n) => n > 0), 'in jeder Laterne schläft jemand');
};
