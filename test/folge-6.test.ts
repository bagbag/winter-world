import { prüfe } from './folge-welt.ts';

// Volta macht zuerst am Bahnhof Licht, der Zug steht so lange. Erst danach rollt er, und Herr Eilig sitzt darin.
prüfe('6', { '6.3a': (w) => !w.rail.trains.some((t) => t.name === w.people.eilig.aboard && t.v > 0), '6.3b': (w) => w.market.carousel.phase === 'fahrt', '6.4': (w) => w.people.eile.lage === 'fort' });
