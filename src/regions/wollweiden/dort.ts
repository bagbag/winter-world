import type { OfferId } from '../../sim/visit.ts';
import type { World } from '../../sim/world.ts';

/** Ist an diesem Angebot jemand angekommen und bei der Sache? Ohne Bewohner der Region: nein. */
export const dort = (w: World, id: OfferId): boolean => w.people.visits.rooms.get(id)?.seats.some((p) => p !== null && p.pose !== 'geh') ?? false;
