import { zugImFenster } from '../src/sim/stories/zug.ts';
import { prüfe } from './folge-welt.ts';

// Das Päckchen kommt wirklich an, bevor Herr Eilig zurück ist, und erst wenn er daheim ist, fährt sein Zug.
prüfe('7', {
  '7.2': (w) => w.parcels.delivered.has(w.people.eilig.home!.id) && !zugImFenster(w),
  '7.4': (w) => !zugImFenster(w),
  '7.5': (w) => w.people.eilig.inside,
});
