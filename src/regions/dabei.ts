import type { OfferId } from '../sim/visit.ts';
import type { World } from '../sim/world.ts';

/** Sind an diesem Angebot mindestens `n` Leute angekommen und bei der Sache? Ohne Bewohner der Region: nein. */
export const dabei = (w: World, id: OfferId, n = 1): boolean => (w.people.visits.rooms.get(id)?.seats.filter((p) => p?.visible && p.pose !== 'geh').length ?? 0) >= n;
/** Dasselbe als Bedingung für `jetzt.ts` */
export const tut = (id: OfferId, n = 1) => (w: World): boolean => dabei(w, id, n);
