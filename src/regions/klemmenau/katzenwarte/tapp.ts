import { smooth } from '../../../core/math.ts';
import { RAHMEN } from '../../../world/fundstuecke.ts';
import { TABLE } from '../../../world/table/regions.ts';
import type { World } from '../../../sim/world.ts';
import type { V3 } from '../../model.ts';
import { RAD } from '../../vorlaeufig/land/lage.ts';
import { BODEN, HALTUNG, HEBEL, type Ablauf, type Haltung } from './haltungen.ts';
import { AUSGUCK, KATZENPLATZ } from './lage.ts';

/**
 * Tapp: Die Katze schaltet ein einzelnes Ding aus, und jemand aus der Welt schaltet es wieder ein.
 * Ob es aus ist, folgt allein aus ihrem Auftritt. Mit dem Strom (`Power`) und mit G9 hat das nichts zu tun.
 */

/* Klebebandrad: Der Schalter, den noch keiner gefunden hat, sitzt vorn auf dem Rahmen. Sie sitzt dahinter. */
export const RADPLATZ: V3 = [RAD.x + HEBEL[0], RAHMEN, TABLE.z1 + 8];
/** Er steht auf einem Klotz, sonst verdeckte ihn die Tischkante. Um so viel greift sie höher als am Schaltpult. */
export const RADHOCH = 3.9;
/** Drehpunkt des Kipphebels. Sein Knauf ist dort, wo ihre Pfote hinkommt. */
export const RADSCHALTER: V3 = [RADPLATZ[0] - HEBEL[0], RAHMEN + 2.2 + RADHOCH, RADPLATZ[2] - HEBEL[2]];
/** Sekunden: Klick, die Maus klettert herauf, Klick zurück, die Maus geht */
export const RADTAPP = { aus: 14.78, maus: 29, ein: 35.5, geht: 39, dauer: 42 } as const;
export const RADKATZE: Ablauf = {
  dauer: 32, da: 2.4, fort: 28.5,
  schritte: [[0, 'ducken', 0], [3.6, 'schauen', 1.8], [8.6, 'zögern', 2], [11.7, 'tippen', 1.9], [16.6, 'schauen', 1.6], [26.4, 'ducken', 1.6]],
  blicke: [[4, 'baum', 1.2], [8.4, 'pult', 0.8], [15.8, 'baum', 0.8], [18.6, 'zuschauer', 1.2], [26, null, 0.8]],
  blinzeln: [21.4], schreck: -1,
};

/* Turmlicht der Katzenwarte: Sie steht mit den Vorderpfoten auf dem Tisch und tippt gegen den leuchtenden Griff. */
export const TURMPLATZ: V3 = [KATZENPLATZ.at[0] + 1.4, KATZENPLATZ.at[1], AUSGUCK.z - 2];
export const TURMTAPP = { aus: 10.6, ein: 26, dauer: 31 } as const;
/** Leib schräg über den Rahmen: hinten auf dem Holz, vorn auf der Anlage */
export const stehtVorn: Haltung = {
  ...HALTUNG.schleichen,
  hüfte: [0, 15, 1.4], rücken: [0, 19, 9.2], brust: [0, 21, 16.4], kopf: [0, 29.2, 23.6], dreh: [0.12, 0, 0],
  pl: [1.5, BODEN, 17.6], pr: [-1.5, BODEN, 17.9], pd: [0, 0, 0, 0], hl: [1.7, 0, 3], hr: [-1.7, 0, 2.6],
  schwanz: [3.14, 0.95, 3.14, 1.45, 3.14, 1.4, 2.7, 0.75], miene: [0, 0, 0, 0], sonst: [0, 0.8, 0],
};
export const zieltAufsLicht: Haltung = { ...stehtVorn, kopf: [-1.2, 28.4, 22.6], dreh: [0.5, 0.18, 0.12], pl: [1.9, 24.6, 27.4], pd: [-0.7, 0, 0, 0], sonst: [0, 0.35, 0] };
/** Der Griff ist rund und reicht von 11,6 bis 16,5 über dem Boden, seine Schale bis 1,15 vor die Mitte. */
export const tipptAnsLicht: Haltung = { ...zieltAufsLicht, pl: [2, BODEN + 14, KATZENPLATZ.at[0] + 1.4 - AUSGUCK.x - 2], pd: [-1.1, 0, 0, 0] };

const seit = (w: World, was: 'rad' | 'turm'): number => (w.events.auftritt?.was === was ? w.events.auftritt.t : -1);
/** Tempo des Klebebandrads, 0…1: rollt weich aus und wieder an */
export const radlauf = (w: World): number => { const t = seit(w, 'rad'); return 1 - smooth(RADTAPP.aus, RADTAPP.aus + 1.6, t) * (1 - smooth(RADTAPP.ein, RADTAPP.ein + 3, t)); };
/** 0 läuft … 1 aus: Stellung des Kipphebels */
export const radschalter = (w: World): number => { const t = seit(w, 'rad'); return smooth(RADTAPP.aus - 0.12, RADTAPP.aus, t) * (1 - smooth(RADTAPP.ein - 0.15, RADTAPP.ein, t)); };
export const turmlicht = (w: World): boolean => { const t = seit(w, 'turm'); return !(t >= TURMTAPP.aus && t < TURMTAPP.ein && !(t > TURMTAPP.ein - 0.9 && t < TURMTAPP.ein - 0.7)); };
/** Der Katzenwart merkt es und klopft an die Lampe. */
export const turmFinster = (w: World): boolean => { const t = seit(w, 'turm'); return t > TURMTAPP.aus + 2 && t < TURMTAPP.ein + 0.6; };
/** Die Maus, die das Rad wieder einschaltet */
export function mausAmRad(w: World): { readonly lage: 'fort' | 'kommt' | 'geht'; readonly t: number; readonly drückt: number } {
  const t = seit(w, 'rad');
  if (t < RADTAPP.maus || t > RADTAPP.geht + 1.4) return { lage: 'fort', t: 0, drückt: 0 };
  return t < RADTAPP.geht ? { lage: 'kommt', t: t - RADTAPP.maus, drückt: smooth(RADTAPP.ein - 0.9, RADTAPP.ein - 0.1, t) * (1 - smooth(RADTAPP.ein + 0.5, RADTAPP.ein + 1.2, t)) } : { lage: 'geht', t: t - RADTAPP.geht, drückt: 0 };
}
