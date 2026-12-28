import { bed, mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { stepAt, type Step } from './ablauf.ts';
import { WORK, baustand } from './baustand.ts';
import { BAUPLAETZE } from './index.ts';

const works = hours(WORK.from, WORK.to);
/** Womit gerade gearbeitet wird. Was nicht hier steht, geht leise. */
const TOOL: readonly (readonly [kind: string, steps: RegExp])[] = [
  ['bleistift', /^zeichnung/], ['zimmermann', /^(holz|rahmen|pfetten|geruest)/], ['bausatzteile', /^(bausatz|platte|wand|dach-|kamin|moebel)/], ['pinsel', /^(farbe|dachfarbe|abkleben)/],
];
/** Bauplätze: Man hört, an welchem Schritt sie sind. */
export const sound: SoundPlan = {
  kinds: {
    bleistift: seldom('papier', 0.24, [0.8, 3], [1.5, 1.8]),
    zimmermann: mixed(seldom('klopfen', 0.3, [0.5, 3], [0.85, 0.95]), seldom('handsäge', 0.22, [8, 20])),
    bausatzteile: mixed(seldom('holz', 0.34, [1, 4], [1.3, 1.6]), seldom('knarren', 0.1, [4, 12], [1.5, 1.8])),
    pinsel: seldom('papier', 0.2, [0.9, 2.2], [0.75, 0.9]),
    garnkran: bed('motor', 0.14, 1.5),
  },
  sounds: () => [
    ...TOOL.map(([kind, steps]) => ({
      id: `bauplätze/${kind}`, kind, near: 7, reach: 50,
      at: (w: { day: number; hour: number }, out: { x: number; y: number; z: number }) => {
        const { lage } = BAUPLAETZE[baustand(w.day, w.hour).hier]!;
        out.x = lage.x;
        out.y = 1.6;
        out.z = lage.z;
      },
      level: (w: { day: number; hour: number }) => {
        const b = baustand(w.day, w.hour), step: Step = stepAt(b.bau[b.hier]!);
        return b.fahrt >= 1 && steps.test(step) ? works(w as Parameters<typeof works>[0]) : 0;
      },
    })),
    {
      id: 'bauplätze/kran', kind: 'garnkran', near: 7, reach: 46, level: (w) => { const f = baustand(w.day, w.hour).fahrt; return f > 0 && f < 1 ? 1 : 0; },
      at: (w, out) => { const b = baustand(w.day, w.hour), a = BAUPLAETZE[b.vorher]!.lage, c = BAUPLAETZE[b.hier]!.lage; out.x = a.x + (c.x - a.x) * b.fahrt, out.y = 5, out.z = (a.z + c.z) / 2; },
    },
  ],
};
