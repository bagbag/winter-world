import assert from 'node:assert/strict';
import { network } from '../src/regions/network.ts';
import type { Parcel, ParcelState } from '../src/sim/parcels.ts';
import { World } from '../src/sim/world.ts';
import { LEGS, type V3 } from '../src/sim/workshop.ts';
import type { Eye } from '../src/view/cabin/types.ts';
import { paketreise } from '../src/view/mittendrin/paket.ts';
import type { Bühne } from '../src/view/mittendrin/quelle.ts';
import { hüpft } from '../src/view/workshop.ts';
import { houses } from '../src/world/layout.ts';

const nichts = () => {};
/** Seitenverhältnis je Haltung, jeweils ein schmales */
const QUER = 4 / 3, HOCHKANT = 0.46;
/** Liegt der Punkt im Bild? Wie in session.ts: 62° hoch, und die Fahrt schaut von sich aus 0,7 auf 12 Einheiten nach unten. */
function imBild(e: Eye, [x, y, z]: V3, hoch: boolean): boolean {
  const half = Math.tan((31 * Math.PI) / 180), s = Math.sin(e.heading), c = Math.cos(e.heading), pitch = Math.atan(Math.tan(e.pitch) - 0.7 / 12);
  const vor = (x - e.x) * s + (z - e.z) * c, quer = (x - e.x) * c - (z - e.z) * s, auf = y - e.y, tief = vor * Math.cos(pitch) + auf * Math.sin(pitch);
  return tief > 0 && Math.abs(quer) < tief * half * (hoch ? HOCHKANT : QUER) && Math.abs(auf * Math.cos(pitch) - vor * Math.sin(pitch)) < tief * half;
}
/** Geschenk und Stern. In der Fabrik steckt er rechts hinten im Karton, auf der Wendelrutsche dreht er sich mit, ausgepackt links neben dem Spielzeug. */
const zuSehen = (e: Eye, p: Parcel | null, w: World, hoch: boolean): boolean => {
  if (p) {
    const [x, y, z] = w.parcels.position(p);
    return imBild(e, [x, y + 0.3, z], hoch) && (p.state !== 'werk' || ['rohr', 'wendel'].includes(LEGS[p.leg]!.id) || [0, 0.55].every((dx) => imBild(e, [x + dx, y + 1.35, z - 0.4], hoch)));
  }
  const d = w.workshop.wunsch.daheim, h = d && houses[d.house]!;
  // Die Mitte des Sterns, ruhig und mitten im Sprung, und wie hoch seine Spitze reicht
  return !h || [-0.8, 0.3].every((q) => imBild(e, [h.door[0] + Math.cos(h.ry) * q + Math.sin(h.ry) * 0.5, h.y + 1.7 + hüpft(w.time - d.at), h.door[1] - Math.sin(h.ry) * q + Math.cos(h.ry) * 0.5], hoch));
};
/** Fährt mit und schreibt auf, was bei offenem Schleier zu sehen war. `halt`: bricht ab, sobald das Päckchen dort ist. */
function reise(w: World, calm: boolean, halt?: ParcelState, hoch = false) {
  const { wunsch } = w.workshop;
  let dunkel = 0, lang = 0, hell = 0, kind = 0, schnitte = 0, sprünge = 0, weg = 0, u = 0, seit = 0, stand = 0, stelle: V3 | null = null, war: { x: number; y: number; z: number } | null = null, ich: Parcel | null = null;
  const b = { calm: () => calm, hoch: () => hoch, sieht: () => true, eile: (bis?: () => boolean) => { const rate = w.dayRate; w.dayRate = 0; for (let i = 0; i < 150 && !bis?.(); i++) w.step(1 / 30); w.dayRate = rate; } } as unknown as Bühne;
  const q = paketreise(b), out = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 } as Eye, wo: string[] = [], alt = wunsch.reist;
  for (let i = 0; i < 30 * 200; i++) {
    w.step(1 / 30);
    if (!q(w, out)) return { wo, hell, lang, kind, schnitte, sprünge, stand, ich };
    // Das neue Päckchen, nicht das der vorigen Reise: Es kommt erst, wenn der Weg in die Fabrik frei ist.
    if (wunsch.reist !== alt) ich ??= wunsch.reist;
    if (ich?.state === 'werk') {
      // Es kommt voran, wenn es ein sichtbares Stück rollt oder daran gearbeitet wird. Aufrücken in der Schlange zählt nicht.
      const da = w.parcels.position(ich);
      if (stelle) weg += Math.hypot(da[0] - stelle[0], da[1] - stelle[1], da[2] - stelle[2]);
      stelle = da;
      if (!seit || weg > 3.5 || ich.u > u) [weg, seit] = [0, w.time];
      u = ich.u;
      stand = Math.max(stand, w.time - seit);
    }
    if (out.veil! > 0.5) lang = Math.max(lang, ++dunkel);
    else {
      if (dunkel || !war) schnitte++;
      else if (Math.hypot(out.x - war.x, out.y - war.y, out.z - war.z) > 0.5) sprünge++;
      dunkel = 0;
      war = { x: out.x, y: out.y, z: out.z };
      hell += 1 / 30;
      const p = ich && w.parcels.list.includes(ich) ? ich : null, s = !zuSehen(out, p, w, hoch) ? `verloren (${p ? `${p.state} ${LEGS[p.leg]?.id}` : 'tür'})` : !p ? 'tür' : p.state === 'werk' ? LEGS[p.leg]!.id : p.state;
      if (wo.at(-1) !== s) wo.push(s);
      // Vor der Tür, und das Kind ist draußen
      const h = houses[ich?.house ?? 0]!;
      if (ich && wunsch.daheim?.house === ich.house && wunsch.draußen === 1 && Math.hypot(h.door[0] - out.x, h.door[1] - out.z) < 9) kind += 1 / 30;
      if (halt && p?.state === halt) return { wo, hell, lang, kind, schnitte, sprünge, stand, ich };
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

/** Vom Brief bis zur Tür: das Geschenk immer im Bild, jede Station einmal und in Reihenfolge, und geschnitten wird nur, wo der Ort wechselt */
export function prüfeReise(stunde: number, calm: boolean, fahrten: number, hoch = false): void {
  const w = welt(stunde);
  for (let mal = 0; mal < fahrten; mal++) {
    const { wo, hell, lang, kind, schnitte, sprünge, stand } = reise(w, calm, undefined, hoch), name = `${stunde} ${mal}: ${wo.join(' ')}, ${hell.toFixed(0)} s, dunkel ${lang}`;
    const folge = [...LEGS.map((l) => l.id), 'band', 'waggon', 'halle', 'wagen', 'getragen', 'haustür', 'tür'], stellen = wo.map((s) => folge.indexOf(s));
    assert.ok(!wo.some((s) => s.startsWith('verloren')), name);
    assert.equal(sprünge, 0, name);
    assert.ok(stand < 12, `${name}: steht ${stand.toFixed(0)} s still`);
    assert.ok(calm || schnitte === 3, `${name}: ${schnitte} Einstellungen`);
    assert.deepEqual(stellen, [...stellen].sort((a, b) => a - b), name);
    for (const s of ['d1', 'd2', 'c8', 'a1', 'a2', 'a3', 'waggon', 'tür']) assert.ok(wo.includes(s), `${name}: ${s} fehlt`);
    assert.ok(calm || wo.some((s) => s === 'rutsche2' || s === 'ballon'), name);
    assert.ok(kind > 5, `${name}: Kind nur ${kind.toFixed(1)} s zu sehen`);
    assert.ok(hell > (calm ? 40 : 100) && hell < 160, name);
  }
}
