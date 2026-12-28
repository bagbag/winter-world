import { counted } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { frist } from './klapptafel.ts';

/** Glocke auf dem Tresen des Fundbüros */
const FUND = 'stadt/bahnhof:fundbüro', TRESEN = [-4.64, 1.2, 41.72] as const;

/** Bahnhof. Züge, Hallenstimmen und Abfahrtspfiff kommen aus src/audio. */
export const sound: SoundPlan = {
  // Ein kurzer Schauer, wenn eine Zeile der Klapptafel weiterspringt
  kinds: {
    klapptafel: counted(...[0, 0.05, 0.09, 0.15, 0.19, 0.26].map((t, i) => ['relais', t, 0.12, 1.5 + (i % 3) * 0.12] as const)),
    handglocke: counted(['gong', 0, 0.26, 1.3], ['gong', 0.24, 0.2, 1.28], ['gong', 0.5, 0.26, 1.3]),
    tischglocke: counted(['gong', 0, 0.3, 1.9]),
  },
  sounds: () => {
    let rows = '', turns = 0, ready = 0, departures = 0, asked = false, asks = 0;
    return [
      {
        id: 'bahnhof/klapptafel', kind: 'klapptafel', at: [-12, 3.8, 43.6], near: 8, reach: 49,
        drive: (w) => {
          const now = w.rail.trains.map((t) => (t.kind === 'güter' ? '' : frist(w.rail.eta(t)))).join() + w.people.misses;
          if (now !== rows) turns++;
          rows = now;
          return turns;
        },
      },
      {
        // Pfeiffer läutet, sobald ein Zug fahren darf. Der Pfiff folgt mit `abfahrt` in audio/cues.ts.
        id: 'bahnhof/handglocke', kind: 'handglocke', at: [-8.75, 2, 43.8], near: 8, reach: 55,
        drive: (w) => {
          const now = w.rail.trains.filter((t) => t.stop === 'bahnhof' && t.state === 'abfahrbereit').length;
          if (now > ready) departures++;
          ready = now;
          return departures;
        },
      },
      {
        id: 'bahnhof/fundbüro', kind: 'tischglocke', at: TRESEN, near: 6, reach: 32,
        drive: (w) => {
          const { visits } = w.people, now = visits.rooms.has(FUND) && visits.at(FUND).some((p) => Math.hypot(p.x - TRESEN[0], p.z - TRESEN[2]) < 1.2);
          if (now && !asked) asks++;
          asked = now;
          return asks;
        },
      },
      { id: 'bahnhof/ofen', kind: 'öfchen', at: [-19.5, 1, 40.8], near: 5, reach: 25 },
      { id: 'bahnhof/pendel', kind: 'uhr', at: [-7.4, 2, 40.2], near: 4, reach: 19, drive: (w) => w.time },
    ];
  },
};
