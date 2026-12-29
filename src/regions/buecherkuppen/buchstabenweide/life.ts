import type { Person } from '../../../sim/people.ts';
import type { Acting, Script, Stand } from '../../../sim/visit.ts';
import type { Life } from '../../contract.ts';
import { ARBEIT, bleib, platz } from '../ablauf.ts';
import { drinnen, schlafen, verirrt } from './herde.ts';
import { PUNKT, WEIDE, ZAUN } from './masse.ts';

const HIER = 'buecherkuppen/buchstabenweide' as const;
const TAGS = ['zählt die Herde. Von A bis Z fehlen neunzehn', 'sitzt auf einem Punkt. Damit ist alles gesagt', 'sieht dem S zu. Es tanzt aus der Reihe', 'ruft das Ausrufezeichen. Es kommt sofort'] as const;
function* hueten(p: Person, a: Acting, stand: Stand | null): Script {
  const w = a.world, face = stand!.face;
  for (let i = 0; !a.over(p); i++) {
    if (verirrt(w)) {
      p.mood = 'staunt';
      yield* bleib(p, a, 2.5, 'ist empört. Da steht ein Wort', 'schau', face);
      yield* bleib(p, a, 2.5, 'hat sie nur kurz aus den Augen gelassen', 'arbeit', face);
      p.mood = 'ruhig';
      continue;
    }
    if (!drinnen(w)) yield* bleib(p, a, 7, TAGS[i % TAGS.length]!, 'sitz', face);
    else if (!schlafen(w)) yield* bleib(p, a, 1, 'treibt die Herde heim. Bitte nach dem Alphabet', 'wink', face);
    else yield* bleib(p, a, 4, 'zählt noch einmal. Das Z liegt schon und ist ein N', 'schau', face);
  }
}
export const life: Life = {
  offers: [
    { id: `${HIER}:hüten`, kind: 'helfen', node: 'gatter', room: [platz(WEIDE, [PUNKT.x + 0.28, PUNKT.z - 0.04], [0, 2], { sitz: PUNKT.h })], notes: ['hütet die Buchstaben'], script: hueten, ...ARBEIT },
    { id: `${HIER}:zaun`, kind: 'schauen', node: 'gatter', room: [0.6, -1.2].map((v) => platz(WEIDE, [ZAUN.x0 - 0.7, v], [0, v])), hours: [8, 18.4], stay: [25, 50], notes: ['buchstabiert, was da grast. Es ergibt keinen Sinn', 'liest von links nach rechts und fängt noch einmal an'] },
  ],
};
