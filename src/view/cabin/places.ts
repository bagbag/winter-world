import type { PlaceId } from '../../contract.ts';
import type { Source } from './types.ts';

/** Plätze an Orten, eingetragen beim Start aus view/mittendrin. Jedes Hinsetzen holt sich eine frische Quelle, ihr eigener Zustand beginnt also von vorn. */
export const places: Partial<Record<PlaceId, () => Source>> = {};
