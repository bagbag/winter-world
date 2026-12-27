import type { Path, XZ } from '../core/path.ts';
import type { LineStop, LineTrain } from '../sim/line.ts';
import { ring, ringStops } from '../world/table/network.ts';
import type { NodeName } from './contract.ts';

/** Bahnlinie ohne Weichen; `sim/line.ts` fährt sie. */
export type LinePlan = { readonly id: string; readonly path: Path; readonly stops: readonly LineStop[]; readonly trains: readonly LineTrain[] };
/** Fußweg zwischen zwei Regionen. Namen in voller Form, die der Stadt schlicht. */
export type PathPlan = { readonly a: NodeName; readonly b: NodeName; readonly mid?: readonly XZ[] };
/** Was die Regionen verbindet. Verlauf von Ring und Landstraßen, Brücken und Übergänge stehen in world/table/network.ts. */
export type Network = { readonly lines: readonly LinePlan[]; readonly paths: readonly PathPlan[] };

export const network: Network = {
  lines: [{
    id: 'großer-ring', path: ring,
    stops: ringStops.map((s) => ({ place: `ort:${s.name.toLowerCase()}`, at: [s.x, s.z], dwell: 14 })),
    trains: [
      { id: 'fahrzeug:express', name: 'Tellerrand-Express', speed: 10, start: 0, cars: [['dampflok', 5.6], ['tender', 2.6], ['wagen', 6.4], ['wagen', 6.4], ['wagen', 6.4], ['gepäck', 5.6]] },
      { id: 'fahrzeug:samstag', name: 'Langer Samstag', speed: 6.5, start: Math.round(ring.len / 2), cars: [['elok', 5.6], ['güter', 5], ['güter', 5], ['güter', 5], ['güter', 5], ['schlusslicht', 3.4]] },
    ],
  }],
  paths: [
    { a: 'gärten', b: 'harzmeer/hafen:treppe' },
    { a: 'waldrand', b: 'streichholzwald/kragenknopf:bahnsteig' },
    { a: 'wollweiden/muehlen:mehlsteg', b: 'harzmeer:mehlsteg' },
    { a: 'vorlaeufig/rathaus:faehranleger', b: 'harzmeer:faehranleger' },
  ],
};
