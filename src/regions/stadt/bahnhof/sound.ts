import { counted } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';

/** Bahnhof. Züge, Hallenstimmen und Abfahrtspfiff kommen aus src/audio. */
export const sound: SoundPlan = {
  // Ein kurzer Schauer, wenn eine Zeile der Klapptafel weiterspringt
  kinds: { klapptafel: counted(...[0, 0.05, 0.09, 0.15, 0.19, 0.26].map((t, i) => ['relais', t, 0.12, 1.5 + (i % 3) * 0.12] as const)) },
  sounds: () => {
    let rows = '', turns = 0;
    return [
      {
        id: 'bahnhof/klapptafel', kind: 'klapptafel', at: [-12, 3.2, 41], near: 8, reach: 49,
        drive: (w) => {
          // dieselben Stufen wie `timetable` in klapptafel.ts: jetzt, in Kürze, später
          const now = w.rail.trains.map((t) => (t.kind === 'güter' ? '' : w.rail.eta(t) <= 0 ? 0 : w.rail.eta(t) < 60 ? 1 : 2)).join() + w.people.misses;
          if (now !== rows) turns++;
          rows = now;
          return turns;
        },
      },
      { id: 'bahnhof/ofen', kind: 'öfchen', at: [-19.5, 1, 40.8], near: 5, reach: 25 },
      { id: 'bahnhof/pendel', kind: 'uhr', at: [-7.4, 2, 40.2], near: 4, reach: 19, drive: (w) => w.time },
    ];
  },
};
