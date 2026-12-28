import { prüfe } from './folge-welt.ts';

// Es ist immer dieselbe rote Bahn für Herrn Eilig, und die erste Schleife misslingt.
const bahn = (w: Parameters<NonNullable<Parameters<typeof prüfe>[1]>[string]>[0]) => w.parcels.list.find((p) => p.house === w.people.eilig.home!.id);
prüfe('3', {
  '3.1': (w) => bahn(w)?.kind === 'bahn',
  '3.3a': (w) => bahn(w)?.state === 'werk',
  '3.4': (w) => !!bahn(w)?.oops,
  '3.5': (w) => bahn(w)?.state === 'band' && !bahn(w)?.oops,
});
