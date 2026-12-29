/** Eine Welt mit Wald zum Zündeln, für die Tests rund ums Löschen */
import assert from 'node:assert/strict';
import { network } from '../src/regions/network.ts';
import { NAME } from '../src/regions/streichholzwald/feuerwache/life.ts';
import { einsatz } from '../src/sim/loeschke.ts';
import { alle } from '../src/sim/streichholz.ts';
import { Shown } from '../src/shown.ts';
import { SimPort } from '../src/sim/port.ts';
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
/** So viele löschen gerade. Wer heimgeht, zählt nicht mehr. */
export const dabei = (w: World): number => [...einsatz(w).values()].filter((f) => f.phase !== 'heim' && f.phase !== 'geht').length;
/** Bis alles versorgt ist und jeder wieder daheim. Rückgabe: wie viele höchstens halfen */
export const bisFertig = ({ w, run }: ReturnType<typeof spiel>): number => { let n = 0; run(900, () => { n = Math.max(n, dabei(w)); return alle(w) === null && !einsatz(w).size; }); assert.equal(alle(w), null); assert.equal(einsatz(w).size, 0); return n; };
