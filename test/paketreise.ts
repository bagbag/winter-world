import assert from 'node:assert/strict';
import { network } from '../src/regions/network.ts';
import { World } from '../src/sim/world.ts';
import { LEGS } from '../src/sim/workshop.ts';
import type { Eye } from '../src/view/cabin/types.ts';
import { imPaket } from '../src/view/mittendrin/paket.ts';
import type { Bühne } from '../src/view/mittendrin/quelle.ts';

const nichts = () => {};
/** Fährt mit und schreibt auf, was bei offenem Schleier zu sehen war */
function reise(w: World, calm: boolean) {
  let dunkel = 0, lang = 0, hell = 0;
  const b = { calm: () => calm, hoch: () => false, rider: nichts, sieht: () => true, eile: (bis?: () => boolean) => { const rate = w.dayRate; w.dayRate = 0; for (let i = 0; i < 150 && !bis?.(); i++) w.step(1 / 30); w.dayRate = rate; } } as unknown as Bühne;
  const q = imPaket(b), out = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 } as Eye, wo: string[] = [], ids = new Set<number>();
  for (let i = 0; i < 30 * 200; i++) {
    w.step(1 / 30);
    if (!q(w, out)) return { wo, ids, hell, lang };
    if (out.veil! > 0.5) lang = Math.max(lang, ++dunkel);
    else {
      dunkel = 0;
      hell += 1 / 30;
      const p = w.parcels.list.filter((r) => { const [x, y, z] = w.parcels.position(r); return Math.hypot(x - out.x, y - out.y, z - out.z) < 9; }).find((r) => r === w.workshop.wunsch.gift), s = p ? (p.state === 'werk' ? LEGS[p.leg]!.id : p.state) : 'tür';
      if (p) ids.add(p.id);
      if (wo.at(-1) !== s) wo.push(s);
    }
  }
  assert.fail(`kein Ende: ${wo.join(' ')}`);
}

/** Vom Brief bis zur Tür, dasselbe Geschenk, jede Station einmal und in Reihenfolge */
export function prüfeReise(stunde: number, calm: boolean, fahrten: number): void {
  const w = new World(network.lines[0]!.trains);
  w.hour = stunde;
  for (let i = 0; i < 90; i++) w.step(1 / 30);
  for (let mal = 0; mal < fahrten; mal++) {
    const { wo, ids, hell, lang } = reise(w, calm), name = `${stunde} ${mal}: ${wo.join(' ')}, ${hell.toFixed(0)} s, dunkel ${lang}`;
    const folge = [...LEGS.map((l) => l.id), 'band', 'waggon', 'halle', 'wagen', 'getragen', 'haustür', 'tür'], stellen = wo.map((s) => folge.indexOf(s));
    assert.equal(ids.size, 1, name);
    assert.deepEqual(stellen, [...stellen].sort((a, b) => a - b), name);
    for (const s of ['d1', 'd2', 'c8', 'a1', 'a2', 'a3', 'band', 'waggon', 'tür']) assert.ok(wo.includes(s), `${name}: ${s} fehlt`);
    assert.ok(calm || wo.some((s) => s === 'rutsche2' || s === 'ballon'), name);
    assert.ok(hell > 50 && hell < 125, name);
  }
}
