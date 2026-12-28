import { strike } from '../../../audio/cues.ts';
import { bed, mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { placements, werk } from './index.ts';

const foot = (id: string) => { const p = placements.find((q) => q.id === id)!; return [...p.at, p.ry] as const; };
const evening = hours(17, 22), day = hours(7, 19);
/** Großer Ofen: Er schläft nie, er atmet nur langsamer. */
export const sound: SoundPlan = {
  kinds: {
    großfeuer: mixed(bed('glasofen', 0.5, 0.85, { type: 'lowpass', frequency: 1600 }), seldom('knistern', 0.2, [0.5, 3], [0.5, 0.8])),
    ofenwagen: bed('rollen', 0.3, 0.6),
    wärmebank: mixed(bed('kessel', 0.06, 1.3), seldom('becher', 0.12, [2, 8])),
    // Aufziehen ist ein Atemzug, Zudrücken ein Schnaufen: Tonhöhe und Pegel folgen der Bewegung.
    blasebalg: (s, src) => {
      const air = bed('wind', 0.5, 1, { type: 'lowpass', frequency: 800 })(s, src);
      let was = 0, flow = 0;
      return (f) => {
        const v = f.dt > 0 ? (f.drive - was) / f.dt : 0;
        if (v < 0 && flow >= 0) s.hit('knarren', f.now + 0.02, 0.1, 0.6);
        was = f.drive;
        flow = v;
        air({ ...f, drive: Math.abs(v) * (v < 0 ? 1.6 : 0.8) });
      };
    },
    // Der Nagel klingt, wenn `hammer` von oben auf null fällt.
    schmiedehammer: (s) => {
      let was = 0;
      return (f) => {
        if (was > 0.05 && f.drive <= 0.05) s.hit('klopfen', f.now + 0.01, 0.34, 1.5);
        was = f.drive;
      };
    },
  },
  // Das Schnaufen folgt dem Hub von selbst. Dazu kommen der Stoß, das Knistern und beim dritten Mal die Funken.
  cues: {
    'ding:blasebalg': (s, mal) => strike(s, spot(foot('blasebalg'), 0, 2, 0), 12, 80, [['zisch', 0, 0.3, 0.55], ['knarren', 0.02, 0.25, 0.7], ['knistern', 0.3, 0.3, 0.8], ...(mal % 3 ? [] : [['knistern', 0.25, 0.4, 1.2], ['wumms', 0.2, 0.25, 1.2]] as const)]),
  },
  sounds: () => [
    { id: 'ofen/feuer', kind: 'großfeuer', at: spot(foot('ofen'), 0, 5, 0), near: 12, reach: 80, level: (w) => werk(w).glut },
    { id: 'ofen/blasebalg', kind: 'blasebalg', at: spot(foot('blasebalg'), 0, 2, 0), near: 8, reach: 55, drive: (w) => werk(w).hub },
    { id: 'ofen/schmiede', kind: 'schmiedehammer', at: spot(foot('schmiede'), 0.4, 1.7, 0.5), near: 7, reach: 55, level: (w) => (werk(w).esse > 0.6 ? 1 : 0), drive: (w) => werk(w).hammer },
    { id: 'ofen/wagen', kind: 'ofenwagen', at: spot(foot('ofen'), 6, 0.6, 12), near: 8, reach: 51, level: (w) => (werk(w).fahrt > 0.01 && werk(w).fahrt < 0.99 ? 1 : 0) },
    { id: 'ofen/bänke', kind: 'wärmebank', at: spot(foot('ofen'), 0, 1, 9), near: 8, reach: 42, level: evening },
    { id: 'ofen/gäste', kind: 'stimmen', at: spot(foot('ofen'), 2, 1.4, 9), near: 8, reach: 49, level: evening, seed: 71 },
    { id: 'siedlung/spatzen', kind: 'wald', at: spot(foot('leitung-sued'), 0, 3, 0), near: 9, reach: 45, gain: 0.7, level: day, seed: 73 },
  ],
};
