import { strike } from '../../../audio/cues.ts';
import type { Scape } from '../../../audio/scape.ts';
import { bed, mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import { griff } from '../../../sim/griffe.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { SIEDLUNG } from '../lage.ts';
import { placements, werk } from './index.ts';
import { HICKS, HOLT, RÄDER, ding, einsatz, lied } from './kronkorken.ts';

/** Ein Kamin bläst seinen Ton: Flöte mit etwas Luft, eine Oktave tiefer klingt das Rohr mit. */
function bläst(s: Scape, i: number, mal: number): void {
  const v = s.open({ at: [SIEDLUNG.x, 5, SIEDLUNG.z], near: 16, reach: 85, gain: 1 }, 'welt', true), t = s.now + 0.02 + HOLT;
  if (!v) return;
  v.once = true;
  const ton = (k: number, ab: number, dauer: number, laut: number): void => {
    const { midi } = RÄDER[k]!;
    v.strip.tone('flöte', midi, t + ab, laut, dauer, 0.02, 0.12);
    v.strip.tone('klangstab', midi - 12, t + ab, laut * 0.5);
  };
  v.strip.hit('zisch', t, 0.12, 1.3);
  if (mal % 3) ton(i, 0, mal % 3 === 2 ? 0.8 : 0.5, 0.34);
  // Schluckauf rutscht nach oben weg.
  else for (const h of HICKS) v.strip.tone('flöte', RÄDER[i]!.midi, t + h, 0.3, 0.07, 0.01, 0.04), v.strip.tone('flöte', RÄDER[i]!.midi + 12, t + h + 0.08, 0.2, 0.05, 0.01, 0.04);
  const l = lied(s.w);
  if (l !== null && l < 0.05) RÄDER.forEach((_, k) => { for (const e of einsatz(k)) ton(k, e - HOLT - l, 0.24, 0.32); });
}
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
    'ding:thermometer': (s, mal) => strike(s, spot(foot('thermometer'), 0, 16, 0), 14, 80, [['wind', 0, 0.3, 1.4], ['schelle', 0.35, 0.4, 0.9 + (mal % 3) * 0.12], ['schelle', 0.75, 0.35, 0.9 + (mal % 3) * 0.12], ['schelle', 1.15, 0.3, 0.9]]),
    // Die Schläge selbst klingen unten aus `hammer`, nachts wie am Tag.
    'ding:schmiedehammer': (s, mal) => strike(s, spot(foot('schmiede'), 0.4, 1.7, 0.5), 9, 65, [['knarren', 0, 0.35, 1.2], ['schelle', 0.05, 0.2, mal % 3 ? 1.1 : 1.5]]),
    ...Object.fromEntries(RÄDER.map(({ rad }, i) => [ding(rad), (s: Scape, mal: number) => bläst(s, i, mal)])),
    'ding:blasebalg': (s, mal) => strike(s, spot(foot('blasebalg'), 0, 2, 0), 12, 80, [['zisch', 0, 0.3, 0.55], ['knarren', 0.02, 0.25, 0.7], ['knistern', 0.3, 0.3, 0.8], ...(mal % 3 ? [] : [['knistern', 0.25, 0.4, 1.2], ['wumms', 0.2, 0.25, 1.2]] as const)]),
  },
  sounds: () => [
    { id: 'ofen/feuer', kind: 'großfeuer', at: spot(foot('ofen'), 0, 5, 0), near: 12, reach: 80, level: (w) => werk(w).glut },
    { id: 'ofen/blasebalg', kind: 'blasebalg', at: spot(foot('blasebalg'), 0, 2, 0), near: 8, reach: 55, drive: (w) => werk(w).hub },
    { id: 'ofen/schmiede', kind: 'schmiedehammer', at: spot(foot('schmiede'), 0.4, 1.7, 0.5), near: 7, reach: 55, level: (w) => (werk(w).esse > 0.6 || werk(w).hammer > 0 || griff(w, 'ding:schmiedehammer').schwung > 0 ? 1 : 0), drive: (w) => werk(w).hammer },
    { id: 'ofen/wagen', kind: 'ofenwagen', at: spot(foot('ofen'), 6, 0.6, 12), near: 8, reach: 51, level: (w) => (werk(w).fahrt > 0.01 && werk(w).fahrt < 0.99 ? 1 : 0) },
    { id: 'ofen/bänke', kind: 'wärmebank', at: spot(foot('ofen'), 0, 1, 9), near: 8, reach: 42, level: evening },
    { id: 'ofen/gäste', kind: 'stimmen', at: spot(foot('ofen'), 2, 1.4, 9), near: 8, reach: 49, level: evening, seed: 71 },
    { id: 'siedlung/spatzen', kind: 'wald', at: spot(foot('leitung-sued'), 0, 3, 0), near: 9, reach: 45, gain: 0.7, level: day, seed: 73 },
  ],
};
