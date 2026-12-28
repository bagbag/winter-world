import { prüfe } from './folge-welt.ts';

// Im Dunkeln singt der Chor weiter, und die Kinder sitzen noch auf den Pferden.
prüfe('5', { '5.4': (w) => w.market.music === 'chor' && w.market.carousel.mounted.size > 1 });
