import type { World } from '../../../sim/world.ts';
import { KARTEN, type Karte } from './zustand.ts';

/** Karte auf der Tafel „Nachher“. Um 17 Uhr wird umgeklappt. Mit dem Wetter hat sie nichts zu tun, das findet Siebeck auch. */
export const vorhersage = (stamp: number): Exclude<Karte, 'egal'> => KARTEN[(((Math.floor((stamp - 17) / 24) * 3 + 8) % 5) + 5) % 5] as Exclude<Karte, 'egal'>;
export const KURBEL = 'gipsgebirge/wetteramt:kurbel';
/** Gekurbelt wird nur, wenn auch jemand an der Kurbel steht. Bei Sturm bleibt das Sieb, wie es ist. */
export const kurbelt = (w: World): boolean => w.hour > 8.05 && w.hour < 8.95 && w.people.visits.rooms.has(KURBEL) && w.people.visits.at(KURBEL).some((p) => p.pose === 'arbeit');
export const SCHREIBTISCH = 'gipsgebirge/wetteramt:schreibtisch';
