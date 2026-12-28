/* Welt und Helfer der Tests zum Leben in den Bücherkuppen. Mehrere Testdateien, damit jeder Lauf kurz bleibt. */
import assert from 'node:assert/strict';
import { lives } from '../src/regions/all-lives.ts';
import { plans } from '../src/regions/all-plans.ts';
import { life } from '../src/regions/buecherkuppen/life.ts';
import { plan } from '../src/regions/buecherkuppen/plan.ts';
import { addLife } from '../src/sim/lives.ts';
import type { Person } from '../src/sim/people.ts';
import { World } from '../src/sim/world.ts';
import { network } from '../src/regions/network.ts';
import { addRegion } from '../src/world/compose.ts';
import { decks, doorNode, heightAt, houses, poi, walk } from '../src/world/layout.ts';

if (!plans.buecherkuppen) addRegion({ houses, walk, poi, doorNode, decks }, plan, heightAt);
export const P = 'buecherkuppen/papiermuehle', D = 'buecherkuppen/druckerei', B = 'buecherkuppen/bibliothek';
/** Welt mit den Bücherkuppen, ruhiges Wetter, damit im Freien niemand heimgeschickt wird */
export function welt(hour: number, zuege = false): World {
  const w = new World(zuege ? network.lines[0]!.trains : []);
  if (!lives.buecherkuppen) addLife(w.people, plan, life);
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  // Der Zeitsprung stellt alle an ihren Platz.
  w.hour = hour;
  lauf(w, hour + 0.02);
  return w;
}
export function lauf(w: World, bis: number, je?: () => void): void {
  for (const tag = w.day; w.day === tag && w.hour < bis; ) {
    w.step(1 / 30);
    je?.();
  }
}
export const eigene = (w: World): Person[] => w.people.list.filter((p) => p.circle.region === 'buecherkuppen');
/** Wer war wo? „Name an Angebot“ */
export const merke = (w: World, da: Set<string>) => (): void => {
  for (const p of eigene(w)) if (p.aim && w.people.visits.at(p.aim).includes(p)) da.add(`${p.name} an ${p.aim}`);
};
export const waren = (da: ReadonlySet<string>, ...soll: readonly (readonly [string, string])[]): void => {
  for (const [wer, wo] of soll) assert.ok(da.has(`${wer} an ${wo}`), `${wer} war nicht an ${wo}`);
};

