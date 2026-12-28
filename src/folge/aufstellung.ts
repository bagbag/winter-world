import type { XZ } from '../core/path.ts';
import { S_STATION, railLake, trafos, zebras } from '../world/layout.ts';
import type { World } from '../sim/world.ts';

/**
 * Die Aufstellung vor dem ersten Bild, wie im Theater: Wer die Geschichte trägt, steht bereit, danach geschieht alles wirklich.
 * So hängt kein Augenblick davon ab, wie sich die übrige Welt im Vorlauf entwickelt hat.
 */

/** Woraus rail.ts die Bremsfahrt rechnet: v² = 1,7 × Weg bis zum Halt. Der Test der Kapitel merkt, wenn sich das ändert. */
const BREMSE = 1.7;
/** So lange dauert eine Fahrt des Karussells, wie in market.ts. */
const FAHRT = 25;

/** Der Schienenbus hält in `sek` Sekunden am Bahnhof, bis dahin sieht man ihn einfahren. Wer ihm im Weg wäre, fährt weit weg am See. */
export function zugHält(w: World, sek: number): void {
  const { trains, zones } = w.rail, bus = trains.find((t) => t.kind === 'schienenbus')!;
  // Die Wurzel des Wegs nimmt beim Bremsen gleichmäßig ab.
  const weg = ((sek * Math.sqrt(BREMSE)) / 2 + Math.sqrt(0.12)) ** 2, v = Math.sqrt(BREMSE * weg);
  if (v > bus.vmax) throw new RangeError(`So lange bremst der Zug nicht: ${sek} s`);
  let see = railLake.len * 0.35;
  for (const t of trains) {
    // Der Güterzug steht an seinen Halten auf dem Ausweichgleis und lädt.
    if (t.kind === 'güter' && t.stop) continue;
    if (t === bus) Object.assign(t, { edge: 'front', prev: 'lake', s: S_STATION + t.len / 2 - weg, v });
    else {
      Object.assign(t, { edge: 'lake', prev: 'front', s: see, v: t.vmax });
      see += 70;
    }
    Object.assign(t, { state: 'fährt', timer: 0, stop: null, done: new Set(t === bus || t.kind === 'güter' ? ['kragenknopf'] : []) });
    for (const z of zones) if (z.holder === t.id) z.holder = -1;
  }
}

/** Hält Autos von den Zebrastreifen bei diesen Punkten fern, als stünde dort schon jemand. `wieder` gibt sie zurück. */
export function zebraFrei(w: World, orte: readonly XZ[], wieder = false): void {
  for (const [x, z] of orte) {
    const weit = (q: { x: number; z: number }): number => Math.hypot(q.x - x, q.z - z);
    w.traffic.zebraPeds[zebras.reduce((a, b) => (weit(b) < weit(a) ? b : a)).id]! += wieder ? -1 : 1;
  }
}

/** Das Karussell dreht sich schon und fährt noch `sek` Sekunden. Wer aufgestiegen ist, reitet mit. */
export function karussellFährt(w: World, sek: number): void {
  Object.assign(w.market.carousel, { phase: 'fahrt', t: FAHRT - sek, v: 0.62 });
}

/** Der Strom ist schon fort: In der Stadt ist es dunkel, und niemand hat etwas repariert. */
export function stromFort(w: World): void {
  w.power.blackout();
  for (const { q } of trafos) {
    w.power.failed[q] = true;
    w.power.level[q] = 0;
  }
}
