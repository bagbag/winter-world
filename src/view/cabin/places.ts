import type { PlaceId } from '../../contract.ts';
import { talblick } from '../../regions/gipsgebirge/reissverschlussbahn/platz.ts';
import type { Source } from './types.ts';

/** Plätze an Orten. Jedes Hinsetzen holt sich eine frische Quelle, ihr eigener Zustand beginnt also von vorn. */
export const places: Partial<Record<PlaceId, () => Source>> = { 'ort:reissverschlussbahn': talblick };
