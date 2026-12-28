import type { ThingId } from '../contract.ts';
import type { Griff, Griffe } from './contract.ts';
import { griffe as altstadt } from './stadt/altstadt/griffe.ts';

/** Was die Griffe der Areale bewirken. Wo sie sitzen, steht als `things` in deren `plan.ts`. */
const alle: readonly Griffe[] = [altstadt];
export const griffe: ReadonlyMap<ThingId, Griff> = new Map(alle.flatMap((g) => Object.entries(g) as [ThingId, Griff][]));
