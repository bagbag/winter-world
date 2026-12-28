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
      { id: 'fahrzeug:express', name: 'Tellerrand-Express', speed: 10, start: 0, cars: [['elok', 6.4], ['wagen', 6.4], ['wagen', 6.4], ['wagen', 6.4]] },
      // Eine Runde dauert genau einen Tag: So kommt er in Oberputz und Span immer, wenn jemand am Ladekran sitzt.
      { id: 'fahrzeug:samstag', name: 'Langer Samstag', speed: 5.38, start: Math.round(ring.len * 0.9), cars: [['elok', 6.8], ['güter', 5], ['güter', 5], ['güter', 5], ['güter', 5], ['güter', 5]] },
    ],
  }],
  paths: [
    { a: 'gärten', b: 'harzmeer/hafen:treppe', mid: [[-12.75, 66], [-12.75, 74.6], [-8.6, 74.7]] },
    { a: 'harzmeer/hafen:ende', b: 'harzmeer/kante:anfang', mid: [[19.5, 78.2]] },
    { a: 'harzmeer/hafen:fuss', b: 'harzmeer/kante:west', mid: [[-19.4, 77.35]] },
    // Außen um die Wendeschleife der Stadt herum, mit Abstand zu den Wagen, die dort parken (`PARKING` in sim/traffic.ts)
    { a: 'waldrand', b: 'streichholzwald/kragenknopf:bahnsteig', mid: [[-77.5, -6.8], [-80.5, -12.6], [-85, -15.6], [-88.6, -15.6], [-92.8, -15.2], [-96.6, -12.8], [-98, -9.5], [-98.5, -2.1], [-108, -2.1], [-114.9, -2.1]] },
    // Innerhalb einer Region, aber über den Ring
    // neben der Straße „wald“, quert auf deren Bohlen
    { a: 'streichholzwald:waldstraße', b: 'streichholzwald:schulweg', mid: [[-217.2, 15.8], [-208.4, 13.8], [-199.5, 11.6], [-190.7, 9.1], [-182.2, 6.7], [-173.7, 4.9], [-165.1, 4.6]] },
    { a: 'streichholzwald:schulweg', b: 'streichholzwald/kragenknopf:bahnsteig', mid: [[-147.2, 2.4], [-138.4, 0], [-129.9, -0.9], [-125, -2.6], [-117.3, -2.6], [-114.9, -2.1]] },
    { a: 'gipsgebirge:ring-süd', b: 'gipsgebirge:ring-nord', mid: [[37, -153]] },
    { a: 'buecherkuppen:eselsohr', b: 'buecherkuppen:buchweg' },
    { a: 'klemmenau:halt', b: 'klemmenau:warte', mid: [[292.6, 1], [305, 1]] },
    { a: 'wollweiden/muehlen:mehlsteg', b: 'harzmeer:mehlsteg' },
    { a: 'vorlaeufig/rathaus:faehranleger', b: 'harzmeer:faehranleger' },
  ],
};
