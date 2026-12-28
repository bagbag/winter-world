import assert from 'node:assert/strict';
import { network } from '../src/regions/network.ts';
import type { Parcel, ParcelState } from '../src/sim/parcels.ts';
import { World } from '../src/sim/world.ts';
import { LEGS } from '../src/sim/workshop.ts';
import type { Eye } from '../src/view/cabin/types.ts';
import { imPaket } from '../src/view/mittendrin/paket.ts';
import type { Bühne } from '../src/view/mittendrin/quelle.ts';
import { houses } from '../src/world/layout.ts';

const nichts = () => {};
/** Fährt mit und schreibt auf, was bei offenem Schleier zu sehen war. `halt`: bricht ab, sobald das Päckchen dort ist. */
function reise(w: World, calm: boolean, halt?: ParcelState) {
  const { wunsch } = w.workshop;
  let dunkel = 0, lang = 0, hell = 0, kind = 0, ich: Parcel | null = null;
  const b = { calm: () => calm, hoch: () => false, rider: nichts, sieht: () => true, eile: (bis?: () => boolean) => { const rate = w.dayRate; w.dayRate = 0; for (let i = 0; i < 150 && !bis?.(); i++) w.step(1 / 30); w.dayRate = rate; } } as unknown as Bühne;
  const q = imPaket(b), out = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 } as Eye, wo: string[] = [], ids = new Set<number>(), alt = wunsch.reist;
  for (let i = 0; i < 30 * 200; i++) {
    w.step(1 / 30);
    if (!q(w, out)) return { wo, ids, hell, lang, kind, ich };
    // Das neue Päckchen, nicht das der vorigen Reise: Es kommt erst, wenn der Weg in die Fabrik frei ist.
    if (wunsch.reist !== alt) ich ??= wunsch.reist;
    if (out.veil! > 0.5) lang = Math.max(lang, ++dunkel);
    else {
      dunkel = 0;
      hell += 1 / 30;
      const p = w.parcels.list.filter((r) => { const [x, y, z] = w.parcels.position(r); return Math.hypot(x - out.x, y - out.y, z - out.z) < 9; }).find((r) => r === ich), s = p ? (p.state === 'werk' ? LEGS[p.leg]!.id : p.state) : 'tür';
      if (p) ids.add(p.id);
      if (wo.at(-1) !== s) wo.push(s);
      // Vor der Tür, und das Kind ist draußen
      const h = houses[ich?.house ?? 0]!;
      if (ich && wunsch.daheim?.house === ich.house && wunsch.draußen === 1 && Math.hypot(h.door[0] - out.x, h.door[1] - out.z) < 9) kind += 1 / 30;
      if (halt && p?.state === halt) return { wo, ids, hell, lang, kind, ich };
    }
  }
  assert.fail(`kein Ende: ${wo.join(' ')}`);
}
const welt = (stunde: number): World => {
  const w = new World(network.lines[0]!.trains);
  w.hour = stunde;
  for (let i = 0; i < 90; i++) w.step(1 / 30);
  return w;
};
/** Bricht nacheinander an diesen Stellen ab und startet neu. Die letzte Reise kommt an, und nur sie. `vorher` richtet die Welt ein. */
export function prüfeNeustart(stunde: number, halte: readonly ParcelState[], vorher: (w: World) => void = nichts): World {
  const w = welt(stunde);
  vorher(w);
  const alte = halte.map((halt) => reise(w, false, halt).ich!), { ich, kind, wo } = reise(w, false), name = `${stunde} nach ${halte.join(', ')}: ${wo.join(' ')}`;
  assert.ok(ich && !alte.includes(ich), name);
  assert.equal(w.workshop.wunsch.daheim?.house, ich.house, name);
  assert.ok(wo.includes('waggon') && wo.at(-1) === 'tür', name);
  assert.ok(kind > 5, `${name}, Kind ${kind.toFixed(1)} s zu sehen`);
  return w;
}

/** Vom Brief bis zur Tür, dasselbe Geschenk, jede Station einmal und in Reihenfolge */
export function prüfeReise(stunde: number, calm: boolean, fahrten: number): void {
  const w = welt(stunde);
  for (let mal = 0; mal < fahrten; mal++) {
    const { wo, ids, hell, lang, kind } = reise(w, calm), name = `${stunde} ${mal}: ${wo.join(' ')}, ${hell.toFixed(0)} s, dunkel ${lang}`;
    const folge = [...LEGS.map((l) => l.id), 'band', 'waggon', 'halle', 'wagen', 'getragen', 'haustür', 'tür'], stellen = wo.map((s) => folge.indexOf(s));
    assert.equal(ids.size, 1, name);
    assert.deepEqual(stellen, [...stellen].sort((a, b) => a - b), name);
    for (const s of ['d1', 'd2', 'c8', 'a1', 'a2', 'a3', 'band', 'waggon', 'tür']) assert.ok(wo.includes(s), `${name}: ${s} fehlt`);
    assert.ok(calm || wo.some((s) => s === 'rutsche2' || s === 'ballon'), name);
    assert.ok(kind > 5, `${name}: Kind nur ${kind.toFixed(1)} s zu sehen`);
    assert.ok(hell > 50 && hell < 125, name);
  }
}
