import { zählung } from '../src/regions/wollweiden/schafweide/zaehlen.ts';
import { prüfe } from './folge-welt.ts';

// Er sitzt schon, bevor der Zug kommt, und verschläft ihn. Der Schäfer nickt über seinen Schafen ein.
prüfe('4', {
  '4.2a': (w) => zählung(w).perlen > 0 && zählung(w).perlen < 5,
  '4.3': (w) => w.people.eilig.pose === 'sitz' && w.people.eile.lage === 'früh',
  '4.3a': (w) => w.rail.trains.some((t) => t.kind === 'schienenbus' && t.state === 'hält' && t.stop === 'bahnhof'),
  '4.4': (w) => w.people.eile.lage === 'schläft',
  '4.4a': (w) => w.people.eile.lage === 'verpasst',
  '4.5': (w) => zählung(w).perlen === 9,
});
