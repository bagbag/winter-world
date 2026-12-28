import type { World } from '../src/sim/world.ts';
import { zugImFenster } from '../src/sim/stories/zug.ts';
import { prüfe } from './folge-welt.ts';

const seins = (w: World) => w.people.eilig.home!.id;
const vorDerTür = (w: World) => w.parcels.list.some((p) => p.house === seins(w) && p.state === 'haustür');

// Das Päckchen kommt wirklich an, bevor Herr Eilig zurück ist. Es bleibt liegen, bis er es hineinträgt, und erst dann fährt sein Zug.
prüfe('7', {
  '7.2': (w) => vorDerTür(w) && !zugImFenster(w),
  '7.4': (w) => vorDerTür(w) && !zugImFenster(w),
  '7.4a': (w) => w.parcels.delivered.has(seins(w)) && !vorDerTür(w) && zugImFenster(w),
  '7.5': zugImFenster,
});
